import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  FileText, Eye, Edit, Upload, CheckCircle, Loader2, ArrowRight, ArrowLeft, UserCheck, UserPlus,
  AlertCircle, Clock, X, BookOpen, LogOut, ShieldCheck,
} from "lucide-react";
import { isValidOrcid } from "@/utils/orcidValidator";

/* ------------------------------------------------------------------ roles */

const ROLES = {
  reviewer: {
    id: "reviewer", label: "Peer Reviewer", icon: Eye, accent: "blue",
    headline: "Shape African science",
    description: "Assess new manuscripts in your field, give constructive feedback and keep research quality high.",
    benefits: ["Early access to new research", "Review on your own schedule", "Reviewer certificates and awards", "Grow your academic network"],
    dashboard: "ReviewerDashboard", journalsLabel: "Journals you would like to review for (optional)", maxJournals: 5,
  },
  editor: {
    id: "editor", label: "Editor", icon: Edit, accent: "purple",
    headline: "Lead editorial excellence",
    description: "Join a journal's editorial board, coordinate peer review and guide authors to publication.",
    benefits: ["Editorial board recognition", "Shape a journal's scope", "Coordinate peer review", "Mentor emerging researchers"],
    dashboard: "EditorDashboard", journalsLabel: "Journals you would like to edit for (choose 1 to 3)", maxJournals: 3,
  },
  author: {
    id: "author", label: "Author", icon: FileText, accent: "teal",
    headline: "Publish your research",
    description: "Submit manuscripts for peer review, track your submissions and share your work.",
    benefits: ["AI assisted manuscript checks", "Journal matching", "Live submission tracking", "Open access publishing"],
    dashboard: "Dashboard", journalsLabel: "", maxJournals: 0,
  },
};
const ORDER = ["reviewer", "editor", "author"];
const ACCENT = {
  blue: { btn: "bg-blue-700 hover:bg-blue-800", soft: "bg-blue-50 border-blue-200", icon: "bg-blue-100 text-blue-700", text: "text-blue-700", ring: "ring-blue-500" },
  purple: { btn: "bg-purple-700 hover:bg-purple-800", soft: "bg-purple-50 border-purple-200", icon: "bg-purple-100 text-purple-700", text: "text-purple-700", ring: "ring-purple-500" },
  teal: { btn: "bg-teal-600 hover:bg-teal-700", soft: "bg-teal-50 border-teal-200", icon: "bg-teal-100 text-teal-700", text: "text-teal-700", ring: "ring-teal-500" },
};

const EMPTY = {
  full_name: "", academic_title: "", affiliation: "", country: "", orcid: "",
  google_scholar_url: "", linkedin_url: "", facebook_url: "", x_url: "",
  research_interests: "", motivation: "", cv_url: "", cv_name: "", credentials_url: "", credentials_name: "",
  journal_ids: [],
};
const MAX_FILE = 10 * 1024 * 1024;
const draftKey = (role) => `afrisci_apply_draft_${role}`;
const readDraft = (role) => { try { return JSON.parse(localStorage.getItem(draftKey(role)) || "null"); } catch { return null; } };
const saveDraft = (role, data) => { try { localStorage.setItem(draftKey(role), JSON.stringify(data)); } catch { /* storage off */ } };
const clearDraft = (role) => { try { localStorage.removeItem(draftKey(role)); } catch { /* storage off */ } };

async function callApi(action, payload = {}) {
  const res = await base44.functions.invoke("roleApplication", { action, ...payload });
  const data = res?.data ?? res;
  if (data?.error) throw new Error(data.error);
  return data;
}
const errText = (e) => e?.response?.data?.error || e?.message || "Something went wrong. Please try again.";

/* ------------------------------------------------------------------ small parts */

function Field({ label, required, hint, error, children }) {
  return (
    <div>
      <label className="text-sm font-medium text-slate-800 mb-1.5 block">{label}{required && <span className="text-red-500"> *</span>}</label>
      {children}
      {error ? <p className="text-xs text-red-600 mt-1">{error}</p> : hint ? <p className="text-xs text-slate-500 mt-1">{hint}</p> : null}
    </div>
  );
}

