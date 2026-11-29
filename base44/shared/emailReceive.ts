// @ts-nocheck
// Stores one email received by Resend in the Email Centre: fetches it, threads it, marks it unread.
// Used by the emailInbound webhook and by the inbox "Check for new mail" sync, so a missed webhook
// never loses a reply.
import {
  sanitizeHtml,
  htmlToText,
  parseAddress,
  normalizeSubject,
  findThreadIdInAddresses,
  snippetFrom,
} from "./emailCore.ts";
import { HttpError, filterAll, loadSettings, threadSecret, resendGet } from "./emailServer.ts";

export async function handleReceived(base44: any, db: any, data: any) {
  const emailId = data.email_id;
  if (!emailId) throw new HttpError(400, "Missing email_id");

  // Idempotency: Resend may retry a webhook.
  const [existing] = await filterAll(db.EmailMessage, { provider_message_id: emailId }, "-created_date", 1);
  if (existing) return { ok: true, duplicate: true, message_id: existing.id };

  const full = await resendGet(`/emails/receiving/${encodeURIComponent(emailId)}`);
  const { settings } = await loadSettings(base44);
  const headers = lowerKeys(full.headers || {});
  const fromRaw = headers.from || full.from || data.from || "";
  const from = parseAddress(fromRaw);
  const toList = toArray(full.to ?? data.to);
  const ccList = toArray(full.cc ?? data.cc);
  const receivedFor = toArray(full.received_for ?? data.received_for);
  const subject = String(full.subject ?? data.subject ?? "(no subject)");
  const messageIdHeader = String(full.message_id || data.message_id || headers["message-id"] || "");
  const inReplyTo = String(headers["in-reply-to"] || "").trim();
  const references = String(headers["references"] || "").trim();
  const html = full.html ? sanitizeHtml(full.html) : "";
  const text = full.text || htmlToText(html);
  const now = new Date().toISOString();

  // Sender authentication. Headers and subjects can be forged, so only an authenticated sender
  // (DMARC pass, or SPF and DKIM both pass) may be filed into an existing conversation that way.
  const auth = full.authentication || {};
  const verdict = (k) => String(auth[k] || "").toLowerCase();
  const authenticated = verdict("dmarc") === "pass" || (!verdict("dmarc") && verdict("spf") === "pass" && verdict("dkim") === "pass");

  // ---- find the conversation
  let thread: any = null;
  const tokenThreadId = await findThreadIdInAddresses([...toList, ...ccList, ...receivedFor], settings, await threadSecret());
  if (tokenThreadId) {
    try { thread = await db.EmailThread.get(tokenThreadId); } catch (_) { thread = null; }
  }
  if (!thread && authenticated) {
    const ids = [inReplyTo, ...references.split(/\s+/)].map((s) => s.trim()).filter(Boolean);
    for (const id of ids) {
      const [parent] = await filterAll(db.EmailMessage, { message_id_header: id }, "-created_date", 1);
      if (parent?.thread_id) {
        try { thread = await db.EmailThread.get(parent.thread_id); } catch (_) { thread = null; }
        if (thread) break;
      }
    }
  }
  if (!thread && authenticated) {
    const norm = normalizeSubject(subject);
    if (norm) {
      const candidates = await filterAll(db.EmailThread, { normalized_subject: norm }, "-last_message_at", 20);
      thread = candidates.find((t: any) => (t.participants || []).includes(from.email)) || null;
    }
  }
  if (!thread) {
    thread = await db.EmailThread.create({
      subject,
      normalized_subject: normalizeSubject(subject),
      participants: [from.email],
      participant_names: [from.name || ""],
      last_message_at: now,
      last_direction: "inbound",
      has_inbound: true,
      snippet: snippetFrom(text),
      message_count: 0,
      unread_count: 0,
      status: "open",
    });
  }

  const record = await db.EmailMessage.create({
    thread_id: thread.id,
    direction: "inbound",
    status: "received",
    from_email: from.email,
    from_name: from.name,
    to: toList,
    cc: ccList,
    reply_to: toArray(full.reply_to)[0] || "",
    subject,
    body_html: html,
    body_text: text,
    snippet: snippetFrom(text),
    attachments: (full.attachments || data.attachments || []).map((a: any) => ({
      id: a.id,
      filename: a.filename || "attachment",
      content_type: a.content_type || "application/octet-stream",
      size: a.size || 0,
    })),
    provider: "resend",
    provider_message_id: emailId,
    message_id_header: messageIdHeader,
    in_reply_to: inReplyTo,
    references,
    is_read: false,
    received_at: full.created_at || data.created_at || now,
    related_manuscript_id: thread.related_manuscript_id || "",
    spam_verdict: (["spf", "dkim", "dmarc"].filter((k) => auth[k]).map((k) => `${k.toUpperCase()}:${auth[k]}`).join(" ") || "UNVERIFIED") + (authenticated ? "" : " SENDER-NOT-VERIFIED"),
  });

  const participants = new Set([...(thread.participants || []), from.email]);
  await db.EmailThread.update(thread.id, {
    last_message_at: now,
    last_direction: "inbound",
    has_inbound: true,
    snippet: snippetFrom(text),
    message_count: (thread.message_count || 0) + 1,
    unread_count: (thread.unread_count || 0) + 1,
    participants: [...participants],
    status: "open",
  });

  return { ok: true, message_id: record.id, thread_id: thread.id, threaded_by: tokenThreadId ? "reply-address" : undefined };
}

function toArray(v: unknown): string[] {
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).map((x) => String(x)).filter(Boolean);
}
function lowerKeys(obj: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) out[k.toLowerCase()] = Array.isArray(v) ? v.join(" ") : String(v);
  return out;
}
