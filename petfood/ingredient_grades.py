"""Ingredient quality classification.

Returns one of five verdicts, not four. The fifth — ``unknown`` — is the
important one: the previous version ended with ``return "yellow"``, so every
string it did not recognise was published as a *verified mediocre* ingredient.
Combined with a comma-splitter that swallowed marketing prose, that default
pushed ``yellow_count`` above ``green_count`` on most of the catalogue and
690 of 986 products came out grade C. A classifier that cannot recognise a
string must say so, so the grader can decline to publish a grade instead of
inventing a bad one.

``neutral`` is the other addition. Vitamin and mineral premixes make up a third
of a typical ingredient panel and say nothing about quality; counting them as
yellow penalised complete foods for being complete.
"""

from __future__ import annotations

import re

# Verdicts, worst to best. Order matters: a name matching several families is
# resolved to the most serious one.
BLACK, RED, YELLOW, GREEN, NEUTRAL, UNKNOWN = (
    "black", "red", "yellow", "green", "neutral", "unknown",
)

# Leading qualifiers that describe handling, not identity. Stripped for lookup
# so "Organic Dried Sweet Potatoes" resolves the same as "sweet potato".
_QUALIFIERS = (
    "certified humane", "humanely raised", "cage free", "cage-free",
    "free range", "free-range", "grass fed", "grass-fed", "wild caught",
    "wild-caught", "pasture raised", "pasture-raised", "sustainably sourced",
    "human grade", "human-grade", "non-gmo", "non gmo",
    "organic", "fresh", "frozen", "raw", "dried", "dehydrated",
    "deboned", "boneless", "whole", "ground", "chopped", "steamed",
    "air-dried", "air dried", "freeze-dried", "freeze dried", "premium",
    "new zealand", "north atlantic", "ocean", "pacific", "atlantic",
)

# Species that make an animal-derived ingredient "named". AAFCO treats a named
# source as materially better than an anonymous one: "chicken by-product meal"
# is a defined commodity, "meat by-product meal" can be anything.
_SPECIES = (
    "chicken", "turkey", "duck", "goose", "quail", "beef", "bison", "buffalo",
    "lamb", "mutton", "goat", "pork", "boar", "venison", "deer", "elk",
    "rabbit", "kangaroo", "salmon", "tuna", "trout", "herring", "anchovy",
    "sardine", "mackerel", "cod", "haddock", "pollock", "whitefish",
    "menhaden", "catfish", "tilapia", "egg", "lamb", "veal", "ostrich",
)

