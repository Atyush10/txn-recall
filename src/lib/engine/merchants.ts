import type { Category } from "../types";

export interface Merchant {
  name: string;
  category: Category;
  /** Whole words/phrases matched against the cleaned narration and payee name */
  words: string[];
  /** Substrings matched against the VPA */
  vpa?: string[];
}

const m = (name: string, category: Category, words: string[], vpa?: string[]): Merchant => ({ name, category, words, vpa });

export const MERCHANTS: Merchant[] = [
  // Food & Dining
  m("Swiggy", "Food & Dining", ["swiggy", "bundl technologies"], ["swiggy", "bundl"]),
  m("Zomato", "Food & Dining", ["zomato", "zomato ltd", "eternal limited"], ["zomato"]),
  m("Domino's", "Food & Dining", ["dominos", "domino s", "jubilant foodworks"], ["dominos", "jubilant"]),
  m("McDonald's", "Food & Dining", ["mcdonalds", "mc donalds", "hardcastle restaurants", "connaught plaza"], ["mcdonalds"]),
  m("KFC", "Food & Dining", ["kfc", "devyani international"], ["kfc", "devyani"]),
  m("Pizza Hut", "Food & Dining", ["pizza hut", "pizzahut"]),
  m("Starbucks", "Food & Dining", ["starbucks", "tata starbucks"], ["starbucks"]),
  m("Burger King", "Food & Dining", ["burger king", "restaurant brands asia"]),
  m("Haldiram's", "Food & Dining", ["haldiram", "haldirams"]),
  m("Chaayos", "Food & Dining", ["chaayos", "sunshine teahouse"], ["chaayos"]),
  m("Third Wave Coffee", "Food & Dining", ["third wave coffee", "thirdwave"]),
  m("Blue Tokai", "Food & Dining", ["blue tokai"]),
  m("Subway", "Food & Dining", ["subway"]),
  m("EatSure / Faasos", "Food & Dining", ["eatsure", "faasos", "rebel foods", "behrouz"], ["rebelfoods", "eatsure"]),
  m("Box8", "Food & Dining", ["box8", "eatclub"]),
  m("Wow! Momo", "Food & Dining", ["wow momo"]),
  m("Barbeque Nation", "Food & Dining", ["barbeque nation"]),
  m("Magicpin", "Food & Dining", ["magicpin"], ["magicpin"]),
  m("EazyDiner", "Food & Dining", ["eazydiner"]),

  // Groceries
  m("Blinkit", "Groceries", ["blinkit", "grofers", "blink commerce"], ["blinkit", "grofers"]),
  m("Zepto", "Groceries", ["zepto", "kiranakart", "geddit"], ["zepto", "kiranakart"]),
  m("BigBasket", "Groceries", ["bigbasket", "big basket", "innovative retail concepts", "supermarket grocery supplies"], ["bigbasket"]),
  m("Swiggy Instamart", "Groceries", ["instamart"], ["instamart"]),
  m("DMart", "Groceries", ["dmart", "d mart", "avenue supermarts"], ["dmart", "avenuesupermart"]),
  m("JioMart", "Groceries", ["jiomart"], ["jiomart"]),
  m("Reliance Smart", "Groceries", ["reliance smart", "reliance fresh", "smart bazaar"]),
  m("More Supermarket", "Groceries", ["more retail", "more supermarket"]),
  m("Nature's Basket", "Groceries", ["natures basket"]),
  m("Spencer's", "Groceries", ["spencers retail", "spencers"]),
  m("Country Delight", "Groceries", ["country delight"], ["countrydelight"]),
  m("Licious", "Groceries", ["licious", "delightful gourmet"], ["licious"]),
  m("FreshToHome", "Groceries", ["freshtohome"]),
  m("Milkbasket", "Groceries", ["milkbasket"]),
  m("Ratnadeep", "Groceries", ["ratnadeep"]),

  // Transport
  m("Uber", "Transport", ["uber", "uber india", "uber rides"], ["uber"]),
  m("Ola", "Transport", ["ola", "olacabs", "ani technologies", "ola cabs"], ["olacabs", "olamoney", "ani.tech"]),
  m("Rapido", "Transport", ["rapido", "roppen transportation"], ["rapido", "roppen"]),
  m("Namma Yatri", "Transport", ["namma yatri", "nammayatri"], ["nammayatri"]),
  m("Metro", "Transport", ["dmrc", "bmrcl", "delhi metro", "mumbai metro", "namma metro", "hyderabad metro", "chennai metro", "metro rail"], ["dmrc", "bmrcl", "mmrda", "metrorail"]),
  m("FASTag", "Transport", ["fastag", "netc", "toll plaza"], ["fastag", "netc"]),
  m("Indian Oil", "Transport", ["indian oil", "iocl", "indianoil"], ["iocl", "indianoil"]),
  m("HP Petrol", "Transport", ["hpcl", "hindustan petroleum"], ["hpcl"]),
  m("Bharat Petroleum", "Transport", ["bpcl", "bharat petroleum"], ["bpcl"]),
  m("Shell", "Transport", ["shell india"]),
  m("Yulu", "Transport", ["yulu"]),
  m("BluSmart", "Transport", ["blusmart"]),

  // Travel
  m("IRCTC", "Travel", ["irctc"], ["irctc"]),
  m("MakeMyTrip", "Travel", ["makemytrip", "make my trip", "mmt india"], ["makemytrip"]),
  m("Goibibo", "Travel", ["goibibo", "ibibo"], ["goibibo"]),
  m("Cleartrip", "Travel", ["cleartrip"], ["cleartrip"]),
  m("IndiGo", "Travel", ["indigo", "interglobe aviation"], ["indigo", "interglobe"]),
  m("Air India", "Travel", ["air india"], ["airindia"]),
  m("Akasa Air", "Travel", ["akasa", "snv aviation"]),
  m("redBus", "Travel", ["redbus"], ["redbus"]),
  m("ixigo", "Travel", ["ixigo", "le travenues"], ["ixigo"]),
  m("EaseMyTrip", "Travel", ["easemytrip"]),
  m("Airbnb", "Travel", ["airbnb"]),
  m("OYO", "Travel", ["oyo", "oravel stays"], ["oyorooms", "oravel"]),
  m("Booking.com", "Travel", ["booking com", "booking.com"]),

  // Shopping
  m("Amazon", "Shopping", ["amazon", "amazon pay", "amzn", "amazon seller"], ["amazon", "amzn", "apay"]),
  m("Flipkart", "Shopping", ["flipkart"], ["flipkart", "fkrt"]),
  m("Myntra", "Shopping", ["myntra"], ["myntra"]),
  m("Ajio", "Shopping", ["ajio"], ["ajio"]),
  m("Meesho", "Shopping", ["meesho", "fashnear"], ["meesho"]),
  m("Nykaa", "Personal Care", ["nykaa", "fsn e commerce"], ["nykaa"]),
  m("Croma", "Shopping", ["croma", "infiniti retail"], ["croma"]),
  m("Reliance Digital", "Shopping", ["reliance digital"]),
  m("Reliance Trends", "Shopping", ["reliance trends", "trends"]),
  m("Decathlon", "Shopping", ["decathlon"], ["decathlon"]),
  m("IKEA", "Shopping", ["ikea"]),
  m("Lenskart", "Shopping", ["lenskart"], ["lenskart"]),
  m("Tata CLiQ", "Shopping", ["tata cliq", "tatacliq"]),
  m("Pepperfry", "Shopping", ["pepperfry"]),
  m("Zara", "Shopping", ["zara", "inditex"]),
  m("H&M", "Shopping", ["h m hennes", "hennes mauritz"]),
  m("Uniqlo", "Shopping", ["uniqlo"]),
  m("Westside", "Shopping", ["westside", "trent limited"]),
  m("Lifestyle", "Shopping", ["lifestyle international"]),
  m("Shoppers Stop", "Shopping", ["shoppers stop"]),
  m("Apple", "Shopping", ["apple india", "apple store"]),

  // Bills & Utilities
  m("Airtel", "Bills & Utilities", ["airtel", "bharti airtel", "bharti hexacom"], ["airtel"]),
  m("Jio", "Bills & Utilities", ["jio", "reliance jio"], ["jioinfocomm", "rjio", "jiopay"]),
  m("Vi", "Bills & Utilities", ["vodafone idea", "vodafone", "vi postpaid"], ["vodafone", "vodaidea"]),
  m("BSNL", "Bills & Utilities", ["bsnl"], ["bsnl"]),
  m("Tata Play", "Bills & Utilities", ["tata play", "tata sky", "tataplay"], ["tataplay", "tatasky"]),
  m("ACT Fibernet", "Bills & Utilities", ["act fibernet", "atria convergence"], ["actcorp"]),
  m("BESCOM", "Bills & Utilities", ["bescom"], ["bescom"]),
  m("Tata Power", "Bills & Utilities", ["tata power"], ["tatapower"]),
  m("Adani Electricity", "Bills & Utilities", ["adani electricity", "adani energy"]),
  m("MSEDCL", "Bills & Utilities", ["msedcl", "mahadiscom", "mahavitaran"]),
  m("BSES", "Bills & Utilities", ["bses"]),
  m("TNEB / TANGEDCO", "Bills & Utilities", ["tneb", "tangedco"]),
  m("CESC", "Bills & Utilities", ["cesc"]),
  m("Mahanagar Gas", "Bills & Utilities", ["mahanagar gas"]),
  m("Indraprastha Gas", "Bills & Utilities", ["indraprastha gas", "igl"]),
  m("Indane Gas", "Bills & Utilities", ["indane"]),
  m("Bharat Gas", "Bills & Utilities", ["bharatgas", "bharat gas"]),
  m("HP Gas", "Bills & Utilities", ["hp gas", "hpgas"]),
  m("Water board", "Bills & Utilities", ["bwssb", "water board", "jal board", "hmwssb"]),

  // Entertainment & Subscriptions
  m("Netflix", "Entertainment & Subscriptions", ["netflix"], ["netflix"]),
  m("Spotify", "Entertainment & Subscriptions", ["spotify"], ["spotify"]),
  m("Disney+ Hotstar", "Entertainment & Subscriptions", ["hotstar", "novi digital", "jiohotstar", "star india"], ["hotstar", "novidigital"]),
  m("Prime Video", "Entertainment & Subscriptions", ["prime video", "amazon prime", "primevideo"], ["primevideo"]),
  m("YouTube Premium", "Entertainment & Subscriptions", ["youtube", "youtube premium", "google youtube"], ["youtube"]),
  m("Google Play", "Entertainment & Subscriptions", ["google play", "playstore", "google india digital"], ["googleplay", "playstore"]),
  m("Apple Services", "Entertainment & Subscriptions", ["apple services", "itunes", "apple com bill", "apple media"], ["appleservices", "itunes"]),
  m("BookMyShow", "Entertainment & Subscriptions", ["bookmyshow", "bigtree entertainment"], ["bookmyshow", "bigtree"]),
  m("PVR INOX", "Entertainment & Subscriptions", ["pvr", "inox", "pvr inox"], ["pvr", "inox"]),
  m("Cinepolis", "Entertainment & Subscriptions", ["cinepolis"]),
  m("SonyLIV", "Entertainment & Subscriptions", ["sonyliv", "sony pictures networks"]),
  m("ZEE5", "Entertainment & Subscriptions", ["zee5"]),
  m("Audible", "Entertainment & Subscriptions", ["audible"]),
  m("ChatGPT", "Entertainment & Subscriptions", ["openai", "chatgpt"]),
  m("Claude", "Entertainment & Subscriptions", ["anthropic", "claude ai"]),
  m("LinkedIn Premium", "Entertainment & Subscriptions", ["linkedin"]),

  // Health
  m("Apollo Pharmacy", "Health", ["apollo pharmacy", "apollo", "apollo 24 7"], ["apollo"]),
  m("PharmEasy", "Health", ["pharmeasy", "axelia"], ["pharmeasy"]),
  m("Tata 1mg", "Health", ["1mg", "tata 1mg"], ["1mg", "onemg"]),
  m("Netmeds", "Health", ["netmeds"], ["netmeds"]),
  m("MedPlus", "Health", ["medplus"], ["medplus"]),
  m("Practo", "Health", ["practo"], ["practo"]),
  m("Cult.fit", "Health", ["cultfit", "cult fit", "curefit"], ["cultfit", "curefit"]),
  m("HealthKart", "Health", ["healthkart"]),
  m("Truemeds", "Health", ["truemeds"]),

  // Insurance
  m("LIC", "Insurance", ["lic", "life insurance corporation", "licindia"], ["licindia"]),
  m("Policybazaar", "Insurance", ["policybazaar", "pb fintech"], ["policybazaar"]),
  m("HDFC ERGO", "Insurance", ["hdfc ergo"]),
  m("ICICI Lombard", "Insurance", ["icici lombard"]),
  m("ICICI Prudential Life", "Insurance", ["icici prudential life", "iprulife"]),
  m("Star Health", "Insurance", ["star health"]),
  m("Acko", "Insurance", ["acko"], ["acko"]),
  m("Digit Insurance", "Insurance", ["go digit", "digit insurance"]),
  m("Max Life", "Insurance", ["max life"]),
  m("HDFC Life", "Insurance", ["hdfc life"]),

  // Education
  m("Udemy", "Education", ["udemy"]),
  m("Coursera", "Education", ["coursera"]),
  m("BYJU'S", "Education", ["byjus", "think and learn"]),
  m("Unacademy", "Education", ["unacademy", "sorting hat"]),
  m("upGrad", "Education", ["upgrad"]),
  m("Physics Wallah", "Education", ["physics wallah", "physicswallah"]),

  // Personal Care
  m("Urban Company", "Personal Care", ["urban company", "urbanclap", "urban clap"], ["urbanclap", "urbancompany"]),

  // Investments
  m("Zerodha", "Investments", ["zerodha"], ["zerodha"]),
  m("Groww", "Investments", ["groww", "nextbillion technology"], ["groww"]),
  m("Upstox", "Investments", ["upstox", "rksv securities"], ["upstox", "rksv"]),
  m("Kuvera", "Investments", ["kuvera"]),
  m("Indian Clearing Corp", "Investments", ["indian clearing corporation", "iccl"], ["iccl"]),
  m("BSE StAR MF", "Investments", ["bse star mf", "bse limited"]),
  m("CAMS (mutual fund)", "Investments", ["cams", "computer age management"]),
  m("KFintech (mutual fund)", "Investments", ["kfintech", "karvy"]),
  m("Mutual fund SIP", "Investments", ["mutual fund", "mf sip", "sip"]),
  m("NPS", "Investments", ["nps trust", "national pension"]),
  m("PPF", "Investments", ["ppf"]),

  // EMI & Loans
  m("Bajaj Finance", "EMI & Loans", ["bajaj finance", "bajaj finserv", "bajajfinserv"], ["bajajfinserv", "bajajfin", "bflemi"]),
  m("Home loan EMI", "EMI & Loans", ["home loan", "housing finance", "hdfc ltd"]),
  m("Loan EMI", "EMI & Loans", ["emi", "loan", "tvs credit", "home credit", "kreditbee", "navi", "moneyview", "slice", "lazypay"]),

  // Transfers (credit card bills, wallets)
  m("Credit card bill", "Transfers", ["credit card", "cc payment", "card payment", "cred club", "dreamplug"], ["cred.club", "credclub"]),
  m("Paytm Wallet", "Transfers", ["paytm wallet", "add money"], ["paytm-addmoney", "addmoney"]),

  // Rent
  m("NoBroker (rent)", "Rent", ["nobroker"], ["nobroker"]),
  m("Housing.com Rent", "Rent", ["housing com", "rentpay"]),
];

