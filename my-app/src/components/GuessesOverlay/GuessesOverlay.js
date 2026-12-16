import React from "react";
import "./GuessesOverlay.css";

const WHITE = "#f3f3f3";
const YELLOW = "#ffe283";
const GREEN = "#8aff90";

const getGuessColor = (guess) => {
  if (guess?.isCorrect) return GREEN;
  if (guess?.isClose) return YELLOW;
  return WHITE;
};

const GuessesOverlay = ({ players, guesses, currentUserId, profiles }) => {
  if (players.length === 0) return null;

  return (
    <div className="player-guesses-overlay-container">
      <div className="player-guesses-overlay">
        <ul className="guesses-list">
          {players.map(({ userId }) => {
            const latestGuess = guesses.find((g) => g.userId === userId);

            return (
              <li key={userId}>
                <span
                  style={{ color: userId === currentUserId ? YELLOW : WHITE }}
                >
                  {profiles[userId]?.firstName || "Loading..."}:
                </span>{" "}
                <span style={{ color: getGuessColor(latestGuess) }}>
                  {latestGuess?.guess}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default GuessesOverlay;
