import React, { useState } from "react";
import PixelButton from "../../components/PixelButton/PixelButton";
import { generateConcertPoster } from "./generatePoster";

// Generates a concert poster from the player's top song. Posters are not saved,
// so they are gone after leaving the page. `profile` is null until it loads.
const PosterGenerator = ({ profile }) => {
  const [posterUrl, setPosterUrl] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  const handleGenerate = async () => {
    if (!profile?.topArtist || !profile.topSongs?.length) {
      setError("Missing artist or song data.");
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      setPosterUrl(await generateConcertPoster(profile.topSongs[0]));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = posterUrl;
    link.download = "concert-poster.png";
    link.click();
  };

  return (
    <div className="profile-panel">
      <div className="profile-overlay-panel">
        <h2 className="profile-generate-poster">GENERATE POSTER</h2>
        {isGenerating && <p>Generating poster...</p>}
        {error && <p style={{ color: "red" }}>{error}</p>}
        {posterUrl && (
          <div className="poster-container">
            <img
              src={posterUrl}
              alt="Generated Concert Poster"
              style={{ marginTop: "20px", width: "300px", borderRadius: "12px" }}
            />
            <div className="poster-text-overlay">
              <div className="poster-artist">{profile.topArtist}</div>
              <div className="poster-song">{profile.topSongs[0]}</div>
            </div>
          </div>
        )}
      </div>

      <div className="profile-button-wrapper">
        <div className="profile-button-container">
          <PixelButton
            className="profile-button"
            label="GENERATE"
            onClick={handleGenerate}
            busy={isGenerating}
          />
        </div>
        <div className="profile-button-container">
          <PixelButton
            className="profile-button"
            label="DOWNLOAD"
            onClick={handleDownload}
            disabled={!posterUrl}
          />
        </div>
      </div>
    </div>
  );
};

export default PosterGenerator;