function cleanText(s: string): string {
  return ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

/** Index words by length (longest first) so "amazon prime" beats "amazon". */
const WORD_INDEX = MERCHANTS.flatMap((mer) => mer.words.map((w) => ({ w: ` ${w} `, mer })))
  .sort((a, b) => b.w.length - a.w.length);

const VPA_INDEX = MERCHANTS.flatMap((mer) => (mer.vpa ?? []).map((v) => ({ v, mer })))
  .sort((a, b) => b.v.length - a.v.length);

export interface MerchantHit {
  merchant: Merchant;
  via: "vpa" | "name" | "narration";
  matched: string;
}

/**
 * Phrase index for O(words) lookup instead of scanning ~400 phrases per transaction (profiling showed the
 * scan was the top CPU cost when listing transactions). Behaviour is identical to the original scan:
 * `rank` is the phrase's position in WORD_INDEX (longest first, then list order), and the lowest rank wins.
 * Phrases containing characters cleanText() removes (e.g. "booking.com") could never match before either.
 */
const PHRASES = new Map<string, { mer: Merchant; rank: number }>();
WORD_INDEX.forEach(({ w, mer }, rank) => {
  const phrase = w.trim();
  if (!/^[a-z0-9]+( [a-z0-9]+)*$/.test(phrase) || PHRASES.has(phrase)) return;
  PHRASES.set(phrase, { mer, rank });
});
const MAX_WORDS = Math.max(...[...PHRASES.keys()].map((p) => p.split(" ").length));

function bestPhrase(cleaned: string, accept: (phrase: string) => boolean): { phrase: string; mer: Merchant } | null {
  const tokens = cleaned.trim().split(" ").filter(Boolean);
  let best: { phrase: string; mer: Merchant; rank: number } | null = null;
  for (let i = 0; i < tokens.length; i++) {
    let phrase = "";
    for (let n = 0; n < MAX_WORDS && i + n < tokens.length; n++) {
      phrase = n ? `${phrase} ${tokens[i + n]}` : tokens[i];
      const hit = PHRASES.get(phrase);
      if (hit && (!best || hit.rank < best.rank) && accept(phrase)) best = { phrase, mer: hit.mer, rank: hit.rank };
    }
  }
  return best;
}

export function findMerchant(opts: { vpa?: string; payeeName?: string; narration: string }): MerchantHit | null {
  if (opts.vpa) {
    const local = opts.vpa.split("@")[0].toLowerCase();
    for (const { v, mer } of VPA_INDEX) {
      // Match VPA local part (avoid matching the PSP handle, e.g. "@paytm")
      // Must start the local part or follow a separator: "swiggy.in@", "pay.swiggy@" — not "alice@" for "lic"
      if (local.startsWith(v) || local.includes(`.${v}`) || local.includes(`-${v}`) || local.includes(`_${v}`))
        return { merchant: mer, via: "vpa", matched: opts.vpa };
    }
  }
  if (opts.payeeName) {
    const whole = cleanText(opts.payeeName).trim();
    // Short brand words ("ola", "jio", "kfc") must be the whole name, so "OLA SMITH" isn't Ola Cabs
    const hit = bestPhrase(whole, (p) => p.length > 3 || p === whole);
    if (hit) return { merchant: hit.mer, via: "name", matched: opts.payeeName };
  }
  // Words under 4 characters are too ambiguous for free-text narration
  const hit = bestPhrase(cleanText(opts.narration), (p) => p.length >= 4);
  return hit ? { merchant: hit.mer, via: "narration", matched: hit.phrase } : null;
}

/** Keyword hints for local businesses whose name appears in the narration. */
export const BUSINESS_HINTS: { re: RegExp; category: Category; label: string }[] = [
  { re: /\b(kirana|provision|general store|stores?|supermarket|super market|mart|traders|departmental|vegetables?|sabzi|fruits?|dairy|milk|meat|chicken|mutton|fish|egg)\b/i, category: "Groceries", label: "grocery / provision store" },
  { re: /\b(hotel|restaurant|cafe|caf|bakery|bakers|sweets?|tea|chai|dhaba|juice|biryani|foods?|kitchen|canteen|mess|tiffin|idli|dosa|pizza|burger|snacks?|chaat|bhavan|udupi|darshini|coffee|momos?|rolls?)\b/i, category: "Food & Dining", label: "food outlet" },
  { re: /\b(medical|medicals|pharma|pharmacy|chemist|clinic|hospital|diagnostics?|labs?|dental|health ?care|nursing)\b/i, category: "Health", label: "medical store / clinic" },
  { re: /\b(petrol|fuel|filling|service station|petroleum|cng)\b/i, category: "Transport", label: "fuel station" },
  { re: /\b(salon|parlour|parlor|spa|barber|beauty|unisex|hair)\b/i, category: "Personal Care", label: "salon" },
  { re: /\b(gym|fitness|yoga)\b/i, category: "Health", label: "gym / fitness" },
  { re: /\b(school|tuition|academy|classes|coaching|institute|college|university)\b/i, category: "Education", label: "education" },
  { re: /\b(electricals?|electronics|hardware|mobiles?|telecom|xerox|stationery|stationers|books?|garments?|textiles?|fashion|footwear|tailors?|laundry|dry ?clean|opticals?|jewell?ers?|gifts?|furniture)\b/i, category: "Shopping", label: "local shop" },
  { re: /\b(travels|tours|cabs?|taxi|auto|transport|parking)\b/i, category: "Transport", label: "travel / cab" },
  { re: /\b(pg|hostel|rent|rental|housing society|apartment|residency|maintenance)\b/i, category: "Rent", label: "rent / housing" },
  { re: /\b(insurance)\b/i, category: "Insurance", label: "insurance" },
  { re: /\b(broking|securities|capital markets|mutual fund|amc)\b/i, category: "Investments", label: "investment" },
  { re: /\b(finance|finserv|fincorp|loan|credit|lending)\b/i, category: "EMI & Loans", label: "lender" },
];

/** VPA patterns used by merchant QR / payment aggregators (local shops, small merchants). */
export const QR_VPA_PATTERNS: { re: RegExp; provider: string }[] = [
  { re: /^paytmqr|^paytm\.s|@pty[a-z]*$|^paytm-\d/i, provider: "Paytm QR" },
  { re: /^q\d{6,}@ybl$|^q\d{6,}@axl$|^\d{6,}@ybl.*merchant/i, provider: "PhonePe QR" },
  { re: /^bharatpe|@yesbankltd$|^bpe\./i, provider: "BharatPe QR" },
  { re: /@okbiz[a-z]+$|^gpay-\d+/i, provider: "Google Pay for Business" },
  { re: /\.rzp@|@rzp|razorpay/i, provider: "Razorpay" },
  { re: /^cf\.|cashfree/i, provider: "Cashfree" },
  { re: /\.payu@|payu/i, provider: "PayU" },
  { re: /^mab\.|^ms\.|mswipe|pinelabs|ezetap|^pos\./i, provider: "Card/POS terminal" },
  { re: /^yespay\.|^ibkpos|^mrchnt|merchant/i, provider: "Merchant QR" },
];

/** Keywords in a UPI note / remark that reveal the purpose of a person-to-person payment. */
export const NOTE_HINTS: { re: RegExp; category: Category }[] = [
  { re: /\b(rent|deposit|maintenance|society)\b/i, category: "Rent" },
  { re: /\b(dinner|lunch|breakfast|food|snacks?|party|drinks|chai|coffee|biryani|pizza|swiggy|zomato)\b/i, category: "Food & Dining" },
  { re: /\b(grocery|groceries|vegetables?|milk|sabzi|kirana)\b/i, category: "Groceries" },
  { re: /\b(movie|concert|show|tickets?|match)\b/i, category: "Entertainment & Subscriptions" },
  { re: /\b(trip|travel|flight|train|hotel|stay|goa|tour)\b/i, category: "Travel" },
  { re: /\b(cab|auto|uber|ola|fuel|petrol|parking)\b/i, category: "Transport" },
  { re: /\b(maid|cook|driver|help|salary|maali|gardener|cleaning)\b/i, category: "Personal Care" },
  { re: /\b(doctor|medicine|hospital|clinic|medical)\b/i, category: "Health" },
  { re: /\b(fees?|tuition|school|class|course)\b/i, category: "Education" },
  { re: /\b(gift|birthday|wedding|shagun)\b/i, category: "Shopping" },
  { re: /\b(emi|loan)\b/i, category: "EMI & Loans" },
];
