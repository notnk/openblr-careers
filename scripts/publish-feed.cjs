const fs = require("fs");
const all = JSON.parse(fs.readFileSync("feeds/jobs.json"));
const ratings = JSON.parse(
  fs.readFileSync("private/reviews.json", "utf8").trim(),
);
const now = Date.now(),
  fresh = (j) =>
    j.d && Date.parse(j.d) <= now && now - Date.parse(j.d) <= 259200000;
const seen = new Set();
const cards = [];
for (const j of all.filter(fresh)) {
  const r = ratings[j.id];
  if (!r || !r.approved || seen.has(j.u)) continue;
  if (
    !/bangalore|bengaluru|kochi|cochin|ernakulam|kakkanad/i.test(j.l) ||
    !/^https:\/\//.test(j.u)
  )
    continue;
  let score = r.parts.reduce((a, b) => a + b, 0);
  if (
    r.parts.length !== 4 ||
    !r.parts.every(
      (v, i) => Number.isInteger(v) && v >= 0 && v <= [30, 35, 25, 10][i],
    )
  )
    throw Error("Invalid score");
  if (score < 75) continue;
  seen.add(j.u);
  cards.push({
    ...j,
    t: j.t.replace(/&#039;/g, "'").replace(/&amp;/g, "&"),
    c: r.company || j.c,
    city: /kochi|cochin|ernakulam|kakkanad/i.test(j.l) ? "Kochi" : "Bengaluru",
    fit: {
      score,
      parts: r.parts,
      reason: r.summary,
      gap: r.gap,
      skills: r.skills,
    },
    source: j.source || "Greenhouse",
  });
}
cards.sort(
  (a, b) => b.fit.score - a.fit.score || Date.parse(b.d) - Date.parse(a.d),
);
fs.writeFileSync(
  "jobs.js",
  "const jobs=" +
    JSON.stringify(cards) +
    ";const feedChecked=" +
    JSON.stringify(new Date()) +
    ";",
);
console.log(
  all.filter(fresh).length,
  "recent posts",
  cards.map((j) => [j.t, j.fit.score, j.city]),
);
