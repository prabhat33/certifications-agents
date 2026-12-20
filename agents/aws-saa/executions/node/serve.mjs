import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { validate } from "./validate.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const OUT_DIR = path.join(ROOT, "out");
const SAVED_DIR = path.join(OUT_DIR, "saved");
const WEAK_PATH = path.join(OUT_DIR, "weak-tasks.json");
const REVISION_DIR = path.join(HERE, "..", "..", "revision");
const REVISION_PATH = path.join(REVISION_DIR, "notes.md");
const SET_ID = /^[a-z0-9-]{1,80}$/;
const HOST = "127.0.0.1";
const START_PORT = 8765;

const quizzes = new Map();
const pages = new Map();
let currentId = "";

function quizSetId(quiz) {
  const topic = String(quiz.topic || "quiz").toLowerCase();
  const slug = topic.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "quiz";
  const raw = `${slug}|${quiz.questions.map((question) => question.id + question.stem).join("|")}`;
  const digest = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 10);
  return `${slug.slice(0, 40)}-${digest}`;
}

function publicQuiz(quiz, setId) {
  const exam = quiz.mode === "exam";
  return {
    exam: quiz.exam,
    guide_version: quiz.guide_version,
    topic: quiz.topic,
    difficulty: quiz.difficulty,
    mode: exam ? "exam" : "study",
    minutes: exam ? quiz.minutes : undefined,
    set_id: setId,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      domain: exam ? undefined : question.domain,
      task: exam ? undefined : question.task,
      difficulty: exam ? undefined : question.difficulty,
      stem: question.stem,
      selection: question.selection,
      options: question.options.map((option) => ({ id: option.id, text: option.text })),
    })),
  };
}

function pageTemplate() {
  return fs.readFileSync(path.join(HERE, "page.html"), "utf8");
}

const PAGE = pageTemplate();

function renderPage(quiz, setId) {
  const blob = JSON.stringify(publicQuiz(quiz, setId)).replaceAll("<", "\\u003c");
  return PAGE.replace("__QUIZ_JSON__", blob);
}

function rememberQuiz(quiz, setId) {
  quizzes.set(setId, quiz);
  pages.set(setId, renderPage(quiz, setId));
}

function grade(quiz, payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("Send a question id and the selected options.");
  const question = quiz.questions.find((item) => item.id === payload.id);
  if (!question) throw new Error("Unknown question.");
  const selected = payload.selected;
  if (!Array.isArray(selected) || !selected.length || selected.some((item) => typeof item !== "string")) throw new Error("Select an option.");
  const valid = new Set(question.options.map((option) => option.id));
  if (selected.some((item) => !valid.has(item))) throw new Error("Unknown option.");
  if (question.selection === "single" && selected.length !== 1) throw new Error("Select one option.");
  if (new Set(selected).size !== selected.length) throw new Error("Select each option once.");
  const chosen = new Set(selected);
  const answer = new Set(question.options.filter((option) => option.correct).map((option) => option.id));
  const same = chosen.size === answer.size && [...chosen].every((id) => answer.has(id));
  return {
    correct: same,
    options: question.options.map((option) => ({
      id: option.id,
      text: option.text,
      correct: option.correct,
      selected: chosen.has(option.id),
      why: option.why,
    })),
    explanation: question.explanation,
    testing: question.testing,
    remember: question.remember,
    takeaway: question.takeaway,
    memory_trick: question.memory_trick,
    when_asked: question.when_asked,
    think_this: question.think_this,
    confidence: question.confidence,
    confidence_note: question.confidence_note,
    evidence: question.evidence,
    evidence_url: question.evidence_url,
    sources: question.sources,
  };
}

function revealQuestion(question, selectedIds) {
  const chosen = new Set(Array.isArray(selectedIds) ? selectedIds.filter((id) => typeof id === "string") : []);
  const answer = new Set(question.options.filter((option) => option.correct).map((option) => option.id));
  const answered = chosen.size > 0;
  const correct = answered && chosen.size === answer.size && [...chosen].every((id) => answer.has(id));
  return {
    id: question.id,
    domain: question.domain,
    answered,
    correct,
    explanation: question.explanation,
    testing: question.testing,
    remember: question.remember,
    takeaway: question.takeaway,
    memory_trick: question.memory_trick,
    when_asked: question.when_asked,
    think_this: question.think_this,
    evidence: question.evidence,
    evidence_url: question.evidence_url,
    options: question.options.map((option) => ({
      id: option.id,
      text: option.text,
      correct: option.correct,
      selected: chosen.has(option.id),
      why: option.why,
    })),
  };
}

