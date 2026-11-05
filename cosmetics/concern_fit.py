"""Does a product actually fit a concern? Name, INCI position and variant rules.

Why this exists (2026-11-05): every concern list and ingredient sub-filter was
being led by the same handful of products. A 26ml acne sheet mask was #1 for
anti-aging, whitening and sensitive at once, a snail gel with trace retinyl
palmitate led /antiaging/retinol, and one sunscreen in two sizes filled two
slots of the same list. Three causes, one rule each here:

1. Concern assignment ignored what the product says it is for. A product whose
   name declares a concern ("Acne", "Bright", "Anti-Wrinkle", "Cica") is only
   ranked for that concern (and, for the oily-skin trio acne/pores/oilcontrol,
   its neighbours). Products whose name declares nothing are assigned from
   ingredient evidence, but only to their strongest concerns, not to all six.
2. Ingredient evidence ignored concentration. An INCI list is ordered by
   concentration down to 1%, after which order is free. The first common
   preservative/chelator marks that "1% line"; an active listed after it is
   counted at reduced weight unless it is one that works at low dose.
3. Ingredient sub-filters matched any substring anywhere in the list.
   "With Vitamin C" now needs vitamin C either named on the product or listed
   above the 1% line; "With Retinol" needs a real retinoid (retinol, retinal,
   HPR) or a retinyl ester the product is actually named for.
"""
from __future__ import annotations
import re

CONCERNS = ("acne", "whitening", "antiaging", "pores", "oilcontrol", "sensitive")

# --- 1. what the product's name says it is for --------------------------------

_NAME_CONCERN = {
    "acne": re.compile(
        r"acne|blemish|pimple|breakout|\bspot\s*(gel|patch|treatment|care|clear)"
        r"|tea\s*tree|salicylic|\bbha\b|สิว(?!เสี้ยน)", re.I),
    "pores": re.compile(r"\bpores?\b|blackhead|whitehead|รูขุมขน|สิวเสี้ยน", re.I),
    "oilcontrol": re.compile(
        r"oil[-\s]?control|oil[-\s]?free|sebum|\bmatt(e|ifying|ify)\b|\boily\b"
        r"|ควบคุมความมัน|หน้ามัน|คุมมัน", re.I),
    "whitening": re.compile(
        r"whiten|\bwhite\b(?!\s*(tea|truffle|flower|clay))|bright|radian|\bglow|\baura\b|dark\s*spot|melasma|pigment"
        r"|tone[-\s]?up|even\s*tone|vit(amin)?\.?\s*-?\s*c\b|arbutin|tranexamic"
        r"|glutathione|ขาว|กระจ่างใส|ฝ้า|จุดด่างดำ", re.I),
    "antiaging": re.compile(
        r"anti[-\s]?(aging|ageing|wrinkle)|wrinkle|\bfirm|\blift|retin(ol|al|oid)"
        r"|bakuchiol|peptide|collagen|\bage\b|youth|elastic|fine\s*line"
        r"|ริ้วรอย|ยกกระชับ|ต่อต้านวัย", re.I),
    "sensitive": re.compile(
        r"sensitive|\bcalm|sooth|\bcica\b|centella|barrier|ceramide|panthenol"
        r"|madecass|hypoallergenic|redness|ผิวแพ้ง่าย|ปลอบประโลม|อ่อนโยน", re.I),
}

# acne / pores / oil control are one skin type seen from three sides — a
# product built for one of them is legitimately ranked for the others.
_OILY_TRIO = {"acne", "pores", "oilcontrol"}


def name_concerns(name: str) -> set[str]:
    n = name or ""
    return {c for c, rx in _NAME_CONCERN.items() if rx.search(n)}


def allowed_concerns(declared: set[str], name: str = "") -> set[str]:
    """Concerns a product may be ranked in, given what its name declares."""
    if not declared:
        out = set(CONCERNS)
    else:
        out = set(declared)
        if declared & _OILY_TRIO:
            out |= _OILY_TRIO
    if is_rinse_off(name):
        out -= (_LEAVE_ON_ONLY - declared)
    return out


