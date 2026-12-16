import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

// Reads the public profile of every player in `players` ({ userId }) from
// Firestore. Returns { [userId]: { firstName, profileImage } }.
export const fetchPlayerProfiles = async (players) => {
  const entries = await Promise.all(
    players.map(async ({ userId }) => {
      const profile = (await getDoc(doc(db, "users", userId))).data();
      return [
        userId,
        {
          firstName: (profile?.displayName || "Anon").split(" ")[0],
          profileImage: profile?.profileImage || null,
        },
      ];
    })
  );
  return Object.fromEntries(entries);
};
