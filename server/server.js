const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
require("dotenv").config();
const { db } = require("./admin");
const { createPosterHandler } = require("./poster");
const { registerRoomHandlers } = require("./rooms");

const PORT = process.env.PORT || 5001;
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGINS || "http://127.0.0.1:3000,http://localhost:3000"
).split(",");

const app = express();
app.use(cors({ origin: CLIENT_ORIGINS }));
app.use(express.json());

app.post(
  "/api/generate-poster",
  createPosterHandler({
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare",
  })
);

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: CLIENT_ORIGINS } });
registerRoomHandlers(io, db);

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
