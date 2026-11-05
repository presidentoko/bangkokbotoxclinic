// Cloudflare entry: send the apex host to www (308) for EVERY path, then hand off to OpenNext.
import worker from "./.open-next/worker.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "snsstopper.com") {
      url.hostname = "www.snsstopper.com";
      return Response.redirect(url.toString(), 308);
    }
    return worker.fetch(request, env, ctx);
  },
};
