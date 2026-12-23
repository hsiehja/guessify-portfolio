# Guessify

Guessify is a multiplayer music guessing game: hear a Spotify track, name it before your friends do, and score more for speed.

**My role:** I was the main web developer on a team of four, and built the React frontend, Spotify integration, and real-time game server. Haley Park did graphic design, Winnie Teng did UI/UX design, and Jocelyn Ni managed the project.

**About this repo:** This is my portfolio version of our Spring 2025 group project. Since then, I've switched Spotify login to PKCE so the app no longer needs a client secret, rebuilt single-player rounds as a state machine, moved the multiplayer room logic into its own server module, and added automated tests, CI, draft Firestore security rules and this documentation.

![Guessify home page](docs/screenshots/home.png)

## Overview

1. Log in with Spotify and choose one of 12 genres.
2. A random song from that genre's playlist plays while its cover stays blurred.
3. Type the title. A correct answer earns 1,000 points in the first seconds, falling to 400 near the end.
4. A single-player game ends after three missed or skipped songs. A multiplayer game lasts five songs.

Some of the more interesting engineering problems:

- **Login without a client secret.** The app uses Authorization Code with PKCE directly from the browser. Simultaneous requests share one token refresh, because Spotify refresh tokens can be single use.
- **Asynchronous playback.** The Spotify player reports changes late and out of order. Single-player rounds are modelled as a [state machine](my-app/src/components/PlayGame/gameReducer.js), so a late guess or timer tick cannot score twice.
- **Real-time rooms.** Players can drop out, reconnect or leave as the host. The [room server](server/rooms.js) restores their score and picks a new host when needed.
- **Fair answer matching.** Guesses ignore case, punctuation, accents and additions such as "(feat. ...)" or "- Remastered 2011", and titles in non-Latin scripts work too.

## Features

| Feature | Status |
| --- | --- |
| Single-player and multiplayer games | Implemented. Tested with a simulated Spotify player |
| Answer matching, scoring and speed bonus | Implemented and tested |
| Spotify login and token refresh | Implemented. Tested with simulated Spotify responses |
| Best score for each genre, and a top-five leaderboard for Today's Top Hits | Implemented. Tested with simulated data |
| Profile page with Spotify listening stats | Implemented. The obscurity rating needs data that Spotify no longer gives every app |
| AI-generated concert poster | Implemented. Needs an OpenAI API key, and has only been tested with a simulated response |
| Firestore security rules | Draft. Not deployed or tested |

Automated tests do not contact Spotify, Firestore or OpenAI, so check those connections with your own accounts after setup.

## Screenshots

The in-game and leaderboard screenshots show the app running with sample players, songs and scores.

**Choosing a genre**

![Genre selection](docs/screenshots/genres.png)

**Single-player round**

![A single-player round with a blurred album cover, a countdown and the score](docs/screenshots/game.png)

**Multiplayer round, as seen by the host**

