# Quiz JSON

Write `executions/out/quiz.json` in this shape. Field names are exact.

```json
{
  "exam": "SAA-C03",
  "guide_version": "1.1",
  "topic": "the user topic",
  "difficulty": "medium",
  "questions": [
    {
      "id": "q1",
      "domain": "Design Secure Architectures",
      "task": "1.2",
      "stem": "A company needs private EC2 instances to download patches. The instances must not accept inbound connections from the internet. Which design meets this requirement?",
      "selection": "single",
      "options": [
        {
          "id": "A",
          "text": "Put the instances in a private subnet and use a NAT gateway for outbound traffic.",
          "correct": true,
          "why": "A private subnet has no inbound route from the internet. A NAT gateway lets those instances open outbound connections."
        }
      ],
      "explanation": "The instances need to start outbound downloads and must not be reachable from the internet. A private subnet plus a NAT gateway does both. A public subnet would give them inbound reachability. A NAT gateway is a managed outbound path. The instances stay private because the subnet has no inbound internet route.",
      "testing": "This question tests private subnet design and outbound internet access without inbound exposure.",
      "remember": "A private subnet has no inbound route from the internet. Use a NAT gateway when those instances must start outbound connections.",
      "takeaway": "Private instances that must download from the internet stay in a private subnet and use a NAT gateway for outbound traffic.",
      "memory_trick": "Private in, NAT out: no public inbound path, NAT for the download.",
      "when_asked": "private instances must download patches and must not accept inbound internet connections",
      "think_this": "a private subnet plus a NAT gateway for outbound traffic",
      "confidence": "high",
      "confidence_note": "The evidence sentence is from the fetched VPC page. Open that page and confirm the NAT gateway behavior before you rely on it.",
      "evidence": "paste one sentence copied from the sources file",
      "evidence_url": "https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html",
      "sources": ["https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html"]
    }
  ]
}
```

The example above is the field pattern. It is not a quiz. Do not serve it.

## Rules

- `exam` is `SAA-C03`.
- `difficulty` is `easy`, `medium`, `hard`, or `mixed`.
- When `difficulty` is `mixed`, every question has its own `difficulty` of `easy`, `medium`, or `hard`.
- `domain` is one of the four domain names in `references/exam-scope.md`.
- `task` is one of `1.1`–`1.3`, `2.1`–`2.2`, `3.1`–`3.5`, `4.1`–`4.4`, and the first number matches the domain.
- `selection` `single`: options A–D, exactly one `correct: true`.
- `selection` `multiple`: options A–E or A–F, two or three `correct: true`.
- Every option has its own `why`. Say why it meets the stem or which requirement it breaks.
- `explanation` is a detailed plain-English note on the question and every option. Keep the technical terms. Say why the correct options work and why the wrong ones do not. At least 160 characters.
- `testing` says what the question is testing.
- `remember` says what to remember for the exam.
- `takeaway` is the important SAA-C03 exam takeaway.
- `memory_trick` is a quick exam memory trick.
- `when_asked` is the exam cue: when the exam asks this.
- `think_this` is what to think when that cue appears.
- Each of `testing`, `remember`, `takeaway`, `memory_trick`, `when_asked`, and `think_this` is at least 40 characters.
- `evidence` is copied from the sources file. Do not paraphrase it. At least 30 characters.
- `evidence_url` is one of `sources`, and that URL is in the sources file.
- `confidence` is `high`, `medium`, or `low`.
- `confidence_note` tells the user what to verify. Do not say the answer is certain.
- Ids are `q1`, `q2`, in order.

## Difficulty

- `easy`: one requirement. The wrong options miss that requirement.
- `medium`: two requirements. The correct option meets both. Each wrong option misses one.
- `hard`: three requirements, including a most, least, minimum, or maximum constraint.
- `mixed`: the set uses more than one level. For 3 or more questions, include easy, medium, and hard. For 2 questions, use two levels. Each question follows its own level.

## Confidence

- `high`: the evidence sentence states the deciding fact.
- `medium`: the evidence is on the right service, and the last step is a small inference. Say what to check.
- `low`: the evidence does not fully decide the answer. Say that in `confidence_note`.
- Do not mark every question high. Use medium or low when the evidence sentence does not state the deciding fact.

If you cannot copy a supporting sentence, do not write the question.

## Exam

`/exam` writes the same question fields with these set fields:

- `mode` is `exam`.
- `topic` is `SAA-C03`.
- `minutes` is 2 per question. 65 questions use 130.
- Each question has `scored` `true` or `false`.
- Run `sh executions/run plan --count <N>` and match its domain counts, task coverage, and `unscored` count.
- A multiple-response stem contains `Choose TWO` or `Choose THREE`.
- The stem is a company scenario of at least 200 characters. Each option is a complete design of at least 40 characters.
- After the JSON is written, append each `memory_trick`, `takeaway`, and `when_asked` / `think_this` pair to `revision/notes.md`. That folder is gitignored.
