import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

// Get all projects for user
router.get('/', async (req, res) => {
  try {
    const { organizationId } = req.query;

    const projects = await prisma.project.findMany({
      where: {
        organization: {
          OR: [
            { ownerId: req.user.id },
            { members: { some: { userId: req.user.id } } },
          ],
          ...(organizationId && { id: organizationId }),
        },
      },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        _count: {
          select: { tasks: true, sprints: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({ projects });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: { message: 'Failed to get projects' } });
  }
});

// Get single project
router.get('/:id', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
        sprints: {
          orderBy: { startDate: 'desc' },
        },
        _count: {
          select: { tasks: true, documents: true },
        },
      },
    });

    if (!project) {
      return res.status(404).json({ error: { message: 'Project not found' } });
    }

    res.json({ project });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: { message: 'Failed to get project' } });
  }
});

// Create project
router.post('/', async (req, res) => {
  try {
    const { name, description, organizationId, color } = req.body;

    if (!name || !organizationId) {
      return res.status(400).json({ error: { message: 'Name and organizationId are required' } });
    }

    // Verify user has access to organization
    const org = await prisma.organization.findFirst({
      where: {
        id: organizationId,
        OR: [
          { ownerId: req.user.id },
          { members: { some: { userId: req.user.id } } },
        ],
      },
    });

    if (!org) {
      return res.status(403).json({ error: { message: 'Access denied to organization' } });
    }

    const project = await prisma.project.create({
      data: {
        name,
        description,
        organizationId,
        color: color || '#6366f1',
      },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    res.status(201).json({ project });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: { message: 'Failed to create project' } });
  }
});

// Update project
router.put('/:id', async (req, res) => {
  try {
    const { name, description, color, status } = req.body;

    const project = await prisma.project.update({
      where: { id: req.params.id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(color && { color }),
        ...(status && { status }),
      },
      include: {
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    });

    res.json({ project });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: { message: 'Failed to update project' } });
  }
});

// Delete project
router.delete('/:id', async (req, res) => {
  try {
    await prisma.project.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: { message: 'Failed to delete project' } });
  }
});

// Get project stats
router.get('/:id/stats', async (req, res) => {
  try {
    const projectId = req.params.id;

    const [taskStats, recentActivity] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where: { projectId },
        _count: true,
      }),
      prisma.task.findMany({
        where: { projectId },
        orderBy: { updatedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          title: true,
          status: true,
          updatedAt: true,
          assignee: {
            select: { id: true, name: true, avatar: true },
          },
        },
      }),
    ]);

    const stats = {
      todo: 0,
      inProgress: 0,
      inReview: 0,
      done: 0,
    };

    taskStats.forEach((s) => {
      if (s.status === 'TODO') stats.todo = s._count;
      if (s.status === 'IN_PROGRESS') stats.inProgress = s._count;
      if (s.status === 'IN_REVIEW') stats.inReview = s._count;
      if (s.status === 'DONE') stats.done = s._count;
    });

    res.json({ stats, recentActivity });
  } catch (error) {
    console.error('Get project stats error:', error);
    res.status(500).json({ error: { message: 'Failed to get project stats' } });
  }
});

export default router;
