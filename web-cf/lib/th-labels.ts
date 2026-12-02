// 태국어 라벨 공용 테이블.
//
// 2026-10-25: /th/c/[service]/[district] 신설로 /th/c/[service] · /th/d/[district]
// 에만 있던 테이블을 세 페이지가 함께 쓰게 됐다. Next 의 page 파일은 페이지
// 관련 이름만 export 할 수 있어 여기로 옮겼다. 값은 원래 페이지의 것 그대로.

export const TH_LABELS: Record<string, string> = {
  botox: "โบท็อกซ์",
  filler: "ฟิลเลอร์",
  hifu: "HIFU",
  facial: "ดูแลผิวหน้า",
  laser: "เลเซอร์",
  dental: "ทันตกรรม",
  hair_transplant: "ปลูกผม",
  eye: "เลสิก",
};

// GSC 에서 실제로 클릭을 만들고 있는 "…ใกล้ฉัน"(내 근처) 표현. 제목에 그대로
// 쓰기 위해 별도 테이블로 둔다 — 의역하면 매칭이 약해진다.
export const TH_NEAR_ME: Record<string, string> = {
  botox: "คลินิกโบท็อกซ์ใกล้ฉัน",
  filler: "คลินิกฟิลเลอร์ใกล้ฉัน",
  hifu: "คลินิก HIFU ใกล้ฉัน",
  facial: "คลินิกผิวหน้าใกล้ฉัน",
  laser: "คลินิกเลเซอร์ใกล้ฉัน",
  dental: "คลินิกทำฟันใกล้ฉัน",
  hair_transplant: "คลินิกปลูกผมใกล้ฉัน",
  eye: "คลินิกเลสิกใกล้ฉัน",
};

