import type { AmbientChannelId, MusicPlaylist, MusicTrack } from '../types';

export const MUSIC_PLAYLISTS: MusicPlaylist[] = [
  {
    id: 'lofi-focus',
    name: 'Lo-Fi Study',
    description: 'Warm Rhodes chords & gentle mellow pulse',
    mood: 'Warm & Cozy',
  },
  {
    id: 'ambient-space',
    name: 'Deep Space',
    description: 'Weightless harmonic pads for deep flow states',
    mood: 'Weightless',
  },
  {
    id: 'calm-piano',
    name: 'Calm Piano',
    description: 'Royalty-free CC0 piano & serene arpeggios',
    mood: 'Peaceful',
  },
];

export const ROYALTY_FREE_TRACKS: MusicTrack[] = [
  // Offline-ready Generative Web Audio Focus Music (always works 100% offline + zero buffering!)
  {
    id: 'track-lofi-1',
    title: 'Midnight Study Rhodes',
    artist: 'Stride Sound Lab · Generative',
    playlistId: 'lofi-focus',
    url: '',
    license: 'CC0 Synth',
    sourceUrl: 'https://stride.local/synth',
    isProceduralMusic: true,
    proceduralPreset: 'lofi_chords',
  },
  {
    id: 'track-ambient-1',
    title: 'Horizon Drift Pad',
    artist: 'Stride Sound Lab · Generative',
    playlistId: 'ambient-space',
    url: '',
    license: 'CC0 Synth',
    sourceUrl: 'https://stride.local/synth',
    isProceduralMusic: true,
    proceduralPreset: 'ambient_pad',
  },
  {
    id: 'track-ambient-2',
    title: '432Hz Subterranean Drone',
    artist: 'Stride Sound Lab · Generative',
    playlistId: 'ambient-space',
    url: '',
    license: 'CC0 Synth',
    sourceUrl: 'https://stride.local/synth',
    isProceduralMusic: true,
    proceduralPreset: 'deep_drone',
  },
  {
    id: 'track-piano-arp',
    title: 'Morning Glass Arpeggio',
    artist: 'Stride Sound Lab · Generative',
    playlistId: 'calm-piano',
    url: '',
    license: 'CC0 Synth',
    sourceUrl: 'https://stride.local/synth',
    isProceduralMusic: true,
    proceduralPreset: 'calm_arp',
  },

  // Verified Wikimedia Commons CC0 / Public Domain Classical Masterworks & Royalty-Free Streams
  {
    id: 'track-satie-1',
    title: 'Gymnopédie No. 1 — Erik Satie',
    artist: 'Robin Alciatore',
    playlistId: 'calm-piano',
    url: 'https://upload.wikimedia.org/wikipedia/commons/3/35/Gymnopedie_No_1.ogg',
    license: 'Public Domain',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gymnopedie_No_1.ogg',
  },
  {
    id: 'track-debussy-1',
    title: 'Clair de Lune — Claude Debussy',
    artist: 'Laurens Goedhart',
    playlistId: 'calm-piano',
    url: 'https://upload.wikimedia.org/wikipedia/commons/b/be/Clair_de_lune_%28Claude_Debussy%29_Suite_bergamasque.ogg',
    license: 'CC BY 3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Clair_de_lune_(Claude_Debussy)_Suite_bergamasque.ogg',
  },
  {
    id: 'track-bach-1',
    title: 'Goldberg Variations: Aria',
    artist: 'Kimiko Ishizaka · J.S. Bach',
    playlistId: 'calm-piano',
    url: 'https://upload.wikimedia.org/wikipedia/commons/d/d6/Kimiko_Ishizaka_-_J.S._Bach_-_%27Open%27_Goldberg_Variations%2C_BWV_988_-_01_Aria.ogg',
    license: 'CC0 1.0',
    sourceUrl: 'https://opengoldbergvariations.org/',
  },
  {
    id: 'track-stream-groovesalad',
    title: 'Groove Salad Chillout',
    artist: 'SomaFM Ambient Radio',
    playlistId: 'lofi-focus',
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
    license: 'Ambient Radio',
    sourceUrl: 'https://somafm.com/groovesalad/',
  },
  {
    id: 'track-stream-dronezone',
    title: 'Drone Zone Atmospheric',
    artist: 'SomaFM Ambient Radio',
    playlistId: 'ambient-space',
    url: 'https://ice1.somafm.com/dronezone-128-mp3',
    license: 'Ambient Radio',
    sourceUrl: 'https://somafm.com/dronezone/',
  },
];

export interface AmbientChannelMeta {
  id: AmbientChannelId;
  label: string;
  subtitle: string;
  group: 'nature' | 'focus_noise';
}

export const AMBIENT_CHANNELS_META: AmbientChannelMeta[] = [
  { id: 'rain', label: 'Soft Rain', subtitle: 'Steady rainfall on window', group: 'nature' },
  { id: 'forest', label: 'Forest Wind', subtitle: 'Breeze through tall pines', group: 'nature' },
  { id: 'ocean', label: 'Ocean Surf', subtitle: 'Rhythmic rolling waves', group: 'nature' },
  { id: 'fireplace', label: 'Warm Hearth', subtitle: 'Gentle crackling embers', group: 'nature' },
  { id: 'cafe', label: 'Cozy Cafe', subtitle: 'Warm room hum & murmur', group: 'nature' },
  { id: 'brown_noise', label: 'Brown Noise', subtitle: 'Deep warm low-pass mask', group: 'focus_noise' },
  { id: 'pink_noise', label: 'Pink Noise', subtitle: 'Balanced natural spectrum', group: 'focus_noise' },
  { id: 'white_noise', label: 'White Noise', subtitle: 'Crisp full-band mask', group: 'focus_noise' },
  { id: 'binaural_alpha', label: 'Alpha 10Hz Wave', subtitle: 'Calm focus binaural tone', group: 'focus_noise' },
];
