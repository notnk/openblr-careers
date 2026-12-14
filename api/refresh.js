module.exports = async (req, res) => {
  if (
    process.env.CRON_SECRET &&
    req.headers.authorization !== "Bearer " + process.env.CRON_SECRET
  )
    return res.status(401).end();
  const base = "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const results = await Promise.all(
    [
      "stripe",
      "okta",
      "rubrik",
      "databricks",
      "twilio",
      "purestorage",
      "zscaler",
      "elastic",
      "gitlab",
      "mongodb",
    ].map(async (board) => {
      const resp = await fetch(base + "/api/jobs?board=" + board);
      return [board, resp.ok ? (await resp.json()).length : null];
    }),
  );
  res
    .status(results.some((x) => x[1] === null) ? 502 : 200)
    .json(Object.fromEntries(results));
};
