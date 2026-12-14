# OpenBLR

[Live job board](https://openblr-careers.vercel.app)

OpenBLR ranks recent Java backend and applied AI openings in Bengaluru and Kochi. The dashboard shows roles published within 72 hours and scored at least 75 out of 100. A match score represents an assessment of fit, not a hiring probability.

## Local setup

Use Node.js 22 or later. Run these commands from the repository root.

```sh
npm ci
npm test
npm run setup
```

Serve the directory locally or open index.html to inspect the static dashboard. The starter feed is empty. API routes need a Vercel runtime.

## Updating the feed

1. Run `npm run refresh` to collect public employer listings. Optional indexed listings go in `feeds/indexed.json`. Each entry needs id, c (company), t (title), l (location), u (HTTPS URL), d (ISO posting date), source and body.
2. Review `feeds/jobs.json` and add suitable records to `private/reviews.json`, keyed by job ID.
3. Run `npm run publish-feed` to generate the dashboard and eligible queues. Check the generated data before deploying.

Example review with points for role, skills, experience and location, respectively.

```json
{
  "example-id": {
    "approved": true,
    "parts": [27, 29, 21, 10],
    "summary": "Java services and REST APIs.",
    "gap": "Check the required proficiency in Kafka.",
    "skills": ["Java", "Spring Boot"]
  }
}
```

The reviewer supplies scores. The site sorts them, checks freshness and deduplicates links. LinkedIn and Naukri cards require verified individual links. The application agent does not automate those platforms.

## Deployment and privacy

The public source excludes live job payloads, private reviews, application history, credentials and résumés. Never commit real applicant data. The production workspace generates these separately. Production deployments use Vercel CLI from the configured workspace so a clean checkout cannot replace the live feed with blank data.

The email worker uses a private Vercel Blob store for state. Configure BLOB_READ_WRITE_TOKEN, CRON_SECRET, AGENT_AUTH, APPLICANT and GMAIL_APP_PASSWORD as production secrets only. APPLICANT is base64 JSON containing name, from and a base64 PDF in pdf. Base64 does not encrypt secrets. The default queues contain no recipients. Enabling email delivery with eligible recipients sends real applications. Form handling and daily review require a separate trusted runner.
