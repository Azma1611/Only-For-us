import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Image as ImageIcon, Heart, Flag, X } from 'lucide-react';
import useMemoriesStore from '@/store/memoriesStore';
import memoriesService from '@/services/memoriesService';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import TimelineWorkspace from './workspaces/TimelineWorkspace';
import GalleryWorkspace from './workspaces/GalleryWorkspace';
import LettersWorkspace from './workspaces/LettersWorkspace';
import MilestonesWorkspace from './workspaces/MilestonesWorkspace';

const TABS = [
  { id: 'timeline', label: 'Timeline', icon: Clock },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  { id: 'letters', label: 'Love Letters', icon: Heart },
  { id: 'milestones', label: 'Milestones', icon: Flag },
];

export default function MemoriesPage() {
  const [activeTab, setActiveTab] = useState('timeline');
  const [timeCapsuleOpen, setTimeCapsuleOpen] = useState(false);
  const { fetchMemories, fetchAlbums, fetchLoveLetters, fetchMilestones } = useMemoriesStore();

  useEffect(() => {
    fetchMemories();
    fetchAlbums();
    fetchLoveLetters();
    fetchMilestones();
  }, [fetchMemories, fetchAlbums, fetchLoveLetters, fetchMilestones]);

  return (
    <div className="h-full flex flex-col pt-16 md:pt-0">
      {/* Header & Navigation */}
      <div className="px-4 md:px-8 pt-6 pb-4 shrink-0 bg-[var(--glass-bg)] backdrop-blur-3xl sticky top-0 z-20 border-b border-[var(--glass-border)]">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl md:text-3xl font-display font-bold text-white">
            Memories & Scrapbook
          </h1>
          <button
            onClick={() => setTimeCapsuleOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-medium transition-all duration-300 bg-[var(--color-primary)]/20 text-[var(--color-primary)] border border-[var(--color-primary)]/30 hover:bg-[var(--color-primary)] hover:text-white shadow-[0_0_15px_var(--color-primary-50)]"
          >
            <Clock className="w-4 h-4" />
            Time Capsule
          </button>
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none snap-x">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 whitespace-nowrap snap-start shrink-0 ${
                  isActive 
                    ? 'bg-[var(--color-primary)]/20 text-[var(--color-primary)] shadow-[0_0_15px_var(--color-primary-50)] border border-[var(--color-primary)]/30'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-gray-200 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'animate-pulse' : ''}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 custom-scrollbar relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(5px)' }}
            transition={{ duration: 0.3 }}
            className="h-full"
          >
            {activeTab === 'timeline' && <TimelineWorkspace />}
            {activeTab === 'gallery' && <GalleryWorkspace />}
            {activeTab === 'letters' && <LettersWorkspace />}
            {activeTab === 'milestones' && <MilestonesWorkspace />}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {timeCapsuleOpen && (
          <TimeCapsuleModal onClose={() => setTimeCapsuleOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function TimeCapsuleModal({ onClose }) {
  const [isUploading, setIsUploading] = useState(false);
  const [title, setTitle] = useState('');
  const [unlockDate, setUnlockDate] = useState('');

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!title || !unlockDate) return toast.error('Title and Unlock Date are required');
    
    setIsUploading(true);
    try {
      const data = { title, unlockDate, mediaType: 'text' };
      await memoriesService.createMemory(data);
      toast.success('Time Capsule buried safely!');
      onClose();
    } catch (err) {
      toast.error('Failed to create Time Capsule');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-3xl w-full max-w-md overflow-hidden shadow-2xl backdrop-blur-3xl"
      >
        <div className="flex items-center justify-between p-6 border-b border-[var(--glass-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--color-primary)]/20 flex items-center justify-center text-[var(--color-primary)]">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-xl font-display font-bold text-white">Bury Time Capsule</h3>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <form onSubmit={handleUpload} className="p-6 space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2 font-medium">Memory Title</label>
            <input 
              type="text" 
              value={title} 
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-[var(--bg-elevated)]/50 border border-[var(--border-color)] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[var(--color-primary)]"
              placeholder="A message for our 5th anniversary..."
              required
            />
          </div>
          
          <div>
            <label className="block text-sm text-gray-400 mb-2 font-medium">Unlock Date</label>
            <input 
              type="date" 
              value={unlockDate} 
              onChange={e => setUnlockDate(e.target.value)}
              className="w-full bg-[var(--bg-elevated)]/50 border border-[var(--border-color)] rounded-xl px-4 py-3 text-white focus:outline-none focus:border-[var(--color-primary)]"
              required
            />
            <p className="text-xs text-[var(--color-primary)] mt-2">This memory will be locked until the date you choose!</p>
          </div>
          
          <Button type="submit" className="w-full mt-6 py-4 rounded-xl font-bold bg-[var(--color-primary)] hover:opacity-90" disabled={isUploading}>
            {isUploading ? 'Burying...' : 'Bury Time Capsule'}
          </Button>
        </form>
      </motion.div>
    </div>
  );
}

