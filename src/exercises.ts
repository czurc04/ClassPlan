/** Suggestions only. She can type any muscle group or exercise she likes. */
export const SUGGESTIONS: Record<string, string[]> = {
  'Warm-up': ['March in place', 'Arm circles', 'Hip circles', 'Inchworm', 'Leg swings'],
  Legs: ['Squat', 'Reverse lunge', 'Lateral lunge', 'Step-up', 'Wall sit', 'Calf raise'],
  Glutes: ['Glute bridge', 'Hip thrust', 'Donkey kick', 'Clamshell', 'Romanian deadlift'],
  Chest: ['Push-up', 'Chest press', 'Chest fly', 'Incline push-up'],
  Back: ['Bent-over row', 'Single-arm row', 'Reverse fly', 'Superman', 'Lat pulldown'],
  Shoulders: ['Overhead press', 'Lateral raise', 'Front raise', 'Upright row'],
  Arms: ['Bicep curl', 'Hammer curl', 'Tricep kickback', 'Tricep dip', 'Overhead extension'],
  Core: ['Plank', 'Side plank', 'Dead bug', 'Bicycle crunch', 'Russian twist', 'Bird dog'],
  Cardio: ['Jumping jacks', 'High knees', 'Mountain climbers', 'Skaters', 'Burpee'],
  'Cool-down': ['Hamstring stretch', 'Quad stretch', "Child's pose", 'Figure four stretch', 'Deep breathing'],
}

export const GROUP_NAMES = Object.keys(SUGGESTIONS)
