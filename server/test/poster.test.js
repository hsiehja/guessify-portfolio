const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createPosterHandler, createRateLimiter } = require("../poster");

const call = async (handler, body) => {
  const result = { status: 200 };
  const res = {
    status: (code) => {
      result.status = code;
      return res;
    },
    json: (data) => {
      result.body = data;
    },
  };
  await handler({ body, ip: "1.2.3.4" }, res);
  return result;
};

const fakeOpenAI = (prompts = []) => ({
  images: {
    generate: async ({ prompt }) => {
      prompts.push(prompt);
      return { data: [{ b64_json: "abc" }] };
    },
  },
});

test("returns the image and ignores any prompt sent by the client", async () => {
  const prompts = [];
  const handler = createPosterHandler({ openai: fakeOpenAI(prompts) });
  const { body } = await call(handler, { song: "Halo", prompt: "a castle" });
  assert.equal(body.imageUrl, "data:image/png;base64,abc");
  assert.match(prompts[0], /Halo/);
  assert.doesNotMatch(prompts[0], /castle/);
});

test("rejects a missing or overlong song", async () => {
  const handler = createPosterHandler({ openai: fakeOpenAI() });
  assert.equal((await call(handler, {})).status, 400);
  assert.equal((await call(handler, { song: "x".repeat(201) })).status, 400);
});

test("explains when no OpenAI key is configured", async () => {
  const handler = createPosterHandler({ apiKey: "" });
  assert.equal((await call(handler, { song: "Halo" })).status, 503);
});

test("limits how many posters one address can request", async () => {
  const handler = createPosterHandler({ openai: fakeOpenAI() });
  for (let i = 0; i < 5; i++) {
    assert.equal((await call(handler, { song: "Halo" })).status, 200);
  }
  assert.equal((await call(handler, { song: "Halo" })).status, 429);
});

test("the limit resets after the time window", () => {
  const isAllowed = createRateLimiter(1, 1000);
  assert.equal(isAllowed("a", 0), true);
  assert.equal(isAllowed("a", 500), false);
  assert.equal(isAllowed("b", 500), true);
  assert.equal(isAllowed("a", 1001), true);
});
