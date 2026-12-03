import { describe, expect, it } from "vitest";
import { decodeNarration, isGenericNote, isPhoneVpa, isVpa } from "../decode";

describe("isVpa", () => {
  it.each(["swiggy@icici", "rajesh.sharma77@okhdfcbank", "9876543210@ybl", "q912345678@ybl", "a-b_c@paytm", "  x1@ybl "])(
    "accepts %j",
    (s) => expect(isVpa(s)).toBe(true),
  );
  it.each(["", "plain", "@ybl", "a@", "a@1bank", "a b@ybl", "x@y", "HDFC0001234", "12345678"])("rejects %j", (s) =>
    expect(isVpa(s)).toBe(false),
  );
});

describe("isPhoneVpa", () => {
  it("detects 10-digit Indian mobile numbers", () => {
    expect(isPhoneVpa("9876543210@ybl")).toBe(true);
    expect(isPhoneVpa("919876543210@paytm")).toBe(true);
    expect(isPhoneVpa("+919876543210@ibl")).toBe(true);
  });
  it("rejects non-phone locals and missing input", () => {
    expect(isPhoneVpa("1234567890@ybl")).toBe(false); // does not start with 6-9
    expect(isPhoneVpa("q912345678@ybl")).toBe(false);
    expect(isPhoneVpa("rahul@okaxis")).toBe(false);
    expect(isPhoneVpa(undefined)).toBe(false);
    expect(isPhoneVpa("")).toBe(false);
  });
});

describe("isGenericNote", () => {
  it.each(["Payment", "NA", "Sent using Paytm UPI", "UPI", "Payment from Ph", "", " ", "x"])("treats %j as generic", (s) =>
    expect(isGenericNote(s)).toBe(true),
  );
  it("treats real notes as meaningful", () => {
    expect(isGenericNote("Dinner split")).toBe(false);
    expect(isGenericNote("RENT")).toBe(false);
  });
});

describe("decodeNarration: UPI layouts", () => {
  it("HDFC: UPI-NAME-vpa@x-IFSC-REF-NOTE", () => {
    const d = decodeNarration("UPI-SWIGGY-swiggy.in@icici-ICIC0DC0099-434512345678-Order food");
    expect(d).toMatchObject({
      rail: "UPI",
      payeeName: "SWIGGY",
      vpa: "swiggy.in@icici",
      bank: "ICICI Bank",
      ref: "434512345678",
      note: "Order food",
    });
  });

  it("HDFC: generic note 'Payment' is dropped, not used as note", () => {
    const d = decodeNarration("UPI-RAJU TEA STALL-q912345678@ybl-YESB0YBLUPI-434512345678-Payment");
    expect(d.payeeName).toBe("RAJU TEA STALL");
    expect(d.note).toBeUndefined();
    expect(d.bank).toBe("Yes Bank");
  });

  // KNOWN LIMITATION: the tokenizer splits on "-" so a hyphen inside a VPA local part is lost
  // (decode.ts decodeUpi split regex). Hyphen-delimited HDFC narrations make this inherently ambiguous.
  it.fails("HDFC: VPA with a hyphen in the local part keeps the whole local part", () => {
    const d = decodeNarration("UPI-ZOMATO LTD-zomato-order@paytm-PYTM0123456-434512345678-Zomato order");
    expect(d.vpa).toBe("zomato-order@paytm");
    expect(d.ref).toBe("434512345678");
  });

  it("HDFC: lowercases VPA", () => {
    expect(decodeNarration("UPI-X-Raju.K@OkAxis-UTIB0000100-434512345678-hi").vpa).toBe("raju.k@okaxis");
  });

  it("HDFC: phone-number VPA and no name", () => {
    const d = decodeNarration("UPI-9876543210@ibl-SBIN0000001-434512345678-NA");
    expect(d.vpa).toBe("9876543210@ibl");
    expect(d.payeeName).toBeUndefined();
    expect(d.bank).toBe("SBI");
    expect(isPhoneVpa(d.vpa)).toBe(true);
  });

  it("SBI: TO TRANSFER-UPI/DR/ref/NAME/BANK/vpa/note", () => {
    const d = decodeNarration("TO TRANSFER-UPI/DR/434512345678/RAJU TEA/YESB/q912345678@ybl/Payment");
    expect(d).toMatchObject({ rail: "UPI", ref: "434512345678", payeeName: "RAJU TEA", bank: "Yes Bank", vpa: "q912345678@ybl" });
    expect(d.note).toBeUndefined();
  });

  it("SBI: BY TRANSFER-UPI/CR is decoded too and keeps a real note", () => {
    const d = decodeNarration("BY TRANSFER-UPI/CR/434512345678/SNEHA RAO/SBIN/sneharao@oksbi/Movie");
    expect(d).toMatchObject({ rail: "UPI", payeeName: "SNEHA RAO", vpa: "sneharao@oksbi", note: "Movie", bank: "SBI" });
  });

  it("ICICI: UPI/ref/note/vpa/bank prefers a name-like token and treats the remainder as note", () => {
    const d = decodeNarration("UPI/434512345678/chai/q123456789@ybl/Yes Bank");
    expect(d.rail).toBe("UPI");
    expect(d.ref).toBe("434512345678");
    expect(d.vpa).toBe("q123456789@ybl");
    expect(d.bank).toBe("Yes Bank");
  });

  it("Axis: UPI/P2M/ref/NAME/note/bank", () => {
    const d = decodeNarration("UPI/P2M/434512345678/BIG BAZAAR/groceries/HDFC BANK");
    expect(d).toMatchObject({ rail: "UPI", upiType: "P2M", ref: "434512345678", payeeName: "BIG BAZAAR", note: "groceries" });
  });

  it("Axis: P2A marker is captured", () => {
    const d = decodeNarration("UPI/P2A/434512345678/RAHUL SHARMA/rent/HDFC BANK");
    expect(d.upiType).toBe("P2A");
    expect(d.payeeName).toBe("RAHUL SHARMA");
    expect(d.note).toBe("rent");
  });

  it("detects UPI from a bare VPA even without the UPI prefix", () => {
    const d = decodeNarration("abc.def@okaxis");
    expect(d.rail).toBe("UPI");
    expect(d.vpa).toBe("abc.def@okaxis");
  });

  it("underscore and asterisk in names are cleaned", () => {
    expect(decodeNarration("UPI-RAJU_TEA*STALL-q912345678@ybl-YESB0YBLUPI-434512345678-Payment").payeeName).toBe("RAJU TEA STALL");
  });

  it("a payee name ending in Ltd/Limited is not mistaken for a bank", () => {
    const d = decodeNarration("UPI-Zomato Ltd-zomato-order@paytm-PYTM0123456-434512345678-Zomato order");
    expect(d.payeeName).toBe("Zomato Ltd");
    expect(d.bank).toBe("Paytm Payments Bank");
  });

  it("does not crash on empty or whitespace narration", () => {
    expect(decodeNarration("").rail).toBe("OTHER");
    expect(decodeNarration("   ").rail).toBe("OTHER");
  });
});

