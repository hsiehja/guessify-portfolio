const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const KEY_PATH = path.join(__dirname, "serviceAccountKey.json");

if (!fs.existsSync(KEY_PATH)) {
  console.error(
    "Missing server/serviceAccountKey.json. See the Firebase setup section of the README."
  );
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(require(KEY_PATH)),
});

module.exports = { admin, db: admin.firestore() };
