import { create } from 'zustand';
import musicService from '@/services/musicService';
import toast from 'react-hot-toast';
import useSocketStore from './socketStore';

const DEFAULT_SONGS = [
  {
    id: 'default-song-1',
    _id: 'default-song-1',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez • Love Playlist',
    duration: 178,
    source: 'spotify',
    spotifyUrl: 'https://open.spotify.com/track/0yLdNVWF3Srea0n6922Ggg',
    albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'default-song-2',
    _id: 'default-song-2',
    title: 'Perfect',
    artist: 'Ed Sheeran • Romantic Vibes',
    duration: 263,
    source: 'spotify',
    spotifyUrl: 'https://open.spotify.com/track/0tgVpDi06FyKpA1z0VMD4v',
    albumCover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=150&auto=format&fit=crop&q=80'
  },
  {
    id: 'default-song-3',
    _id: 'default-song-3',
    title: 'All of Me',
    artist: 'John Legend • Love Playlist',
    duration: 269,
    source: 'spotify',
    spotifyUrl: 'https://open.spotify.com/track/3U4isOIWM3VvDubwSI3y7a',
    albumCover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=150&auto=format&fit=crop&q=80'
  }
];

const useMusicStore = create((set, get) => ({
  playlist: DEFAULT_SONGS,
  currentSong: DEFAULT_SONGS[0],
  isPlaying: false,
  progress: 0,
  volume: 0.8,
  repeat: 'off', // 'off' | 'all' | 'one'
  shuffle: false,
  isPlayerOpen: false,
  isLoading: false,

  setIsPlayerOpen: (open) => set({ isPlayerOpen: open }),

  fetchPlaylist: async () => {
    set({ isLoading: true });
    try {
      const res = await musicService.getSharedSongs();
      const fetchedSongs = res.data?.songs || res.songs || [];
      const songs = fetchedSongs.length > 0 ? fetchedSongs : DEFAULT_SONGS;
      set({
        playlist: songs,
        currentSong: get().currentSong || songs[0],
        isLoading: false
      });
    } catch (err) {
      console.error('Failed to fetch shared songs:', err);
      set({
        playlist: DEFAULT_SONGS,
        currentSong: get().currentSong || DEFAULT_SONGS[0],
        isLoading: false
      });
    }
  },

  playSong: (song, emitSocket = true) => {
    if (!song) return;
    set({
      currentSong: song,
      isPlaying: true,
      progress: 0
    });

    if (emitSocket) {
      const socket = useSocketStore.getState().socket;
      if (socket && socket.connected) {
        socket.emit('music_play', {
          song,
          currentTime: 0,
          isPlaying: true
        });
      }
    }
  },

  togglePlay: (emitSocket = true) => {
    const { isPlaying, currentSong, progress } = get();
    if (!currentSong && get().playlist.length > 0) {
      get().playSong(get().playlist[0], emitSocket);
      return;
    }
    const nextPlaying = !isPlaying;
    set({ isPlaying: nextPlaying });

    if (emitSocket) {
      const socket = useSocketStore.getState().socket;
      if (socket && socket.connected) {
        socket.emit('music_control', {
          action: nextPlaying ? 'play' : 'pause',
          currentTime: progress
        });
      }
    }
  },

  seekTo: (time, emitSocket = true) => {
    set({ progress: time });
    if (emitSocket) {
      const socket = useSocketStore.getState().socket;
      if (socket && socket.connected) {
        socket.emit('music_control', {
          action: 'seek',
          currentTime: time
        });
      }
    }
  },

  nextSong: (emitSocket = true) => {
    const { playlist, currentSong, shuffle, repeat } = get();
    if (playlist.length === 0) return;

    let nextIndex = 0;
    if (currentSong) {
      const currentIndex = playlist.findIndex(
        s => (s.id || s._id) === (currentSong.id || currentSong._id)
      );
      if (shuffle) {
        nextIndex = Math.floor(Math.random() * playlist.length);
      } else if (currentIndex !== -1) {
        nextIndex = (currentIndex + 1) % playlist.length;
      }
    }
    const next = playlist[nextIndex];
    get().playSong(next, emitSocket);
  },

  prevSong: (emitSocket = true) => {
    const { playlist, currentSong, shuffle } = get();
    if (playlist.length === 0) return;

    let prevIndex = playlist.length - 1;
    if (currentSong) {
      const currentIndex = playlist.findIndex(
        s => (s.id || s._id) === (currentSong.id || currentSong._id)
      );
      if (shuffle) {
        prevIndex = Math.floor(Math.random() * playlist.length);
      } else if (currentIndex > 0) {
        prevIndex = currentIndex - 1;
      } else {
        prevIndex = playlist.length - 1;
      }
    }
    const prev = playlist[prevIndex];
    get().playSong(prev, emitSocket);
  },

  setVolume: (vol) => set({ volume: vol }),
  toggleRepeat: () => {
    const modes = ['off', 'all', 'one'];
    const nextMode = modes[(modes.indexOf(get().repeat) + 1) % modes.length];
    set({ repeat: nextMode });
  },
  toggleShuffle: () => set({ shuffle: !get().shuffle }),

  addSpotifySong: async ({ title, artist, albumCover, duration, spotifyUrl }) => {
    try {
      const res = await musicService.addSharedSong({
        title,
        artist,
        albumCover,
        duration,
        source: 'spotify',
        spotifyUrl
      });
      const song = res.data?.song || res.song;
      if (song) {
        set(state => ({
          playlist: [song, ...state.playlist]
        }));
        toast.success(`🎵 Shared "${song.title}" with partner`);
      }
    } catch (err) {
      toast.error('Failed to add Spotify song');
    }
  },

  uploadAudioFile: async (file, metadata) => {
    try {
      const res = await musicService.uploadSharedSong(file, metadata);
      const song = res.data?.song || res.song;
      if (song) {
        set(state => ({
          playlist: [song, ...state.playlist]
        }));
        toast.success(`🎵 Uploaded "${song.title}"`);
      }
      return song;
    } catch (err) {
      toast.error('Failed to upload audio file');
      throw err;
    }
  },

  deleteSong: async (id) => {
    try {
      await musicService.deleteSharedSong(id);
      set(state => ({
        playlist: state.playlist.filter(s => (s.id || s._id) !== id),
        currentSong:
          state.currentSong && (state.currentSong.id || state.currentSong._id) === id
            ? null
            : state.currentSong
      }));
      toast.success('Song removed');
    } catch (err) {
      toast.error('Failed to delete song');
    }
  },

  handleSocketEvent: (type, payload) => {
    if (type === 'music_play') {
      const { song, currentTime, isPlaying, senderName } = payload;
      set({
        currentSong: song,
        isPlaying: !!isPlaying,
        progress: currentTime || 0
      });
      if (song) {
        toast(`🎵 ${senderName || 'Partner'} is listening to "${song.title}" by ${song.artist}`, {
          icon: '🎧'
        });
      }
    } else if (type === 'music_control') {
      const { action, currentTime } = payload;
      if (action === 'play') {
        set({
          isPlaying: true,
          progress: currentTime !== undefined ? currentTime : get().progress
        });
      } else if (action === 'pause') {
        set({
          isPlaying: false,
          progress: currentTime !== undefined ? currentTime : get().progress
        });
      } else if (action === 'seek' && currentTime !== undefined) {
        set({ progress: currentTime });
      } else if (action === 'next') {
        get().nextSong(false);
      } else if (action === 'prev') {
        get().prevSong(false);
      }
    } else if (type === 'music_state_change') {
      const { action, data, senderName } = payload;
      if (action === 'song_added' && data) {
        set(state => {
          const exists = state.playlist.some(
            s => (s.id || s._id) === (data.id || data._id)
          );
          if (exists) return state;
          return { playlist: [data, ...state.playlist] };
        });
        toast(`🎵 ${senderName || 'Partner'} shared a song with you`, {
          icon: '🎶'
        });
      } else if (action === 'song_deleted' && data) {
        const delId = data.id || data._id;
        set(state => ({
          playlist: state.playlist.filter(s => (s.id || s._id) !== delId),
          currentSong:
            state.currentSong && (state.currentSong.id || state.currentSong._id) === delId
              ? null
              : state.currentSong
        }));
      }
    }
  }
}));

export default useMusicStore;
