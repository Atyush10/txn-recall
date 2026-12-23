/**
 * Deterministic, realistic sample statements (fictional people/VPAs) used for demos and tests.
 * HDFC layout for November 2026, SBI layout for October 2026.
 */

type Line = [day: number, narration: string, amount: number];

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const ref = (r: () => number) => String(4_000_000_00000 + Math.floor(r() * 99_999_99999)).slice(0, 12);

function lines(month: number, seed: number): Line[] {
  const r = rng(seed);
  const R = () => ref(r);
  const L: Line[] = [
    [1, `NEFT CR-CITI0000001-ACME TECHNOLOGIES PVT LTD-SALARY ${month === 11 ? "OCT" : "SEP"} 2026-CITIN${R()}`, 142500],
    [1, `UPI-RAJESH SHARMA-rajesh.sharma77@okhdfcbank-HDFC0001234-${R()}-RENT`, -28000],
    [2, `ACH D- BAJAJ FINANCE LTD-${R()}`, -6450],
    [3, `UPI-NETFLIX-netflixupi.payu@hdfcbank-HDFC0000499-${R()}-Netflix subscription`, -649],
    [5, `UPI-SPOTIFY INDIA-spotify.bdsi@icici-ICIC0DC0099-${R()}-Payment`, -139],
    [5, `UPI-AIRTEL-airtel.payu@axisbank-UTIB0000100-${R()}-Mobile recharge`, -999],
    [6, `UPI-BESCOM-bescom.bbps@hdfcbank-HDFC0000001-${R()}-Electricity bill`, -2140],
    [7, `NACH-ICICI PRU MF-SIP-${R()}`, -10000],
    [10, `UPI-ZERODHA BROKING LTD-zerodha.rzp@hdfcbank-HDFC0000001-${R()}-Payment`, -15000],
    [12, `POS 416021XXXXXX1234 DMART AVENUE SUPERMARTS`, -3870],
    [15, `ATW-416021XXXXXX1234-S1ANBG12-BANGALORE`, -5000],
    [18, `UPI-LIC OF INDIA-licindia.bbps@hdfcbank-HDFC0000001-${R()}-Premium`, -4210],
    [20, `UPI-MEERA NAIR-9845012345@ybl-SBIN0000001-${R()}-Dinner split`, -850],
    [21, `IMPS-${R()}-PRIYA MENON-HDFC-XXXXXXX5678-Trip share`, 4200],
    [22, `UPI-AMAZON PAY-amazonpay@apl-UTIB0000100-${R()}-Refund`, 1299],
    [24, `UPI-MAKEMYTRIP-makemytrip.rzp@icici-ICIC0DC0099-${R()}-Flight booking`, -7340],
    [25, `UPI-CULTFIT-cultfit.rzp@axisbank-UTIB0000100-${R()}-Membership`, -1999],
    [26, `UPI-SHREE GANESH GENERAL STORES-paytmqr2810050501011abcd@paytm-PYTM0123456-${R()}-Payment`, -436],
    [27, `UPI-ANNAPURNA HOTEL-q712345678@ybl-YESB0YBLUPI-${R()}-Payment`, -240],
    [28, `UPI-APOLLO PHARMACY-apollopharmacy.rzp@icici-ICIC0DC0099-${R()}-Medicines`, -612],
    [28, `DEBIT CARD ANNUAL FEE CHGS INCL GST`, -590],
    [30, `CREDIT INTEREST CAPITALISED`, 312],
  ];

  // Food delivery, quick commerce, cabs — many per month
  const swiggy = [4, 8, 11, 14, 17, 19, 23, 27];
  for (const d of swiggy) L.push([d, `UPI-SWIGGY-swiggy.in@icici-ICIC0DC0099-${R()}-Payment`, -Math.round(220 + r() * 480)]);
  for (const d of [6, 13, 21, 29]) L.push([d, `UPI-Zomato Ltd-zomato-order@paytm-PYTM0123456-${R()}-Zomato order`, -Math.round(260 + r() * 420)]);
  for (const d of [2, 9, 16, 22, 26]) L.push([d, `UPI-BLINKIT-blinkit.payu@hdfcbank-HDFC0000499-${R()}-Payment`, -Math.round(180 + r() * 900)]);
  for (const d of [5, 12, 19]) L.push([d, `UPI-ZEPTO MARKETPLACE PVT LTD-zeptonow.rzp@axisbank-UTIB0000100-${R()}-Payment`, -Math.round(150 + r() * 600)]);
  for (const d of [3, 7, 11, 14, 18, 22, 25, 28]) L.push([d, `UPI-UBER INDIA SYSTEMS PVT-uber.rides@hdfcbank-HDFC0000001-${R()}-Uber trip`, -Math.round(140 + r() * 380)]);
  for (const d of [9, 20]) L.push([d, `UPI-RAPIDO-rapido.rzp@icici-ICIC0DC0099-${R()}-Payment`, -Math.round(60 + r() * 90)]);
  for (const d of [13, 27]) L.push([d, `UPI-AMAZON-amazon@apl-UTIB0000100-${R()}-Amazon order`, -Math.round(499 + r() * 2500)]);
  L.push([17, `UPI-PVR INOX LTD-pvrinox.rzp@icici-ICIC0DC0099-${R()}-Movie tickets`, -560]);
  L.push([23, `UPI-Fuel-indianoil.pos@sbi-SBIN0000001-${R()}-Payment`, -2000]);

  // The hard part: small local payments (tea stall, auto, kirana) with cryptic QR VPAs
  const teaStall = "q912345678@ybl";
  for (const d of [2, 3, 4, 7, 8, 9, 10, 14, 16, 17, 21, 23, 24, 28, 29, 30])
    L.push([d, `UPI-${d % 3 ? "" : "Q912345678-"}${teaStall}-YESB0YBLUPI-${R()}-Payment from Ph`, -[20, 30, 40, 60][Math.floor(r() * 4)]]);
  for (const d of [3, 10, 15, 24])
    L.push([d, `UPI-paytmqr1okbz3x9pm@paytm-PYTM0123456-${R()}-Sent using Paytm UPI`, -Math.round(50 + r() * 120)]);
  for (const d of [6, 13, 20, 27])
    L.push([d, `UPI-gpay-11234567890@okbizaxis-UTIB0000100-${R()}-UPI`, -Math.round(80 + r() * 160)]);
  // A person paid by phone number with no name (domestic help) + friend transfers
  L.push([1, `UPI-9876543210@ibl-SBIN0000001-${R()}-NA`, -4000]);
  L.push([11, `UPI-ARJUN K-arjunk.97@okaxis-UTIB0000100-${R()}-Payment`, -300]);
  L.push([19, `UPI-SNEHA RAO-sneharao@oksbi-SBIN0000001-${R()}-Movie`, 560]);
  // An unknown bharatpe merchant
  L.push([16, `UPI-bharatpe.9071234567@yesbankltd-YESB0YESBNK-${R()}-Pay`, -150]);

  return L.sort((a, b) => a[0] - b[0]);
}

