// Restaurant master_db.json schema.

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
};

export type Restaurant = {
  id: string;
  place_id: string;
  name: string;
  primary_type: string;
  address: string;
  city: string;
  city_label: string;
  district: string;
  phone: string;
  website: string;
  menu_url: string;
  lat: number | null;
  lng: number | null;
  rating: number;
  total_reviews: number;
  trust_score: number;
  cuisines: string[];
  price_level: string;
  price_symbol: string;
  scraped_review_count: number;
  local_guide_count: number;
  avg_author_review_count: number;
  language_breakdown: { th: number; en: number; ko: number; ja: number; other: number };
  cuisine_mentions: Record<string, number>;
  mentioned_topics: { topic: string; count: number }[];
  rating_trend: RatingTrend;
  sample_reviews_th: SampleReview[];
  sample_reviews_en: SampleReview[];
  sample_reviews_ko: SampleReview[];
  business_status: string;
  maps_url: string;
  photos: { url: string; alt: string }[];
  /**
   * 원본 리뷰를 집계해야만 나오는 식당 프로필(bangkok_reviews/insights_extract.py).
   * 번역된 텍스트만 남긴 CSV 에는 없는 정보 — 리뷰어 원래 언어, 신고된 1인당 지출,
   * 대기, 세부 평점 등. 모든 항목이 표본 수(n)를 달고 있고, 화면은 최소 표본
   * 이상일 때만 보여준다. 원본이 없는 식당(구글 직접 수집분)은 undefined.
   */
  insights?: Insights | null;
  /** 태국 현지 플랫폼 평점. 전화번호가 일치한 곳만 채워진다. 대부분은 null. */
  local_rating?: {
    source: "wongnai";
    rating: number;
    rating_count: number;
    url: string;
  } | null;
};

export type MasterDb = {
  generated_at: string;
  total_restaurants: number;
  city_counts: Record<string, number>;
  with_district: number;
  with_cuisines: number;
  with_reviews_scraped: number;
  language_total: { th: number; en: number; ko: number; ja: number; other: number };
  district_counts: Record<string, number>;   // key: "city/District"
  cuisine_counts: Record<string, number>;
  restaurants: Restaurant[];
};

export const CUISINE_LABELS: Record<string, string> = {
  thai: "Thai",
  street_food: "Street Food",
  japanese: "Japanese",
  korean: "Korean",
  chinese: "Chinese",
  italian: "Italian",
  indian: "Indian",
  vietnamese: "Vietnamese",
  seafood: "Seafood",
  buffet: "Buffet",
  cafe: "Café",
  bakery: "Bakery",
  bar_pub: "Bar / Pub",
  fine_dining: "Fine Dining",
  vegetarian: "Vegetarian",
  halal: "Halal",
  dessert: "Dessert",
  western: "Western",
  fusion: "Fusion",
  breakfast: "Breakfast / Brunch",
};

export const CUISINE_ICONS: Record<string, string> = {
  thai: "🌶️",
  street_food: "🍜",
  japanese: "🍱",
  korean: "🍲",
  chinese: "🥟",
  italian: "🍝",
  indian: "🍛",
  vietnamese: "🍲",
  seafood: "🦐",
  buffet: "🍽️",
  cafe: "☕",
  bakery: "🥐",
  bar_pub: "🍺",
  fine_dining: "🍷",
  vegetarian: "🥗",
  halal: "🥩",
  dessert: "🍰",
  western: "🍔",
  fusion: "🍴",
  breakfast: "🥞",
};

export const TOPIC_LABELS: Record<string, string> = {
  fresh: "Fresh ingredients",
  tasty: "Delicious / Tasty",
  spicy: "Spicy",
  authentic: "Authentic",
  fast_service: "Fast service",
  long_wait: "Long wait",
  expensive: "Expensive",
  affordable: "Affordable",
  good_portion: "Generous portions",
  small_portion: "Small portions",
  english_menu: "English menu",
  halal_certified: "Halal",
  vegetarian_friendly: "Vegetarian friendly",
  kid_friendly: "Family friendly",
  good_atmosphere: "Nice atmosphere",
  instagram_worthy: "Instagrammable",
  good_view: "Great view",
  live_music: "Live music",
  korean_friendly: "Korean menu / staff",
  japanese_friendly: "Japanese menu",
  michelin: "Michelin mention",
  dirty: "Cleanliness issues",
  long_lines: "Long queues",
  tourist_trap: "Tourist trap risk",
};

export type Insights = {
  n: number;            // 집계에 쓴 리뷰 수
  text_n: number;       // 그중 본문이 있어 언어를 알 수 있는 수
  from?: string;
  to?: string;
  lang?: {
    th_n: number; th_avg: number | null; th_sd?: number | null;
    foreign_n: number; foreign_avg: number | null; foreign_sd?: number | null;
    top_foreign: string[];
  };
  sub?: Partial<Record<"food" | "service" | "atmosphere", { avg: number; n: number }>>;
  /** 같은 리뷰 안에서 (음식 − 서비스). 짝지은 비교라 평균 둘을 따로 비교하는 것보다 잘 잡는다. */
  fs?: { n: number; d: number | null; sd: number | null };
  spend?: { of: number; bands: [number, number | null, number][]; mid: number | null };
  wait?: { v: string; n: number; of: number };
  meal?: { v: string; n: number; of: number };
  noise?: { v: string; n: number; of: number };
  parking?: { v: string; n: number; of: number };
  seat?: { v: string; n: number; of: number };
  owner?: { replied: number; of: number; low_n: number; low_replied: number };
};
