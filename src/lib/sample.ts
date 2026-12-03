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
  const y = 2026, m = 11;
  let bal = 85234.5;
  const rows = lines(m, 42).map(([d, n, a]) => {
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
