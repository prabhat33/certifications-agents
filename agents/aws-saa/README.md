# AWS SAA study agent

Practice for the AWS Certified Solutions Architect Associate exam, **SAA-C03**, exam guide **1.1** (29 Oct 2026). There is no SAA-C04.

Open this folder in Cursor or Claude Code and ask for a topic. You get a local quiz, or a short explanation in the chat. It works without an AWS account.

## Install

Node.js 20 or newer.

```bash
git clone https://github.com/prabhat33/certifications-agents.git
```

Open `agents/aws-saa`. The commands load from that folder.

## Ask for a session

Put the whole request in one message. If a required value is missing, you will be asked for it.

| You type | Include | You get |
|---|---|---|
| `/quiz <topic> <count> <difficulty>` | topic, count, difficulty | A quiz of that length. Open the local link in the reply. |
| `/questions <topic> <difficulty>` | topic, difficulty | A 10-question quiz. Open the local link. |
| `/explain <topic>` | topic | A short explanation in the chat. |
| `/exam` | nothing | A 65-question exam with a 130-minute clock. |
| `/exam <count>` | count from 1 to 65 | That many questions, at 2 minutes each. |

`difficulty` is `easy`, `medium`, `hard`, or `mixed`. A quiz `count` is an integer from 1 to 20. An exam hides answers until it is submitted.

```text
/quiz S3 lifecycle, 10, easy
```

The chat reply is the link. The questions are on that page.

## How to study with it

Name a service or a decision you would make on the exam: S3 lifecycle, VPC endpoints, Multi-AZ RDS, NAT gateway cost. A specific name produces a tighter quiz than a broad word such as "storage" or "security".

| Level | Use it when |
|---|---|
| easy | You are meeting the service. One requirement per question. |
| medium | You can combine two requirements. |
| hard | You want a most, least, minimum, or maximum choice. |
| mixed | You want easy, medium, and hard in one sitting. Three or more questions include all three levels. |

A useful loop:

1. `/explain` the topic when it is new.
2. `/quiz` that topic, 10 questions, at `easy` or `mixed`.
3. On a miss, open **Explain** and the source link, then answer again.
4. Ask for another quiz on the same topic, or on a task you missed. Later quizzes lean toward tasks you got wrong, skipped, or left blank.

If the official pages do not cover the topic, you will be told, and no quiz is written. Pick a service or task from the exam and ask again.

## On the quiz page

The page opens on your computer. Only you can reach it.

- Pick an option. A right choice turns light green. A wrong choice turns light red, with the reason under it. You can change the answer and try again.
- A single-answer question is graded when you pick one option. A multiple-answer question waits until you press **Check**.
- **Skip** means you do not know. **Next** moves on and leaves the question unanswered. **Previous** goes back.
- Keys `1`–`6` choose an option. Left arrow is previous. Right arrow or Enter is next.
- **Explain** on a wrong attempt shows the explanation, the evidence sentence, and the source page.
- A confidence note appears when confidence is medium or low. Copy the evidence sentence and open the reference.
- The progress line counts answered, skipped, and remaining.
- The score page splits first-try correct, correct after another try, incorrect, skipped, and not answered. A row opens that question again.
- This browser tab remembers your place. Finished quizzes stay on the score page so you can open them again.

## Technical details

Node.js is the only runtime. The editor follows `SKILL.md`. A shell runner does the fetch, the check, and the local page. The model writes the questions. It does not grade them. Grading happens in the browser, after you choose, against the quiz stored on this machine.

### What runs a request

Cursor reads `.cursor/skills/aws-saa/SKILL.md` and `.cursor/rules/aws-saa.mdc`. Claude Code reads `.claude/skills/aws-saa/SKILL.md`. The root `SKILL.md` is the same instructions. `AGENTS.md` and `CLAUDE.md` point the editor at that skill. The slash commands in `.cursor/commands/` and `.claude/commands/` only name the command and the required inputs. The skill does the work.

A quiz runs in this order:

