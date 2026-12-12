/**
 * The names travellers type that the dataset does not carry.
 *
 * `nha-trang` is stored as 나트랑 / Nha Trang, but half of Korea searches 냐짱; Ho Chi
 * Minh is 호찌민 in the file and 호치민 or 사이공 in the search box; Osaka is found by
 * 간사이. One tap should not depend on which spelling a person happens to know.
 *
 * Search normalises both sides the same way — lower case, no spaces, no middots — so
 * `da nang`, `Da-Nang` and `다낭` all land on the same row.
 */

export function normalize(s: string): string {
  return s.toLowerCase().replace(/[\s·.\-_()]/g, "");
}

export const ALIASES: Record<string, string[]> = {
  "nha-trang": ["나트랑", "냐짱", "나짱", "nhatrang", "nhatrang"],
  "ho-chi-minh-city": ["호치민", "호찌민", "사이공", "saigon", "hcmc", "hochiminh"],
  "kota-kinabalu": ["코타키나발루", "코타", "kotakinabalu", "kk"],
  osaka: ["오사카", "간사이", "kansai"],
  tokyo: ["도쿄", "동경", "tokyo"],
  kyoto: ["교토", "kyoto"],
  fukuoka: ["후쿠오카", "규슈", "fukuoka"],
  "naha-okinawa": ["오키나와", "나하", "okinawa", "naha"],
  sapporo: ["삿포로", "홋카이도", "sapporo", "hokkaido"],
  bali: ["발리", "스미냑", "bali", "seminyak"],
  "bali-seminyak": ["발리", "스미냑", "bali", "seminyak"],
  bangkok: ["방콕", "bangkok"],
  "da-nang": ["다낭", "danang"],
  hanoi: ["하노이", "hanoi"],
  "phu-quoc": ["푸꾸옥", "푸쿡", "phuquoc"],
  phuket: ["푸켓", "phuket"],
  "chiang-mai": ["치앙마이", "chiangmai"],
  cebu: ["세부", "cebu"],
  boracay: ["보라카이", "boracay"],
  singapore: ["싱가포르", "싱가폴", "singapore"],
  "hong-kong": ["홍콩", "hongkong"],
  taipei: ["타이베이", "타이페이", "대만", "taipei", "taiwan"],
  guam: ["괌", "guam"],
  saipan: ["사이판", "saipan"],
  honolulu: ["호놀룰루", "하와이", "honolulu", "hawaii"],
  maui: ["마우이", "maui"],
  "bora-bora": ["보라보라", "borabora"],
  "nadi-fiji": ["피지", "난디", "fiji", "nadi"],
  "palau-koror": ["팔라우", "palau"],
  papeete: ["타히티", "papeete", "tahiti"],
  male: ["몰디브", "말레", "maldives", "male"],
  "kuala-lumpur": ["쿠알라룸푸르", "kl"],
  "langkawi": ["랑카위", "langkawi"],
  "koh-samui": ["코사무이", "kohsamui"],
  "sanya": ["싼야", "하이난", "sanya", "hainan"],
  shanghai: ["상하이", "상해", "shanghai"],
  beijing: ["베이징", "북경", "beijing"],
  "new-york": ["뉴욕", "newyork"],
  "los-angeles": ["로스앤젤레스", "la", "losangeles"],
  "san-francisco": ["샌프란시스코", "sanfrancisco"],
  "las-vegas": ["라스베이거스", "lasvegas"],
  miami: ["마이애미", "miami"],
  vancouver: ["밴쿠버", "vancouver"],
  cancun: ["칸쿤", "cancun"],
  "mexico-city": ["멕시코시티", "mexicocity"],
  "rio-de-janeiro": ["리우", "리우데자네이루", "rio"],
  london: ["런던", "london"],
  paris: ["파리", "paris"],
  rome: ["로마", "rome"],
  milan: ["밀라노", "milan"],
  venice: ["베네치아", "베니스", "venice"],
  barcelona: ["바르셀로나", "barcelona"],
  madrid: ["마드리드", "madrid"],
  lisbon: ["리스본", "lisbon"],
  amsterdam: ["암스테르담", "amsterdam"],
  prague: ["프라하", "prague"],
  vienna: ["빈", "비엔나", "vienna"],
  zurich: ["취리히", "zurich"],
  interlaken: ["인터라켄", "interlaken"],
  santorini: ["산토리니", "santorini"],
  athens: ["아테네", "athens"],
  istanbul: ["이스탄불", "istanbul"],
  dubai: ["두바이", "dubai"],
  "abu-dhabi": ["아부다비", "abudhabi"],
  cairo: ["카이로", "cairo"],
  "cape-town": ["케이프타운", "capetown"],
  marrakech: ["마라케시", "marrakech"],
  sydney: ["시드니", "sydney"],
  melbourne: ["멜버른", "melbourne"],
  auckland: ["오클랜드", "auckland"],
  queenstown: ["퀸스타운", "queenstown"],
  "gold-coast": ["골드코스트", "goldcoast"],
  cairns: ["케언즈", "cairns"],
};

const BY_SLUG = new Map(Object.entries(ALIASES).map(([slug, list]) => [slug, list.map(normalize)]));

/** aliases only matter once there is a word to match */
export function aliasHit(slug: string, needle: string): boolean {
  const list = BY_SLUG.get(slug);
  if (!list) return false;
  return list.some((a) => a.includes(needle));
}