GREEN_TERMS: set[str] = {
    # Named muscle meat and fish
    "chicken", "chicken breast", "chicken thigh", "turkey", "turkey breast",
    "duck", "goose", "quail", "beef", "bison", "buffalo", "lamb", "mutton",
    "goat", "pork", "boar", "venison", "deer", "elk", "rabbit", "kangaroo",
    "veal", "ostrich", "salmon", "tuna", "trout", "herring", "anchovy",
    "sardine", "mackerel", "cod", "haddock", "pollock", "whitefish",
    "menhaden", "catfish", "tilapia", "chicken broth", "beef broth",
    "bone broth", "turkey broth", "lamb broth", "fish broth",
    # Named meals — concentrated protein from a declared species
    "chicken meal", "turkey meal", "duck meal", "beef meal", "lamb meal",
    "salmon meal", "tuna meal", "herring meal", "whitefish meal",
    "menhaden fish meal", "ocean whitefish meal", "sardine meal",
    "anchovy meal", "trout meal", "pork meal", "venison meal",
    # Organ meat — nutrient dense, correctly declared
    "chicken liver", "beef liver", "lamb liver", "pork liver", "turkey liver",
    "duck liver", "chicken heart", "beef heart", "lamb heart", "turkey heart",
    "chicken gizzard", "turkey gizzard", "beef kidney", "lamb kidney",
    "chicken necks", "chicken livers", "beef tripe", "lamb tripe",
    "green tripe", "lamb lung", "beef lung", "chicken cartilage",
    "lamb cartilage", "beef cartilage", "lamb bone", "chicken bone",
    "beef kidneys", "lamb spleen", "beef spleen", "muscle meat",
    # Eggs
    "egg", "eggs", "whole egg", "whole eggs", "dried egg", "dried egg product",
    "egg product", "egg yolk",
    # Quality carbohydrate and fibre
    "sweet potato", "sweet potatoes", "pumpkin", "butternut squash", "squash",
    "lentil", "lentils", "green lentils", "red lentils", "chickpea",
    "chickpeas", "garbanzo beans", "quinoa", "millet", "amaranth", "buckwheat",
    "chicory root", "inulin", "apple pomace", "beet greens",
    # Fruit and vegetable
    "blueberry", "blueberries", "cranberry", "cranberries", "apple", "apples",
    "carrot", "carrots", "spinach", "kale", "broccoli", "parsley",
    "dandelion greens", "celery", "cucumber", "zucchini", "banana",
    "strawberry", "strawberries", "raspberry", "papaya", "mango",
    # Beneficial fats
    "fish oil", "salmon oil", "herring oil", "menhaden oil", "chicken fat",
    "duck fat", "cod liver oil", "krill oil", "flaxseed", "flaxseeds",
    "flaxseed oil", "chia seed", "chia seeds", "hemp seed",
    # Functional extras
    "green mussel", "green lipped mussel", "new zealand green mussel",
    "kelp", "dried kelp", "spirulina", "chlorella", "turmeric", "ginger",
    "milk thistle", "probiotic", "probiotics", "dried chicory root",
    "montmorillonite clay", "pumpkin seed", "colostrum", "goat milk",
    "arctic char", "rockfish", "ocean rockfish", "mussel", "clam", "oyster",
    "shrimp", "krill", "squid", "octopus", "tomato", "tomatoes", "beet greens",
    "psyllium seed husk", "psyllium husk", "psyllium", "fenugreek",
    "fenugreek seeds", "peanut butter", "sunflower seed", "sesame seed",
    "bacillus coagulans", "dried bacillus coagulans fermentation product",
    "enterococcus faecium", "lactobacillus acidophilus", "yucca schidigera",
    "borage oil", "evening primrose oil", "hydrolyzed collagen", "collagen",
    "fructooligosaccharide", "fructooligosaccharides", "chicory",
    "น้ำมันดอกโบราจ", "คอลลาเจนไฮโดรไลส์", "ฟรุกโตโอลิโกแซคคาไรด์",
    "เมล็ดไซเลี่ยม", "เนื้อและเปลือกของเมล็ดไซเลี่ยม", "ฟักทองบด",
    # Thai
    "ไก่", "เนื้อไก่", "เนื้อไก่สด", "ผงเนื้อไก่", "อกไก่",
    "ปลาแซลมอน", "เนื้อปลาแซลมอน", "น้ำมันปลาแซลมอน",
    "ปลาทูน่า", "เนื้อปลาทูน่า", "ผงปลาทูน่า",
    "ปลาทู", "กุ้ง", "ปลาเนื้อขาว", "ตับวัว", "เนื้อปลาแพนกาเซียส",
    "ปลาซาร์ดีน", "ปลาแมคเคอเรล", "นํ้ามันปลา", "เวย์โปรตีน", "ทูน่าป่น", "ทูน่า", "ปลาอบแห้ง",
    "กรีนบีน", "สวีทโปเตโต้", "มันหวาน", "ผักโขมอบแห้ง", "ผักโขม", "สาหร่ายวากาเมะ",  # whiskas.co.th 2026-11-13
    "เนื้อวัว", "เนื้อแกะ", "เนื้อหมู", "เนื้อเป็ด", "เนื้อไก่งวง",
    "ตับไก่", "ตับวัว", "ตับแกะ", "หัวใจไก่", "ไข่", "ไข่ทั้งฟอง", "ผงไข่",
    "น้ำมันปลา", "น้ำมันไก่", "น้ำมันแซลมอน",
    "มันเทศ", "ฟักทอง", "ถั่วเลนทิล", "ถั่วลูกไก่",
    "บลูเบอร์รี่", "แครนเบอร์รี่", "แอปเปิ้ล", "แครอท",
    "เมล็ดแฟลกซ์", "ปลาเฮอร์ริ่ง", "ปลาแอนโชวี", "สาหร่ายทะเล",
    # Added from the Thonglor Pet Shop panels (2026-09-01). Almost every term
    # below was already understood in one spelling and unknown in another —
    # Thai transliterations of English nutrition terms have no single accepted
    # form, so the dictionary has to carry the variants that retailers and
    # manufacturers actually print.
    "แซลมอน", "ปลาแซลมอนป่น", "เนื้อปลา", "ปลาป่น",
    "ไตสุกร", "ไตและตับสุกร", "ตับสุกร", "เนื้อสุกรและสัตว์ปีก",
    "ตับสุกรและสัตว์ปีก", "ตับสัตว์ปีก", "หัวใจ", "กึ๋น",
    "นมแพะผง", "นมแพะ",
    "สารสกัดจากหอยแมลงภู่นิวซีแลนด์", "หอยแมลงภู่นิวซีแลนด์",
    "เนื้อและเปลือกเมล็ดไซเลียม", "เมล็ดไซเลียม",
    "ฟรุกโต-โอลิโก-แซคคาไรด์", "ฟรุคโตโอลิโกแซคคาไรด์",
    "ฟรุกโตโอลิโกแซคคาไรด์", "โอลิโกแซคคาไรด์",
    # apac.orijenpetfoods.com panels (2026-11-13)
    "hake", "pilchard", "flounder", "sole", "blue whiting", "green mussels", "new zealand green mussels", "pinto beans", "navy beans", "pears", "turnip greens", "saskatoon berries", "burdock root", "marshmallow root", "rosehips", "rosehip", "lavender",
    # solidgoldthailand.com panels (2026-11-13), mirroring the English grades
    "พลาสมาจากสุกร", "บลูเบอร์รี", "แครนเบอร์รี", "รากชิโครีแห้ง", "แคร์รอต", "มะเขือเทศอบแห้ง", "แกะป่น", "นกกระทา", "ครินัว", "เมล็ดเชีย", "ขมิ้นชัน", "ถั่วหัวช้าง", "พาสลีย์", "ผักชีฝรั่ง", "ผักกาดหอม", "หัวผักกาด", "สลัดน้ำ", "ปวยเล้ง", "บล็อกโคลี่", "สเปียร์มินต์", "โหระพา", "สาหร่ายเคลป์แห้ง", "ฟลุคโตโอลิโกเซคคาไรด์",
    # tasteofthewildthailand.com distributor text (2026-11-13), mirroring English grades
    "มะเขือเทศ", "ราสเบอร์รี่", "ราสเบอรร์รี่", "ราสเบอรี่", "เนื้อกวางย่าง", "รากชิกโครีแห้ง", "รากชิโคลีแห้ง", "รากชิคอรี่", "รากชิเคอรี่แห้ง", "เป็ดป่น", "ปลาเทราท์",
    # Buzz retailer text, lotuss.com (2026-11-13), mirroring English grades
    "บร็อคโคลีแห้ง", "บร็อคโคลี่แห้ง", "ชิคอรีแห้ง", "ชิโครีแห้ง", "ชิคอรี่แห้ง", "แอนตาร์กติกคริลแห้ง", "แอนตาร์คติคคริลแห้ง", "แอนตาร์คติกคริลแห้ง", "ปลาแฮร์ริงป่น", "ปลาแฮร์ริ่งป่น", "น้ำมันดอกอีฟนิ่งพริมโรส",
    # SmartHeart banners, pcgshoponline.com (2026-11-16) — spelling variants of terms already graded
    "flax seed", "flax seeds", "เมล็ดแฟล็กซ์", "seaweed", "สาหร่ายผง", "carrot meal", "krill meal", "คริลล์ป่น", "fructo-oligosaccharides", "fructo-oligosaccharide", "galacto-oligosaccharides", "galactooligosaccharides", "ฟรุกโต-โอลิโกแซ็กคาไรด์", "ฟรุกโต-โอลิโกแซกคาไรด์", "แมนแนน-โอลิโกแซ็กคาไรด์", "yucca extract", "yucca extract powder", "คอลลาเจน",
    # SmartHeart banners part 2 (2026-11-16); label typos kept as printed
    "alfafa", "galacto-oligosaccharide", "yucca shidigera extracts powder", "yucca shidigera extracts", "seaweed meal", "rosemary", "kelp meal", "mannan-oligosaccharides",
    # kanivapetfood.com Thai lists (2026-11-17)
    "น้ำมันดอกอีฟนิ่งพรีมโรส",
    # kanivapetfood.com (2026-11-17), mirroring existing grades
    "tallow", "น้ำมันอีฟนิ่งพริมโรส", "ล็อบสเตอร์", "หอยเชลล์", "ปลาโอแห้ง",
}

