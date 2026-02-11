import { create } from 'zustand';
import api from '../services/api';

export const useTaskStore = create((set, get) => ({
  tasks: [],
  isLoading: false,
  error: null,

  fetchTasks: async (projectId) => {
    try {
      set({ isLoading: true });
      const { data } = await api.get('/api/tasks', { params: { projectId } });
      set({ tasks: data.tasks, isLoading: false, error: null });
    } catch (error) {
      set({ error: error.message, isLoading: false });
    }
  },

  createTask: async (taskData) => {
    try {
      const { data } = await api.post('/api/tasks', taskData);
      const { tasks } = get();
      set({ tasks: [...tasks, data.task] });
      return data.task;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  updateTask: async (taskId, updates) => {
    try {
      const { data } = await api.put(`/api/tasks/${taskId}`, updates);
      const { tasks } = get();
      set({ tasks: tasks.map((t) => (t.id === taskId ? data.task : t)) });
      return data.task;
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  moveTask: async (taskId, status, position) => {
    try {
      // Optimistic update
      const { tasks } = get();
      set({
        tasks: tasks.map((t) =>
          t.id === taskId ? { ...t, status, position } : t
        ),
      });

      const { data } = await api.put(`/api/tasks/${taskId}/move`, { status, position });
      return data.task;
    } catch (error) {
      // Revert on error
      get().fetchTasks(get().tasks[0]?.projectId);
      throw error;
    }
  },

  deleteTask: async (taskId) => {
    try {
      await api.delete(`/api/tasks/${taskId}`);
      const { tasks } = get();
      set({ tasks: tasks.filter((t) => t.id !== taskId) });
    } catch (error) {
      set({ error: error.message });
      throw error;
    }
  },

  // Group tasks by status for Kanban
  getTasksByStatus: () => {
    const { tasks } = get();
    return {
      TODO: tasks.filter((t) => t.status === 'TODO'),
      IN_PROGRESS: tasks.filter((t) => t.status === 'IN_PROGRESS'),
      IN_REVIEW: tasks.filter((t) => t.status === 'IN_REVIEW'),
      DONE: tasks.filter((t) => t.status === 'DONE'),
    };
  },

  // Real-time updates from socket
  handleTaskCreated: (task) => {
    const { tasks } = get();
    if (!tasks.find((t) => t.id === task.id)) {
      set({ tasks: [...tasks, task] });
    }
  },

  handleTaskUpdated: (task) => {
    const { tasks } = get();
    set({ tasks: tasks.map((t) => (t.id === task.id ? task : t)) });
  },

  handleTaskDeleted: ({ id }) => {
    const { tasks } = get();
    set({ tasks: tasks.filter((t) => t.id !== id) });
  },
}));
