// Bangkok restaurants the scrape left without a district.
//
// 596 of 2,913 Bangkok rows had an empty `district`, so they were listed
// together on /restaurants/bangkok/other ("Other Areas", 596 ranked) instead of
// on their own khet's page. Their addresses do say where they are —
// "295 Pracha Uthit Rd, Thung Khru, Bangkok 10140" — and a third are in the
// neighbouring provinces (Nonthaburi, Samut Prakan) that the scrape filed as
// Bangkok.
//
// Only the display/listing district is filled in. Venue URLs come from
// data/slug-map.json and do not change: a venue indexed at
// /restaurants/bangkok/other/<slug> stays there.

// All 50 Bangkok khet, spelled the way the existing rows spell them (so a
// filled-in row joins the existing page, e.g. "Sathon" not "Sathorn"), with the
// variants Google addresses use.
const KHET: [string, RegExp][] = [
  ["Phra Nakhon", /\bphra nakhon\b(?! si)|\bpranakorn\b|พระนคร(?!ศรี)/i],
  ["Dusit", /\bdusit\b/i],
  ["Nong Chok", /\bnong chok\b/i],
  ["Bang Rak", /\bbang ?rak\b/i],
  ["Bang Khen", /\bbang ?khen\b/i],
  ["Bang Kapi", /\bbang ?kapi\b/i],
  ["Pathum Wan", /\bpath?um ?wan\b|ปทุมวัน/i],
  ["Pom Prap Sattru Phai", /\bpom prap\b|ป้อมปราบ/i],
  ["Phra Khanong", /\bphra khanong\b|\bprakanong\b/i],
  ["Min Buri", /\bmin ?buri\b/i],
  ["Lat Krabang", /\blat ?krabang\b/i],
  ["Yan Nawa", /\byan ?nawa\b/i],
  ["Samphanthawong", /\bsamphanthawong\b|สัมพันธวงศ์/i],
  ["Phaya Thai", /\bphaya ?thai\b/i],
  ["Thon Buri", /\bthon ?buri\b/i],
  ["Bangkok Yai", /\bbangkok yai\b/i],
  ["Huai Khwang", /\bhuai ?khwang\b/i],
  ["Khlong San", /\bkhlong ?san\b/i],
  ["Taling Chan", /\btaling ?chan\b/i],
  ["Bangkok Noi", /\bbangkok noi\b/i],
  ["Bang Khun Thian", /\bbang khun thian\b/i],
  ["Phasi Charoen", /\bphasi ?charoen\b/i],
  ["Nong Khaem", /\bnong ?khaem\b/i],
  ["Rat Burana", /\brat ?burana\b/i],
  ["Bang Phlat", /\bbang ?phlat\b/i],
  ["Din Daeng", /\bdin ?daeng\b/i],
  ["Bueng Kum", /\bbueng ?kum\b/i],
  ["Sathon", /\bsath?o(r)?n\b/i],
  ["Bang Sue", /\bbang ?sue\b/i],
  ["Chatuchak", /\bchatuchak\b/i],
  ["Bang Kho Laem", /\bbang ?kho ?laem\b|\bbangkhorlaem\b/i],
  ["Prawet", /\bprawet\b/i],
  ["Khlong Toei", /\bkh?long ?to(e|o)?i\b|\bklong ?toey\b|\bklongteoi\b|คลองเตย/i],
  ["Suan Luang", /\bsuan ?luang\b/i],
  ["Chom Thong", /\bchom ?thong\b/i],
  ["Don Mueang", /\bdon ?mueang\b/i],
  ["Ratchathewi", /\bratchathewi\b/i],
  ["Lat Phrao", /\blat ?phrao\b/i],
  ["Watthana", /\bwatt?hana\b|วัฒนา/i],
  ["Bang Khae", /\bbang ?khae\b/i],
  ["Lak Si", /\blak ?si\b/i],
  ["Sai Mai", /\bsai ?mai\b/i],
  ["Khan Na Yao", /\bkhan ?na ?yao\b/i],
  ["Saphan Sung", /\bsaphan ?sung\b/i],
  ["Wang Thonglang", /\bwang ?thong ?lang\b/i],
  ["Khlong Sam Wa", /\bkhlong sam wa\b/i],
  ["Bang Na", /\bbang ?na\b/i],
  ["Thawi Watthana", /\bthawi ?watthana\b/i],
  ["Thung Khru", /\bthung ?khru\b/i],
  ["Bang Bon", /\bbang ?bon\b/i],
];

const PROVINCES: [string, RegExp][] = [
  ["Nonthaburi", /\bnonthaburi\b/i],
  ["Samut Prakan", /\bsamut prakan\b/i],
  ["Pathum Thani", /\bpathum thani\b/i],
  ["Samut Sakhon", /\bsamut sakhon\b/i],
  ["Nakhon Pathom", /\bnakhon pathom\b/i],
];

/**
 * The district an address names, or null. Neighbouring provinces win over a
 * khet match: "Bang Kruai, Nonthaburi" must not become Bangkok's Bang ... khet.
 * When several khet match ("Lumphini, Khet Pathum Wan" vs a road named after
 * another khet), the one written last before ", Bangkok" wins — Thai addresses
 * run from street to khet.
 */
export function inferBangkokDistrict(address: string | undefined | null): string | null {
  if (!address) return null;
  for (const [name, re] of PROVINCES) if (re.test(address)) return name;
  const tail = address.split(/,?\s*Bangkok\s+1\d{4}/i)[0] ?? address;
  // Rank by where the match ends, then by length, so "Thawi Watthana" beats
  // the "Watthana" inside it.
  let best: string | null = null;
  let bestEnd = -1;
  let bestLen = 0;
  for (const [name, re] of KHET) {
    const g = new RegExp(re.source, re.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = g.exec(tail))) {
      const end = m.index + m[0].length;
      if (end > bestEnd || (end === bestEnd && m[0].length > bestLen)) {
        bestEnd = end;
        bestLen = m[0].length;
        best = name;
      }
    }
  }
  return best;
}