const fmtHdfc = (y: number, m: number, d: number) => `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${String(y).slice(2)}`;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtSbi = (y: number, m: number, d: number) => `${d} ${MON[m - 1]} ${y}`;
const q = (s: string) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const money = (n: number) => n.toFixed(2);

export function sampleHdfcCsv(): string {
  return toHdfcCsv(lines(11, 42), 2026, 11, 85234.5);
}

function toHdfcCsv(L: Line[], y: number, m: number, opening: number): string {
  let bal = opening;
  const rows = L.map(([d, n, a]) => {
    bal += a;
    return [fmtHdfc(y, m, d), q(n), "0000" + (100000 + d), fmtHdfc(y, m, d), a < 0 ? money(-a) : "", a > 0 ? money(a) : "", money(bal)].join(",");
  });
  return [
    "HDFC BANK Ltd.,,,,,,",
    "Account No: XXXXXXXX4321,,,,,,",
    "Statement From: 01/11/2026 To: 30/11/2026,,,,,,",
    ",,,,,,",
    "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance",
    ...rows,
    ",,,,,,",
    "*** End of statement ***,,,,,,",
  ].join("\n");
}

export function sampleSbiCsv(): string {
  const y = 2026, m = 10;
  let bal = 61210;
  const rows = lines(m, 7).map(([d, n, a]) => {
    bal += a;
    const narr = (a < 0 ? "TO TRANSFER-" : "BY TRANSFER-") + n.replace(/^UPI-/, "UPI/" + (a < 0 ? "DR" : "CR") + "/");
    return [fmtSbi(y, m, d), fmtSbi(y, m, d), q(narr), "", a < 0 ? money(-a) : "", a > 0 ? money(a) : "", money(bal)].join(",");
  });
  return [
    "Account Name :,MR DEMO USER",
    "Account Number :,XXXXXXX9876",
    "",
    "Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance",
    ...rows,
  ].join("\n");
}

/**
 * The "Try with a sample statement" month: about 150 lines of an invented life in November 2026.
 * Every person, UPI ID and account number is made up ("Example"/"Sample" surnames, all-zero QR and phone-free IDs);
 * brands are real names so the merchant recogniser is exercised, but their UPI IDs are invented ("<brand>.sample@...").
 */
