
import express from 'express';
import { workoutHistory } from '../controllers/workController.js';
import authMiddleware from '../middleware/authMiddleware.js';

// Workout history routes
const router = express.Router();

// Save workout history (login required)
router.post('/workout-history', authMiddleware, workoutHistory);

export default router;
