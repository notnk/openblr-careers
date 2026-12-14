const fs = require("node:fs");
fs.mkdirSync("private", { recursive: true });
for (const [file, content] of Object.entries({
  "feeds/indexed.json": "[]",
  "private/reviews.json": "{}",
  "private/ledger.json": "{}",
  "jobs.js": "const jobs=[];const feedChecked=new Date().toISOString();",
  "approved.json": "[]",
  "forms.json": "[]",
})) {
  if (!fs.existsSync(file)) fs.writeFileSync(file, content, { flag: "wx" });
}
