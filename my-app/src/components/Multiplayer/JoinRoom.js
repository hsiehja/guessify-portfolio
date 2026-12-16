import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../../firebase";
import { doc, getDoc } from "firebase/firestore";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import "./MultiplayerRoom.css";

const INVALID_CODE = "Please enter a valid room code";

const JoinRoom = () => {
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleJoinRoom = async () => {
    if (!roomCode) {
      setError(INVALID_CODE);
      return;
    }

    try {
      const room = await getDoc(doc(db, "rooms", roomCode));
      if (!room.exists()) {
        setError(INVALID_CODE);
        return;
      }

      const page = room.data().gameStarted ? "play-multiplayer" : "lobby";
      navigate(`/game/${page}/${roomCode}`);
    } catch (err) {
      console.error("Error checking room:", err.message);
      setError("Could not check the room. Please try again.");
    }
  };

  return (
    <div className="game-mode-container">
      <Navbar />
      <BackButton to="/game/multiplayer" />

      <div className="room-mode-overlay">
        <h2>JOIN A ROOM</h2>

        <input
          type="text"
          className="room-input"
          placeholder="Enter room code"
          aria-label="Room code"
          value={roomCode}
          onChange={(e) => {
            setRoomCode(e.target.value.trim().toUpperCase());
            setError("");
          }}
        />

        {error && <p className="error-message">{error}</p>}

        <button className="room-game-mode-button" onClick={handleJoinRoom}>
          JOIN ROOM
        </button>
      </div>
    </div>
  );
};

export default JoinRoom;
