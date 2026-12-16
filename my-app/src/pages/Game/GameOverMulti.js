import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { useUser } from "../../components/userContext";
import Navbar from "../../components/Navbar/Navbar";
import { fetchPlayerProfiles } from "../../utils/players";
import "../../global.css";
import "./GameOver.css";
import "./GameOverMulti.css";

// `rank` is 0-based, or -1 for someone who did not play
const getTitle = (rank, genre) => {
  switch (rank) {
    case 0:
      return `YOU WON ${genre}!`;
    case 1:
      return `YOU CAME SECOND FOR ${genre}!`;
    case 2:
      return `YOU CAME THIRD FOR ${genre}!`;
    default:
      return `WIN ${genre} NEXT TIME!`;
  }
};

const describeMostMissed = (players, getName) => {
  if (players.length === 0) return "N/A";

  const mostMisses = Math.max(...players.map((p) => p.missedCount || 0));
  if (mostMisses === 0) return "No misses!";

  const names = players
    .filter((p) => p.missedCount === mostMisses)
    .map((p) => getName(p.userId));
  return `${names.join(", ")} (${mostMisses} misses)`;
};

// Results of a multiplayer game, which the server saves when the game ends
const GameOverMulti = () => {
  const { roomCode } = useParams();
  const { userId } = useUser();
  const [game, setGame] = useState(null);
  const [profiles, setProfiles] = useState({});
  const [message, setMessage] = useState("LOADING RESULTS...");

  useEffect(() => {
    const loadResults = async () => {
      const savedGame = (await getDoc(doc(db, "gamesMulti", roomCode))).data();
      if (!savedGame) {
        setMessage("NO RESULTS FOUND FOR THIS ROOM");
        return;
      }
      setGame(savedGame);
      setProfiles(await fetchPlayerProfiles(savedGame.players || []));
    };

    loadResults().catch((err) => {
      console.error("Error loading results:", err.message);
      setMessage("COULD NOT LOAD THE RESULTS");
    });
  }, [roomCode]);

  const ranking = [...(game?.players || [])].sort((a, b) => b.score - a.score);
  const rank = ranking.findIndex((player) => player.userId === userId);
  const getName = (id) => profiles[id]?.firstName || "---";

  const renderColumn = (getValue) =>
    ranking.map((player, index) => (
      <p
        key={player.userId}
        className={player.userId === userId ? "current-user" : ""}
      >
        {getValue(player, index)}
      </p>
    ));

  return (
    <div className="game-over-multi-container">
      <Navbar />
      <div className="game-over-multi-overlay">
        <h1 className="game-over-multi-title">
          {game ? getTitle(rank, game.genre || "") : message}
        </h1>

        <div className="game-over-multi-columns">
          <div className="game-over-multi-col-left">
            <p className="game-over-multi-col-title">RANK</p>
            <br />
            {renderColumn((_, index) => index + 1)}
          </div>
          <div className="game-over-multi-col-mid">
            <p className="game-over-multi-col-title">NAME</p>
            <br />
            {renderColumn((player) => getName(player.userId))}
          </div>
          <div className="game-over-multi-col-right">
            <p className="game-over-multi-col-title">SCORE</p>
            <br />
            {renderColumn((player) => player.score)}
          </div>
        </div>

        <div className="game-over-multi-summary-row equal-width-cols">
          <div className="game-over-multi-summary-col">
            <p className="game-over-multi-col-title">MOST MISSED</p>
            <p>{describeMostMissed(ranking, getName)}</p>
          </div>
          <div className="game-over-multi-summary-col">
            <p className="game-over-multi-col-title">QUICKEST GUESSER</p>
            <p>{game?.quickestGuesser || "N/A"}</p>
          </div>
          <div className="game-over-multi-summary-col">
            <p className="game-over-multi-col-title">FASTEST GUESSED SONG</p>
            <p>{game?.fastestGuessedSong || "N/A"}</p>
          </div>
        </div>

        <Link to="/game" className="play-again-button">
          PLAY AGAIN
        </Link>
      </div>
    </div>
  );
};

export default GameOverMulti;
