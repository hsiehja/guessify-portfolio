import React, { useEffect, useReducer, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import Navbar from "../Navbar/Navbar";
import WebPlayback from "../WebPlayback/WebPlayback";
import BackButton from "../BackButton/BackButton";
import ConfirmationPopup from "../ConfirmationPopup/ConfirmationPopup";
import GameOverPopup from "../GameOverPopup/GameOverPopup";
import HowToPlayOverlay from "../HowToPlayOverlay/HowToPlayOverlay";
import BonusPointsPopup from "../BonusPointsPopup/BonusPointsPopup";
import VolumeControl from "../VolumeControl/VolumeControl";
import { useGameContext } from "../GameContext";
import { useUser } from "../userContext";
import { saveLastGame } from "../../utils/lastGame";
import { gameReducer, initialGameState } from "./gameReducer";
import "./PlayGame.css";

const REVEAL_AFTER_CORRECT_MS = 1500;
const REVEAL_AFTER_MISS_MS = 3000;
const GAME_OVER_POPUP_DELAY_MS = 3000;

const saveGame = async (game) => {
  const gameRef = doc(collection(db, "games")); // generates the ID
  await setDoc(gameRef, { ...game, gameId: gameRef.id });
};

const PlayGame = () => {
  const { userId } = useUser();
  const { gameGenre } = useGameContext();
  const [game, dispatch] = useReducer(gameReducer, initialGameState);
  const { phase, lastGuessCorrect } = game;

  const [userInput, setUserInput] = useState("");
  const [volume, setVolume] = useState(50);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [showGameOverPopup, setShowGameOverPopup] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const startedAt = useRef(null);

  // Countdown, only while a song is playing
  useEffect(() => {
    if (phase !== "playing") return undefined;
    const timer = setInterval(() => dispatch({ type: "TICK" }), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  // Show the answer for a moment, then move on
  useEffect(() => {
    if (phase !== "reveal") return undefined;
    const timer = setTimeout(
      () => dispatch({ type: "NEXT_SONG" }),
      lastGuessCorrect ? REVEAL_AFTER_CORRECT_MS : REVEAL_AFTER_MISS_MS
    );
    return () => clearTimeout(timer);
  }, [phase, lastGuessCorrect]);

  // The reducer ignores every action once the game is over, so none of these
  // values change afterwards and the game is saved exactly once
  const { score, correctCount, fastestGuess } = game;
  useEffect(() => {
    if (phase !== "over") return undefined;

    const result = {
      userId,
      score,
      correctCount,
      totalTimeSurvived: Math.floor((Date.now() - startedAt.current) / 1000),
      fastestGuessTime: fastestGuess?.seconds ?? null,
      fastestGuessedSong: fastestGuess?.song ?? null,
      genre: gameGenre,
      timestamp: new Date().toISOString(),
    };
    saveLastGame({ ...result, saveStatus: "pending" });
    saveGame(result)
      .then(() => saveLastGame({ ...result, saveStatus: "saved" }))
      .catch((err) => {
        console.error("Error saving game:", err.message);
        saveLastGame({ ...result, saveStatus: "failed" });
      });

    const timer = setTimeout(
      () => setShowGameOverPopup(true),
      GAME_OVER_POPUP_DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [phase, userId, score, correctCount, fastestGuess, gameGenre]);

  const handleSongStarted = (track) => {
    if (!startedAt.current) startedAt.current = Date.now();
    dispatch({ type: "SONG_STARTED", track });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch({ type: "GUESS", guess: userInput, genre: gameGenre });
    setUserInput("");
  };

  const handleNavigationAttempt = (event, path) => {
    event?.preventDefault();
    setPendingNavigation(path);
  };

  // The genre is only kept in memory, so it is gone after a page refresh
  if (!gameGenre) return <Navigate to="/game/genres" replace />;

  return (
    <div className="play-game-container">
      <Navbar onNavClick={handleNavigationAttempt} />
      <BackButton onClick={(event) => handleNavigationAttempt(event, "/")} />

      <div className="countdown-circle" role="timer">
        {game.timeRemaining}
      </div>

      <div className="guess-overlay">
        <h2 className="guess-title">GUESS THE SONG!</h2>
        <h2 className="subtitle">{gameGenre}</h2>
        <div className="overlay-panel">
          <WebPlayback
            nextSongTrigger={game.round}
            onSongStarted={handleSongStarted}
            showAnswer={phase === "reveal" || phase === "over"}
            paused={showGameOverPopup}
            volume={volume}
          />
        </div>

        {game.feedback && (
          <div className="feedback-message" role="status">
            <p>{game.feedback}</p>
          </div>
        )}

        {phase === "playing" && (
          <button
            className="skip-song-button"
            onClick={() => dispatch({ type: "SKIP" })}
          >
            Skip Song
          </button>
        )}

        <p className="score-missed">Score: {score}</p>
        <p className="score-missed">Missed: {game.missedCount}</p>
        <button
          type="button"
          className="question-icon"
          onClick={() => setShowHowToPlay((prev) => !prev)}
          aria-label="How to play"
        >
          ?
        </button>

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="Enter song title"
            aria-label="Song title"
            autoComplete="off"
            autoFocus
          />
        </form>
      </div>

      <VolumeControl volume={volume} onChange={setVolume} />

      {phase === "reveal" && game.lastBonus > 0 && (
        <BonusPointsPopup points={game.lastBonus} />
      )}

      {pendingNavigation && (
        <ConfirmationPopup
          // A full page load also stops the music
          onConfirm={() => window.location.assign(pendingNavigation)}
          onCancel={() => setPendingNavigation(null)}
        />
      )}

      {showGameOverPopup && <GameOverPopup mode="single" />}

      <HowToPlayOverlay isOpen={showHowToPlay} />
    </div>
  );
};

export default PlayGame;
