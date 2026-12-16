export const ROUND_SECONDS = 15;

// Faster answers earn more. `bonus` is the part of `points` above the 400 base,
// and is only used for the "Bonus Points" popup.
export const calculateScore = (secondsRemaining) => {
  if (secondsRemaining > 12) return { points: 1000, bonus: 600 };
  if (secondsRemaining > 9) return { points: 800, bonus: 400 };
  if (secondsRemaining > 6) return { points: 600, bonus: 200 };
  return { points: 400, bonus: 0 };
};
