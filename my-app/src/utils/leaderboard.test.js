import { buildLeaderboard } from "./leaderboard";

const game = (userId, score) => ({ userId, score });

test("ranks players by their best game", () => {
  const { top } = buildLeaderboard([game("a", 100), game("b", 300), game("a", 500)]);
  expect(top).toEqual([game("a", 500), game("b", 300)]);
});

test("finds a player's rank outside the visible top five", () => {
  const games = [6, 5, 4, 3, 2, 1].map((n) => game(`p${n}`, n * 100));
  const board = buildLeaderboard(games, "p1");
  expect(board.top).toHaveLength(5);
  expect(board).toMatchObject({ rank: 6, pointsToNextRank: 100 });
});

test("the leader has no next rank, and new players have no rank", () => {
  const games = [game("a", 100)];
  expect(buildLeaderboard(games, "a")).toMatchObject({ rank: 1, pointsToNextRank: null });
  expect(buildLeaderboard(games, "z")).toMatchObject({ rank: null, pointsToNextRank: null });
});

test("ignores games without a player", () => {
  expect(buildLeaderboard([game(null, 900)], "a").top).toEqual([]);
});
