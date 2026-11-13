import type { Metadata } from "next";
import Link from "next/link";
import { STATIC_LOCALES, localeAlternates, type Locale } from "@/lib/i18n";
import { IngredientCheck } from "@/components/IngredientCheck";
import type { CheckDbEntry } from "@/lib/ingredient-check";
import ingredientDb from "@/data/ingredient_db.json";

const BASE = "https://bangkokfillers.com";

// Only what the scorer reads goes to the browser; the dictionary's long prose
// fields (mechanisms, sources, combo notes) stay on the server.
const DB: CheckDbEntry[] = Object.entries(
  ingredientDb as Record<
    string,
    { th_name?: string; en_name?: string; aliases?: string[]; role: string; concern_efficacy: Record<string, number>; safety_flags: string[] }
  >
).map(([inci, e]) => ({
  inci,
  th_name: e.th_name ?? "",
  en_name: e.en_name ?? "",
  aliases: e.aliases ?? [],
  role: e.role,
  concern_efficacy: e.concern_efficacy,
  safety_flags: e.safety_flags,
}));

export function generateStaticParams() {
  return STATIC_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const loc = locale as Locale;
  const title =
    loc === "th"
      ? "ตรวจส่วนผสมสกินแคร์ — วางรายการส่วนผสมแล้วดูคะแนนตามปัญหาผิว"
      : "Skincare ingredient checker — paste a label, get a score by skin concern";
  const description =
    loc === "th"
      ? "ใช้สกินแคร์ที่ไม่อยู่ในอันดับของเรา? วางรายการส่วนผสมจากหลังขวด เราให้คะแนนส่วนผสมตามปัญหาผิวด้วยวิธีเดียวกับที่จัดอันดับสินค้าทั้งเว็บ ใช้ส่วนผสมอย่างเดียว ไม่รวมดาวรีวิวและราคา"
      : "Using a product that is not in our rankings? Paste the ingredient list from the back of the bottle and get an ingredient score by skin concern, calculated the same way as every ranking on the site. Ingredients only — no star rating or price.";
  return {
    title,
    description,
    alternates: {
      canonical: `${BASE}/${loc}/check`,
      languages: localeAlternates((l) => `${BASE}/${l}/check`),
    },
  };
}

export default async function CheckPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: localeRaw } = await params;
  const locale = (localeRaw === "th" ? "th" : "en") as "th" | "en";
  const th = locale === "th";

  return (
    <article className="prose max-w-2xl space-y-8">
      <header className="border-b border-neutral-100 pb-6">
        <h1 className="font-serif-display text-3xl font-semibold text-neutral-900">
          {th ? "ตรวจส่วนผสมสกินแคร์ของคุณเอง" : "Check the ingredients of your own skincare"}
        </h1>
        <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
          {th
            ? "สินค้าที่คุณใช้อยู่อาจยังไม่อยู่ในอันดับของเรา วางรายการส่วนผสมจากหลังขวดหรือกล่อง แล้วดูว่าส่วนผสมตรงกับปัญหาผิวไหนบ้าง เราคำนวณด้วยวิธีเดียวกับอันดับทั้งเว็บ"
            : "The product you use may not be in our rankings yet. Paste the ingredient list from the bottle or box and see which skin concerns the ingredients actually fit — calculated the same way as every ranking on the site."}
        </p>
      </header>

      <IngredientCheck db={DB} locale={locale} />

      <section className="space-y-2 border-t border-neutral-100 pt-6">
        <h2 className="font-serif-display text-lg font-semibold text-neutral-900">
          {th ? "ผลนี้บอกอะไร และไม่บอกอะไร" : "What this result does and does not tell you"}
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-neutral-700 leading-relaxed">
          <li>
            {th
              ? "คะแนนมาจากส่วนผสมอย่างเดียว ไม่รวมดาวรีวิวและราคา จึงเทียบกับคะแนนรวมในอันดับไม่ได้โดยตรง"
              : "The score is ingredients only, with no star rating or price, so it is not directly comparable to the overall scores in the rankings."}
          </li>
          <li>
            {th
              ? "เราดูลำดับของส่วนผสมในรายการ สารออกฤทธิ์ที่อยู่หลังเส้น 1% นับน้ำหนักครึ่งเดียว ยกเว้นสารที่ออกฤทธิ์ได้แม้ความเข้มข้นต่ำ เราไม่รู้ความเข้มข้นจริง"
              : "We read the order of the list. An active after the 1% line counts at half weight unless it works at low dose. We do not know the real concentration."}
          </li>
          <li>
            {th
              ? "พจนานุกรมของเรามีสารเด่นราว 67 ตัว สารที่ไม่อยู่ในนั้นไม่ถูกให้คะแนน"
              : "Our dictionary covers about 67 notable ingredients. Anything outside it is not scored."}
          </li>
          <li>
            {th
              ? "ไม่ใช่คำแนะนำทางการแพทย์ ผิวแพ้ง่ายหรือมีโรคผิวหนังควรปรึกษาแพทย์ผิวหนัง"
              : "This is not medical advice. If you have sensitive skin or a skin condition, see a dermatologist."}
          </li>
          <li>
            {th
              ? "รายการที่วางไม่ถูกเก็บหรือส่งไปที่ใด การคำนวณทำในเบราว์เซอร์ของคุณ"
              : "The list you paste is not stored or sent anywhere; the calculation runs in your browser."}
          </li>
        </ul>
        <p className="text-sm text-neutral-600">
          {th ? "ดูวิธีให้คะแนนทั้งหมดที่ " : "Full scoring method: "}
          <Link href={`/${locale}/methodology`} className="font-medium text-rose-500 hover:underline">
            {th ? "หน้าวิธีการ" : "methodology"}
          </Link>
        </p>
      </section>
    </article>
  );
}
