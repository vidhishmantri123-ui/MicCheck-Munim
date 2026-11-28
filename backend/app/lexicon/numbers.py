"""
Complete number word tables for English, Hindi and Marathi.
Covers 0–100 in both Latin and Devanagari script.
"""
from __future__ import annotations

# ---------------------------------------------------------------------------
# Base word tables (Latin script)
# ---------------------------------------------------------------------------

ENGLISH_ONES: dict[str, int] = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4,
    "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
    "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13,
    "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17,
    "eighteen": 18, "nineteen": 19, "twenty": 20,
    "twenty one": 21, "twenty two": 22, "twenty three": 23,
    "twenty four": 24, "twenty five": 25, "twenty six": 26,
    "twenty seven": 27, "twenty eight": 28, "twenty nine": 29,
    "thirty": 30, "thirty one": 31, "thirty two": 32,
    "thirty three": 33, "thirty four": 34, "thirty five": 35,
    "thirty six": 36, "thirty seven": 37, "thirty eight": 38,
    "thirty nine": 39, "forty": 40, "forty one": 41,
    "forty two": 42, "forty three": 43, "forty four": 44,
    "forty five": 45, "forty six": 46, "forty seven": 47,
    "forty eight": 48, "forty nine": 49, "fifty": 50,
    "fifty one": 51, "fifty two": 52, "fifty three": 53,
    "fifty four": 54, "fifty five": 55, "fifty six": 56,
    "fifty seven": 57, "fifty eight": 58, "fifty nine": 59,
    "sixty": 60, "sixty one": 61, "sixty two": 62,
    "sixty three": 63, "sixty four": 64, "sixty five": 65,
    "sixty six": 66, "sixty seven": 67, "sixty eight": 68,
    "sixty nine": 69, "seventy": 70, "seventy one": 71,
    "seventy two": 72, "seventy three": 73, "seventy four": 74,
    "seventy five": 75, "seventy six": 76, "seventy seven": 77,
    "seventy eight": 78, "seventy nine": 79, "eighty": 80,
    "eighty one": 81, "eighty two": 82, "eighty three": 83,
    "eighty four": 84, "eighty five": 85, "eighty six": 86,
    "eighty seven": 87, "eighty eight": 88, "eighty nine": 89,
    "ninety": 90, "ninety one": 91, "ninety two": 92,
    "ninety three": 93, "ninety four": 94, "ninety five": 95,
    "ninety six": 96, "ninety seven": 97, "ninety eight": 98,
    "ninety nine": 99, "hundred": 100, "one hundred": 100,
}

