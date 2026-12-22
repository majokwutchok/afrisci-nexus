import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Download, Copy, Check, Linkedin, PenLine, Image as ImageIcon, Palette, ExternalLink, Share2 } from "lucide-react";

const SITE = "https://afriscinexus.com";

// Colours sampled from the AfriSci Nexus logo.
const BRAND_COLORS = [
  { name: "AfriSci Teal", hex: "#1D5F62", role: "Wordmark, headings" },
  { name: "Deep Teal", hex: "#103A3D", role: "Dark backgrounds, banners" },
  { name: "Nexus Gold", hex: "#C3983C", role: "Accents, buttons, orbit" },
  { name: "Light Gold", hex: "#E2BE6E", role: "Highlights on dark" },
  { name: "Ink", hex: "#0F172A", role: "Body text" },
  { name: "Paper", hex: "#FFFDF7", role: "Certificates" },
];

const GROUPS = [
  {
    title: "Logos",
    icon: ImageIcon,
    items: [
      { label: "Full logo", file: "logo.png", note: "Primary logo for light backgrounds: documents, website, print.", bg: "bg-white", fit: "h-28" },
      { label: "Full logo, reversed", file: "logo-reverse.png", note: "White and gold version for dark backgrounds: email headers, newsletter, slides.", bg: "bg-[#103A3D]", fit: "h-28" },
      { label: "Logo mark", file: "logo-mark.png", note: "The continent and orbit on their own: icons, stickers, watermarks.", bg: "bg-white", fit: "h-32" },
      { label: "Logo mark, reversed", file: "logo-mark-reverse.png", note: "Mark for dark backgrounds.", bg: "bg-[#103A3D]", fit: "h-32" },
    ],
  },
  {
    title: "LinkedIn",
    icon: Linkedin,
    items: [
      { label: "LinkedIn banner", file: "linkedin-banner.png", note: "1584 x 396. Company page or profile background. The left edge stays clear for the profile picture.", bg: "bg-slate-100", fit: "w-full", wide: true },
      { label: "LinkedIn page logo", file: "linkedin-logo.png", note: "400 x 400 on white. Company page logo.", bg: "bg-slate-100", fit: "h-40" },
      { label: "LinkedIn profile picture", file: "linkedin-profile.png", note: "400 x 400, deep teal with a gold ring. Shows as a circle.", bg: "bg-slate-100", fit: "h-40 rounded-full" },
    ],
  },
  {
    title: "Social sharing",
    icon: Share2,
    items: [
      { label: "Newsletter share image", file: "../og-subscribe.png", name: "afrisci-newsletter-share.png", note: "1200 x 630. Appears automatically when the subscribe link is shared.", bg: "bg-slate-100", fit: "w-full", wide: true },
    ],
  },
  {
    title: "Signature",
    icon: PenLine,
    items: [
      { label: "Chief Editor signature", file: "signature.png", note: "Transparent background. Used automatically on certificates, letters and email sign offs.", bg: "bg-white", fit: "h-20" },
      { label: "Administration seal", file: "admin-seal.png", note: "Official seal for AfriSci Nexus Administration. Used on APC invoices, receipts and general office emails.", bg: "bg-white", fit: "h-28" },
    ],
  },
];

// Text for the LinkedIn company page (Edit page > Details). House style: no dashes.
const LINKEDIN_TAGLINE = "Open access research from Africa, for the world. 12 peer reviewed journals, permanent DOIs, free to read.";
const LINKEDIN_ABOUT = `AfriSci Nexus is an open access publishing platform that brings research from Africa to a global audience. We publish twelve peer reviewed journals covering medical research and public health, science and technology, artificial intelligence, agriculture and environment, geology and mining, business and economics, education, law and policy, the social sciences, the arts and humanities, and interdisciplinary research.

Every article is free to read worldwide under a CC BY 4.0 licence, receives a permanent DOI registered through Crossref, and is linked to its authors' ORCID records so it can be found, cited and credited.

We support researchers at every step: rigorous peer review with professional editorial support, manuscript formatting and editing services, fee waiver pools for early career researchers, and certified training in research methods, grant writing, publication ethics, AI ethics and peer review.

For universities and research institutes, our institutional partnerships let enrolled authors publish across all twelve journals, with faster review, training cohorts and impact reports that support rankings and funding applications.

Our weekly AfriSci Newsletter shares new African research, AI and emerging reads, calls for papers and publishing tips.

Publish with us, review for us, or join an editorial board: afriscinexus.com`;
const LINKEDIN_SPECIALTIES = [
  "Open Access Publishing", "Peer Review", "African Research", "Academic Journals", "Scholarly Publishing",
  "Research Dissemination", "Crossref DOI Registration", "Public Health Research", "Medical Research", "Agriculture and Environment",
  "Artificial Intelligence Research", "Science and Technology", "Social Sciences", "Law and Policy", "Research Training",
  "Manuscript Editing", "Research Impact", "Institutional Partnerships", "Early Career Researchers", "Research Ethics",
];

function CopyBlock({ label, text, hint }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-100">
        <div className="font-semibold text-sm text-slate-900">{label}{hint && <span className="ml-2 font-normal text-xs text-slate-500">{hint}</span>}</div>
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          {copied ? <><Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />Copied</> : <><Copy className="w-3.5 h-3.5 mr-1" />Copy</>}
        </Button>
      </div>
      <p className="px-4 py-3 text-sm text-slate-700 whitespace-pre-line">{text}</p>
    </div>
  );
}

