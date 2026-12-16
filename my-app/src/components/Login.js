import { startLogin } from "../utils/spotifyAuth";

const authenticate = async (nextPage = "game") => {
  try {
    await startLogin(nextPage);
  } catch (err) {
    console.error("Could not start Spotify login:", err.message);
  }
};

export default authenticate;
