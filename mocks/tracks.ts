export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  duration: number;
  coverUrl: string;
  audioUrl: string;
  genre: string;
  isUploaded?: boolean;
}

export const mockTracks: AudioTrack[] = [
  {
    id: 'track_1',
    title: 'Chill Vibes',
    artist: 'LoFi Beats',
    duration: 185,
    coverUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    genre: 'Lo-Fi',
  },
  {
    id: 'track_2',
    title: 'Night Drive',
    artist: 'Synthwave Dreams',
    duration: 214,
    coverUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    genre: 'Synthwave',
  },
  {
    id: 'track_3',
    title: 'Party Mode',
    artist: 'DJ Electric',
    duration: 198,
    coverUrl: 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    genre: 'EDM',
  },
  {
    id: 'track_4',
    title: 'Sunset Groove',
    artist: 'Tropical House',
    duration: 232,
    coverUrl: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    genre: 'Tropical',
  },
  {
    id: 'track_5',
    title: 'Bass Drop',
    artist: 'Heavy Beats',
    duration: 176,
    coverUrl: 'https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    genre: 'Bass',
  },
  {
    id: 'track_6',
    title: 'Acoustic Morning',
    artist: 'Soft Strings',
    duration: 203,
    coverUrl: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    genre: 'Acoustic',
  },
  {
    id: 'track_7',
    title: 'Urban Flow',
    artist: 'Street Beats',
    duration: 191,
    coverUrl: 'https://images.unsplash.com/photo-1571330735066-03aaa9429d89?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
    genre: 'Hip-Hop',
  },
  {
    id: 'track_8',
    title: 'Deep Focus',
    artist: 'Ambient Sounds',
    duration: 245,
    coverUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
    genre: 'Ambient',
  },
  {
    id: 'track_9',
    title: 'Bollywood Beats',
    artist: 'Desi Vibes',
    duration: 217,
    coverUrl: 'https://images.unsplash.com/photo-1504680177321-2e6a879aac86?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3',
    genre: 'Bollywood',
  },
  {
    id: 'track_10',
    title: 'Jazz Cafe',
    artist: 'Smooth Jazz',
    duration: 228,
    coverUrl: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=200&h=200&fit=crop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3',
    genre: 'Jazz',
  },
];

export const trackGenres = ['All', 'Lo-Fi', 'Synthwave', 'EDM', 'Tropical', 'Bass', 'Acoustic', 'Hip-Hop', 'Ambient', 'Bollywood', 'Jazz'];
