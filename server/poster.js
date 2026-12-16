const { OpenAI } = require("openai");

const MAX_SONG_LENGTH = 200;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_POSTERS_PER_WINDOW = 5;

// The client only chooses the song, so the endpoint cannot be used to generate
// arbitrary images on our OpenAI account.
const buildPrompt = (song) =>
  `Create a minimalist concert poster with simple colors and images that alludes to the songs: ${song}. do NOT add any text. please make sure it fills the whole canvas.`;

// Simple in-memory limit per IP address, enough for a single server
const createRateLimiter = (limit, windowMs) => {
  const requests = new Map(); // ip -> timestamps
  return (ip, now = Date.now()) => {
    const recent = (requests.get(ip) || []).filter((t) => now - t < windowMs);
    const allowed = recent.length < limit;
    if (allowed) recent.push(now);
    requests.set(ip, recent);
    return allowed;
  };
};

// Express handler: { song } in, { imageUrl } (a data URL) or { error } out.
// `openai` can be replaced in tests.
const createPosterHandler = ({
  apiKey,
  model,
  openai = apiKey ? new OpenAI({ apiKey }) : null,
}) => {
  const isAllowed = createRateLimiter(MAX_POSTERS_PER_WINDOW, WINDOW_MS);

  return async (req, res) => {
    const song = req.body?.song;
    if (typeof song !== "string" || !song.trim() || song.length > MAX_SONG_LENGTH) {
      return res.status(400).json({ error: "A song title is required." });
    }
    if (!openai) {
      return res.status(503).json({ error: "Poster generation is not set up." });
    }
    if (!isAllowed(req.ip)) {
      return res
        .status(429)
        .json({ error: "Poster limit reached. Please try again later." });
    }

    try {
      const result = await openai.images.generate({
        model,
        prompt: buildPrompt(song.trim()),
        size: "1024x1536",
        quality: "medium",
      });
      const image = result.data?.[0]?.b64_json;
      if (!image) throw new Error("OpenAI returned no image");
      return res.json({ imageUrl: `data:image/png;base64,${image}` });
    } catch (err) {
      console.error("OpenAI image generation error:", err.message);
      return res.status(502).json({ error: "Failed to generate poster." });
    }
  };
};

module.exports = { createPosterHandler, createRateLimiter };
