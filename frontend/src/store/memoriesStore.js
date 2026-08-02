import { create } from 'zustand';
import memoriesService from '../services/memoriesService';
import toast from 'react-hot-toast';

const norm = (item) => item ? { ...item, _id: item._id || item.id, id: item.id || item._id } : null;
const normList = (arr) => Array.isArray(arr) ? arr.map(norm) : [];
const getId = (item) => item ? (item._id || item.id) : null;

const useMemoriesStore = create((set, get) => ({
  memories: [],
  albums: [],
  loveLetters: [],
  milestones: [],
  isLoading: false,

  fetchMemories: async (params = {}) => {
    set({ isLoading: true });
    try {
      const data = await memoriesService.getMemories(params);
      set({ memories: normList(data.data?.memories || data.memories), isLoading: false });
    } catch (error) {
      toast.error('Failed to load memories');
      set({ isLoading: false });
    }
  },

  fetchAlbums: async () => {
    try {
      const data = await memoriesService.getAlbums();
      set({ albums: normList(data.data?.albums || data.albums) });
    } catch (error) {
      console.error(error);
    }
  },

  fetchLoveLetters: async () => {
    try {
      const data = await memoriesService.getLoveLetters();
      set({ loveLetters: normList(data.data?.letters || data.letters) });
    } catch (error) {
      console.error(error);
    }
  },

  fetchMilestones: async () => {
    try {
      const data = await memoriesService.getMilestones();
      set({ milestones: normList(data.data?.milestones || data.milestones) });
    } catch (error) {
      console.error(error);
    }
  },

  handleSocketUpdate: (update) => {
    const { type, action, data } = update;
    const normalizedData = norm(data);
    const targetId = getId(data);
    
    if (type === 'memory') {
      if (action === 'created') set((state) => ({ memories: [normalizedData, ...state.memories] }));
      if (action === 'updated') set((state) => ({ memories: state.memories.map(m => getId(m) === targetId ? normalizedData : m) }));
      if (action === 'deleted') set((state) => ({ memories: state.memories.filter(m => getId(m) !== targetId) }));
    }
    
    if (type === 'album') {
      if (action === 'created') set((state) => ({ albums: [normalizedData, ...state.albums] }));
      if (action === 'deleted') set((state) => ({ albums: state.albums.filter(a => getId(a) !== targetId) }));
    }
    
    if (type === 'loveletter') {
      if (action === 'created') set((state) => ({ loveLetters: [normalizedData, ...state.loveLetters] }));
      if (action === 'updated') set((state) => ({ loveLetters: state.loveLetters.map(l => getId(l) === targetId ? normalizedData : l) }));
      if (action === 'deleted') set((state) => ({ loveLetters: state.loveLetters.filter(l => getId(l) !== targetId) }));
    }
    
    if (type === 'milestone') {
      if (action === 'created') set((state) => ({ milestones: [normalizedData, ...state.milestones] }));
      if (action === 'deleted') set((state) => ({ milestones: state.milestones.filter(m => getId(m) !== targetId) }));
    }
  }
}));

export default useMemoriesStore;