YELLOW_TERMS: set[str] = {
    # Grains and starches — usable energy, not quality protein
    "rice", "brown rice", "white rice", "brewers rice", "rice flour",
    "rice bran", "ground rice", "corn", "maize", "ground corn",
    "whole grain corn", "corn starch", "wheat", "whole wheat", "wheat flour",
    "wheat middlings", "wheat bran", "oat", "oats", "oatmeal", "oat groats",
    "barley", "pearled barley", "sorghum", "rye", "triticale",
    "potato", "potatoes", "potato starch", "dried potatoes", "tapioca",
    "tapioca starch", "cassava", "pea starch", "pea flour", "pea protein",
    "pea fiber", "pea fibre", "peas", "pea", "field peas", "yellow peas",
    "green peas", "split peas", "legumes", "soybean", "soybeans", "soy",
    "soybean meal", "soy protein", "soy protein isolate", "soy flour",
    "corn germ meal", "distillers dried grains",
    # Fibre and bulking
    "beet pulp", "dried beet pulp", "cellulose", "powdered cellulose",
    "tomato pomace", "citrus pulp", "peanut hulls", "oat hulls", "soybean hulls",
    # Plant oils — fine, but not the omega-3 sources above
    "canola oil", "sunflower oil", "safflower oil", "soybean oil",
    "corn oil", "coconut oil", "palm oil", "olive oil", "coconut meal",
    # Gums, thickeners, texture agents
    "carrageenan", "guar gum", "xanthan gum", "locust bean gum", "agar agar",
    "agar", "gelatin", "sodium tripolyphosphate", "cassia gum",
    # Salt and simple palatants
    "salt", "sodium chloride", "natural flavor", "natural flavour",
    "natural flavors", "natural flavours", "yeast", "brewers yeast",
    "dried yeast", "yeast extract", "yeast culture", "lecithin",
    "soy lecithin", "molasses", "sugar", "caramel", "corn syrup",
    "dried whey", "whey", "milk", "dried milk", "cheese powder",
    "flavor", "flavour", "flavors", "flavours", "natural flavor (yeast)",
    "vegetable broth", "vegetable stock", "coconut glycerin", "glycerin",
    "vegetable glycerin", "cane molasses", "dried plain beet pulp",
    "plant fiber", "plant fibre", "vegetable fiber",
    "เยื่อหัวบีท", "เยื่อใยจากพืช", "กลีเซอรีน", "น้ำซุปผัก",
    # Thai
    "ข้าว", "ข้าวขาว", "ข้าวกล้อง", "ข้าวต้ม", "แป้งข้าว", "ปลายข้าว",
    "ข้าวโพด", "แป้งข้าวโพด", "ข้าวสาลี", "แป้งสาลี", "กลูเทนข้าวสาลี",
    "กลูเตนข้าวสาลี", "รำข้าว", "รำข้าวสาลี",
    "มันสำปะหลัง", "แป้งมันสำปะหลัง", "มันฝรั่ง", "แป้งมันฝรั่ง",
    "ถั่วลันเตา", "โปรตีนถั่วลันเตา", "ถั่วเหลือง", "โปรตีนถั่วเหลือง",
    "กากถั่วเหลือง", "น้ำมันดอกทานตะวัน", "น้ำมันคาโนลา", "น้ำมันมะพร้าว",
    "น้ำมันปาล์ม", "กากน้ำตาล", "น้ำตาล", "เซลลูโลส", "ผงเซลลูโลส",
    "เกลือ", "โซเดียมคลอไรด์", "ยีสต์", "คาราจีแนน", "เจลาติน",
    "กากบีท", "แป้ง", "ข้าวโอ๊ต", "ข้าวบาร์เลย์", "เลซิติน",
    # Added from the Thonglor Pet Shop panels (2026-09-01).
    # Named animal fat: declared species, but it is fat, not protein.
    "ไขมันสุกร", "ไขมันหมู", "ไขมันจากนม", "ไขมันไก่",
    # Plant oil spelling variants
    "น้ำมันเมล็ดทานตะวัน", "น้ำมันเมล็ดดอกทานตะวัน", "น้ำมันจากดอกทานตะวัน",
    "น้ำมันถั่วเหลือง", "น้ำมันรำข้าว",
    # Chicory pulp is bulking fibre, same role as the beet pulp above
    "เยื่อหัวชิโครี่", "เนื้อจากต้นชิโครี่", "ชิโครี่",
    # Sugars, starch fillers and texture
    "มอลโตเด็กซ์ตริน", "เด็กซ์โตรส", "ผงเยลลี่", "เยลลี่", "คาราเมล",
    "กัวร์กัม", "แซนแธน", "แซนแทนกัม", "คาร์ราจิแนน", "คาร็อบกัม",
    "ยางจากต้นอบเชย", "สารเพิ่มความหนืด", "เคซีเนท", "โซเดียมเคซีเนท",
    # Generic plant/grain terms — recognised, but they declare nothing specific
    "ธัญพืช", "ผลิตภัณฑ์จากพืช", "สารสกัดโปรตีนจากพืช", "ผงมะเขือเทศ",
    # Palatants
    "รสชาติจากธรรมชาติ", "รสธรรมชาติ", "รสหมู", "รสไก่", "รสเนื้อ",
    # Hydrolysed liver/meat palatants: species group is declared, so not red,
    # but this is a flavour coating rather than a protein source.
    "เนื้อสัตว์ปีกไฮโดรไลส์", "ตับสัตว์ปีกไฮโดรไลส์", "ตับสัตว์ปีกไฮโดรไลซ์",
    "สัตว์ปีกป่นไฮโดรไลส์", "วิตามินสัตว์ปีกป่นไฮโดรไลส์",
    # whiskas.co.th panels (2026-11-13)
    "เจลลี่ผง", "รำสกัดน้ำมัน", "พลาสมาผง", "ซูริมิ", "ปูอัด", "นมผง",
    "กลูเตนข้าวสาลี", "สารเพิ่มความข้น", "แป้งมันสำปะหลังดัดแปร",
    "ผงโบนิโตะ", "ผงโนบิโตะ", "เจลลีผง", "เยื่อบีท", "เยื่อใยจากหัวบีท",
    "บริวเวอร์ไรซ์", "มะเขือเทศผง", "กัมกัวร์", "ข้าวสาลีเมล็ด", "โปรตีนถั่ว", "ชิคโครี่",
    # solidgoldthailand.com panels (2026-11-13), mirroring the English grades
    "ถั่วพี", "โปรตีนจากถั่วพี", "กัวกัม", "โลคัสบีนกัม", "ใยถั่ว", "ถั่ว", "น้ำมันคาโนล่า", "นํ้ามันคาโนลา", "น้ำมันคาโนลา", "น้ำมันอัลมอนด์", "น้ำมันงา", "สารปรุงแต่งธรรมชาติ", "สารปรุงแต่งจากสุกร", "ปลาทะเล",
    # Maxima label photos (2026-11-13)
    "palm stearine", "palm stearin",
    # tasteofthewildthailand.com distributor text (2026-11-13), mirroring English grades
    "กากมะเขือเทศ", "โทเมโท้ โพเมซ",
    # Iconic / Ostech label photos (2026-11-13)
    "ปาล์มสเตียริน", "ไขมันวัว", "รำละเอียด", "imitation crab meat", "imitation crab", "thickening agents", "thickener",
    # Buzz retailer text, lotuss.com (2026-11-13), mirroring English grades
    "บีทพัลพ์แห้ง", "บีทพัลพ์", "นํ้ามันเมล็ดทานตะวัน", "บรีเวอร์ยีสแห้ง", "ยีสแห้ง", "ยีสไฮโดรไลซ์", "บริเวอร์", "ไซเลียม ซีดส์ ฮัสค์", "กลูเทนข้าวโพล",
    # pedigree.co.th panels (2026-11-16)
    "กัม", "ผักอบแห้ง", "รำสกัดนำมัน", "ซอร์บิทอล", "ผงพลาสมาจากวัวและแกะ", "ปอดแกะ", "กลีเซอรอล", "มอลต์", "แป้ง", "กลูเทน", "แป้งมันสำปะหลง", "แป้งมนสำปะหลัง", "ตับสัตว์ปีกที่ผ่านกระบวนการย่อย", "เกลือเสริมไอโอดีน", "เกลือเสริไอโอดีน", "เกลือไอโอดีน",
    # SmartHeart banners, pcgshoponline.com (2026-11-16) — spelling variants of terms already graded
    "gelling agent", "gelling agents", "modified starch", "gum", "vegetable protein", "vegetable proteins", "cheese", "สารปรุงแต่งกลิ่น", "กากใยจากพืช",
    # SmartHeart banners part 2 (2026-11-16); label typos kept as printed
    "smoked sausage",
    # kanivapetfood.com Thai lists (2026-11-17)
    "น้ำมันคาโนลา", "ไซเลียม ซีด ฮัสค์",
    # kanivapetfood.com (2026-11-17), mirroring existing grades
    "sun flower oil", "soy bean meal", "bonito powder", "โซเดียมอัลจิเนต", "เนื้อเลาโครงแกะ",
}

