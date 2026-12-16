import React, { useState, useEffect } from "react";
import { doc, getDoc, getDocs, collection, query, where } from "firebase/firestore";
import { db } from "../../firebase";
import { DEFAULT_GENRE } from "../../config/genres";
import { useUser } from "../../components/userContext";
import Navbar from "../../components/Navbar/Navbar";
import { buildLeaderboard, LEADERBOARD_SIZE } from "../../utils/leaderboard";
import "./Leaderboard.css";
import "../../global.css";

const fetchDisplayName = async (uid) => {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.data()?.displayName || "---";
};

const describeStanding = ({ userId, status, board }) => {
  if (status === "loading") return "LOADING...";
  if (status === "error") return "COULD NOT LOAD THE LEADERBOARD";
  if (!userId) return "LOG IN TO SEE YOUR RANK!";
  if (board.rank === null) return `PLAY ${DEFAULT_GENRE} TO GET ON THE BOARD!`;
  if (board.rank === 1) return "YOU ARE AT THE TOP!";
  return `YOU ARE ${board.pointsToNextRank} PTS AWAY FROM THE NEXT RANK!`;
};

const Leaderboard = () => {
  const { userId } = useUser();
  const [status, setStatus] = useState("loading");
  const [board, setBoard] = useState({ top: [], rank: null });
  const [names, setNames] = useState({});

  useEffect(() => {
    let cancelled = false;

    const loadLeaderboard = async () => {
      const snapshot = await getDocs(
        query(collection(db, "games"), where("genre", "==", DEFAULT_GENRE))
      );
      const newBoard = buildLeaderboard(
        snapshot.docs.map((game) => game.data()),
        userId
      );
      const entries = await Promise.all(
        newBoard.top.map(async (game) => [
          game.userId,
          await fetchDisplayName(game.userId),
        ])
      );
      if (cancelled) return;
      setBoard(newBoard);
      setNames(Object.fromEntries(entries));
      setStatus("ready");
    };

    loadLeaderboard().catch((err) => {
      console.error("Error fetching leaderboard data:", err.message);
      if (!cancelled) setStatus("error");
    });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Always show every rank, with placeholders for the empty ones
  const rows = Array.from({ length: LEADERBOARD_SIZE }, (_, i) => board.top[i]);
  const renderColumn = (getValue) =>
    rows.map((game, index) => (
      <p
        key={index}
        style={{
          color: game && game.userId === userId ? "#ffe283" : "#f3f3f3",
        }}
      >
        {game ? getValue(game) : "---"}
      </p>
    ));

  return (
    <div className="leaderboard-container">
      <Navbar />
      <div className="leaderboard-overlay">
        <h1 className="leaderboard-title">LEADERBOARD</h1>
        <h2 className="leaderboard-sub-title">{DEFAULT_GENRE}</h2>

        {/* Results */}
        <div className="leaderboard-columns">
          <div className="leaderboard-col-left">
            <p className="leaderboard-col-title">RANK</p>
            <br />
            <p>
              <img src="/leaderboardIcons/leaderboard_first.png" alt="1" className="rank-one-icon" />
            </p>
            <p>
              <img src="/leaderboardIcons/leaderboard_second.png" alt="2" className="rank-two-icon" />
            </p>
            <p>
              <img src="/leaderboardIcons/leaderboard_third.png" alt="3" className="rank-three-icon" />
            </p>
            <p>4</p>
            <p>5</p>
          </div>

          <div className="leaderboard-col-mid">
            <p className="leaderboard-col-title">NAME</p>
            <br />
            {renderColumn((game) => names[game.userId])}
          </div>

          <div className="leaderboard-col-right">
            <p className="leaderboard-col-title">SCORE</p>
            <br />
            {renderColumn((game) => game.score)}
          </div>
        </div>
      </div>

      <br />

      <div className="leaderboard-points-overlay">
        <h2 className="leaderboard-points-text">
          {describeStanding({ userId, status, board })}
        </h2>
      </div>
    </div>
  );
};

export default Leaderboard;
