# Accuracy evaluation

Scorer: rules
Enrichment: bundled
Leads: 50
Correct: 48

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

## Routing reasons

| Reason | Count |
| --- | --- |
| high_score_high_confidence | 19 |
| low_confidence | 4 |
| mid_score | 13 |
| low_score | 14 |

## Mismatches

| Lead | Labeled | Predicted | Score | Confidence | Label rationale | Scorer reason |
| --- | --- | --- | --- | --- | --- | --- |
| lead_044 | auto_route | disqualify | 10 | 0.93 | People Experience Lead at 2,200 employees owns the employee experience budget, and the company laid off about 200 people. | Title "People Experience Lead" does not match a buyer or a mid-career coaching profile. Company headcount is 2,200. For this title, headcount is context only. No scoring trigger applied for this persona. Title and company facts are specific. Score 10 out of 100. Confidence 0.93. |
| lead_045 | human_review | disqualify | 38 | 0.93 | Chief of Staff at 1,500 employees during layoffs may run the response, but may not own the budget. | Title "Chief of Staff" matches a mid-career professional. Company headcount is 1,500. For this title, headcount is context only. No scoring trigger applied for this persona. Title and company facts are specific. Score 38 out of 100. Confidence 0.93. |

## Auto-route payload

```json
{
  "idempotency_key": "clearpath:lead_001",
  "lead_id": "lead_001",
  "score": 82,
  "confidence": 0.93,
  "segment": "b2b_employer",
  "reason": "Title \"VP of People\" matches an HR or People economic buyer. Company headcount is 2,400, inside the 200 to 5,000 employee band. Recent layoffs support an outplacement offer. Title and company facts are specific. Score 82 out of 100. Confidence 0.93.",
  "upsert_ready": true,
  "contact": {
    "idProperty": "email",
    "properties": {
      "email": "alicia.chen@northwind-logistics.example",
      "firstname": "Alicia",
      "lastname": "Chen",
      "jobtitle": "VP of People",
      "company": "Northwind Logistics"
    }
  },
  "company": {
    "idProperty": "domain",
    "properties": {
      "name": "Northwind Logistics",
      "domain": "northwind-logistics.example",
      "numberofemployees": "2400",
      "industry": "Logistics",
      "description": "Northwind Logistics has a layoff of about 180 roles. Headcount is about 2,400 and trending down."
    }
  }
}
```

This accuracy evaluation is produced by `npm run eval` with the rules scorer and the bundled research provider unless you pass another scorer. LLM scores are not part of a rules run. A run with `--scorer llm` depends on the model in `LLM_MODEL` and will differ from these numbers.