// 태국어 구·군명. 2026-11-17 사용자 지시("/th 는 구 이름도 태국어로")로 13개 →
// 데이터에 나오는 구 전체(공식 표기)로 확장. 예전에 주소에서 자동 추출했다가
// 틀린 이름이 붙었던 일(2026-08-23, Khlong Toei→พระโขนง)이 있어 **손으로 쓴 표만**
// 쓴다 — 표에 없는 값(주소 조각 같은 쓰레기 값)은 영어 그대로 둔다.
export const TH_DISTRICT: Record<string, string> = {
  "Pathum Wan": "ปทุมวัน",
  Watthana: "วัฒนา",
  "Phaya Thai": "พญาไท",
  "Bang Rak": "บางรัก",
  Ratchathewi: "ราชเทวี",
  "Huai Khwang": "ห้วยขวาง",
  "Din Daeng": "ดินแดง",
  "Khlong Toei": "คลองเตย",
  "Lat Krabang": "ลาดกระบัง",
  "Khlong San": "คลองสาน",
  "Bang Kapi": "บางกะปิ",
  Sathon: "สาทร",
  Chatuchak: "จตุจักร",
  "Bang Na": "บางนา",
  "Yan Nawa": "ยานนาวา",
  "Sai Mai": "สายไหม",
  Prawet: "ประเวศ",
  Dusit: "ดุสิต",
  "Bangkok Noi": "บางกอกน้อย",
  "Pom Prap Sattru Phai": "ป้อมปราบศัตรูพ่าย",
  "Nong Khaem": "หนองแขม",
  "Suan Luang": "สวนหลวง",
  "Bang Khen": "บางเขน",
  "Phra Nakhon": "พระนคร",
  "Wang Thonglang": "วังทองหลาง",
  "Bang Khun Thian": "บางขุนเทียน",
  "Min Buri": "มีนบุรี",
  "Don Mueang": "ดอนเมือง",
  "Thon Buri": "ธนบุรี",
  "Khlong Sam Wa": "คลองสามวา",
  "Bang Phlat": "บางพลัด",
  "Lat Phrao": "ลาดพร้าว",
  "Bang Khae": "บางแค",
  "Phra Khanong": "พระโขนง",
  "Khan Na Yao": "คันนายาว",
  "Thung Khru": "ทุ่งครุ",
  "Bang Sue": "บางซื่อ",
  "Taling Chan": "ตลิ่งชัน",
  "Lak Si": "หลักสี่",
  "Rat Burana": "ราษฎร์บูรณะ",
  "Phasi Charoen": "ภาษีเจริญ",
  "Bang Bon": "บางบอน",
  "Nong Chok": "หนองจอก",
  "Saphan Sung": "สะพานสูง",
  "Bueng Kum": "บึงกุ่ม",
  "Thawi Watthana": "ทวีวัฒนา",
  "Chom Thong": "จอมทอง",
  "Bang Kho Laem": "บางคอแหลม",
  "Bangkok Yai": "บางกอกใหญ่",
  Samphanthawong: "สัมพันธวงศ์",
  "Mueang Samut Prakan": "เมืองสมุทรปราการ",
  "Bang Phli": "บางพลี",
  "Phra Pradaeng": "พระประแดง",
  "Phra Samut Chedi": "พระสมุทรเจดีย์",
  "Bang Bo": "บางบ่อ",
  "Bang Sao Thong": "บางเสาธง",
  "Mueang Nonthaburi": "เมืองนนทบุรี",
  "Pak Kret": "ปากเกร็ด",
  "Bang Bua Thong": "บางบัวทอง",
  "Bang Yai": "บางใหญ่",
  "Bang Kruai": "บางกรวย",
  "Sai Noi": "ไทรน้อย",
  "Mueang Pathum Thani": "เมืองปทุมธานี",
  Thanyaburi: "ธัญบุรี",
  "Lam Luk Ka": "ลำลูกกา",
  "Khlong Luang": "คลองหลวง",
  "Sam Khok": "สามโคก",
  "Lat Lum Kaeo": "ลาดหลุมแก้ว",
  "Mueang Samut Sakhon": "เมืองสมุทรสาคร",
  "Krathum Baen": "กระทุ่มแบน",
  "Sam Phran": "สามพราน",
  Phutthamonthon: "พุทธมณฑล",
  "Nakhon Chai Si": "นครชัยศรี",
  "Bang Lamung": "บางละมุง",
  "Central Pattaya": "พัทยากลาง",
  "South Pattaya": "พัทยาใต้",
  Naklua: "นาเกลือ",
  Jomtien: "จอมเทียน",
  "Si Racha": "ศรีราชา",
  Sattahip: "สัตหีบ",
  "Ban Chang": "บ้านฉาง",
  "Pluak Daeng": "ปลวกแดง",
  "Nikhom Phatthana": "นิคมพัฒนา",
  "Mueang Chiang Mai": "เมืองเชียงใหม่",
  "San Sai": "สันทราย",
  "Hang Dong": "หางดง",
  "San Kamphaeng": "สันกำแพง",
  "Mae Rim": "แม่ริม",
  Saraphi: "สารภี",
  "Doi Saket": "ดอยสะเก็ด",
  "San Pa Tong": "สันป่าตอง",
  Nimman: "นิมมาน",
  "Chang Khlan": "ช้างคลาน",
  "Old City": "เมืองเก่า",
  "Mueang Lamphun": "เมืองลำพูน",
  "Pa Sang": "ป่าซาง",
  "Mueang Phuket": "เมืองภูเก็ต",
  "Phuket Town": "ตัวเมืองภูเก็ต",
  Kathu: "กะทู้",
  Thalang: "ถลาง",
  Chalong: "ฉลอง",
  Rawai: "ราไวย์",
  Karon: "กะรน",
  Patong: "ป่าตอง",
  Surin: "สุรินทร์",
  "Cherng Talay": "เชิงทะเล",
  Kohkaew: "เกาะแก้ว",
  "Mueang Krabi": "เมืองกระบี่",
  "Ao Nang": "อ่าวนาง",
  "Nuea Khlong": "เหนือคลอง",
  "Ko Yao": "เกาะยาว",
  "Khao Phanom": "เขาพนม",
  "Ko Samui": "เกาะสมุย",
  Maenam: "แม่น้ำ",
  Lamai: "ละไม",
  Chaweng: "เฉวง",
  Bophut: "บ่อผุด",
  "Lipa Noi": "ลิปะน้อย",
  Nathon: "หน้าทอน",
  "Ko Pha-ngan": "เกาะพะงัน",
  "Koh Phangan Ko Pha-ngan": "เกาะพะงัน",
  "Hua Hin": "หัวหิน",
  "Cha-am": "ชะอำ",
  Pranburi: "ปราณบุรี",
  "Huai Yai": "ห้วยใหญ่",
};

