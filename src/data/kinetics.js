// Cinétiques de base — GÉNÉRÉ, ne pas éditer à la main.
// Sources : PsychonautWiki, TripSit, littérature et notices. est: true = valeur sans source
// vérifiable. Les cinétiques sont triées par nom puis par voie, comme à l'affichage.
//
// d début, m montée, p plateau, s descente (minutes) ; hl demi-vie (heures)
// elim 'exp' demi-vie | 'lin' ordre zéro (alcool seulement)
// drop : pendant la descente, la décroissance va N fois plus vite que la demi-vie — la phase de
//   distribution. Réservé aux benzodiazépines, dont la descente est autrement bien trop douce.
// L'identifiant contient la voie et ne doit jamais changer : il est enregistré dans les prises.
// ID_MIGRATION rattrape les quelques-uns qui ont changé en 1.67.
export const ROUTE_LABELS = {
  "oral": "Oral",
  "iv": "IV",
  "im": "IM",
  "in": "Intranasal",
  "fume": "Fumé",
  "vapeur": "Vapeur",
  "sl": "Sublingual",
  "buccal": "Buccal",
  "rectal": "Rectal",
  "gaz": "Inhalé",
  "ingere": "Ingéré"
};

// Autres noms sous lesquels une substance se cherche. Ne sert qu'à la recherche, jamais à
// l'affichage. Un alias de deux caractères ou moins ne compte qu'en correspondance exacte.
export const SUBSTANCE_ALIAS = {
  "1cP-LSD": [
    "1cplsd",
    "1cp",
    "1cp lsd"
  ],
  "1P-LSD": [
    "1plsd",
    "1p",
    "1p lsd"
  ],
  "2C-B": [
    "2cb",
    "2c b"
  ],
  "2C-B-FLY": [
    "2cbfly",
    "2cb fly",
    "2c b fly"
  ],
  "2C-C": [
    "2cc",
    "2c c"
  ],
  "2C-E": [
    "2ce",
    "2c e"
  ],
  "2C-I": [
    "2ci",
    "2c i"
  ],
  "2C-P": [
    "2cp",
    "2c p"
  ],
  "2C-T-7": [
    "2ct7",
    "2c t 7",
    "2ct-7"
  ],
  "3-CMC": [
    "3cmc",
    "3 cmc",
    "clophédrone",
    "cathinone"
  ],
  "3-MeO-PCP": [
    "3meopcp",
    "3meo pcp",
    "3-meo",
    "meo"
  ],
  "3-MMC": [
    "3mmc",
    "3 mmc",
    "cathinone"
  ],
  "4-AcO-DMT": [
    "4aco",
    "4aco dmt",
    "4-aco",
    "psilacétine"
  ],
  "4-MMC": [
    "4mmc",
    "méphédrone",
    "mèph",
    "cathinone"
  ],
  "5-MeO-DMT": [
    "5meo",
    "5meo dmt",
    "5-meo",
    "meo"
  ],
  "Alcool": [
    "éthanol"
  ],
  "Alimémazine (Théralène)": [
    "théralène"
  ],
  "Alprazolam (Xanax)": [
    "xanax",
    "xan",
    "alpraz",
    "Trankimazin"
  ],
  "Amphétamine": [
    "speed",
    "amph",
    "amphet"
  ],
  "Ayahuasca": [
    "aya"
  ],
  "Bromazépam": [
    "lexomil",
    "lexo"
  ],
  "Bromazolam": [
    "bromazo"
  ],
  "Buprénorphine (Subutex)": [
    "subutex",
    "suboxone",
    "subu"
  ],
  "Caféine": [
    "cafeine",
    "caffeine",
    "Cafe"
  ],
  "Cannabis (THC)": [
    "weed",
    "beuh",
    "herbe",
    "shit",
    "ganja",
    "thc"
  ],
  "CBD": [
    "cannabidiol"
  ],
  "Clonazépam (Rivotril)": [
    "rivotril",
    "rivo",
    "clona"
  ],
  "Clonazolam": [
    "clonazo",
    "clam"
  ],
  "Clorazépate (Tranxène)": [
    "tranxène"
  ],
  "Cocaïne": [
    "coke",
    "cc",
    "coca",
    "c"
  ],
  "Codéine": [
    "néocodion",
    "codé"
  ],
  "Datura": [
    "stramoine"
  ],
  "Diazépam (Valium)": [
    "valium",
    "diaz"
  ],
  "Dihydrocodéine (Dicodin)": [
    "dhc",
    "dicodin",
    "dihydro"
  ],
  "Diphenhydramine": [
    "dph",
    "nautamine",
    "diphen"
  ],
  "DMT": [
    "n,n-dmt",
    "nn-dmt"
  ],
  "DXM": [
    "dextrométhorphane",
    "dextro",
    "Robot"
  ],
  "Étizolam": [
    "etizolam",
    "etizo"
  ],
  "Fentanyl": [
    "fenta",
    "durogesic"
  ],
  "Flubromazolam": [
    "flubromazo",
    "flubro"
  ],
  "Gabapentine": [
    "neurontin",
    "gaba",
    "gabapentin"
  ],
  "GBL": [
    "g",
    "gbl"
  ],
  "GHB": [
    "g",
    "ghb"
  ],
  "Héroïne": [
    "héro"
  ],
  "Hydromorphone": [
    "sophidone",
    "dilaudid",
    "hydromorph"
  ],
  "Hydroxyzine (Atarax)": [
    "atarax",
    "hydroxy"
  ],
  "Kétamine": [
    "ké",
    "keta",
    "k"
  ],
  "Kratom": [
    "mitragyna",
    "mitragynine"
  ],
  "Lopéramide (Imodium)": [
    "imodium",
    "lopé"
  ],
  "Lorazépam (Temesta)": [
    "temesta",
    "ativan",
    "lora"
  ],
  "LSD": [
    "acide",
    "acid",
    "buvard",
    "l",
    "Lysergic",
    "Lysergique"
  ],
  "MDA": [
    "sass",
    "sassafras"
  ],
  "MDMA": [
    "ecstasy",
    "extasy",
    "xtc",
    "taz",
    "molly",
    "md",
    "D"
  ],
  "Mescaline": [
    "peyotl",
    "san pedro",
    "cactus",
    "lophophora",
    "williamsii"
  ],
  "Méthadone": [
    "métha"
  ],
  "Méthamphétamine": [
    "meth",
    "crystal",
    "tina",
    "ice"
  ],
  "Méthylphénidate (Ritaline)": [
    "ritaline",
    "ritalin",
    "concerta",
    "medikinet",
    "mph"
  ],
  "Modafinil (Modiodal)": [
    "modiodal",
    "modaf",
    "moda"
  ],
  "Morphine": [
    "skenan",
    "actiskenan",
    "morph"
  ],
  "Nicotine": [
    "cigarette",
    "clope",
    "tabac",
    "snus",
    "vape",
    "puff"
  ],
  "Opium": [
    "pavot",
    "rachacha",
    "Poppy"
  ],
  "Oxazépam (Seresta)": [
    "seresta",
    "oxa"
  ],
  "Oxycodone (OxyContin)": [
    "oxycontin",
    "oxynorm",
    "oxy",
    "Roxy"
  ],
  "PCP": [
    "phencyclidine",
    "angel dust"
  ],
  "Poppers": [
    "popper",
    "nitrite",
    "nitrite d'amyle"
  ],
  "Prazépam (Lysanxia)": [
    "lysanxia",
    "praz"
  ],
  "Prégabaline (Lyrica)": [
    "lyrica",
    "prega",
    "prégaba"
  ],
  "Prométhazine": [
    "phénergan",
    "prométha",
    "Neurax"
  ],
  "Protoxyde d'azote": [
    "n2o",
    "proto",
    "ballon",
    "gaz hilarant",
    "nos"
  ],
  "Psilocybine": [
    "champignons",
    "champis",
    "champi",
    "shrooms",
    "psilo"
  ],
  "Tapentadol (Palexia)": [
    "palexia",
    "tapenta"
  ],
  "Tramadol": [
    "contramal",
    "topalgic",
    "tram",
    "trama"
  ],
  "Zolpidem (Stilnox)": [
    "stilnox",
    "ambien",
    "zolpi"
  ],
  "Zopiclone (Imovane)": [
    "imovane",
    "zopi"
  ],
  "α-PVP": [
    "apvp",
    "a-pvp",
    "alpha pvp",
    "flakka",
    "cathinone"
  ]
};

