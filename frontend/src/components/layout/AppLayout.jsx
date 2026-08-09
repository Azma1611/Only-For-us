import { Outlet, useLocation } from 'react-router';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileNav from './MobileNav';
import Modal from '@/components/ui/Modal';
import ThemeBackground from '@/components/ui/ThemeBackground';

import useUIStore from '@/store/uiStore';
import useMediaQuery from '@/hooks/useMediaQuery';
import useSocketStore from '@/store/socketStore';

import { useEffect } from 'react';

/**
 * Main app layout with sidebar + topbar for authenticated pages.
 * Initializes Socket.IO connection and mood theme on mount.
 */
export default function AppLayout() {
  const { sidebarOpen, searchOpen, toggleSearch } = useUIStore();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const location = useLocation();
  const isChatPage = location.pathname === '/chat';
  
  const connectSocket = useSocketStore((state) => state.connectSocket);
  const disconnectSocket = useSocketStore((state) => state.disconnectSocket);



  useEffect(() => {
    connectSocket();
    return () => {
      disconnectSocket();
    };
  }, [connectSocket, disconnectSocket]);

  return (
    <div className="app-layout min-h-screen relative theme-transition">
      <ThemeBackground />

      {/* Sidebar */}
      <Sidebar />
      
      {/* Mobile Navigation */}
      <MobileNav />

      {/* Main content area */}
      <div
        className="relative z-10 transition-all duration-300 ease-[var(--ease-smooth)]"
        style={{
          marginLeft: isDesktop ? '104px' : '0px',
        }}
      >
        {/* Topbar */}
        <Topbar />

        {/* Page content */}
        <div className={isChatPage ? "w-full h-[calc(100vh-96px)] relative z-10 overflow-hidden px-4 md:px-6 lg:px-8 pb-4 md:pb-6" : "page-container relative z-10 pb-24 lg:pb-8"}>
          <Outlet />
        </div>
      </div>

      {/* Global Search Modal */}
      <Modal isOpen={searchOpen} onClose={toggleSearch} title="Search">
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Type to search..."
            className="w-full px-4 py-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            autoFocus
          />
          <p className="text-sm text-[var(--text-secondary)] text-center">
            No results found. Try searching for "Dashboard".
          </p>
        </div>
      </Modal>
    </div>
  );
}
