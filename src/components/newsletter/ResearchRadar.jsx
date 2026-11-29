import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Search, Plus, X, ArrowUp, ArrowDown, ExternalLink, Globe2, Cpu } from "lucide-react";

async function call(action, payload = {}) {
  const res = await base44.functions.invoke("newsletterAdmin", { action, ...payload });
  const data = res?.data ?? res;
  if (data?.error) throw new Error(data.error);
  return data;
}

const KEEP = ["key", "kind", "title", "authors", "source", "date", "url", "doi", "summary", "note"];
const pick = (r) => Object.fromEntries(KEEP.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
const QUICK = ["climate", "malaria", "agriculture", "renewable energy", "maternal health", "African languages", "fintech", "education"];

/** Editor panel for the "Research radar" section: latest papers that can help Africa, plus AI and emerging reads. */
export default function ResearchRadar({ selected = [], onChange, initial, disabled, onError }) {
  const [feed, setFeed] = useState(null); // results of a topic search; falls back to this week's feed
  const [tab, setTab] = useState("africa");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const data = feed || initial || { africa: [], ai: [], topics: [] };
  const chosen = new Set(selected.map((r) => r.key));

  const search = async (t = topic) => {
    setLoading(true);
    try { setFeed((await call("research_radar", { topic: t })).research); }
    catch (e) { onError?.(e.message); }
    setLoading(false);
  };
  const add = (r) => onChange([...selected, pick(r)]);
  const remove = (key) => onChange(selected.filter((r) => r.key !== key));
  const move = (i, d) => {
    const n = [...selected];
    const j = i + d;
    if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  const setNote = (key, note) => onChange(selected.map((r) => (r.key === key ? { ...r, note } : r)));
  const list = (data[tab] || []).filter((r) => !chosen.has(r.key));

  return (
    <div className="space-y-3 text-sm">
      {selected.length > 0 ? (
        <div className="space-y-2">
          {selected.map((r, i) => (
            <div key={r.key} className="border border-slate-200 rounded-lg p-3 bg-slate-50">
              <div className="flex items-start gap-2">
                <span className={`shrink-0 mt-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${r.kind === "ai" ? "bg-violet-100 text-violet-700" : "bg-emerald-100 text-emerald-700"}`}>{r.kind === "ai" ? "AI" : "Africa"}</span>
                <div className="min-w-0 flex-1">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-900 hover:text-blue-800 leading-snug">{r.title}</a>
                  <div className="text-xs text-slate-500 mt-0.5">{r.source}{r.date ? ` · ${r.date}` : ""}</div>
                </div>
                {!disabled && (
                  <div className="flex shrink-0">
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, -1)}><ArrowUp className="w-3.5 h-3.5" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => move(i, 1)}><ArrowDown className="w-3.5 h-3.5" /></Button>
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-red-600" onClick={() => remove(r.key)}><X className="w-3.5 h-3.5" /></Button>
                  </div>
                )}
              </div>
              <Textarea rows={2} className="mt-2 text-xs bg-white" disabled={disabled} value={r.note || ""} onChange={(e) => setNote(r.key, e.target.value)}
                placeholder={`Optional "Why it matters" line. Leave empty to show the abstract: ${(r.summary || "").slice(0, 90)}…`} />
            </div>
          ))}
        </div>
      ) : <p className="text-xs text-slate-500">No papers in this issue yet. Add some from the feed below.</p>}

      {!disabled && (
        <div className="border border-slate-200 rounded-lg">
          <div className="flex flex-wrap items-center gap-2 p-2 border-b border-slate-100">
            <div className="flex rounded-md bg-slate-100 p-0.5">
              <button type="button" onClick={() => setTab("africa")} className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${tab === "africa" ? "bg-white shadow text-emerald-700" : "text-slate-600"}`}><Globe2 className="w-3.5 h-3.5" />Helps Africa {data.africa?.length ? `(${data.africa.length})` : ""}</button>
              <button type="button" onClick={() => setTab("ai")} className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${tab === "ai" ? "bg-white shadow text-violet-700" : "text-slate-600"}`}><Cpu className="w-3.5 h-3.5" />AI and emerging {data.ai?.length ? `(${data.ai.length})` : ""}</button>
            </div>
            <form className="flex gap-1 flex-1 min-w-[220px]" onSubmit={(e) => { e.preventDefault(); search(); }}>
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Topic, e.g. malaria, solar, Swahili NLP" className="h-8 text-xs" />
              <Button type="submit" size="sm" variant="outline" className="h-8" disabled={loading}>{loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}</Button>
            </form>
          </div>
          <div className="px-2 pt-2 flex flex-wrap gap-1">
            {QUICK.map((q) => <button key={q} type="button" onClick={() => { setTopic(q); search(q); }} className="text-[11px] px-2 py-0.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50">{q}</button>)}
            {feed && <button type="button" onClick={() => { setFeed(null); setTopic(""); }} className="text-[11px] px-2 py-0.5 rounded-full text-blue-800 underline">back to this week's feed</button>}
          </div>
          <div className="text-[11px] text-slate-500 px-2 pt-1">
            {data.topic ? `Results for "${data.topic}"` : data.topics?.length ? `This week's focus: ${data.topics.join(", ")}` : ""}. Sources: OpenAlex (open access, established journals, African authors) and arXiv preprints.
            {data.errors?.length ? <span className="text-amber-700"> Some sources did not respond: {data.errors.join("; ")}</span> : null}
          </div>
          <div className="max-h-80 overflow-auto divide-y divide-slate-100 mt-1">
            {!initial && !feed ? <div className="p-4 text-xs text-slate-400 flex gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" />Loading the latest papers…</div>
              : list.length === 0 ? <p className="p-4 text-xs text-slate-400">Nothing new here. Try a topic.</p>
              : list.map((r) => (
                <div key={r.key} className="p-2.5 flex gap-2 items-start hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900 leading-snug">{r.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{r.source}{r.date ? ` · ${r.date}` : ""}{r.countries?.length ? ` · ${r.countries.join(", ")}` : ""}{r.authors ? ` · ${r.authors}` : ""}</div>
                    {r.summary && <div className="text-xs text-slate-600 mt-1 line-clamp-2">{r.summary}</div>}
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button type="button" size="sm" className="h-7 bg-blue-800 hover:bg-blue-900" onClick={() => add(r)}><Plus className="w-3.5 h-3.5 mr-1" />Add</Button>
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-blue-800 flex items-center gap-0.5 justify-center"><ExternalLink className="w-3 h-3" />open</a>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
