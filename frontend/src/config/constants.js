// API Configuration
export const API_BASE_URL = import.meta.env.VITE_API_URL;

// Route paths — Phase 1 only
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  PROFILE: '/profile',
  CHAT: '/chat',
  CALENDAR: '/calendar',
  PLANNER: '/planner',
  FINANCE: '/finance',
  MEMORIES: '/memories',
  ECOSYSTEM: '/lifestyle',
  LIFESTYLE: '/lifestyle',
  AI_ASSISTANT: '/ai',
  NOTIFICATIONS: '/notifications',
  SETTINGS: '/settings',
  MEDIA: '/media',
};

// App metadata
export const APP_NAME = 'Only For Us';
export const APP_DESCRIPTION = 'The most beautiful relationship management platform';
export const APP_VERSION = '1.0.0';

// Theme
export const THEMES = {
  LIGHT: 'light',
  DARK: 'dark',
  AUTO: 'auto',
};

// Application Moods — Emotion-driven dynamic theme variations
export const MOODS = [
  { id: 'romantic', label: 'Romantic', icon: 'Heart', color: '#E11D48', gradient: 'from-rose-500 to-pink-500' },
  { id: 'playful', label: 'Playful', icon: 'Smile', color: '#F59E0B', gradient: 'from-amber-400 to-orange-500' },
  { id: 'calm', label: 'Calm', icon: 'Cloud', color: '#0EA5E9', gradient: 'from-sky-400 to-blue-500' },
  { id: 'passionate', label: 'Passionate', icon: 'Flame', color: '#DC2626', gradient: 'from-red-600 to-rose-600' },
  { id: 'dreamy', label: 'Dreamy', icon: 'Moon', color: '#8B5CF6', gradient: 'from-violet-500 to-purple-600' },
];

// Navigation items for sidebar — Phase 1
export const NAV_ITEMS = [
  { path: ROUTES.DASHBOARD, label: 'Dashboard', icon: 'LayoutDashboard' },
  { path: ROUTES.CHAT, label: 'Chat', icon: 'MessageCircle' },
  { path: ROUTES.CALENDAR, label: 'Calendar', icon: 'Calendar' },
  { path: ROUTES.PLANNER, label: 'Planner', icon: 'ClipboardList' },
  { path: ROUTES.FINANCE, label: 'Finance', icon: 'Wallet' },
  { path: ROUTES.MEMORIES, label: 'Memories', icon: 'BookOpen' },
  { path: ROUTES.MEDIA, label: 'Shared Media', icon: 'ImageIcon' },
  { path: ROUTES.ECOSYSTEM, label: 'Lifestyle', icon: 'Compass' },
  { path: ROUTES.AI_ASSISTANT, label: 'AI Assistant', icon: 'Sparkles' },
  { path: ROUTES.NOTIFICATIONS, label: 'Notifications', icon: 'Bell' },
  { path: ROUTES.SETTINGS, label: 'Settings', icon: 'Settings' },
  { path: ROUTES.PROFILE, label: 'Profile', icon: 'User' },
];
