// @ts-nocheck
// AfriSci Nexus Email Center — generated from the email-center package (functions-src/emailInbound.ts).
// Base44 backend function: emailInbound  (public webhook — point Resend here)
// Receives Resend webhooks, verified with the Svix signature:
//   • email.received      → fetch full email from Resend, store it, thread it, mark unread
//   • email.delivered/... → update delivery status of the matching outbound message
// Webhook URL: https://afriscinexus.com/functions/emailInbound  (or <app>.base44.app/functions/emailInbound)
import { createClientFromRequest } from "npm:@base44/sdk@0.8.57";

import {
  DEFAULT_SETTINGS,
  VARIABLE_CATALOG,
  escapeHtml,
  extractVariables,
  renderString,
  applyShortcodes,
  sanitizeHtml,
  htmlToText,
  brandedLayout,
  composeEmail,
  withAutoVariables,
  isValidEmail,
  parseAddress,
  parseAddressList,
  formatAddress,
  normalizeSubject,
  makeThreadToken,
  threadReplyAddress,
  findThreadIdInAddresses,
  verifySvixSignature,
  signSvix,
  makeMessageId,
  snippetFrom,
} from "../../shared/emailCore.ts";
import {
  getSecret,
  json,
  HttpError,
  listAll,
  filterAll,
  loadSettings,
  requireStaff,
  threadSecret,
  providerStatus,
  sendViaProvider,
  resendGet,
  errorResponse,
} from "../../shared/emailServer.ts";
import { handleReceived } from "../../shared/emailReceive.ts";

const DELIVERY_RANK: Record<string, number> = {
  sent: 1, delivery_delayed: 2, delivered: 3, opened: 4, clicked: 5, bounced: 9, complained: 9, failed: 9,
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  try {
    const raw = await req.text();
    const secret = await getSecret("RESEND_WEBHOOK_SECRET");
    if (!secret) throw new HttpError(500, "RESEND_WEBHOOK_SECRET secret is not set");
    const valid = await verifySvixSignature(raw, req.headers, secret);
    if (!valid) throw new HttpError(401, "Invalid webhook signature");

    const event = JSON.parse(raw);
    const base44 = createClientFromRequest(req);
    const db = base44.asServiceRole.entities;
    const type = String(event?.type || "");

    if (type === "email.received") return json(await handleReceived(base44, db, event.data || {}));
    if (type.startsWith("email.")) return json(await handleDelivery(db, type.slice(6), event.data || {}, event.created_at));
    return json({ ok: true, ignored: type });
  } catch (err) {
    return errorResponse(err);
  }
});

async function handleDelivery(db: any, kind: string, data: any, createdAt?: string) {
  const status = kind === "delivery_delayed" ? "delivery_delayed" : kind;
  if (!(status in DELIVERY_RANK) || !data.email_id) return { ok: true, ignored: kind };
  const [msg] = await filterAll(db.EmailMessage, { provider_message_id: data.email_id }, "-created_date", 1);
  if (!msg) return { ok: true, unknown_message: data.email_id };
  const current = DELIVERY_RANK[msg.delivery_status] || 0;
  if (DELIVERY_RANK[status] < current && current < 9) return { ok: true, unchanged: true };
  const patch: Record<string, unknown> = { delivery_status: status, delivery_updated_at: createdAt || new Date().toISOString() };
  if (status === "bounced" || status === "failed") {
    patch.status = "bounced";
    patch.error = data?.bounce?.message || data?.failed?.reason || `Email ${status}`;
  }
  await db.EmailMessage.update(msg.id, patch);
  if (patch.status === "bounced" && msg.thread_id) {
    try { await db.EmailThread.update(msg.thread_id, { has_failed: true }); } catch (_) { /* thread removed */ }
  }
  return { ok: true, message_id: msg.id, delivery_status: status };
}
