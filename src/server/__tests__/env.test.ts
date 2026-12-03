import { describe, expect, it } from "vitest";
import { checkEnv } from "../env";

const k = (c: string) => Buffer.alloc(32, c).toString("base64");
const good = {
  NODE_ENV: "production",
  ENCRYPTION_KEY_V1: "q3Xv9Lr2Tg8Wk1Zp5Nc7Hy0Bm4Jd6Fs2Qa8Re1Ut5Yo=",
  HMAC_KEY: "Zt4Ld9Qw2Xe7Rb1Nk6Hy3Pv8Cm0Js5Fa9Ug2Wo4Ti7E=",
  DATABASE_URL: "postgresql://app:pw@db.internal:5432/recall?sslmode=require",
  APP_URL: "https://recall.example.in",
  RESEND_API_KEY: "re_x",
  EMAIL_FROM: "Recall <no-reply@recall.example.in>",
  GRIEVANCE_OFFICER_EMAIL: "grievance@recall.example.in",
} as unknown as NodeJS.ProcessEnv;

describe("startup configuration check", () => {
  it("accepts a correct production config", () => expect(checkEnv(good)).toEqual([]));
  it.each([
    [{ ENCRYPTION_KEY_V1: "" }, /ENCRYPTION_KEY_V1/],
    [{ ENCRYPTION_KEY_V1: k("a") }, /placeholder/],
    [{ HMAC_KEY: good.ENCRYPTION_KEY_V1 }, /different/],
    [{ DATABASE_URL: "file:./dev.db" }, /Postgres/],
    [{ DATABASE_URL: "postgresql://app:pw@db.internal:5432/recall" }, /TLS/],
    [{ APP_URL: "http://recall.example.in" }, /https/],
    [{ RESEND_API_KEY: "" }, /RESEND_API_KEY/],
    [{ EMAIL_OUTBOX_FILE: "./tmp/outbox.jsonl" }, /EMAIL_OUTBOX_FILE/],
    [{ GRIEVANCE_OFFICER_EMAIL: "" }, /GRIEVANCE/],
    [{ ENCRYPTION_KEY_V1: "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" }, /CI test key/],
  ])("rejects %j", (patch, re) => {
    expect(checkEnv({ ...good, ...patch } as NodeJS.ProcessEnv).join(" ")).toMatch(re);
  });
});
