import { describe, expect, it, vi } from "vitest";
import { reportError } from "../observability";

describe("reportError never leaks personal data", () => {
  it("scrubs emails, UPI IDs and long numbers from messages", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await reportError(new Error("failed for priya@example.com paying q912345678@ybl a/c 50100123456789"), { route: "/api/x?token=secret", method: "POST" });
    const line = String(spy.mock.calls[0][0]);
    expect(line).not.toMatch(/priya|q912345678|50100123456789|secret/);
    expect(JSON.parse(line)).toMatchObject({ level: "error", route: "/api/x", method: "POST" });
    spy.mockRestore();
  });
  it("scrubs UPI IDs without a dot and long tokens (security re-review M5)", async () => {
    const { scrub } = await import("../observability");
    expect(scrub("paid swiggy@icici and john@okhdfcbank token AbCdEfGhIjKlMnOpQrStUvWxYz012345")).toBe("paid [id] and [id] token [token]");
  });
  it("never logs Prisma error messages (they embed query values)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const e = Object.assign(new Error('Invalid `prisma.user.create()` invocation: email "priya@example.com" name "Ravi Kumar"'), { name: "PrismaClientKnownRequestError", code: "P2002", meta: { target: ["email"] } });
    await reportError(e);
    const line = String(spy.mock.calls[0][0]);
    expect(line).not.toMatch(/priya|Ravi/);
    expect(JSON.parse(line).message).toBe("prisma P2002 on email");
    spy.mockRestore();
  });
});
