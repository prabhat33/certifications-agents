---
description: Open an SAA-C03 quiz on a free local port. Requires a topic, a question count, and a difficulty.
argument-hint: "<topic> <count> <easy|medium|hard|mixed>"
---

Read `SKILL.md` in this project and follow it. This command is `/quiz`.

Required, from the user message: topic, count, and difficulty.
Difficulty is `easy`, `medium`, `hard`, or `mixed`. Count is an integer from 1 to 20.

If any required value is missing, ask for the missing values and stop.
Do not fetch, write JSON, explain the topic, or start the server.
