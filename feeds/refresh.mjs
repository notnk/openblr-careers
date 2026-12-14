import fs from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const boards = {
  stripe: "Stripe",
  okta: "Okta",
  rubrik: "Rubrik",
  databricks: "Databricks",
  twilio: "Twilio",
  purestorage: "Pure Storage",
  zscaler: "Zscaler",
  elastic: "Elastic",
  mongodb: "MongoDB",
  gitlab: "GitLab",
};
let old = JSON.parse(
  fs.existsSync("jobs.json") ? fs.readFileSync("jobs.json", "utf8") : "[]",
);
let rows = (
  await Promise.all(
    Object.entries(boards).map(async ([b, c]) => {
      try {
        let r = await fetch(
          "https://boards-api.greenhouse.io/v1/boards/" +
            b +
            "/jobs?content=true",
          { signal: AbortSignal.timeout(30000) },
        );
        if (!r.ok) throw Error(r.status);
        return (await r.json()).jobs
          .filter(
            (x) =>
              /bangalore|bengaluru|kochi|cochin|ernakulam|kakkanad/i.test(
                x.location.name,
              ) && /^https:\/\//.test(x.absolute_url),
          )
          .map((x) => ({
            id: b + x.id,
            c,
            t: x.title,
            l: x.location.name,
            u: x.absolute_url,
            d: x.first_published,
            dept: x.departments?.[0]?.name || "",
            body: x.content || "",
            checked: new Date().toISOString(),
          }));
      } catch (e) {
        console.warn(c, e.message, "using cache");
        return old.filter((x) => x.c === c);
      }
    }),
  )
).flat();
const { default: extra } = await import("./sources.mjs");
const { portals } = await import("./portals.mjs");
rows.push(...extra, ...(await portals()));
rows = rows.filter((j) => j.d && Date.parse(j.d) <= Date.now());
if (!rows.length) throw Error("No listings returned");
rows.sort((a, b) => Date.parse(b.d) - Date.parse(a.d));
fs.writeFileSync("jobs.json", JSON.stringify(rows));
fs.writeFileSync("jobs.js", "const jobs=" + JSON.stringify(rows));
console.log(
  rows.length,
  "jobs",
  new Set(rows.map((j) => j.c)).size,
  "companies",
);
