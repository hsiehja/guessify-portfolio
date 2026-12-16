import { calculateScore, ROUND_SECONDS } from "../../utils/scoring";
import { isSongTitleCorrect } from "./SongMatching";

export const MAX_MISSES = 3;

// A round moves through these phases, so a guess, skip or timer tick can only
// count while a song is actually playing:
//   loading -> playing -> reveal -> loading (next song) or over
export const initialGameState = {
  phase: "loading",
  round: 0,
  track: null,
  timeRemaining: ROUND_SECONDS,
  score: 0,
  correctCount: 0,
  missedCount: 0,
  fastestGuess: null, // { seconds, song }
  lastGuessCorrect: false,
  lastBonus: 0,
  feedback: "",
};

const answer = ({ track }) =>
  `The correct answer was: "${track.name}" by ${track.artist}.`;

const missSong = (state, reason) => {
  const missedCount = state.missedCount + 1;
  const isOver = missedCount >= MAX_MISSES;
  return {
    ...state,
    missedCount,
    phase: isOver ? "over" : "reveal",
    lastGuessCorrect: false,
    lastBonus: 0,
    feedback: `${
      isOver ? `Game Over! You missed ${MAX_MISSES} songs.` : reason
    } ${answer(state)}`,
  };
};

const submitGuess = (state, { guess, genre }) => {
  if (!guess.trim()) return state;

  const { track, timeRemaining, fastestGuess } = state;
  const { isCorrect, isClose } = isSongTitleCorrect(guess, track.name, genre);
  if (!isCorrect) {
    return { ...state, feedback: isClose ? "Close, try again!" : "Try again!" };
  }

  const { points, bonus } = calculateScore(timeRemaining);
  const seconds = ROUND_SECONDS - timeRemaining;
  const isFastest = !fastestGuess || seconds < fastestGuess.seconds;
  return {
    ...state,
    phase: "reveal",
    score: state.score + points,
    correctCount: state.correctCount + 1,
    fastestGuess: isFastest ? { seconds, song: track.name } : fastestGuess,
    lastGuessCorrect: true,
    lastBonus: bonus,
    feedback: `Correct! The song was: "${track.name}" by ${track.artist}.`,
  };
};

export const gameReducer = (state, action) => {
  if (action.type === "SONG_STARTED" && state.phase === "loading") {
    return {
      ...state,
      phase: "playing",
      track: action.track,
      timeRemaining: ROUND_SECONDS,
      feedback: "",
    };
  }
  if (action.type === "NEXT_SONG" && state.phase === "reveal") {
    return {
      ...state,
      phase: "loading",
      round: state.round + 1,
      timeRemaining: ROUND_SECONDS,
      lastBonus: 0,
      feedback: "",
    };
  }

  if (state.phase !== "playing") return state;

  switch (action.type) {
    case "TICK":
      return state.timeRemaining > 1
        ? { ...state, timeRemaining: state.timeRemaining - 1 }
        : missSong({ ...state, timeRemaining: 0 }, "Time's up!");
    case "SKIP":
      return missSong(state, "Skipped!");
    case "GUESS":
      return submitGuess(state, action);
    default:
      return state;
  }
};
