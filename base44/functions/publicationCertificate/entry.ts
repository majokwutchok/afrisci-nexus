// @ts-nocheck
// Certificates of publication.
//   GET  ?code=ASN-PUB-...            public: the branded PDF (add &download=1 to save it)
//   POST { action: "ensure", manuscript_id }  staff: create or refresh the certificates for an article
import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";
import { currentUser } from "../../shared/authGuard.ts";
import { loadSettings } from "../../shared/emailServer.ts";
import {
  renderPublicationCertificate, ensurePublicationCertificates, certificatePdfUrl, verifyUrl, certificateFilename,
} from "../../shared/pubCertificate.ts";

const json = (d, status = 200) => Response.json(d, { status });
const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);

export default async function (req) {
  const base44 = createClientFromRequest(req);
  const db = base44.asServiceRole.entities;
  try {
    if (req.method === "GET") {
      const url = new URL(req.url);
      const code = String(url.searchParams.get("code") || "").trim().toUpperCase().slice(0, 40);
      if (!/^ASN-PUB-\d{4}-[A-Z0-9]{6}$/.test(code)) return new Response("Certificate not found", { status: 404 });
      const [cert] = rows(await db.Certificate.filter({ certificate_code: code }, "-created_date", 1));
      if (!cert || cert.certificate_type !== "publication") return new Response("Certificate not found", { status: 404 });
      if (cert.status === "revoked") return new Response("This certificate has been revoked", { status: 410 });
      const { settings } = await loadSettings(base44);
      const pdf = await renderPublicationCertificate(cert, settings);
      const name = certificateFilename(cert);
      return new Response(pdf, {
        headers: {
          "content-type": "application/pdf",
          "content-disposition": `${url.searchParams.get("download") ? "attachment" : "inline"}; filename="${name}"`,
          "cache-control": "public, max-age=600",
          "x-robots-tag": "noindex",
        },
      });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const user = await currentUser(base44);
    if (!user) return json({ error: "Please sign in" }, 401);
    const staff = user.role === "admin" || user.role === "editor" || (Array.isArray(user.editor_roles) && user.editor_roles.length > 0);
    if (!staff) return json({ error: "Only editorial staff can issue certificates" }, 403);
    const p = await req.json().catch(() => ({}));
    if (p.action !== "ensure") return json({ error: "Unknown action" }, 400);
    const { journal, certificates } = await ensurePublicationCertificates(db, String(p.manuscript_id || ""));
    return json({
      ok: true,
      journal,
      certificates: certificates.map((c) => ({
        code: c.certificate_code, author_name: c.user_name, author_email: c.user_email || "",
        url: certificatePdfUrl(c.certificate_code), verify_url: verifyUrl(c.certificate_code), filename: certificateFilename(c),
      })),
    });
  } catch (err) {
    const msg = String(err?.message || err);
    console.error("publicationCertificate", msg);
    return json({ error: /published|not found/i.test(msg) ? msg : "Could not prepare the certificate" }, /published|not found/i.test(msg) ? 400 : 500);
  }
}