# Hindi 1-100 (Latin transliteration; multiple common spellings)
HINDI_ONES: dict[str, int] = {
    # 0-9
    "shunya": 0, "zero": 0,
    "ek": 1, "ek": 1,
    "do": 2, "doh": 2,
    "teen": 3, "tin": 3,
    "chaar": 4, "char": 4,
    "paanch": 5, "panch": 5,
    "chhah": 6, "chhe": 6, "chhai": 6,
    "saat": 7, "sat": 7,
    "aath": 8, "ath": 8,
    "nau": 9, "nao": 9,
    # 10-19
    "das": 10,
    "gyarah": 11, "gyara": 11,
    "barah": 12, "bara": 12,
    "terah": 13, "tera": 13,
    "chaudah": 14, "chauda": 14,
    "pandrah": 15, "pandra": 15,
    "solah": 16, "sola": 16,
    "satrah": 17, "satra": 17,
    "atharah": 18, "athra": 18,
    "unnis": 19, "unnees": 19,
    # 20-29
    "bees": 20, "bis": 20,
    "ikkis": 21, "ikees": 21, "ekis": 21,
    "baais": 22, "bayees": 22,
    "teis": 23, "taees": 23,
    "chaubis": 24, "chaubees": 24,
    "pachis": 25, "pachees": 25,
    "chhabbis": 26, "chhabis": 26,
    "sattais": 27, "sataees": 27,
    "atthaais": 28, "atthais": 28,
    "untis": 29, "unnatis": 29,
    # 30-39
    "tis": 30, "tees": 30,
    "ikattis": 31, "ikatees": 31,
    "battis": 32, "batees": 32,
    "tentis": 33, "tihatees": 33,
    "chautiis": 34, "choatis": 34,
    "pentis": 35, "paatiis": 35,
    "chattis": 36, "chattees": 36,
    "saintis": 37, "saatatiis": 37,
    "attaiis": 38, "artatiis": 38,
    "untalis": 39, "untatees": 39,
    # 40-49
    "chalis": 40, "chalees": 40,
    "iktalis": 41, "iktalees": 41,
    "byalis": 42, "biyalees": 42,
    "taintalis": 43, "tintalees": 43,
    "chawalis": 44, "chautalees": 44,
    "paintalis": 45, "paithalees": 45,
    "chhiyalis": 46, "chiyalees": 46,
    "saintalis": 47, "saithalees": 47,
    "artalis": 48, "arthalees": 48,
    "unchaas": 49, "unchas": 49,
    # 50-59
    "pachaas": 50, "pachas": 50, "pachhas": 50,
    "ikyaawan": 51, "ikyavan": 51,
    "baawan": 52, "bavan": 52, "baavan": 52,
    "tirpan": 53, "tirepan": 53,
    "chauwan": 54, "chauvan": 54,
    "pachpan": 55,
    "chhappan": 56, "chapan": 56,
    "sattawan": 57, "satavan": 57,
    "athawan": 58, "atthavan": 58,
    "unsath": 59, "unsaath": 59,
    # 60-69
    "saath": 60, "sath": 60,
    "iksath": 61, "iksaath": 61,
    "baasath": 62, "baasaath": 62,
    "tirsath": 63, "tirsaath": 63,
    "chausath": 64, "chausaath": 64,
    "painsath": 65, "paisath": 65,
    "chhiyasath": 66, "chhiasath": 66,
    "sarsath": 67, "satsaath": 67,
    "arsath": 68, "athsaath": 68,
    "unhattar": 69, "unattar": 69,
    # 70-79
    "sattar": 70, "satar": 70,
    "ikahattar": 71, "ikhattar": 71,
    "bahattar": 72, "battar": 72,
    "tihattar": 73, "tehattar": 73,
    "chauhattar": 74, "chouhattar": 74,
    "pachhattar": 75, "pachtar": 75,
    "chhihattar": 76, "chhiattar": 76,
    "sathattar": 77, "satattar": 77,
    "athhattar": 78, "atthattar": 78,
    "unasi": 79, "unnasi": 79,
    # 80-89
    "assi": 80, "aasi": 80,
    "ikyaassi": 81, "ikayasi": 81,
    "byaasi": 82, "bayasi": 82,
    "tiraasi": 83, "tirasi": 83,
    "churaasi": 84, "churasi": 84,
    "pachaasi": 85, "pachasi": 85,
    "chhiyaasi": 86, "chhiyasi": 86,
    "sattaasi": 87, "satasi": 87,
    "atthaasi": 88, "athasi": 88,
    "nawaasi": 89, "navasi": 89,
    # 90-99
    "nabbe": 90, "nawe": 90,
    "ikyaanwe": 91, "ikyaanave": 91,
    "baaanwe": 92, "baanve": 92,
    "tiraanwe": 93, "tiranve": 93,
    "chauraawe": 94, "chauranve": 94,
    "panchaanwe": 95, "panchanve": 95,
    "chhiyaanwe": 96, "chhiyanve": 96,
    "sataanwe": 97, "satanve": 97,
    "atthaanwe": 98, "athanve": 98,
    "ninyaanwe": 99, "ninyanve": 99,
    # 100
    "sau": 100, "so": 100,
}

