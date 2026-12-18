# Certifications agents

One repo for certification study agents. Each exam is one folder under `agents/`. Open that folder in Cursor or Claude Code. The agent in that folder loads. The others stay closed.

```bash
git clone https://github.com/prabhat33/certifications-agents.git
```

Node.js 20 or newer is required.

## Agents

| Folder | Exam |
|---|---|
| `agents/aws-saa` | AWS Certified Solutions Architect Associate, SAA-C03 |

Open `agents/aws-saa` and use `/quiz`, `/questions`, or `/explain`. The guide for that agent is in its README.

## Add an exam

Create `agents/<exam-id>/` as a complete agent. Give it its own skill, exam scope, official-doc map, and editor commands. Leave generated quizzes in `executions/out/`, which stays gitignored.

Open that new folder to study for that exam. Its `/quiz` command does not load while another exam's folder is the open project.
