# lead-scoring-agent

Lead research and scoring for Clearpath Careers. The agent reads a lead list, attaches bundled research, scores each person against the ideal customer profile, and routes the lead to a CRM-ready file, a human review queue, or disqualify.

Repository: https://github.com/sanaungofficial/lead-scoring-agent

## Problem

Clearpath sells outplacement programs to employers and career coaching to mid-career professionals. A raw export mixes both buyers with students, recruiters, companies that are too small, and firms that sell the same service. A high-confidence fit should be ready for a CRM upsert. A thin or ambiguous record should wait for a person. A poor fit should be set aside. The cost of a wrong auto-route is a bad outreach. The cost of a wrong disqualify is a missed buyer.

The input shipped with this agent is a labeled set of 50 leads. The accuracy evaluation compares the agent's route with those labels. This repository does not claim customers, revenue, or live traffic. HubSpot write-back and live search stay off unless you configure them.

## Ideal customer profile

The profile lives in `src/config/icp.ts`. The point weights live in `src/config/rubric.ts`.

**Employer buyer.** HR, People, Talent Development, or L&D leaders at companies with 200 to 5,000 employees. Useful triggers are recent layoffs, a hiring freeze, a reorg, funding, active hiring, and a declining headcount. HR managers, HR business partners, and learning managers are influencers, so they go to review. Talent acquisition is adjacent to the buyer and also goes to review. Companies under 50 employees, staffing agencies, and other coaching or outplacement firms are disqualified. Companies just outside the 200 to 5,000 band go to review.

**Individual buyer.** Mid-career professionals. The rules auto-route this segment only when a personal layoff and a career-transition flag are both present, and the record has enough identity for confidence to clear the bar. A transition flag alone goes to review. A mid-career title with no trigger is disqualified. Students, interns, coordinators, and assistants are disqualified.

**Routing.** Confidence is checked first.

| Condition | Route |
| --- | --- |
| Confidence below 0.75 | `human_review` |
| Score at least 70 | `auto_route` |
| Score below 40 | `disqualify` |
| Everything else | `human_review` |

`auto_route` writes a HubSpot-shaped contact and company upsert to `output/auto_route.jsonl`. The file is the handoff. The agent does not call HubSpot. The idempotency key is `clearpath:<lead id>`.

## Architecture

```mermaid
flowchart TD
  input[CSV or JSON leads]
  validate[Validate with zod]
  enrich[Enrich]
  bundled[Bundled research]
  live[Live search]
  score[Score]
  rules[Rules scorer]
  llm[LLM scorer]
  route[Route]
  auto[auto_route.jsonl]
  review[human_review.jsonl]
  dq[disqualify.jsonl]
  evalNode[Accuracy evaluation]

  input --> validate --> enrich --> score --> route
  bundled --> enrich
  live --> enrich
  rules --> score
  llm --> score
  route --> auto
  route --> review
  route --> dq
  route --> evalNode
```

Raw lead values win when they are present, including an explicit false. Blank fields are filled from research. `lead_012` has no headcount on the row, and the bundled record supplies 430. `lead_009` has no layoff flag on the row, and the bundled record supplies one. A match on domain alone copies company facts such as headcount and layoffs. It does not copy another person's transition flags or research notes. The rules scorer reads structured fields only. It does not read `notes` or the research summary. The optional LLM scorer does see both.

## Run

From a checkout, with Node 20 or newer:

```bash
npm install
npm run eval
npm start
```

`npm start` scores `data/leads.json` with the rules scorer and the bundled research provider. It writes:

```text
output/auto_route.jsonl
output/human_review.jsonl
output/disqualify.jsonl
output/results.json
output/errors.jsonl
```

`npm run eval` scores the same file, compares each lead with the labels in `data/golden.json`, and writes `reports/eval-rules.md`. A second run on the same input writes the same output bytes. The files are sorted by lead id and contain no timestamps.

`data/leads.csv` is the same labeled set of 50 leads. Pass it with `--input data/leads.csv`.

```bash
npm start -- --input data/leads.csv --out output
```

## Run with an LLM

The LLM path calls an OpenAI-compatible `POST /chat/completions` endpoint. It asks for JSON, validates the body with zod, and retries timeouts, HTTP 429, and HTTP 5xx with exponential backoff. HTTP 400 and 401 fail immediately.

```bash
export LLM_API_KEY=your_key
export LLM_BASE_URL=https://api.openai.com/v1
export LLM_MODEL=gpt-4o-mini
npm start -- --scorer llm
```

`OPENAI_API_KEY` is accepted as an alias of `LLM_API_KEY`. An LLM accuracy evaluation writes `reports/eval-llm.md` so it does not overwrite the committed rules report. LLM scores depend on the model in `LLM_MODEL`. The tables below are from the rules scorer only.

