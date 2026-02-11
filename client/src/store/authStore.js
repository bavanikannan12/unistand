import { create } from 'zustand';

export const useAuthStore = create((set, get) => ({
  // Default user - no login required
  user: { id: 'default', name: 'User', email: 'user@unistand.local' },
  isLoading: false,
  error: null,

  // Initialize is a no-op since we have a default user
  initializeUser: () => {
    set({ isLoading: false });
  },

  updateUser: (updates) => {
    const { user } = get();
    if (user) {
      set({ user: { ...user, ...updates } });
    }
  },
}));
