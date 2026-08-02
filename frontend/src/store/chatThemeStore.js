import { create } from 'zustand';

export const PRESET_WALLPAPERS = [
  {
    id: 'default',
    type: 'default',
    name: 'Default Theme',
    value: null,
    preview: 'bg-[var(--bg-primary)]'
  },
  {
    id: 'romantic_love',
    type: 'gradient',
    name: 'Romantic Rose',
    value: 'linear-gradient(135deg, rgba(244, 114, 182, 0.22) 0%, rgba(251, 113, 133, 0.08) 50%, rgba(168, 85, 247, 0.15) 100%)',
    preview: 'bg-gradient-to-br from-pink-500/30 via-rose-500/20 to-purple-500/20'
  },
  {
    id: 'starry_night',
    type: 'gradient',
    name: 'Starry Indigo',
    value: 'linear-gradient(135deg, rgba(30, 27, 75, 0.85) 0%, rgba(49, 46, 129, 0.7) 50%, rgba(15, 23, 42, 0.9) 100%)',
    preview: 'bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-950 text-white'
  },
  {
    id: 'dreamy_pastel',
    type: 'gradient',
    name: 'Dreamy Lavender',
    value: 'linear-gradient(135deg, rgba(168, 85, 247, 0.2) 0%, rgba(236, 72, 153, 0.1) 50%, rgba(99, 102, 241, 0.15) 100%)',
    preview: 'bg-gradient-to-br from-purple-500/30 via-pink-500/20 to-indigo-500/20'
  },
  {
    id: 'sunset_glow',
    type: 'gradient',
    name: 'Sunset Love',
    value: 'linear-gradient(135deg, rgba(251, 146, 60, 0.22) 0%, rgba(244, 63, 94, 0.15) 50%, rgba(236, 72, 153, 0.18) 100%)',
    preview: 'bg-gradient-to-br from-orange-500/30 via-rose-500/20 to-pink-500/20'
  },
  {
    id: 'minimal_dark',
    type: 'gradient',
    name: 'Midnight Velvet',
    value: 'linear-gradient(180deg, rgba(15, 23, 42, 0.92) 0%, rgba(2, 6, 23, 0.96) 100%)',
    preview: 'bg-slate-950 text-white'
  },
  {
    id: 'ocean_breeze',
    type: 'gradient',
    name: 'Ocean Teal',
    value: 'linear-gradient(135deg, rgba(6, 182, 212, 0.2) 0%, rgba(14, 165, 233, 0.12) 50%, rgba(59, 130, 246, 0.18) 100%)',
    preview: 'bg-gradient-to-br from-cyan-500/30 via-sky-500/20 to-blue-500/20'
  }
];

const STORAGE_KEY_WALLPAPER = 'onlyforus_chat_wallpaper';
const STORAGE_KEY_GALLERY = 'onlyforus_chat_wallpapers_gallery';

const loadStoredWallpaper = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_WALLPAPER);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Failed to load chat wallpaper:', e);
  }
  return PRESET_WALLPAPERS[0];
};

const loadStoredGallery = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_GALLERY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Failed to load custom wallpaper gallery:', e);
  }
  return [];
};

export const useChatThemeStore = create((set, get) => ({
  wallpaper: loadStoredWallpaper(),
  customGallery: loadStoredGallery(),

  setWallpaper: (wallpaper) => {
    set({ wallpaper });
    try {
      localStorage.setItem(STORAGE_KEY_WALLPAPER, JSON.stringify(wallpaper));
    } catch (e) {
      console.error('Failed to save chat wallpaper:', e);
    }
  },

  addToGallery: (item) => {
    const newId = `custom_${Date.now()}`;
    const newItem = {
      id: newId,
      type: 'image',
      name: item.name || 'Custom Wallpaper',
      value: item.value, // URL or dataURI
      createdAt: new Date().toISOString()
    };

    const updatedGallery = [newItem, ...get().customGallery];
    set({ customGallery: updatedGallery, wallpaper: newItem });

    try {
      localStorage.setItem(STORAGE_KEY_GALLERY, JSON.stringify(updatedGallery));
      localStorage.setItem(STORAGE_KEY_WALLPAPER, JSON.stringify(newItem));
    } catch (e) {
      console.error('Failed to save custom wallpaper to gallery:', e);
    }
    return newItem;
  },

  removeFromGallery: (id) => {
    const updatedGallery = get().customGallery.filter(w => w.id !== id);
    let currentWallpaper = get().wallpaper;
    if (currentWallpaper.id === id) {
      currentWallpaper = PRESET_WALLPAPERS[0];
      try {
        localStorage.setItem(STORAGE_KEY_WALLPAPER, JSON.stringify(currentWallpaper));
      } catch (e) {}
    }

    set({ customGallery: updatedGallery, wallpaper: currentWallpaper });
    try {
      localStorage.setItem(STORAGE_KEY_GALLERY, JSON.stringify(updatedGallery));
    } catch (e) {
      console.error('Failed to remove custom wallpaper:', e);
    }
  }
}));

export default useChatThemeStore;
