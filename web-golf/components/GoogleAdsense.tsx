import Script from "next/script";
import { ADS_ENABLED, ADSENSE_CLIENT } from "@/lib/ads";

/**
 * The AdSense loader.
 *
 * `lazyOnload`: the loader is fetched only after the page has finished
 * loading and the browser is idle, so it never competes with the page's own
 * JS/images (owner-approved 2026-12-03 for home speed; may cost a little ad
 * revenue on very short visits). The site's plan depends on ranking first.
 *
 * Renders nothing until a publisher ID exists. During the AdSense site review
 * this tag is the one thing that must be present — the reviewer's crawler
 * looks for the loader to confirm the site is actually wired up.
 */
export function GoogleAdsense() {
  if (!ADS_ENABLED) return null;

  return (
    <Script
      id="adsbygoogle-init"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
      strategy="lazyOnload"
      crossOrigin="anonymous"
    />
  );
}
