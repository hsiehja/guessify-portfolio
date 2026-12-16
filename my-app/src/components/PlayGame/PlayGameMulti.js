import React, { useCallback, useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import io from "socket.io-client";
import WebPlayback from "../WebPlayback/WebPlayback";
import Navbar from "../Navbar/Navbar";
import BackButton from "../BackButton/BackButton";
import ConfirmationPopup from "../ConfirmationPopup/ConfirmationPopup";
import GameOverPopup from "../GameOverPopup/GameOverPopup";
import HowToPlayOverlay from "../HowToPlayOverlay/HowToPlayOverlay";
import VolumeControl from "../VolumeControl/VolumeControl";
import GuessesOverlay from "../GuessesOverlay/GuessesOverlay";
import { useGameContext } from "../GameContext";
import { useUser } from "../userContext";
import { SERVER_URL } from "../../config/server";
import { fetchPlayerProfiles } from "../../utils/players";
import { calculateScore, ROUND_SECONDS } from "../../utils/scoring";
import { fetchGenreTracks, pickRandomTrack } from "../../utils/spotifyTracks";
import { isSongTitleCorrect } from "./SongMatching";
import "./PlayGame.css";

const SONGS_PER_GAME = 5;

// What the other players see. A correct title stays hidden from them.
const describeGuess = ({ guess, isCorrect, isClose }) => {
  if (isCorrect) return "got it correct!";
  if (isClose) return "was close!";
  return guess;
};

const getHostButtonLabel = (songCount) => {
  if (songCount === 0) return "Start Song";
  return songCount < SONGS_PER_GAME ? "Next Song" : "End Game";
};

// The host's browser picks each song and the server passes its URI to everyone.
// Each player then plays it, runs their own timer and scores their own guesses.
const PlayGameMulti = () => {
  const { roomCode } = useParams();
  const { userId } = useUser();
  const { gameGenre } = useGameContext();
  const [genre, setGenre] = useState(gameGenre);
  const [socket, setSocket] = useState(null);
  const [players, setPlayers] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [isHost, setIsHost] = useState(false);

  // Current round
  const [trackUriFromHost, setTrackUriFromHost] = useState(null);
  const [trackInfo, setTrackInfo] = useState(null);
  const [musicStarted, setMusicStarted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(ROUND_SECONDS);
  const [guesses, setGuesses] = useState([]);
  const [guessedCorrectly, setGuessedCorrectly] = useState(false);
  const [feedback, setFeedback] = useState("");
  const roundOpen = useRef(false); // until the host has reported who missed it

  // Whole game
  const [score, setScore] = useState(0);
  const [songCount, setSongCount] = useState(0);
  const playedUris = useRef(new Set());

  // Interface
  const [userInput, setUserInput] = useState("");
  const [volume, setVolume] = useState(50);
  const [showGameOverPopup, setShowGameOverPopup] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [showHowToPlay, setShowHowToPlay] = useState(false);

  const showAnswer = guessedCorrectly || timeRemaining === 0;

  // Host only. A round is reported once, however it ends (time up, next song or
  // end of game), so that nobody is counted as having missed it twice.
  const reportMissedPlayers = useCallback(() => {
    if (!isHost || !socket || !roundOpen.current) return;
    roundOpen.current = false;

    const missedUserIds = players
      .filter((p) => !guesses.some((g) => g.userId === p.userId && g.isCorrect))
      .map((p) => p.userId);
    socket.emit("roundEnded", { roomCode, missedUserIds });
  }, [isHost, socket, players, guesses, roomCode]);

  useEffect(() => {
    const newSocket = io(SERVER_URL);
    setSocket(newSocket);

    const updatePlayers = (updatedPlayers) => {
      setPlayers(updatedPlayers);
      fetchPlayerProfiles(updatedPlayers)
        .then(setProfiles)
        .catch((err) =>
          console.error("Error loading player profiles:", err.message)
        );
    };

    // Also runs after a dropped connection, which rejoins the room and restores
    // the score
    newSocket.on("connect", () => {
      newSocket.emit(
        "joinRoom",
        { roomCode, userId },
        (currentPlayers, hostId, gameStarted, savedScore, roomGenre) => {
          updatePlayers(currentPlayers);
          setIsHost(userId === hostId);
          setScore(savedScore);
          if (roomGenre) setGenre(roomGenre);
        }
      );
    });

    // The host started the next round
    newSocket.on("playSongUri", (uri) => {
      setTrackUriFromHost(uri);
      setTrackInfo(null);
      setFeedback("");
      setGuessedCorrectly(false);
      setTimeRemaining(ROUND_SECONDS);
      setMusicStarted(true);
      setSongCount((prev) => prev + 1);
      setGuesses([]);
      roundOpen.current = true;
    });

    newSocket.on("roomPlayersUpdate", updatePlayers);

    newSocket.on("hostChanged", (newHostId) => {
      setIsHost(newHostId === userId);
    });

    newSocket.on("gameOver", () => {
      setMusicStarted(false);
      setShowGameOverPopup(true);
    });

    // Only each player's latest guess is shown
    newSocket.on("playerGuessed", (newGuess) => {
      setGuesses((prev) => [
        ...prev.filter((g) => g.userId !== newGuess.userId),
        newGuess,
      ]);
    });

    return () => newSocket.disconnect();
  }, [roomCode, userId]);

  useEffect(() => {
    if (!musicStarted || timeRemaining === 0) return undefined;
    const timer = setTimeout(() => setTimeRemaining(timeRemaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [musicStarted, timeRemaining]);

  // Time is up
  useEffect(() => {
    if (timeRemaining !== 0) return;
    reportMissedPlayers();
    if (!guessedCorrectly) {
      setFeedback(
        trackInfo
          ? `Time's up! The correct answer was: "${trackInfo.name}" by ${trackInfo.artist}.`
          : "Time's up!"
      );
    }
  }, [timeRemaining, guessedCorrectly, trackInfo, reportMissedPlayers]);

  const handleHostPickTrack = async () => {
    if (!isHost || !socket) return;

    try {
      const tracks = await fetchGenreTracks(genre);
      const { uri } = pickRandomTrack(tracks, playedUris.current);
      playedUris.current.add(uri);
      reportMissedPlayers();
      socket.emit("playSongUri", { roomCode, uri });
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleGuessSubmit = (e) => {
    e.preventDefault();
    // trackInfo is empty until the new song is actually playing
    if (!userInput.trim() || !trackInfo || showAnswer) return;

    const { isCorrect, isClose } = isSongTitleCorrect(
      userInput,
      trackInfo.name,
      genre
    );

    socket?.emit("playerGuessed", {
      roomCode,
      userId,
      guess: describeGuess({ guess: userInput, isCorrect, isClose }),
      isCorrect,
      isClose,
    });

    if (isCorrect) {
      const newScore = score + calculateScore(timeRemaining).points;
      setScore(newScore);
      socket?.emit("updateScore", {
        roomCode,
        userId,
        score: newScore,
        guessSeconds: ROUND_SECONDS - timeRemaining,
        song: `${trackInfo.name} by ${trackInfo.artist}`,
      });
      setFeedback(
        `Correct! The song was: "${trackInfo.name}" by ${trackInfo.artist}.`
      );
      setGuessedCorrectly(true);
    } else {
      setFeedback(isClose ? "Close, try again!" : "Try again!");
    }
    setUserInput("");
  };

  const handleNavigationAttempt = (event, path) => {
    event.preventDefault();
    setPendingNavigation(path);
  };

  const confirmLeave = () => {
    socket?.disconnect();
    window.location.href = pendingNavigation;
  };

  const handleEndGame = () => {
    reportMissedPlayers();
    socket?.emit("gameOver", { roomCode }); // the server tells every player
  };

  return (
    <div className="play-game-container">
      <Navbar onNavClick={handleNavigationAttempt} />
      <BackButton onClick={(e) => handleNavigationAttempt(e, "/")} />

      <div className="countdown-circle" role="timer">
        {timeRemaining}
      </div>

      <div className="guess-overlay">
        <h2 className="guess-title">GUESS THE SONG!</h2>
        <h2 className="subtitle">{genre}</h2>

        {isHost && (
          <button
            className="skip-song-button"
            onClick={
              songCount < SONGS_PER_GAME ? handleHostPickTrack : handleEndGame
            }
          >
            {getHostButtonLabel(songCount)}
          </button>
        )}

        <div className="overlay-panel">
          <WebPlayback
            trackUriFromHost={trackUriFromHost}
            showAnswer={showAnswer}
            onSongStarted={() => {
              setMusicStarted(true);
              setTimeRemaining(ROUND_SECONDS);
            }}
            onTrackChange={setTrackInfo}
            paused={showGameOverPopup}
            volume={volume}
          />
        </div>

        {feedback && (
          <div className="feedback-message" role="status">
            <p>{feedback}</p>
          </div>
        )}

        <form className="guess-form" onSubmit={handleGuessSubmit}>
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="Enter song title"
            aria-label="Song title"
            autoComplete="off"
            autoFocus
          />
        </form>

        <p className="score-missed">Score: {score}</p>

        <button
          type="button"
          className="question-icon"
          onClick={() => setShowHowToPlay((prev) => !prev)}
          aria-label="How to play"
        >
          ?
        </button>
      </div>

      <VolumeControl volume={volume} onChange={setVolume} />

      {pendingNavigation && (
        <ConfirmationPopup
          onConfirm={confirmLeave}
          onCancel={() => setPendingNavigation(null)}
        />
      )}

      {showGameOverPopup && <GameOverPopup mode="multi" />}

      <GuessesOverlay
        players={players}
        guesses={guesses}
        currentUserId={userId}
        profiles={profiles}
      />

      <HowToPlayOverlay isOpen={showHowToPlay} />
    </div>
  );
};

export default PlayGameMulti;
