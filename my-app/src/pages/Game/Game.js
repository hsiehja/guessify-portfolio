import React from "react";
import { Routes, Route } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import authenticate from "../../components/Login";
import { useUser } from "../../components/userContext";
import { GameProvider } from "../../components/GameContext";

import GameModeSelect from "../../components/GameModeSelect/GameModeSelect";
import GenreSelect from "../../components/GenreSelect/GenreSelect";
import PlayGame from "../../components/PlayGame/PlayGame";

import MultiplayerModeSelect from "../../components/Multiplayer/MultiplayerModeSelect";
import CreateRoom from "../../components/Multiplayer/CreateRoom";
import JoinRoom from "../../components/Multiplayer/JoinRoom";
import Lobby from "../../components/Multiplayer/Lobby";
import PlayGameMulti from "../../components/PlayGame/PlayGameMulti";

import "./Game.css";
import GameOverMulti from "./GameOverMulti";

const Game = () => {
  const { userId } = useUser();

  if (!userId) {
    return (
      <div className="game-container">
        <Navbar />
        <div className="overlay-panel">
          <h2>LOG IN WITH SPOTIFY TO PLAY</h2>
          <button
            className="game-mode-button"
            onClick={() => authenticate("game")}
          >
            LOGIN
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="game-container">
      <GameProvider>
        <Routes>
          {/* Singleplayer flow */}
          <Route index element={<GameModeSelect />} />
          <Route path="genres" element={<GenreSelect />} />
          <Route path="play" element={<PlayGame />} />

          {/* Multiplayer flow */}
          <Route path="multiplayer" element={<MultiplayerModeSelect />} />
          <Route path="create-room" element={<CreateRoom />} />
          <Route path="join-room" element={<JoinRoom />} />
          <Route path="lobby/:roomCode" element={<Lobby />} />
          <Route
            path="play-multiplayer/:roomCode"
            element={<PlayGameMulti />}
          />
          <Route path="/gameover-multi/:roomCode" element={<GameOverMulti />} />
        </Routes>
      </GameProvider>
    </div>
  );
};

export default Game;
