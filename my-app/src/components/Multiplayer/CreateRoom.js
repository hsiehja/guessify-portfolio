import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../../firebase";
import { doc, setDoc } from "firebase/firestore";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import { GENRES } from "../../config/genres";
import { useGameContext } from "../GameContext";
import "./MultiplayerRoom.css";

// Five random letters and digits. The slice skips the leading "0."
const generateRoomCode = () =>
  Math.random().toString(36).slice(2, 7).toUpperCase();

const CreateRoom = () => {
  const { setGameGenre } = useGameContext();
  const [selectedGenre, setSelectedGenre] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleCreateRoom = async () => {
    if (!selectedGenre) {
      setError("Please select a genre");
      return;
    }

    setError("");
    setGameGenre(selectedGenre);
    const roomCode = generateRoomCode();

    // Players can only join rooms that exist in Firestore
    try {
      await setDoc(doc(db, "rooms", roomCode), {
        genre: selectedGenre,
        createdAt: Date.now(),
      });
    } catch (err) {
      console.error("Error creating room:", err.message);
      setError("Could not create the room. Please try again.");
      return;
    }

    navigate(`/game/lobby/${roomCode}`);
  };

  return (
    <div className="game-mode-container">
      <Navbar />
      <BackButton to="/game/multiplayer" />

      <div className="room-mode-overlay">
        <h2>CREATE A ROOM</h2>

        <select
          className="game-genre-select"
          aria-label="Genre"
          value={selectedGenre}
          onChange={(e) => {
            setSelectedGenre(e.target.value);
            setError("");
          }}
        >
          <option value="">-- Select Genre --</option>
          {GENRES.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>

        {error && <p className="error-message">{error}</p>}

        <button className="room-game-mode-button" onClick={handleCreateRoom}>
          CREATE ROOM
        </button>
      </div>
    </div>
  );
};

export default CreateRoom;