1. `sh executions/run fetch --topic "<topic>"` downloads the exam-guide pages and the topic pages. It prints `TOPIC_PAGES`, `GUIDE_VERSION`, `GUIDE_VERSION_NEWER`, and `SOURCES_FILE`.
2. The model reads that sources file, picks an in-scope domain and task, and writes `executions/out/quiz.json`. Each correct choice is decided by a sentence copied from that file. Every URL is an `https` link that appears in the file.
3. `sh executions/run validate` checks the JSON against the sources file and the requested count. It prints `OK` or the rule that failed. The page does not start until that check passes.
4. `sh executions/run serve` checks the quiz again, binds to `127.0.0.1`, and prints `QUIZ_URL`. It starts at port 8765 and moves up if that port is taken. Set `QUIZ_PORT` to choose the start port. `--no-open` skips the new browser tab.

`/explain` uses the same fetch, then `sh executions/run explain --sources <file> --url "<url>" --evidence "<sentence>"`. That check requires the sentence to be in the sources file and the URL to be one that was fetched. The reply then names the domain and task, defines a term the first time it appears, and includes the confidence, the source URL, and the copied sentence.

If the fetch fails, the agent stops. If `TOPIC_PAGES` is 0 and the text does not cover the topic, it stops. If `GUIDE_VERSION_NEWER` is `yes`, the fetched guide overrides `references/exam-scope.md`.

`executions/run` is the only command entry. It moves to this folder and runs `node executions/node/saa.mjs`. Run these from `agents/aws-saa` when you want to fetch or open a quiz without the editor:

```bash
sh executions/run fetch --topic "s3 bucket"
sh executions/run validate executions/out/quiz.json --sources executions/out/sources-s3-bucket.md --count 10
sh executions/run serve executions/out/quiz.json --sources executions/out/sources-s3-bucket.md --count 10
sh executions/run explain --sources executions/out/sources-s3-bucket.md --url "https://docs.aws.amazon.com/..." --evidence "sentence copied from the sources file"
```

### Where the pages come from

`executions/doc_groups.json` is a list of `[phrases, urls]`. A phrase with a space or a hyphen must appear in the topic. A single word must appear as a whole word. Narrower groups are listed first and win the fetch. A mapped topic keeps up to 4 of those URLs, then may add search hits until there are 6.

A topic with no matching phrase is searched on the AWS documentation search endpoint. When a snippet expands an acronym, as in `virtual private server (VPS)`, a follow-up search uses that phrase and keeps pages whose title or URL contains it. If that search fails, the runner falls back to DuckDuckGo and the AWS site search, and keeps only `docs.aws.amazon.com` links under `/latest/` that end in `.html`.

Each saved page is cut to about 4,500 characters. The sources file also includes the two exam-guide URLs. Allowed documentation hosts for an answer URL are `docs.aws.amazon.com`, `aws.amazon.com`, and `d1.awsstatic.com`.

### What a question must contain

`references/quiz-schema.md` is the JSON shape. `executions/node/validate.mjs` enforces it.

- `exam` is `SAA-C03`. `guide_version` looks like `1.1`. The question count matches `--count`, from 1 to 20.
- `domain` is one of the four names in `references/exam-scope.md`. `task` is `1.1`–`1.3`, `2.1`–`2.2`, `3.1`–`3.5`, or `4.1`–`4.4`, and the first digit matches the domain.
- `easy` has one requirement and a stem of at least 40 characters. `medium` has two requirements and a stem of at least 80. `hard` has three, including a most, least, minimum, or maximum choice, and a stem of at least 80. `mixed` gives each question its own level. Two questions use two levels. Three or more include easy, medium, and hard.
- Single-answer questions have options A–D and one correct option. Multiple-answer questions have A–E or A–F and two or three correct options. A set of 3 or 4 includes at least one multiple-answer question. A set of 5 or more includes at least two.
- Each option has its own `why` of at least 40 characters. The explanation is at least 80 characters.
- `evidence` is at least 30 characters and, after whitespace is collapsed and case is ignored, is a verbatim span of the sources file. `evidence_url` is one of `sources`, and that URL appears in the sources file.
- `confidence` is `high` only when that sentence states the deciding fact. Otherwise it is `medium` or `low`, and `confidence_note` says what to open and check.

