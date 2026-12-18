import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import https from "node:https";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_GUIDE = [1, 1];
const ALLOWED_HOSTS = new Set(["docs.aws.amazon.com", "aws.amazon.com", "d1.awsstatic.com"]);
const SEARCH_HOSTS = new Set([...ALLOWED_HOSTS, "html.duckduckgo.com", "duckduckgo.com"]);
const DOCS_SEARCH_HOST = "proxy.search.docs.aws.com";
const DOCS_SEARCH_URL = `https://${DOCS_SEARCH_HOST}/search`;
const USER_AGENT = "aws-saa-study/1.0 (local certification study)";
const GUIDE_URLS = [
  "https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/saa-03-revisions.html",
  "https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html",
];
const DOC_GROUPS = JSON.parse(fs.readFileSync(path.join(HERE, "..", "doc_groups.json"), "utf8"));

function fetchText(url, options = {}, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) {
      reject(new Error("Too many redirects"));
      return;
    }
    const target = new URL(url);
    const lib = target.protocol === "https:" ? https : http;
    const req = lib.request(target, {
      method: options.method || "GET",
      headers: options.headers || {},
      timeout: 15000,
    }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, target).href;
        fetchText(next, { ...options, method: "GET", body: null }, redirects + 1).then(resolve, reject);
        return;
      }
      if (status >= 400) {
        res.resume();
        reject(new Error(`HTTP ${status}`));
        return;
      }
      const chunks = [];
      let size = 0;
      res.on("data", (chunk) => {
        size += chunk.length;
        if (size <= 1_000_000) chunks.push(chunk);
      });
      res.on("end", () => {
        const host = target.hostname;
        if (options.allowedHost && host !== options.allowedHost) {
          reject(new Error(`Redirect left the allowed hosts: ${host}`));
          return;
        }
        if (!options.allowedHost && !SEARCH_HOSTS.has(host)) {
          reject(new Error(`Redirect left the allowed hosts: ${host}`));
          return;
        }
        const charset = /charset=([^;]+)/i.exec(res.headers["content-type"] || "");
        resolve(Buffer.concat(chunks).toString(charset ? charset[1].trim() : "utf8"));
      });
    });
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy(new Error("Timeout"));
    });
    if (options.body) req.write(options.body);
    req.end();
  });
}

function htmlToText(html) {
  let chunk = html;
  const patterns = [
    /id="main-col-body"[^>]*>(.*)/is,
    /id="main-content"[^>]*>(.*)/is,
    /<main\b[^>]*>(.*)<\/main>/is,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(html);
    if (match) {
      chunk = match[1];
      break;
    }
  }
  const skipTags = new Set(["script", "style", "noscript", "svg"]);
  const breakTags = new Set(["p", "div", "li", "h1", "h2", "h3", "tr", "br"]);
  const endBreak = new Set(["p", "li", "h1", "h2", "h3", "tr"]);
  let skip = 0;
  const parts = [];
  const token = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)>|<([a-zA-Z0-9]+)(?:\s[^>]*)?>|([^<]+)/g;
  let found;
  while ((found = token.exec(chunk))) {
    if (found[1]) {
      const tag = found[1].toLowerCase();
      if (skipTags.has(tag) && skip) skip -= 1;
      if (endBreak.has(tag)) parts.push("\n");
    } else if (found[2]) {
      const tag = found[2].toLowerCase();
      if (skipTags.has(tag)) skip += 1;
      if (breakTags.has(tag)) parts.push("\n");
    } else if (found[3] && !skip) {
      const text = found[3].replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
      if (text) parts.push(`${text} `);
    }
  }
  const lines = [];
  const seen = {};
  parts.join("").split(/\n/).forEach((raw) => {
    const line = raw.split(/\s+/).filter(Boolean).join(" ");
    if (line.length < 2) return;
    const key = line.toLowerCase();
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] > 2) return;
    lines.push(line);
  });
  return lines.join("\n").slice(0, 4500);
}

function matches(topic, keys) {
  return keys.some((key) => {
    if (key.includes(" ") || key.includes("-")) return topic.includes(key);
    const pattern = new RegExp(`(?<![a-z0-9])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`);
    return pattern.test(topic);
  });
}

function mappedUrls(topic) {
  const specific = [];
  const general = [];
  DOC_GROUPS.forEach(([keys, urls]) => {
    if (!matches(topic, keys)) return;
    const narrow = keys.some((key) => key.includes(" ") || key.includes("-"));
    (narrow ? specific : general).push(...urls);
  });
  const chosen = [];
  [...specific, ...general].forEach((url) => {
    if (!chosen.includes(url) && chosen.length < 4) chosen.push(url);
  });
  return chosen;
}

