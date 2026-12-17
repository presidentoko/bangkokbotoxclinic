// 어떤 장소·리뷰 문장을 사이트에 올리는가 (2026-11-17, 사장님 점검 목록 4·6·1번).
//
// 의존성 없는 파일이다 — scripts/build-data.mjs(node 가 .ts 를 직접 import)와
// scripts/*.test.mjs 가 그대로 불러 쓴다. 여기에 "./categories" 같은 확장자 없는
// import 를 넣으면 node 쪽이 깨진다.

type PlaceLike = { name?: string | null; primaryType?: string | null };

// ---------- 성인·성서비스 업소 (4번) ----------
// 2026-11-17 전까지는 categories.ts 가 "있는 그대로 싣는다"고 일부러 남겨 뒀다.
// 사장님 결정으로 뒤집는다: 성서비스 업소는 데이터 단계에서 아예 뺀다(페이지도 안 만든다).
// 판정은 구글 업종 + 업소 이름만 쓴다. 리뷰 문장으로 업소를 빼는 건 하지 않는다 —
// "no happy ending, legit place" 같은 일반 마사지숍 리뷰가 많아 오판 위험이 크다.
export const ADULT_TYPES = new Set([
  "Erotic massage", "Erotic Massage", "Erotic Massage Parlour", "Soapy massage",
  "Gay sauna", "Adult entertainment club", "Adult entertainment store",
  "Strip club", "Go-go bar", "Gay bar", "Gay night club",
]);