const USED_IN = [
  ["Certificates of publication", "Logo at the top, your signature above the Chief Editor line, teal and gold frame."],
  ["Training course certificates", "Logo and your signature, Chief Editor, AfriSci Nexus."],
  ["Every Email Centre email", "Reversed logo in the header; your signature above the sign off."],
  ["AfriSci Newsletter", "Reversed logo in the header of every issue."],
  ["Marketing documents", "Logo letterhead and your signature on letters and certificates of recognition."],
  ["Website", "Header and footer logo, browser tab icon, subscribe, unsubscribe and payment pages."],
];

async function download(path, name) {
  try {
    const res = await fetch(path);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch {
    window.open(path, "_blank", "noopener");
  }
}

function AssetCard({ item }) {
  const path = `/brand/${item.file}`.replace("/brand/../", "/");
  const name = item.name || `afrisci-nexus-${item.file}`;
  return (
    <div className={`rounded-xl border border-slate-200 bg-white overflow-hidden ${item.wide ? "md:col-span-2" : ""}`}>
      <div className={`${item.bg} flex items-center justify-center p-5 min-h-[10rem]`}>
        <img src={path} alt={item.label} className={`${item.fit} object-contain max-w-full`} />
      </div>
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900">{item.label}</div>
          <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
        </div>
        <div className="flex gap-1 shrink-0">
          <Button size="sm" variant="outline" onClick={() => window.open(path, "_blank", "noopener")} title="Open full size"><ExternalLink className="w-3.5 h-3.5" /></Button>
          <Button size="sm" className="bg-[#1D5F62] hover:bg-[#103A3D] text-white" onClick={() => download(path, name)}><Download className="w-3.5 h-3.5 mr-1" />PNG</Button>
        </div>
      </div>
    </div>
  );
}

function Swatch({ c }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" onClick={() => { navigator.clipboard?.writeText(c.hex); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:shadow-sm text-left">
      <span className="w-11 h-11 rounded-lg ring-1 ring-slate-200 shrink-0" style={{ background: c.hex }} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-800 text-sm">{c.name}</span>
        <span className="block text-xs text-slate-500">{c.role}</span>
        <span className="block text-xs font-mono text-[#1D5F62]">{c.hex}</span>
      </span>
      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-300" />}
    </button>
  );
}

export default function BrandAssets() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl overflow-hidden" style={{ background: "linear-gradient(110deg,#103A3D,#18525A)" }}>
        <div className="px-6 py-6 flex flex-wrap items-center justify-between gap-4">
          <img src="/brand/logo-reverse.png" alt="AfriSci Nexus" className="h-20 w-auto" />
          <div className="text-right">
            <div className="text-white text-xl font-bold">Brand kit</div>
            <div className="text-sm text-[#E2BE6E]">Logos, signature, LinkedIn and social images, ready to download</div>
          </div>
        </div>
        <div className="h-1.5 bg-[#C3983C]" />
      </div>

      {GROUPS.map((g) => (
        <Card key={g.title} className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-slate-900"><g.icon className="w-5 h-5 text-[#C3983C]" />{g.title}</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-4">
            {g.items.map((it) => <AssetCard key={it.file} item={it} />)}
          </CardContent>
        </Card>
      ))}

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-slate-900"><Linkedin className="w-5 h-5 text-[#C3983C]" />LinkedIn page text</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-slate-500">On LinkedIn, open your company page, choose Edit page, then Details. Paste each part into the matching field.</p>
          <CopyBlock label="Tagline" hint={`${LINKEDIN_TAGLINE.length} of 120 characters`} text={LINKEDIN_TAGLINE} />
          <CopyBlock label="About us (Overview)" hint={`${LINKEDIN_ABOUT.length} of 2,000 characters`} text={LINKEDIN_ABOUT} />
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-100">
              <div className="font-semibold text-sm text-slate-900">Specialties <span className="ml-2 font-normal text-xs text-slate-500">20 of 20, add them one at a time</span></div>
            </div>
            <div className="px-4 py-3 flex flex-wrap gap-2">
              {LINKEDIN_SPECIALTIES.map((t) => (
                <button key={t} type="button" title="Copy" onClick={() => navigator.clipboard?.writeText(t)}
                  className="text-xs px-2.5 py-1 rounded-full border border-[#C3983C]/50 bg-[#FFFBEB] text-[#103A3D] hover:bg-[#FEF3C7]">{t}</button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-slate-900"><Palette className="w-5 h-5 text-[#C3983C]" />Colours</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BRAND_COLORS.map((c) => <Swatch key={c.hex} c={c} />)}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2"><CardTitle className="text-slate-900">Where the logo and signature are used</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {USED_IN.map(([t, d]) => (
            <div key={t} className="flex gap-3 text-sm"><Badge className="bg-[#1D5F62] text-white shrink-0">✓</Badge><div><strong className="text-slate-900">{t}.</strong> <span className="text-slate-600">{d}</span></div></div>
          ))}
          <p className="text-xs text-slate-500 pt-2">Public links to share with designers or partners: {SITE}/brand/logo.png, {SITE}/brand/logo-reverse.png and {SITE}/brand/linkedin-banner.png.</p>
        </CardContent>
      </Card>
    </div>
  );
}
