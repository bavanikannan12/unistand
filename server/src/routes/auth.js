import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// Get current user - middleware auto-creates if needed
router.get('/me', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// Health check for auth
router.get('/status', authenticateToken, (req, res) => {
  res.json({ authenticated: true, user: req.user });
});

export default router;
