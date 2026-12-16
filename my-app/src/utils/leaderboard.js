export const LEADERBOARD_SIZE = 5;

// Keeps each player's best game and works out where `userId` stands.
// `rank` is 1-based, or null if the player has no score yet.
export const buildLeaderboard = (games, userId) => {
  const bestByUser = new Map();
  games.forEach((game) => {
    if (!game.userId) return;
    const best = bestByUser.get(game.userId);
    if (!best || game.score > best.score) bestByUser.set(game.userId, game);
  });

  const ranked = [...bestByUser.values()].sort((a, b) => b.score - a.score);
  const index = ranked.findIndex((game) => game.userId === userId);

  return {
    top: ranked.slice(0, LEADERBOARD_SIZE),
    rank: index === -1 ? null : index + 1,
    pointsToNextRank:
      index > 0 ? ranked[index - 1].score - ranked[index].score : null,
  };
};