function submitExam(quiz, payload) {
  if (quiz.mode !== "exam") throw new Error("This page is a study quiz.");
  if (!Array.isArray(payload.answers)) throw new Error("Send an answer for every question.");
  const byId = new Map();
  payload.answers.forEach((item) => {
    if (!item || typeof item.id !== "string" || !Array.isArray(item.selected)) throw new Error("Each answer needs a question id and a list of choices.");
    if (item.selected.some((id) => typeof id !== "string")) throw new Error("Choices must be option ids.");
    byId.set(item.id, item.selected);
  });
  const domains = new Map();
  let scored = 0;
  let correct = 0;
  const missed = [];
  const questions = quiz.questions.map((question) => {
    const selected = byId.get(question.id) || [];
    const valid = new Set(question.options.map((option) => option.id));
    if (selected.some((id) => !valid.has(id))) throw new Error(`${question.id} has an unknown option.`);
    if (question.selection === "single" && selected.length > 1) throw new Error(`${question.id} takes one option.`);
    if (new Set(selected).size !== selected.length) throw new Error(`${question.id} repeats an option.`);
    const result = revealQuestion(question, selected);
    if (question.scored !== false) {
      scored += 1;
      const row = domains.get(question.domain) || { domain: question.domain, correct: 0, scored: 0 };
      row.scored += 1;
      if (result.correct) {
        correct += 1;
        row.correct += 1;
      } else missed.push(question.task);
      domains.set(question.domain, row);
    }
    return result;
  });
  const scaled = scored ? Math.round(100 + (900 * correct) / scored) : 100;
  return {
    scored,
    correct,
    scaled,
    passed: scaled >= 720,
    domains: [...domains.values()],
    questions,
    missed,
  };
}

function saveQuiz(setId) {
  const quiz = quizzes.get(setId);
  if (!quiz) throw new Error("Unknown quiz.");
  fs.mkdirSync(SAVED_DIR, { recursive: true });
  fs.writeFileSync(path.join(SAVED_DIR, `${setId}.json`), `${JSON.stringify(quiz, null, 2)}\n`);
}

function loadSaved() {
  if (!fs.existsSync(SAVED_DIR)) return;
  fs.readdirSync(SAVED_DIR).filter((name) => name.endsWith(".json")).sort().forEach((name) => {
    const setId = name.slice(0, -5);
    if (!SET_ID.test(setId) || quizzes.has(setId)) return;
    try {
      const quiz = JSON.parse(fs.readFileSync(path.join(SAVED_DIR, name), "utf8"));
      if (quiz && Array.isArray(quiz.questions)) rememberQuiz(quiz, setId);
    } catch {
      return;
    }
  });
}

function catalog() {
  return [...quizzes.entries()].map(([id, quiz]) => ({
    id,
    topic: quiz.topic || "",
    difficulty: quiz.difficulty || "",
    count: quiz.questions.length,
  })).sort((a, b) => a.topic.localeCompare(b.topic));
}

function noteLine(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function sectionItems(text, heading, nextHeading) {
  const start = text.indexOf(heading);
  if (start < 0) return [];
  const from = start + heading.length;
  const end = nextHeading ? text.indexOf(nextHeading, from) : -1;
  const block = end < 0 ? text.slice(from) : text.slice(from, end);
  return block.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("- ")).map((line) => line.slice(2));
}

function appendRevision(questions) {
  const tricks = [];
  const takeaways = [];
  const cues = [];
  questions.forEach((question) => {
    const trick = noteLine(question && question.memory_trick);
    const takeaway = noteLine(question && question.takeaway);
    const asked = noteLine(question && question.when_asked);
    const think = noteLine(question && question.think_this);
    if (trick) tricks.push(trick);
    if (takeaway) takeaways.push(takeaway);
    if (asked && think) cues.push(`When the exam asks ${asked}, think ${think}`);
  });
  if (!tricks.length && !takeaways.length && !cues.length) return;
  fs.mkdirSync(REVISION_DIR, { recursive: true });
  let current = "";
  try {
    current = fs.readFileSync(REVISION_PATH, "utf8");
  } catch {
    current = "";
  }
  const trickHeading = "## Quick exam memory tricks";
  const takeawayHeading = "## Important SAA-C03 exam takeaways";
  const cueHeading = "## When the exam asks this, think this";
  const savedTricks = sectionItems(current, trickHeading, takeawayHeading);
  const savedTakeaways = sectionItems(current, takeawayHeading, cueHeading);
  const savedCues = sectionItems(current, cueHeading);
  const merge = (saved, extra) => {
    const seen = new Set(saved);
    extra.forEach((item) => {
      if (!seen.has(item)) {
        saved.push(item);
        seen.add(item);
      }
    });
    return saved;
  };
  const nextTricks = merge(savedTricks, tricks);
  const nextTakeaways = merge(savedTakeaways, takeaways);
  const nextCues = merge(savedCues, cues);
  const lines = [
    "# SAA-C03 revision notes",
    "",
    trickHeading,
    "",
    ...nextTricks.map((item) => `- ${item}`),
    "",
    takeawayHeading,
    "",
    ...nextTakeaways.map((item) => `- ${item}`),
    "",
    cueHeading,
    "",
    ...nextCues.map((item) => `- ${item}`),
    "",
  ];
  fs.writeFileSync(REVISION_PATH, lines.join("\n"));
}

