import React, { createContext, useContext, useState } from "react";

const GameContext = createContext();

// Holds the chosen genre while moving from the genre page or lobby to the game
export const GameProvider = ({ children }) => {
  const [gameGenre, setGameGenre] = useState("");

  return (
    <GameContext.Provider value={{ gameGenre, setGameGenre }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGameContext = () => useContext(GameContext);
