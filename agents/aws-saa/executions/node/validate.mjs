const ALLOWED_HOSTS = new Set(["docs.aws.amazon.com", "aws.amazon.com", "d1.awsstatic.com"]);
const LEVELS = new Set(["easy", "medium", "hard"]);
const DIFFICULTIES = new Set(["easy", "medium", "hard", "mixed"]);
const CONFIDENCE = new Set(["high", "medium", "low"]);
const TASKS = new Set([
  "1.1", "1.2", "1.3", "2.1", "2.2", "3.1", "3.2", "3.3", "3.4", "3.5", "4.1", "4.2", "4.3", "4.4",
]);
const DOMAINS = {
  1: "Design Secure Architectures",
  2: "Design Resilient Architectures",
  3: "Design High-Performing Architectures",
  4: "Design Cost-Optimized Architectures",
};

export function normalize(text) {
  return text.split(/\s+/).filter(Boolean).join(" ").toLowerCase();
}

export function officialHttps(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && ALLOWED_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function validate(quiz, sourcesText, expectCount) {
  const errors = [];
  if (!quiz || typeof quiz !== "object" || Array.isArray(quiz)) return ["Quiz root must be an object."];
  if (quiz.exam !== "SAA-C03") errors.push("exam must be SAA-C03.");
  const version = quiz.guide_version;
  if (typeof version !== "string" || version.split(".").length !== 2) {
    errors.push("guide_version must look like 1.1.");
  } else {
    const [major, minor] = version.split(".");
    if (!/^\d+$/.test(major) || !/^\d+$/.test(minor)) errors.push("guide_version must look like 1.1.");
  }
  if (typeof quiz.topic !== "string" || !quiz.topic.trim()) errors.push("topic is empty.");
  const difficulty = quiz.difficulty;
  if (!DIFFICULTIES.has(difficulty)) errors.push("difficulty must be easy, medium, hard, or mixed.");
  const questions = quiz.questions;
  if (!Array.isArray(questions) || !questions.length) return errors.concat(["questions must be a non-empty list."]);
  if (questions.length !== expectCount) errors.push(`questions length is ${questions.length}, expected ${expectCount}.`);
  if (!(expectCount >= 1 && expectCount <= 20)) errors.push("count must be from 1 to 20.");

  const sourcesNorm = normalize(sourcesText);
  let multiple = 0;
  const ids = [];
  questions.forEach((question, index) => {
    const prefix = `q${index + 1}`;
    if (!question || typeof question !== "object" || Array.isArray(question)) {
      errors.push(`${prefix} is not an object.`);
      return;
    }
    if (question.id !== prefix) errors.push(`${prefix} id must be ${prefix}.`);
    ids.push(String(question.id));
    const task = question.task;
    if (!TASKS.has(task)) errors.push(`${prefix} task is not an SAA-C03 task id.`);
    else if (DOMAINS[task[0]] !== question.domain) errors.push(`${prefix} domain does not match task ${task}.`);

    let level = difficulty;
    if (difficulty === "mixed") {
      level = question.difficulty;
      if (!LEVELS.has(level)) {
        errors.push(`${prefix} difficulty must be easy, medium, or hard.`);
        level = null;
      }
    }
    if (LEVELS.has(level)) {
      const minStem = level === "easy" ? 40 : 80;
      if (typeof question.stem !== "string" || question.stem.trim().length < minStem) {
        errors.push(`${prefix} stem is too short for this difficulty.`);
      }
    }
    const selection = question.selection;
    const options = question.options;
    if (selection !== "single" && selection !== "multiple") {
      errors.push(`${prefix} selection must be single or multiple.`);
      return;
    }
    if (!Array.isArray(options)) {
      errors.push(`${prefix} options must be a list.`);
      return;
    }
    if (selection === "multiple") {
      multiple += 1;
      if (options.length !== 5 && options.length !== 6) errors.push(`${prefix} multiple questions need 5 or 6 options.`);
    }
    if (selection === "single" && options.length !== 4) errors.push(`${prefix} single questions need 4 options.`);
    const expectedIds = options.map((_, optionIndex) => String.fromCharCode(65 + optionIndex));
    let correctCount = 0;
    const whys = [];
    options.forEach((option, optionIndex) => {
      const label = expectedIds[optionIndex] || "?";
      if (!option || typeof option !== "object" || Array.isArray(option)) {
        errors.push(`${prefix} option ${label} is not an object.`);
        return;
      }
      if (option.id !== expectedIds[optionIndex]) errors.push(`${prefix} option ids must run A, B, C in order.`);
      if (typeof option.text !== "string" || option.text.trim().length < 8) errors.push(`${prefix} option ${label} text is empty.`);
      if (typeof option.why !== "string" || option.why.trim().length < 40) errors.push(`${prefix} option ${label} why is too short.`);
      else whys.push(normalize(option.why));
      if (option.correct === true) correctCount += 1;
      else if (option.correct !== false) errors.push(`${prefix} option ${label} correct must be true or false.`);
    });
    if (new Set(whys).size !== whys.length) errors.push(`${prefix} each option needs its own why.`);
    if (selection === "single" && correctCount !== 1) errors.push(`${prefix} needs exactly one correct option.`);
    if (selection === "multiple" && correctCount !== 2 && correctCount !== 3) errors.push(`${prefix} needs two or three correct options.`);
    if (typeof question.explanation !== "string" || question.explanation.trim().length < 80) errors.push(`${prefix} explanation is too short.`);
    if (!CONFIDENCE.has(question.confidence)) errors.push(`${prefix} confidence must be high, medium, or low.`);
    if (typeof question.confidence_note !== "string" || question.confidence_note.trim().length < 20) {
      errors.push(`${prefix} confidence_note must tell the user what to check.`);
    }
    const evidence = question.evidence;
    if (typeof evidence !== "string" || normalize(evidence).length < 30) {
      errors.push(`${prefix} evidence must be a sentence copied from the sources file.`);
    } else if (!sourcesNorm.includes(normalize(evidence))) {
      errors.push(`${prefix} evidence is not in the sources file. Copy it. Do not paraphrase.`);
    }
    let sourceUrls = question.sources;
    if (!Array.isArray(sourceUrls) || !sourceUrls.length) {
      errors.push(`${prefix} sources must list at least one URL.`);
      sourceUrls = [];
    }
    sourceUrls.forEach((url) => {
      if (typeof url !== "string" || !officialHttps(url)) errors.push(`${prefix} source is not an official https URL: ${url}`);
      else if (!sourcesText.includes(url)) errors.push(`${prefix} source URL was not fetched: ${url}`);
    });
    if (typeof question.evidence_url !== "string" || !sourceUrls.includes(question.evidence_url)) {
      errors.push(`${prefix} evidence_url must be one of sources.`);
    }
  });
  if (new Set(ids).size !== ids.length) errors.push("Question ids must be unique.");
  const count = questions.length;
  if (difficulty === "mixed") {
    const levels = new Set(questions.filter((question) => question && LEVELS.has(question.difficulty)).map((question) => question.difficulty));
    if (count < 2) errors.push("A mixed quiz needs at least 2 questions.");
    else if (levels.size < 2) errors.push("A mixed quiz needs more than one difficulty.");
    else if (count >= 3 && !(levels.has("easy") && levels.has("medium") && levels.has("hard") && levels.size === 3)) {
      errors.push("A mixed quiz of 3 or more needs an easy, a medium, and a hard question.");
    }
  }
  if (count >= 5 && multiple < 2) errors.push("A set of 5 or more needs at least 2 multiple-response questions.");
  else if (count >= 3 && multiple < 1) errors.push("A set of 3 or 4 needs at least 1 multiple-response question.");
  return errors;
}
