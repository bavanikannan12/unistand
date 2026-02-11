import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

// Get channels for an organization
router.get('/', async (req, res) => {
  try {
    const { organizationId } = req.query;

    if (!organizationId) {
      return res.status(400).json({ error: { message: 'organizationId is required' } });
    }

    const channels = await prisma.channel.findMany({
      where: {
        organizationId,
        OR: [
          { type: 'PUBLIC' },
          { type: 'PRIVATE' }, // TODO: Add member check for private channels
        ],
      },
      include: {
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    res.json({ channels });
  } catch (error) {
    console.error('Get channels error:', error);
    res.status(500).json({ error: { message: 'Failed to get channels' } });
  }
});

// Get single channel with messages
router.get('/:id', async (req, res) => {
  try {
    const channel = await prisma.channel.findUnique({
      where: { id: req.params.id },
      include: {
        organization: {
          select: { id: true, name: true },
        },
      },
    });

    if (!channel) {
      return res.status(404).json({ error: { message: 'Channel not found' } });
    }

    res.json({ channel });
  } catch (error) {
    console.error('Get channel error:', error);
    res.status(500).json({ error: { message: 'Failed to get channel' } });
  }
});

// Create channel
router.post('/', async (req, res) => {
  try {
    const { name, description, organizationId, type } = req.body;

    if (!name || !organizationId) {
      return res.status(400).json({ error: { message: 'Name and organizationId are required' } });
    }

    const channel = await prisma.channel.create({
      data: {
        name,
        description,
        organizationId,
        type: type || 'PUBLIC',
      },
    });

    const io = req.app.get('io');
    io.to(`org:${organizationId}`).emit('channel:created', channel);

    res.status(201).json({ channel });
  } catch (error) {
    console.error('Create channel error:', error);
    res.status(500).json({ error: { message: 'Failed to create channel' } });
  }
});

// Update channel
router.put('/:id', async (req, res) => {
  try {
    const { name, description, type } = req.body;

    const channel = await prisma.channel.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(type && { type }),
      },
    });

    res.json({ channel });
  } catch (error) {
    console.error('Update channel error:', error);
    res.status(500).json({ error: { message: 'Failed to update channel' } });
  }
});

// Delete channel
router.delete('/:id', async (req, res) => {
  try {
    const channel = await prisma.channel.findUnique({
      where: { id: req.params.id },
      select: { organizationId: true },
    });

    await prisma.channel.delete({
      where: { id: req.params.id },
    });

    const io = req.app.get('io');
    io.to(`org:${channel.organizationId}`).emit('channel:deleted', { id: req.params.id });

    res.json({ message: 'Channel deleted successfully' });
  } catch (error) {
    console.error('Delete channel error:', error);
    res.status(500).json({ error: { message: 'Failed to delete channel' } });
  }
});

// Get messages for a channel
router.get('/:id/messages', async (req, res) => {
  try {
    const { limit = 50, before } = req.query;

    const messages = await prisma.message.findMany({
      where: {
        channelId: req.params.id,
        ...(before && { createdAt: { lt: new Date(before) } }),
      },
      include: {
        user: {
          select: { id: true, name: true, avatar: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit),
    });

    // Return in chronological order
    res.json({ messages: messages.reverse() });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ error: { message: 'Failed to get messages' } });
  }
});

// Send message to channel
router.post('/:id/messages', async (req, res) => {
  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: { message: 'Content is required' } });
    }

    const message = await prisma.message.create({
      data: {
        content,
        channelId: req.params.id,
        userId: req.user.id,
      },
      include: {
        user: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    // Emit socket event
    const io = req.app.get('io');
    io.to(`channel:${req.params.id}`).emit('message:new', message);

    res.status(201).json({ message });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: { message: 'Failed to send message' } });
  }
});

export default router;
