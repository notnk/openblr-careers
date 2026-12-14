import { createHash } from "node:crypto";
const cities = /bangalore|bengaluru|cochin|kochi|ernakulam|kakkanad/i;
const relevant =
  /java\b|backend|back.end|software (?:developer|engineer|development)|\b(?:ai|genai|llm|generative ai|ml)\b|python|full.stack|application developer|spring boot/i;
const skip =
  /\b(?:manager|director|principal|lead|staff|architect|intern|test|marketing|seo|qa|sales|trainer)\b/i;
const accepted = (t) => relevant.test(t) && !skip.test(t);
const request = async (u, html = false) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(18000) });
  if (!r.ok) throw Error(r.status);
  return html ? r.text() : r.json();
};
const hash = (u) => createHash("sha256").update(u).digest("hex").slice(0, 20);
async function parallel(q, n, fn) {
  let out = [];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (q.length) {
        let item = q.shift();
        try {
          out.push(...(await fn(item)));
        } catch (e) {
          console.warn(String(item).slice(0, 65), e.message);
        }
      }
    }),
  );
  return out;
}
const pack = (source, c, t, l, u, d, body, id) => ({
  id: id || hash(u),
  source,
  c,
  t,
  l,
  u,
  d,
  dept: "",
  body: body || "",
  checked: new Date().toISOString(),
});
const feeds = {
  Greenhouse:
    "codeandtheory smartsheet netskope fivetran groww inmobi newrelic mixpanel project44",
  Lever: "cred zeta coupa meesho paytm mindtickle",
  Ashby: "sarvam openai airwallex",
  SmartRecruiters:
    "WesternDigital BoschGroup Freshworks Eurofins Sutherland SyngentaGroup",
};
const remote = await parallel(
  Object.entries(feeds).flatMap(([k, v]) => v.split(" ").map((b) => [k, b])),
  5,
  async ([k, b]) => {
    let u = {
      Greenhouse:
        "https://boards-api.greenhouse.io/v1/boards/" +
        b +
        "/jobs?content=true",
      Lever: "https://api.lever.co/v0/postings/" + b + "?mode=json",
      Ashby: "https://api.ashbyhq.com/posting-api/job-board/" + b,
      SmartRecruiters:
        "https://api.smartrecruiters.com/v1/companies/" +
        b +
        "/postings?country=in&limit=100",
    }[k];
    let a = await request(u),
      rows = [];
    for (let j of a.jobs || a.content || a) {
      let l =
          j.location?.city ||
          j.location?.name ||
          j.categories?.location ||
          j.location,
        t = j.title || j.text || j.name;
      if (!cities.test(l) || !accepted(t)) continue;
      let c =
        j.company?.name ||
        {
          sarvam: "Sarvam AI",
          cred: "CRED",
          newrelic: "New Relic",
          inmobi: "InMobi",
          smartsheet: "Smartsheet",
        }[b] ||
        b[0].toUpperCase() + b.slice(1);
      if (k === "SmartRecruiters") {
        try {
          let x = await request(u.split("?")[0] + "/" + j.id);
          rows.push(
            pack(
              k,
              c,
              t,
              l,
              x.postingUrl || x.applyUrl,
              x.releasedDate,
              Object.values(x.jobAd.sections)
                .map((s) => s.text)
                .join("\n"),
            ),
          );
        } catch {}
        continue;
      }
      rows.push(
        pack(
          k,
          c,
          t,
          l,
          j.absolute_url || j.hostedUrl || j.jobUrl,
          j.first_published ||
            j.publishedAt ||
            (j.createdAt ? new Date(j.createdAt).toISOString() : null),
          j.content ||
            j.descriptionHtml ||
            [j.description, ...(j.lists || []).map((v) => v.content)].join(
              "\n",
            ),
        ),
      );
    }
    return rows;
  },
);
const info = new Map();
for (let query of [
  "java",
  "spring boot",
  "generative ai",
  "AI engineer",
  "LLM",
  "Agentic AI",
]) {
  for (let page = 1; page <= 5; page++) {
    try {
      let s = await request(
        "https://infopark.in/companies-job?search=" +
          encodeURIComponent(query) +
          "&page=" +
          page,
        true,
      );
      for (let box of s.split('class="company-area job-area"').slice(1)) {
        let [t, c] = [...box.matchAll(/title="([^"]+)"/g)].map((m) => m[1]),
          l = box.match(/class="text-truncate">\s*([^<]+)/)?.[1]?.trim(),
          u = box.match(/href="(https:\/\/infopark.in\/jobs\/[^"]+)"/)?.[1],
          end = box.match(/End Date:\s*([\w-]+)/)?.[1],
          start = box.match(/Created Date:\s*([\w-]+)/)?.[1];
        if (
          !u ||
          !cities.test(l) ||
          !accepted(t) ||
          !(Date.parse(end + " 23:59:59 GMT+0530") > Date.now())
        )
          continue;
        info.set(u, { t, c, l, start, end });
      }
      if (!s.includes('rel="next"')) break;
    } catch (e) {
      console.warn(query, e.message);
      break;
    }
  }
}
const local = await parallel([...info.keys()], 2, async (u) => {
  let { t, c, l, start, end } = info.get(u),
    h = await request(u, true);
  let i = h.indexOf("Job Summary");
  let body = h
    .slice(i < 0 ? h.indexOf("<h1") : i)
    .split("<footer")[0]
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 8000);
  return [
    {
      ...pack(
        "Infopark",
        c,
        t,
        l,
        u,
        new Date(start + " 00:00:00 GMT+0530").toISOString(),
        body,
      ),
      end,
    },
  ];
});
const amazon = await parallel(["Bengaluru", "Kochi"], 2, async (city) => {
  const a = await request(
    "https://www.amazon.jobs/en/search.json?base_query=software+development+engineer&city%5B%5D=" +
      city +
      "&sort=recent&result_limit=100",
  );
  return a.jobs
    .filter(
      (x) =>
        cities.test(x.city) &&
        !x.is_manager &&
        !x.is_intern &&
        accepted(x.title) &&
        x.job_path.startsWith("/"),
    )
    .map((x) =>
      pack(
        "Amazon Jobs",
        "Amazon",
        x.title,
        x.city,
        "https://www.amazon.jobs" + x.job_path,
        new Date(x.posted_date + " 00:00:00 GMT+0530").toISOString(),
        [
          x.description,
          "Basic qualifications",
          x.basic_qualifications,
          "Preferred qualifications",
          x.preferred_qualifications,
        ].join("\n"),
        "amazon" + x.id_icims,
      ),
    );
});
export default [
  ...new Map(
    [...remote, ...local, ...amazon]
      .filter((x) => /^https:\/\//.test(x.u))
      .map((j) => [j.id, j]),
  ).values(),
];
