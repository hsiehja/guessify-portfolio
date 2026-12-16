import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { getDocs, collection, query, where } from "firebase/firestore";
import { db } from "../../firebase";
import { GENRES } from "../../config/genres";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import { useGameContext } from "../GameContext";
import { useUser } from "../userContext";
import "./GenreSelect.css";

const GenreSelect = () => {
  const { setGameGenre } = useGameContext();
  const { userId } = useUser();
  const [bestScores, setBestScores] = useState({}); // genre -> points
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBestScores = async () => {
      try {
        const games = await getDocs(
          query(collection(db, "games"), where("userId", "==", userId))
        );
        const scores = {};
        games.forEach((game) => {
          const { genre, score } = game.data();
          scores[genre] = Math.max(score, scores[genre] ?? 0);
        });
        setBestScores(scores);
      } catch (error) {
        console.error("Error fetching best scores:", error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchBestScores();
  }, [userId]);

  return (
    <div className="genre-select-container">
      <Navbar />
      <BackButton to="/game" />

      <div className="genre-grid">
        {GENRES.map((genre) => (
          <Link
            to="/game/play"
            className="genre-button"
            onClick={() => setGameGenre(genre)}
            key={genre}
          >
            <div className="genre-text">{genre}</div>
            <div className="genre-score">
              {loading
                ? "Loading..."
                : `HIGH SCORE: ${bestScores[genre] ?? "---"}`}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default GenreSelect;
