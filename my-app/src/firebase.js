import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

// These identify the project and are public by design. Access to the data is
// controlled by the Firestore rules, not by hiding them.
const firebaseConfig = {
  apiKey: "AIzaSyDuC32FKc6c2Y0gO9sWzoOBTw606wXChTw",
  authDomain: "guessify-game.firebaseapp.com",
  projectId: "guessify-game",
  storageBucket: "guessify-game.firebasestorage.app",
  messagingSenderId: "41951381176",
  appId: "1:41951381176:web:b5b4f000f4060ccc51d64d",
  measurementId: "G-SN5CWHJ5L5",
};

const app = initializeApp(firebaseConfig);
getAnalytics(app);

export const db = getFirestore(app);
