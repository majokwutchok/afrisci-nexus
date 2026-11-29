// @ts-nocheck
// AfriSci Nexus certificate of publication: one verifiable certificate per author of a published
// article, drawn as a branded landscape A4 PDF. Used by publishing, the Email Centre (attached to the
// "published" and "certificate" emails) and the public certificate link.
import { PDFDocument, StandardFonts, rgb } from "npm:pdf-lib@1.17.1";
import qrcode from "npm:qrcode-generator@1.4.4";

export const SITE = "https://afriscinexus.com";
export const CERT_TEMPLATES = ["published", "publication_certificate"];
export const certificatePdfUrl = (code) => `${SITE}/functions/publicationCertificate?code=${encodeURIComponent(code)}`;
export const verifyUrl = (code) => `${SITE}/VerifyCertificate?code=${encodeURIComponent(code)}`;

const NAVY = rgb(0.063, 0.227, 0.239);   // logo teal, dark
const BRAND = rgb(0.114, 0.373, 0.384);  // logo teal
const GOLD = rgb(0.765, 0.596, 0.235);   // logo gold
const GOLD_DARK = rgb(0.706, 0.443, 0.031);
const INK = rgb(0.059, 0.090, 0.165);
const MUTED = rgb(0.392, 0.455, 0.545);
const CREAM = rgb(1, 0.992, 0.969);

const longDate = (d) => {
  const x = d ? new Date(d) : new Date();
  return Number.isNaN(x.getTime()) ? "" : x.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cleanDoi = (d) => String(d || "").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim();

/** Keep text the standard fonts can draw: strip accents they lack, drop anything else. */
function safe(font, text) {
  let out = "";
  for (const ch of String(text || "")) {
    try { font.encodeText(ch); out += ch; continue; } catch { /* try without accent */ }
    const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
    try { font.encodeText(base); out += base; } catch { /* unsupported character */ }
  }
  return out.replace(/\s+/g, " ").trim();
}

function wrap(font, size, text, maxWidth, maxLines) {
  const lines = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) <= maxWidth) line = t;
    else { if (line) lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (font.widthOfTextAtSize(`${last}...`, size) > maxWidth && last.includes(" ")) last = last.slice(0, last.lastIndexOf(" "));
  kept[maxLines - 1] = `${last}...`;
  return kept;
}

function star(page, cx, svgY, r, color) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.32;
    pts.push([cx + rr * Math.cos(a), svgY - rr * Math.sin(a)]);
  }
  page.drawSvgPath(`M ${pts.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`, { x: 0, y: page.getHeight(), color, borderWidth: 0 });
}

// The brand logo and the Chief Editor's signature, served from the site's /brand folder.
let brandCache = null;
export async function brandImages() {
  if (brandCache) return brandCache;
  const get = async (path) => {
    try {
      const r = await fetch(`${SITE}/brand/${path}`, { signal: AbortSignal.timeout(6000) });
      return r.ok && (r.headers.get("content-type") || "").includes("png") ? new Uint8Array(await r.arrayBuffer()) : null;
    } catch { return null; }
  };
  const [logo, signature] = await Promise.all([get("logo.png"), get("signature.png")]);
  const result = { logo, signature };
  if (logo && signature) brandCache = result; // only keep a complete set
  return result;
}

