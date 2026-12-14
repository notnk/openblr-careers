const fs = require("fs");
const feed = JSON.parse(
  fs
    .readFileSync("jobs.js", "utf8")
    .split("const jobs=")[1]
    .split(";const feedChecked=")[0],
);
const ratings = JSON.parse(
  fs.readFileSync("private/reviews.json", "utf8").trim(),
);
const ledger = JSON.parse(fs.readFileSync("private/ledger.json", "utf8"));
let email = [],
  forms = [];
for (let j of feed) {
  let r = ratings[j.id];
  if (ledger[j.id] || !r.approved || j.fit.score < 75) continue;
  let item = {
    id: j.id,
    company: j.c,
    title: j.t,
    url: j.u,
    d: j.d,
    fit: j.fit.score,
  };
  if (
    r.email &&
    r.verifiedEmail &&
    j.body.includes(r.email) &&
    /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(r.email) &&
    /^https:\/\/infopark\.in\/jobs\//.test(j.u)
  )
    email.push({
      ...item,
      to: r.email,
      note:
        r.applicationNote ||
        "I would welcome a discussion about this opportunity.",
    });
  else if (r.formReviewed && !/linkedin|naukri|jobsinblr/i.test(j.source))
    forms.push(item);
}
fs.writeFileSync("approved.json", JSON.stringify(email));
fs.writeFileSync("forms.json", JSON.stringify(forms));
console.log(email.length, "email jobs", forms.length, "employer forms");
