import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Sun, Palette, Heart, CloudRain, Flame } from 'lucide-react';
import useThemeStore from '@/store/themeStore';

const MOODS = [
  { id: 'purple', icon: Palette, label: 'Normal' },
  { id: 'love', icon: Heart, label: 'Love' },
  { id: 'sad', icon: CloudRain, label: 'Sad' },
  { id: 'angry', icon: Flame, label: 'Angry' }
];

export default function ThemeSelector() {
  const { theme, resolvedTheme, setTheme, mood, setMood } = useThemeStore();
  const [isOpen, setIsOpen] = useState(false);

  const toggleMode = (e) => {
    e.stopPropagation();
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const currentMood = MOODS.find(m => m.id === mood) || MOODS[0];
  const CurrentIcon = currentMood.icon;

  return (
    <div className="relative">
      <motion.button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors theme-transition"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        <CurrentIcon className="w-4 h-4" />
        <span className="hidden sm:inline text-sm font-medium">{currentMood.label}</span>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 top-full mt-2 w-48 p-2 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-color)] shadow-[var(--shadow-elevated)] z-50 theme-transition flex flex-col gap-1"
            >
              {/* Mode Toggle */}
              <button
                onClick={toggleMode}
                className="flex items-center justify-between w-full px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] rounded-xl transition-colors theme-transition"
              >
                <span>{resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div className="h-px bg-[var(--border-light)] my-1" />

              {/* Moods */}
              {MOODS.map(m => (
                <button
                  key={m.id}
                  onClick={() => {
                    setMood(m.id);
                    setIsOpen(false);
                  }}
                  className={`flex items-center gap-3 px-3 py-2 text-sm rounded-xl transition-colors theme-transition ${
                    mood === m.id
                      ? 'bg-[var(--color-primary-100)] text-[var(--color-primary)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <m.icon className="w-4 h-4" />
                  {m.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
