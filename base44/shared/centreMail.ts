// @ts-nocheck
// Sends one branded email from server code and logs it in the Email Centre (Sent folder),
// with a signed reply address so the recipient's reply threads back into the same conversation.
import {
  DEFAULT_SETTINGS,
  composeEmail,
  defaultSignerFor,
  formatAddress,
  normalizeSubject,
  threadReplyAddress,
  makeMessageId,
  snippetFrom,
} from "./emailCore.ts";
import { filterAll, threadSecret, sendViaProvider } from "./emailServer.ts";
import { DEFAULT_TEMPLATES } from "./emailTemplates.ts";

/** The admin edited version of a template if there is one, otherwise the built-in default. */
export async function loadTemplate(db, key) {
  try {
    const [t] = await filterAll(db.EmailTemplate, { key }, "-updated_date", 1);
    if (t && t.is_active !== false && t.body_html) return t;
  } catch (_) { /* fall back */ }
  return DEFAULT_TEMPLATES.find((t) => t.key === key) || null;
}

/**
 * to: { email, name }  Either templateKey or subject + bodyHtml.
 * Never throws for a provider failure: the message is logged as failed instead.
 */
export async function sendLogged(db, settings, { to, templateKey = "", subject = "", bodyHtml = "", headerLabel = "", variables = {}, sentBy = "system", relatedManuscriptId = "", signer = "" }) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  let tpl = null;
  if (templateKey) tpl = await loadTemplate(db, templateKey);
  const who = signer === "admin" || signer === "editor" ? signer : defaultSignerFor(templateKey, tpl);
  const fromName = who === "admin" ? (s.admin_from_name || DEFAULT_SETTINGS.admin_from_name) : s.from_name;
  const composed = composeEmail({
    subject: tpl ? tpl.subject : subject,
    bodyHtml: tpl ? tpl.body_html : bodyHtml,
    headerLabel: tpl ? tpl.header_label || headerLabel : headerLabel,
    variables: { recipient_name: to.name || "Colleague", ...variables },
    settings: s,
    signer: who,
  });
  const now = new Date().toISOString();
  const thread = await db.EmailThread.create({
    subject: composed.subject,
    normalized_subject: normalizeSubject(composed.subject),
    participants: [to.email],
    participant_names: [to.name || ""],
    last_message_at: now,
    last_direction: "outbound",
    has_outbound: true,
    snippet: snippetFrom(composed.text),
    message_count: 0,
    unread_count: 0,
    status: "open",
    related_manuscript_id: relatedManuscriptId,
  });
  const domain = String(s.from_email).split("@")[1] || "afriscinexus.com";
  const messageIdHeader = makeMessageId(domain);
  const replyTo = await threadReplyAddress(thread.id, s, await threadSecret());
  const record = await db.EmailMessage.create({
    thread_id: thread.id,
    direction: "outbound",
    status: "sending",
    from_email: s.from_email,
    from_name: fromName,
    to: [formatAddress(to)],
    reply_to: replyTo,
    subject: composed.subject,
    body_html: composed.html,
    body_text: composed.text,
    template_key: templateKey,
    variables,
    snippet: snippetFrom(composed.text),
    message_id_header: messageIdHeader,
    is_read: true,
    sent_by: sentBy,
    related_manuscript_id: relatedManuscriptId,
  });
  let result = null, error = null;
  try {
    result = await sendViaProvider({
      from: { name: fromName, email: s.from_email },
      to: [to], cc: [], bcc: [],
      replyTo,
      subject: composed.subject,
      html: composed.html,
      text: composed.text,
      headers: { "Message-ID": messageIdHeader, "X-AfriSci-Thread": thread.id },
      attachments: [],
      tags: templateKey ? [{ name: "template", value: templateKey.replace(/[^a-zA-Z0-9_-]/g, "_") }] : [],
      idempotencyKey: record.id,
    });
  } catch (e) { error = e; }
  const at = new Date().toISOString();
  await db.EmailMessage.update(record.id, error
    ? { status: "failed", error: String(error.message || error), delivery_status: "failed", delivery_updated_at: at }
    : { status: "sent", provider: result.provider, provider_message_id: result.id, sent_at: at, delivery_status: "sent", delivery_updated_at: at });
  await db.EmailThread.update(thread.id, { message_count: 1, last_message_at: at, has_failed: Boolean(error) });
  return { ok: !error, error: error ? String(error.message || error) : "", thread_id: thread.id, message_id: record.id };
}