Live enrichment stays off unless you set both variables and pass `--provider live`. The adapter expects a JSON object with optional `research_summary`, `industry`, `headcount`, and the same signal fields as the lead file. Unknown keys are rejected.

```bash
export SEARCH_API_URL=https://search.your-company.internal/lookup
export SEARCH_API_KEY=your_key
npm start -- --provider live
```

Environment variable names are listed in `.env.template`.

## Accuracy evaluation

The tables below are copied from `reports/eval-rules.md`. That file is produced by `npm run eval` using the rules scorer and the bundled research provider. The numbers are the output of that run. They are not estimates, and they are not from an LLM.

## Summary

| Metric | Value |
| --- | --- |
| Accuracy | 0.960 |
| Human review count | 17 |
| Human review rate | 0.340 |

## Precision and recall

| Tier | Precision | Recall | F1 | Labeled | Predicted |
| --- | --- | --- | --- | --- | --- |
| auto_route | 1.000 | 0.950 | 0.974 | 20 | 19 |
| human_review | 1.000 | 0.944 | 0.971 | 18 | 17 |
| disqualify | 0.857 | 1.000 | 0.923 | 12 | 14 |

## Confusion matrix

Rows are the labeled tier. Columns are the predicted tier.

| Labeled \ Predicted | auto_route | human_review | disqualify |
| --- | --- | --- | --- |
| auto_route | 19 | 0 | 1 |
| human_review | 0 | 17 | 1 |
| disqualify | 0 | 0 | 12 |

48 of 50 leads match the labeled tier. 17 leads were sent to human review.

Two titles miss, and both are disqualified by the rules:

- `lead_044`, Audrey Lin, People Experience Lead at Silverline Devices (2,200 employees, layoff of about 200). The label is `auto_route` because that seat owns the employee experience budget. The title list has no entry for it, so the rules treat the title as unrelated and score it 10.
- `lead_045`, Simon Blake, Chief of Staff at Hartwell Industrial (1,500 employees, layoffs). The label is `human_review` because a chief of staff often runs a layoff response and may not own the budget. The rules classify the title as mid-career because the word Staff matches a seniority rule, then disqualify it for lack of a personal transition flag. Score 38.

The mismatch text, routing-reason counts, and the auto-route payload are in `reports/eval-rules.md`.

## Design decisions

- The rules scorer is the default, so the agent runs with no API key. The LLM scorer is optional and must return the same JSON shape.
- Confidence is applied before the score. A thin record goes to a person even when the score is low, so missing headcount cannot produce a confident disqualify.
- Point totals do not override buyer eligibility. A staffing agency or a coaching or outplacement competitor is disqualified even when the points clear 70. An HR influencer or a talent-acquisition title stays in human review.
- Raw values override bundled research. That keeps a rerun from replacing a value someone typed. The cost is that a wrong value in the export hides a better research fact.
- Labels live in `data/golden.json`, separate from the lead file. The scorer never receives `expected_tier`. Unknown fields on an input row are dropped.
- Lead files are validated up front. Duplicate ids, a missing company and person, a bad email, and a bad CSV row fail with the lead id in the message.
- LLM and live-search calls use a timeout and a retry budget. Logs are JSON lines on stderr, with the lead id, tier, score, and confidence. API keys are not written to the log.
- Output files are deterministic. Sort by lead id, omit timestamps, and use a stable key order. Re-running the pipeline is safe.
- The labels are business judgments for the accuracy evaluation. Agreement with the rules is high because the rules encode the profile. The two misses above are the cases where the title list is thinner than the judgment.

## What I would do next

- Add an enrichment waterfall in the style of Clay: company site, a headcount vendor, then news. Fill only blank fields, and keep the source on each fact.
- Write `output/auto_route.jsonl` back to HubSpot with the contact and company upsert that is already shaped for that API. This agent stops at the file.
- Move the title patterns into data, and send titles the list misses to the LLM scorer. When a reviewer corrects a tier, write that correction back into `data/golden.json`.
- Recheck the cutoffs of 70, 40, and 0.75 on a larger labeled set before treating them as permanent.

## Layout

```text
src/cli.ts                 command line
src/config/icp.ts          Clearpath profile
src/config/rubric.ts       points and thresholds
src/pipeline.ts            validate, enrich, score, route, write
src/enrich/                bundled research and live search
src/score/                 rules scorer, LLM scorer, JSON parser
src/route/                 thresholds and HubSpot-shaped payload
src/eval/                  accuracy evaluation
data/leads.json            labeled set of 50 leads
data/leads.csv             the same leads
data/enrichment.json       bundled research
data/golden.json           labeled tiers
reports/eval-rules.md      rules-scorer accuracy evaluation
.github/workflows/ci.yml   lint, typecheck, accuracy evaluation
```

## License

MIT. Copyright 2026 San Aung. See `LICENSE`.