The page receives the stem and the option text only. `POST /grade` returns the `why`, the explanation, the evidence, and whether the selection matches. `POST /save` writes the full quiz to `executions/out/saved/<set-id>.json`. The score page lists those sets from `GET /saved`, and each one opens at `/saved/<set-id>`. `POST /progress` records missed, skipped, and unanswered task ids in `executions/out/weak-tasks.json`. The next quiz prefers the task ids with the highest counts when the fetched pages still support that task. `executions/out/` is gitignored.

### Layout

```text
SKILL.md                     Instructions the agent follows
AGENTS.md                    Pointer for Cursor agents
CLAUDE.md                    Pointer for Claude Code
references/exam-scope.md     Bundled SAA-C03 guide 1.1
references/quiz-schema.md    Quiz JSON rules
executions/run               Shell entry: fetch, validate, serve, explain
executions/node/             Runner source and the quiz page
executions/doc_groups.json   Topic phrases mapped to official doc URLs
executions/out/              Generated sources, quizzes, saves, weak tasks
.cursor/                     Cursor skill, commands, and rule
.claude/                     Claude Code skill and commands
```

## Personalize it

Copy `agents/aws-saa` to your own folder and open that copy, so the repo copy stays unchanged. Change one layer, then run a 3-question quiz on a topic you know and read the validate errors before you change another layer.

Edit the file that owns the behavior you want. Leave the others alone.

| You want | Edit | Leave alone |
|---|---|---|
| The pages fetched for phrases you type | `executions/doc_groups.json` | The runner |
| Which services a correct answer may use | The task rows in `references/exam-scope.md` | The task ids |
| Tone, length, and which weak tasks to prefer | `SKILL.md`, then the two editor copies | `validate.mjs`, unless a rule changed |
| The shape of a question | `references/quiz-schema.md` and `executions/node/validate.mjs` together | One of them on its own |
| Colors, keys, or the score layout | `executions/node/page.html` | The grade API |
| A clean weak-area history | Delete `executions/out/weak-tasks.json` | The saved quizzes, unless you want those gone too |

`doc_groups.json` is the highest-leverage change. Add a group for the phrase you actually type, and put the official pages you trust in the URL list. Put a specific phrase such as `s3 lifecycle` above the short word `s3`, or the short word wins. After that, `/quiz` on that phrase reads those pages first.

Use the "Keep the choice inside" column in `references/exam-scope.md` to steer answers toward the services you work with. Keep the task ids and the four domain names. The validator rejects any other id. In-scope and out-of-scope lists are the other place to record a service you want practiced, or one you want kept out of the correct option. A fetched guide newer than 1.1 still overrides this file on a conflict.

Instruction changes belong in `SKILL.md`. Copy that file over `.cursor/skills/aws-saa/SKILL.md` and `.claude/skills/aws-saa/SKILL.md` in the same edit. Cursor and Claude Code read those copies, not the root file. If the change is about required inputs or "answer only from the sources file", update `.cursor/rules/aws-saa.mdc` as well. Good skill edits are concrete: "prefer scenarios from object storage and IAM", "keep stems under 90 words", "when `weak-tasks.json` exists, use the top task even if the user named a broad topic". A skill edit that drops the copied-evidence rule will fail validate, or it will teach from memory.

Change a count, a field name, or a stem minimum in both `references/quiz-schema.md` and `executions/node/validate.mjs`. `serve` runs the same check. The page in `executions/node/page.html` only sees `id`, `text`, `stem`, `selection`, `domain`, and `task` until grade time. If you add a field the student should see before answering, pass it through `publicQuiz` in `executions/node/serve.mjs` and render it in `page.html`.

`executions/out/weak-tasks.json` is your history, in the form `{ "sets": { "<set-id>": { "4.4": 2 } }, "tasks": { "4.4": 2 } }`. Taking quizzes is the way that file is meant to grow. Deleting it starts the preference over. Hand-editing `tasks` forces a task, and the next quiz still has to find that task in the fetched pages.

Check a personalization with one small quiz:

```text
/quiz <your phrase>, 3, easy
```

Then open a miss, use **Explain**, and confirm the source page is one you mapped. Generated files under `executions/out/` are the result of a run. Edit the inputs above, and let the next run rewrite the output.
