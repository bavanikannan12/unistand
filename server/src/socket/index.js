import jwt from 'jsonwebtoken';

/**
 * Initialize Socket.io handlers
 * @param {Server} io - Socket.io server instance
 */
export function initializeSocket(io) {
  // Parse cookie for token (browser sends credentials via cookie)
  const parseCookie = (cookieHeader) => {
    if (!cookieHeader) return null;
    const match = cookieHeader.match(/token=([^;]+)/);
    return match ? match[1].trim() : null;
  };

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(' ')[1] ||
      parseCookie(socket.handshake.headers?.cookie);

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret-change-me');
      socket.userId = decoded.userId;
      socket.user = decoded;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.userId}`);

    // Join user's personal room
    socket.join(`user:${socket.userId}`);

    // Join organization room
    socket.on('join:organization', (organizationId) => {
      socket.join(`org:${organizationId}`);
      console.log(`User ${socket.userId} joined org:${organizationId}`);
    });

    // Leave organization room
    socket.on('leave:organization', (organizationId) => {
      socket.leave(`org:${organizationId}`);
    });

    // Join project room
    socket.on('join:project', (projectId) => {
      socket.join(`project:${projectId}`);
      console.log(`User ${socket.userId} joined project:${projectId}`);
    });

    // Leave project room
    socket.on('leave:project', (projectId) => {
      socket.leave(`project:${projectId}`);
    });

    // Join channel room for real-time chat
    socket.on('join:channel', (channelId) => {
      socket.join(`channel:${channelId}`);
      console.log(`User ${socket.userId} joined channel:${channelId}`);

      // Notify others in the channel
      socket.to(`channel:${channelId}`).emit('user:joined', {
        userId: socket.userId,
        channelId,
      });
    });

    // Leave channel room
    socket.on('leave:channel', (channelId) => {
      socket.leave(`channel:${channelId}`);
      socket.to(`channel:${channelId}`).emit('user:left', {
        userId: socket.userId,
        channelId,
      });
    });

    // Handle typing indicator
    socket.on('typing:start', ({ channelId }) => {
      socket.to(`channel:${channelId}`).emit('user:typing', {
        userId: socket.userId,
        channelId,
      });
    });

    socket.on('typing:stop', ({ channelId }) => {
      socket.to(`channel:${channelId}`).emit('user:stopped-typing', {
        userId: socket.userId,
        channelId,
      });
    });

    // Handle direct message room
    socket.on('join:dm', (otherUserId) => {
      const roomId = [socket.userId, otherUserId].sort().join(':');
      socket.join(`dm:${roomId}`);
    });

    // Handle real-time task updates (for Kanban)
    socket.on('task:drag', ({ projectId, taskId, status, position }) => {
      socket.to(`project:${projectId}`).emit('task:dragging', {
        userId: socket.userId,
        taskId,
        status,
        position,
      });
    });

    // Handle standup submission notification
    socket.on('standup:submitted', ({ projectId, standupId }) => {
      socket.to(`project:${projectId}`).emit('standup:new-response', {
        userId: socket.userId,
        standupId,
      });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.userId}`);
    });
  });

  return io;
}

export default { initializeSocket };