export const ID_MIGRATION = {
  "nicotine.sl": "nicotine.buccal",
  "lsd.sl": "lsd.oral",
  "1p-lsd.sl": "1p-lsd.oral",
  "1cp-lsd.sl": "1cp-lsd.oral"
};

export const BASE_KINETICS = [
  { id: '1cp-lsd.oral', sub: "1cP-LSD", route: 'oral', d: 22, m: 68, p: 450, s: 180, hl: 4, elim: 'exp', dose: 100, unit: 'µg', note: "Idem 77" },
  { id: '1p-lsd.oral', sub: "1P-LSD", route: 'oral', d: 22, m: 68, p: 450, s: 180, hl: 4, elim: 'exp', dose: 100, unit: 'µg', note: "Prodrogue du LSD ; onset décalé" },
  { id: '2c-b.in', sub: "2C-B", route: 'in', d: 3, m: 22, p: 75, s: 150, hl: 2, elim: 'exp', dose: 12, unit: 'mg' },
  { id: '2c-b.oral', sub: "2C-B", route: 'oral', d: 30, m: 75, p: 75, s: 180, hl: 2, elim: 'exp', dose: 20, unit: 'mg' },
  { id: '2c-b-fly.oral', sub: "2C-B-FLY", route: 'oral', d: 45, m: 90, p: 240, s: 150, hl: 4, elim: 'exp', dose: 12, unit: 'mg' },
  { id: '2c-c.oral', sub: "2C-C", route: 'oral', d: 32, m: 68, p: 150, s: 120, hl: 3, elim: 'exp', dose: 25, unit: 'mg' },
  { id: '2c-e.oral', sub: "2C-E", route: 'oral', d: 30, m: 90, p: 240, s: 150, hl: 5, elim: 'exp', dose: 20, unit: 'mg' },
  { id: '2c-i.oral', sub: "2C-I", route: 'oral', d: 30, m: 68, p: 240, s: 150, hl: 4, elim: 'exp', dose: 20, unit: 'mg' },
  { id: '2c-p.oral', sub: "2C-P", route: 'oral', d: 120, m: 180, p: 360, s: 270, hl: 8, elim: 'exp', dose: 12, unit: 'mg' },
  { id: '2c-t-7.oral', sub: "2C-T-7", route: 'oral', d: 75, m: 20, p: 240, s: 120, hl: 5, elim: 'exp', dose: 20, unit: 'mg' },
  { id: '3-cmc.in', sub: "3-CMC", route: 'in', d: 3, m: 6, p: 35, s: 55, hl: 4, elim: 'exp', dose: 60, unit: 'mg', est: true, note: "Demi-vie extrapolée de classe" },
  { id: '3-cmc.oral', sub: "3-CMC", route: 'oral', d: 25, m: 30, p: 100, s: 150, hl: 4, elim: 'exp', dose: 125, unit: 'mg', est: true, note: "Idem 62" },
  { id: '3-meo-pcp.in', sub: "3-MeO-PCP", route: 'in', d: 18, m: 68, p: 105, s: 52, hl: 4, elim: 'exp', dose: 7, unit: 'mg' },
  { id: '3-meo-pcp.oral', sub: "3-MeO-PCP", route: 'oral', d: 60, m: 82, p: 150, s: 90, hl: 4, elim: 'exp', dose: 10, unit: 'mg' },
  { id: '3-mmc.in', sub: "3-MMC", route: 'in', d: 8, m: 15, p: 75, s: 90, hl: 3.5, elim: 'exp', dose: 45, unit: 'mg' },
  { id: '3-mmc.oral', sub: "3-MMC", route: 'oral', d: 20, m: 45, p: 150, s: 75, hl: 3.5, elim: 'exp', dose: 125, unit: 'mg' },
  { id: '3-mmc.rectal', sub: "3-MMC", route: 'rectal', d: 10, m: 15, p: 60, s: 90, hl: 3.5, elim: 'exp', dose: 75, unit: 'mg', est: true },
  { id: '4-aco-dmt.oral', sub: "4-AcO-DMT", route: 'oral', d: 28, m: 52, p: 165, s: 90, hl: 3, elim: 'exp', dose: 20, unit: 'mg', note: "Prodrogue de la psilocine" },
  { id: '4-mmc.in', sub: "4-MMC", route: 'in', d: 6, m: 22, p: 52, s: 60, hl: 1.5, elim: 'exp', dose: 60, unit: 'mg' },
  { id: '4-mmc.oral', sub: "4-MMC", route: 'oral', d: 30, m: 22, p: 180, s: 68, hl: 1.5, elim: 'exp', dose: 125, unit: 'mg' },
  { id: '4-mmc.rectal', sub: "4-MMC", route: 'rectal', d: 10, m: 15, p: 55, s: 80, hl: 1.5, elim: 'exp', dose: 80, unit: 'mg', est: true },
  { id: '5-meo-dmt.vapeur', sub: "5-MeO-DMT", route: 'vapeur', d: 1, m: 1, p: 10, s: 15, hl: 0.3, elim: 'exp', dose: 15, unit: 'mg' },
  { id: 'alcool.oral', sub: "Alcool", route: 'oral', d: 4, m: 30, p: 60, s: 82, hl: 0, elim: 'lin', dose: 10, unit: 'g', note: "Ordre zéro 0.15 g/L/h ; demi_vie_h inutilisée" },
  { id: 'alimemazine.oral', sub: "Alimémazine (Théralène)", route: 'oral', d: 40, m: 40, p: 120, s: 180, hl: 5, elim: 'exp', dose: 7.5, unit: 'mg', est: true },
  { id: 'alprazolam.oral', sub: "Alprazolam (Xanax)", route: 'oral', d: 22, m: 70, p: 268, s: 120, hl: 9, elim: 'exp', dose: 0.5, unit: 'mg', drop: 5 },
  { id: 'amphetamine.in', sub: "Amphétamine", route: 'in', d: 3, m: 60, p: 90, s: 135, hl: 11, elim: 'exp', dose: 20, unit: 'mg' },
  { id: 'amphetamine.oral', sub: "Amphétamine", route: 'oral', d: 38, m: 82, p: 195, s: 150, hl: 11, elim: 'exp', dose: 25, unit: 'mg' },
  { id: 'amphetamine.rectal', sub: "Amphétamine", route: 'rectal', d: 20, m: 25, p: 110, s: 175, hl: 11, elim: 'exp', dose: 30, unit: 'mg', est: true },
  { id: 'ayahuasca.oral', sub: "Ayahuasca", route: 'oral', d: 45, m: 60, p: 180, s: 240, hl: 1.5, elim: 'exp', dose: 250, unit: 'ml', est: true, note: "DMT + IMAO ; pharmacocinétique propre" },
  { id: 'bromazepam.oral', sub: "Bromazépam", route: 'oral', d: 14, m: 68, p: 420, s: 45, hl: 15, elim: 'exp', dose: 3, unit: 'mg', drop: 5 },
  { id: 'bromazolam.oral', sub: "Bromazolam", route: 'oral', d: 30, m: 35, p: 130, s: 210, hl: 15, elim: 'exp', dose: 0.5, unit: 'mg', drop: 5, est: true },
  { id: 'buprenorphine.in', sub: "Buprénorphine (Subutex)", route: 'in', d: 10, m: 15, p: 90, s: 130, hl: 28, elim: 'exp', dose: 0.4, unit: 'mg', est: true },
  { id: 'buprenorphine.iv', sub: "Buprénorphine (Subutex)", route: 'iv', d: 2, m: 5, p: 60, s: 90, hl: 28, elim: 'exp', dose: 0.3, unit: 'mg', est: true, note: "demi-vie unifiée sur la molécule" },
  { id: 'buprenorphine.sl', sub: "Buprénorphine (Subutex)", route: 'sl', d: 20, m: 30, p: 150, s: 220, hl: 28, elim: 'exp', dose: 0.75, unit: 'mg', est: true },
  { id: 'cafeine.oral', sub: "Caféine", route: 'oral', d: 8, m: 35, p: 90, s: 480, hl: 5, elim: 'exp', dose: 150, unit: 'mg' },
  { id: 'cannabis-thc.fume', sub: "Cannabis (THC)", route: 'fume', d: 5, m: 8, p: 30, s: 210, hl: 2, elim: 'exp', dose: 15, unit: 'mg THC' },
  { id: 'cannabis-thc.ingere', sub: "Cannabis (THC)", route: 'ingere', d: 40, m: 45, p: 90, s: 300, hl: 2, elim: 'exp', dose: 12, unit: 'mg THC', note: "Voie ingérée ; passage hépatique ; pic décalé" },
  { id: 'cbd.fume', sub: "CBD", route: 'fume', d: 8, m: 15, p: 60, s: 90, hl: 4, elim: 'exp', dose: 35, unit: 'mg', est: true },
  { id: 'cbd.ingere', sub: "CBD", route: 'ingere', d: 90, m: 90, p: 240, s: 300, hl: 4, elim: 'exp', dose: 100, unit: 'mg', est: true, note: "Voie ingérée ; passage hépatique ; pic décalé" },
  { id: 'clonazepam.oral', sub: "Clonazépam (Rivotril)", route: 'oral', d: 30, m: 35, p: 150, s: 265, hl: 35, elim: 'exp', dose: 0.5, unit: 'mg', drop: 5, est: true },
  { id: 'clonazolam.oral', sub: "Clonazolam", route: 'oral', d: 25, m: 25, p: 120, s: 190, hl: 8, elim: 'exp', dose: 0.25, unit: 'mg', drop: 5, est: true },
  { id: 'clorazepate.oral', sub: "Clorazépate (Tranxène)", route: 'oral', d: 35, m: 40, p: 170, s: 300, hl: 60, elim: 'exp', dose: 15, unit: 'mg', drop: 5, est: true, note: "Prodrogue du nordazépam ; métabolite actif à demi-vie longue" },
  { id: 'cocaine.fume', sub: "Cocaïne", route: 'fume', d: 0, m: 2, p: 6, s: 3, hl: 1, elim: 'exp', dose: 30, unit: 'mg' },
  { id: 'cocaine.in', sub: "Cocaïne", route: 'in', d: 6, m: 10, p: 22, s: 20, hl: 1, elim: 'exp', dose: 40, unit: 'mg' },
  { id: 'cocaine.iv', sub: "Cocaïne", route: 'iv', d: 0.5, m: 2, p: 12, s: 25, hl: 1, elim: 'exp', dose: 30, unit: 'mg', est: true },
  { id: 'cocaine.rectal', sub: "Cocaïne", route: 'rectal', d: 8, m: 15, p: 35, s: 60, hl: 1, elim: 'exp', dose: 60, unit: 'mg', est: true },
  { id: 'codeine.oral', sub: "Codéine", route: 'oral', d: 38, m: 90, p: 240, s: 180, hl: 3, elim: 'exp', dose: 120, unit: 'mg' },
  { id: 'datura.oral', sub: "Datura", route: 'oral', d: 90, m: 150, p: 360, s: 600, hl: 10, elim: 'exp', dose: 1, unit: 'g', est: true, note: "Atropine et scopolamine 2-6h mais effet 24-48h par redistribution ; dose dépendante du lot" },
  { id: 'diazepam.oral', sub: "Diazépam (Valium)", route: 'oral', d: 40, m: 40, p: 180, s: 320, hl: 48, elim: 'exp', dose: 10, unit: 'mg', drop: 5, est: true, note: "Métabolites actifs jusqu'à 200h ; valeur médiane ; fausse chez les métaboliseurs lents" },
  { id: 'dihydrocodeine.oral', sub: "Dihydrocodéine (Dicodin)", route: 'oral', d: 25, m: 30, p: 110, s: 155, hl: 4, elim: 'exp', dose: 90, unit: 'mg', est: true },
  { id: 'diphenhydramine.oral', sub: "Diphenhydramine", route: 'oral', d: 60, m: 68, p: 150, s: 240, hl: 6, elim: 'exp', dose: 50, unit: 'mg' },
  { id: 'dmt.vapeur', sub: "DMT", route: 'vapeur', d: 0, m: 2, p: 5, s: 4, hl: 0.2, elim: 'exp', dose: 35, unit: 'mg' },
  { id: 'dxm.oral', sub: "DXM", route: 'oral', d: 75, m: 90, p: 270, s: 180, hl: 3, elim: 'exp', dose: 350, unit: 'mg', note: "2-4h chez le métaboliseur extensif ; jusqu'à 10h chez le pauvre" },
  { id: 'etizolam.oral', sub: "Étizolam", route: 'oral', d: 22, m: 45, p: 150, s: 120, hl: 7, elim: 'exp', dose: 1, unit: 'mg', drop: 5 },
  { id: 'fentanyl.fume', sub: "Fentanyl", route: 'fume', d: 1, m: 3, p: 25, s: 40, hl: 4, elim: 'exp', dose: 100, unit: 'µg', est: true },
  { id: 'fentanyl.in', sub: "Fentanyl", route: 'in', d: 2, m: 4, p: 30, s: 45, hl: 4, elim: 'exp', dose: 150, unit: 'µg', est: true },
  { id: 'fentanyl.iv', sub: "Fentanyl", route: 'iv', d: 0.5, m: 2, p: 25, s: 40, hl: 4, elim: 'exp', dose: 75, unit: 'µg', est: true },
  { id: 'flubromazolam.oral', sub: "Flubromazolam", route: 'oral', d: 30, m: 40, p: 180, s: 300, hl: 16, elim: 'exp', dose: 0.25, unit: 'mg', drop: 5, est: true },
  { id: 'gabapentine.oral', sub: "Gabapentine", route: 'oral', d: 40, m: 50, p: 180, s: 260, hl: 6, elim: 'exp', dose: 450, unit: 'mg', est: true },
  { id: 'gbl.oral', sub: "GBL", route: 'oral', d: 6, m: 10, p: 38, s: 22, hl: 0.5, elim: 'exp', dose: 2, unit: 'g', note: "Prodrogue du GHB" },
  { id: 'ghb.oral', sub: "GHB", route: 'oral', d: 18, m: 15, p: 68, s: 22, hl: 0.5, elim: 'exp', dose: 2.5, unit: 'g' },
  { id: 'heroine.fume', sub: "Héroïne", route: 'fume', d: 0, m: 0, p: 22, s: 22, hl: 2.5, elim: 'exp', dose: 12, unit: 'mg', note: "Idem 8" },
  { id: 'heroine.in', sub: "Héroïne", route: 'in', d: 1, m: 1, p: 46, s: 120, hl: 2.5, elim: 'exp', dose: 15, unit: 'mg', note: "Idem 8" },
  { id: 'heroine.iv', sub: "Héroïne", route: 'iv', d: 0, m: 0, p: 150, s: 45, hl: 2.5, elim: 'exp', dose: 7, unit: 'mg', note: "Demi-vie de la prodrogue 2-3 min ; valeur stockée = effective (6-MAM puis morphine)" },
  { id: 'hydromorphone.iv', sub: "Hydromorphone", route: 'iv', d: 4, m: 15, p: 60, s: 90, hl: 2.5, elim: 'exp', dose: 1.5, unit: 'mg' },
  { id: 'hydromorphone.oral', sub: "Hydromorphone", route: 'oral', d: 10, m: 90, p: 18, s: 45, hl: 2.5, elim: 'exp', dose: 6, unit: 'mg' },
  { id: 'hydroxyzine.oral', sub: "Hydroxyzine (Atarax)", route: 'oral', d: 40, m: 45, p: 150, s: 230, hl: 22, elim: 'exp', dose: 40, unit: 'mg', est: true },
  { id: 'ketamine.im', sub: "Kétamine", route: 'im', d: 1, m: 4, p: 25, s: 40, hl: 2.5, elim: 'exp', dose: 45, unit: 'mg', est: true },
  { id: 'ketamine.in', sub: "Kétamine", route: 'in', d: 2, m: 10, p: 30, s: 45, hl: 2.5, elim: 'exp', dose: 45, unit: 'mg' },
  { id: 'ketamine.oral', sub: "Kétamine", route: 'oral', d: 20, m: 12, p: 68, s: 270, hl: 2.5, elim: 'exp', dose: 150, unit: 'mg' },
  { id: 'ketamine.rectal', sub: "Kétamine", route: 'rectal', d: 10, m: 15, p: 60, s: 85, hl: 2.5, elim: 'exp', dose: 75, unit: 'mg', est: true },
  { id: 'kratom.oral', sub: "Kratom", route: 'oral', d: 20, m: 25, p: 75, s: 110, hl: 24, elim: 'exp', dose: 3, unit: 'g', est: true, note: "Mitragynine 24h ; effets portés par la 7-OH-mitragynine bien plus courte ; 24h juste pour le cumul" },
  { id: 'loperamide.oral', sub: "Lopéramide (Imodium)", route: 'oral', d: 45, m: 60, p: 180, s: 300, hl: 11, elim: 'exp', dose: 10, unit: 'mg', est: true },
  { id: 'lorazepam.oral', sub: "Lorazépam (Temesta)", route: 'oral', d: 25, m: 25, p: 100, s: 160, hl: 14, elim: 'exp', dose: 1, unit: 'mg', drop: 5, est: true },
  { id: 'lsd.oral', sub: "LSD", route: 'oral', d: 22, m: 68, p: 450, s: 180, hl: 4, elim: 'exp', dose: 100, unit: 'µg', note: "Demi-vie plasmatique bien plus courte que la durée d'effet ; utile seulement à la décroissance résiduelle" },
  { id: 'mda.oral', sub: "MDA", route: 'oral', d: 60, m: 30, p: 195, s: 150, hl: 9, elim: 'exp', dose: 100, unit: 'mg' },
  { id: 'mda.rectal', sub: "MDA", route: 'rectal', d: 25, m: 35, p: 150, s: 230, hl: 9, elim: 'exp', dose: 100, unit: 'mg', est: true },
  { id: 'mdma.in', sub: "MDMA", route: 'in', d: 12, m: 20, p: 110, s: 160, hl: 7, elim: 'exp', dose: 80, unit: 'mg', est: true, note: "Idem 71" },
  { id: 'mdma.oral', sub: "MDMA", route: 'oral', d: 38, m: 22, p: 120, s: 75, hl: 7, elim: 'exp', dose: 100, unit: 'mg', note: "Inhibition CYP2D6 par le substrat ; cinétique non linéaire ; demi-vie effective jusqu'à 9h+ à dose forte" },
  { id: 'mdma.rectal', sub: "MDMA", route: 'rectal', d: 25, m: 35, p: 130, s: 190, hl: 7, elim: 'exp', dose: 100, unit: 'mg', est: true, note: "Idem 71" },
  { id: 'mescaline.in', sub: "Mescaline", route: 'in', d: 20, m: 30, p: 200, s: 220, hl: 6, elim: 'exp', dose: 150, unit: 'mg', est: true },
  { id: 'mescaline.oral', sub: "Mescaline", route: 'oral', d: 68, m: 90, p: 300, s: 150, hl: 6, elim: 'exp', dose: 400, unit: 'mg' },
  { id: 'methadone.oral', sub: "Méthadone", route: 'oral', d: 55, m: 180, p: 300, s: 300, hl: 24, elim: 'exp', dose: 15, unit: 'mg' },
  { id: 'methamphetamine.fume', sub: "Méthamphétamine", route: 'fume', d: 0, m: 0, p: 120, s: 120, hl: 11, elim: 'exp', dose: 15, unit: 'mg' },
  { id: 'methamphetamine.in', sub: "Méthamphétamine", route: 'in', d: 4, m: 4, p: 135, s: 180, hl: 11, elim: 'exp', dose: 15, unit: 'mg' },
  { id: 'methamphetamine.iv', sub: "Méthamphétamine", route: 'iv', d: 0, m: 2, p: 120, s: 210, hl: 11, elim: 'exp', dose: 15, unit: 'mg' },
  { id: 'methamphetamine.oral', sub: "Méthamphétamine", route: 'oral', d: 30, m: 120, p: 240, s: 210, hl: 11, elim: 'exp', dose: 20, unit: 'mg' },
  { id: 'methylphenidate.in', sub: "Méthylphénidate (Ritaline)", route: 'in', d: 12, m: 28, p: 38, s: 180, hl: 2.5, elim: 'exp', dose: 20, unit: 'mg' },
  { id: 'methylphenidate.oral', sub: "Méthylphénidate (Ritaline)", route: 'oral', d: 45, m: 32, p: 75, s: 52, hl: 2.5, elim: 'exp', dose: 25, unit: 'mg' },
  { id: 'modafinil.oral', sub: "Modafinil (Modiodal)", route: 'oral', d: 40, m: 40, p: 255, s: 120, hl: 13, elim: 'exp', dose: 150, unit: 'mg' },
  { id: 'morphine.iv', sub: "Morphine", route: 'iv', d: 0, m: 4, p: 120, s: 75, hl: 2.5, elim: 'exp', dose: 8, unit: 'mg' },
  { id: 'morphine.oral', sub: "Morphine", route: 'oral', d: 20, m: 30, p: 150, s: 90, hl: 2.5, elim: 'exp', dose: 20, unit: 'mg' },
  { id: 'nicotine.buccal', sub: "Nicotine", route: 'buccal', d: 5, m: 25, p: 40, s: 60, hl: 2, elim: 'exp', dose: 3, unit: 'mg', est: true, note: "Couvre sachet, snus et gomme ; la cigarette reste une cinétique à part" },
  { id: 'nicotine.fume', sub: "Nicotine", route: 'fume', d: 0, m: 0, p: 4, s: 90, hl: 2, elim: 'exp', dose: 1.5, unit: 'mg' },
  { id: 'opium.fume', sub: "Opium", route: 'fume', d: 3, m: 8, p: 60, s: 100, hl: 3, elim: 'exp', dose: 150, unit: 'mg', est: true },
  { id: 'opium.oral', sub: "Opium", route: 'oral', d: 40, m: 50, p: 150, s: 220, hl: 3, elim: 'exp', dose: 300, unit: 'mg', est: true },
  { id: 'oxazepam.oral', sub: "Oxazépam (Seresta)", route: 'oral', d: 30, m: 30, p: 90, s: 150, hl: 8, elim: 'exp', dose: 15, unit: 'mg', drop: 5, est: true },
  { id: 'oxycodone.in', sub: "Oxycodone (OxyContin)", route: 'in', d: 8, m: 12, p: 50, s: 70, hl: 3.5, elim: 'exp', dose: 10, unit: 'mg', est: true },
  { id: 'oxycodone.oral', sub: "Oxycodone (OxyContin)", route: 'oral', d: 20, m: 25, p: 85, s: 130, hl: 3.5, elim: 'exp', dose: 15, unit: 'mg', est: true },
  { id: 'pcp.fume', sub: "PCP", route: 'fume', d: 11, m: 30, p: 150, s: 90, hl: 21, elim: 'exp', dose: 7, unit: 'mg', note: "Demi-vie 7 à 46h selon individu et voie" },
  { id: 'pcp.in', sub: "PCP", route: 'in', d: 16, m: 60, p: 150, s: 90, hl: 21, elim: 'exp', dose: 7, unit: 'mg', note: "Idem 98" },
  { id: 'pcp.oral', sub: "PCP", route: 'oral', d: 60, m: 80, p: 150, s: 90, hl: 21, elim: 'exp', dose: 7, unit: 'mg', note: "Idem 98" },
  { id: 'poppers.gaz', sub: "Poppers", route: 'gaz', d: 0.25, m: 0.5, p: 1.5, s: 3, hl: 0.05, elim: 'exp', dose: 4, unit: 'inhalations', est: true, note: "Durées en secondes ; pas de pas de calcul commun" },
  { id: 'prazepam.oral', sub: "Prazépam (Lysanxia)", route: 'oral', d: 60, m: 60, p: 220, s: 400, hl: 75, elim: 'exp', dose: 10, unit: 'mg', drop: 5, est: true, note: "Idem 31" },
  { id: 'pregabaline.oral', sub: "Prégabaline (Lyrica)", route: 'oral', d: 38, m: 90, p: 300, s: 360, hl: 6, elim: 'exp', dose: 225, unit: 'mg' },
  { id: 'promethazine.oral', sub: "Prométhazine", route: 'oral', d: 45, m: 40, p: 90, s: 240, hl: 14, elim: 'exp', dose: 35, unit: 'mg' },
  { id: 'protoxyde-d-azote.gaz', sub: "Protoxyde d'azote", route: 'gaz', d: 0, m: 0, p: 0, s: 3, hl: 0.08, elim: 'exp', dose: 8, unit: 'g', note: "Durées en secondes ; pas de pas de calcul commun" },
  { id: 'psilocybine.oral', sub: "Psilocybine", route: 'oral', d: 32, m: 75, p: 135, s: 180, hl: 3, elim: 'exp', dose: 2.5, unit: 'g' },
  { id: 'tapentadol.oral', sub: "Tapentadol (Palexia)", route: 'oral', d: 22, m: 38, p: 90, s: 150, hl: 4.5, elim: 'exp', dose: 75, unit: 'mg' },
  { id: 'tramadol.oral', sub: "Tramadol", route: 'oral', d: 38, m: 45, p: 240, s: 180, hl: 6, elim: 'exp', dose: 100, unit: 'mg' },
  { id: 'zolpidem.oral', sub: "Zolpidem (Stilnox)", route: 'oral', d: 30, m: 38, p: 270, s: 270, hl: 2.5, elim: 'exp', dose: 10, unit: 'mg' },
  { id: 'zopiclone.oral', sub: "Zopiclone (Imovane)", route: 'oral', d: 20, m: 20, p: 70, s: 110, hl: 5.5, elim: 'exp', dose: 7.5, unit: 'mg', est: true },
  { id: 'pvp.fume', sub: "α-PVP", route: 'fume', d: 1, m: 3, p: 60, s: 100, hl: 1.5, elim: 'exp', dose: 10, unit: 'mg', est: true, note: "α-PHP non distingué ; demi-vie plus longue" },
  { id: 'pvp.in', sub: "α-PVP", route: 'in', d: 2, m: 5, p: 55, s: 85, hl: 1.5, elim: 'exp', dose: 10, unit: 'mg', est: true, note: "Idem 64" },
];

export const BASE_BY_ID = Object.fromEntries(BASE_KINETICS.map((k) => [k.id, k]));

// Libellé affiché d'une cinétique de base
export function baseLabel(k) {
  return `${k.sub} · ${ROUTE_LABELS[k.route] || k.route}`;
}