// 이름에 성서비스를 내건 곳. "adult" 는 넣지 않는다("Resort & Spa - Adult only" 는
// 성인 전용 리조트일 뿐이다).
const ADULT_NAME =
  /\b(?:soapy|soap\s*land|nuru|erotic|sensual|happy\s*ending|body\s*(?:to|2)\s*body|b2b|tantr(?:a|ic)|prostate|genitals?|a\s*go\s*go|go-?go\s+bar|gentlem[ae]n'?s\s+club|xxx)\b|อาบอบนวด|ไซด์ไลน์|สาวรับงาน|男士专属|男士全套|변마/i;

export function isAdultPlace(p: PlaceLike): boolean {
  return ADULT_TYPES.has(p.primaryType ?? "") || ADULT_NAME.test(p.name ?? "");
}

// 화면에 원문으로 내보내면 안 되는 성적 표현. 부정문("no happy ending")이어도 뺀다 —
// 인용을 고르는 기준이지 업소를 판정하는 기준이 아니라서 넓게 잡는다.
const EXPLICIT_TEXT =
  /\b(?:cum|cumm?ing|cumshot|hand\s*job|handjob|blow\s*job|blowjob|happy\s*ending|b2b|boom\s*boom|orgasms?|ejaculat\w*|penis|dick|cock|pussy|vagina|fuck\w*|tits|boobs?|masturbat\w*|prostitut\w*|hookers?|sexual\s+(?:service|favou?r)s?|sex\s+(?:service|worker)s?|erections?|horny|nipples?|genitals?|sperm|semen)\b/i;

export function isExplicitText(text: string | null | undefined): boolean {
  return EXPLICIT_TEXT.test(text ?? "");
}

// ---------- 숙박업소 (1번) ----------
// 구글 업종이 비어 있는 684곳 대부분이 호텔·리조트다(index-types.ts 주석).
// 그 리뷰는 객실·프런트·식당 얘기라 "스파 경고"로 세면 안 된다.
export const LODGING_TYPES = new Set([
  "Hotel", "Resort hotel", "Resort", "Boutique hotel", "Hostel", "Guest house",
  "Serviced apartment", "Apartment building", "Bed & breakfast", "Motel", "Inn",
  "Villa", "Vacation home rental agency", "Holiday apartment rental", "Lodge",
  "Homestay", "Farmstay", "Extended stay hotel", "Love hotel", "Condominium complex",
]);
const LODGING_NAME =
  /\b(?:hotels?|resorts?|inn|hostel|villas?|residences?|residence|serviced|suites?|apartments?|mansion|guest\s*house|guesthouse|bungalows?|lodge|homestay|condo|motel|farm\s*stay|oyo|days\s+inn|hideaway|pool\s+villas?)\b|โรงแรม|รีสอร์ท|รีสอร์ต/i;

// ---------- 마사지·스파 업소 (1·6번) ----------
// 워치리스트·"Top rated"·순위에 오를 수 있는 업종. isRelevantCategory(목록 노출)보다 좁다:
// 피부과·물리치료·한의원·네일·미용실은 목록엔 남지만 마사지·스파 순위엔 안 오른다.
export const SPA_MASSAGE_TYPES = new Set([
  "Massage spa", "Spa", "Day spa", "Health spa", "Spa and health club",
  "Thai massage therapist", "Thai massage shop", "Massage therapist", "Massage service",
  "Foot massage parlor", "Sports massage therapist", "Reflexologist", "Facial spa",
  "Aromatherapy service", "Hot bedstone spa",
  "Sauna", "Sauna club", "Public sauna", "Onsen", "Day-use onsen", "Public bath", "Outdoor bath",
]);
// 업종이 비었거나 애매한 곳은 이름에 마사지·스파가 있어야 한다.
const NAME_RULE_TYPES = new Set(["", "Wellness center", "Beauty salon", "Esthetics service", "Beautician"]);
const SPA_NAME = /\b(?:massage|spa|reflexology|onsen|sauna)\b|นวด|สปา/i;

export function isLodgingPlace(p: PlaceLike): boolean {
  const type = p.primaryType ?? "";
  if (LODGING_TYPES.has(type)) return true;
  if (SPA_MASSAGE_TYPES.has(type)) return false; // 구글이 마사지·스파로 분류했으면 그걸 믿는다
  return LODGING_NAME.test(p.name ?? "");
}

export function isSpaMassagePlace(p: PlaceLike): boolean {
  if (isAdultPlace(p)) return false;
  const type = p.primaryType ?? "";
  if (SPA_MASSAGE_TYPES.has(type)) return true;
  if (!NAME_RULE_TYPES.has(type)) return false;
  return SPA_NAME.test(p.name ?? "") && !isLodgingPlace(p);
}

/**
 * 목록 정렬 (6번): 마사지·스파 업소가 먼저, 그 안에서 별점 → 리뷰 수.
 * 도시·지역·서비스 페이지는 첫 칸에 "Top rated" 배지를 붙이는데, 별점만으로 줄 세우면
 * 피부과·물리치료 클리닉이 그 자리에 오른다. 다른 업종은 목록에 남되 뒤로 간다.
 */
export function compareForRanking(
  a: PlaceLike & { rating?: number | null; reviewCount?: number | null },
  b: PlaceLike & { rating?: number | null; reviewCount?: number | null },
): number {
  const sa = isSpaMassagePlace(a) ? 0 : 1;
  const sb = isSpaMassagePlace(b) ? 0 : 1;
  return sa - sb || (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
}


// ---------- 업소 요청으로 내린 곳 (2026-12-17) ----------
// 업소(또는 그 예약 플랫폼)가 삭제를 요청한 곳. 데이터 단계에서 빼서 모든 언어판의
// 페이지·목록·지도·검색·사이트맵 어디에도 나오지 않게 한다. 다시 올리려면 업소 허락을 먼저 받는다.
// - AThai&massage(by aspa), Sukhumvit Soi 18 — SeeU(seeu.io) 채팅으로 요청, 2026-12-17 삭제.
export const OPTED_OUT_PLACE_IDS = new Set([
  "0x30e29fd598875f7f_0x2da9d2f332cb52ac",
  "0x30e29f1d502487ff_0xbf0f0c45f2490881", // A Spa & Massage, Sukhumvit Soi 18 — 같은 aspa 계열, 사장 결정 2026-12-17
]);
const OPTED_OUT_NAMES = new Set(["athai&massage(by aspa)", "a spa & massage"]);

export function isOptedOutPlace(p: { id?: string | null; place_id?: string | null; name?: string | null }): boolean {
  const id = p.id ?? p.place_id ?? "";
  if (id && OPTED_OUT_PLACE_IDS.has(id)) return true;
  return OPTED_OUT_NAMES.has(String(p.name ?? "").trim().toLowerCase());
}