# Recognised, but carries no quality signal either way. Excluded from the
# ratio entirely rather than counted as a mediocre ingredient.
NEUTRAL_TERMS: set[str] = {
    "water", "water sufficient for processing", "moisture",
    "vitamins", "minerals", "trace minerals", "vitamin premix",
    "mineral premix", "vitamin supplement", "mineral supplement",
    "taurine", "l-carnitine", "dl-methionine", "l-lysine", "lysine",
    "methionine", "l-threonine", "threonine", "tryptophan", "l-tryptophan",
    "arginine", "glycine", "glutamine", "glucosamine",
    "glucosamine hydrochloride", "chondroitin", "chondroitin sulfate",
    "choline chloride", "citric acid", "lactic acid", "phosphoric acid",
    "mixed tocopherols", "tocopherols", "rosemary extract", "green tea extract",
    "ascorbic acid", "calcium carbonate", "calcium sulfate",
    "dicalcium phosphate", "tricalcium phosphate", "monocalcium phosphate",
    "dipotassium phosphate", "potassium chloride", "potassium citrate",
    "magnesium sulfate", "magnesium sulphate", "magnesium oxide",
    "magnesium proteinate", "sodium bicarbonate", "ferrous sulfate",
    "iron oxide", "zinc oxide", "zinc sulfate", "zinc proteinate",
    "copper sulfate", "copper proteinate", "manganese sulfate",
    "manganous oxide", "manganese proteinate", "calcium iodate",
    "potassium iodide", "sodium selenite", "selenium yeast",
    "zinc amino acid complex", "iron amino acid complex",
    "copper amino acid complex", "manganese amino acid complex",
    "cobalt amino acid complex", "calcium pantothenate", "d-calcium pantothenate",
    "thiamine mononitrate", "thiamine hydrochloride", "riboflavin",
    "riboflavin supplement", "pyridoxine hydrochloride", "niacin",
    "niacin supplement", "folic acid", "biotin", "inositol",
    "vitamin a supplement", "vitamin b12 supplement", "vitamin d3 supplement",
    "vitamin e supplement", "vitamin k", "menadione sodium bisulfite complex",
    "beta-carotene", "l-ascorbyl-2-polyphosphate", "preservative",
    "clinoptilolite", "zeolite", "sodium tripolyphosphate",
    "ไคลน็อพทิโลไลท์", "สารถนอมคุณภาพอาหารสัตว์", "สารกันบูด",
    "แร่ธาตุ", "วิตามิน", "น้ำ", "ทอรีน", "แอล-คาร์นิทีน", "กรดซิตริก",
    "แคลเซียมคาร์บอเนต", "กรดโฟลิก", "ไบโอติน", "ไนอาซิน",
    # Added from the Thonglor Pet Shop panels (2026-09-01).
    # Lutein source, added as a nutrient — recognised, no quality signal.
    "สารสกัดจากดอกดาวเรือง", "ดอกดาวเรืองป่น", "ดอกดาวเรือง",
    "สารปรุงแต่งอาหารสัตว์", "สารปรุงแต่งอาหารสัตว์ (ไคลน็อพทิโลไลท์)",
    # Vitamins
    "วิตามิน อี", "วิตามินอี", "วิตามินบี", "วิตามินซี", "วิตามินเอ",
    "วิตามินดี", "แคโรทีน", "เบต้าแคโรทีน", "โคลีนคลอไรด์",
    "แคลเซียมแพนโทธีเนต", "ไพริดอกซินไฮโดรคลอไรด์", "ไรโบฟลาวิน",
    "ไทอามีน", "อาหารเสริมวิตามิน", "แร่ธาตุวิตามิน",
    # Minerals
    "แคลเซียม", "โมโนแคลเซียมฟอสเฟต", "ไดแคลเซียมฟอสเฟต",
    "โพแทสเซียมคลอไรด์", "โพแทสเซียมซิเตรต", "โซเดียมไบซัลเฟต",
    "โซเดียม ไบซัลเฟต", "โซเดียมอะลูมิโนซิลิเคต", "สังกะสีออกไซด์",
    "แมงกานีสออกไซด์", "เฟอร์รัสซัลเฟต", "ซิงค์ออกไซด์",
    # Amino acids and joint/functional supplements
    "กรดอะมิโน", "กลูโคซามีน", "กลูโคซามีนจากการหมัก", "คอนดรอยติน",
    "แอลคาร์นิทีน", "กรดแลคติค", "เลซิทิน", "ขิง",
    "กระดูกอ่อนสุกรไฮโดรไลส์", "กระดูกอ่อนสุกรไฮโดรไลซ์",
    "เปลือกกุ้งและปูไฮโดรไลส์", "เปลือกกุ้งและปูไฮโดรไลซ์",
    # Emulsifiers and preservation
    "กรดไขมันชนิดโมโนกรีเซอไรด์และไดกรีเซอไรด์",
    "โมโนและไดกลีเซอร์ไรด์", "โทโคฟีรอลผสม", "สารสกัดจากโรสแมรี่",
    # whiskas.co.th panels (2026-11-13)
    "ใยอาหาร", "โคลอสตรุ้ม", "โคลอสตรุม", "สารสกัดจากชาเขียว", "อินนูลิน", "ฟรุกโตโอลิโกแซคคาไรด์", "สารสกัดจากยัคคา", "น้ำ", "น้ำเกรวี่", "กลูโคซามีน", "คอนดรอยติน", "คอลลาเจนไก่ไฮโดรไลเซท", "กรดอะมิโน", "สารเพิ่มความหนืด", "วัตถุเจือปนอาหาร", "อินูลิน", "นมน้ำเหลือง", "คอลอสตุ้ม", "คอลอสตรัม", "กรดอินทรีย์",
    # apac.orijenpetfoods.com panels (2026-11-13)
    "algae", "miscanthus grass",
    # solidgoldthailand.com panels (2026-11-13), mirroring the English grades
    "เบต้าเคโรทีน", "สารสกัดจากโรสแมรี", "สารสกัดโรสแมรี", "โคลีน คลอไรด์", "ซัลเฟต",
    # Maxima label photos (2026-11-13)
    "enzyme", "enzymes", "e.g.m", "m.o.s", "m.o.s.", "esterified glucomannan", "mannanoligosaccharide", "mannan oligosaccharide", "cholatine", "chodrotin",
    # Iconic / Ostech label photos (2026-11-13)
    "โอลิโกแซ็กคาไรด์", "โอลิโกแซคคาไรด์", "เอนไซม์", "สารปรุงแต่งอาหาร", "gel", "l-carnitine-l- tartrate", "l-carnitine-l-tartrate",
    # Buzz retailer text, lotuss.com (2026-11-13), mirroring English grades
    "แคลเซียมแอสคอร์เบต", "ธาตุเหล็ก", "สมุนไพรแห้ง", "สารสกัดควิลราคา ซาโปนาเรีย", "อิมัลซิฟายเออร์", "mos",
    # pedigree.co.th panels (2026-11-16)
    "เจล", "ซิตริกแอซิด", "เส้นใย", "ดอกดาวเรืองอบแห้งปั่น", "สารถนอมอาหาร", "สารถนอมคุณภาพอาหาร",
    # SmartHeart banners, pcgshoponline.com (2026-11-16)
    "vitamins and minerals", "minerals and vitamins", "antioxidants", "antioxidant", "natural antioxidants",
    # SmartHeart banners, pcgshoponline.com (2026-11-16) — spelling variants of terms already graded
    "zinc chelate", "zinc organic", "dietary fiber", "dietary fibre", "natural fiber", "sodium bisulfate", "microalgae powder", "dha powder", "แคลเซียมซัลเฟส", "สารสกัดยักคา", "conjugated linoleic acid", "คอนจูเกตเต็ด ไลโนเลอิก แอซิด", "แซ็กคาโรไมเซส เซอรีวิซิอี เฟอร์เมนเตต",
    # SmartHeart banners part 2 (2026-11-16); label typos kept as printed
    "duetary fiber", "สารสกัดชาเขียว", "ไกลซีน", "อาร์จินีน", "ทริปโตเฟน", "beta-glucan",
    # kanivapetfood.com Thai lists (2026-11-17)
    "กระดูกอ่อนปลาฉลามผง", "สารสกัดจากควิลราจา ซาโปนาเรีย", "ควิลราจา ซาโปนาเรีย", "สารสกัดโรสแมรี่", "แมงกานีส", "แมงกานีส อะมิโนแอซิด คอมเพล็กซ์", "คอปเปอร์ อะมิโนแอซิด คอมเพล็กซ์",
    # kanivapetfood.com (2026-11-17), mirroring existing grades
    "hydrated sodium calcium aluminum silicate and esterified glucomannan", "shark cartilage powder", "l-tyrosine", "algae powder", "zinc-l-selenomethionine complex", "quillaja saponaria extract", "quillaja saponaria powder", "glyceryl polyethyleneglycol ricinoleate", "marigold extract", "ผงสกัดยัคคา", "ชาเขียวผง",
}

