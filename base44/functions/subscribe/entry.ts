// AfriSci Newsletter: public, shareable subscribe page.
// GET renders a branded page with Open Graph and Twitter card tags, so the share image and title
// appear whenever the link is pasted on social media. POST takes the sign up and emails a
// confirmation link (double opt in: nobody can be subscribed by someone else). GET ?c=... confirms,
// activates the subscriber and adds them to the "Social media sign ups" mailing list.
import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";
import { getSecret, loadSettings } from "../../shared/emailServer.ts";
import { sendBatch, inboxReplyAddress } from "../../shared/newsletterSend.ts";
import { find, normEmail, validEmail } from "../../shared/newsletterContent.ts";
import { BRAND, esc, NEWSLETTER_NAME } from "../../shared/newsletterRender.ts";

const SITE = "https://afriscinexus.com";
const SELF = `${SITE}/functions/subscribe`;
const IMAGE = `${SITE}/og-subscribe.png`;
const LIST_NAME = "Social media sign ups";
const TITLE = "Subscribe to the AfriSci Newsletter";
const DESC = "Free weekly digest of new African research, AI and emerging reads, calls for papers and publishing tips from AfriSci Nexus. Every Monday, unsubscribe any time.";

const cleanSrc = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "link";

async function sign(msg) {
  const secret = await getSecret("EMAIL_TRACKING_SECRET");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`sub|${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const b64u = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => { try { return decodeURIComponent(escape(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")))); } catch { return ""; } };

function html(body, { status = 200, canonical = SELF, cache = false } = {}) {
  const F = BRAND.font;
  return new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="AfriSci Nexus">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${IMAGE}">
<meta property="og:image:secure_url" content="${IMAGE}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="AfriSci Newsletter: Africa's research, in your inbox weekly">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(TITLE)}">
<meta name="twitter:description" content="${esc(DESC)}">
<meta name="twitter:image" content="${IMAGE}">
<meta name="twitter:image:alt" content="AfriSci Newsletter: Africa's research, in your inbox weekly">
<link rel="icon" href="${SITE}/favicon.ico">
<style>
*{box-sizing:border-box}body{margin:0;background:${BRAND.page};font-family:${F};color:${BRAND.text}}
.card{max-width:620px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 10px rgba(15,23,42,.08)}
.hero{background:linear-gradient(160deg,${BRAND.brand},#172554);padding:30px 32px 26px;color:#fff}
.logo{display:block;height:68px;width:auto}
.kicker{font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:${BRAND.sky};margin-top:6px}
h1{font-size:30px;line-height:1.15;margin:18px 0 8px;font-weight:800}
.lead{color:#DBEAFE;font-size:15px;line-height:1.6;margin:0}
.bar{height:4px;background:${BRAND.accent}}
.body{padding:26px 32px 30px}
ul{padding:0;margin:0 0 22px;list-style:none}li{padding:7px 0 7px 30px;position:relative;font-size:15px;line-height:1.5}
li:before{content:"✓";position:absolute;left:0;top:6px;width:20px;height:20px;border-radius:50%;background:#FEF3C7;color:#B45309;font-weight:700;font-size:12px;text-align:center;line-height:20px}
label{display:block;font-size:13px;font-weight:600;color:${BRAND.ink};margin:12px 0 6px}
input[type=text],input[type=email]{width:100%;padding:13px 14px;border:1px solid #CBD5E1;border-radius:10px;font-size:16px;font-family:inherit}
input:focus{outline:2px solid ${BRAND.brand};border-color:${BRAND.brand}}
button{margin-top:18px;width:100%;background:${BRAND.accent};color:${BRAND.ink};border:0;border-radius:999px;padding:15px;font-size:17px;font-weight:800;cursor:pointer}
button:hover{filter:brightness(.95)}
.fine{font-size:12px;color:${BRAND.muted};margin-top:14px;line-height:1.6}
.note{background:${BRAND.panel};border:1px solid ${BRAND.line};border-radius:10px;padding:14px 16px;font-size:15px;line-height:1.6}
.err{background:#FEF2F2;border-color:#FECACA;color:#991B1B;margin-bottom:12px}
.hp{position:absolute;left:-5000px;width:1px;height:1px;overflow:hidden}
a{color:${BRAND.brand}}
@media(max-width:640px){.card{margin:0;border-radius:0}.hero,.body{padding-left:22px;padding-right:22px}h1{font-size:26px}}
</style></head><body><div class="card">
<div class="hero"><img class="logo" src="https://afriscinexus.com/brand/logo-reverse.png" alt="AfriSci Nexus, African Scientific Excellence"><div class="kicker">${esc(NEWSLETTER_NAME)} · Weekly Discovery Newsletter</div>
<h1>Africa's research, in your inbox weekly.</h1><p class="lead">Join researchers, students and institutions across the continent who start their week with AfriSci.</p></div>
<div class="bar"></div><div class="body">${body}</div></div></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": cache ? "public, max-age=300" : "no-store" } });
}

function formBody({ src, error = "", email = "", name = "" }) {
  return `${error ? `<div class="note err">${esc(error)}</div>` : ""}
<ul>
<li><strong>Newly published</strong> research from African scholars, every week</li>
<li><strong>AI and emerging reads</strong>: the latest papers that matter for Africa</li>
<li><strong>Calls for papers</strong>, special issues and conferences</li>
<li><strong>Publishing tips</strong> to get your work accepted and cited</li>
</ul>
<form method="POST" action="${SELF}">
<input type="hidden" name="src" value="${esc(src)}">
<div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
<label for="name">Your name <span style="font-weight:400;color:${BRAND.muted}">(optional)</span></label>
<input type="text" id="name" name="name" maxlength="120" autocomplete="name" value="${esc(name)}">
<label for="email">Email address</label>
<input type="email" id="email" name="email" required maxlength="254" autocomplete="email" placeholder="you@university.ac.za" value="${esc(email)}">
<button type="submit">Subscribe free →</button>
<p class="fine">We will email you a link to confirm. One email a week, no spam, and every issue has a one click unsubscribe. See our <a href="${SITE}/PrivacyPolicy">privacy policy</a>.</p>
</form>`;
}

function confirmEmail(link, name) {
  const F = BRAND.font;
  const hi = name ? `Hello ${esc(name)},` : "Hello,";
  const h = `<!DOCTYPE html><html><body style="margin:0;background:${BRAND.page};font-family:${F};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.page};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;overflow:hidden;">
<tr><td style="background:${BRAND.brand};padding:24px 32px;"><img src="https://afriscinexus.com/brand/logo-reverse.png" alt="AfriSci Nexus, African Scientific Excellence" height="56" style="display:block;height:56px;width:auto;border:0;">
<div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${BRAND.sky};margin-top:4px;">${esc(NEWSLETTER_NAME)}</div></td></tr>
<tr><td style="height:4px;background:${BRAND.accent};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="padding:30px 32px;color:${BRAND.text};font-size:15px;line-height:1.65;">
<p style="margin:0 0 14px;">${hi}</p>
<p style="margin:0 0 22px;">Please confirm that you would like to receive the ${esc(NEWSLETTER_NAME)}: new African research, AI and emerging reads, calls for papers and publishing tips, once a week.</p>
<p style="margin:0 0 22px;"><a href="${esc(link)}" style="display:inline-block;background:${BRAND.accent};color:${BRAND.ink};font-weight:700;text-decoration:none;border-radius:999px;padding:13px 28px;">Confirm my subscription</a></p>
<p style="margin:0;font-size:13px;color:${BRAND.muted};">If you did not ask to subscribe, ignore this email and you will not hear from us.</p>
</td></tr>
<tr><td style="background:${BRAND.panel};padding:16px 32px;font-size:12px;color:${BRAND.muted};">AfriSci Nexus · ${esc(BRAND.footerAddress)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${name ? `Hello ${name},` : "Hello,"}\n\nPlease confirm your subscription to the ${NEWSLETTER_NAME}:\n${link}\n\nIf you did not ask to subscribe, ignore this email.\n\nAfriSci Nexus`;
  return { html: h, text };
}

async function ipHash(req) {
  const ip = (req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "").split(",")[0].trim() || "unknown";
  return (await sign(`ip|${ip}`)).slice(0, 24);
}

async function socialList(db) {
  const found = await find(db.MailingList, { name: LIST_NAME }, { limit: 1 });
  if (found[0]) return found[0];
  return db.MailingList.create({ name: LIST_NAME, description: "People who subscribed through the shareable subscribe link", member_count: 0, source_note: "Created automatically by the subscribe link" });
}

export default async function (req) {
  const url = new URL(req.url);
  const src = cleanSrc(url.searchParams.get("src"));
  try {
    const db = createClientFromRequest(req).asServiceRole.entities;

    /* ---------- confirmation link ---------- */
    if (req.method === "GET" && url.searchParams.get("c")) {
      const email = normEmail(unb64u(url.searchParams.get("c")));
      const from = cleanSrc(url.searchParams.get("f"));
      const name = String(url.searchParams.get("nm") || "").slice(0, 120);
      const day = Number(url.searchParams.get("d") || 0);
      const today = Math.floor(Date.now() / 86400_000);
      const fresh = Number.isInteger(day) && day <= today && today - day <= 7; // links last 7 days
      const ok = fresh && validEmail(email) && (await sign(`confirm|${email}|${from}|${name}|${day}`)) === url.searchParams.get("s");
      if (!ok) return html(`<div class="note err">This confirmation link is not valid or has expired (links last 7 days). Please subscribe again below.</div>${formBody({ src })}`, { status: 400 });

      const subs = await find(db.NewsletterSubscriber, { email }, { limit: 5 });
      if (subs.length) {
        for (const s of subs) await db.NewsletterSubscriber.update(s.id, { is_active: true, is_confirmed: true, ...(name && !s.name ? { name } : {}) });
      } else {
        await db.NewsletterSubscriber.create({ email, name, is_active: true, is_confirmed: true, source: "page", description: `Subscribed via share link (${from})` });
      }
      // Confirming again overrides an earlier unsubscribe.
      const supp = await find(db.NewsletterSuppression, { email }, { limit: 20, fields: ["id"] });
      for (const s of supp) await db.NewsletterSuppression.delete(s.id).catch(() => {});

      const list = await socialList(db);
      const inList = await find(db.MailingListMember, { list_id: list.id, email }, { limit: 1, fields: ["id"] });
      if (!inList.length) {
        await db.MailingListMember.create({ list_id: list.id, email, name, source: `share_${from}` });
        const count = (await find(db.MailingListMember, { list_id: list.id }, { limit: 5000, fields: ["id"] })).length;
        await db.MailingList.update(list.id, { member_count: count });
      }
      return html(`<div class="note"><strong>You are subscribed. Welcome to AfriSci!</strong><br>The next ${esc(NEWSLETTER_NAME)} lands in your inbox on Monday. Add our address to your contacts so it does not end up in spam.</div>
<p style="margin:20px 0 0;">While you wait, <a href="${SITE}">explore the latest research on AfriSci Nexus</a>.</p>
<p class="fine">Know someone who would enjoy it? Share this page: <a href="${SELF}">${SELF.replace("https://", "")}</a></p>`);
    }

    /* ---------- sign up ---------- */
    if (req.method === "POST") {
      // Accepts the page's HTML form, or JSON from the website's newsletter widget.
      const isJson = (req.headers.get("content-type") || "").includes("application/json");
      let fields = {};
      if (isJson) fields = await req.json().catch(() => ({}));
      else { const f = await req.formData().catch(() => null); if (f) fields = Object.fromEntries(f.entries()); }
      const email = normEmail(fields.email);
      const name = String(fields.name || "").replace(/[<>\r\n]/g, "").trim().slice(0, 120);
      const from = cleanSrc(fields.src || src);
      const reply = (status, message, htmlBody, code = 200) =>
        isJson ? new Response(JSON.stringify({ ok: code < 400, status, message }), { status: code, headers: { "content-type": "application/json", "cache-control": "no-store" } })
               : html(htmlBody, { status: code });
      const CHECK = "Please check your inbox and click the confirmation link to start receiving the newsletter.";
      const checkHtml = `<div class="note"><strong>Almost there. Please check your inbox.</strong><br>If <strong>${esc(email)}</strong> is not already subscribed, we have sent it a confirmation link. Click it to start receiving the ${esc(NEWSLETTER_NAME)}. It can take a minute to arrive; check spam or promotions if you cannot see it.</div>`;

      if (fields.website) return reply("check_inbox", CHECK, checkHtml); // bot honeypot
      if (!validEmail(email)) return reply("invalid", "Please enter a valid email address.", formBody({ src: from, error: "Please enter a valid email address.", email, name }), 400);

      // Rate limits: 5 sign ups per network per hour, and 3 confirmation emails per address per day,
      // so the form cannot be used to flood someone's inbox.
      const ip = await ipHash(req);
      const hourAgo = new Date(Date.now() - 3600_000).toISOString();
      const dayAgo = new Date(Date.now() - 86400_000).toISOString();
      const recent = await find(db.ReaderThrottle, { manuscript_id: "newsletter_subscribe", ip_hash: ip, created_date: { $gte: hourAgo } }, { limit: 6, fields: ["id"] });
      if (recent.length >= 5) return reply("rate_limited", "Too many sign ups from your network. Please try again in an hour.", formBody({ src: from, error: "Too many sign ups from your network. Please try again in an hour.", email, name }), 429);
      await db.ReaderThrottle.create({ manuscript_id: "newsletter_subscribe", ip_hash: ip }).catch(() => {});
      const addrKey = (await sign(`addr|${email}`)).slice(0, 24);
      const perAddr = await find(db.ReaderThrottle, { manuscript_id: "newsletter_confirm_mail", ip_hash: addrKey, created_date: { $gte: dayAgo } }, { limit: 4, fields: ["id"] });
      if (perAddr.length >= 3) return reply("check_inbox", CHECK, checkHtml); // already sent enough; same answer, nothing sent

      // Same answer whether or not the address is already subscribed, so the form never reveals who subscribes.
      const active = await find(db.NewsletterSubscriber, { email, is_active: true, is_confirmed: true }, { limit: 1, fields: ["id"] });
      const suppressed = await find(db.NewsletterSuppression, { email }, { limit: 1, fields: ["id"] });
      if (active.length && !suppressed.length) return reply("check_inbox", CHECK, checkHtml);

      await db.ReaderThrottle.create({ manuscript_id: "newsletter_confirm_mail", ip_hash: addrKey }).catch(() => {});
      const day = Math.floor(Date.now() / 86400_000);
      const s = await sign(`confirm|${email}|${from}|${name}|${day}`);
      const link = `${SELF}?c=${b64u(email)}&f=${encodeURIComponent(from)}&nm=${encodeURIComponent(name)}&d=${day}&s=${s}`;
      const { settings } = await loadSettings(createClientFromRequest(req));
      const msg = confirmEmail(link, name);
      await sendBatch([{ to: email, subject: `Confirm your ${NEWSLETTER_NAME} subscription`, html: msg.html, text: msg.text }],
        { from: `${NEWSLETTER_NAME} <${settings.from_email}>`, replyTo: inboxReplyAddress(settings) });
      return reply("check_inbox", CHECK, checkHtml);
    }

    /* ---------- landing page ---------- */
    return html(formBody({ src }), { cache: true });
  } catch (err) {
    console.error("subscribe", err?.message || err);
    return html(`<div class="note err">Something went wrong on our side. Please try again in a moment.</div>${formBody({ src })}`, { status: 500 });
  }
}
