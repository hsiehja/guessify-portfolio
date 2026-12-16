import React from "react";
import PixelButton from "../PixelButton/PixelButton";
import PlayerSlots from "./PlayerSlots";
import "./HostLobby.css";

const MIN_PLAYERS = 2;

const HostLobby = ({ roomCode, players, profiles, genre, onStartGame }) => (
  <div className="host-lobby-wrapper">
    <div className="host-room-info">
      <div className="host-room-code">{roomCode}</div>
      <div className="host-player-count">{players.length}/6 PLAYERS JOINED</div>
      <div className="host-music-genre">{genre}</div>
    </div>

    <div className="host-player-container">
      <PlayerSlots players={players} profiles={profiles} classPrefix="host-" />
    </div>

    {players.length >= MIN_PLAYERS ? (
      <div className="host-start-container">
        <PixelButton
          className="host-start-button"
          label="START"
          onClick={onStartGame}
        />
      </div>
    ) : (
      <div className="host-message">
        You need at least {MIN_PLAYERS} players to start!
      </div>
    )}
  </div>
);

export default HostLobby;