RED_TERMS: set[str] = {
    # Anonymous animal material — species undeclared
    "meat by-product", "meat by-products", "meat by-product meal",
    "animal by-product", "animal by-products", "animal by-product meal",
    "poultry by-product", "poultry by-products", "poultry by-product meal",
    "by-product meal", "by-product meals", "by-products", "by-product",
    "meat and bone meal", "meat meal", "bone meal", "animal digest",
    "animal fat", "poultry fat", "poultry meal", "poultry",
    "fish meal", "fish by-product", "blood meal", "feather meal",
    "hydrolyzed poultry by-products", "liver digest",
    # Cheap protein boosters and low-value fillers
    "corn gluten meal", "corn gluten", "wheat gluten", "rice gluten",
    "vegetable oil", "vegetable fat", "generic fat",
    "brewers dried grains", "peanut hull",
    # Added sugar and artificial palatants
    "artificial flavor", "artificial flavour", "artificial flavors",
    "sugar syrup", "high fructose corn syrup", "propylene glycol",
    "sodium hexametaphosphate",
    # Thai
    "ผลพลอยได้จากสัตว์ปีก", "ผลพลอยได้จากเนื้อสัตว์", "ผลพลอยได้จากสุกร",
    "ผลิตภัณฑ์พลอยได้จากสัตว์ปีก", "ผลิตภัณฑ์พลอยได้จากเนื้อสัตว์",
    "ไขมันสัตว์", "น้ำมันพืช", "อาหารสัตว์บด", "แป้งเนื้อสัตว์",
    "กลูเตนข้าวโพด", "ผงเลือด", "ผงกระดูก", "กลิ่นสังเคราะห์",
    # Added from the Thonglor Pet Shop panels (2026-09-01). These are the Thai
    # forms of the classic undeclared-origin terms — the exact wording a label
    # uses when it does not want to say which animal, or which oil. They are
    # the single most useful thing this dictionary can catch, because a bag
    # advertised as "real chicken" whose panel says only "meat and animal
    # products" is precisely the claim/panel mismatch worth surfacing.
    "เนื้อสัตว์และผลิตภัณฑ์จากสัตว์", "ผลิตภัณฑ์จากสัตว์",
    "เนื้อสัตว์และผลพลอยได้จากสัตว์", "น้ำมันและไขมัน",
    "ไขมันและน้ำมัน", "โปรตีนจากสัตว์ไฮโดรไลส์", "โปรตีนจากสัตว์",
    # Hydrolysed poultry feather — the same low-value keratin protein as the
    # "feather meal" already listed in English above.
    "สารสกัดจากขนสัตว์ปีกไฮโดรไลส์", "ขนสัตว์ปีกไฮโดรไลส์", "ขนสัตว์ป่น",
    # solidgoldthailand.com panels (2026-11-13), mirroring the English grades
    "พลาสมาจากสัตว์", "เซลล์เม็ดเลือดสเปรย์ดราย",
    # Maxima label photos (2026-11-13)
    "digested animal protein",
    # Iconic / Ostech label photos (2026-11-13)
    "เนื้อและกระดูกป่น",
    # Buzz retailer text, lotuss.com (2026-11-13), mirroring English grades
    "เนื้อสัตว์ปีกป่น", "สัตว์ปีกป่น",
    # pedigree.co.th panels (2026-11-16)
    "ไขมันจากสัตว์ปีก", "โปรปิลีนไกลคอล",
    # SmartHeart banners, pcgshoponline.com (2026-11-16) — spelling variants of terms already graded
    "โปรตีนสัตว์ปีกไฮโดรไลซ์",
}

