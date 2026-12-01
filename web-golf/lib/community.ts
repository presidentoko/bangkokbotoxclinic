import { promises as fs } from "node:fs";
import path from "node:path";

export type NaverBlogEntry = {
  blog_url: string;
  blog_title?: string;
  blog_snippet?: string;
  blog_date?: string;
  blogger_name?: string;
};

export type PantipThreadEntry = {
  topic_url: string;
  title?: string;
  summary?: string;
  tags?: string;
  author?: string;
  comments_count?: string;
  like_count?: string;
  posted_date?: string;
};

export type CommunityGroup<E> = {
  query: string;
  city_slug: string | null;
  city_label: string | null;
  count: number;
  entries: E[];
};

export type CommunityDataset<E> = {
  generated_at: string;
  groups: CommunityGroup<E>[];
};

const NAVER_PATH = path.join(process.cwd(), "data", "community_naver.json");
const PANTIP_PATH = path.join(process.cwd(), "data", "community_pantip.json");

let _naver: CommunityDataset<NaverBlogEntry> | null = null;
let _pantip: CommunityDataset<PantipThreadEntry> | null = null;

// 2026-12-01: the search scrape kept whatever the query matched, and Pantip
// matches "กอล์ฟ" anywhere — 56 of 152 threads were TV sports schedules
// ("[เกมนี้ กี่โมง]"), stock-chat rooms, politics, K-pop, bus timetables
// (the query "ออกรอบ" also means "a round" of anything). An entry is kept
// only when its own title, tags or summary talk about golf.
const PANTIP_GOLF = /กอล์ฟ|golf|แคดดี้|caddy|สนามไดร์ฟ|สนามไดรฟ์|กรีนฟี/i;
// "[เกมนี้ กี่โมง]" is Pantip's daily TV sports listing — it names golf when a
// tournament is on air, so the golf test alone lets it through.
const PANTIP_TV_SCHEDULE = /^\s*\[เกมนี้/;
const NAVER_GOLF = /골프|golf|goif|라운딩|라운드|그린피|캐디|CC|컨트리\s?클럽|country\s?club|티업|필드/i;

// Pantip's search highlighter left "{{em}} {{eem}}" around every word break in
// 137 of 152 titles, and the pages printed them verbatim.
function stripHighlight(s: string | undefined): string | undefined {
  return s?.replace(/\{\{e?em\}\}/g, "").replace(/\s{2,}/g, " ").trim();
}

function keepGroups<E>(ds: CommunityDataset<E>, keep: (e: E) => boolean): CommunityDataset<E> {
  return {
    ...ds,
    groups: ds.groups
      .map((g) => {
        const entries = g.entries.filter(keep);
        return { ...g, entries, count: entries.length };
      })
      .filter((g) => g.entries.length > 0),
  };
}

export async function loadNaverCommunity(): Promise<CommunityDataset<NaverBlogEntry>> {
  if (_naver) return _naver;
  const raw = await fs.readFile(NAVER_PATH, "utf-8");
  _naver = keepGroups(JSON.parse(raw) as CommunityDataset<NaverBlogEntry>, (e) =>
    NAVER_GOLF.test(`${e.blog_title ?? ""} ${e.blog_snippet ?? ""}`),
  );
  return _naver;
}

export async function loadPantipCommunity(): Promise<CommunityDataset<PantipThreadEntry>> {
  if (_pantip) return _pantip;
  const raw = await fs.readFile(PANTIP_PATH, "utf-8");
  const ds = JSON.parse(raw) as CommunityDataset<PantipThreadEntry>;
  for (const g of ds.groups) {
    for (const e of g.entries) {
      e.title = stripHighlight(e.title);
      e.summary = stripHighlight(e.summary);
    }
  }
  _pantip = keepGroups(ds, (e) =>
    !PANTIP_TV_SCHEDULE.test(e.title ?? "") && PANTIP_GOLF.test(`${e.title ?? ""} ${e.tags ?? ""} ${e.summary ?? ""}`),
  );
  return _pantip;
}