# Marathi 1-100 (Latin transliteration)
MARATHI_ONES: dict[str, int] = {
    # 0-9
    "shunya": 0,
    "ek": 1,
    "don": 2, "doon": 2,
    "teen": 3, "tin": 3,
    "chaar": 4, "char": 4,
    "paach": 5, "paanch": 5, "pach": 5,
    "saha": 6,
    "saat": 7, "sat": 7,
    "aath": 8, "ath": 8,
    "nau": 9, "nav": 9,
    # 10-19
    "daha": 10,
    "akra": 11, "ekra": 11,
    "bara": 12, "baara": 12,
    "tera": 13, "teara": 13,
    "chaudha": 14, "chowdha": 14,
    "pandhra": 15, "pandara": 15,
    "sola": 16,
    "satra": 17,
    "athra": 18, "atharaa": 18,
    "ekonis": 19, "ekonvis": 19,
    # 20-29
    "vees": 20, "vis": 20,
    "ekvis": 21, "ekavees": 21,
    "baavees": 22, "bavis": 22,
    "teavees": 23, "tevis": 23,
    "choovees": 24, "chovis": 24,
    "pannaas": 25, "panchvees": 25,
    "saavis": 26, "sahavees": 26,
    "satavees": 27, "sattavees": 27,
    "athavees": 28,
    "ekontiis": 29, "ekontees": 29,
    # 30-39
    "tiis": 30, "tees": 30,
    "ekatis": 31, "ekatees": 31,
    "battiis": 32, "battees": 32,
    "tettis": 33, "tettees": 33,
    "choutis": 34, "choutes": 34,
    "patiis": 35, "panattees": 35,
    "chattis": 36, "chattees": 36,
    "sattatis": 37, "sattatees": 37,
    "artis": 38, "athatees": 38,
    "ekonchaalis": 39, "ekonchaales": 39,
    # 40-49
    "chaalis": 40, "chaales": 40,
    "ekchaalis": 41, "ekchaales": 41,
    "donchaalis": 42, "biyalis": 42,
    "techaalis": 43, "trechaalis": 43,
    "chouchaalis": 44,
    "panchcaalis": 45, "panchechaalis": 45,
    "sahachaalis": 46,
    "satcaalis": 47, "sattachaalis": 47,
    "athcaalis": 48, "atthachaalis": 48,
    "ekonchaas": 49, "ekonpannas": 49,
    # 50-59
    "pannaas": 50, "pannas": 50,
    "ekavan": 51, "ekyavan": 51,
    "bavan": 52, "baavan": 52,
    "tripan": 53, "tirepan": 53,
    "choppan": 54, "chopan": 54,
    "pachavan": 55, "panchavan": 55,
    "chappan": 56,
    "sattavan": 57,
    "athavan": 58,
    "ekonsath": 59, "ekonsaath": 59,
    # 60-69
    "saath": 60, "sath": 60, "sashti": 60,
    "eksath": 61, "eksaath": 61,
    "baasath": 62, "barsath": 62,
    "tirsath": 63,
    "chousath": 64,
    "pansath": 65,
    "sahsath": 66,
    "satsath": 67,
    "athsath": 68,
    "ekonpattar": 69,
    # 70-79
    "sattar": 70,
    "ekahattar": 71,
    "bahattar": 72,
    "tihattar": 73,
    "chouhattar": 74,
    "pachhattar": 75, "panchhatar": 75,
    "sahhattar": 76,
    "sathattar": 77,
    "athhattar": 78,
    "ekonnyaashi": 79, "ekonasi": 79,
    # 80-89
    "aashi": 80, "ashi": 80,
    "ekyaashi": 81,
    "byaashi": 82,
    "tryaashi": 83,
    "choryaashi": 84,
    "panchyaashi": 85,
    "sahyaashi": 86,
    "satyaashi": 87,
    "athyaashi": 88,
    "ekonnaad": 89, "ekonnave": 89,
    # 90-99
    "naad": 90, "nav": 90, "navad": 90,
    "ekyaanav": 91, "ekyannave": 91,
    "byaanav": 92, "dyaanav": 92,
    "tryaanav": 93,
    "choryaanav": 94,
    "panchyaanav": 95,
    "sahyaanav": 96,
    "satyaanav": 97,
    "athyaanav": 98,
    "navannavad": 99, "ekonsha": 99,
    # 100
    "she": 100, "sha": 100, "shata": 100,
}