BLACK_TERMS: set[str] = {
    "bha", "bht", "butylated hydroxyanisole", "butylated hydroxytoluene",
    "ethoxyquin", "propyl gallate", "tbhq", "tertiary butylhydroquinone",
    "artificial color", "artificial colour", "artificial colors",
    "artificial colours", "added color", "titanium dioxide",
    "fd&c red 40", "fd&c yellow 5", "fd&c yellow 6", "fd&c blue 1",
    "fd&c blue 2", "red 40", "yellow 5", "yellow 6", "blue 1", "blue 2",
    "sodium nitrite", "sodium nitrate", "potassium sorbate",
    "sodium metabisulfite", "menadione",
    "บีเอชเอ", "บีเอชที", "อีทอกซีควิน", "สีสังเคราะห์", "โซเดียมไนไตรต์",
    # pedigree.co.th panels (2026-11-16)
    "สรผสมอาหาร", "โซเดียมไน",  # last word cut off on one pedigree.co.th page: sodium nitrite
}

# Regex families, applied after exact lookup. Ordered worst-first.
_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    # Thai label forms (whiskas.co.th, 2026-11-13). These must resolve before
    # the containment fallback below, which does plain substring matching for
    # Thai (no word breaks): "ผลพลอยได้จากไก่" contains "ไก่" and would come
    # out green, "สารปรุงแต่งรสปลาทูน่า" contains "ปลาทูน่า" likewise.
    (re.compile(r"^โซเดีย[มว]ไนไ[ตท]ร[ตท]์"), BLACK),
    (re.compile(r"^เมนาไดโอน"), BLACK),  # menadione (synthetic K3), black in English; its "(วิตามิน K)" must not make it neutral          # sodium nitrite, all three spellings seen
    (re.compile(r"^(สีผสมอาหาร|สารปรุงแต่งสี|สารแต่งสี).*จากธรรมชาติ"), YELLOW),  # natural colouring
    (re.compile(r"^(สีผสมอาหาร|สารปรุงแต่งสี|สารแต่งสี)"), BLACK),  # unnamed colouring = "added color"
    (re.compile(r"^ผลพลอยได้จาก(สัตว|เนื้อสัตว์|สุกร|ปลา$)"), RED),     # undeclared species; สุกร was already red in RED_TERMS     # undeclared species
    (re.compile(r"^ผลพลอยได้จาก"), YELLOW),                    # declared: ไก่, ปลาทู, ปลาซาร์ดีน…
    (re.compile(r"^ขนสัตว์ปีก.*ไฮโดรไล"), RED),                 # hydrolysed feather
    (re.compile(r"^แอนิมอลไฮโดรไล|^แอนิมอลไดเจสท์|^แอนนิมอลไดเจสต์|^แอนิมอลไดเจสต์|^สัตว์ปีกผ่านกระบวนการย่อย|^น้ำมันสัตว์ปีก"), RED),  # "animal/poultry digest", unnamed fat
    (re.compile(r"^(สารปรุงแต่ง(กลิ่น)?รส|สารแต่งรส|สารเพิ่มรสชาติ|กลิ่นรส|ชิคเก้นไดเจสต์)"), YELLOW),  # "flavor", named digest
    (re.compile(r"^(เครื่องใน|โครง|เนื้อเลาะโครง|หนัง)(ไก่|ปลา|วัว|สัตว์ปีก)"), YELLOW),  # named offal/frames/skin
    (re.compile(r"(ซัลเฟต|โปรตีนเนต|ไอโอเดต|ซิลีเนียม|เซเลไนต์)$|^ไทอามีน|^กรดโฟลิ|^ไรโบเฟลวิน|แพนโทธ[ีิ]เนต$"
                r"|^(ดี)?แอล-|เมไทโอนีน$|เมทไธไอนิน$|^ผลิตภัณฑ์(ที่ได้จากการ)?หมัก"), NEUTRAL),
    (re.compile(r"^(เนื้อ)?ปลาทะเลป่น"), RED),  # "ocean fish meal": unnamed fish meal, red in English too
    # Thai transliterations of premix salts, vitamins and probiotics — the tail of every
    # imported label. Unanchored on purpose: "อาหารเสริมวิตามินอี", "ไอรอน โปรตีเนท".
    (re.compile(r"วิตามิน|อาหารเสริม|โปรตีเนท|โปรติเนส|โปรตีนท$|ไอโอไดด์|ออกไซด์|ซีเลไนท์|เซเลไนต์"
                r"|แอสคอร์บิก|ไนอาซ|ไนอะซ|แพนโท|ไธอามีน|โมโนไนเตรท|โคไลน์|แลคโตบาซิ|ไบไฟโด|เอ็นเทอโรค"
                r"|แซคคาโร|แอสเพอร์จิ|ฟิลัส|เฟอร์เม็น|ยัคค่า|ซิดิเจร่า|ชิดิเจร่า|^โทโคฟีรอล"
                r"|^เหล็ก$|^โปรตีน(เหล็ก|สังกะสี|คอปเปอร์|แมงกานีส|อีเสริม)|^ซิงค์"), NEUTRAL),
    (re.compile(r"^แต่ง(กลิ่น)?(รส)?"), YELLOW),
    (re.compile(r"^ขน(ไก่|สัตว์ปีก|เป็ด)"), RED),  # feather meal; "ไก่" alone would read it as chicken
    (re.compile(r"^(ไขมัน|น้ำมัน)(จาก)?ไก่"), YELLOW),  # chicken fat/oil; "ไก่" alone would read it as chicken
    (re.compile(r"คลอไรด์$|^โอลิโกแซ|ชีเลต$|โปรทีเนท$|ไอโอเดท$|^โพรไบโอติก|^สารสกัดยัค|^ยัคคา"), NEUTRAL),  # chicken fat; "ไก่" alone would read it as chicken  # "แต่งกลิ่นรสธรรมชาติ" = natural flavour
    (re.compile(r"^วิตามิน|^แร่ธาตุ|ฟอสเฟต$|ไฮโดรคลอไรด์$|^สารต้านอนุมูลอิสระ|^สารถนอม|^สารกันเสีย"
                r"|^สารให้ความคงตัว|^ใยอาหาร|^กรดอ|^แบคทีเรีย|^บาซิล|^กลีเซอ[รร]?[ิอ]?[ลร]โมโนสเตีย"), NEUTRAL),
    (re.compile(r"\b(bha|bht|ethoxyquin|tbhq|propyl gallate)\b"), BLACK),
    (re.compile(r"\bartificial\s+(color|colour|flavor|flavour)"), BLACK),
    (re.compile(r"\bfd&c\b|\b(red|yellow|blue)\s*(40|5|6|1|2)\b"), BLACK),
    (re.compile(r"\bsodium\s+nitr(ite|ate)\b"), BLACK),
    # Vitamins and minerals before anything else can claim them, so
    # "iron amino acid complex" is not read as a protein source.
    # "Food Coloring" = the Thai "สีผสมอาหาร" / English "added color": black, unless natural.
    (re.compile(r"\bnatural\b.*\bcolou?r"), YELLOW),
    (re.compile(r"\bcolou?ring\b|\bfood colou?rs?\b"), BLACK),
    (re.compile(r"\bflavou?rs?\b|\bflavou?ring\b"), YELLOW),  # a flavour is not the meat it is named after
    (re.compile(r"\bvitamin\b|\bsupplement\b|\bamino acid complex\b"
                r"|\bproteinate\b|\bsulfate\b|\bsulphate\b|\bphosphate\b"
                r"|\bchloride\b|\bcarbonate\b|\boxide\b|\bselenite\b"
                r"|\biodate\b|\btocopherol"), NEUTRAL),
    (re.compile(r"\bpreservative\b|\bpremix\b"), NEUTRAL),
    # EU feed-additive notation on Royal Canin panels: "E1 (Iron): 49 mg".
    (re.compile(r"^e\d+\b|\b\d+\s?(mg|iu|mcg|g)/?(kg)?\b"), NEUTRAL),
    (re.compile(r"\bgluten meal\b|\bgluten\b"), RED),
    (re.compile(r"\bmeat and bone meal\b|\bbone meal\b|\bblood meal\b"
                r"|\bfeather meal\b|\banimal digest\b"), RED),
    (re.compile(r"\bfish meal\b"), RED),
    (re.compile(r"\bmeal\b"), None),      # resolved by _classify_meal
    (re.compile(r"by-?\s?products?\b"), None),  # resolved by _named_byproduct
    (re.compile(r"\bderivatives?\b"), None),    # EU wording for by-products
]

