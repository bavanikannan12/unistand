import { create } from 'zustand';
import api from '../services/api';

export const useProjectStore = create((set, get) => ({
  projects: [],
  currentProject: null,
  isLoading: false,
  error: null,

  fetchProjects: async () => {
    try {
      set({ isLoading: true });
      const { data } = await api.get('/api/projects');
      set({ projects: data.projects, isLoading: false, error: null });
    } catch (error) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchProject: async (projectId) => {
    try {
      set({ isLoading: true });
      const { data } = await api.get(`/api/projects/${projectId}`);
      set({ currentProject: data.project, isLoading: false, error: null });
      return data.project;
    } catch (error) {
      set({ error: error.message, isLoading: false });
      return null;
    }
  },

  createProject: async (projectData) => {
    try {
      const { data } = await api.post('/api/projects', projectData);
      const { projects } = get();
      set({ projects: [data.project, ...projects] });
      return data.project;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  updateProject: async (projectId, updates) => {
    try {
      const { data } = await api.put(`/api/projects/${projectId}`, updates);
      const { projects, currentProject } = get();
      set({
        projects: projects.map((p) => (p.id === projectId ? data.project : p)),
        currentProject: currentProject?.id === projectId ? data.project : currentProject,
      });
      return data.project;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  deleteProject: async (projectId) => {
    try {
      await api.delete(`/api/projects/${projectId}`);
      const { projects } = get();
      set({ projects: projects.filter((p) => p.id !== projectId) });
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  setCurrentProject: (project) => {
    set({ currentProject: project });
  },
}));