function usefulDoc(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "docs.aws.amazon.com" && parsed.pathname.includes("/latest/") && parsed.pathname.endsWith(".html");
  } catch {
    return false;
  }
}

function extractDocLinks(html) {
  const text = html.replace(/&amp;/g, "&").replace(/\\u003d/g, "=").replace(/\\u0026/g, "&");
  const found = [...text.matchAll(/https:\/\/docs\.aws\.amazon\.com\/[^\s"'<>\\]+/g)].map((match) => match[0]);
  [...text.matchAll(/uddg=(https%3A%2F%2Fdocs\.aws\.amazon\.com[^&"']+)/g)].forEach((match) => {
    found.push(decodeURIComponent(match[1]));
  });
  const links = [];
  found.forEach((link) => {
    const clean = link.split("#", 1)[0].replace(/[.,)]+$/, "");
    if (usefulDoc(clean) && !links.includes(clean)) links.push(clean);
  });
  return links;
}

async function docsSuggestions(query) {
  const body = JSON.stringify({
    textQuery: { input: query },
    contextAttributes: [{ key: "domain", value: "docs.aws.amazon.com" }],
    acceptSuggestionBody: "RawText",
    locales: ["en_us"],
  });
  const data = JSON.parse(await fetchText(DOCS_SEARCH_URL, {
    method: "POST",
    body,
    allowedHost: DOCS_SEARCH_HOST,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      "Content-Length": Buffer.byteLength(body),
    },
  }));
  return (data.suggestions || []).filter((item) => item && typeof item === "object");
}

function iterDocHits(suggestions) {
  const hits = [];
  suggestions.forEach((item) => {
    const suggestion = item.textExcerptSuggestion || {};
    if (!suggestion || typeof suggestion !== "object") return;
    const link = String(suggestion.link || "").split("#")[0].replace(/[.,)]+$/, "");
    if (!usefulDoc(link)) return;
    const lowered = link.toLowerCase();
    if (["/botocore/", "/sdk-for-", "/detector-library/", "/apireference/"].some((part) => lowered.includes(part))) return;
    hits.push([link, String(suggestion.title || ""), String(suggestion.suggestionBody || "")]);
  });
  return hits;
}

function acronymPhrases(topic, suggestions) {
  const pattern = new RegExp(`([A-Za-z][A-Za-z-]*(?:\\s+[A-Za-z][A-Za-z-]*){1,5})\\s*\\(\\s*${topic.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}\\s*\\)`, "g");
  const counts = {};
  const labels = {};
  suggestions.forEach((item) => {
    const suggestion = item.textExcerptSuggestion || {};
    if (!suggestion || typeof suggestion !== "object") return;
    const blob = `${suggestion.title || ""} ${suggestion.suggestionBody || ""}`;
    for (const match of blob.matchAll(pattern)) {
      let words = match[1].split(/\s+/);
      while (words.length > 3) words = words.slice(1);
      const phrase = words.join(" ");
      if (phrase.split(/\s+/).length < 2) continue;
      const key = phrase.toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
      if (!labels[key]) labels[key] = phrase;
    }
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2).map(([key]) => labels[key]);
}

function topicMentioned(topic, text) {
  const left = topic.toLowerCase();
  const right = text.toLowerCase();
  if (left.includes(" ") || left.includes("-")) return right.includes(left);
  return new RegExp(`(?<![a-z0-9])${left.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(right);
}

async function docsSearchUrls(topic) {
  const raw = await docsSuggestions(topic);
  const primary = iterDocHits(raw);
  const phrases = acronymPhrases(topic, raw);
  const phraseHits = [];
  let order = 0;
  for (const phrase of phrases) {
    let hits = [];
    try {
      hits = iterDocHits(await docsSuggestions(phrase));
    } catch {
      continue;
    }
    const slug = phrase.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const phraseKey = phrase.toLowerCase();
    hits.forEach(([link, title]) => {
      const inUrl = Boolean(slug) && link.toLowerCase().includes(slug);
      const inTitle = title.toLowerCase().includes(phraseKey);
      if (!inUrl && !inTitle) return;
      phraseHits.push([inUrl ? 2 : 1, order, link]);
      order += 1;
    });
  }
  if (phraseHits.length) return takeLinks(phraseHits);
  const ranked = primary.map((hit, index) => {
    let score = 0;
    if (topicMentioned(topic, `${hit[1]} ${hit[0]}`)) score += 2;
    if (topicMentioned(topic, hit[2])) score += 1;
    return [score, index, hit[0]];
  });
  return takeLinks(ranked);
}

function takeLinks(ranked) {
  const links = [];
  ranked.sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach((row) => {
    if (!links.includes(row[2]) && links.length < 6) links.push(row[2]);
  });
  return links;
}

async function searchUrls(topic) {
  const queries = [
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(`site:docs.aws.amazon.com ${topic}`)}`,
    `https://aws.amazon.com/search/?searchQuery=${encodeURIComponent(topic)}`,
  ];
  const links = [];
  for (const url of queries) {
    try {
      const html = await fetchText(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } });
      extractDocLinks(html).forEach((link) => {
        if (!links.includes(link)) links.push(link);
      });
    } catch {
      continue;
    }
  }
  return links;
}

function guideStatus(text) {
  let versions = [...text.matchAll(/Version\s+(\d+)\.(\d+)/gi)].map((match) => [Number(match[1]), Number(match[2])]);
  if (!versions.length) versions = [...text.matchAll(/\b(1)\.(\d{1,2})\b/g)].map((match) => [Number(match[1]), Number(match[2])]);
  if (!versions.length) return ["unknown", "no"];
  const latest = versions.sort((a, b) => a[0] - b[0] || a[1] - b[1]).at(-1);
  const newer = latest[0] > BUNDLED_GUIDE[0] || (latest[0] === BUNDLED_GUIDE[0] && latest[1] > BUNDLED_GUIDE[1]) ? "yes" : "no";
  return [`${latest[0]}.${latest[1]}`, newer];
}

export async function main(argv) {
  const topicFlag = argv.indexOf("--topic");
  const topic = topicFlag >= 0 ? (argv[topicFlag + 1] || "").split(/\s+/).filter(Boolean).join(" ") : "";
  if (!topic) {
    console.error("Missing topic. Ask the user.");
    return 2;
  }
  if (topic.length > 200) {
    console.error("Topic is too long. Ask for a shorter topic.");
    return 2;
  }
  const topicKey = topic.toLowerCase();
  let urls = mappedUrls(topicKey);
  let extra = [];
  if (urls.length) extra = await searchUrls(topic);
  else {
    try {
      extra = await docsSearchUrls(topic);
    } catch {
      extra = await searchUrls(topic);
    }
  }
  extra.forEach((link) => {
    if (!urls.includes(link) && !GUIDE_URLS.includes(link) && urls.length < 6) urls.push(link);
  });
  const lines = ["# Sources", `TOPIC: ${topic}`, `FETCHED: ${new Date().toISOString().slice(0, 10)}`, "EXAM: SAA-C03", ""];
  let topicPages = 0;
  let guideVersion = "unknown";
  let guideNewer = "no";
  let anySuccess = false;
  for (let index = 0; index < GUIDE_URLS.length; index += 1) {
    const url = GUIDE_URLS[index];
    try {
      const text = htmlToText(await fetchText(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } }));
      anySuccess = true;
      if (index === 0) [guideVersion, guideNewer] = guideStatus(text);
      lines.push("## GUIDE", `URL: ${url}`, text || "FAILED: empty page", "");
    } catch (error) {
      lines.push("## GUIDE", `URL: ${url}`, `FAILED: ${error.name || "Error"}`, "");
    }
  }
  for (const url of urls) {
    try {
      const text = htmlToText(await fetchText(url, { headers: { "User-Agent": USER_AGENT, Accept: "text/html" } }));
      if (text.length < 80 || !usefulDoc(url)) {
        lines.push("## TOPIC", `URL: ${url}`, "FAILED: empty page", "");
        continue;
      }
      anySuccess = true;
      topicPages += 1;
      lines.push("## TOPIC", `URL: ${url}`, text, "");
    } catch (error) {
      lines.push("## TOPIC", `URL: ${url}`, `FAILED: ${error.name || "Error"}`, "");
    }
  }
  lines.splice(5, 0, `GUIDE_VERSION: ${guideVersion}`, `GUIDE_VERSION_NEWER: ${guideNewer}`, `TOPIC_PAGES: ${topicPages}`);
  if (!anySuccess) {
    console.error("Could not fetch official AWS pages. Stop. Do not write from memory.");
    return 1;
  }
  const slug = topicKey.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "topic";
  const outDir = path.join(HERE, "..", "out");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `sources-${slug}.md`);
  fs.writeFileSync(file, `${lines.join("\n")}\n`);
  console.log(`TOPIC_PAGES: ${topicPages}`);
  console.log(`GUIDE_VERSION: ${guideVersion}`);
  console.log(`GUIDE_VERSION_NEWER: ${guideNewer}`);
  console.log(`SOURCES_FILE: ${file}`);
  return 0;
}