function Stepper({ steps, current, accent }) {
  return (
    <ol className="flex items-center gap-1 sm:gap-2 mb-8 overflow-x-auto">
      {steps.map((s, i) => {
        const done = i < current, active = i === current;
        return (
          <li key={s} className="flex items-center gap-1 sm:gap-2 shrink-0">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${done ? "bg-emerald-600 text-white" : active ? `${ACCENT[accent].btn.split(" ")[0]} text-white` : "bg-slate-200 text-slate-500"}`}>
              {done ? <CheckCircle className="w-4 h-4" /> : i + 1}
            </span>
            <span className={`text-xs sm:text-sm ${active ? "font-semibold text-slate-900" : "text-slate-500"} ${active ? "" : "hidden sm:inline"}`}>{s}</span>
            {i < steps.length - 1 && <span className="w-4 sm:w-8 h-px bg-slate-300" />}
          </li>
        );
      })}
    </ol>
  );
}

function Upload1({ label, hint, value, name, busy, onPick, onClear, accept }) {
  return (
    <div className={`border-2 border-dashed rounded-xl p-4 text-center ${value ? "border-emerald-300 bg-emerald-50" : "border-slate-200 hover:border-slate-300"}`}>
      {value ? (
        <div className="space-y-1">
          <CheckCircle className="w-6 h-6 text-emerald-600 mx-auto" />
          <p className="text-sm font-medium text-emerald-800 truncate">{name || "Uploaded"}</p>
          <button type="button" onClick={onClear} className="text-xs text-red-600 hover:underline">Remove</button>
        </div>
      ) : (
        <label className="cursor-pointer block">
          <input type="file" className="hidden" accept={accept} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
          {busy ? <Loader2 className="w-6 h-6 animate-spin text-slate-500 mx-auto mb-1" /> : <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />}
          <p className="text-sm font-medium text-slate-700">{label}</p>
          <p className="text-xs text-slate-500">{hint}</p>
        </label>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ page */

export default function Apply() {
  const params = new URLSearchParams(window.location.search);
  const initialRole = ROLES[params.get("role")] ? params.get("role") : null;
  const initialType = params.get("type") === "new" ? "new" : params.get("type") === "existing" ? "existing" : "";

  const [role, setRole] = useState(initialRole);
  const [applicantType, setApplicantType] = useState(initialType);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(null); // { access, applications }
  const [loading, setLoading] = useState(true);
  const [journals, setJournals] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState("");
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(null);

  const R = role ? ROLES[role] : null;
  const A = ACCENT[R?.accent || "blue"];

  // Who is signed in, their applications and the journal list.
  useEffect(() => {
    (async () => {
      let u = null;
      try { u = await base44.auth.me(); } catch { u = null; }
      setUser(u);
      if (u) {
        try { setStatus(await callApi("status")); } catch { setStatus(null); }
      }
      try {
        const js = await base44.entities.Journal.list("title", 100);
        setJournals((Array.isArray(js) ? js : js?.items || []).filter((j) => (j.status || "active") === "active"));
      } catch { setJournals([]); }
      setLoading(false);
    })();
  }, []);

  // Fill the form: saved draft first, then a pending application, then the profile.
  useEffect(() => {
    if (!role || loading) return;
    const draft = readDraft(role);
    const pending = status?.applications?.find((a) => a.role === role && (a.status === "pending" || a.status === "under_review"));
    const fromProfile = user ? {
      full_name: user.full_name || "", academic_title: user.academic_title || "", affiliation: user.affiliation || "",
      country: user.country || "", orcid: user.orcid || "", google_scholar_url: user.google_scholar_url || "",
      linkedin_url: user.linkedin_url || "", facebook_url: user.facebook_url || "", x_url: user.x_url || "",
      research_interests: (user.research_interests || []).join(", "),
    } : {};
    const fromApp = pending ? {
      ...pending, research_interests: (pending.research_interests || []).join(", "), journal_ids: pending.journal_ids || [],
      cv_name: pending.cv_url ? "CV on file" : "", credentials_name: pending.credentials_url ? "Document on file" : "",
    } : {};
    const merged = { ...EMPTY };
    for (const src of [fromProfile, fromApp, draft?.form || {}]) {
      for (const [k, v] of Object.entries(src)) if (k in EMPTY && (Array.isArray(v) ? v.length : String(v ?? "").trim())) merged[k] = v;
    }
    setForm(merged);
    if (!applicantType && draft?.applicantType) setApplicantType(draft.applicantType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, loading]);

  // Keep a draft so nothing is lost when signing in or creating an account mid way.
  useEffect(() => {
    if (role && !loading && !done) saveDraft(role, { form, applicantType });
  }, [role, form, applicantType, loading, done]);

  const steps = useMemo(() => {
    const s = user ? [] : ["Your account"];
    s.push("About you", role === "author" ? "Your research" : "Expertise", "Documents", "Review and submit");
    return s;
  }, [user, role]);
  const stepName = steps[step];

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  const pickRole = (id) => {
    setRole(id);
    setStep(0);
    window.history.replaceState(null, "", `${window.location.pathname}?role=${id}${applicantType ? `&type=${applicantType}` : ""}`);
  };

  const goSignIn = (type) => {
    setApplicantType(type);
    saveDraft(role, { form, applicantType: type });
    const back = `${window.location.origin}${window.location.pathname}?role=${role}&type=${type}`;
    base44.auth.redirectToLogin(back);
  };

  const switchAccount = async () => {
    saveDraft(role, { form, applicantType });
    try { await base44.auth.logout(`${window.location.origin}${window.location.pathname}?role=${role}`); } catch { window.location.reload(); }
  };

  const upload = async (field, file) => {
    if (file.size > MAX_FILE) { setErrors((e) => ({ ...e, [field]: "This file is larger than 10 MB. Please upload a smaller PDF." })); return; }
    setUploading(field);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setForm((f) => ({ ...f, [`${field}_url`]: file_url, [`${field}_name`]: file.name }));
      setErrors((e) => ({ ...e, [field]: "" }));
    } catch (e) {
      setErrors((x) => ({ ...x, [field]: `Upload failed: ${errText(e)}` }));
    }
    setUploading("");
  };

  const validate = (name) => {
    const e = {};
    if (name === "About you") {
      if (form.full_name.trim().length < 3) e.full_name = "Please enter your full name";
      if (!form.academic_title.trim()) e.academic_title = "Please enter your title, for example Dr, Professor or Lecturer";
      if (!form.affiliation.trim()) e.affiliation = "Please enter your institution";
      if (!form.country.trim()) e.country = "Please enter your country";
      if (form.orcid && !isValidOrcid(form.orcid)) e.orcid = "ORCID should look like 0000-0002-1825-0097";
    }
    if (name === "Expertise" || name === "Your research") {
      if (!form.research_interests.trim()) e.research_interests = "Add at least one research area";
      if (form.motivation.trim().length < 50) e.motivation = `Please write at least 50 characters (${form.motivation.trim().length} so far)`;
      if (role === "editor" && !form.journal_ids.length) e.journal_ids = "Choose at least one journal";
    }
    if (name === "Documents") {
      if (role === "editor" && !form.cv_url) e.cv = "Editors need to upload a CV";
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const next = () => { if (validate(stepName)) { setStep((s) => Math.min(s + 1, steps.length - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  const back = () => { setStep((s) => Math.max(0, s - 1)); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const submit = async () => {
    for (const s of steps) {
      if (!validate(s)) { setStep(steps.indexOf(s)); return; }
    }
    if (!agree) { setSubmitError("Please confirm the declaration first."); return; }
    setSubmitting(true);
    setSubmitError("");
    try {
      const recentAccount = user?.created_date && Date.now() - new Date(user.created_date).getTime() < 3 * 86400000;
      const r = await callApi("submit", {
        role,
        applicant_type: applicantType || (recentAccount ? "new" : "existing"),
        journal_ids: form.journal_ids,
        form: { ...form, research_interests: form.research_interests },
      });
      clearDraft(role);
      setDone(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setSubmitError(errText(e));
    }
    setSubmitting(false);
  };

  /* ---------------- loading */
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50"><Loader2 className="w-8 h-8 animate-spin text-blue-700" /></div>;
  }

  /* ---------------- success */
  if (done && R) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Card className="max-w-xl w-full shadow-xl border-0">
          <CardContent className="p-8 sm:p-10">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4"><CheckCircle className="w-8 h-8" /></div>
            <h2 className="text-2xl font-bold text-slate-900 text-center mb-2">{done.updated ? "Application updated" : "Application submitted"}</h2>
            <p className="text-slate-600 text-center mb-6">Thank you{form.full_name ? `, ${form.full_name.split(" ")[0]}` : ""}. We have emailed a confirmation to <strong>{user?.email}</strong>.</p>
            <div className="bg-slate-50 rounded-xl p-5 space-y-3 mb-6">
              <p className="font-semibold text-slate-900">What happens next</p>
              {["Our editors review your profile, expertise and documents, usually within 7 to 10 working days.",
                "We email you the decision.",
                `Once approved, your account opens the ${R.label.toLowerCase()} dashboard automatically.`].map((t, i) => (
                <div key={i} className="flex gap-3 text-sm text-slate-700"><span className="w-6 h-6 rounded-full bg-white border border-slate-200 flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>{t}</div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link to={createPageUrl("Dashboard")} className="flex-1"><Button className={`w-full ${A.btn} text-white`}>Track my application <ArrowRight className="w-4 h-4 ml-1" /></Button></Link>
              <Link to={createPageUrl("Profile")} className="flex-1"><Button variant="outline" className="w-full">Complete my profile</Button></Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---------------- choose a role */
  if (!R) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-sky-900 text-white py-14">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <Badge className="bg-amber-500 text-slate-900 mb-4">Join AfriSci Nexus</Badge>
            <h1 className="text-3xl sm:text-4xl font-bold mb-3">Join the African research community</h1>
            <p className="text-lg text-sky-200 max-w-2xl mx-auto">Choose how you would like to take part. Applying takes about five minutes, and you can use your existing account or create a new one.</p>
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-6">
          {ORDER.map((id) => {
            const r = ROLES[id], a = ACCENT[r.accent], Icon = r.icon;
            return (
              <button key={id} type="button" onClick={() => pickRole(id)} className={`text-left rounded-2xl border-2 ${a.soft} p-7 hover:shadow-xl hover:-translate-y-0.5 transition-all`}>
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${a.icon}`}><Icon className="w-7 h-7" /></div>
                <h3 className={`text-xl font-bold ${a.text}`}>Apply as {r.label.toLowerCase()}</h3>
                <p className="text-sm font-medium text-slate-500 mb-3">{r.headline}</p>
                <p className="text-sm text-slate-600 mb-4">{r.description}</p>
                <ul className="space-y-1.5 mb-5">{r.benefits.map((b) => <li key={b} className="flex gap-2 text-sm text-slate-700"><CheckCircle className={`w-4 h-4 mt-0.5 shrink-0 ${a.text}`} />{b}</li>)}</ul>
                <span className={`inline-flex items-center justify-center w-full rounded-md px-4 py-2 text-sm font-semibold text-white ${a.btn}`}>Start application <ArrowRight className="w-4 h-4 ml-1" /></span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const Icon = R.icon;
  const myApps = status?.applications?.filter((a) => a.role === role) || [];
  const pendingApp = myApps.find((a) => a.status === "pending" || a.status === "under_review");
  const access = status?.access || {};
  const alreadyHas = (role === "reviewer" && (access.reviewer_active || access.reviewer_paused))
    || (role === "author" && access.author_approved);
  // Editors may apply again to join further journals, so there is no "already approved" stop for them.

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="bg-gradient-to-r from-blue-900 via-blue-800 to-sky-900 text-white py-10">
        <div className="max-w-3xl mx-auto px-6">
          <button type="button" onClick={() => { setRole(null); window.history.replaceState(null, "", window.location.pathname); }} className="flex items-center gap-1 text-sky-300 hover:text-white mb-4 text-sm"><ArrowLeft className="w-4 h-4" /> Choose a different role</button>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${A.icon}`}><Icon className="w-6 h-6" /></div>
            <div>
              <h1 className="text-2xl font-bold">{R.label} application</h1>
              <p className="text-sky-200 text-sm">{R.headline}. About five minutes; your progress is saved as you go.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {user && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-4 py-3 text-sm">
            <span className="flex items-center gap-2 text-slate-700"><UserCheck className="w-4 h-4 text-emerald-600" />Applying as <strong>{user.email}</strong></span>
            <button type="button" onClick={switchAccount} className="flex items-center gap-1 text-slate-500 hover:text-slate-800"><LogOut className="w-3.5 h-3.5" />Not you? Switch account</button>
          </div>
        )}

        {alreadyHas ? (
          <Card className="border-0 shadow-lg"><CardContent className="p-8 text-center">
            <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-slate-900 mb-2">You are already an approved {R.label.toLowerCase()}</h2>
            <p className="text-slate-600 mb-6">There is nothing more to apply for. Head to your dashboard to get started.</p>
            <Link to={createPageUrl(R.dashboard)}><Button className={`${A.btn} text-white`}>Open my dashboard <ArrowRight className="w-4 h-4 ml-1" /></Button></Link>
          </CardContent></Card>
        ) : (
          <>
            {pendingApp && (
              <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <Clock className="w-5 h-5 shrink-0 mt-0.5" />
                <div><strong>You applied on {new Date(pendingApp.created_date).toLocaleDateString()} and it is being reviewed.</strong> We have loaded your application below; submitting again updates it rather than creating a second one.</div>
              </div>
            )}
            {myApps.some((a) => a.status === "rejected") && !pendingApp && (
              <div className="mb-5 flex gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-slate-500" />
                <div>An earlier application was not approved. You are welcome to apply again with updated details.</div>
              </div>
            )}

            <Stepper steps={steps} current={step} accent={R.accent} />

            <Card className="border-0 shadow-lg">
              <CardContent className="p-6 sm:p-8 space-y-5">

                {/* -------- account choice (signed out only) */}
                {stepName === "Your account" && (
                  <div className="space-y-5">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Do you already have an AfriSci Nexus account?</h2>
                      <p className="text-sm text-slate-600 mt-1">Your application is linked to your account so you can track it and, once approved, use your new dashboard straight away.</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <button type="button" onClick={() => goSignIn("existing")} className={`text-left rounded-xl border-2 p-5 hover:shadow-md transition ${applicantType === "existing" ? `ring-2 ${A.ring} border-transparent` : "border-slate-200"}`}>
                        <UserCheck className="w-8 h-8 text-emerald-600 mb-3" />
                        <div className="font-bold text-slate-900">Yes, I am registered</div>
                        <p className="text-sm text-slate-600 mt-1">Authors, reviewers and members who already use AfriSci Nexus. Sign in and we fill in your details from your profile.</p>
                        <span className="inline-flex items-center mt-4 text-sm font-semibold text-emerald-700">Sign in and continue <ArrowRight className="w-4 h-4 ml-1" /></span>
                      </button>
                      <button type="button" onClick={() => goSignIn("new")} className={`text-left rounded-xl border-2 p-5 hover:shadow-md transition ${applicantType === "new" ? `ring-2 ${A.ring} border-transparent` : "border-slate-200"}`}>
                        <UserPlus className="w-8 h-8 text-blue-700 mb-3" />
                        <div className="font-bold text-slate-900">No, I am new here</div>
                        <p className="text-sm text-slate-600 mt-1">Create a free account in about a minute (choose "Sign up" on the next screen), then you come straight back to this application.</p>
                        <span className="inline-flex items-center mt-4 text-sm font-semibold text-blue-700">Create my account <ArrowRight className="w-4 h-4 ml-1" /></span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" />Use the email address you want our editors to contact you on. Anything you type here is kept on this device until you submit.</p>
                  </div>
                )}

                {/* -------- about you */}
                {stepName === "About you" && (
                  <>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">About you</h2>
                      <p className="text-sm text-slate-600 mt-1">{user && applicantType !== "new" ? "We filled this in from your profile. Please check it is up to date." : "Tell us who you are and where you work."}</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Full name" required error={errors.full_name}><Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} placeholder="Jane Okafor" /></Field>
                      <Field label="Academic title" required error={errors.academic_title}><Input value={form.academic_title} onChange={(e) => set("academic_title", e.target.value)} placeholder="Dr, Professor, Lecturer, PhD candidate" /></Field>
                    </div>
                    <Field label="Institution or organisation" required error={errors.affiliation}><Input value={form.affiliation} onChange={(e) => set("affiliation", e.target.value)} placeholder="University of Nairobi" /></Field>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field label="Country" required error={errors.country}><Input value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="Kenya" /></Field>
                      <Field label="ORCID iD" hint="Strongly recommended. Format 0000-0002-1825-0097" error={errors.orcid}><Input value={form.orcid} onChange={(e) => set("orcid", e.target.value.trim())} placeholder="0000-0000-0000-0000" /></Field>
                    </div>
                    <details className="rounded-lg border border-slate-200 px-4 py-3">
                      <summary className="cursor-pointer text-sm font-medium text-slate-700">Online profiles (optional)</summary>
                      <div className="grid sm:grid-cols-2 gap-4 mt-4">
                        <Field label="Google Scholar"><Input value={form.google_scholar_url} onChange={(e) => set("google_scholar_url", e.target.value)} placeholder="https://scholar.google.com/..." /></Field>
                        <Field label="LinkedIn"><Input value={form.linkedin_url} onChange={(e) => set("linkedin_url", e.target.value)} placeholder="https://linkedin.com/in/..." /></Field>
                        <Field label="X (Twitter)"><Input value={form.x_url} onChange={(e) => set("x_url", e.target.value)} placeholder="https://x.com/..." /></Field>
                        <Field label="Facebook"><Input value={form.facebook_url} onChange={(e) => set("facebook_url", e.target.value)} placeholder="https://facebook.com/..." /></Field>
                      </div>
                    </details>
                  </>
                )}

                {/* -------- expertise */}
                {(stepName === "Expertise" || stepName === "Your research") && (
                  <>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{stepName}</h2>
                      <p className="text-sm text-slate-600 mt-1">{role === "author" ? "Tell us about the research you plan to publish." : "This helps us match you to the right manuscripts and journals."}</p>
                    </div>
                    <Field label="Research areas and keywords" required hint="Separate with commas, for example: malaria, public health, epidemiology" error={errors.research_interests}>
                      <Input value={form.research_interests} onChange={(e) => set("research_interests", e.target.value)} placeholder="Climate change, food security, soil science" />
                    </Field>
                    {R.maxJournals > 0 && (
                      <Field label={R.journalsLabel} required={role === "editor"} error={errors.journal_ids}>
                        <div className="grid sm:grid-cols-2 gap-2 mt-1">
                          {journals.map((j) => {
                            const on = form.journal_ids.includes(j.id);
                            const full = !on && form.journal_ids.length >= R.maxJournals;
                            return (
                              <label key={j.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer ${on ? `${A.soft} border-2` : "border-slate-200"} ${full ? "opacity-50 cursor-not-allowed" : ""}`}>
                                <input type="checkbox" className="accent-blue-700" checked={on} disabled={full}
                                  onChange={(e) => set("journal_ids", e.target.checked ? [...form.journal_ids, j.id] : form.journal_ids.filter((x) => x !== j.id))} />
                                <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" /><span className="truncate">{j.title.replace(/^AfriSci Journal of /, "")}</span>
                              </label>
                            );
                          })}
                        </div>
                      </Field>
                    )}
                    <Field label={role === "author" ? "About your research" : `Why would you like to be a ${R.label.toLowerCase()}?`} required error={errors.motivation}
                      hint={`${form.motivation.trim().length} characters. ${role === "author" ? "A few sentences on your field and planned submissions." : "Mention your experience, for example past reviews, publications or editorial roles."}`}>
                      <textarea value={form.motivation} onChange={(e) => set("motivation", e.target.value)} rows={6}
                        className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        placeholder={role === "author" ? "I research..." : "I have reviewed for... and published on..."} />
                    </Field>
                  </>
                )}

                {/* -------- documents */}
                {stepName === "Documents" && (
                  <>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Documents</h2>
                      <p className="text-sm text-slate-600 mt-1">{role === "editor" ? "A CV is required for editors." : "A CV helps our editors approve you faster. Both are optional."} PDF or Word, up to 10 MB.</p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <Upload1 label={`Upload CV${role === "editor" ? " (required)" : ""}`} hint="PDF, DOC or DOCX" accept=".pdf,.doc,.docx"
                          value={form.cv_url} name={form.cv_name} busy={uploading === "cv"} onPick={(f) => upload("cv", f)} onClear={() => setForm((x) => ({ ...x, cv_url: "", cv_name: "" }))} />
                        {errors.cv && <p className="text-xs text-red-600 mt-1">{errors.cv}</p>}
                      </div>
                      <div>
                        <Upload1 label="Certificates or credentials" hint="PDF or image" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          value={form.credentials_url} name={form.credentials_name} busy={uploading === "credentials"} onPick={(f) => upload("credentials", f)} onClear={() => setForm((x) => ({ ...x, credentials_url: "", credentials_name: "" }))} />
                        {errors.credentials && <p className="text-xs text-red-600 mt-1">{errors.credentials}</p>}
                      </div>
                    </div>
                  </>
                )}

                {/* -------- review */}
                {stepName === "Review and submit" && (
                  <>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">Review and submit</h2>
                      <p className="text-sm text-slate-600 mt-1">Check your details. Use Back to change anything.</p>
                    </div>
                    <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                      {[
                        ["Role", R.label],
                        ["Account", user?.email],
                        ["Name", `${form.academic_title} ${form.full_name}`.trim()],
                        ["Institution", `${form.affiliation}${form.country ? `, ${form.country}` : ""}`],
                        ["ORCID", form.orcid || "Not provided"],
                        ["Research areas", form.research_interests],
                        ...(R.maxJournals ? [["Journals", journals.filter((j) => form.journal_ids.includes(j.id)).map((j) => j.title).join(", ") || "Any"]] : []),
                        ["Motivation", form.motivation.length > 220 ? `${form.motivation.slice(0, 220)}…` : form.motivation],
                        ["Documents", [form.cv_url && "CV", form.credentials_url && "Credentials"].filter(Boolean).join(", ") || "None"],
                      ].map(([k, v]) => (
                        <div key={k} className="grid grid-cols-3 gap-3 px-4 py-2.5"><dt className="text-slate-500">{k}</dt><dd className="col-span-2 text-slate-900 break-words">{v}</dd></div>
                      ))}
                    </dl>
                    <label className="flex items-start gap-3 text-sm text-slate-700">
                      <input type="checkbox" className="mt-1 accent-blue-700" checked={agree} onChange={(e) => { setAgree(e.target.checked); setSubmitError(""); }} />
                      <span>I confirm these details are accurate{role !== "author" ? `, and I agree to follow the COPE ethical guidelines for ${role === "editor" ? "editors" : "peer reviewers"}, including declaring conflicts of interest and keeping manuscripts confidential` : ""}.</span>
                    </label>
                    {submitError && <div className="flex gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-800"><X className="w-4 h-4 mt-0.5 shrink-0" />{submitError}</div>}
                  </>
                )}

                {/* -------- navigation */}
                {stepName !== "Your account" && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <Button type="button" variant="ghost" onClick={back} disabled={step === 0}><ArrowLeft className="w-4 h-4 mr-1" />Back</Button>
                    {stepName === "Review and submit" ? (
                      <Button type="button" className={`${A.btn} text-white px-6`} onClick={submit} disabled={submitting || !!uploading}>
                        {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Submitting…</> : pendingApp ? "Update my application" : "Submit application"}
                      </Button>
                    ) : (
                      <Button type="button" className={`${A.btn} text-white px-6`} onClick={next} disabled={!!uploading}>Continue <ArrowRight className="w-4 h-4 ml-1" /></Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
