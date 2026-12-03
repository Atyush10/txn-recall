import { describe, expect, it } from "vitest";
import { BUSINESS_HINTS, MERCHANTS, NOTE_HINTS, QR_VPA_PATTERNS, findMerchant } from "../merchants";

const byVpa = (vpa: string) => findMerchant({ vpa, narration: "" });

describe("findMerchant: VPA matching", () => {
  it("matches a known brand at the start of the local part", () => {
    const h = byVpa("swiggy.in@icici")!;
    expect(h.merchant.name).toBe("Swiggy");
    expect(h.via).toBe("vpa");
    expect(h.matched).toBe("swiggy.in@icici");
  });

  it.each([
    ["pay.swiggy@icici", "Swiggy"],
    ["pay-swiggy@icici", "Swiggy"],
    ["pay_swiggy@icici", "Swiggy"],
    ["uber.rides@hdfcbank", "Uber"],
    ["licindia.bbps@hdfcbank", "LIC"],
  ])("matches %s after a separator or at start", (vpa, name) => {
    expect(byVpa(vpa)?.merchant.name).toBe(name);
  });

  it("does NOT match LIC inside alice@okaxis", () => {
    expect(byVpa("alice@okaxis")).toBeNull();
  });

  it("does NOT match Bajaj Finance for bajaj.rahul@okaxis", () => {
    const h = byVpa("bajaj.rahul@okaxis");
    expect(h?.merchant.name).not.toBe("Bajaj Finance");
    expect(h).toBeNull();
  });

  it("does not match a brand that merely appears mid-word in the local part", () => {
    expect(byVpa("superswiggyfan@ybl")).toBeNull();
    expect(byVpa("xuber99@ybl")).toBeNull();
  });

  it("does not match on the PSP handle", () => {
    expect(byVpa("someone@swiggy")).toBeNull();
  });

  it("is case-insensitive for VPAs", () => {
    expect(byVpa("SWIGGY.IN@ICICI")?.merchant.name).toBe("Swiggy");
  });
});

describe("findMerchant: name and narration matching", () => {
  it("matches the payee name as whole words", () => {
    const h = findMerchant({ payeeName: "ZOMATO LTD", narration: "x" })!;
    expect(h.merchant.name).toBe("Zomato");
    expect(h.via).toBe("name");
  });

  it("does not match inside a longer word (Ola vs Gola/Cola)", () => {
    expect(findMerchant({ payeeName: "Coca Cola Stall", narration: "UPI-Coca Cola Stall" })).toBeNull();
  });

  it("prefers the longer phrase (Swiggy Instamart over Swiggy)", () => {
    const h = findMerchant({ payeeName: "SWIGGY INSTAMART", narration: "" })!;
    expect(h.merchant.name).toBe("Swiggy Instamart");
  });

  it("matches free-text narration for words >= 4 chars", () => {
    const h = findMerchant({ narration: "POS 416021XXXXXX1234 DMART AVENUE SUPERMARTS" })!;
    expect(h.merchant.name).toBe("DMart");
    expect(h.via).toBe("narration");
  });

  it("ignores very short words (< 4 chars) in free-text narration", () => {
    // "lic" and "ola" are ambiguous in prose; they are only trusted from VPA or payee name
    expect(findMerchant({ narration: "PAID LIC AGENT" })).toBeNull();
    expect(findMerchant({ narration: "ola" })).toBeNull();
  });

  it("returns null when nothing matches", () => {
    expect(findMerchant({ narration: "UPI-RAJU TEA STALL-q9@ybl" })).toBeNull();
    expect(findMerchant({ narration: "" })).toBeNull();
  });
});

describe("merchant data tables", () => {
  it("has at least ~100 merchants with names and categories", () => {
    expect(MERCHANTS.length).toBeGreaterThanOrEqual(100);
    for (const m of MERCHANTS) {
      expect(m.name).toBeTruthy();
      expect(m.words.length).toBeGreaterThan(0);
    }
  });
  it("every merchant has at least one word that the narration cleaner can actually match", () => {
    for (const m of MERCHANTS) expect(m.words.some((w) => /^[a-z0-9 ]+$/.test(w))).toBe(true);
  });
  it("matches Booking.com via its cleaned form", () => {
    expect(findMerchant({ payeeName: "BOOKING.COM", narration: "" })?.merchant.name).toBe("Booking.com");
  });
  it("exports hint tables", () => {
    expect(BUSINESS_HINTS.length).toBeGreaterThan(5);
    expect(QR_VPA_PATTERNS.length).toBeGreaterThan(3);
    expect(NOTE_HINTS.length).toBeGreaterThan(5);
  });
});
