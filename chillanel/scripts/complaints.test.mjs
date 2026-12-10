// lib/complaints.ts + lib/verdict.ts watchlist (2026-11-17 owner review).
// Every case below is a real false positive / false negative from the live data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewComplains, countComplaints, isFlagged } from "../lib/complaints.ts";
import { buildWatchlist, complaintFlags } from "../lib/verdict.ts";

const r = (text, rating = 1) => ({ text, rating });

test("generic statement is not a complaint (Wanta Massage)", () => {
  const text = "In Thai culture these days, it's understood that it's considered rude to talk constantly during a massage. People want to relax.";
  assert.equal(reviewComplains(r(text), "rude"), false);
});

test("'rude to <verb>' is generic, 'rude to us' is a complaint", () => {
  assert.equal(reviewComplains(r("I think it is rude to ask for a tip before the massage."), "rude"), false);
  assert.equal(reviewComplains(r("The massage lady was rude to us the whole time."), "rude"), true);
});

test("restaurant complaint at a resort is not a spa complaint (Coral Cove)", () => {
  const text = "This restaurant has the worst people working there, very unfriendly and unprofessional.";
  assert.equal(reviewComplains(r(text), "rude"), false);
  assert.equal(reviewComplains(r(text), "rude", { lodging: true }), false);
});

test("hair-wash complaint is not a massage complaint (Aurora Massage)", () => {
  const text = "When I asked if my husband could pay after you start my hair wash, she rudely said no.";
  assert.equal(reviewComplains(r(text), "rude"), false);
});

test("whole review about a manicure doesn't count even if the rude sentence is bare", () => {
  const text = "The staff was very unfriendly; we didn't feel welcome. Our nails weren't cut neatly during our manicure.";
  assert.equal(reviewComplains(r(text), "rude"), false);
});

test("a plain rude-staff review at a massage shop still counts", () => {
  assert.equal(reviewComplains(r("The massage service was poor and the staff were extremely rude."), "rude"), true);
  assert.equal(reviewComplains(r("Staff were rude."), "rude"), true);
  assert.equal(reviewComplains(r("It's really dirty, the sheets were stained."), "hygiene"), true);
});

test("hotels: only complaints about the spa/massage itself count", () => {
  assert.equal(reviewComplains(r("The room was dirty and the front desk was rude."), "hygiene", { lodging: true }), false);
  assert.equal(reviewComplains(r("Our room was dirty."), "hygiene", { lodging: true }), false);
  assert.equal(reviewComplains(r("The massage therapist was rude and on her phone."), "rude", { lodging: true }), true);
});

test("negation and 5-star contrast are still ignored", () => {
  assert.equal(reviewComplains(r("No scam here, fair prices."), "overcharge"), false);
  assert.equal(reviewComplains(r("Other places are a rip-off but this massage was great.", 5), "overcharge"), false);
});

test("countComplaints returns analysed denominator and per-key counts", () => {
  const c = countComplaints([r("Staff were rude."), r("Lovely massage", 5), { text: "", rating: 1 }]);
  assert.equal(c.analysed, 2);
  assert.deepEqual(c.counts, { rude: 1 });
});

test("rate, not count: a big place with 3 mentions in 100 reviews is not flagged (Napa Massage)", () => {
  assert.equal(isFlagged(3, 100), false);
  assert.equal(isFlagged(5, 60), true);
  assert.equal(isFlagged(2, 20), false, "minimum count still applies");
  assert.equal(isFlagged(3, 10), false, "too few reviews read to trust a rate");
});

function place(over = {}) {
  return {
    id: "p", name: "Test Massage", primaryType: "Massage spa", rating: 4.5, reviewCount: 200,
    reviews: [], ...over,
  };
}

test("watchlist: hotels and resorts are excluded from both lists", () => {
  const hotel = place({ name: "Days Inn by Wyndham Aonang Krabi", primaryType: "", complaints: { analysed: 40, counts: { rude: 10 } } });
  const luxe = place({ name: "Mandarin Oriental, Bangkok", primaryType: "", rating: 4.8, reviewCount: 5000, complaints: { analysed: 50, counts: {} } });
  const wl = buildWatchlist([hotel, luxe]);
  assert.equal(wl.flagged.length, 0);
  assert.equal(wl.clean.length, 0);
});

test("watchlist: non-spa categories (skin clinic) are excluded", () => {
  const clinic = place({ name: "GRANEDA CLINIC", primaryType: "Skin care clinic", complaints: { analysed: 40, counts: { upsell: 10 } } });
  assert.equal(buildWatchlist([clinic]).flagged.length, 0);
});

test("watchlist: spa flagged by rate; entries carry counts only, no quote text", () => {
  const spa = place({ complaints: { analysed: 60, counts: { rude: 5, hygiene: 1 } } });
  const big = place({ id: "big", name: "Napa Massage Patong Beach", complaints: { analysed: 100, counts: { rude: 3 } } });
  const wl = buildWatchlist([spa, big]);
  assert.equal(wl.flagged.length, 1);
  assert.equal(wl.flagged[0].place.id, "p");
  assert.deepEqual(wl.flagged[0].flags.map((f) => [f.key, f.count, f.analysed]), [["rude", 5, 60]]);
  for (const f of complaintFlags(spa)) assert.equal("quote" in f, false);
});

test("complaintFlags falls back to visible reviews when complaints is missing (old JSON)", () => {
  const p = place({ reviews: [{ id: "1", text: "Staff were rude.", rating: 1, authorName: "", relativeDate: "" }] });
  assert.deepEqual(complaintFlags(p).map((f) => [f.key, f.count, f.analysed]), [["rude", 1, 1]]);
});
