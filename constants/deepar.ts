export const DEEPAR_LICENSE_KEY = '49c4f3f64626612d9a3d89fdb678c7cb33e555c958e9348f69146319f569171d53a05488bebc0bee';

export interface DeepAREffect {
  id: string;
  name: string;
  emoji: string;
  url: string;
  category: 'beauty' | 'masks' | 'makeup' | 'fun' | 'fantasy';
}

export const DEEPAR_EFFECTS: DeepAREffect[] = [
  { id: 'none', name: 'None', emoji: '🚫', url: '', category: 'beauty' },
  { id: 'beauty', name: 'Beauty', emoji: '✨', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/beauty', category: 'beauty' },
  { id: 'burning_effect', name: 'Burning', emoji: '🔥', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/burning_effect', category: 'fun' },
  { id: 'elephant_trunk', name: 'Elephant', emoji: '🐘', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Elephant_Trunk', category: 'masks' },
  { id: 'emotion_exaggerator', name: 'Emotion+', emoji: '😂', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Emotion_Exaggerator', category: 'fun' },
  { id: 'emotions_meter', name: 'Emotions', emoji: '😊', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Emotions_Meter', category: 'fun' },
  { id: 'fire_effect', name: 'Fire', emoji: '🔥', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Fire_Effect', category: 'fun' },
  { id: 'flower_face', name: 'Flower Face', emoji: '🌸', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/flower_face', category: 'masks' },
  { id: 'galaxy_background', name: 'Galaxy BG', emoji: '🌌', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/galaxy_background', category: 'fantasy' },
  { id: 'hope', name: 'Hope', emoji: '🕊️', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Hope', category: 'fantasy' },
  { id: 'humanoid', name: 'Humanoid', emoji: '🤖', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Humanoid', category: 'fantasy' },
  { id: 'makeup_look', name: 'Makeup', emoji: '💄', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/MakeupLook', category: 'makeup' },
  { id: 'neon_devil_horns', name: 'Neon Horns', emoji: '😈', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Neon_Devil_Horns', category: 'fantasy' },
  { id: 'ping_pong', name: 'Ping Pong', emoji: '🏓', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Ping_Pong', category: 'fun' },
  { id: 'pixel_hearts', name: 'Pixel Hearts', emoji: '💖', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Pixel_Hearts', category: 'fun' },
  { id: 'snail', name: 'Snail', emoji: '🐌', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Snail', category: 'masks' },
  { id: 'split_view_look', name: 'Split View', emoji: '🪞', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Split_View_Look', category: 'beauty' },
  { id: 'stallone', name: 'Stallone', emoji: '🥊', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Stallone', category: 'masks' },
  { id: 'vendetta_mask', name: 'Vendetta', emoji: '🎭', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/Vendetta_Mask', category: 'masks' },
  { id: 'viking_helmet', name: 'Viking', emoji: '⚔️', url: 'https://cdn.jsdelivr.net/npm/deepar/effects/viking_helmet', category: 'masks' },
];

export type DeepARCategory = 'beauty' | 'masks' | 'makeup' | 'fun' | 'fantasy';