# Devanagari script digit characters → ASCII
DEVANAGARI_DIGITS = {
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
}

# Devanagari number words
DEVANAGARI_NUMBERS: dict[str, int] = {
    # digits
    "शून्य": 0,
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9,
    # 10-19
    "दस": 10, "ग्यारह": 11, "बारह": 12, "तेरह": 13, "चौदह": 14,
    "पंद्रह": 15, "सोलह": 16, "सत्रह": 17, "अठारह": 18, "उन्नीस": 19,
    # 20-29
    "बीस": 20, "इक्कीस": 21, "बाईस": 22, "तेईस": 23, "चौबीस": 24,
    "पच्चीस": 25, "छब्बीस": 26, "सत्ताईस": 27, "अट्ठाईस": 28, "उनतीस": 29,
    # 30-39
    "तीस": 30, "इकतीस": 31, "बत्तीस": 32, "तैंतीस": 33, "चौंतीस": 34,
    "पैंतीस": 35, "छत्तीस": 36, "सैंतीस": 37, "अड़तीस": 38, "उनतालीस": 39,
    # 40-49
    "चालीस": 40, "इकतालीस": 41, "बयालीस": 42, "तैंतालीस": 43, "चौंतालीस": 44,
    "पैंतालीस": 45, "छियालीस": 46, "सैंतालीस": 47, "अड़तालीस": 48, "उनचास": 49,
    # 50-59
    "पचास": 50, "इक्यावन": 51, "बावन": 52, "तिरपन": 53, "चौवन": 54,
    "पचपन": 55, "छप्पन": 56, "सत्तावन": 57, "अट्ठावन": 58, "उनसठ": 59,
    # 60-69
    "साठ": 60, "इकसठ": 61, "बासठ": 62, "तिरसठ": 63, "चौसठ": 64,
    "पैंसठ": 65, "छियासठ": 66, "सड़सठ": 67, "अड़सठ": 68, "उनहत्तर": 69,
    # 70-79
    "सत्तर": 70, "इकहत्तर": 71, "बहत्तर": 72, "तिहत्तर": 73, "चौहत्तर": 74,
    "पचहत्तर": 75, "छिहत्तर": 76, "सतहत्तर": 77, "अठहत्तर": 78, "उनासी": 79,
    # 80-89
    "अस्सी": 80, "इक्यासी": 81, "बयासी": 82, "तिरासी": 83, "चौरासी": 84,
    "पचासी": 85, "छियासी": 86, "सत्तासी": 87, "अट्ठासी": 88, "नवासी": 89,
    # 90-99
    "नब्बे": 90, "इक्यानवे": 91, "बानवे": 92, "तिरानवे": 93, "चौरानवे": 94,
    "पचानवे": 95, "छियानवे": 96, "सत्तानवे": 97, "अट्ठानवे": 98, "निन्यानवे": 99,
    # 100
    "सौ": 100, "शे": 100, "शेे": 100,
}

