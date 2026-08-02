import { Router } from 'express';
import axios from 'axios';
import prisma from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// Fetch fresh data from Codeforces, save it, and link the handle to the user
router.post('/codeforces', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { handle } = req.body;
    if (!handle) {
      return res.status(400).json({ error: 'Codeforces handle is required' });
    }

    const { data } = await axios.get(`https://codeforces.com/api/user.info?handles=${handle}`);

    if (data.status !== 'OK') {
      return res.status(404).json({ error: 'Codeforces handle not found' });
    }

    const cfUser = data.result[0];

    await prisma.user.update({
      where: { id: req.userId },
      data: { cfHandle: handle },
    });

    const snapshot = await prisma.statSnapshot.create({
      data: {
        userId: req.userId!,
        platform: 'CODEFORCES',
        rating: cfUser.rating ?? null,
        rawData: cfUser,
      },
    });

    res.json({ message: 'Codeforces stats saved', snapshot });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch Codeforces data' });
  }
});

// Return the current user's most recently saved snapshot per platform
router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const codeforces = await prisma.statSnapshot.findFirst({
      where: { userId: req.userId, platform: 'CODEFORCES' },
      orderBy: { fetchedAt: 'desc' },
    });

    res.json({ codeforces });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

export default router;
