const fs = require("fs");
const all = JSON.parse(fs.readFileSync("feeds/jobs.json"));
const ratings = JSON.parse(
  fs.readFileSync("private/reviews.json", "utf8").trim(),
);
const now = Date.now(),
  fresh = (j) =>
    j.d && Date.parse(j.d) <= now && now - Date.parse(j.d) <= 259200000;
async function originalPosting(j) {
  const url = new URL(j.u);
  if (url.hostname !== "jobsinblr.in") return url.href;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error("Listing unavailable: " + j.id);
  const html = await res.text();
  const data = JSON.parse(
    html.match(
      /<script id="__init" type="application\/json">([\s\S]+?)<\/script>/,
    )?.[1] || "{}",
  );
  if ("blr" + data.job?.job?.id !== j.id) throw Error("Listing ID changed");
  for (const entry of data.job.detail?.applyLinks || []) {
    const target = new URL(entry.link);
    if (
      target.protocol === "https:" &&
      !target.username &&
      !target.password &&
      /(^|\.)(naukri\.com|foundit\.in|linkedin\.com|myworkdayjobs\.com|myworkdaysite\.com)$/i.test(
        target.hostname,
      ) &&
      target.pathname.length > 1
    )
      return target.href;
  }
  throw Error("No original posting available");
}
async function publish() {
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
    let posting;
    try {
      posting = await originalPosting(j);
    } catch (e) {
      console.warn(j.id, e.message);
      continue;
    }
    if (seen.has(posting)) continue;
    seen.add(posting);
    seen.add(j.u);
    cards.push({
      ...j,
      posting,
      t: j.t.replace(/&#039;/g, "'").replace(/&amp;/g, "&"),
      c: r.company || j.c,
      city: /kochi|cochin|ernakulam|kakkanad/i.test(j.l)
        ? "Kochi"
        : "Bengaluru",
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
}
publish().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
