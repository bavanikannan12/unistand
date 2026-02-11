import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
  }

  connect() {
    if (this.socket?.connected) return;

    this.socket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001', {
      withCredentials: true,
      autoConnect: true,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected');
    });

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // Organization rooms
  joinOrganization(organizationId) {
    this.socket?.emit('join:organization', organizationId);
  }

  leaveOrganization(organizationId) {
    this.socket?.emit('leave:organization', organizationId);
  }

  // Project rooms
  joinProject(projectId) {
    this.socket?.emit('join:project', projectId);
  }

  leaveProject(projectId) {
    this.socket?.emit('leave:project', projectId);
  }

  // Channel rooms
  joinChannel(channelId) {
    this.socket?.emit('join:channel', channelId);
  }

  leaveChannel(channelId) {
    this.socket?.emit('leave:channel', channelId);
  }

  // Typing indicators
  startTyping(channelId) {
    this.socket?.emit('typing:start', { channelId });
  }

  stopTyping(channelId) {
    this.socket?.emit('typing:stop', { channelId });
  }

  // Event listeners
  on(event, callback) {
    this.socket?.on(event, callback);
  }

  off(event, callback) {
    this.socket?.off(event, callback);
  }

  // Task events
  onTaskCreated(callback) {
    this.on('task:created', callback);
  }

  onTaskUpdated(callback) {
    this.on('task:updated', callback);
  }

  onTaskMoved(callback) {
    this.on('task:moved', callback);
  }

  onTaskDeleted(callback) {
    this.on('task:deleted', callback);
  }

  // Message events
  onNewMessage(callback) {
    this.on('message:new', callback);
  }

  // Standup events
  onStandupResponse(callback) {
    this.on('standup:new-response', callback);
  }
}

export const socketService = new SocketService();
export default socketService;
