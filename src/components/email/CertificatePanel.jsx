import React, { useEffect, useState } from "react";
import { Award, Paperclip, ExternalLink, RefreshCw, Loader2 } from "lucide-react";
import { invoke } from "./api";

export const CERT_TEMPLATES = ["published", "publication_certificate"];

/**
 * For the "published" and "certificate of publication" templates: prepares each author's branded
 * certificate of publication, fills {{certificate_url}} and shows which PDFs the server will attach.
 */
export default function CertificatePanel({ manuscriptId, recipients = [], onFill }) {
  const [state, setState] = useState({ loading: false, certs: null, error: "" });

  const load = async () => {
    if (!manuscriptId) return setState({ loading: false, certs: null, error: "" });
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const r = await invoke("publicationCertificate", { action: "ensure", manuscript_id: manuscriptId });
      setState({ loading: false, certs: r.certificates || [], error: "" });
    } catch (e) {
      setState({ loading: false, certs: [], error: e.message || "Could not prepare the certificate" });
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [manuscriptId]);

  const emails = recipients.map((r) => String(r || "").toLowerCase());
  const certs = state.certs || [];
  const mine = certs.filter((c) => c.author_email && emails.includes(c.author_email.toLowerCase()));
  const attached = (mine.length ? mine : certs).slice(0, 10);

  useEffect(() => {
    if (attached[0]) onFill?.({ certificate_url: attached[0].url });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.certs, recipients.join(",")]);

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium text-amber-900"><Award className="h-4 w-4" />Certificate of publication</div>
        {manuscriptId && <button type="button" onClick={load} className="text-xs text-amber-800 hover:underline flex items-center gap-1"><RefreshCw className="h-3 w-3" />Refresh</button>}
      </div>
      {!manuscriptId ? (
        <p className="mt-1 text-xs text-amber-800">Link this email to the published manuscript (manuscript field above) and the branded certificate is attached automatically.</p>
      ) : state.loading ? (
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-600"><Loader2 className="h-3.5 w-3.5 animate-spin" />Preparing certificates…</p>
      ) : state.error ? (
        <p className="mt-2 text-xs text-red-700">{state.error}</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-slate-600">
            {mine.length ? "The recipient's own certificate is attached automatically when you send." : certs.length > 1 ? "The recipient is not listed as an author, so every author's certificate is attached." : "Attached automatically when you send."}
          </p>
          <ul className="mt-2 space-y-1">
            {attached.map((c) => (
              <li key={c.code} className="flex items-center gap-2 text-xs">
                <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                <span className="truncate text-slate-800">{c.author_name}</span>
                <span className="text-slate-400">{c.code}</span>
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="ml-auto flex items-center gap-1 text-blue-700 hover:underline">Preview<ExternalLink className="h-3 w-3" /></a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
