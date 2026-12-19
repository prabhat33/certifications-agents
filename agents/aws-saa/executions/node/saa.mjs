import fs from "node:fs";
import { main as fetchMain } from "./fetch.mjs";
import { main as serveMain } from "./serve.mjs";
import { examPlan, normalize, officialHttps, validate } from "./validate.mjs";

const [command, ...argv] = process.argv.slice(2);

function flag(name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

function checkExplain() {
  const sourcesPath = flag("--sources");
  const url = flag("--url");
  const evidence = flag("--evidence");
  if (!sourcesPath || !url || !evidence) {
    console.error("Usage: explain --sources <file> --url <url> --evidence <sentence>");
    return 1;
  }
  let sourcesText;
  try {
    sourcesText = fs.readFileSync(sourcesPath, "utf8");
  } catch (error) {
    console.error(`Cannot read sources: ${error.message}`);
    return 1;
  }
  const quote = normalize(evidence);
  const errors = [];
  if (quote.length < 30) errors.push("evidence must be a sentence copied from the sources file.");
  else if (!normalize(sourcesText).includes(quote)) errors.push("evidence is not in the sources file. Copy it. Do not paraphrase.");
  if (!officialHttps(url)) errors.push("url must be an official https AWS documentation URL.");
  else if (!sourcesText.includes(url)) errors.push("url was not fetched. Use a URL from the sources file.");
  if (errors.length) {
    errors.forEach((error) => console.error(error));
    return 1;
  }
  console.log("OK");
  return 0;
}

function validateMain() {
  const quizPath = argv.find((item, index) => !item.startsWith("--") && !["--sources", "--count"].includes(argv[index - 1]));
  const sourcesPath = flag("--sources");
  const count = Number(flag("--count"));
  if (!quizPath || !sourcesPath || !count) {
    console.error("Usage: validate <quiz.json> --sources <file> --count <n>");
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
  console.log("OK");
  return 0;
}

function planMain() {
  const count = Number(flag("--count") || 65);
  if (!Number.isInteger(count) || count < 1 || count > 65) {
    console.error("count must be an integer from 1 to 65.");
    return 1;
  }
  console.log(JSON.stringify(examPlan(count), null, 2));
  return 0;
}

const commands = {
  fetch: () => fetchMain(argv),
  validate: () => validateMain(),
  serve: () => serveMain(argv),
  explain: () => checkExplain(),
  plan: () => planMain(),
};

if (!commands[command]) {
  console.error("Use fetch, validate, serve, explain, or plan. Install Node.js.");
  process.exit(2);
}
Promise.resolve(commands[command]()).then((code) => {
  if (code) process.exit(code);
}).catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
