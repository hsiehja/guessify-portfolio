// Spotify Authorization Code with PKCE. No client secret or backend involved.
import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_REDIRECT_URI,
  SPOTIFY_SCOPES,
} from "../config/spotify";

const AUTHORIZE_URL = "https://accounts.spotify.com/authorize";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const PENDING_LOGIN_KEY = "spotifyPendingLogin"; // sessionStorage, single use
const TOKENS_KEY = "spotifyTokens"; // localStorage
const EXPIRY_MARGIN_MS = 60 * 1000;

const base64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const randomString = (byteLength) =>
  base64Url(window.crypto.getRandomValues(new Uint8Array(byteLength)));

const createCodeChallenge = async (verifier) => {
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  return base64Url(new Uint8Array(digest));
};

const readJson = (storage, key) => {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
};

// Used for both the first exchange and refreshes. Throws with Spotify's error
// code in `error.code`.
const requestTokens = async (params) => {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: SPOTIFY_CLIENT_ID, ...params }),
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.access_token) {
    const error = new Error(
      data.error_description || data.error || `HTTP ${response.status}`
    );
    error.code = data.error;
    throw error;
  }

  return {
    accessToken: data.access_token,
    // Spotify may omit this on refresh, in which case the old one stays valid
    refreshToken: data.refresh_token || params.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
};

// Sends the browser to Spotify's login page. `nextPage` is the path to open after
// returning. The verifier and state have to survive the round trip, so they are
// kept in sessionStorage until completeLogin reads them.
export const startLogin = async (nextPage) => {
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_REDIRECT_URI) {
    throw new Error(
      "Set REACT_APP_SPOTIFY_CLIENT_ID and REACT_APP_SPOTIFY_REDIRECT_URI in my-app/.env.local"
    );
  }

  // Storage is per origin, so login must start on the origin Spotify returns to
  // (for example 127.0.0.1 rather than localhost).
  const { origin } = new URL(SPOTIFY_REDIRECT_URI);
  if (window.location.origin !== origin) {
    window.location.assign(`${origin}${window.location.pathname}`);
    return;
  }

  const verifier = randomString(64);
  const state = randomString(16);
  const challenge = await createCodeChallenge(verifier);

  sessionStorage.setItem(
    PENDING_LOGIN_KEY,
    JSON.stringify({ verifier, state, nextPage })
  );

  const params = new URLSearchParams({
    response_type: "code",
    client_id: SPOTIFY_CLIENT_ID,
    scope: SPOTIFY_SCOPES.join(" "),
    redirect_uri: SPOTIFY_REDIRECT_URI,
    show_dialog: "true",
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
  });
  window.location.assign(`${AUTHORIZE_URL}?${params}`);
};

// Checks the callback URL and exchanges its code. Tokens are returned, not
// saved, so the caller can save them once the whole login has succeeded.
export const completeLogin = async (search) => {
  const query = new URLSearchParams(search);
  const pending = readJson(sessionStorage, PENDING_LOGIN_KEY);
  sessionStorage.removeItem(PENDING_LOGIN_KEY);

  if (!pending?.verifier || query.get("state") !== pending.state) {
    throw new Error("Login expired or did not match. Please log in again.");
  }
  if (query.get("error")) throw new Error(query.get("error"));
  if (!query.get("code")) throw new Error("No authorization code provided");

  const tokens = await requestTokens({
    grant_type: "authorization_code",
    code: query.get("code"),
    redirect_uri: SPOTIFY_REDIRECT_URI,
    code_verifier: pending.verifier,
  });
  return { tokens, nextPage: pending.nextPage };
};

export const saveTokens = (tokens) =>
  localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));

export const clearTokens = () => localStorage.removeItem(TOKENS_KEY);

export const hasSpotifySession = () =>
  Boolean(readJson(localStorage, TOKENS_KEY)?.refreshToken);

const refreshTokens = async (refreshToken) => {
  try {
    const tokens = await requestTokens({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    // Do not restore a session the player logged out of during the request
    if (!hasSpotifySession()) return null;
    saveTokens(tokens);
    return tokens.accessToken;
  } catch (err) {
    console.error("Spotify token refresh failed:", err.message);
    if (err.code !== "invalid_grant") return null;

    // Another tab may have refreshed first, which replaces the refresh token
    const latest = readJson(localStorage, TOKENS_KEY);
    if (latest && latest.refreshToken !== refreshToken) {
      return latest.accessToken;
    }
    clearTokens();
    return null;
  }
};

let refreshInFlight = null;

// Returns a usable access token, or null if the player has to log in again.
export const getValidAccessToken = async () => {
  const tokens = readJson(localStorage, TOKENS_KEY);
  if (!tokens?.refreshToken) return null;
  if (tokens.accessToken && Date.now() < tokens.expiresAt - EXPIRY_MARGIN_MS) {
    return tokens.accessToken;
  }

  // Refresh tokens can be single use, so simultaneous callers share one request
  if (!refreshInFlight) {
    refreshInFlight = refreshTokens(tokens.refreshToken).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
};
