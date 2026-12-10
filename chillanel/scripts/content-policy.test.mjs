// lib/content-policy.ts + scripts/normalize-address.mjs (2026-11-17 owner review).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isAdultPlace, isExplicitText, isLodgingPlace, isSpaMassagePlace, compareForRanking,
} from "../lib/content-policy.ts";
import { normalizeAddress } from "./normalize-address.mjs";

test("adult places: by category and by name", () => {
  assert.equal(isAdultPlace({ name: "Cupidy Soapy Massage", primaryType: "Soapy massage" }), true);
  assert.equal(isAdultPlace({ name: "Relax Health Massage (Private Sensual Massage Pattaya)", primaryType: "Massage spa" }), true);
  assert.equal(isAdultPlace({ name: "1/0 Sauna BKK", primaryType: "Gay sauna" }), true);
  assert.equal(isAdultPlace({ name: "Qian Qian nuru massage &spa", primaryType: "Massage spa" }), true);
});

test("adult places: ordinary spas and 'adult only' resorts are not adult", () => {
  assert.equal(isAdultPlace({ name: "Napa Massage Patong Beach", primaryType: "Thai massage shop" }), false);
  assert.equal(isAdultPlace({ name: "Art of Nature Resort & Spa - Adult only", primaryType: "" }), false);
  assert.equal(isAdultPlace({ name: "ICE HOUSE Rooftop Baths", primaryType: "Sauna" }), false);
});

test("explicit text is detected (quotes filter), normal massage text is not", () => {
  assert.equal(isExplicitText("floors are filthy and sticky with spit and cum"), true);
  assert.equal(isExplicitText("asked if I wanted a happy ending"), true);
  assert.equal(isExplicitText("Strong pressure, very clean, cocktail of oils"), false);
  assert.equal(isExplicitText("Body scrub and foot massage were great"), false);
});

test("lodging: blank-category hotels/resorts by name; spa categories trusted", () => {
  assert.equal(isLodgingPlace({ name: "OYO 271 The Resort Romklao", primaryType: "" }), true);
  assert.equal(isLodgingPlace({ name: "Railay Bay Resort and Spa", primaryType: "" }), true);
  assert.equal(isLodgingPlace({ name: "Tanawit Hotel & Spa", primaryType: "" }), true);
  assert.equal(isLodgingPlace({ name: "Savanna Massage Therapy ( Plumeria Hotel )", primaryType: "Thai massage therapist" }), false);
});

test("spa/massage places: featured/ranking eligibility", () => {
  assert.equal(isSpaMassagePlace({ name: "APEX Clinic - Market Village Huahin", primaryType: "Skin care clinic" }), false);
  assert.equal(isSpaMassagePlace({ name: "ReHappy Clinic", primaryType: "Physical therapy clinic" }), false);
  assert.equal(isSpaMassagePlace({ name: "Mandarin Oriental, Bangkok", primaryType: "" }), false);
  assert.equal(isSpaMassagePlace({ name: "Royal Pimand", primaryType: "" }), false);
  assert.equal(isSpaMassagePlace({ name: "Napa Massage Patong Beach", primaryType: "Thai massage shop" }), true);
  assert.equal(isSpaMassagePlace({ name: "Eranda Spa", primaryType: "" }), true);
  assert.equal(isSpaMassagePlace({ name: "Cupidy Soapy Massage", primaryType: "Soapy massage" }), false);
});

test("compareForRanking puts spa/massage before a higher-rated clinic", () => {
  const clinic = { name: "APEX Clinic", primaryType: "Skin care clinic", rating: 5, reviewCount: 1839 };
  const spa = { name: "Blessed Hands Thai Massage", primaryType: "Massage spa", rating: 4.9, reviewCount: 100 };
  const spa2 = { name: "Siam Heritage, Massage", primaryType: "Massage spa", rating: 5, reviewCount: 50 };
  assert.deepEqual([clinic, spa, spa2].sort(compareForRanking).map((p) => p.name),
    ["Siam Heritage, Massage", "Blessed Hands Thai Massage", "APEX Clinic"]);
});

test("normalizeAddress strips the Japanese postal mark (Tubkaak)", () => {
  assert.equal(normalizeAddress("〒81180 Krabi, Muang Tambon Nong Thale, Moo 3"), "81180 Krabi, Muang Tambon Nong Thale, Moo 3");
});

test("normalizeAddress strips Chinese postal labels, zero-width spaces, PUA glyphs, full-width slash", () => {
  assert.equal(normalizeAddress("Bangkok, Phahonyothin Rd, 1F邮政编码: 10220"), "Bangkok, Phahonyothin Rd, 1F 10220");
  assert.equal(normalizeAddress("Phaya Thai Rd, 郵區編號: 10400"), "Phaya Thai Rd, 10400");
  assert.equal(normalizeAddress("75​ ​ม.4 Phet Kasem Rd"), "75 ม.4 Phet Kasem Rd");
  assert.equal(normalizeAddress("\u{E0C8}\n392, Siam Square Soi 6"), "392, Siam Square Soi 6");
  assert.equal(normalizeAddress("1／42, 30 Sukhumvit Rd"), "1/42, 30 Sukhumvit Rd");
  assert.equal(normalizeAddress(null), "");
});