![A multiplayer round showing the other players' guesses](docs/screenshots/multiplayer.png)

**Leaderboard**

![The top five players and the logged-in player's distance from the next rank](docs/screenshots/leaderboard.png)

## Technology stack

| Technology | Role |
| --- | --- |
| JavaScript | Used for both the frontend and the server |
| React 19, Create React App | User interface and frontend build |
| React Router | Page navigation |
| Spotify Web API | Login, playlists, starting songs and listening stats |
| Spotify Web Playback SDK | Plays songs in the browser |
| Node.js, Express | Server, including the poster endpoint |
| Socket.IO | Real-time messages between players in a room |
| Firebase (Cloud Firestore) | Profiles, scores, rooms and multiplayer results |
| OpenAI Images API | Generates posters |
| Jest, React Testing Library, Node test runner | Frontend and server tests |

## Architecture

```mermaid
flowchart LR
    Browser["React app"]
    Server["Express + Socket.IO server"]
    Spotify["Spotify API + playback SDK"]
    Firestore[("Cloud Firestore")]
    OpenAI["OpenAI Images API"]

    Browser -->|login, songs, playback| Spotify
    Browser -->|profiles, scores, rooms| Firestore
    Browser <-->|multiplayer events| Server
    Browser -->|poster request| Server
    Server -->|multiplayer results| Firestore
    Server --> OpenAI
```

- **The browser talks to Spotify directly.** Tokens stay in the player's browser and are never sent to the server or Firestore.
- **Single-player games need no server.** The browser runs the game and saves the score to Firestore.
- **In multiplayer, the host's browser picks each song** and the server sends it to the room. Each player's browser plays the song and scores their own guesses.
- **Rooms live in the server's memory** while a game is running. The server saves the results when the game ends.

Firestore has four collections:

| Collection | Contents | Written by |
| --- | --- | --- |
| `users` | Public profile and listening stats | Browser, at login |
| `games` | Finished single-player games | Browser |
| `rooms` | Room codes, and whether the game has started | Browser and server |
| `gamesMulti` | Players, genre and results of multiplayer games | Browser (setup) and server (results) |

## Project structure

```text
my-app/                React frontend
  src/
    pages/             Home, profile, leaderboard, results and other pages
    components/        Game screens and shared interface parts
      PlayGame/        Single-player and multiplayer games, game rules
      Multiplayer/     Creating, joining and waiting in rooms
      WebPlayback/     Spotify player
    utils/             Spotify login and API calls, scoring, leaderboard
    config/            Genres, Spotify and server settings
server/
  server.js            Starts Express and Socket.IO
  rooms.js             Multiplayer rooms and their events
  poster.js            Poster endpoint
  admin.js             Firebase Admin connection
  scripts/             One-off maintenance scripts
  test/                Server tests
firestore.rules        Draft Firestore security rules
```

## Setup

### Prerequisites

- **Node.js 20 to 24.** The server does not start on Node 25 or later, because of a Firebase dependency. With nvm, run `nvm use` in the project root.
- A **Spotify Premium** account, which in-browser playback requires
- A **Firebase** project
- Optional: an **OpenAI API key**, for posters

### 1. Install dependencies

```bash
(cd my-app && npm install)
(cd server && npm install)
```

### 2. Create a Spotify app

1. In the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), create an app with the **Web API** and **Web Playback SDK** enabled.
2. Add this exact redirect URI: `http://127.0.0.1:3000/callback`. Spotify does not accept `localhost`.
3. New apps only accept the owner and up to five other accounts. Add anyone else who will play under **User Management**.

You only need the Client ID, not the client secret.

### 3. Create a Firebase project

1. Create a project and add a **Cloud Firestore** database.
2. Register a web app, and replace the configuration in [`my-app/src/firebase.js`](my-app/src/firebase.js) with yours. Include Google Analytics, which the app starts on load. These values are public identifiers, not secrets.
3. Set the Firestore security rules. [`firestore.rules`](firestore.rules) is an untested starting point, so review it first.
4. In **Project settings > Service accounts**, generate a private key and save it as `server/serviceAccountKey.json`. This file is a secret and is ignored by Git.

### 4. Set environment variables

```bash
cp my-app/.env.example my-app/.env.local
cp server/.env.example server/.env
```

Fill in both copies as described under [Environment variables](#environment-variables).

### 5. Start the app

Run each in its own terminal:

```bash
cd server && npm start
```

```bash
cd my-app && npm start
```

Open **http://127.0.0.1:3000**. Restart the frontend after changing `.env.local`.

## Environment variables

**Frontend (`my-app/.env.local`).** These values become part of the public site, so never put a secret here.

| Variable | Required | Purpose |
| --- | --- | --- |
| `REACT_APP_SPOTIFY_CLIENT_ID` | Yes | Client ID of your Spotify app |
| `REACT_APP_SPOTIFY_REDIRECT_URI` | Yes | Must match the URI in the Spotify dashboard exactly |
| `REACT_APP_SERVER_URL` | No | Address of the server. Default: `http://localhost:5001` |

**Server (`server/.env`)**

| Variable | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | For posters only | Without it, the poster endpoint returns an error and everything else works |
| `OPENAI_IMAGE_MODEL` | No | Default: `gpt-image-2.6-flare` |
| `CLIENT_ORIGINS` | No | Comma-separated sites allowed to call the server. Default: `http://127.0.0.1:3000,http://localhost:3000` |
| `PORT` | No | Default: `5001` |

## Testing

```bash
cd my-app
npm test -- --watchAll=false   # frontend tests
npm run build                  # production build, written to my-app/build
```

```bash
cd server
npm test                       # server tests
```

The tests need no accounts or credentials. [`ci.yml`](.github/workflows/ci.yml) is set up to run the tests and the build on GitHub for pull requests and pushes to `main`.

## Known limitations

- **Scores can be forged.** They are calculated in the browser, and players sign in with Spotify rather than Firebase Auth, so Firestore cannot check who is writing.
- **Tokens are kept in `localStorage`.** This keeps players logged in without a backend session, but a malicious script on the page could read them.
- **Restarting the server ends all multiplayer games**, and it cannot run as several instances. Lobbies show six places but do not enforce a limit.
- **Only approved Spotify accounts can play**, unless Spotify grants the app wider access.
- **The layout is designed for desktop screens.**

## Future improvements

None of these are implemented yet:

- Verify players with Firebase Auth, and calculate scores on the server
- Enforce host permissions and the six-player limit on the server
- Add leaderboards for the other genres
- Support phones and small screens
- Replace Create React App, which is no longer maintained, with Vite

## Team

Haley Park (graphic design), Joanna Hsieh (web development), Jocelyn Ni (project management) and Winnie Teng (UI/UX design).
