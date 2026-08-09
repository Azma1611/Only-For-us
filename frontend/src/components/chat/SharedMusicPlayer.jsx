import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play, Pause, SkipBack, SkipForward, Repeat, Shuffle,
  Volume2, VolumeX, Music, Upload, Plus, Trash2, X, Disc, ExternalLink
} from 'lucide-react';
import useMusicStore from '@/store/musicStore';
import { API_BASE_URL } from '@/config/constants';
import toast from 'react-hot-toast';

export default function SharedMusicPlayer({ onClose }) {
  const {
    playlist, currentSong, isPlaying, progress, volume, repeat, shuffle, isPlayerOpen, setIsPlayerOpen,
    fetchPlaylist, playSong, togglePlay, seekTo, nextSong, prevSong,
    setVolume, toggleRepeat, toggleShuffle, addSpotifySong, uploadAudioFile, deleteSong
  } = useMusicStore();

  const [activeTab, setActiveTab] = useState('player'); // 'player' | 'playlist' | 'add'
  const [addMode, setAddMode] = useState('upload'); // 'upload' | 'spotify'
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const audioRef = useRef(null);

  useEffect(() => {
    fetchPlaylist();
  }, [fetchPlaylist]);

  // Handle actual audio element playback
  useEffect(() => {
    if (audioRef.current && currentSong?.audioUrl) {
      const srcUrl = currentSong.audioUrl.startsWith('/uploads')
        ? `${API_BASE_URL.replace('/api', '')}${currentSong.audioUrl}`
        : currentSong.audioUrl;
      if (audioRef.current.src !== srcUrl && srcUrl) {
        audioRef.current.src = srcUrl;
        audioRef.current.load();
      }
      audioRef.current.volume = volume;
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  }, [currentSong, isPlaying, volume]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      seekTo(audioRef.current.currentTime, false);
    }
  };

  const handleAudioEnded = () => {
    if (repeat === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      nextSong(true);
    }
  };

  const handleSeekChange = (e) => {
    const newTime = parseFloat(e.target.value);
    seekTo(newTime, true);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      toast.error('Please select an audio file (MP3, WAV, M4A)');
      return;
    }
    setIsUploading(true);
    try {
      await uploadAudioFile(file, { title: title || file.name, artist: artist || 'Unknown Artist' });
      setFile(null);
      setTitle('');
      setArtist('');
      setActiveTab('playlist');
    } catch (err) {
      // toast shown in store
    } finally {
      setIsUploading(false);
    }
  };

  const handleSpotifySubmit = async (e) => {
    e.preventDefault();
    if (!title || !artist) {
      toast.error('Please enter title and artist');
      return;
    }
    await addSpotifySong({
      title,
      artist,
      duration: 180,
      spotifyUrl
    });
    setTitle('');
    setArtist('');
    setSpotifyUrl('');
    setActiveTab('playlist');
  };

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleCloseModal = () => {
    if (onClose) onClose();
    else setIsPlayerOpen(false);
  };

  return (
    <>
      {/* Hidden Audio Player for MP3/WAV/M4A - Always active */}
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleAudioEnded}
        className="hidden"
      />

      <AnimatePresence>
        {isPlayerOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25 }}
              className="w-full max-w-[340px] bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-2xl flex flex-col text-[var(--text-primary)]"
            >
              {/* Compact Header */}
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--card)]">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-[var(--primary)]/20 flex items-center justify-center text-[var(--primary)]">
                    <Disc className={`w-3.5 h-3.5 ${isPlaying ? 'animate-spin' : ''}`} />
                  </div>
                  <div>
                    <h3 className="font-bold text-xs leading-none">Listen Together</h3>
                    <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Synchronized Music Box</p>
                  </div>
                </div>
                <button
                  onClick={handleCloseModal}
                  className="p-1.5 rounded-full hover:bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

        {/* Compact Tabs */}
        <div className="flex border-b border-[var(--border)] bg-[var(--background)]">
          {[
            { id: 'player', label: 'Now Playing' },
            { id: 'playlist', label: `Playlist (${playlist.length})` },
            { id: 'add', label: '+ Add Song' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-1.5 text-[11px] font-bold transition-all relative ${
                activeTab === tab.id
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="music-tab-bar"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--primary)]"
                />
              )}
            </button>
          ))}
        </div>

        {/* Compact Tab Content */}
        <div className="p-3 flex-1 max-h-52 overflow-y-auto">
          {activeTab === 'player' && (
            <div className="flex flex-col space-y-2.5">
              {/* Sleek Side-by-Side Artwork & Track Info */}
              <div className="flex items-center space-x-2.5 bg-[var(--background)] p-2 rounded-xl border border-[var(--border)]">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-gradient-to-tr from-[var(--primary)]/30 to-purple-500/30 flex items-center justify-center shrink-0 shadow">
                  {currentSong?.albumCover ? (
                    <img
                      src={currentSong.albumCover}
                      alt={currentSong.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc className={`w-6 h-6 text-[var(--primary)] ${isPlaying ? 'animate-spin' : ''}`} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--primary)] px-1.5 py-0.5 rounded-full bg-[var(--primary)]/10">
                      {currentSong?.source ? currentSong.source.toUpperCase() : 'SHARED'}
                    </span>
                    {currentSong?.spotifyUrl && (
                      <a
                        href={currentSong.spotifyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-0.5 text-[10px] text-green-500 hover:underline"
                      >
                        <span>Spotify</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                  <h4 className="text-xs font-bold truncate mt-1 text-[var(--text-primary)]">
                    {currentSong?.title || 'No Song Selected'}
                  </h4>
                  <p className="text-[10px] text-[var(--text-secondary)] truncate">
                    {currentSong?.artist || 'Select a song from playlist'}
                  </p>
                </div>
              </div>

              {/* Compact Progress Scrubber */}
              <div className="space-y-1">
                <input
                  type="range"
                  min="0"
                  max={currentSong?.duration || 180}
                  value={progress}
                  onChange={handleSeekChange}
                  className="w-full accent-[var(--primary)] cursor-pointer h-1 bg-[var(--border)] rounded-lg"
                />
                <div className="flex justify-between text-[9px] font-semibold text-[var(--text-secondary)]">
                  <span>{formatTime(progress)}</span>
                  <span>{formatTime(currentSong?.duration || 180)}</span>
                </div>
              </div>

              {/* All Controls in One Single Row */}
              <div className="flex items-center justify-between pt-0.5">
                <div className="flex items-center space-x-1">
                  <button
                    onClick={toggleShuffle}
                    className={`p-1 rounded-md transition-colors ${
                      shuffle ? 'text-[var(--primary)] bg-[var(--primary)]/10' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                    title="Shuffle"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={toggleRepeat}
                    className={`p-1 rounded-md transition-colors ${
                      repeat !== 'off' ? 'text-[var(--primary)] bg-[var(--primary)]/10' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                    title={`Repeat (${repeat})`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center space-x-1.5">
                  <button
                    onClick={() => prevSong(true)}
                    className="p-1.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--background)] transition-colors"
                    title="Previous"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => togglePlay(true)}
                    className="p-2 rounded-full bg-[var(--primary)] text-white hover:opacity-90 transition-transform active:scale-95 shadow-md"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                  </button>

                  <button
                    onClick={() => nextSong(true)}
                    className="p-1.5 rounded-full text-[var(--text-primary)] hover:bg-[var(--background)] transition-colors"
                    title="Next"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center space-x-1 w-16">
                  <Volume2 className="w-3 h-3 text-[var(--text-secondary)] shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={e => setVolume(parseFloat(e.target.value))}
                    className="w-full accent-[var(--primary)] cursor-pointer h-1 bg-[var(--border)] rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'playlist' && (
            <div className="space-y-2">
              {playlist.length === 0 ? (
                <div className="text-center py-6 text-[var(--text-secondary)] text-xs">
                  <Music className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p>No shared songs yet. Click "+ Add Song" to upload!</p>
                </div>
              ) : (
                playlist.map((song) => {
                  const isCurrent = (currentSong?.id || currentSong?._id) === (song.id || song._id);
                  return (
                    <div
                      key={song.id || song._id}
                      onClick={() => playSong(song, true)}
                      className={`flex items-center justify-between p-2 rounded-xl border transition-all cursor-pointer ${
                        isCurrent
                          ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                          : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--background)]'
                      }`}
                    >
                      <div className="flex items-center space-x-2 truncate">
                        <div className="w-7 h-7 rounded-lg bg-purple-500/20 flex items-center justify-center shrink-0">
                          <Disc className={`w-3.5 h-3.5 ${isCurrent && isPlaying ? 'animate-spin text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`} />
                        </div>
                        <div className="truncate">
                          <h5 className="font-semibold text-xs truncate">{song.title}</h5>
                          <p className="text-[10px] text-[var(--text-secondary)] truncate">{song.artist}</p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSong(song.id || song._id);
                        }}
                        className="p-1 text-[var(--text-secondary)] hover:text-red-500 rounded-lg hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'add' && (
            <div className="space-y-3">
              <div className="flex border border-[var(--border)] rounded-lg overflow-hidden p-0.5 bg-[var(--background)]">
                <button
                  onClick={() => setAddMode('upload')}
                  className={`flex-1 py-1 rounded-md text-[10px] font-bold transition-colors ${
                    addMode === 'upload' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Upload Audio File
                </button>
                <button
                  onClick={() => setAddMode('spotify')}
                  className={`flex-1 py-1 rounded-md text-[10px] font-bold transition-colors ${
                    addMode === 'spotify' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Spotify / Local
                </button>
              </div>

              {addMode === 'upload' ? (
                <form onSubmit={handleUploadSubmit} className="space-y-2.5">
                  <div>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={e => setFile(e.target.files[0])}
                      className="w-full text-xs text-[var(--text-primary)] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-[var(--primary)] file:text-white"
                      required
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="Song Title (optional)"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={artist}
                      onChange={e => setArtist(e.target.value)}
                      placeholder="Artist Name (optional)"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="w-full py-2 rounded-lg bg-[var(--primary)] text-white font-bold text-xs hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center space-x-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploading ? 'Uploading...' : 'Upload & Share'}</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSpotifySubmit} className="space-y-2.5">
                  <div>
                    <input
                      type="text"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                      placeholder="Song Title *"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                      required
                    />
                  </div>
                  <div>
                    <input
                      type="text"
                      value={artist}
                      onChange={e => setArtist(e.target.value)}
                      placeholder="Artist *"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                      required
                    />
                  </div>
                  <div>
                    <input
                      type="url"
                      value={spotifyUrl}
                      onChange={e => setSpotifyUrl(e.target.value)}
                      placeholder="Spotify URL (optional)"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-[var(--primary)] text-white font-bold text-xs hover:opacity-90 transition-opacity flex items-center justify-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Share Song</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
