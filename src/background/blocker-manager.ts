import { getStorageValue, updateStorageValue } from '../shared/storage/chrome-storage';
import type { FocusState } from '../shared/types';

export const BLOCKER_RULE_ID_BASE = 1000;
export const ALARM_BLOCKER_RESYNC = 'stride-blocker-resync';

export function normalizeDomain(input: string): string {
  let cleaned = input.trim().toLowerCase();
  if (!cleaned) return '';
  cleaned = cleaned.replace(/^[a-z]+:\/\//, '');
  cleaned = cleaned.split('/')[0] ?? '';
  cleaned = cleaned.split('?')[0] ?? '';
  cleaned = cleaned.split(':')[0] ?? '';
  cleaned = cleaned.replace(/^www\./, '').replace(/^\.+|\.+$/g, '');
  if (!cleaned.includes('.') || cleaned.includes(' ')) return '';
  return cleaned;
}

export function isBlockerCurrentlyEnforced(focus: FocusState): boolean {
  return (
    focus.blockerEnabled &&
    focus.status === 'running' &&
    focus.phase === 'focus'
  );
}

export function compileActiveBlockedDomains(
  focus: FocusState,
  nowMs: number = Date.now()
): string[] {
  if (!isBlockerCurrentlyEnforced(focus)) {
    return [];
  }

  const seen = new Set<string>();
  const active: string[] = [];

  for (const raw of focus.blockedDomains) {
    const domain = normalizeDomain(raw);
    if (!domain || seen.has(domain)) continue;
    seen.add(domain);

    const allowUntil = focus.temporaryAllowUntil?.[domain] ?? 0;
    if (allowUntil > nowMs) {
      continue;
    }
    active.push(domain);
  }

  return active;
}

export function buildDeclarativeNetRequestRules(
  domains: string[]
): chrome.declarativeNetRequest.Rule[] {
  return domains.map((domain, index) => ({
    id: BLOCKER_RULE_ID_BASE + index,
    priority: 1,
    action: {
      type: 'redirect' as chrome.declarativeNetRequest.RuleActionType,
      redirect: {
        extensionPath: `/blocked.html?domain=${encodeURIComponent(domain)}`,
      },
    },
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: [
        'main_frame' as chrome.declarativeNetRequest.ResourceType,
      ],
    },
  }));
}

export async function syncBlockerDynamicRules(): Promise<void> {
  if (
    typeof chrome === 'undefined' ||
    !chrome.declarativeNetRequest ||
    typeof chrome.declarativeNetRequest.updateDynamicRules !== 'function'
  ) {
    return;
  }

  const focus = await getStorageValue('focus');
  const nowMs = Date.now();
  const activeDomains = compileActiveBlockedDomains(focus, nowMs);
  const addRules = buildDeclarativeNetRequestRules(activeDomains);

  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existingRules.map((r) => r.id);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });

  // Schedule automatic re-lock if any temporary emergency pass is active
  const futureExpiries = Object.values(focus.temporaryAllowUntil ?? {}).filter(
    (ts) => ts > nowMs
  );
  if (futureExpiries.length > 0 && chrome.alarms) {
    const earliest = Math.min(...futureExpiries);
    await chrome.alarms.create(ALARM_BLOCKER_RESYNC, { when: earliest + 250 });
  }
}

export async function grantTemporaryDomainPass(
  rawDomain: string,
  minutes: number = 5
): Promise<void> {
  const domain = normalizeDomain(rawDomain);
  if (!domain) return;

  const allowUntil = Date.now() + Math.max(1, minutes) * 60 * 1000;
  await updateStorageValue('focus', (prev) => ({
    ...prev,
    temporaryAllowUntil: {
      ...prev.temporaryAllowUntil,
      [domain]: allowUntil,
    },
  }));

  await syncBlockerDynamicRules();
}
