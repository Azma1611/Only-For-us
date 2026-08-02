import { NavLink, useLocation, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, LogOut, User, MessageCircle, Calendar, ClipboardList, Wallet, BookOpen, Target, Sparkles, Bell, Settings, Image as ImageIcon, Heart, Compass } from 'lucide-react';
import useUIStore from '@/store/uiStore';
import useAuthStore from '@/store/authStore';
import authService from '@/services/authService';
import { cn } from '@/lib/utils';
import { NAV_ITEMS } from '@/config/constants';
import Avatar from '@/components/ui/Avatar';

const iconMap = {
  LayoutDashboard,
  User,
  MessageCircle,
  Calendar,
  ClipboardList,
  Wallet,
  BookOpen,
  ImageIcon,
  Target,
  Compass,
  Sparkles,
  Bell,
  Settings,
};

export default function Sidebar() {
  const { addToast } = useUIStore();
  const { user, refreshToken, logout: storeLogout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      storeLogout();
      addToast({
        type: 'info',
        title: 'Signed out',
        message: 'Logged out successfully. See you soon! 💕',
      });
      navigate('/login');
    }
  };

  const isPaired = !!user?.relationship || !!user?.isConnected;

  return (
    <>
      {/* Floating Glass Sidebar */}
      <motion.aside
        className={cn(
          'fixed left-4 top-4 bottom-4 z-40 flex flex-col',
          'bg-[var(--sidebar-bg)] backdrop-blur-xl border border-[var(--glass-border)] rounded-[30px] shadow-[var(--glass-shadow)] mood-sidebar',
          'transition-all duration-500 ease-[var(--ease-spring)] w-20 hover:w-64 group',
          'hidden lg:flex overflow-hidden'
        )}
        initial={{ x: -100 }}
        animate={{ x: 0 }}
      >
        {/* Logo */}
        <div className="flex items-center gap-4 px-5 h-24 border-b border-[var(--border-color)]/50 shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center shrink-0 mood-transition">
            <Heart className="w-6 h-6 fill-current" />
          </div>
          <motion.span
            className="font-display font-bold text-xl text-[var(--color-primary)] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300 mood-transition"
          >
            Only For Us
          </motion.span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-6 space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = iconMap[item.icon] || LayoutDashboard;
            const isActive = location.pathname === item.path;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={cn(
                  'relative flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 overflow-hidden',
                  !isActive && 'text-[var(--text-secondary)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/5 hover:translate-x-1'
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-2xl bg-[var(--color-primary)]/10 border-2 border-[var(--color-primary)]/40 mood-transition"
                    transition={{ type: 'spring', damping: 20, stiffness: 200 }}
                  />
                )}
                <Icon 
                  className={cn(
                    'w-5 h-5 shrink-0 relative z-10 transition-transform duration-300', 
                    isActive ? 'text-[var(--color-primary)] scale-110' : 'group-hover:scale-110'
                  )} 
                />
                <span className={cn(
                  "relative z-10 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-[-10px] group-hover:translate-x-0",
                  isActive ? 'text-[var(--color-primary)]' : ''
                )}>
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom User Section */}
        <div className="px-3 py-4 border-t border-[var(--border-color)]/50 shrink-0">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-4 px-2 py-2 rounded-2xl hover:bg-[var(--bg-tertiary)] transition-colors overflow-hidden cursor-default">
              <div className="shrink-0 relative">
                <Avatar name={user?.name || 'User'} src={user?.avatar} size="sm" />
                <div className={cn(
                  "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[var(--sidebar-bg)]",
                  isPaired ? "bg-emerald-500" : "bg-amber-500"
                )} />
              </div>
              <div className="whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <p className="text-sm font-bold text-[var(--text-primary)] truncate max-w-[140px]">
                  {user?.name || 'User'}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  {isPaired ? 'Paired 💕' : 'Single'}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-300 text-[var(--color-error)] hover:bg-red-500/10 hover:translate-x-1 overflow-hidden"
            >
              <LogOut className="w-5 h-5 shrink-0 group-hover:scale-110 transition-transform duration-300" />
              <span className="whitespace-nowrap opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-[-10px] group-hover:translate-x-0">
                Sign Out
              </span>
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
}

