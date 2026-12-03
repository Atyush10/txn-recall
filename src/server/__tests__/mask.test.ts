import { describe, expect, it } from "vitest";
import { maskSensitive } from "../mask";

describe("maskSensitive (security review M4)", () => {
  it("masks digit runs of 20+ (previously stored verbatim)", () => {
    expect(maskSensitive("NEFT 12345678901234567890123 FOO")).toBe("NEFT XXXX0123 FOO");
  });
  it("masks 13–19 digit runs", () => expect(maskSensitive("TRF 50100123456789 X")).toBe("TRF XXXX6789 X"));
  it("masks grouped card numbers", () => {
    expect(maskSensitive("POS 4111 1111 1111 1234 AMAZON")).toBe("POS XXXX1234 AMAZON");
    expect(maskSensitive("POS 4111-1111-1111-1234 AMAZON")).toBe("POS XXXX1234 AMAZON");
  });
  it("masks digits after account keywords", () => expect(maskSensitive("A/C NO 123456789 SAL")).toBe("A/C NO XXXX6789 SAL"));
  it("keeps 12-digit UPI refs and phone-number VPAs", () => {
    const s = "UPI-9876543210@ibl-SBIN0000001-434512345678-NA";
    expect(maskSensitive(s)).toBe(s);
  });
});
