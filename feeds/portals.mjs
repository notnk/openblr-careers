import fs from "node:fs";
export async function portals() {
  let rows = JSON.parse(
    fs.readFileSync(new URL("./indexed.json", import.meta.url), "utf8").trim(),
  );
  for (const slug of [
    "backend-developer-jobs",
    "ai-ml-jobs",
    "software-engineer-jobs",
    "full-stack-developer-jobs",
  ]) {
    try {
      const res = await fetch("https://jobsinblr.in/" + slug + "/", {
        signal: AbortSignal.timeout(12000),
      });
      const html = await res.text(),
        data = JSON.parse(
          html.match(
            /<script id="__init" type="application\/json">([\s\S]+?)<\/script>/,
          )?.[1] || "{}",
        );
      for (const j of data.list?.jobs || []) {
        if (
          !/^[\w-]+$/.test(j.slug) ||
          !/^\d+$/.test(j.id) ||
          !j.postedAt ||
          Date.now() - Date.parse(j.postedAt) > 259200000 ||
          !j.company
        )
          continue;
        const via = {
          naukri: "Naukri",
          linkedin: "LinkedIn",
          foundit: "Foundit",
          workday: "Workday",
        }[j.via];
        if (!via) continue;
        rows.push({
          id: "blr" + j.id,
          c: j.company,
          t: j.title,
          l: j.location,
          u: "https://jobsinblr.in/job/" + j.id + "/" + j.slug,
          d: j.postedAt,
          dept: "",
          body: [j.snippet, (j.skills || []).join(", ")].join("\n"),
          source: via + " via Jobsinblr",
          checked: new Date().toISOString(),
        });
      }
    } catch (e) {
      console.warn(slug, e.message);
    }
  }
  return [
    ...new Map(
      rows
        .filter((j) => Date.now() - Date.parse(j.d) < 259200000)
        .map((j) => [j.id, j]),
    ).values(),
  ];
}
