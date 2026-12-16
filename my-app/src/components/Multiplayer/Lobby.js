import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { SERVER_URL } from "../../config/server";
import { DEFAULT_GENRE } from "../../config/genres";
import { fetchPlayerProfiles } from "../../utils/players";
import { useGameContext } from "../GameContext";
import { useUser } from "../userContext";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import ConfirmationPopup from "../ConfirmationPopup/ConfirmationPopup";
import HostLobby from "./HostLobby";
import PlayerLobby from "./PlayerLobby";

const saveGame = (roomCode, fields) =>
  setDoc(doc(db, "gamesMulti", roomCode), fields, { merge: true });

// Waiting room. The server tracks who is here and who is the host, while the
// genre and player list are also saved to Firestore for the results page.
const Lobby = () => {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const { userId } = useUser();
  const { gameGenre } = useGameContext();

  const [socket, setSocket] = useState(null);
  const [players, setPlayers] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [hostId, setHostId] = useState(null);
  const [genre, setGenre] = useState(DEFAULT_GENRE);
  const [pendingNavigation, setPendingNavigation] = useState(null);

  const isHost = userId === hostId;

  useEffect(() => {
    const newSocket = io(SERVER_URL);
    setSocket(newSocket);

    const openGame = () => navigate(`/game/play-multiplayer/${roomCode}`);

    const updatePlayers = (updatedPlayers) => {
      setPlayers(updatedPlayers);
      fetchPlayerProfiles(updatedPlayers)
        .then(setProfiles)
        .catch((err) =>
          console.error("Error loading player profiles:", err.message)
        );
    };

    // Also runs after a dropped connection, which rejoins the room
    newSocket.on("connect", () => {
      newSocket.emit(
        "joinRoom",
        { roomCode, userId },
        (currentPlayers, currentHostId, gameStarted) => {
          updatePlayers(currentPlayers);
          setHostId(currentHostId);
          if (gameStarted) openGame();
        }
      );
    });
    newSocket.on("roomPlayersUpdate", updatePlayers);
    newSocket.on("hostChanged", setHostId);
    newSocket.on("genreUpdated", setGenre);
    newSocket.on("gameStarted", openGame);

    return () => newSocket.disconnect();
  }, [navigate, roomCode, userId]);

  // The server only announces genre changes, so load the one already chosen
  useEffect(() => {
    getDoc(doc(db, "gamesMulti", roomCode))
      .then((game) => {
        const savedGenre = game.data()?.genre;
        if (savedGenre) setGenre(savedGenre);
      })
      .catch((err) => console.error("Error loading genre:", err.message));
  }, [roomCode]);

  // The host shares the genre picked on the previous page. It is only kept in
  // memory, so after a refresh it is empty and must not replace the saved one.
  useEffect(() => {
    if (!isHost || !socket || !gameGenre) return;

    setGenre(gameGenre);
    socket.emit("updateGenre", { roomCode, genre: gameGenre });
    saveGame(roomCode, { genre: gameGenre }).catch((err) =>
      console.error("Error saving genre:", err.message)
    );
  }, [gameGenre, isHost, socket, roomCode]);

  const handleStartGame = async () => {
    socket.emit("startGame", { roomCode, genre });

    try {
      // The server fills in the scores when the game ends
      await saveGame(roomCode, {
        roomCode,
        genre,
        players: players.map((player) => ({
          userId: player.userId,
          firstName: profiles[player.userId]?.firstName || "Anon",
          score: null,
        })),
        timestamp: Date.now(),
        status: "in-progress",
        quickestGuesser: null,
      });
    } catch (err) {
      console.error("Error saving game start:", err.message);
    }
  };

  const handleLeaveAttempt = (event, path = "/game/multiplayer") => {
    event.preventDefault();
    setPendingNavigation(path);
  };

  const confirmLeave = () => {
    socket?.disconnect();
    window.location.href = pendingNavigation;
  };

  const lobbyProps = { roomCode, players, profiles, genre };

  return (
    <div className="lobby-container">
      <Navbar onNavClick={handleLeaveAttempt} />
      <BackButton onClick={handleLeaveAttempt} />

      {isHost ? (
        <HostLobby {...lobbyProps} onStartGame={handleStartGame} />
      ) : (
        <PlayerLobby {...lobbyProps} />
      )}

      {pendingNavigation && (
        <ConfirmationPopup
          onConfirm={confirmLeave}
          onCancel={() => setPendingNavigation(null)}
        />
      )}
    </div>
  );
};

export default Lobby;
