---
name: aws-saa
description: >-
  Prepares software professionals for the AWS Certified Solutions Architect
  Associate exam (SAA-C03, guide 1.1, 29 Oct 2026). Use when the user types
  /quiz, /questions, or /explain, or asks for SAA practice questions, a quiz,
  a timed practice exam, or a plain-English explanation of an exam topic.
---

# AWS SAA

Exam: SAA-C03. Bundled map: guide 1.1 (29 Oct 2026). There is no SAA-C04.
Root: the folder that contains `executions/`. Run every command from that folder.

`sh executions/run` needs Node.js.

## Stop

Required values must already be in the user message. If one is missing, ask only for the missing values. Then stop.

Do not fetch. Do not write JSON. Do not explain the topic. Do not start the server. Do not show a sample question.

| Command | Required | Questions |
|---|---|---|
| `/quiz` | topic, count, difficulty | the count the user gave |
| `/questions` | topic, difficulty | 10 |
| `/explain` | topic | none |
| `/exam` | count, optional | 65 when the count is absent |

`difficulty` is `easy`, `medium`, `hard`, or `mixed`. Any other word is missing. Ask.
`count` for `/quiz` is an integer from 1 to 20. Do not choose a quiz count.
`/exam` uses 65 questions when the user gives no count. A count they do give is an integer from 1 to 65. Any other count: ask for 1 to 65 and stop. Do not ask for a topic or a difficulty. Do not ask them to confirm 65.

## Before you write

Finish each step before the next one. Read `references/exam-scope.md` first.

1. Run `sh executions/run fetch --topic "<topic>"`.
2. Read the `SOURCES_FILE` it prints, including `GUIDE_VERSION` and `TOPIC_PAGES`.
3. If the command fails, stop.
4. If `GUIDE_VERSION_NEWER: yes`, follow the fetched guide where it differs from `references/exam-scope.md`.
5. If `TOPIC_PAGES: 0` and the fetched text does not cover the topic, say so and stop.
6. Pick one in-scope domain and task. Decide the correct choice from a sentence in the sources file. Then decide why each other choice fails a stated requirement.
7. Copy that sentence into `evidence`. Use only `https` URLs that appear in the sources file. Do not invent a URL. Do not fill a gap from memory.
8. Read `executions/out/weak-tasks.json` when it exists. Prefer the task ids with the highest missed counts when the fetched sources still support that task.

Do not mark every question `high`. Use `medium` or `low` when the evidence sentence does not state the deciding fact.

`easy` = one requirement. `medium` = two. `hard` = three, and the stem forces a most / least / minimum / maximum choice. `mixed` uses those levels in one set. Each question has its own `difficulty` of `easy`, `medium`, or `hard`, and follows that level. For 3 or more questions, include all three levels. For 2 questions, use two levels.

## Quiz JSON

Read `references/quiz-schema.md` and match it.
Write `executions/out/quiz.json`. Do not print the questions in chat.

- Plain English. Keep the technical term. Short sentences.
- Single: 4 options, 1 correct. Multiple: 5 or 6 options, 2 or 3 correct.
- For 5 or more questions, at least 2 are multiple. For 3 or 4, at least 1 is multiple.
- A correct option is an in-scope service. A distractor is plausible and fails a stated requirement.
- Use the short service name (Amazon SNS).
- `confidence` is `high` only when the evidence sentence states the deciding fact. Otherwise `medium` or `low`.
- `confidence_note` says what the user should open and check.
- `explanation` is a detailed note on the question and every option.
- Every question has `testing`, `remember`, `takeaway`, `memory_trick`, `when_asked`, and `think_this`.
- `when_asked` is the exam cue. `think_this` is what to think when that cue appears.
- After the JSON is written, append each `memory_trick`, `takeaway`, and `when_asked` / `think_this` pair to `revision/notes.md`. Create `revision/` if it is missing. That folder is gitignored.

## Check, then open

```bash
sh executions/run validate executions/out/quiz.json --sources <SOURCES_FILE> --count <N>
```

If validation fails, fix the JSON and run it again. Do not start the server.

After it prints `OK`:

```bash
sh executions/run serve executions/out/quiz.json --sources <SOURCES_FILE> --count <N>
```

Run that in the background. Read `QUIZ_URL`. Give the user that URL. Do not pass `--no-open`.

## Exam

`/exam` is the timed practice exam. Study quizzes stay on `/quiz` and `/questions`.

1. Run `sh executions/run plan --count <N>`. `N` is 65 when the user gave no count. Follow the printed `minutes`, `unscored`, and domain counts. Time is 2 minutes per question, so 65 questions take 130 minutes and 10 questions take 20 minutes.
2. Fetch official pages that cover every domain in the plan. Run fetch once per domain when one topic cannot cover them. Concatenate those sources files into `executions/out/sources-exam.md`. Keep the sentences and URLs.
3. Write `executions/out/exam.json`.
   - `mode` is `exam`. `topic` is `SAA-C03`. `minutes` is the plan's minutes.
   - `difficulty` is `mixed` when `N` is 2 or more. When `N` is 1, use `easy`, `medium`, or `hard`.
   - Domain counts match the plan. When a domain has at least as many questions as it has tasks, use every task in that domain.
   - Mark exactly `unscored` questions with `"scored": false`. Spread them across domains. Every other question is `"scored": true`. Do not mention unscored in the stem.
   - Each stem is a company scenario that states every requirement before the ask. Multiple-response stems include `Choose TWO` or `Choose THREE`, matching the number of correct options.
   - Each option is a complete design, not only a service name.
   - Each question has a detailed `explanation`, plus `testing`, `remember`, `takeaway`, `memory_trick`, `when_asked`, and `think_this`.
   - Append each `memory_trick`, `takeaway`, and `when_asked` / `think_this` pair to `revision/notes.md`.
4. The plan's domain counts win over weak-task preference.
5. Validate with `--count <N>` and `--sources executions/out/sources-exam.md`. Then serve `executions/out/exam.json`. The page hides answers until the user submits. Do not pass `--no-open`.

## Explain

No JSON. No server. Same research steps. Then run:

```bash
sh executions/run explain --sources <SOURCES_FILE> --url "<url>" --evidence "<sentence copied from the sources file>"
```

If it fails, do not send the explanation. Fix the quote or stop.

After it prints `OK`, reply in this shape only:

```
Topic: <topic>
Domain: <domain> · Task: <id>

<detailed plain English. Technical terms stay. The first use of a term says what it is.>

What's the question testing: <one or two sentences>
Remember for the exam: <one or two sentences>
Important SAA-C03 exam takeaway: <one sentence>
Quick exam memory trick: <one short line>
When the exam asks this: <the cue>
Think this: <what to choose or recall>

Confidence: High|Medium|Low
Why this confidence: <one sentence>
Check: <url>
Evidence: "<the same sentence>"
```

Then append the takeaway, the memory trick, and the when-asked / think-this pair to `revision/notes.md`.
