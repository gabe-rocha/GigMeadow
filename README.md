# GigMeadow

[Live board](https://gigmeadow.com/) · [Try the matcher](https://gigmeadow.com/match) · [Brazil guide](https://gigmeadow.com/brasil)

GigMeadow helps people decide which remote AI projects are worth applying for. A listing can say “remote” and still exclude your country. A task can advertise an hourly equivalent even though the provider only pays for accepted work. GigMeadow checks those distinctions before showing a match.

The live site covers eight fields including game development, education, finance and healthcare. AITraining.jobs results currently cover the US and Brazil. OpenTrain listings are checked against a set of 52 countries. Availability changes throughout the day.

## Try the ranking in 30 seconds

Use **Node.js 24**. No package install, API keys or cloud account required.

```sh
node tools/demo.mjs
```

The demo runs the same ranking code as the browser on four fictional jobs. A Python developer in Brazil has ten hours a week. The eight-hour Python project ranks first. The US-only job is excluded. A JavaScript job with no listed minimum stays visible with a reminder to check the schedule.

Run the second scenario with fifteen hours and another Python job becomes eligible. Both scenarios run automatically, so you can compare the results offline.

## Run the site

```sh
node tools/preview.mjs
```

Open [the board](http://127.0.0.1:4321/) or [the matcher](http://127.0.0.1:4321/match). Set the `PORT` environment variable if 4321 is in use. The preview listens on loopback. Live searches need internet access. The alerts form uses temporary SQLite storage and sends no email. Use a test address such as `reader@example.com`.

## How a listing becomes a match

1. **Read the feeds.** [OpenTrain](dist/feed.js) and [AITraining.jobs](dist/partner.js) have different formats. The adapters check IDs, destination URLs, country eligibility and rates. They drop conflicting records and avoid combining unrelated openings with similar titles.
2. **Check eligibility.** The [matcher](dist/match-engine.js) rejects stale jobs and known conflicts with location, field, seniority, English and available hours. It distinguishes a weekly minimum from a phrase like “up to 20 hours.”
3. **Rank and explain.** Exact skill matches come first. The tokenizer distinguishes C, C++ and C#, and recognizes common aliases. The [results page](dist/match.js) shows evidence alongside requirements the visitor still needs to confirm. Pay and referral status never enter the score.
4. **Handle missing data.** The board labels older reviewed listings during a feed outage. The matcher omits them. A failed check and an empty search have different messages.

The profile stays in the browser. The browser requests fixed public feeds, so providers receive ordinary web request information. A visitor can separately opt in to alerts with an email address, field and market. [The signup Worker](alerts/worker.mjs) handles duplicates, consent and withdrawals. Withdrawal clears the address and preferences and retains a suppression hash. The [traffic Worker](counter/worker.mjs) keeps aggregate counts in a separate database.

## Verify a change

```sh
node --test
node tools/check.mjs
node tools/build-pages.mjs
git diff --exit-code -- dist
```

The tests use local fixtures, simulated provider responses and SQLite. The optional `node tools/check.mjs --live` command checks the curated OpenTrain records against the provider. It does not follow application links.

| Engineering question | Where to look |
| --- | --- |
| What if Brazil times out while the US feed succeeds? | [Provider tests](tools/partner.test.mjs) |
| What if two records disagree on price or location? | [Feed tests](tools/broader.test.mjs) |
| How are uncertain requirements handled? | [Ranking tests](tools/match-engine.test.mjs) |
| What happens when someone opts out and retries? | [Signup tests](tools/alerts.test.mjs) |

## Development notes

I built GigMeadow with AI coding assistance. This repository starts with an import of the working product. The public version uses original SVG artwork, direct provider links and same-origin API paths. The hosted site uses separate Cloudflare Workers and may earn a fee through disclosed referrals. Production settings, credentials, subscriber records and private planning documents are excluded.

Next I want to measure which duplicate listings slip through, show why a role was excluded and recheck each opening before preparing an email shortlist. The current email service records requests and withdrawals only.

## Rights

Copyright © 2026 Gabe Rocha. All rights reserved. This repository is public for review. No open-source license has been granted. Third-party listings and marks belong to their respective owners.
