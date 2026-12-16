import { SERVER_URL } from "../../config/server";

// Returns the poster as a data URL, or throws an Error that can be shown to the
// player. The server builds the prompt and holds the OpenAI key.
export async function generateConcertPoster(song) {
  const response = await fetch(`${SERVER_URL}/api/generate-poster`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ song }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.imageUrl) {
    throw new Error(data.error || "Failed to generate poster.");
  }
  return data.imageUrl;
}
