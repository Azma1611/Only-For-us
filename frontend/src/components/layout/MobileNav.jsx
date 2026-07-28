import { NavLink } from 'react-router';
import { LayoutDashboard, MessageCircle, Calendar, Target, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

const MOBILE_NAV_ITEMS = [
  { path: '/dashboard', icon: LayoutDashboard, label: 'Home' },
  { path: '/chat', icon: MessageCircle, label: 'Chat' },
  { path: '/calendar', icon: Calendar, label: 'Calendar' },
  { path: '/planner', icon: Target, label: 'Planner' },
  { path: '/profile', icon: User, label: 'Profile' },
];

export default function MobileNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex lg:hidden items-center justify-around bg-[var(--bg-primary)]/80 backdrop-blur-xl border-t border-[var(--border-color)] px-2 py-2 pb-[env(safe-area-inset-bottom,0.5rem)] shadow-[0_-5px_20px_-10px_rgba(0,0,0,0.1)] mood-navbar">
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => cn(
              'relative flex flex-col items-center justify-center w-14 sm:w-16 h-12 rounded-xl transition-all duration-300',
              isActive ? 'text-[var(--color-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
            )}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.div
                    layoutId="mobile-nav-active"
                    className="absolute inset-0 rounded-xl bg-[var(--color-primary)]/10"
                    transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                  />
                )}
                <Icon className={cn("w-5 h-5 relative z-10 transition-transform duration-300", isActive ? "scale-110" : "scale-100")} />
                <span className="text-[9px] sm:text-[10px] font-bold tracking-wide mt-1 relative z-10">{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