/** c: certificate record plus display fields. Returns PDF bytes. */
export async function renderPublicationCertificate(c, settings = {}) {
  const brand = await brandImages();
  const doc = await PDFDocument.create();
  doc.setTitle(`Certificate of Publication ${c.certificate_code}`);
  doc.setAuthor("AfriSci Nexus");
  doc.setSubject(c.course_title || "");
  doc.setCreator("AfriSci Nexus");
  const W = 842, H = 595;
  const page = doc.addPage([W, H]);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const serifBoldItalic = await doc.embedFont(StandardFonts.TimesRomanBoldItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const center = (text, y, font, size, color = INK, spacing = 0) => {
    const t = safe(font, text);
    const w = font.widthOfTextAtSize(t, size) + spacing * Math.max(0, t.length - 1);
    if (!spacing) return page.drawText(t, { x: (W - w) / 2, y, font, size, color });
    let x = (W - w) / 2;
    for (const ch of t) { page.drawText(ch, { x, y, font, size, color }); x += font.widthOfTextAtSize(ch, size) + spacing; }
  };

  // Background and frame
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });
  page.drawRectangle({ x: 16, y: 16, width: W - 32, height: H - 32, borderColor: NAVY, borderWidth: 10 });
  page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: GOLD, borderWidth: 1.4 });
  page.drawRectangle({ x: 36, y: 36, width: W - 72, height: H - 72, borderColor: GOLD, borderWidth: 0.5 });
  for (const [x, svgY] of [[48, 48], [W - 48, 48], [48, H - 48], [W - 48, H - 48]]) star(page, x, svgY, 9, GOLD);

  // Logo, or the text wordmark if the image cannot be loaded
  let logoDrawn = false;
  if (brand.logo) {
    try {
      const img = await doc.embedPng(brand.logo);
      const h = 62, w = (img.width * h) / img.height;
      page.drawImage(img, { x: (W - w) / 2, y: 486, width: w, height: h });
      logoDrawn = true;
    } catch (e) { console.error("certificate logo", e?.message || e); }
  }
  if (!logoDrawn) {
    const wmSize = 24, w1 = sansBold.widthOfTextAtSize("AfriSci", wmSize), w2 = sansBold.widthOfTextAtSize("Nexus", wmSize);
    const x0 = (W - (30 + w1 + w2)) / 2;
    star(page, x0 + 11, H - 520, 12, GOLD);
    page.drawText("AfriSci", { x: x0 + 30, y: 512, font: sansBold, size: wmSize, color: NAVY });
    page.drawText("Nexus", { x: x0 + 30 + w1, y: 512, font: sansBold, size: wmSize, color: GOLD_DARK });
    center("AFRICAN SCIENTIFIC EXCELLENCE", 496, sans, 8, MUTED, 2.2);
  }

  // Heading
  center("CERTIFICATE OF PUBLICATION", 448, serifBold, 30, NAVY, 2.5);
  page.drawLine({ start: { x: W / 2 - 120, y: 436 }, end: { x: W / 2 + 120, y: 436 }, thickness: 1.2, color: GOLD });
  star(page, W / 2, H - 436, 5, GOLD);

  center("This is to certify that", 406, serifItalic, 14, MUTED);
  const name = safe(serifBold, c.user_name);
  let ns = 32;
  while (ns > 18 && serifBold.widthOfTextAtSize(name, ns) > W - 200) ns -= 1;
  center(name, 370, serifBold, ns, INK);
  if (c.author_affiliation) center(String(c.author_affiliation).slice(0, 110), 352, serifItalic, 11, MUTED);
  center(Number(c.author_count) > 1 ? "is a co-author of the peer reviewed article" : "is the author of the peer reviewed article", 326, serif, 13, INK);

  const title = safe(serifBoldItalic, `"${c.course_title || ""}"`);
  let y = 300;
  for (const l of wrap(serifBoldItalic, 16, title, W - 220, 3)) { center(l, y, serifBoldItalic, 16, BRAND); y -= 20; }
  y -= 4;
  center(`published in ${c.journal_title || "AfriSci Nexus"}`, y, serif, 13, INK);
  y -= 18;
  const meta = [c.publication_date && `on ${longDate(c.publication_date)}`, c.doi && `DOI ${cleanDoi(c.doi)}`].filter(Boolean).join("  |  ");
  if (meta) center(meta, y, sans, 9.5, MUTED);

  // Signature
  const editorName = settings.default_editor_name || "Dr. Majok Wutchok, PhD";
  const editorTitle = settings.default_editor_title || "Chief Editor";
  const signature = editorName.replace(/^(Dr\.?|Prof\.?|Professor)\s+/i, "").replace(/,.*$/, "");
  const sx = 110, sy = 118;
  let signed = false;
  if (brand.signature) {
    try {
      const sig = await doc.embedPng(brand.signature);
      const w = 150, h = (sig.height * w) / sig.width;
      page.drawImage(sig, { x: sx + 6, y: sy + 2, width: w, height: h });
      signed = true;
    } catch (e) { console.error("certificate signature", e?.message || e); }
  }
  if (!signed) page.drawText(safe(serifItalic, signature), { x: sx + 8, y: sy + 10, font: serifItalic, size: 20, color: NAVY });
  page.drawLine({ start: { x: sx, y: sy }, end: { x: sx + 190, y: sy }, thickness: 0.8, color: INK });
  page.drawText(safe(sansBold, editorName), { x: sx, y: sy - 14, font: sansBold, size: 9.5, color: INK });
  page.drawText(safe(sans, `${editorTitle}, AfriSci Nexus`), { x: sx, y: sy - 26, font: sans, size: 8.5, color: MUTED });
  page.drawText(safe(sans, `Issued ${longDate(c.issue_date)}`), { x: sx, y: sy - 38, font: sans, size: 8.5, color: MUTED });

  // Seal
  const cx = W / 2, cy = 112;
  page.drawCircle({ x: cx, y: cy, size: 44, color: GOLD });
  page.drawCircle({ x: cx, y: cy, size: 38, borderColor: rgb(1, 1, 1), borderWidth: 1, color: GOLD });
  page.drawCircle({ x: cx, y: cy, size: 30, color: NAVY });
  star(page, cx, H - cy - 4, 12, GOLD);
  for (const [t, ty] of [["PEER REVIEWED", cy + 14], ["OPEN ACCESS", cy - 22]]) {
    page.drawText(t, { x: cx - sansBold.widthOfTextAtSize(t, 5.6) / 2, y: ty, font: sansBold, size: 5.6, color: rgb(1, 1, 1) });
  }

  // Verification QR code and number
  const qr = qrcode(0, "M");
  qr.addData(verifyUrl(c.certificate_code));
  qr.make();
  const n = qr.getModuleCount(), qs = 74, cell = qs / n, qx = W - 110 - qs, qy = 78;
  page.drawRectangle({ x: qx - 4, y: qy - 4, width: qs + 8, height: qs + 8, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    if (qr.isDark(r, col)) page.drawRectangle({ x: qx + col * cell, y: qy + qs - (r + 1) * cell, width: cell + 0.05, height: cell + 0.05, color: INK });
  }
  const rx = qx - 8;
  const right = (t, yy, f, s, col) => { const tt = safe(f, t); page.drawText(tt, { x: rx - f.widthOfTextAtSize(tt, s), y: yy, font: f, size: s, color: col }); };
  right("Certificate No.", 136, sans, 8, MUTED);
  right(c.certificate_code, 123, sansBold, 10, INK);
  right("Verify this certificate at", 104, sans, 8, MUTED);
  right("afriscinexus.com/VerifyCertificate", 92, sans, 8, BRAND);
  right("or scan the code", 80, sans, 8, MUTED);

  return await doc.save();
}

