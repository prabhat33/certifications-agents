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
  return {
    exam: quiz.exam,
    guide_version: quiz.guide_version,
    topic: quiz.topic,
    difficulty: quiz.difficulty,
    set_id: setId,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      domain: question.domain,
      task: question.task,
      difficulty: question.difficulty,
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
    confidence: question.confidence,
    confidence_note: question.confidence_note,
    evidence: question.evidence,
    evidence_url: question.evidence_url,
    sources: question.sources,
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
        send(res, 200, JSON.stringify(grade(quiz, payload)), "application/json");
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
