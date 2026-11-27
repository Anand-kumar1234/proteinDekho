
import WorkHistory from '../models/WorkHistory.js';

// ==========================================
// CREATE WORKOUT HISTORY
// ==========================================

export const workoutHistory= async (req, res) => {
  try {
    // 1. Request body se workout details lena
    // createdBy nahi lenge, kyunki user middleware se milega
    const {
      workoutName,
      exercises,
      durationMinutes,
      completedAt,
    } = req.body;

    // 2. Required fields validate karna
    if (
      typeof workoutName !== 'string' ||
      !workoutName.trim() ||
      !Array.isArray(exercises) ||
      exercises.length === 0 ||
      !Number.isFinite(durationMinutes) ||
      durationMinutes <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid workout details.',
      });
    }

    // 3. Har exercise ek object honi chahiye
    // Aur usmein exerciseName diya hona chahiye
    const invalidExercise = exercises.some(
      (exercise) =>
        !exercise ||
        typeof exercise.exerciseName !== 'string' ||
        !exercise.exerciseName.trim()
    );

    if (invalidExercise) {
      return res.status(400).json({
        success: false,
        message: 'Each exercise must have a valid exerciseName.',
      });
    }

    // 4. Optional completion date validate karna
    if (
      completedAt !== undefined &&
      (
        typeof completedAt !== 'string' ||
        Number.isNaN(Date.parse(completedAt))
      )
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid completedAt date.',
      });
    }

    // 5. Middleware se authenticated user ki ID lena
    // authMiddleware pehle hi token aur user verify karta hai
    const userId = req.user._id;

    // 6. Workout history MongoDB mein save karna
    const newWorkoutHistory = await WorkHistory.create({
      workoutName: workoutName.trim(),
      exercises,
      durationMinutes,
      ...(completedAt !== undefined && { completedAt }),
      createdBy: userId,
    });

    // 7. Successful response bhejna
    return res.status(201).json({
      success: true,
      message: 'Workout history created successfully.',
      workHistory: newWorkoutHistory,
    });

  } catch (error) {
    // 8. Unexpected error ko terminal mein log karna
    console.error('Error creating workout history:', error);

    // Client ko server error response bhejna
    return res.status(500).json({
      success: false,
      message: 'Internal server error.',
    });
  }
};
