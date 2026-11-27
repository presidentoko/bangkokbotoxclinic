// bangkoktopclinic.com (apex) → www.bangkoktopclinic.com, 308, path and query
// kept. Vercel's domain settings did this until 2026-11. A separate Worker
// because the main one serves pages as static assets before any script runs.
export default {
  fetch(req) {
    const url = new URL(req.url);
    url.hostname = "www.bangkoktopclinic.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 308);
  },
};