export const TH_CITY: Record<string, string> = {
  Phuket: "ภูเก็ต",
  Krabi: "กระบี่",
  "Ko Samui": "เกาะสมุย",
  Chonburi: "ชลบุรี",
  "Si Racha": "ศรีราชา",
  "Samut Sakhon": "สมุทรสาคร",
  "Nakhon Pathom": "นครปฐม",
  Lamphun: "ลำพูน",
  Bangkok: "กรุงเทพฯ",
  Pattaya: "พัทยา",
  "Chiang Mai": "เชียงใหม่",
  Nonthaburi: "นนทบุรี",
  "Samut Prakan": "สมุทรปราการ",
  "Pathum Thani": "ปทุมธานี",
  "Hua Hin": "หัวหิน",
  "Koh Samui": "เกาะสมุย",
};

export const thDistrict = (d: string) => TH_DISTRICT[d] ?? d;
export const thCity = (c: string) => TH_CITY[c] ?? c;

/** "ย่าน" + 구명. 영어 표기가 남은 구는 띄어 쓴다("ย่าน Khlong Toei"),
 *  태국어 구명은 붙여 쓴다("ย่านวัฒนา") — 태국어 표기 관행. */
export const thYan = (dn: string) => `ย่าน${/^[A-Za-z0-9]/.test(dn) ? " " : ""}${dn}`;

// ── lang 을 받는 공용 컴포넌트용 (2026-11-17) ─────────────────────────────
// 영어·한국어 출력은 원래 값 그대로, 태국어일 때만 표를 거친다.
type UiLang = "en" | "ko" | "th";
/** 구·군명: th 면 태국어(표에 없으면 원문), 그 외 원문. */
export const districtLabel = (lang: UiLang | undefined, d: string) => (lang === "th" ? thDistrict(d) : d);
/** 도시명: th 면 태국어(표에 없으면 원문), 그 외 원문. */
export const cityLabel = (lang: UiLang | undefined, c: string) => (lang === "th" ? thCity(c) : c);
/** 서비스 키 라벨: th 면 TH_LABELS, 그 외 fallback(보통 CATEGORY_LABELS 값). */
export const serviceLabel = (lang: UiLang | undefined, key: string, fallback: string) =>
  lang === "th" ? (TH_LABELS[key] ?? fallback) : fallback;

// 구글 업종(primary_type) 태국어. 데이터 상위 값만. 표에 없는 값은 th 에서 숨긴다
// (primaryTypeLabel 이 null) — 영어 업종명을 태국어 문장 사이에 끼우지 않기 위해.
const TH_PRIMARY_TYPE: Record<string, string> = {
  "Dental clinic": "คลินิกทันตกรรม",
  Dentist: "ทันตแพทย์",
  Dental: "ทันตกรรม",
  "Cosmetic dentist": "ทันตกรรมความงาม",
  Orthodontist: "ทันตแพทย์จัดฟัน",
  Prosthodontist: "ทันตแพทย์ใส่ฟัน",
  "Pediatric dentist": "ทันตแพทย์สำหรับเด็ก",
  "Dental implants provider": "รากฟันเทียม",
  "Medical clinic": "คลินิกเวชกรรม",
  "Skin care clinic": "คลินิกผิวหนัง",
  Hospital: "โรงพยาบาล",
  "Private hospital": "โรงพยาบาลเอกชน",
  "Government hospital": "โรงพยาบาลรัฐ",
  Doctor: "แพทย์",
};
export const primaryTypeLabel = (lang: UiLang | undefined, t: string | null | undefined): string | null =>
  !t ? null : lang === "th" ? (TH_PRIMARY_TYPE[t] ?? null) : t;
