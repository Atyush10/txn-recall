/*
 * Decorative backdrop: rows of raw bank-statement lines drifting past, each followed by the plain answer Recall reads from it.
 * Pure CSS motion (see .river in globals.css); hidden from assistive tech; frozen under prefers-reduced-motion.
 */
const LINES: readonly (readonly [string, string])[] = [
  ["UPI-Zomato Ltd-zomato-order@paytm-PYTM0123456-409902874474", "Zomato order"],
  ["UPI-Q912345678-q912345678@ybl-YESB0YBLUPI-405934873099", "Tea stall"],
  ["NACH-ICICI PRU MF-SIP-77120394", "Mutual fund SIP"],
  ["UPI-RAJESH SHARMA-rajesh.sharma77@okhdfcbank", "Rent"],
  ["UPI-UBER INDIA SYSTEMS PVT-uber.rides@hdfcbank", "Uber trip"],
  ["IMPS-532118-PRIYA MENON-HDFC-XXXXXXX5678", "Trip share"],
  ["UPI-APOLLO PHARMACY-apollopharmacy.rzp@icici", "Medicines"],
  ["UPI-BESCOM-bescom.bbps@hdfcbank", "Electricity bill"],
  ["UPI-SWIGGY-swiggy.instamart@icici", "Groceries"],
  ["UPI-ZERODHA BROKING LTD-zerodha.rzp@hdfcbank", "Investments"],
  ["DEBIT CARD ANNUAL FEE CHGS INCL GST", "Bank charges"],
  ["UPI-SHREE GANESH GENERAL STORES-paytmqr2810050501", "Kirana store"],
];

const ROWS = 9;

export function StatementRiver({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`river ${className}`}>
      {Array.from({ length: ROWS }, (_, r) => {
        const row = LINES.map((_, i) => LINES[(i + r * 5) % LINES.length]);
        return (
          <div key={r} className="river__row">
            {/* the row is drawn twice so a -50% translate loops without a seam */}
            {[0, 1].map((copy) => (
              <span key={copy} className="river__run">
                {row.map(([raw, answer]) => (
                  <span key={raw} className="river__item">
                    {raw} <b>{answer}</b>
                  </span>
                ))}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
