import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Check, Image as ImageIcon, Sparkles, Upload, 
  Trash2, Plus, Heart, Palette, Camera 
} from 'lucide-react';
import useChatThemeStore, { PRESET_WALLPAPERS } from '@/store/chatThemeStore';
import useMemoriesStore from '@/store/memoriesStore';
import mediaService from '@/services/mediaService';
import { API_BASE_URL } from '@/config/constants';
import toast from 'react-hot-toast';

export default function ChatThemeModal({ onClose }) {
  const { wallpaper, customGallery, setWallpaper, addToGallery, removeFromGallery } = useChatThemeStore();
  const { memories, fetchMemories, createMemory } = useMemoriesStore();

  const [activeTab, setActiveTab] = useState('presets'); // 'presets' | 'my_gallery' | 'add_new'
  const [addMethod, setAddMethod] = useState('memories'); // 'memories' | 'upload'
  const [selectedFile, setSelectedFile] = useState(null);
  const [wallpaperName, setWallpaperName] = useState('');
  const [saveToMemories, setSaveToMemories] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  // Filter existing image memories from Gallery
  const imageMemories = memories.filter(m => m.mediaType === 'image' || m.imageUrl || m.mediaUrl);

  const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('/uploads')) {
      return `${API_BASE_URL.replace('/api', '')}${url}`;
    }
    return url;
  };

  const handleSelectMemoryAsWallpaper = (memory) => {
    const url = getMediaUrl(memory.imageUrl || memory.mediaUrl);
    if (!url) return;
    addToGallery({
      name: memory.title || 'Gallery Memory',
      value: url
    });
    toast.success('Gallery photo added & set as chat background!');
    onClose();
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Please select an image file first');
      return;
    }
    setIsUploading(true);
    try {
      let imageUrl = '';
      try {
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('mediaType', 'image');
        const res = await mediaService.uploadMedia(formData);
        imageUrl = getMediaUrl(res.data?.url || res.url || res.data?.media?.url);
      } catch (uploadErr) {
        // Fallback to FileReader data URL
        imageUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(selectedFile);
        });
      }

      // 2. Add to Chat Wallpaper Gallery & set as current
      addToGallery({
        name: wallpaperName || selectedFile.name,
        value: imageUrl
      });

      // 3. Optionally add to Memories Gallery too
      if (saveToMemories) {
        try {
          await createMemory({
            title: wallpaperName || 'Chat Wallpaper',
            description: 'Uploaded as our custom chat background',
            imageUrl: imageUrl,
            mediaUrl: imageUrl,
            mediaType: 'image',
            date: new Date().toISOString().split('T')[0]
          });
        } catch (err) {
          console.error('Failed to save to Memories Gallery:', err);
        }
      }

      toast.success('Wallpaper added to gallery & applied to chat!');
      onClose();
    } catch (err) {
      toast.error('Failed to upload wallpaper image.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pt-16 bg-black/50 backdrop-blur-sm overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-[340px] bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-2xl flex flex-col text-[var(--text-primary)] max-h-[75vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--card)]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--primary)]/15 flex items-center justify-center text-[var(--primary)]">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm leading-tight">Chat Theme & Wallpapers</h3>
              <p className="text-[11px] text-[var(--text-secondary)]">Customize the chat box background</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[var(--background)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--border)] bg-[var(--background)]">
          {[
            { id: 'presets', label: 'Presets' },
            { id: 'my_gallery', label: `My Gallery (${customGallery.length})` },
            { id: 'add_new', label: '+ Add to Gallery' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2.5 text-xs font-bold transition-all relative ${
                activeTab === tab.id
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="chat-theme-tab-bar"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--primary)]"
                />
              )}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="p-4 flex-1 overflow-y-auto">
          {/* PRESETS TAB */}
          {activeTab === 'presets' && (
            <div className="grid grid-cols-2 gap-3">
              {PRESET_WALLPAPERS.map(preset => {
                const isSelected = wallpaper?.id === preset.id;
                return (
                  <div
                    key={preset.id}
                    onClick={() => {
                      setWallpaper(preset);
                      toast.success(`Chat theme changed to ${preset.name}`);
                    }}
                    className={`relative group rounded-2xl overflow-hidden border-2 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/30 scale-[0.99]'
                        : 'border-[var(--border)] hover:border-[var(--text-secondary)]'
                    }`}
                  >
                    <div 
                      className={`h-14 w-full flex items-center justify-center p-2 relative ${preset.preview}`}
                      style={preset.type === 'gradient' ? { background: preset.value } : undefined}
                    >
                      {isSelected && (
                        <div className="w-7 h-7 rounded-full bg-[var(--primary)] text-white flex items-center justify-center shadow-lg">
                          <Check className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5 bg-[var(--card)] border-t border-[var(--border)] flex items-center justify-between">
                      <span className="text-xs font-semibold truncate">{preset.name}</span>
                      <Sparkles className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MY WALLPAPER GALLERY TAB */}
          {activeTab === 'my_gallery' && (
            <div className="space-y-3">
              {customGallery.length === 0 ? (
                <div className="text-center py-10 text-[var(--text-secondary)]">
                  <ImageIcon className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-medium">No custom wallpapers added yet.</p>
                  <button
                    onClick={() => setActiveTab('add_new')}
                    className="mt-3 px-4 py-2 rounded-xl bg-[var(--primary)]/15 text-[var(--primary)] text-xs font-bold hover:bg-[var(--primary)]/25 transition-colors inline-flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Photo Wallpaper</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {customGallery.map(item => {
                    const isSelected = wallpaper?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setWallpaper(item);
                          toast.success('Custom wallpaper applied!');
                        }}
                        className={`relative group rounded-2xl overflow-hidden border-2 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/30'
                            : 'border-[var(--border)] hover:border-[var(--text-secondary)]'
                        }`}
                      >
                        <div className="h-16 w-full relative bg-[var(--background)]">
                          <img
                            src={item.value}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          {isSelected && (
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[var(--primary)] text-white flex items-center justify-center shadow-lg">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromGallery(item.id);
                              toast.success('Removed from gallery');
                            }}
                            className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                            title="Delete Wallpaper"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="p-2 bg-[var(--card)] border-t border-[var(--border)]">
                          <span className="text-xs font-semibold truncate block">{item.name}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ADD TO GALLERY TAB */}
          {activeTab === 'add_new' && (
            <div className="space-y-4">
              <div className="flex border border-[var(--border)] rounded-lg overflow-hidden p-0.5 bg-[var(--background)]">
                <button
                  onClick={() => setAddMethod('memories')}
                  className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    addMethod === 'memories' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  From Memories Gallery
                </button>
                <button
                  onClick={() => setAddMethod('upload')}
                  className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                    addMethod === 'upload' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Upload New Photo
                </button>
              </div>

              {addMethod === 'memories' ? (
                <div className="space-y-2">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Click any photo from your couple gallery to add & set as chat wallpaper:
                  </p>
                  {imageMemories.length === 0 ? (
                    <div className="text-center py-8 bg-[var(--background)] rounded-xl border border-[var(--border)] text-xs text-[var(--text-secondary)]">
                      No photo memories found in gallery yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                      {imageMemories.map((m, idx) => {
                        const url = getMediaUrl(m.imageUrl || m.mediaUrl);
                        return (
                          <div
                            key={m._id || m.id || idx}
                            onClick={() => handleSelectMemoryAsWallpaper(m)}
                            className="aspect-square rounded-xl overflow-hidden border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer relative group transition-all hover:scale-[1.02]"
                          >
                            <img
                              src={url}
                              alt={m.title || 'Memory'}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Plus className="w-5 h-5 text-white" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleUploadSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Choose Wallpaper Photo
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => setSelectedFile(e.target.files[0])}
                      className="w-full text-xs text-[var(--text-primary)] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[var(--primary)] file:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Wallpaper Title
                    </label>
                    <input
                      type="text"
                      value={wallpaperName}
                      onChange={e => setWallpaperName(e.target.value)}
                      placeholder="e.g. Our Vacation Photo"
                      className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <label className="flex items-center space-x-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={saveToMemories}
                      onChange={e => setSaveToMemories(e.target.checked)}
                      className="w-4 h-4 rounded text-[var(--primary)] accent-[var(--primary)]"
                    />
                    <span>Also add photo to our Memories Gallery</span>
                  </label>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="w-full py-2.5 rounded-xl bg-[var(--primary)] text-white font-bold text-xs hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center space-x-1.5"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isUploading ? 'Uploading & Setting...' : 'Upload & Set Wallpaper'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
