// Earlier versions of Guessify saved Spotify tokens and email addresses in
// Firestore user documents. This removes those fields and nothing else.
//
//   node scripts/removeSensitiveUserFields.js           counts them only
//   node scripts/removeSensitiveUserFields.js --apply   removes them
const { admin, db } = require("../admin");

const FIELDS = ["accessToken", "refreshToken", "expiresAt", "email"];
const apply = process.argv.includes("--apply");

const main = async () => {
  const users = await db.collection("users").select(...FIELDS).get();
  const affected = users.docs.filter((user) =>
    FIELDS.some((field) => user.get(field) !== undefined)
  );
  console.log(`${affected.length} of ${users.size} users have these fields.`);

  if (!apply) {
    console.log("Nothing was changed. Run again with --apply to remove them.");
    return;
  }

  const removal = Object.fromEntries(
    FIELDS.map((field) => [field, admin.firestore.FieldValue.delete()])
  );
  for (const user of affected) await user.ref.update(removal);
  console.log(`Removed the fields from ${affected.length} users.`);
};

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
