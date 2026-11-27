// 좌표로 계산하는 위치 정보 — 공급사 페이지의 "Location & logistics" 절.
//
// 왜 (2026-11-27): 이름·전화뿐인 공급사 페이지가 8,884개다. 좌표가 있는 곳은 6.5k.
// 바이어가 실제로 따지는 건 "항구에서 얼마나 먼가" 와 "근처에 같은 업종이 몇 곳인가" 다.
// 이건 구글맵 한 장으로는 바로 안 보이는, 우리 데이터 전체를 놓고 계산해야 나오는 숫자다.
//
// 거리는 직선거리(하버사인)다. 화면에도 "straight-line" 이라고 쓴다 — 도로 거리로 읽히면 안 된다.

import type { MasterDb, Supplier } from "./types";

export const HUBS = [
  { key: "laem-chabang", name: "Laem Chabang Port", kind: "Deep-sea port", lat: 13.088, lng: 100.883 },
  { key: "bangkok-port", name: "Bangkok Port (Khlong Toei)", kind: "River port", lat: 13.705, lng: 100.573 },
  { key: "map-ta-phut", name: "Map Ta Phut Port", kind: "Industrial port", lat: 12.656, lng: 101.15 },
  { key: "suvarnabhumi", name: "Suvarnabhumi Airport (air cargo)", kind: "Airport", lat: 13.69, lng: 100.75 },
] as const;

export function km(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// 0.1° (≈11km) 격자. 반경 10km 이웃 찾기를 14k×14k 대신 주변 9칸만 본다.
type Grid = Map<string, Supplier[]>;
let _grid: Grid | null = null;
const cell = (lat: number, lng: number) => `${Math.floor(lat * 10)}:${Math.floor(lng * 10)}`;

function grid(db: MasterDb): Grid {
  if (_grid) return _grid;
  const g: Grid = new Map();
  for (const s of db.suppliers) {
    if (s.lat == null || s.lng == null) continue;
    const k = cell(s.lat, s.lng);
    const arr = g.get(k);
    if (arr) arr.push(s);
    else g.set(k, [s]);
  }
  _grid = g;
  return g;
}

export type GeoFacts = {
  hubs: { name: string; kind: string; km: number }[];
  radiusKm: number;
  nearbyTotal: number;
  nearbySameCategory: number;
  categoryLabel: string | null;
  nearest: { s: Supplier; km: number }[];
};

const RADIUS = 10;

export function geoFacts(db: MasterDb, r: Supplier, categoryLabel: (c: string) => string): GeoFacts | null {
  if (r.lat == null || r.lng == null) return null;
  const { lat, lng } = r;
  const g = grid(db);
  const cy = Math.floor(lat * 10);
  const cx = Math.floor(lng * 10);
  // 일반 분류(manufacturer 등)보다 구체적인 업종을 기준으로 이웃을 센다.
  const GENERIC = new Set(["manufacturer", "corporate_office", "factory", "exporter"]);
  const cat = r.categories.find((c) => !GENERIC.has(c)) ?? r.categories[0] ?? null;

  let total = 0;
  const same: { s: Supplier; km: number }[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      for (const s of g.get(`${cy + dy}:${cx + dx}`) ?? []) {
        if (s.id === r.id) continue;
        const d = km(lat, lng, s.lat!, s.lng!);
        if (d > RADIUS) continue;
        total++;
        if (cat && s.categories.includes(cat)) same.push({ s, km: d });
      }
    }
  }
  same.sort((a, b) => a.km - b.km);

  return {
    hubs: HUBS.map((h) => ({ name: h.name, kind: h.kind, km: km(lat, lng, h.lat, h.lng) }))
      .sort((a, b) => a.km - b.km),
    radiusKm: RADIUS,
    nearbyTotal: total,
    nearbySameCategory: same.length,
    categoryLabel: cat ? categoryLabel(cat) : null,
    nearest: same.slice(0, 5),
  };
}
