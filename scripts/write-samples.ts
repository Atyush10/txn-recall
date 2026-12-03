import { writeFileSync } from "node:fs";
import { sampleHdfcCsv, sampleSbiCsv } from "../src/lib/sample";
writeFileSync("samples/hdfc-nov-2026.csv", sampleHdfcCsv());
writeFileSync("samples/sbi-oct-2026.csv", sampleSbiCsv());
console.log("wrote samples/hdfc-nov-2026.csv, samples/sbi-oct-2026.csv");
