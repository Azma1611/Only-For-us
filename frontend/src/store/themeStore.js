import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Theme store — manages light/dark/auto theme preference
 */
const useThemeStore = create(
  persist(
    (set, get) => ({
      theme: 'auto', // 'light' | 'dark' | 'auto'
      resolvedTheme: 'dark', // The actual applied theme
      mood: 'purple', // 'purple' | 'love' | 'sad' | 'angry'

      setTheme: (theme) => {
        set({ theme });
        get().applyTheme(theme, get().mood);
      },

      setMood: (mood) => {
        set({ mood });
        get().applyTheme(get().theme, mood);
      },

      applyTheme: (theme, mood) => {
        let resolved = theme;
        if (theme === 'auto') {
          resolved = window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
        }
        document.documentElement.setAttribute('data-theme', resolved);
        document.documentElement.setAttribute('data-mood', mood);
        set({ resolvedTheme: resolved });
      },

      initTheme: () => {
        const { theme, mood, applyTheme } = get();
        applyTheme(theme, mood);

        // Listen for system theme changes
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener('change', () => {
          if (get().theme === 'auto') {
            get().applyTheme('auto', get().mood);
          }
        });
      },
    }),
    {
      name: 'ofu-theme',
      partialize: (state) => ({ theme: state.theme, mood: state.mood }),
    }
  )
);

export default useThemeStore;
