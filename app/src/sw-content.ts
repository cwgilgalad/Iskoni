// What the service worker answers for one of our content files it didn't keep. Every content file is kept when the
// service worker installs, so a file it lacks doesn't exist: a chapter not yet written. When the network can't fetch
// it either, the answer is a 404, which the app reads as "being written" and not as "isn't saved on this device".

/** The network's answer for a content file, or a 404 when the network can't be reached. */
export async function offlineContent(request: Request, fetcher: typeof fetch): Promise<Response> {
  try {
    return await fetcher(request);
  } catch {
    return new Response(null, { status: 404, statusText: "Not Found" });
  }
}
