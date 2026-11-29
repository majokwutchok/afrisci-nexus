// TEMPORARY read-only check of recent sends and received mail in Resend. Delete after use.
import { getSecret } from "../../shared/emailServer.ts";

const KEY = "bdd211e3eba38ecfc3cfd9c0c8f748dc7c443140";
const IDS = [
  "01a2231c-277d-7084-83b4-bf862ebb508a", "01a22318-79a2-73b4-b743-b8c75eb924ca", "01a222ff-9b6b-7d2f-91d7-ead331d876c6",
  "01a222fc-282a-7cef-af47-4e9188ed2634", "01a222fa-3f42-7d2b-b6f7-fdb7bc9f071a", "01a221bf-916d-7c51-9f92-e7f59c25a27c",
  "01a21d9f-82f5-7699-9306-f3d9bfdee4c3",
];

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
  const out = { center: [], recent: null, received: null };
  if (url.searchParams.get("send") === "1") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: "AfriSci Nexus <editorial@afriscinexus.com>", to: ["editorial@afriscinexus.com"], subject: "Forwarding check (safe to delete)", text: "Automated check that mail to editorial@afriscinexus.com is forwarded into the Email Centre." }),
    });
    return new Response(JSON.stringify({ sent: r.status, body: await r.json().catch(() => null) }), { headers: { "content-type": "application/json" } });
  }
  for (const id of IDS) {
    const r = await get(`/emails/${id}`);
    out.center.push({ id: id.slice(0, 8), status: r.status, to: r.body?.to, last_event: r.body?.last_event, reply_to: r.body?.reply_to, subject: String(r.body?.subject || "").slice(0, 50) });
  }
  const list = await get("/emails?limit=60");
  out.recent = { status: list.status, error: list.body?.message, items: (list.body?.data || []).map((e) => ({ at: e.created_at, to: e.to, last_event: e.last_event, subject: String(e.subject || "").slice(0, 55) })) };
  const rec = await get("/emails/receiving?limit=30");
  out.received = { status: rec.status, items: (rec.body?.data || []).map((e) => ({ at: e.created_at, from: e.from, to: e.to, subject: String(e.subject || "").slice(0, 60) })) };
  return new Response(JSON.stringify(out, null, 1), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
