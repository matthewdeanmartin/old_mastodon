// A retired version's address forwards to the version that replaced it, in the
// same release family, keeping ?layout= and the #/ route. The target is the
// page's own canonical link, so this script is the same for every retired path.
const target = document.querySelector('link[rel="canonical"]').href;
location.replace(target + location.search + location.hash);