function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(6));
  return `ASN-PUB-${new Date().getUTCFullYear()}-${[...b].map((x) => A[x % A.length]).join("")}`;
}

const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

/**
 * Makes sure every author of a published manuscript has an active certificate, creating missing
 * ones and refreshing title, journal and DOI. Returns the certificates in author order.
 */
export async function ensurePublicationCertificates(db, manuscriptId) {
  const m = await db.Manuscript.get(manuscriptId).catch(() => null);
  if (!m) throw new Error("Manuscript not found");
  if (!["published", "online_first"].includes(m.status) && !m.publication_date) throw new Error("Certificates are issued once the article is published");
  let journal = "";
  if (m.journal_id) journal = (await db.Journal.get(m.journal_id).catch(() => null))?.title || "";
  let authors = (Array.isArray(m.authors) ? m.authors : []).filter((a) => a && String(a.name || "").trim());
  if (!authors.length && m.created_by) {
    const [u] = rows(await db.User.filter({ email: m.created_by }, "-created_date", 1).catch(() => []));
    authors = [{ name: u?.full_name || m.corresponding_author || m.created_by, email: m.created_by, affiliation: u?.affiliation || "" }];
  }
  const existing = rows(await db.Certificate.filter({ manuscript_id: m.id }, "created_date", 100).catch(() => []));
  const out = [];
  for (let i = 0; i < authors.length && i < 30; i++) {
    const a = authors[i];
    const base = {
      certificate_type: "publication",
      manuscript_id: m.id,
      course_title: String(m.title || "").slice(0, 500),
      course_code: (journal.match(/\b[A-Z]/g) || []).join("").slice(0, 8) || "ASN",
      journal_title: journal,
      doi: cleanDoi(m.doi),
      publication_date: m.publication_date || new Date().toISOString().slice(0, 10),
      user_name: String(a.name).trim().slice(0, 150),
      user_email: String(a.email || "").trim().toLowerCase(),
      author_affiliation: String(a.affiliation || "").slice(0, 200),
      author_index: i,
      author_count: authors.length,
    };
    const match = existing.find((c) => c.status !== "revoked" && norm(c.user_name) === norm(base.user_name));
    if (match) {
      const changed = ["course_title", "journal_title", "doi", "author_affiliation", "author_count", "author_index", "user_email"].some((k) => String(match[k] ?? "") !== String(base[k] ?? ""));
      if (changed) await db.Certificate.update(match.id, base);
      out.push({ ...match, ...base });
    } else {
      let code = newCode();
      for (let t = 0; t < 3 && rows(await db.Certificate.filter({ certificate_code: code }, "-created_date", 1)).length; t++) code = newCode();
      const rec = await db.Certificate.create({ ...base, certificate_code: code, issue_date: new Date().toISOString().slice(0, 10), status: "active" });
      out.push(rec);
    }
  }
  return { manuscript: m, journal, certificates: out };
}

/** Certificates to attach for one recipient: their own if they are an author, otherwise all authors'. */
export function pickForRecipient(certs, emails = []) {
  const set = new Set(emails.map((e) => String(e || "").toLowerCase()));
  const mine = certs.filter((c) => c.user_email && set.has(c.user_email));
  return mine.length ? mine : certs;
}

export const certificateFilename = (c) =>
  `AfriSci-Certificate-of-Publication-${String(c.user_name || "author").normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "")}.pdf`;

export function bytesToBase64(bytes) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}
