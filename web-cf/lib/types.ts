// master_db.json 스키마

export type RatingTrendBucket = {
  count: number;
  avg: number | null;
};

export type RatingTrend = {
  recent: RatingTrendBucket;
  midterm: RatingTrendBucket;
  old: RatingTrendBucket;
  trend: "improving" | "declining" | "stable" | "insufficient_data";
};

export type SampleReview = {
  text: string;
  rating: number;
  author: string;
  /** 원문이 태국어일 때 구글 영어 번역본 (data/clinic-reviews.json, 2026-10-16~). */
  en?: string;
};

export type ExternalPlatform = "tripadvisor" | "whatclinic" | "trustpilot" | "facebook" | "bookimed";

export type ExternalReview = {
  url: string;
  rating: number | null;
  count: number;
  last_checked: string;       // ISO timestamp
};

export type ServicePrice = {
  service: string;            // "botox" | "filler" | ...
  unit_label: string;         // "per area", "per unit", "per session"
  price_min_thb: number;
  price_max_thb: number;
  source_url: string;
  last_checked: string;
};

export type DoctorStat = {
  name: string;
  slug: string;               // URL-safe slug (lowercase, dash-separated)
  composite_slug?: string;    // `${slug}-at-${clinic_slug}` — globally unique URL slug
  mentions: number;           // 리뷰 mention 횟수
  rating_avg: number;
  language_count: { th: number; en: number; ko: number; ja: number; other: number };
  primary_lang: string;       // 가장 많은 mention 언어
  samples: { text: string; rating: number; lang: string }[];
  procedures?: { service: string; review_count: number }[];  // 의사가 언급된 리뷰의 시술 분포
  experience_signals?: string[];                              // "15 years experience", "Korea trained" 등 추출 phrase
  clinic_doctor_url?: string;                                  // 클리닉 website 의 의사 소개 페이지 URL (cross-link)
};

export type Clinic = {
  id: string;
  place_id: string;
  /**
   * URL segment for this clinic's page, assigned in loadMasterDb().
   * Readable name + district; the place id lived here until 2026-10-01 and
   * still redirects. See clinicSlug() in lib/data.ts.
   */
  url_slug?: string;
  name: string;
  /** title 전용 정제 이름. 원본 name 은 H1·JSON-LD 에 그대로 쓴다 (2026-09-02) */
  display_name?: string;
  name_lang: "th" | "en" | "other";
  primary_type: string;
  address: string;
  city_label: string;       // "Bangkok" | "Pattaya" | "Phuket" | ...
  city_slug: string;        // "bangkok" | "pattaya" | "phuket" | ...
  district: string;
  phone: string;
  website: string;
  website_email?: string;     // clinic-enrichment/data/_raw/email_cache.json 매칭 시
  website_instagram?: string; // website 가 instagram.com 링크인 클리닉만
  website_line?: string;      // website 가 line.me/lin.ee 링크인 클리닉만
  // 업체가 직접 확인해 준 정보 (data/owner_confirmed.json, lib/data.ts 에서 머지).
  owner_confirmed?: {
    confirmed_at: string;
    line_id?: string;
    hours?: { en: string; th: string };
    branches?: { en: string; th: string }[];
  };
  lat: number | null;
  lng: number | null;
  rating: number;
  total_reviews: number;
  trust_score: number;
  categories: string[];
  scraped_review_count: number;
  local_guide_count: number;
  avg_author_review_count: number;
  language_breakdown: { th: number; en: number; ko: number; ja: number; other: number };
  service_mentions: Record<string, number>;
  mentioned_topics: { topic: string; count: number }[];
  rating_trend: RatingTrend;
  sample_reviews_th: SampleReview[];
  sample_reviews_en: SampleReview[];
  sample_reviews_ko: SampleReview[];
  sample_reviews_negative?: SampleReview[];  // rating ≤ 3, B2B dashboard reply 초안용
  external_reviews?: Partial<Record<ExternalPlatform, ExternalReview>>;
  pricing?: ServicePrice[];
  doctor_stats?: DoctorStat[];
  business_status: string;
  maps_url: string;
  // Stub clinics — extra_clinics.json에서 머지된 placeholder (영업/인바운드 claim 대상).
  // watchdog Bangkok grid이 풍부화하면 자동 dedup.
  _stub?: boolean;
  _source?: "hdmall" | "discovered_places" | string;
  _match_confidence?: number;  // 0~1. lookup→stub 변환 시 신뢰도. admin 검토용
  _needs_review?: boolean;     // confidence<0.6 → 사람 검토 필요
};

export type MasterDb = {
  generated_at: string;
  total_clinics: number;
  with_district: number;
  with_categories: number;
  with_reviews_scraped: number;
  language_total: { th: number; en: number; ko: number; ja: number; other: number };
  city_counts: Record<string, number>;        // "Bangkok": 2054 (도시 단위)
  district_counts: Record<string, number>;
  category_counts: Record<string, number>;
  clinics: Clinic[];
};

export const CATEGORY_LABELS: Record<string, string> = {
  botox: "Botox",
  filler: "Filler",
  hifu: "HIFU",
  facial: "Facial",
  laser: "Laser",
  dental: "Dental",
  hair_transplant: "Hair Transplant",
  eye: "Eye / LASIK",
};

export const TOPIC_LABELS: Record<string, string> = {
  genuine_brand: "Genuine brand",
  english_speaking: "English-speaking staff",
  clean_facility: "Clean facility",
  long_wait: "Long wait time",
  expensive: "Expensive",
  affordable: "Affordable",
  professional: "Professional",
  friendly_staff: "Friendly staff",
  results_satisfied: "Satisfied results",
  no_pain: "No pain",
  recommend: "Recommended",
  korean_doctor: "Korean-trained doctor",
  promotion: "Promotion / discount",
  premium: "Premium",
};

// /th 페이지용 (2026-10-15). 영어 라벨만 있어서 태국어 페이지의 칩·카테고리가
// 전부 영어로 나왔다 — 9/15 에 /th 를 "영어판 복제본"으로 판정해 noindex 한 원인 중 하나.
export const CATEGORY_LABELS_TH: Record<string, string> = {
  botox: "โบท็อกซ์",
  filler: "ฟิลเลอร์",
  hifu: "ไฮฟู",
  facial: "ทรีตเมนต์หน้า",
  laser: "เลเซอร์",
  dental: "ทันตกรรม",
  hair_transplant: "ปลูกผม",
  eye: "ตา / เลสิก",
};

export const TOPIC_LABELS_TH: Record<string, string> = {
  genuine_brand: "ใช้ของแท้",
  english_speaking: "พนักงานพูดอังกฤษได้",
  clean_facility: "สถานที่สะอาด",
  long_wait: "รอนาน",
  expensive: "ราคาสูง",
  affordable: "ราคาไม่แพง",
  professional: "เป็นมืออาชีพ",
  friendly_staff: "พนักงานเป็นกันเอง",
  results_satisfied: "พอใจผลลัพธ์",
  no_pain: "ไม่เจ็บ",
  recommend: "แนะนำต่อ",
  korean_doctor: "หมอจบจากเกาหลี",
  promotion: "โปรโมชั่น / ส่วนลด",
  premium: "พรีเมียม",
};