# Products that are rinsed or peeled off within a minute. They can carry the
# same actives as a serum, but a wash-off product cannot deliver an anti-aging
# or brightening active the way a leave-on one does, so they are only ranked
# for those concerns when their name says that is what they are for.
_RINSE_OFF = re.compile(
    r"cleans|\bwash\b|face\s*wash|facial\s*wash|\bfoam\b|scrub|peel[-\s]?off"
    r"|wash[-\s]?off|micellar|make\s*up\s*remov|makeup\s*remov|ล้างหน้า|โฟม", re.I)
_LEAVE_ON_ONLY = {"antiaging", "whitening"}


def is_rinse_off(name: str) -> bool:
    return bool(_RINSE_OFF.search(name or ""))


# Supplements sold for immunity, not skin. Ranked for a skin concern only when
# the name also says it is for skin.
_IMMUNE = re.compile(r"immun|\bimu\b|imu[-+]|\bcold\b|\bflu\b|ภูมิคุ้มกัน", re.I)


def is_immune_supplement(name: str) -> bool:
    return bool(_IMMUNE.search(name or ""))


# Nothing a sensitive-skin list should lead with. Matched per INCI entry.
_SENSITIVE_AVOID = re.compile(
    r"^(parfum|fragrance|aroma|perfume|alcohol denat|sd alcohol|benzoyl peroxide"
    r"|adapalene|salicylic acid|glycolic acid|retinol|retinal|menthol"
    r"|melaleuca alternifolia)", re.I)


def irritant_for_sensitive(raw: list[str]) -> bool:
    return any(_SENSITIVE_AVOID.search(_norm(x)) for x in raw)


# --- 2. where the 1% line falls --------------------------------------------------

# Ingredients that are essentially never used above ~1%. The first one in the
# list is the point after which INCI order stops meaning concentration.
_ONE_PCT_MARKERS = re.compile(
    r"^(phenoxyethanol|chlorphenesin|methylparaben|propylparaben|ethylparaben"
    r"|butylparaben|sodium benzoate|potassium sorbate|benzyl alcohol"
    r"|ethylhexylglycerin|disodium edta|tetrasodium edta|trisodium edta|edta"
    r"|xanthan gum|carbomer|parfum|fragrance|perfume|aroma|dmdm hydantoin"
    r"|caprylhydroxamic acid|sodium dehydroacetate|dehydroacetic acid)\b", re.I)


def _norm(s: str) -> str:
    return " ".join((s or "").strip().lower().split())


