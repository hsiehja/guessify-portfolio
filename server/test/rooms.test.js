const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { setTimeout: wait } = require("node:timers/promises");
const { Server } = require("socket.io");
const { io: connectClient } = require("socket.io-client");
const { registerRoomHandlers } = require("../rooms");

const LEAVE_DELAY_MS = 50;
const ROOM = "ABCDE";

// Stands in for the parts of Firestore that the rooms use
const createFakeDb = () => {
  const docs = new Map();
  return {
    docs,
    collection: (name) => ({
      doc: (id) => ({
        get: async () => ({ data: () => docs.get(`${name}/${id}`) }),
        set: async (data) =>
          docs.set(`${name}/${id}`, { ...docs.get(`${name}/${id}`), ...data }),
      }),
    }),
  };
};

let server;
let io;
let db;
let clients;

beforeEach(async () => {
  db = createFakeDb();
  clients = [];
  server = http.createServer();
  io = new Server(server);
  registerRoomHandlers(io, db, { leaveDelayMs: LEAVE_DELAY_MS });
  server.listen(0);
  await once(server, "listening");
});

afterEach(() => {
  clients.forEach((client) => client.disconnect());
  io.close();
});

const connect = async () => {
  const client = connectClient(`http://localhost:${server.address().port}`);
  clients.push(client);
  await once(client, "connect");
  return client;
};

const join = async (client, userId) => {
  const [players, hostId, gameStarted, score, genre] = await new Promise(
    (resolve) =>
      client.emit("joinRoom", { roomCode: ROOM, userId }, (...args) =>
        resolve(args)
      )
  );
  return { players, hostId, gameStarted, score, genre };
};

test("the first player to join is the host", async () => {
  await join(await connect(), "ana");
  const second = await join(await connect(), "ben");
  assert.equal(second.hostId, "ana");
  assert.deepEqual(second.players.map((p) => p.userId), ["ana", "ben"]);
});

test("everyone keeps their place when moving from the lobby to the game", async () => {
  const [anaLobby, benLobby] = [await connect(), await connect()];
  await join(anaLobby, "ana");
  await join(benLobby, "ben");

  anaLobby.disconnect();
  benLobby.disconnect();
  await join(await connect(), "ben"); // the host is the slower one to return
  await join(await connect(), "ana");
  await wait(LEAVE_DELAY_MS * 3);

  const { players, hostId } = await join(await connect(), "cam");
  assert.equal(hostId, "ana");
  assert.deepEqual(players.map((p) => p.userId).sort(), ["ana", "ben", "cam"]);
});

test("another player becomes host when the host leaves", async () => {
  const [ana, ben] = [await connect(), await connect()];
  await join(ana, "ana");
  await join(ben, "ben");
  ana.disconnect();
  const [hostId] = await once(ben, "hostChanged").then(async (first) =>
    first[0] === "ben" ? first : once(ben, "hostChanged")
  );
  assert.equal(hostId, "ben");
});

test("guesses are relayed with whether they were correct", async () => {
  const [ana, ben] = [await connect(), await connect()];
  await join(ana, "ana");
  await join(ben, "ben");
  ben.emit("playerGuessed", {
    roomCode: ROOM,
    userId: "ben",
    guess: "got it correct!",
    isCorrect: true,
  });
  const [received] = await once(ana, "playerGuessed");
  assert.deepEqual(received, {
    userId: "ben",
    guess: "got it correct!",
    isCorrect: true,
    isClose: false,
  });
});

test("starting the game shares the genre and is saved for late joiners", async () => {
  const ana = await connect();
  await join(ana, "ana");
  ana.emit("startGame", { roomCode: ROOM, genre: "ROCK" });
  await once(ana, "gameStarted");

  const late = await join(await connect(), "ben");
  assert.equal(late.gameStarted, true);
  assert.equal(late.genre, "ROCK");
  assert.equal(db.docs.get(`rooms/${ROOM}`).gameStarted, true);
});

test("final scores, misses and the quickest guess are saved", async () => {
  db.docs.set(`gamesMulti/${ROOM}`, {
    players: [
      { userId: "ana", firstName: "Ana" },
      { userId: "ben", firstName: "Ben" },
    ],
  });
  const ana = await connect();
  await join(ana, "ana");
  const score = (userId, points, guessSeconds, song) =>
    ana.emit("updateScore", {
      roomCode: ROOM,
      userId,
      score: points,
      guessSeconds,
      song,
    });
  score("ana", 800, 5, "Song A");
  score("ben", 1000, 2, "Song B");
  score("ben", 1400, 9, "Song C");
  ana.emit("roundEnded", { roomCode: ROOM, missedUserIds: ["ana"] });
  ana.emit("gameOver", { roomCode: ROOM });
  await once(ana, "gameOver");

  const saved = db.docs.get(`gamesMulti/${ROOM}`);
  assert.deepEqual(
    saved.players.map((p) => [p.userId, p.score, p.missedCount, p.fastestGuess]),
    [
      ["ana", 800, 1, 5],
      ["ben", 1400, 0, 2],
    ]
  );
  assert.equal(saved.quickestGuesser, "Ben");
  assert.equal(saved.fastestGuessedSong, "Song B");
});

test("players still see the game end when saving fails", async () => {
  const ana = await connect();
  await join(ana, "ana");
  const originalError = console.error;
  console.error = () => {};
  db.collection = () => {
    throw new Error("Firestore is down");
  };
  ana.emit("gameOver", { roomCode: ROOM });
  await once(ana, "gameOver");
  console.error = originalError;
});

test("malformed messages do not stop the server", async () => {
  const ana = await connect();
  ana.emit("joinRoom");
  ana.emit("joinRoom", { roomCode: ROOM, userId: null });
  ana.emit("startGame", null);
  ana.emit("roundEnded", { roomCode: ROOM, missedUserIds: 5 });
  ana.emit("gameOver", { roomCode: "__proto__" });
  assert.equal((await join(ana, "ana")).hostId, "ana");
});

test("someone outside a room cannot control it", async () => {
  const [ana, outsider] = [await connect(), await connect()];
  await join(ana, "ana");
  outsider.emit("updateGenre", { roomCode: ROOM, genre: "JAZZ" });
  await wait(50);
  assert.equal((await join(outsider, "ben")).genre, "");
});
