// chillanel.com (apex) → https://www.chillanel.com 308, path + query kept (2026-11-27).
//
// The main Worker used to answer both hosts, so chillanel.com/en served 200 as a
// duplicate of www (canonical is www). The redirect in next.config.ts was never
// deployed; a separate Worker fixes it without a rebuild and costs the main app
// no CPU against the Workers Free 10ms limit (same pattern as web/apex-redirect).
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = "www.chillanel.com";
    url.protocol = "https:";
    url.port = "";
    return Response.redirect(url.toString(), 308);
  },
};
