const SDK_URL = "https://sdk.scdn.co/spotify-player.js";

let sdkPromise = null;

// Loads the Web Playback SDK once. The SDK only announces itself the first time
// it loads, so later games have to reuse the same promise.
export const loadSpotifySdk = () => {
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => resolve(window.Spotify);

      const script = document.createElement("script");
      script.src = SDK_URL;
      script.async = true;
      script.onerror = () => {
        sdkPromise = null; // allow another attempt
        script.remove();
        reject(new Error("Could not load the Spotify player."));
      };
      document.body.appendChild(script);
    });
  }
  return sdkPromise;
};
