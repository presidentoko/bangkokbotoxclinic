// thaigle.com (apex) → www.thaigle.com, 308, path and query kept.
// Vercel's domain settings did this until 2026-11-08. It is a separate Worker
// because the main one serves pages as static assets, which Cloudflare
// answers before any script runs — so the main Worker never sees an apex
// request for an existing page and could not redirect it.
export default {
  fetch(req) {
    const url = new URL(req.url);
    url.hostname = "www.thaigle.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 308);
  },
};
