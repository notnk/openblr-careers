const names = {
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
module.exports = async (req, res) => {
  const b = req.query.board;
  if (typeof b !== "string" || !Object.hasOwn(names, b))
    return res.status(400).end();
  try {
    const r = await fetch(
      "https://boards-api.greenhouse.io/v1/boards/" + b + "/jobs?content=true",
      { signal: AbortSignal.timeout(22000) },
    );
    if (!r.ok) throw Error();
    const rows = (await r.json()).jobs
      .filter(
        (x) =>
          /bangalore|bengaluru/i.test(x.location.name) &&
          /^https:\/\//.test(x.absolute_url),
      )
      .map((x) => ({
        id: b + x.id,
        c: names[b],
        t: x.title,
        l: x.location.name,
        u: x.absolute_url,
        d: x.first_published || x.updated_at,
        dept: x.departments?.[0]?.name || "",
        body: x.content || "",
        checked: new Date().toISOString(),
      }));
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600");
    res.status(200).json(rows);
  } catch {
    res.status(502).end();
  }
};
