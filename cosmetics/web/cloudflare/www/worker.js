// www.bangkokfillers.com -> apex. Separate Worker so asset requests on the apex
// never have to run a script just to check the host.
export default {
  fetch(req) {
    const url = new URL(req.url);
    url.hostname = "bangkokfillers.com";
    return Response.redirect(url.toString(), 308);
  },
};
