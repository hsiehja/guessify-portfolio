import React from "react";
import PlayerSlots from "./PlayerSlots";
import "./PlayerLobby.css";

const PlayerLobby = ({ roomCode, players, profiles, genre }) => (
  <div className="player-lobby-wrapper">
    <div className="circular-player-container">
      {/* Must come first: the CSS places each slot with :nth-child */}
      <PlayerSlots players={players} profiles={profiles} />

      <div className="player-room-info">
        <div className="room-code">{roomCode}</div>
        <div className="player-count">{players.length}/6 PLAYERS JOINED</div>
        <div className="music-genre">{genre}</div>
      </div>

      <div className="player-waiting-message">WAITING FOR HOST TO START...</div>
    </div>
  </div>
);

export default PlayerLobby;
