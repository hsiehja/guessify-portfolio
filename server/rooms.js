// Multiplayer rooms. Live state is kept in memory; results go to Firestore.
//
// Client events, all with a payload that includes `roomCode`:
//   joinRoom       anyone; the first to join becomes the host
//   updateGenre    host, in the lobby
//   startGame      host; moves everyone from the lobby to the game
//   playSongUri    host; starts a round with this song for everyone
//   playerGuessed  a guess to show to the other players
//   updateScore    a player's new total after a correct guess
//   roundEnded     host; who missed the song
//   gameOver       host; saves the results, then tells everyone
// Server events: roomPlayersUpdate, hostChanged, genreUpdated, gameStarted,
// playSongUri, playerGuessed and gameOver.
//
// The "host" events are only offered to the host in the interface. The server
// checks that the sender is in the room, but not that they are its host.

// Moving from the lobby to the game opens a new socket, and connections can
// drop briefly. Players only leave the room if they stay away this long.
const DEFAULT_LEAVE_DELAY_MS = 5000;

const isText = (value, maxLength = 200) =>
  typeof value === "string" && value.length > 0 && value.length <= maxLength;

const createRoom = (hostId) => ({
  players: [], // { userId, socketId }
  hostId,
  genre: "",
  gameStarted: false,
  scores: new Map(), // userId -> points
  missed: new Map(), // userId -> number of songs missed
  fastest: new Map(), // userId -> { seconds, song }
});

// Turns the live room into the player list and stats shown on the results page
const buildResults = (room, savedPlayers) => {
  const players = savedPlayers.map((player) => ({
    ...player,
    score: room.scores.get(player.userId) || 0,
    missedCount: room.missed.get(player.userId) || 0,
    fastestGuess: room.fastest.get(player.userId)?.seconds ?? null,
  }));

  const quickest = players
    .filter((player) => player.fastestGuess !== null)
    .sort((a, b) => a.fastestGuess - b.fastestGuess)[0];

  return {
    players,
    quickestGuesser: quickest?.firstName || "",
    fastestGuessedSong: quickest
      ? room.fastest.get(quickest.userId).song
      : "",
  };
};

const registerRoomHandlers = (
  io,
  db,
  { leaveDelayMs = DEFAULT_LEAVE_DELAY_MS } = {}
) => {
  const rooms = new Map(); // roomCode -> room

  const removePlayer = (roomCode, socketId) => {
    const room = rooms.get(roomCode);
    const index = room?.players.findIndex((p) => p.socketId === socketId);
    // Not found means the player has already rejoined with a new socket
    if (!room || index === -1) return;

    const [leaving] = room.players.splice(index, 1);
    if (room.players.length === 0) {
      rooms.delete(roomCode);
      return;
    }
    if (leaving.userId === room.hostId) {
      room.hostId = room.players[0].userId;
      io.in(roomCode).emit("hostChanged", room.hostId);
    }
    io.in(roomCode).emit("roomPlayersUpdate", room.players);
  };

  io.on("connection", (socket) => {
    // Registers a handler that only runs for someone who has joined the room.
    // Anything the client sends is untrusted, and an error thrown here would
    // otherwise stop the whole server.
    const onRoomEvent = (event, handler) => {
      socket.on(event, async (payload) => {
        const room = rooms.get(payload?.roomCode);
        if (!room || !socket.rooms.has(payload.roomCode)) return;
        try {
          await handler(room, payload);
        } catch (err) {
          console.error(`Error handling ${event}:`, err.message);
        }
      });
    };

    socket.on("joinRoom", (payload, callback) => {
      const { roomCode, userId } = payload || {};
      if (!isText(roomCode, 20) || !isText(userId)) return;

      if (!rooms.has(roomCode)) rooms.set(roomCode, createRoom(userId));
      const room = rooms.get(roomCode);

      const existing = room.players.find((p) => p.userId === userId);
      if (existing) {
        existing.socketId = socket.id;
      } else {
        room.players.push({ userId, socketId: socket.id });
      }
      socket.join(roomCode);

      if (typeof callback === "function") {
        callback(
          room.players,
          room.hostId,
          room.gameStarted,
          room.scores.get(userId) || 0,
          room.genre
        );
      }
      io.in(roomCode).emit("roomPlayersUpdate", room.players);
      io.in(roomCode).emit("hostChanged", room.hostId);
    });

    // Host sets the genre from the lobby (the client also saves it)
    onRoomEvent("updateGenre", (room, { roomCode, genre }) => {
      if (!isText(genre)) return;
      room.genre = genre;
      io.in(roomCode).emit("genreUpdated", genre);
    });

    onRoomEvent("startGame", async (room, { roomCode, genre }) => {
      if (isText(genre)) room.genre = genre;
      room.gameStarted = true;
      io.in(roomCode).emit("gameStarted", {
        roomCode,
        genre: room.genre,
        hostId: room.hostId,
      });
      // Lets late joiners skip the lobby
      await db
        .collection("rooms")
        .doc(roomCode)
        .set({ gameStarted: true }, { merge: true });
    });

    onRoomEvent("playSongUri", (room, { roomCode, uri }) => {
      if (isText(uri)) io.in(roomCode).emit("playSongUri", uri);
    });

    onRoomEvent("playerGuessed", (room, payload) => {
      const { roomCode, userId, guess, isCorrect, isClose } = payload;
      if (!isText(guess)) return;
      io.in(roomCode).emit("playerGuessed", {
        userId,
        guess,
        isCorrect: Boolean(isCorrect),
        isClose: Boolean(isClose),
      });
    });

    onRoomEvent("updateScore", (room, { userId, score, guessSeconds, song }) => {
      if (!Number.isFinite(score)) return;
      room.scores.set(userId, score);

      const best = room.fastest.get(userId);
      if (
        Number.isFinite(guessSeconds) &&
        isText(song, 500) &&
        (!best || guessSeconds < best.seconds)
      ) {
        room.fastest.set(userId, { seconds: guessSeconds, song });
      }
    });

    // Host reports who did not guess the song, once per round
    onRoomEvent("roundEnded", (room, { missedUserIds }) => {
      if (!Array.isArray(missedUserIds)) return;
      missedUserIds.forEach((userId) =>
        room.missed.set(userId, (room.missed.get(userId) || 0) + 1)
      );
    });

    onRoomEvent("gameOver", async (room, { roomCode }) => {
      try {
        const gameRef = db.collection("gamesMulti").doc(roomCode);
        const savedPlayers = (await gameRef.get()).data()?.players || [];
        await gameRef.set(
          {
            ...buildResults(room, savedPlayers),
            status: "completed",
            endedAt: Date.now(),
          },
          { merge: true }
        );
      } finally {
        // Sent after saving, because the results page reads the saved game
        io.in(roomCode).emit("gameOver");
      }
    });

    // "disconnecting" still knows which rooms the socket was in
    socket.on("disconnecting", () => {
      [...socket.rooms]
        .filter((roomCode) => rooms.has(roomCode))
        .forEach((roomCode) =>
          setTimeout(() => removePlayer(roomCode, socket.id), leaveDelayMs)
        );
    });
  });
};

module.exports = { registerRoomHandlers, buildResults, createRoom };
