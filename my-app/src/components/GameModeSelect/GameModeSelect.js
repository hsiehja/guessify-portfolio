import React from "react";
import { Link } from "react-router-dom";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import "./GameModeSelect.css";

const GameModeSelect = () => {
  return (
    <div className="game-mode-container">
      <Navbar />
      <BackButton to="/" />

      <div className="game-mode-overlay">
        <div>
          <Link to="/game/genres" className="game-mode-button">
            SINGLEPLAYER
          </Link>
          <br />
          <br />
          <Link to="/game/multiplayer" className="game-mode-button">
            MULTIPLAYER
          </Link>
        </div>
      </div>
    </div>
  );
};

export default GameModeSelect;
