import { readFileSync } from "fs";
import { applySiteFilter, configForFocus } from "../lib/site";
const db = JSON.parse(readFileSync("data/master_db.json", "utf-8"));
const s = applySiteFilter(db.clinics, configForFocus("dental"));
const b = (n: number) => s.filter((c: any) => (c.total_reviews ?? 0) >= n).length;
const withText = s.filter((c: any) => (c.sample_reviews_en?.length || c.sample_reviews_th?.length));
const withTrust = s.filter((c: any) => c.trust_score != null && c.trust_score > 0);
const withHours = s.filter((c: any) => c.hours || c.opening_hours);
const withPrice = s.filter((c: any) => c.price_level || c.price_symbol || (c.price_mentions?.length));
console.log(`덴탈 소관 ${s.length}곳`);
console.log(`  리뷰 5+: ${b(5)} | 10+: ${b(10)} | 20+: ${b(20)} | 50+: ${b(50)} | 100+: ${b(100)}`);
console.log(`  리뷰 원문 보유: ${withText.length} | Trust Score 보유: ${withTrust.length}`);
console.log(`  영업시간 보유: ${withHours.length} | 가격정보 보유: ${withPrice.length}`);
const dist: Record<string, number> = {};
for (const c of s) { const d = c.district || "(없음)"; dist[d] = (dist[d] ?? 0) + 1; }
const top = Object.entries(dist).sort((a, b) => b[1] - a[1]);
console.log(`  구(district) 수: ${top.length} | 상위: ${top.slice(0,8).map(([d,n])=>`${d}(${n})`).join(", ")}`);
console.log(`  클리닉 5곳 이상인 구: ${top.filter(([,n])=>n>=5).length}`);
