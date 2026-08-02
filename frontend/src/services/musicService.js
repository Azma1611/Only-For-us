import api from './api';

const musicService = {
  getSharedSongs: async () => {
    const response = await api.get('/music');
    return response.data;
  },

  uploadSharedSong: async (file, metadata) => {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata) {
      Object.keys(metadata).forEach(key => {
        if (metadata[key] !== undefined && metadata[key] !== null) {
          formData.append(key, metadata[key]);
        }
      });
    }
    const response = await api.post('/music/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  },

  addSharedSong: async (data) => {
    const response = await api.post('/music/song', data);
    return response.data;
  },

  deleteSharedSong: async (id) => {
    const response = await api.delete(`/music/${id}`);
    return response.data;
  }
};

export default musicService;
