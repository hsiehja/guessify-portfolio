import { createHash, webcrypto } from "crypto";

const REDIRECT_URI = "http://127.0.0.1:3000/callback";
const HOUR = 3600;

let auth;
let assign;

const setLocation = (url) => {
  const { origin, pathname } = new URL(url);
  assign = jest.fn();
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { origin, pathname, assign },
  });
};

const mockTokenResponse = (body, ok = true) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 400,
    json: async () => body,
  });
};

const sentBody = () => Object.fromEntries(global.fetch.mock.calls[0][1].body);
const storedTokens = () => JSON.parse(localStorage.getItem("spotifyTokens"));

beforeEach(() => {
  process.env.REACT_APP_SPOTIFY_CLIENT_ID = "test-client-id";
  process.env.REACT_APP_SPOTIFY_REDIRECT_URI = REDIRECT_URI;
  Object.defineProperty(window, "crypto", {
    configurable: true,
    value: {
      // Copy between realms: Node's crypto rejects jsdom typed arrays
      getRandomValues: (array) => {
        array.set(webcrypto.getRandomValues(Buffer.alloc(array.length)));
        return array;
      },
      subtle: {
        digest: (algorithm, data) =>
          webcrypto.subtle.digest(algorithm, Buffer.from(data)),
      },
    },
  });
  localStorage.clear();
  sessionStorage.clear();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.resetModules();
  auth = require("./spotifyAuth");
  setLocation("http://127.0.0.1:3000/");
});

afterEach(() => jest.restoreAllMocks());

const beginLogin = async (nextPage = "game") => {
  await auth.startLogin(nextPage);
  return {
    params: new URL(assign.mock.calls[0][0]).searchParams,
    pending: JSON.parse(sessionStorage.getItem("spotifyPendingLogin")),
  };
};

test("login sends the challenge for the stored verifier", async () => {
  const { params, pending } = await beginLogin("profile");

  expect(pending.verifier).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
  expect(params.get("code_challenge")).toBe(
    createHash("sha256").update(pending.verifier).digest("base64url")
  );
  expect(params.get("code_challenge_method")).toBe("S256");
  expect(params.get("client_id")).toBe("test-client-id");
  expect(params.get("redirect_uri")).toBe(REDIRECT_URI);
  expect(params.get("state")).toBe(pending.state);
  expect(params.toString()).not.toContain(pending.verifier);
});

test("login from localhost moves to the redirect origin first", async () => {
  setLocation("http://localhost:3000/about");
  await auth.startLogin("game");
  expect(assign).toHaveBeenCalledWith("http://127.0.0.1:3000/about");
  expect(sessionStorage.getItem("spotifyPendingLogin")).toBeNull();
});

test("callback exchanges the code with the verifier and no secret", async () => {
  const { pending } = await beginLogin("profile");
  mockTokenResponse({
    access_token: "access",
    refresh_token: "refresh",
    expires_in: HOUR,
  });

  const result = await auth.completeLogin(`?code=abc&state=${pending.state}`);

  expect(sentBody()).toEqual({
    client_id: "test-client-id",
    grant_type: "authorization_code",
    code: "abc",
    redirect_uri: REDIRECT_URI,
    code_verifier: pending.verifier,
  });
  expect(global.fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
  expect(result.nextPage).toBe("profile");
  expect(result.tokens.refreshToken).toBe("refresh");
  expect(sessionStorage.getItem("spotifyPendingLogin")).toBeNull();
});

test("callback rejects a mismatched state without calling Spotify", async () => {
  await beginLogin();
  mockTokenResponse({});
  await expect(auth.completeLogin("?code=abc&state=wrong")).rejects.toThrow(
    /log in again/
  );
  expect(global.fetch).not.toHaveBeenCalled();
});

test("callback reports a denied authorization", async () => {
  const { pending } = await beginLogin();
  await expect(
    auth.completeLogin(`?error=access_denied&state=${pending.state}`)
  ).rejects.toThrow("access_denied");
});

test("a valid token is reused", async () => {
  mockTokenResponse({});
  auth.saveTokens({
    accessToken: "a",
    refreshToken: "r",
    expiresAt: Date.now() + HOUR * 1000,
  });
  expect(await auth.getValidAccessToken()).toBe("a");
  expect(global.fetch).not.toHaveBeenCalled();
});

test("simultaneous callers share one refresh and store the new token", async () => {
  auth.saveTokens({ accessToken: "old", refreshToken: "r1", expiresAt: 0 });
  mockTokenResponse({
    access_token: "new",
    refresh_token: "r2",
    expires_in: HOUR,
  });

  const results = await Promise.all([
    auth.getValidAccessToken(),
    auth.getValidAccessToken(),
  ]);

  expect(results).toEqual(["new", "new"]);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(sentBody()).toEqual({
    client_id: "test-client-id",
    grant_type: "refresh_token",
    refresh_token: "r1",
  });
  expect(storedTokens().refreshToken).toBe("r2");
});

test("the old refresh token is kept when Spotify does not return one", async () => {
  auth.saveTokens({ accessToken: "old", refreshToken: "r1", expiresAt: 0 });
  mockTokenResponse({ access_token: "new", expires_in: HOUR });
  await auth.getValidAccessToken();
  expect(storedTokens().refreshToken).toBe("r1");
});

test("only a rejected refresh token ends the session", async () => {
  const expired = { accessToken: "old", refreshToken: "r1", expiresAt: 0 };

  auth.saveTokens(expired);
  mockTokenResponse({ error: "server_error" }, false);
  expect(await auth.getValidAccessToken()).toBeNull();
  expect(auth.hasSpotifySession()).toBe(true);

  mockTokenResponse({ error: "invalid_grant" }, false);
  expect(await auth.getValidAccessToken()).toBeNull();
  expect(auth.hasSpotifySession()).toBe(false);
});
