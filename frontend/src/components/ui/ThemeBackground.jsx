import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import useThemeStore from '@/store/themeStore';

const backgroundVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.7, ease: "easeInOut" } },
  exit: { opacity: 0, transition: { duration: 0.7, ease: "easeInOut" } }
};

const PurpleBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <motion.div 
      className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] opacity-30 dark:opacity-20"
      style={{
        background: 'radial-gradient(circle at 50% 50%, var(--color-primary-100) 0%, transparent 60%)'
      }}
      animate={{
        rotate: [0, 90, 180, 270, 360],
        scale: [1, 1.1, 1, 0.9, 1],
      }}
      transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
    />
    <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[var(--color-primary)] rounded-full mix-blend-multiply filter blur-[100px] opacity-20 dark:opacity-10 animate-pulse" style={{ animationDuration: '8s' }} />
    <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[var(--color-secondary)] rounded-full mix-blend-multiply filter blur-[120px] opacity-20 dark:opacity-10 animate-pulse" style={{ animationDuration: '10s' }} />
  </div>
);

const LoveBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div className="absolute top-1/4 left-1/4 w-[400px] h-[400px] bg-[var(--color-primary)] rounded-full mix-blend-multiply filter blur-[80px] opacity-20 dark:opacity-15 animate-pulse" style={{ animationDuration: '6s' }} />
    <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-[var(--color-primary-light)] rounded-full mix-blend-multiply filter blur-[100px] opacity-20 dark:opacity-15 animate-pulse" style={{ animationDuration: '8s' }} />
    {/* Floating Particles */}
    {Array.from({ length: 15 }).map((_, i) => (
      <motion.div
        key={i}
        className="absolute rounded-full bg-[var(--color-primary)] opacity-20"
        style={{
          width: Math.random() * 20 + 10,
          height: Math.random() * 20 + 10,
          left: `${Math.random() * 100}%`,
          top: `${Math.random() * 100}%`,
        }}
        animate={{
          y: [0, -100, 0],
          x: [0, Math.random() * 50 - 25, 0],
          opacity: [0.1, 0.3, 0.1],
        }}
        transition={{
          duration: Math.random() * 10 + 10,
          repeat: Infinity,
          ease: "easeInOut",
          delay: Math.random() * 5,
        }}
      />
    ))}
  </div>
);

const SadBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[var(--color-primary-50)] opacity-50" />
    <div className="absolute top-0 w-full h-[500px] bg-gradient-to-b from-[var(--color-primary-100)] to-transparent opacity-30" />
    {/* Falling Rain/Fog */}
    {Array.from({ length: 30 }).map((_, i) => (
      <motion.div
        key={i}
        className="absolute bg-[var(--color-primary-light)] opacity-20"
        style={{
          width: Math.random() > 0.5 ? 2 : 1,
          height: Math.random() * 30 + 10,
          left: `${Math.random() * 100}%`,
          top: `-10%`,
        }}
        animate={{
          y: ['0vh', '110vh'],
        }}
        transition={{
          duration: Math.random() * 2 + 1.5,
          repeat: Infinity,
          ease: "linear",
          delay: Math.random() * 2,
        }}
      />
    ))}
  </div>
);

const AngryBackground = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none">
    <div className="absolute bottom-0 w-full h-[600px] bg-gradient-to-t from-[var(--color-primary-100)] to-transparent opacity-40 dark:opacity-30" />
    <motion.div 
      className="absolute bottom-[-20%] left-[-10%] w-[120%] h-[50%] bg-[var(--color-primary)] filter blur-[150px] opacity-20"
      animate={{ y: [0, -20, 0], opacity: [0.15, 0.25, 0.15] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
    />
    {/* Embers */}
    {Array.from({ length: 25 }).map((_, i) => (
      <motion.div
        key={i}
        className="absolute rounded-full bg-[var(--color-primary-light)]"
        style={{
          width: Math.random() * 6 + 2,
          height: Math.random() * 6 + 2,
          left: `${Math.random() * 100}%`,
          bottom: `-5%`,
          opacity: Math.random() * 0.5 + 0.2,
        }}
        animate={{
          y: [0, -window.innerHeight * (Math.random() * 0.5 + 0.5)],
          x: [0, Math.random() * 100 - 50],
          opacity: [0.8, 0],
        }}
        transition={{
          duration: Math.random() * 3 + 2,
          repeat: Infinity,
          ease: "easeOut",
          delay: Math.random() * 2,
        }}
      />
    ))}
  </div>
);

const ThemeBackground = () => {
  const mood = useThemeStore(s => s.mood);

  return (
    <div className="fixed inset-0 pointer-events-none z-[-1] bg-[var(--bg-primary)] theme-transition">
      <AnimatePresence mode="wait">
        <motion.div
          key={mood}
          variants={backgroundVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="absolute inset-0"
        >
          {mood === 'purple' && <PurpleBackground />}
          {mood === 'love' && <LoveBackground />}
          {mood === 'sad' && <SadBackground />}
          {mood === 'angry' && <AngryBackground />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default memo(ThemeBackground);
