// thailandgolfguide.com (apex) → www, 308, path and query kept. Vercel's domain
// settings did this until the site moved to Workers (2026-12-01). Separate
// Worker because the main one serves pages as static assets, answered before
// any script runs — it would never see an apex request for an existing page.
export default {
  fetch(req) {
    const url = new URL(req.url);
    url.hostname = "www.thailandgolfguide.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 308);
  },
};
