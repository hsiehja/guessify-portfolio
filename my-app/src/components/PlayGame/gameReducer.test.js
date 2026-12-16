import { gameReducer, initialGameState } from "./gameReducer";

const halo = { name: "Halo", artist: "Beyoncé" };
const start = { type: "SONG_STARTED", track: halo };
const tick = { type: "TICK" };
const skip = { type: "SKIP" };
const next = { type: "NEXT_SONG" };
const guess = (text) => ({ type: "GUESS", guess: text, genre: "POP" });

const play = (...actions) => actions.reduce(gameReducer, initialGameState);
const ticks = (count) => Array(count).fill(tick);

test("the countdown waits for the song to start", () => {
  expect(play(...ticks(5)).timeRemaining).toBe(15);
  expect(play(start, ...ticks(5)).timeRemaining).toBe(10);
});

test.each([
  [0, 1000, 600],
  [3, 800, 400],
  [6, 600, 200],
  [9, 400, 0],
])("a correct guess after %i seconds earns %i points", (delay, points, bonus) => {
  const state = play(start, ...ticks(delay), guess("halo"));
  expect(state).toMatchObject({
    phase: "reveal",
    score: points,
    lastBonus: bonus,
    correctCount: 1,
    missedCount: 0,
  });
});

test("a wrong guess does not end the round or count as missed", () => {
  const state = play(start, guess("hello"));
  expect(state).toMatchObject({ phase: "playing", score: 0, missedCount: 0 });
  expect(state.feedback).toBe("Try again!");
});

test("an empty guess is ignored", () => {
  expect(play(start, guess("  "))).toEqual(play(start));
});

test("the same answer cannot score twice, even while the next song loads", () => {
  const state = play(start, guess("halo"), guess("halo"), next, guess("halo"));
  expect(state).toMatchObject({ score: 1000, correctCount: 1 });
});

test("running out of time counts as one miss and shows the answer", () => {
  const state = play(start, ...ticks(20));
  expect(state).toMatchObject({ phase: "reveal", missedCount: 1, timeRemaining: 0 });
  expect(state.feedback).toContain('"Halo" by Beyoncé');
});

test("the revealed answer cannot be used after a miss", () => {
  const state = play(start, skip, guess("halo"), next, guess("halo"));
  expect(state.score).toBe(0);
});

test("the third miss ends the game and freezes the result", () => {
  const over = play(start, guess("halo"), next, start, skip, next, start, skip, next, start, skip);
  expect(over).toMatchObject({ phase: "over", missedCount: 3, score: 1000 });
  expect([next, start, guess("halo"), skip, tick].reduce(gameReducer, over)).toBe(over);
});

test("the fastest guess is kept", () => {
  const slow = { type: "SONG_STARTED", track: { name: "Hello", artist: "Adele" } };
  const state = play(start, ...ticks(2), guess("halo"), next, slow, ...ticks(8), guess("hello"));
  expect(state.fastestGuess).toEqual({ seconds: 2, song: "Halo" });
});
