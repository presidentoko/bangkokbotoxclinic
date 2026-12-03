import Script from "next/script";
import { ADS_ENABLED, ADSENSE_CLIENT } from "@/lib/adsense";

/**
 * The AdSense loader.
 *
 * `lazyOnload`: the ad script is third-party. Lighthouse (2026-12-04, mobile)
 * put adsbygoogle.js + show_ads_impl at ~470ms of main-thread work inside the
 * load window on /th and the product page (TBT 1.45s / 0.76s). Loading it
 * after the page's load event keeps Auto ads but takes it out of TBT.
 * This site's entire plan depends on the pages ranking, so the ad script
 * never gets to sit in front of the content.
 *
 * With only this loader present, Auto ads (enabled per-site in the AdSense
 * dashboard) place the units. Manual <ins class="adsbygoogle"> placements can
 * be added later without touching this component.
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