describe("decodeNarration: other rails", () => {
  it("NEFT: extracts counterparty name", () => {
    const d = decodeNarration("NEFT CR-CITI0000001-ACME CORP-RAHUL-CITIN123456789");
    expect(d.rail).toBe("NEFT");
    expect(d.payeeName).toMatch(/ACME CORP/);
  });

  it("NEFT salary credit: rail is SALARY and payee name is the employer, not a code", () => {
    const d = decodeNarration("NEFT CR-CITI0000001-ACME TECHNOLOGIES PVT LTD-SALARY OCT 2026-CITIN123456789");
    expect(d.rail).toBe("SALARY");
    expect(d.payeeName).toBe("ACME TECHNOLOGIES PVT LTD");
  });

  it("IMPS: ref and person name", () => {
    const d = decodeNarration("IMPS-412345678901-PRIYA MENON-HDFC-XXXXXXX5678-Trip share");
    expect(d.rail).toBe("IMPS");
    expect(d.ref).toBe("412345678901");
    expect(d.payeeName).toBe("PRIYA MENON");
  });

  it("MMT/IMPS is IMPS", () => {
    expect(decodeNarration("MMT/IMPS/412345678901/Rent/RAVI KUMAR/HDFC0001").rail).toBe("IMPS");
  });

  it("RTGS", () => {
    expect(decodeNarration("RTGS DR-HDFC0001234-SOME BUILDERS-R123").rail).toBe("RTGS");
  });

  it.each([
    "ATW-416021XXXXXX1234-S1ANBG12-BANGALORE",
    "NWD-416021XXXXXX1234-123",
    "CASH WITHDRAWAL SELF",
    "EAW-416021XXXXXX1234-ABC",
  ])("ATM: %s", (n) => {
    const d = decodeNarration(n);
    expect(d.rail).toBe("ATM");
    expect(d.payeeName).toBeUndefined();
  });

  it("NACH/ACH", () => {
    expect(decodeNarration("NACH-ICICI PRU MF-SIP-123456789").rail).toBe("NACH");
    const d = decodeNarration("ACH D- BAJAJ FINANCE LTD-12345678");
    expect(d.rail).toBe("NACH");
    expect(d.payeeName).toMatch(/BAJAJ FINANCE/i);
  });

  it.each(["CREDIT INTEREST CAPITALISED", "INT.PD:01-10-2026 TO 31-10-2026", "SB INT CREDIT"])("interest: %s", (n) =>
    expect(decodeNarration(n).rail).toBe("INTEREST"),
  );

  it.each(["SMS ALERT CHARGES", "DEBIT CARD ANNUAL FEE CHGS INCL GST", "MIN BAL PENALTY", "CONSOLIDATED CHARGES"])(
    "charges: %s",
    (n) => expect(decodeNarration(n).rail).toBe("CHARGES"),
  );

  it("POS card: strips masked card number and POS prefix", () => {
    const d = decodeNarration("POS 416021XXXXXX1234 DMART AVENUE SUPERMARTS");
    expect(d.rail).toBe("CARD");
    expect(d.payeeName).toBe("DMART AVENUE SUPERMARTS");
  });

  it("salary on non-NEFT narration", () => {
    expect(decodeNarration("SALARY CREDIT ACME").rail).toBe("SALARY");
  });

  it("SALE is not salary", () => {
    expect(decodeNarration("POS FLASH SALE STORE").rail).not.toBe("SALARY");
  });

  it("falls back to OTHER", () => {
    expect(decodeNarration("MISC ENTRY 77").rail).toBe("OTHER");
  });

  it("billpay", () => {
    expect(decodeNarration("BIL/ONL/000123456789/BESCOM").rail).toBe("BILLPAY");
  });

  it("cheque", () => {
    expect(decodeNarration("CHQ PAID 000123 SHARMA").rail).toBe("CHEQUE");
  });
});
