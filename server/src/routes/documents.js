import { Router } from 'express';
import prisma from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken);

// Get documents for a project
router.get('/', async (req, res) => {
  try {
    const { projectId, parentId } = req.query;

    if (!projectId) {
      return res.status(400).json({ error: { message: 'projectId is required' } });
    }

    const documents = await prisma.document.findMany({
      where: {
        projectId,
        parentId: parentId || null,
      },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
        _count: {
          select: { children: true },
        },
      },
      orderBy: [{ position: 'asc' }, { title: 'asc' }],
    });

    res.json({ documents });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: { message: 'Failed to get documents' } });
  }
});

// Get document tree (hierarchical)
router.get('/tree/:projectId', async (req, res) => {
  try {
    const documents = await prisma.document.findMany({
      where: { projectId: req.params.projectId },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
      },
      orderBy: [{ position: 'asc' }, { title: 'asc' }],
    });

    // Build tree structure
    const buildTree = (items, parentId = null) => {
      return items
        .filter((item) => item.parentId === parentId)
        .map((item) => ({
          ...item,
          children: buildTree(items, item.id),
        }));
    };

    const tree = buildTree(documents);
    res.json({ documents: tree });
  } catch (error) {
    console.error('Get document tree error:', error);
    res.status(500).json({ error: { message: 'Failed to get document tree' } });
  }
});

// Get single document
router.get('/:id', async (req, res) => {
  try {
    const document = await prisma.document.findUnique({
      where: { id: req.params.id },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
        project: {
          select: { id: true, name: true },
        },
        parent: {
          select: { id: true, title: true },
        },
        children: {
          select: { id: true, title: true },
          orderBy: { position: 'asc' },
        },
      },
    });

    if (!document) {
      return res.status(404).json({ error: { message: 'Document not found' } });
    }

    res.json({ document });
  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ error: { message: 'Failed to get document' } });
  }
});

// Create document
router.post('/', async (req, res) => {
  try {
    const { title, content, projectId, parentId } = req.body;

    if (!title || !projectId) {
      return res.status(400).json({ error: { message: 'Title and projectId are required' } });
    }

    // Get max position
    const maxPosition = await prisma.document.aggregate({
      where: { projectId, parentId: parentId || null },
      _max: { position: true },
    });

    const document = await prisma.document.create({
      data: {
        title,
        content: content || '',
        projectId,
        parentId,
        authorId: req.user.id,
        position: (maxPosition._max.position || 0) + 1,
      },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    res.status(201).json({ document });
  } catch (error) {
    console.error('Create document error:', error);
    res.status(500).json({ error: { message: 'Failed to create document' } });
  }
});

// Update document
router.put('/:id', async (req, res) => {
  try {
    const { title, content, parentId, position } = req.body;

    const document = await prisma.document.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title }),
        ...(content !== undefined && { content }),
        ...(parentId !== undefined && { parentId }),
        ...(position !== undefined && { position }),
      },
      include: {
        author: {
          select: { id: true, name: true, avatar: true },
        },
      },
    });

    res.json({ document });
  } catch (error) {
    console.error('Update document error:', error);
    res.status(500).json({ error: { message: 'Failed to update document' } });
  }
});

// Delete document
router.delete('/:id', async (req, res) => {
  try {
    // This will cascade delete children due to schema setup
    await prisma.document.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: { message: 'Failed to delete document' } });
  }
});

// Search documents
router.get('/search/:projectId', async (req, res) => {
  try {
    const { q } = req.query;

    if (!q) {
      return res.json({ documents: [] });
    }

    const documents = await prisma.document.findMany({
      where: {
        projectId: req.params.projectId,
        OR: [
          { title: { contains: q } },
          { content: { contains: q } },
        ],
      },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        author: {
          select: { id: true, name: true },
        },
      },
      take: 20,
    });

    res.json({ documents });
  } catch (error) {
    console.error('Search documents error:', error);
    res.status(500).json({ error: { message: 'Failed to search documents' } });
  }
});

export default router;
