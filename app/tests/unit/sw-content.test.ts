// What the service worker answers for one of our content files it didn't keep, when the network can't fetch it either.
import { expect, test } from "vitest";
import { offlineContent } from "../../src/sw-content";

const request = new Request("https://example.org/content/course/03.json");

test("a content file the network can't fetch is reported missing", async () => {
  const lost = await offlineContent(request, () => Promise.reject(new TypeError("Failed to fetch")));
  expect(lost.status).toBe(404);
  const there = new Response('{"n":3}', { status: 200 });
  const found = await offlineContent(request, async () => there);
  expect(found).toBe(there);
  expect(found.status).toBe(200);
  // an answer from the network, even a 404, is passed through as it is
  expect((await offlineContent(request, async () => new Response("", { status: 404 }))).status).toBe(404);
  expect((await offlineContent(request, async () => new Response("", { status: 500 }))).status).toBe(500);
});
