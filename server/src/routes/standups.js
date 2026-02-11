import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { generateStandupSummary } from '../services/gemini.js';

const router = Router();

router.use(authenticateToken);

// Get standups for a project
router.get('/', async (req, res) => {
  try {
    const { projectId, limit = 10 } = req.query;

    if (!projectId) {
      return res.status(400).json({ error: { message: 'projectId is required' } });
    }

    const standups = await prisma.standup.findMany({
      where: { projectId },
      include: {
        responses: {
          include: {
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
        },
        _count: {
          select: { responses: true },
        },
      },
      orderBy: { date: 'desc' },
      take: parseInt(limit),
    });

    res.json({ standups });
  } catch (error) {
    console.error('Get standups error:', error);
    res.status(500).json({ error: { message: 'Failed to get standups' } });
  }
});

// Get single standup
router.get('/:id', async (req, res) => {
  try {
    const standup = await prisma.standup.findUnique({
      where: { id: req.params.id },
      include: {
        responses: {
          include: {
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
          orderBy: { submittedAt: 'asc' },
        },
        project: {
          select: { id: true, name: true },
        },
      },
    });

    if (!standup) {
      return res.status(404).json({ error: { message: 'Standup not found' } });
    }

    res.json({ standup });
  } catch (error) {
    console.error('Get standup error:', error);
    res.status(500).json({ error: { message: 'Failed to get standup' } });
  }
});

// Create standup (usually triggered automatically or by admin)
router.post('/', async (req, res) => {
  try {
    const { projectId, date } = req.body;

    if (!projectId) {
      return res.status(400).json({ error: { message: 'projectId is required' } });
    }

    // Check if standup already exists for today
    const today = new Date(date || new Date());
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existing = await prisma.standup.findFirst({
      where: {
        projectId,
        date: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    if (existing) {
      return res.json({ standup: existing, message: 'Standup already exists for today' });
    }

    const standup = await prisma.standup.create({
      data: {
        projectId,
        date: today,
      },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
    });

    res.status(201).json({ standup });
  } catch (error) {
    console.error('Create standup error:', error);
    res.status(500).json({ error: { message: 'Failed to create standup' } });
  }
});

// Submit standup response
router.post('/:id/respond', async (req, res) => {
  try {
    const { yesterday, today, blockers, mood } = req.body;

    if (!yesterday || !today) {
      return res.status(400).json({ error: { message: 'Yesterday and today fields are required' } });
    }

    // Upsert - update if exists, create if not
    const response = await prisma.standupResponse.upsert({
      where: {
        standupId_userId: {
          standupId: req.params.id,
          userId: req.user.id,
        },
      },
      update: {
        yesterday,
        today,
        blockers,
        mood: mood || 3,
      },
      create: {
        standupId: req.params.id,
        userId: req.user.id,
        yesterday,
        today,
        blockers,
        mood: mood || 3,
      },
      include: {
        user: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    res.json({ response });
  } catch (error) {
    console.error('Submit response error:', error);
    res.status(500).json({ error: { message: 'Failed to submit response' } });
  }
});

// Generate AI summary for standup
router.post('/:id/summary', async (req, res) => {
  try {
    const standup = await prisma.standup.findUnique({
      where: { id: req.params.id },
      include: {
        responses: {
          include: {
            user: {
              select: { name: true },
            },
          },
        },
        project: {
          select: { name: true },
        },
      },
    });

    if (!standup) {
      return res.status(404).json({ error: { message: 'Standup not found' } });
    }

    if (standup.responses.length === 0) {
      return res.status(400).json({ error: { message: 'No responses to summarize' } });
    }

    // Generate AI summary
    const summary = await generateStandupSummary(standup);

    // Update standup with summary
    const updated = await prisma.standup.update({
      where: { id: req.params.id },
      data: { aiSummary: summary },
    });

    res.json({ summary: updated.aiSummary });
  } catch (error) {
    console.error('Generate summary error:', error);
    res.status(500).json({ error: { message: 'Failed to generate summary' } });
  }
});

// Get today's standup for a project
router.get('/today/:projectId', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    let standup = await prisma.standup.findFirst({
      where: {
        projectId: req.params.projectId,
        date: {
          gte: today,
          lt: tomorrow,
        },
      },
      include: {
        responses: {
          include: {
            user: {
              select: { id: true, name: true, avatar: true },
            },
          },
        },
      },
    });

    // Create if doesn't exist
    if (!standup) {
      standup = await prisma.standup.create({
        data: {
          projectId: req.params.projectId,
          date: today,
        },
        include: {
          responses: {
            include: {
              user: {
                select: { id: true, name: true, avatar: true },
              },
            },
          },
        },
      });
    }

    // Check if current user has responded
    const userResponse = standup.responses.find((r) => r.userId === req.user.id);

    res.json({ standup, hasResponded: !!userResponse, userResponse });
  } catch (error) {
    console.error('Get today standup error:', error);
    res.status(500).json({ error: { message: 'Failed to get today standup' } });
  }
});

export default router;
