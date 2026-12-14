const { get, put, list } = require("@vercel/blob");
const mail = require("nodemailer");
const crypto = require("node:crypto");
const forms = require("../forms.json");
const targets = require("../approved.json");
const same = (a, b) =>
  !!a &&
  !!b &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const options = {
  access: "private",
  addRandomSuffix: false,
  contentType: "application/json",
};
const write = (k, v, overwrite = false) =>
  put("agent/" + k + ".json", JSON.stringify(v), {
    ...options,
    allowOverwrite: overwrite,
  });
async function read(k) {
  const r = await get("agent/" + k + ".json", {
    access: "private",
    useCache: false,
  });
  return r ? await new Response(r.stream).json() : null;
}
const active = (j) =>
  Date.now() >= Date.parse(j.d) &&
  Date.now() - Date.parse(j.d) <= 259200000 &&
  j.fit >= 75;
async function send(j, person, transport) {
  const id = "jobs/" + j.id;
  if ((await read(id)) || !active(j)) return;
  const row = {
    id: j.id,
    company: j.company,
    title: j.title,
    url: j.url,
    at: new Date().toISOString(),
    status: "pending",
  };
  const r = await fetch(j.url, {
    signal: AbortSignal.timeout(9000),
    redirect: "error",
  });
  const html = await r.text();
  if (
    !r.ok ||
    !html.toLowerCase().includes(j.to.toLowerCase()) ||
    /position has been filled|job (?:is )?expired|no longer accepting/i.test(
      html,
    )
  )
    return;
  await write(id, row);
  try {
    let result = await transport.sendMail({
      from: { name: person.name, address: person.from },
      to: j.to,
      subject: "Application for " + j.title + " — " + person.name,
      text:
        "Dear " +
        j.company +
        " hiring team,\n\nI am applying for the " +
        j.title +
        " role in Kochi. " +
        j.note +
        "\n\nI have attached my résumé and would welcome the opportunity to discuss the role.\n\nBest regards,\n" +
        person.name,
      attachments: [
        {
          filename: "Resume.pdf",
          content: Buffer.from(person.pdf, "base64"),
          contentType: "application/pdf",
        },
      ],
    });
    if (result.accepted.length === 1) {
      row.status = "sent";
      row.at = new Date().toISOString();
      row.receipt = result.messageId;
    }
  } catch {
    row.status = "check sent mail";
  }
  await write(id, row, true);
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const env = process.env;
  const auth = req.headers.authorization || "";
  const cron =
    req.method === "GET" &&
    env.CRON_SECRET &&
    same(auth, "Bearer " + env.CRON_SECRET);
  if (!cron && !same(auth, "Bearer " + (env.AGENT_AUTH || crypto.randomUUID())))
    return res.status(401).json({ error: "Private agent" });
  try {
    const ready = !!(env.GMAIL_APP_PASSWORD && env.APPLICANT);
    const action = req.body?.action;
    if (req.method === "POST" && ["pause", "resume"].includes(action))
      await write("settings", { paused: action === "pause" }, true);
    if (
      req.method === "POST" &&
      action === "skip" &&
      /^[a-z0-9_-]{1,90}$/i.test(req.body.id)
    )
      await write("skipped/" + req.body.id, { skip: !!req.body.skip }, true);
    const skipped = new Set();
    for (const j of [...forms, ...targets])
      if ((await read("skipped/" + j.id))?.skip) skipped.add(j.id);
    const eligible = (j) => active(j) && !skipped.has(j.id);
    const paused = !!(await read("settings"))?.paused;
    if (
      (cron || (req.method === "POST" && action === "run")) &&
      ready &&
      !paused
    ) {
      const person = JSON.parse(Buffer.from(env.APPLICANT, "base64"));
      const smtp = mail.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: person.from,
          pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, ""),
        },
        connectionTimeout: 9000,
        socketTimeout: 15000,
      });
      await smtp.verify();
      for (const job of targets.filter(eligible)) await send(job, person, smtp);
    }
    let rows = [],
      cursor;
    do {
      const page = await list({ prefix: "agent/jobs/", cursor });
      for (const item of page.blobs)
        rows.push(await read(item.pathname.slice(6, -5)));
      cursor = page.hasMore ? page.cursor : null;
    } while (cursor);
    res.json({
      paused,
      ready,
      forms: forms.filter(eligible),
      rows: rows.filter(Boolean),
      queue: targets
        .filter((j) => eligible(j) && !rows.some((x) => x?.id === j.id))
        .map((j) => j.id),
    });
  } catch {
    res
      .status(503)
      .json({
        error:
          "Agent unavailable. Verify sender and storage settings before retrying.",
      });
  }
};
