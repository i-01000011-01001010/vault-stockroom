// Writes src/demo-data.generated.js. Run with:  npm run demo:build   (deploy:demo does it for you)
import fs from "node:fs";
import { buildDemoData, OUTPUT } from "./lib/demo-build.mjs";

const major = Number(process.versions.node.split(".")[0]);
if (major < 22) {
  console.error("The demo build needs Node 22 or newer (it uses the built-in SQLite). You have " + process.versions.node + ".");
  process.exit(1);
}
const text = await buildDemoData();
fs.writeFileSync(OUTPUT, text);
console.log(`Wrote ${OUTPUT} (${(text.length / 1024).toFixed(0)} KB)`);
