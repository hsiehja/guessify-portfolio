import React from "react";
import Navbar from "../../components/Navbar/Navbar";
import { getLastGame } from "../../utils/lastGame";
import "./GameOver.css";

const formatDuration = (seconds) =>
  `${Math.floor(seconds / 60)}m ${seconds % 60}s`;

const GameOver = () => {
  const game = getLastGame();

  return (
    <div className="game-over-container">
      <Navbar />
      <div className="game-over-points-overlay">
        <h1 className="game-over-title">GAME OVER</h1>
        <h2 className="game-over-sub-title">SCORE</h2>
        <h2>{game ? game.score : "N/A"}</h2>
        {game?.saveStatus === "failed" && (
          <p role="alert">This score could not be saved to the leaderboard.</p>
        )}
        <div className="game-over-columns">
          <div className="game-over-col-left">
            <p className="game-over-col-title">SONGS GUESSED</p>
            <br />
            <p>{game ? game.correctCount : "N/A"}</p>
          </div>
          <div className="game-over-col-mid">
            <p className="game-over-col-title">TIME SURVIVED</p>
            <br />
            <p>{game ? formatDuration(game.totalTimeSurvived) : "N/A"}</p>
          </div>
          <div className="game-over-col-right">
            <p className="game-over-col-title">FASTEST GUESS</p>
            <br />
            <p>{game?.fastestGuessedSong || "N/A"}</p>
          </div>
        </div>
        <a href="/game" className="play-again-button">
          PLAY AGAIN
        </a>
      </div>
    </div>
  );
};

export default GameOver;
