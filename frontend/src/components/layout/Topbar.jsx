import { Bell, Search, Menu } from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router';
import { useEffect } from 'react';
import ThemeSelector from '@/components/ui/ThemeSelector';
import Avatar from '@/components/ui/Avatar';
import useAuthStore from '@/store/authStore';
import useUIStore from '@/store/uiStore';
import { useNotificationStore } from '@/store/notificationStore';
import { useState } from 'react';

export default function Topbar() {
  const { user } = useAuthStore();
  const { toggleSearch } = useUIStore();
  const { unreadCount, fetchNotifications } = useNotificationStore();
  const navigate = useNavigate();


  // Fetch initial notifications for count
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div className="px-4 py-4 lg:px-8 sticky top-0 z-40 pointer-events-none">
      <header className="pointer-events-auto h-16 flex items-center justify-between px-6 bg-[var(--bg-primary)] backdrop-blur-xl border border-[var(--color-primary)]/30 rounded-full shadow-sm mood-navbar transition-all duration-500">
        {/* Left */}
      <div className="flex items-center gap-3">
        {/* Search */}
        <motion.button
          className="p-2 rounded-xl bg-[var(--bg-tertiary)] text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-colors"
          onClick={toggleSearch}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Search className="w-5 h-5" />
        </motion.button>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">


        {/* Theme toggle */}
        <ThemeSelector />

        {/* Notifications */}
        <motion.button
          onClick={() => navigate('/notifications')}
          className="relative p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Bell className="w-5 h-5" />
          {/* Notification badge */}
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 text-[10px] font-bold text-white rounded-full bg-[var(--color-primary)] ring-2 ring-[var(--bg-primary)] flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </motion.button>

        {/* User avatar */}
        <motion.button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
          whileHover={{ scale: 1.02 }}
        >
          <Avatar name={user?.name || 'User'} src={user?.avatar} size="sm" />
          <span className="hidden sm:block text-sm font-medium text-[var(--text-primary)]">
            {user?.name || 'User'}
          </span>
        </motion.button>
      </div>
      </header>


    </div>
  );
}

