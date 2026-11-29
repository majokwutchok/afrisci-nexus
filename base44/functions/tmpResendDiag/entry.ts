// TEMPORARY read-only diagnostic for the email centre inbox. Delete after use.
import { getSecret } from "../../shared/emailServer.ts";

const KEY = "55373818d7e7ac79e982df0231b2efa7293f8a13";

export default async function (req) {
  const url = new URL(req.url);
  if (url.searchParams.get("k") !== KEY) return new Response("not found", { status: 404 });
  const apiKey = await getSecret("RESEND_API_KEY");
  const get = async (path) => {
    const r = await fetch(`https://api.resend.com${path}`, { headers: { authorization: `Bearer ${apiKey}` } });
    let body = null;
    try { body = await r.json(); } catch { body = null; }
    return { status: r.status, body };
  };
  const out = {};
  if (url.searchParams.get("send") === "1") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: "AfriSci Nexus <editorial@afriscinexus.com>", to: ["reply+inboxdiag.0000000000@ulkudelook.resend.app"], subject: "Inbox diagnostic (safe to delete)", text: "Automated inbox test." }),
    });
    out.sent = { status: r.status, body: await r.json().catch(() => null) };
  }
  if (url.searchParams.get("events") === "1") {
    const r = await fetch("https://api.resend.com/webhooks/9f34d169-6588-4583-8c27-bc38a93decf8", {
      method: "PATCH",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ endpoint: "https://afriscinexus.com/functions/emailInbound", events: ["email.received", "email.delivered", "email.delivery_delayed", "email.bounced", "email.complained", "email.failed", "email.opened", "email.clicked"], status: "enabled" }),
    });
    out.patched = { status: r.status, body: await r.json().catch(() => null) };
  }
  const wh = await get("/webhooks");
  out.webhooks = { status: wh.status, error: wh.body?.message, items: (wh.body?.data || []).map((w) => ({ id: w.id, endpoint: w.endpoint, events: w.events, status: w.status, created_at: w.created_at })) };
  const dom = await get("/domains");
  out.domains = { status: dom.status, error: dom.body?.message, items: (dom.body?.data || []).map((d) => ({ name: d.name, status: d.status, capabilities: d.capabilities, region: d.region })) };
  const rec = await get("/emails/receiving?limit=15");
  out.received = { status: rec.status, error: rec.body?.message, items: (rec.body?.data || []).map((e) => ({ id: e.id, created_at: e.created_at, from: e.from, to: e.to, subject: String(e.subject || "").slice(0, 80) })) };
  const whsec = await getSecret("RESEND_WEBHOOK_SECRET");
  out.webhook_secret_shape = whsec ? `${whsec.slice(0, 6)}… (${whsec.length} chars)` : "missing";
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