def one_pct_line(raw: list[str]) -> int:
    """Index of the first ingredient that is used at <=1%.

    With no marker present the list gives no anchor; assume roughly the first
    half is above 1%, which errs on the side of crediting the product.
    """
    for i, x in enumerate(raw):
        if _ONE_PCT_MARKERS.search(_norm(x)):
            return i
    return max(6, len(raw) // 2)


# Actives that do their job well below 1%, so sitting after the 1% line says
# nothing against them.
LOW_DOSE_ACTIVES = {
    "Retinol", "Retinaldehyde", "Adapalene", "Adenosine", "Salicylic Acid",
    "Hyaluronic Acid", "Ceramide NP", "Bakuchiol", "Madecassoside",
    "Asiaticoside", "Palmitoyl Tripeptide-1", "Palmitoyl Tetrapeptide-7",
    "Acetyl Hexapeptide-8", "Copper Tripeptide-1",
}
BELOW_LINE_WEIGHT = 0.5


def position_weight(inci: str, position: "int | None", line: int) -> float:
    if position is None or position < line or inci in LOW_DOSE_ACTIVES:
        return 1.0
    return BELOW_LINE_WEIGHT


# --- 3. ingredient sub-filters ----------------------------------------------------

_RETINOID_STRONG = re.compile(
    r"^(retinol|retinal|retinaldehyde|hydroxypinacolone retinoate|retinyl retinoate"
    r"|granactive retinoid)\b", re.I)
_RETINOID_ESTER = re.compile(r"^retinyl (palmitate|acetate|propionate|linoleate)\b", re.I)
_NAME_RETINOL = re.compile(r"retin(ol|al|oid|oate)|เรตินอล|เรตินัล", re.I)

_VITC = re.compile(
    r"^(l-)?ascorbic acid\b|^(sodium|magnesium|aminopropyl) ascorbyl phosphate"
    r"|^ascorbyl glucoside|^(3-o-)?ethyl ascorbic acid|^ethyl ascorbyl"
    r"|^ascorbyl tetraisopalmitate|^tetrahexyldecyl ascorbate|^sodium ascorbate"
    r"|^ascorbyl methylsilanol", re.I)
_NAME_VITC = re.compile(r"vit(amin)?\.?\s*-?\s*c\b|ascorb|วิตามินซี|\bvc\b", re.I)

_HA = re.compile(r"hyalur", re.I)
_NAME_HA = re.compile(r"hyalur|\bha\b|\bhya\b|ไฮยา|ไฮยาลูรอน", re.I)

_NIAC = re.compile(r"^(niacinamide|nicotinamide)\b", re.I)
_NAME_NIAC = re.compile(r"niacinamide|\bb3\b|ไนอาซินาไมด์", re.I)

_SALICYLIC = re.compile(
    r"^(salicylic acid|betaine salicylate|capryloyl salicylic acid|sodium salicylate)\b", re.I)

_FRAGRANCE = re.compile(r"^(parfum|fragrance|aroma|perfume)\b|\bfragrance\b", re.I)


def _first_index(raw: list[str], rx: re.Pattern) -> "int | None":
    for i, x in enumerate(raw):
        if rx.search(_norm(x)):
            return i
    return None


def ingredient_filters(name: str, raw: list[str]) -> list[str]:
    """Ingredient-based sub-filter slugs this product genuinely qualifies for."""
    if not raw:
        return []
    line = one_pct_line(raw)
    out = []

    def featured(rx: re.Pattern, name_rx: re.Pattern) -> bool:
        i = _first_index(raw, rx)
        if i is None:
            return False
        return bool(name_rx.search(name or "")) or i < line

    if featured(_NIAC, _NAME_NIAC):
        out.append("niacinamide")
    if _first_index(raw, _SALICYLIC) is not None:
        out.append("salicylic-acid")
    if featured(_VITC, _NAME_VITC):
        out.append("vitamin-c")
    if (_first_index(raw, _RETINOID_STRONG) is not None
            or (_first_index(raw, _RETINOID_ESTER) is not None
                and _NAME_RETINOL.search(name or ""))):
        out.append("retinol")
    if featured(_HA, _NAME_HA):
        out.append("hyaluronic-acid")
    if _first_index(raw, _FRAGRANCE) is None:
        out.append("fragrance-free")
    return out


# --- size variants -----------------------------------------------------------------

_SIZE = re.compile(
    r"\d+(?:[.,]\d+)?\s*(ml|g|gm|gr|mg|oz|l|pcs?|pieces?|sheets?|pads?|tablets?|capsules?|softgels?|days?"
    r"|ชิ้น|แผ่น|ซอง|เม็ด|แคปซูล)(?![a-z])"
    r"|\bx\s*\d+\b|\b\d+\s*x\b|\(.*?\)|\[.*?\]"
    r"|\b(sachet|sachets|mini|trial|travel(\s*size)?|tester|refill|pouch|tube|jar"
    r"|bottle|twin\s*pack|pack\s*of|ซอง|หลอด|ขวด)\b",
    re.I)


def variant_key(brand: str, name: str) -> str:
    """Same product sold in different sizes -> same key."""
    n = _SIZE.sub(" ", (name or "").lower())
    n = re.sub(r"[^\w฀-๿]+", " ", n)
    return (brand or "").strip().lower() + "|" + " ".join(n.split())