_WS = re.compile(r"\s+")
_PAREN = re.compile(r"\s*\([^)]*\)")
_NONWORD_EDGE = re.compile(r"^[^\w฀-๿]+|[^\w฀-๿%]+$")


def normalize(name: str) -> str:
    """Lowercase, drop parentheticals and edge punctuation, strip qualifiers."""
    # PDF/Word Thai often types SARA AM as NIKHAHIT + SARA AA ("สํา" vs "สำ"),
    # and drops the MAI THO in "น้ำ" ("น้ามัน"); both look identical on screen.
    n = name.replace("ํา", "ำ").replace("น้ามัน", "น้ำมัน")
    n = _PAREN.sub("", n.lower())
    n = _NONWORD_EDGE.sub("", n)
    n = _WS.sub(" ", n).strip()
    # G.A.P. Step 2 Chicken -> chicken  (Global Animal Partnership welfare tier)
    n = re.sub(r"^g\.?a\.?p\.?\s*step\s*\d+\s*", "", n)
    changed = True
    while changed:
        changed = False
        for q in _QUALIFIERS:
            if n.startswith(q + " "):
                n = n[len(q) + 1:].strip()
                changed = True
    return n


def _has_species(n: str) -> bool:
    return any(re.search(rf"\b{re.escape(s)}\b", n) for s in _SPECIES)


