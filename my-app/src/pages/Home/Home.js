import React from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import PixelButton from "../../components/PixelButton/PixelButton";
import authenticate from "../../components/Login";
import { useUser } from "../../components/userContext";
import "./Home.css";

const Home = () => {
  const navigate = useNavigate();
  const { userId } = useUser();

  const handlePlay = () => {
    if (userId) {
      navigate("/game");
    } else {
      authenticate("game");
    }
  };

  return (
    <div className="home-container">
      <Navbar />
      <div className="content">
        <img src="/logo.png" alt="Guessify Logo" className="big-logo" />
        <h2 className="subtitle">A Song Recognition Game!</h2>
        <div className="play-button-container">
          <PixelButton
            className="play-button"
            label="PLAY"
            onClick={handlePlay}
          />
        </div>
      </div>
    </div>
  );
};

export default Home;