# Marathi Devanagari
MARATHI_DEVANAGARI: dict[str, int] = {
    "शून्य": 0,
    "एक": 1, "दोन": 2, "तीन": 3, "चार": 4, "पाच": 5,
    "सहा": 6, "सात": 7, "आठ": 8, "नऊ": 9,
    "दहा": 10, "अकरा": 11, "बारा": 12, "तेरा": 13, "चौदा": 14,
    "पंधरा": 15, "सोळा": 16, "सतरा": 17, "अठरा": 18, "एकोणीस": 19,
    "वीस": 20, "एकवीस": 21, "बावीस": 22, "तेवीस": 23, "चोवीस": 24,
    "पंचवीस": 25, "सव्वीस": 26, "सत्तावीस": 27, "अठ्ठावीस": 28, "एकोणतीस": 29,
    "तीस": 30, "एकतीस": 31, "बत्तीस": 32, "तेहतीस": 33, "चौतीस": 34,
    "पस्तीस": 35, "छत्तीस": 36, "सदतीस": 37, "अडतीस": 38, "एकोणचाळीस": 39,
    "चाळीस": 40, "एकेचाळीस": 41, "बेचाळीस": 42, "त्रेचाळीस": 43, "चव्वेचाळीस": 44,
    "पंचेचाळीस": 45, "सेहेचाळीस": 46, "सत्तेचाळीस": 47, "अठ्ठेचाळीस": 48, "एकोणपन्नास": 49,
    "पन्नास": 50, "एकावन्न": 51, "बावन्न": 52, "त्रेपन्न": 53, "चोपन्न": 54,
    "पंचावन्न": 55, "छप्पन्न": 56, "सत्तावन्न": 57, "अठ्ठावन्न": 58, "एकोणसाठ": 59,
    "साठ": 60, "एकसष्ट": 61, "बासष्ट": 62, "त्रेसष्ट": 63, "चौसष्ट": 64,
    "पासष्ट": 65, "सहासष्ट": 66, "सदुसष्ट": 67, "अडुसष्ट": 68, "एकोणसत्तर": 69,
    "सत्तर": 70, "एकाहत्तर": 71, "बहात्तर": 72, "त्र्याहत्तर": 73, "चौऱ्याहत्तर": 74,
    "पंच्याहत्तर": 75, "शहात्तर": 76, "सत्याहत्तर": 77, "अठ्ठ्याहत्तर": 78, "एकोणऐंशी": 79,
    "ऐंशी": 80, "एक्यांशी": 81, "ब्याऐंशी": 82, "त्र्यांशी": 83, "चौऱ्यांशी": 84,
    "पंच्याऐंशी": 85, "शहाऐंशी": 86, "सत्याऐंशी": 87, "अठ्ठ्याऐंशी": 88, "एकोणनव्वद": 89,
    "नव्वद": 90, "एक्याण्णव": 91, "ब्याण्णव": 92, "त्र्याण्णव": 93, "चौऱ्याण्णव": 94,
    "पंच्याण्णव": 95, "शहाण्णव": 96, "सत्त्याण्णव": 97, "अठ्ठ्याण्णव": 98, "नव्याण्णव": 99,
    "शंभर": 100, "शे": 100,
}

# Multiplier words
MULTIPLIERS: dict[str, int] = {
    # hundred
    "sau": 100, "so": 100, "sow": 100, "hundred": 100,
    "she": 100, "sha": 100,
    "सौ": 100, "शे": 100, "शंभर": 100,
    # thousand
    "hazaar": 1000, "hazar": 1000, "hajar": 1000,
    "हज़ार": 1000, "हजार": 1000, "thousand": 1000,
    "हज्जार": 1000,
    # lakh
    "lakh": 100_000, "lac": 100_000, "लाख": 100_000,
    # crore
    "crore": 10_000_000, "karod": 10_000_000, "करोड़": 10_000_000,
}

# Combined lookup: all words → value (Latin, lowercase)
ALL_NUMBER_WORDS: dict[str, int] = {}
ALL_NUMBER_WORDS.update(ENGLISH_ONES)
ALL_NUMBER_WORDS.update(HINDI_ONES)
ALL_NUMBER_WORDS.update(MARATHI_ONES)

# Devanagari words stored separately (checked before Latin)
ALL_DEVANAGARI_WORDS: dict[str, int] = {}
ALL_DEVANAGARI_WORDS.update(DEVANAGARI_NUMBERS)
ALL_DEVANAGARI_WORDS.update(MARATHI_DEVANAGARI)