def _classify_meal(n: str) -> str:
    """"X meal" is only as good as the X. Named species, good; anonymous, bad."""
    if "by-product" in n or "by product" in n or "byproduct" in n:
        return _named_byproduct(n)
    if _has_species(n):
        return GREEN
    if re.search(r"\b(poultry|meat|animal|fish|marine)\b", n):
        return RED
    if re.search(r"\b(corn|soybean|coconut|sunflower|canola|gluten)\b", n):
        return YELLOW
    return UNKNOWN


def _named_byproduct(n: str) -> str:
    """A declared species makes a by-product a defined commodity, not a mystery."""
    return YELLOW if _has_species(n) else RED


def grade_ingredient(name: str) -> str:
    """Classify one ingredient name.

    Returns ``green``/``yellow``/``red``/``black`` for a recognised quality
    signal, ``neutral`` for a recognised but quality-neutral additive, and
    ``unknown`` when the string is not recognised at all. Callers must not
    treat ``unknown`` as a quality verdict — it means "no data".
    """
    n = normalize(name)
    if not n:
        return UNKNOWN

    for table, verdict in (
        (BLACK_TERMS, BLACK), (RED_TERMS, RED), (GREEN_TERMS, GREEN),
        (YELLOW_TERMS, YELLOW), (NEUTRAL_TERMS, NEUTRAL),
    ):
        if n in table:
            return verdict

    for pattern, verdict in _PATTERNS:
        if not pattern.search(n):
            continue
        if verdict is not None:
            return verdict
        return _classify_meal(n) if "meal" in n else _named_byproduct(n)

    # Whole-word containment as a last resort, worst family first. Word
    # boundaries matter: plain substring matching graded "peanut" as the
    # yellow "pea" and "chicken by-product meal" as green "chicken".
    for table, verdict in (
        (BLACK_TERMS, BLACK), (RED_TERMS, RED),
        (GREEN_TERMS, GREEN), (YELLOW_TERMS, YELLOW),
    ):
        for term in table:
            if not term.isascii():
                if term in n:
                    return verdict
            elif re.search(rf"\b{re.escape(term)}\b", n):
                return verdict

    return UNKNOWN