function updateWeakTasks(setId, tasks) {
  const counts = {};
  tasks.forEach((task) => {
    if (typeof task === "string" && task) counts[task] = (counts[task] || 0) + 1;
  });
  let current = {};
  try {
    current = JSON.parse(fs.readFileSync(WEAK_PATH, "utf8"));
  } catch {
    current = {};
  }
  const sets = current.sets && typeof current.sets === "object" ? current.sets : {};
  sets[setId] = counts;
  const totals = {};
  Object.values(sets).forEach((setCounts) => {
    if (!setCounts || typeof setCounts !== "object") return;
    Object.entries(setCounts).forEach(([task, count]) => {
      if (typeof task === "string" && Number.isInteger(count)) totals[task] = (totals[task] || 0) + count;
    });
  });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(WEAK_PATH, `${JSON.stringify({ sets, tasks: totals }, null, 2)}\n`);
}

function send(res, status, body, type) {
  const data = Buffer.from(body);
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": data.length,
    "Cache-Control": "no-store",
  });
  res.end(data);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const length = Number(req.headers["content-length"] || 0);
    if (!length || length > 20_000) {
      reject(new Error("Bad request"));
      return;
    }
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) reject(new Error("Send JSON."));
        else resolve(payload);
      } catch {
        reject(new Error("Send JSON."));
      }
    });
  });
}

async function handle(req, res) {
  const url = new URL(req.url || "/", `http://${HOST}`);
  try {
    if (req.method === "GET" && url.pathname === "/") {
      send(res, 200, pages.get(currentId), "text/html; charset=utf-8");
      return;
    }
    if (req.method === "GET" && url.pathname === "/saved") {
      send(res, 200, JSON.stringify(catalog()), "application/json");
      return;
    }
    if (req.method === "GET" && url.pathname.startsWith("/saved/")) {
      const page = pages.get(url.pathname.slice("/saved/".length));
      if (!page) send(res, 404, '{"error":"Not found"}', "application/json");
      else send(res, 200, page, "text/html; charset=utf-8");
      return;
    }
    if (req.method === "POST") {
      const payload = await readJson(req);
      const setId = payload.set_id || currentId;
      if (url.pathname === "/grade") {
        const quiz = quizzes.get(setId);
        if (!quiz) throw new Error("Unknown quiz.");
        if (quiz.mode === "exam") throw new Error("Submit the exam to see the result.");
        const graded = grade(quiz, payload);
        const question = quiz.questions.find((item) => item.id === payload.id);
        if (question) appendRevision([question]);
        send(res, 200, JSON.stringify(graded), "application/json");
        return;
      }
      if (url.pathname === "/submit") {
        const quiz = quizzes.get(setId);
        if (!quiz) throw new Error("Unknown quiz.");
        const report = submitExam(quiz, payload);
        updateWeakTasks(setId, report.missed);
        appendRevision(quiz.questions);
        delete report.missed;
        send(res, 200, JSON.stringify(report), "application/json");
        return;
      }
      if (url.pathname === "/save") {
        saveQuiz(setId);
        send(res, 200, '{"ok":true}', "application/json");
        return;
      }
      if (url.pathname === "/progress") {
        if (!quizzes.has(setId) || !Array.isArray(payload.tasks)) throw new Error("Send a quiz id and task list.");
        updateWeakTasks(setId, payload.tasks);
        send(res, 200, '{"ok":true}', "application/json");
        return;
      }
    }
    send(res, 404, '{"error":"Not found"}', "application/json");
  } catch (error) {
    send(res, 400, JSON.stringify({ error: error.message || "Bad request" }), "application/json");
  }
}

function listen() {
  const startPort = Number(process.env.QUIZ_PORT || START_PORT);
  return new Promise((resolve, reject) => {
    const start = (port) => {
      const server = http.createServer(handle);
      server.once("error", (error) => {
        if (error.code === "EADDRINUSE" && port < startPort + 99) start(port + 1);
        else reject(error);
      });
      server.listen(port, HOST, () => resolve({ server, port }));
    };
    start(startPort);
  });
}

function readFlag(argv, name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

export async function main(argv) {
  const quizPath = argv.find((item) => !item.startsWith("--") && argv[argv.indexOf(item) - 1] !== "--sources" && argv[argv.indexOf(item) - 1] !== "--count");
  const sourcesPath = readFlag(argv, "--sources");
  const count = Number(readFlag(argv, "--count"));
  if (!quizPath || !sourcesPath || !count) {
    console.error("Usage: serve <quiz.json> --sources <file> --count <n>");
    return 1;
  }
  let quiz;
  let sourcesText;
  try {
    quiz = JSON.parse(fs.readFileSync(quizPath, "utf8"));
    sourcesText = fs.readFileSync(sourcesPath, "utf8");
  } catch (error) {
    console.error(`Cannot read quiz inputs: ${error.message}`);
    return 1;
  }
  const errors = validate(quiz, sourcesText, count);
  if (errors.length) {
    errors.forEach((error) => console.error(error));
    return 1;
  }
  currentId = quizSetId(quiz);
  rememberQuiz(quiz, currentId);
  loadSaved();
  const { port } = await listen();
  const url = `http://${HOST}:${port}/`;
  console.log(`QUIZ_URL=${url}`);
  if (!argv.includes("--no-open")) {
    const opener = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
    spawn(opener, [url], { stdio: "ignore", detached: true }).unref();
  }
  await new Promise(() => {});
  return 0;
}
