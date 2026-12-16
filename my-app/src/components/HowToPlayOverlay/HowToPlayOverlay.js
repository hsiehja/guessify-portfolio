import React from "react";
import HowToPlaySteps from "../HowToPlaySteps";
import "./HowToPlayOverlay.css";

const HowToPlayOverlay = ({ isOpen }) => {
  if (!isOpen) return null;

  return (
    <div className="overlay-how-to-play-overlay-container">
      <div className="overlay-how-to-play-overlay">
        <HowToPlaySteps classPrefix="overlay-" />
      </div>
    </div>
  );
};

export default HowToPlayOverlay;
