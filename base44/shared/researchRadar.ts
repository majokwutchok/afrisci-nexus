// @ts-nocheck
// AfriSci Newsletter "Research radar": the latest open research that can help Africa (OpenAlex,
// African affiliated authors) and AI and emerging reads (arXiv preprints plus African AI work).
// Every source is optional: a slow or failing source just returns fewer items.

const MAILTO = "editor@afriscinexus.com";
const UA = { "user-agent": `AfriSciNexus-Newsletter/1.0 (mailto:${MAILTO})` };

export const AFRICA_TOPICS = [
  "public health", "agriculture", "climate change", "food security", "water sanitation", "renewable energy",
  "education", "maternal health", "infectious disease", "economic development", "biodiversity", "urbanisation",
  "digital technology", "nutrition", "mental health", "gender equality",
];
/** Four topics a week, rotating, so consecutive issues cover different ground. */
export function weeklyTopics(date = new Date()) {
  const week = Math.floor(date.getTime() / (7 * 86400_000));
  const start = (week * 4) % AFRICA_TOPICS.length;
  return [0, 1, 2, 3].map((i) => AFRICA_TOPICS[(start + i) % AFRICA_TOPICS.length]);
}

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const clip = (s, n) => { const t = clean(s); return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, "")}…`; };
const daysAgo = (n) => new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);

async function getJson(url, ms = 9000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}
async function getText(url, ms = 9000) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.text();
}

function abstractFromIndex(inv) {
  if (!inv || typeof inv !== "object") return "";
  const words = [];
  for (const [w, pos] of Object.entries(inv)) for (const p of pos) words[p] = w;
  return words.filter(Boolean).join(" ");
}

const SMALL = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with", "from", "into", "via", "vs"]);
/** Titles stored in capitals read as shouting in an email: convert them to title case. */
function unshout(t) {
  const s = clean(t);
  const letters = s.replace(/[^A-Za-z]/g, "");
  if (letters.length < 8 || letters !== letters.toUpperCase()) return s;
  return s.toLowerCase().split(" ").map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}

function authorLine(names) {
  const list = names.filter(Boolean);
  if (!list.length) return "";
  return list.length > 3 ? `${list.slice(0, 3).join(", ")} et al.` : list.join(", ");
}

function fromOpenAlex(w, kind) {
  const doi = String(w.doi || "").replace(/^https?:\/\/doi\.org\//, "");
  const url = (doi ? `https://doi.org/${doi}` : "") || w.primary_location?.landing_page_url || w.open_access?.oa_url || w.id;
  const countries = [...new Set((w.authorships || []).flatMap((a) => a.countries || []))].slice(0, 4);
  return {
    key: `oa:${String(w.id).split("/").pop()}`,
    kind,
    title: clip(unshout(w.title || w.display_name), 220),
    authors: authorLine((w.authorships || []).map((a) => a.author?.display_name)),
    source: clean(w.primary_location?.source?.display_name) || "Open access journal",
    date: w.publication_date || "",
    url,
    doi,
    countries,
    summary: clip(abstractFromIndex(w.abstract_inverted_index), 300),
  };
}

async function openAlex({ search, filters = [], days = 45, kind, perPage = 12 }) {
  const filter = [
    "authorships.institutions.continent:Q15", // Africa
    `from_publication_date:${daysAgo(days)}`,
    `to_publication_date:${daysAgo(0)}`,
    "is_oa:true",
    "has_abstract:true",
    "type:article",
    "primary_location.source.is_core:true", // established, citable journals only
    ...filters,
  ].join(",");
  const params = new URLSearchParams({
    filter,
    search,
    sort: "relevance_score:desc",
    "per-page": String(perPage),
    select: "id,title,display_name,publication_date,doi,primary_location,open_access,authorships,abstract_inverted_index",
    mailto: MAILTO,
  });
  const data = await getJson(`https://api.openalex.org/works?${params}`);
  return (data.results || []).map((w) => fromOpenAlex(w, kind)).filter((x) => x.title && x.url);
}

const xmlText = (s) => clean(String(s || "")
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&"));

async function arxiv({ topic = "", max = 10 }) {
  const cats = "(cat:cs.AI OR cat:cs.CL OR cat:cs.LG OR cat:cs.CY OR cat:cs.CV)";
  const focus = topic
    ? `abs:"${topic.replace(/["()]/g, " ").trim()}"`
    : '(abs:Africa OR abs:African OR abs:Nigeria OR abs:Kenya OR abs:"South Africa" OR abs:Ghana OR abs:Ethiopia OR abs:"low-resource")';
  const q = `${cats} AND ${focus} ANDNOT abs:"African American"`;
  const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(q)}&sortBy=submittedDate&sortOrder=descending&max_results=${max}`;
  const xml = await getText(url);
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const get = (tag) => (e.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)) || [])[1] || "";
    const id = xmlText(get("id"));
    const absUrl = (e.match(/<link[^>]*href="([^"]+)"[^>]*rel="alternate"/) || e.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || [])[1] || id;
    const cat = (e.match(/<arxiv:primary_category[^>]*term="([^"]+)"/) || [])[1] || "";
    return {
      key: `arxiv:${id.split("/abs/").pop()}`,
      kind: "ai",
      title: clip(xmlText(get("title")), 220),
      authors: authorLine([...e.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => xmlText(m[1]))),
      source: `arXiv${cat ? ` · ${cat}` : ""} (preprint)`,
      date: xmlText(get("published")).slice(0, 10),
      url: absUrl.replace(/^http:/, "https:").replace(/v\d+$/, ""),
      doi: "",
      countries: [],
      summary: clip(xmlText(get("summary")), 300),
    };
  }).filter((x) => x.title && x.url);
}

function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]); if (b[i]) out.push(b[i]); }
  return out;
}
function dedupe(list) {
  const seen = new Set();
  return list.filter((x) => { const k = x.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** { africa: [...], ai: [...], errors: [...] }  topic narrows both feeds (e.g. "malaria", "solar"). */
export async function loadResearch({ topic = "", days = 45 } = {}) {
  const t = clean(topic).slice(0, 80);
  const africaSearch = t || weeklyTopics().map((x) => `"${x}"`).join(" OR ");
  const aiSearch = t ? `(artificial intelligence OR machine learning) AND ${t}` : "artificial intelligence OR machine learning OR deep learning OR large language model";
  const errors = [];
  const safe = (p, label) => p.catch((e) => { errors.push(`${label}: ${e?.message || e}`); return []; });
  const [africa, aiAfrica, aiArxiv] = await Promise.all([
    safe(openAlex({ search: africaSearch, days, kind: "africa", perPage: 14 }), "OpenAlex"),
    safe(openAlex({ search: aiSearch, days: Math.max(days, 60), kind: "ai", perPage: 8 }), "OpenAlex AI"),
    safe(arxiv({ topic: t, max: 10 }), "arXiv"),
  ]);
  const ai = dedupe(interleave(aiArxiv, aiAfrica));
  const aiKeys = new Set(ai.map((x) => x.key));
  return { africa: dedupe(africa).filter((x) => !aiKeys.has(x.key)).slice(0, 12), ai: ai.slice(0, 12), errors, topic: t };
}
