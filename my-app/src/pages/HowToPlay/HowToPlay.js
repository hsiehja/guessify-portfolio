import React from "react";
import Navbar from "../../components/Navbar/Navbar";
import HowToPlaySteps from "../../components/HowToPlaySteps";
import "./HowToPlay.css";

const HowToPlay = () => (
  <div className="how-to-play-container">
    <Navbar />
    <div className="how-to-overlay">
      <HowToPlaySteps />
    </div>
  </div>
);

export default HowToPlay;
