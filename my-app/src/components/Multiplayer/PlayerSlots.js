import React from "react";

const SLOT_COUNT = 6;
const DEFAULT_AVATAR = "/logo192.png";

const showDefaultAvatar = (event) => {
  event.target.onerror = null; // stops a loop if the default is missing too
  event.target.src = DEFAULT_AVATAR;
};

// The six places in a lobby. The host's styles use the same class names with a
// "host-" prefix.
const PlayerSlots = ({ players, profiles, classPrefix = "" }) =>
  Array.from({ length: SLOT_COUNT }, (_, index) => {
    const player = players[index];
    const profile = player && profiles[player.userId];
    const name = player ? profile?.firstName || "..." : "???";

    return (
      <div key={index} className={`${classPrefix}player-slot`}>
        <div
          className={`${classPrefix}avatar-square ${player ? "filled" : "empty"}`}
        >
          {player ? (
            <img
              src={profile?.profileImage || DEFAULT_AVATAR}
              alt={name}
              onError={showDefaultAvatar}
            />
          ) : (
            <span className={`${classPrefix}placeholder-text`}>???</span>
          )}
        </div>
        <p className={`${classPrefix}player-label`}>{name}</p>
      </div>
    );
  });

export default PlayerSlots;
