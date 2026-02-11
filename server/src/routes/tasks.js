import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

// Get tasks
router.get('/', async (req, res) => {
  try {
    const { projectId, sprintId, status, assigneeId } = req.query;

    if (!projectId) {
      return res.status(400).json({ error: { message: 'projectId is required' } });
    }

    const tasks = await prisma.task.findMany({
      where: {
        projectId,
        ...(sprintId && { sprintId }),
        ...(status && { status }),
        ...(assigneeId && { assigneeId }),
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
        },
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        labels: true,
        _count: {
          select: { comments: true },
        },
      },
      orderBy: [{ status: 'asc' }, { position: 'asc' }],
    });

    res.json({ tasks });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: { message: 'Failed to get tasks' } });
  }
});

// Get single task
router.get('/:id', async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.params.id },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true, email: true },
        },
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        sprint: true,
        labels: true,
        comments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!task) {
      return res.status(404).json({ error: { message: 'Task not found' } });
    }

    res.json({ task });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({ error: { message: 'Failed to get task' } });
  }
});

// Create task
router.post('/', async (req, res) => {
  try {
    const { title, description, projectId, sprintId, assigneeId, priority, dueDate, labels } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ error: { message: 'Title and projectId are required' } });
    }

    // Get max position for TODO status
    const maxPosition = await prisma.task.aggregate({
      where: { projectId, status: 'TODO' },
      _max: { position: true },
    });

    const task = await prisma.task.create({
      data: {
        title,
        description,
        projectId,
        sprintId,
        assigneeId,
        creatorId: req.user.id,
        priority: priority || 'MEDIUM',
        dueDate: dueDate ? new Date(dueDate) : null,
        position: (maxPosition._max.position || 0) + 1,
        ...(labels?.length && {
          labels: {
            create: labels.map((l) => ({ name: l.name, color: l.color })),
          },
        }),
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
        },
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        labels: true,
      },
    });

    // Emit socket event for real-time updates
    const io = req.app.get('io');
    io.to(`project:${projectId}`).emit('task:created', task);

    res.status(201).json({ task });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: { message: 'Failed to create task' } });
  }
});

// Update task
router.put('/:id', async (req, res) => {
  try {
    const { title, description, status, priority, dueDate, assigneeId, sprintId } = req.body;

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(status && { status }),
        ...(priority && { priority }),
        ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
        ...(assigneeId !== undefined && { assigneeId }),
        ...(sprintId !== undefined && { sprintId }),
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
        },
        creator: {
          select: { id: true, name: true, avatar: true },
        },
        labels: true,
      },
    });

    const io = req.app.get('io');
    io.to(`project:${task.projectId}`).emit('task:updated', task);

    res.json({ task });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: { message: 'Failed to update task' } });
  }
});

// Move task (for Kanban drag & drop)
router.put('/:id/move', async (req, res) => {
  try {
    const { status, position } = req.body;

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        status,
        position,
      },
      include: {
        assignee: {
          select: { id: true, name: true, avatar: true },
        },
        labels: true,
      },
    });

    const io = req.app.get('io');
    io.to(`project:${task.projectId}`).emit('task:moved', task);

    res.json({ task });
  } catch (error) {
    console.error('Move task error:', error);
    res.status(500).json({ error: { message: 'Failed to move task' } });
  }
});

// Delete task
router.delete('/:id', async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.params.id },
      select: { projectId: true },
    });

    await prisma.task.delete({
      where: { id: req.params.id },
    });

    const io = req.app.get('io');
    io.to(`project:${task.projectId}`).emit('task:deleted', { id: req.params.id });

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: { message: 'Failed to delete task' } });
  }
});

// Add comment to task
router.post('/:id/comments', async (req, res) => {
  try {
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: { message: 'Content is required' } });
    }

    const comment = await prisma.taskComment.create({
      data: {
        content,
        taskId: req.params.id,
      },
    });

    res.status(201).json({ comment });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: { message: 'Failed to add comment' } });
  }
});

export default router;
