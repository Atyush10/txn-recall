import { z } from "zod";
import { CATEGORIES } from "@/lib/types";

export const email = z.string().trim().toLowerCase().email("Enter a valid email").max(254);
export const password = z.string().min(1, "Password is required").max(128);
export const category = z.enum(CATEGORIES);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be yyyy-mm-dd").refine((d) => { const t = new Date(`${d}T00:00:00Z`); return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d; }, "Invalid date");
export const text = (max: number) => z.string().trim().min(1, "Required").max(max).refine((s) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s), "Invalid characters");
export const rupees = z.number().finite().positive().max(10_000_000);