export function sampleDemoCsv(): string {
  const r = rng(2026);
  const R = () => ref(r);
  const day = () => 1 + Math.floor(r() * 30);
  const amt = (lo: number, hi: number) => Math.round(lo + r() * (hi - lo));
  const L: Line[] = [
    [1, `NEFT CR-ICIC0000001-EXAMPLE SOFTWARE PVT LTD-SALARY OCT 2026-ICICN${R()}`, 118000],
    [1, `UPI-KAVYA EXAMPLE-kavya.example@okhdfcbank-HDFC0000001-${R()}-RENT`, -24000],
    [2, `ACH D- EXAMPLE FINANCE LTD-${R()}`, -5200],
    [3, `UPI-NETFLIX-netflix.sample@hdfcbank-HDFC0000499-${R()}-Netflix subscription`, -649],
    [4, `UPI-SPOTIFY INDIA-spotify.sample@icici-ICIC0DC0099-${R()}-Payment`, -139],
    [5, `UPI-AIRTEL-airtel.sample@axisbank-UTIB0000100-${R()}-Mobile recharge`, -599],
    [6, `UPI-BESCOM-bescom.sample@hdfcbank-HDFC0000001-${R()}-Electricity bill`, -1860],
    [7, `NACH-ICICI PRU MF-SIP-${R()}`, -5000],
    [8, `ATW-000000XXXXXX0000-S1ANBG12-BANGALORE`, -3000],
    [22, `ATW-000000XXXXXX0000-S1ANBG12-BANGALORE`, -2000],
    [12, `POS 000000XXXXXX0000 DMART AVENUE SUPERMARTS`, -2640],
    [15, `UPI-APOLLO PHARMACY-apollo.sample@icici-ICIC0DC0099-${R()}-Medicines`, -480],
    [18, `UPI-MAKEMYTRIP-makemytrip.sample@icici-ICIC0DC0099-${R()}-Train tickets`, -1890],
    [20, `UPI-CULTFIT-cultfit.sample@axisbank-UTIB0000100-${R()}-Membership`, -1499],
    [23, `UPI-Fuel-indianoil.sample@sbi-SBIN0000001-${R()}-Payment`, -1500],
    [25, `UPI-AMAZON PAY-amazonpay.sample@apl-UTIB0000100-${R()}-Refund`, 799],
    [28, `DEBIT CARD ANNUAL FEE CHGS INCL GST`, -590],
    [30, `CREDIT INTEREST CAPITALISED`, 268],
    [17, `UPI-PVR INOX LTD-pvrinox.sample@icici-ICIC0DC0099-${R()}-Movie tickets`, -620],
  ];
  // Known brands, many times a month
  const brand = (n: number, narration: () => string, lo: number, hi: number) => {
    for (let i = 0; i < n; i++) L.push([day(), narration(), -amt(lo, hi)]);
  };
  brand(14, () => `UPI-SWIGGY-swiggy.sample@icici-ICIC0DC0099-${R()}-Payment`, 180, 560);
  brand(6, () => `UPI-Zomato Ltd-zomato.sample@paytm-PYTM0123456-${R()}-Zomato order`, 220, 640);
  brand(8, () => `UPI-BLINKIT-blinkit.sample@hdfcbank-HDFC0000499-${R()}-Payment`, 150, 880);
  brand(5, () => `UPI-ZEPTO MARKETPLACE PVT LTD-zepto.sample@axisbank-UTIB0000100-${R()}-Payment`, 120, 540);
  brand(14, () => `UPI-UBER INDIA SYSTEMS PVT-uber.sample@hdfcbank-HDFC0000001-${R()}-Uber trip`, 120, 420);
  brand(6, () => `UPI-RAPIDO-rapido.sample@icici-ICIC0DC0099-${R()}-Payment`, 45, 140);
  brand(4, () => `UPI-AMAZON-amazon.sample@apl-UTIB0000100-${R()}-Amazon order`, 399, 2400);
  // Small local QR payments: the lines nobody can remember
  brand(36, () => `UPI-q000000101@ybl-YESB0YBLUPI-${R()}-Payment from Ph`, 10, 60);
  brand(10, () => `UPI-paytmqr000000demo01@paytm-PYTM0123456-${R()}-Sent using Paytm UPI`, 40, 260);
  brand(8, () => `UPI-gpay-10000000001@okbizaxis-UTIB0000100-${R()}-UPI`, 30, 180);
  brand(8, () => `UPI-q000000202@ybl-YESB0YBLUPI-${R()}-Payment from Ph`, 20, 120);
  brand(4, () => `UPI-bharatpe.0000000001@yesbankltd-YESB0YESBNK-${R()}-Pay`, 60, 240);
  // People: a repeat friend, splits both ways, and the cook paid by name
  for (const d of [5, 12, 19, 26]) L.push([d, `UPI-ROHAN SAMPLE-rohan.sample@okaxis-UTIB0000100-${R()}-Payment`, -amt(150, 600)]);
  L.push([9, `UPI-MEERA EXAMPLE-meera.example@oksbi-SBIN0000001-${R()}-Dinner split`, 640]);
  L.push([16, `IMPS-${R()}-ARJUN SAMPLE-HDFC-XXXXXXX0000-Trip share`, 3500]);
  L.push([21, `UPI-NISHA EXAMPLE-nisha.example@okicici-ICIC0000001-${R()}-Movie`, -310]);
  L.push([30, `UPI-LATA SAMPLE-lata.sample@ybl-SBIN0000001-${R()}-Cook salary`, -6000]);
  return toHdfcCsv(L.sort((a, b) => a[0] - b[0]), 2026, 11, 64210);
}
