
import mongoose from 'mongoose';

const workHistorySchema = new mongoose.Schema(
  {
    workoutName: {
      type: String,
      required: true,
      trim: true,
    },

    exercises: [
      {
        exerciseName: {
          type: String,
          required: true,
        },
        sets: {
          type: Number,
          min: 1,
        },
        reps: {
          type: Number,
          min: 1,
        },
        durationSeconds: {
          type: Number,
          min: 1,
        },
        completed: {
          type: Boolean,
          default: false,
        },
      },
    ],

    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
    },

    completedAt: {
      type: Date,
      default: Date.now,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Signup',
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('WorkHistory', workHistorySchema);
