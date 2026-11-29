// @ts-nocheck
// Author, reviewer and editor applications.
// Access fields on the User record (reviewer_status, editor_roles, ...) are locked against users
// editing their own account, so every change to them goes through here with the service role.
//
// Actions
//   status            signed in: my applications and current access
//   submit            signed in: create or update my application for a role
//   set_availability  signed in approved reviewer: pause or resume reviewing
//   decide            admin: approve or decline, granting access on approval
//   set_access        admin: change a person's reviewer / editor access directly
import { createClientFromRequest } from "npm:@base44/sdk@0.8.63";
import { currentUser, isAdmin, normEmail } from "../../shared/authGuard.ts";
import { safeHttpUrl } from "../../shared/safeUrl.ts";
import { loadSettings, filterAll } from "../../shared/emailServer.ts";
import { sendLogged } from "../../shared/centreMail.ts";

const ROLES = {
  author: { label: "Author", dashboard: "Dashboard" },
  reviewer: { label: "Peer Reviewer", dashboard: "ReviewerDashboard" },
  editor: { label: "Editor", dashboard: "EditorDashboard" },
};
const ORCID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;
const json = (d, status = 200) => Response.json(d, { status });
const clean = (v, n = 300) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const url = (v) => (v ? safeHttpUrl(clean(v, 600)) || "" : "");
const list = (v, n = 20) => (Array.isArray(v) ? v : String(v || "").split(","))
  .map((x) => clean(x, 80)).filter(Boolean).slice(0, n);

function access(u) {
  return {
    reviewer_active: u?.reviewer_status === "active",
    reviewer_paused: u?.reviewer_status === "inactive" && u?.reviewer_application_status === "approved",
    editor_journal_ids: Array.isArray(u?.editor_roles) ? u.editor_roles : [],
    author_approved: u?.author_application_status === "approved" || !!u?.author_registered,
    is_admin: isAdmin(u),
  };
}

async function journalsById(db, ids) {
  const wanted = [...new Set((ids || []).map((x) => clean(x, 40)).filter(Boolean))].slice(0, 12);
  if (!wanted.length) return [];
  const rows = await filterAll(db.Journal, { id: { $in: wanted } }, "title", 50).catch(() => []);
  return rows.map((j) => ({ id: j.id, title: j.title || j.name || "Journal" }));
}

async function userByEmail(db, email) {
  const rows = await filterAll(db.User, { email: normEmail(email) }, "-created_date", 1).catch(() => []);
  return rows[0] || null;
}

export default async function (req) {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const base44 = createClientFromRequest(req);
  const user = await currentUser(base44);
  if (!user) return json({ error: "Please sign in first" }, 401);
  const p = await req.json().catch(() => ({}));
  const db = base44.asServiceRole.entities;
  const site = "https://afriscinexus.com";

  try {
    switch (p.action) {
      case "status": {
        const apps = await filterAll(db.RoleApplication, { applicant_email: normEmail(user.email) }, "-created_date", 20);
        return json({ ok: true, email: user.email, full_name: user.full_name || "", access: access(user), applications: apps });
      }

      case "submit": {
        const role = String(p.role || "");
        if (!ROLES[role]) return json({ error: "Choose a role to apply for" }, 400);
        const f = p.form || {};
        const form = {
          full_name: clean(f.full_name, 120),
          academic_title: clean(f.academic_title, 80),
          affiliation: clean(f.affiliation, 200),
          country: clean(f.country, 80),
          orcid: clean(f.orcid, 19).toUpperCase(),
          google_scholar_url: url(f.google_scholar_url),
          linkedin_url: url(f.linkedin_url),
          facebook_url: url(f.facebook_url),
          x_url: url(f.x_url),
          research_interests: list(f.research_interests),
          motivation: clean(f.motivation, 4000),
          cv_url: url(f.cv_url),
          credentials_url: url(f.credentials_url),
        };
        const missing = [];
        if (form.full_name.length < 3) missing.push("full name");
        if (!form.academic_title) missing.push("academic title");
        if (!form.affiliation) missing.push("institution");
        if (!form.country) missing.push("country");
        if (!form.research_interests.length) missing.push("research interests");
        if (form.motivation.length < 50) missing.push("a motivation of at least 50 characters");
        if (role === "editor" && !form.cv_url) missing.push("your CV");
        if (missing.length) return json({ error: `Please add ${missing.join(", ")}.` }, 400);
        if (form.orcid && !ORCID.test(form.orcid)) return json({ error: "ORCID should look like 0000-0002-1825-0097" }, 400);

        const a = access(user);
        if (role === "reviewer" && (a.reviewer_active || a.reviewer_paused)) return json({ error: "You are already an approved reviewer. Open your reviewer dashboard." }, 409);
        if (role === "author" && a.author_approved) return json({ error: "Your author account is already approved. You can submit manuscripts now." }, 409);

        const journals = role === "author" ? [] : await journalsById(db, p.journal_ids);
        if (role === "editor" && !journals.length) return json({ error: "Choose at least one journal you would like to edit." }, 400);

        const email = normEmail(user.email);
        const existing = (await filterAll(db.RoleApplication, { applicant_email: email, role }, "-created_date", 5))
          .find((x) => x.status === "pending" || x.status === "under_review");
        const record = {
          role, applicant_email: email, ...form,
          journal_ids: journals.map((j) => j.id),
          journal_titles: journals.map((j) => j.title),
          applicant_type: p.applicant_type === "new" ? "new" : "existing",
          status: "pending",
        };
        const app = existing
          ? await db.RoleApplication.update(existing.id, record).then(() => ({ ...existing, ...record }))
          : await db.RoleApplication.create(record);

        // Profile details the applicant entered, plus the locked application flags.
        const profile = {
          full_name: form.full_name, academic_title: form.academic_title, affiliation: form.affiliation, country: form.country,
          research_interests: form.research_interests,
          ...(form.orcid ? { orcid: form.orcid } : {}),
          ...(form.google_scholar_url ? { google_scholar_url: form.google_scholar_url } : {}),
          ...(form.linkedin_url ? { linkedin_url: form.linkedin_url } : {}),
          ...(form.facebook_url ? { facebook_url: form.facebook_url } : {}),
          ...(form.x_url ? { x_url: form.x_url } : {}),
        };
        if (role === "author") profile.author_application_status = "pending";
        if (role === "reviewer") { profile.reviewer_application_status = "pending"; if (user.reviewer_status !== "active") profile.reviewer_status = "pending"; }
        if (role === "editor") { profile.editor_interest = true; profile.editor_application_date = new Date().toISOString().slice(0, 10); }
        await db.User.update(user.id, profile).catch((e) => console.error("profile", e?.message || e));

        if (!existing) {
          const { settings } = await loadSettings(base44);
          const label = ROLES[role].label;
          const journalText = journals.map((j) => j.title).join(", ");
          await sendLogged(db, settings, {
            to: { email, name: form.full_name }, templateKey: "application_received", sentBy: "applications",
            variables: { role_name: label, journal_name: journalText },
          }).catch((e) => console.error("ack", e?.message || e));
          await sendLogged(db, settings, {
            to: { email: settings.from_email, name: "AfriSci Nexus editorial" }, sentBy: "applications",
            subject: `New ${label} application: ${form.full_name}`,
            headerLabel: "New application",
            bodyHtml: `<p>A new <strong>${label}</strong> application has arrived.</p>[box]<p style="margin:0 0 4px;"><strong>Name:</strong> ${esc(form.academic_title)} ${esc(form.full_name)}</p><p style="margin:0 0 4px;"><strong>Email:</strong> ${esc(email)}</p><p style="margin:0 0 4px;"><strong>Institution:</strong> ${esc(form.affiliation)}, ${esc(form.country)}</p><p style="margin:0 0 4px;"><strong>Expertise:</strong> ${esc(form.research_interests.join(", "))}</p>${journalText ? `<p style="margin:0;"><strong>Journals:</strong> ${esc(journalText)}</p>` : ""}[/box][button: Review applications | ${site}/AdminDashboard]`,
            variables: {},
          }).catch((e) => console.error("notify", e?.message || e));
        }
        return json({ ok: true, application: app, updated: !!existing });
      }

      case "set_availability": {
        if (user.reviewer_application_status !== "approved" && user.reviewer_status !== "active") {
          return json({ error: "Only approved reviewers can change availability" }, 403);
        }
        const status = p.available ? "active" : "inactive";
        await db.User.update(user.id, { reviewer_status: status, reviewer_application_status: "approved" });
        return json({ ok: true, reviewer_status: status });
      }

      case "decide": {
        if (!isAdmin(user)) return json({ error: "Only administrators can decide applications" }, 403);
        const app = await db.RoleApplication.get(clean(p.application_id, 40)).catch(() => null);
        if (!app) return json({ error: "Application not found" }, 404);
        const decision = p.decision === "approved" ? "approved" : p.decision === "rejected" ? "rejected" : "";
        if (!decision) return json({ error: "Decision must be approved or rejected" }, 400);
        const applicant = await userByEmail(db, app.applicant_email);
        if (decision === "approved" && !applicant) return json({ error: "This applicant has no account yet, so access cannot be granted." }, 409);

        let journals = [];
        if (decision === "approved" && app.role === "editor") {
          journals = await journalsById(db, p.journal_ids?.length ? p.journal_ids : app.journal_ids);
          if (!journals.length) return json({ error: "Choose the journal(s) this editor will manage." }, 400);
        }
        const patch = {};
        if (app.role === "author") patch.author_application_status = decision;
        if (app.role === "reviewer") {
          patch.reviewer_application_status = decision;
          patch.reviewer_status = decision === "approved" ? "active" : (applicant?.reviewer_status === "active" ? "active" : "inactive");
        }
        if (app.role === "editor" && decision === "approved") {
          patch.editor_roles = [...new Set([...(applicant.editor_roles || []), ...journals.map((j) => j.id)])];
        }
        if (applicant && Object.keys(patch).length) await db.User.update(applicant.id, patch);
        const reason = clean(p.reason, 1000);
        await db.RoleApplication.update(app.id, {
          status: decision, reviewed_date: new Date().toISOString().slice(0, 10),
          admin_notes: [app.admin_notes, reason && `${decision === "approved" ? "Approved" : "Declined"}: ${reason}`].filter(Boolean).join("\n").slice(0, 3000),
          granted_journal_ids: journals.map((j) => j.id),
          decided_by: user.email,
        });

        let email = { ok: false, skipped: true };
        if (p.notify !== false) {
          const { settings } = await loadSettings(base44);
          email = await sendLogged(db, settings, {
            to: { email: app.applicant_email, name: app.full_name },
            templateKey: decision === "approved" ? "application_approved" : "application_declined",
            sentBy: user.email,
            variables: {
              role_name: ROLES[app.role]?.label || app.role,
              journal_name: journals.map((j) => j.title).join(", "),
              dashboard_url: decision === "approved" ? `${site}/${ROLES[app.role]?.dashboard || "Dashboard"}` : "",
              rejection_reason: decision === "rejected" ? reason : "",
            },
          }).catch((e) => ({ ok: false, error: String(e?.message || e) }));
        }
        return json({ ok: true, status: decision, access_granted: decision === "approved", journals, email });
      }

      case "sync_access": {
        // Gives everyone with an approved application the access that approval should have granted
        // (approvals made before access was granted automatically). Editors are listed, since they need journals.
        if (!isAdmin(user)) return json({ error: "Only administrators can do this" }, 403);
        const apps = await filterAll(db.RoleApplication, { status: "approved" }, "-created_date", 500);
        let fixed = 0;
        const editorsWithoutJournals = [];
        for (const app of apps) {
          const u = await userByEmail(db, app.applicant_email);
          if (!u) continue;
          const patch = {};
          if (app.role === "author" && u.author_application_status !== "approved") patch.author_application_status = "approved";
          if (app.role === "reviewer" && u.reviewer_status !== "active" && u.reviewer_status !== "inactive") { patch.reviewer_status = "active"; patch.reviewer_application_status = "approved"; }
          if (app.role === "reviewer" && u.reviewer_application_status !== "approved") patch.reviewer_application_status = "approved";
          if (app.role === "editor") {
            const granted = app.granted_journal_ids || [];
            if (granted.length) patch.editor_roles = [...new Set([...(u.editor_roles || []), ...granted])];
            else if (!(u.editor_roles || []).length && !isAdmin(u)) editorsWithoutJournals.push({ name: app.full_name, email: app.applicant_email });
          }
          if (Object.keys(patch).length) { await db.User.update(u.id, patch); fixed++; }
        }
        return json({ ok: true, fixed, editors_without_journals: editorsWithoutJournals });
      }

      case "set_access": {
        if (!isAdmin(user)) return json({ error: "Only administrators can change access" }, 403);
        const target = await userByEmail(db, p.email);
        if (!target) return json({ error: "No account with that email" }, 404);
        const patch = {};
        if (typeof p.reviewer_active === "boolean") {
          patch.reviewer_status = p.reviewer_active ? "active" : "inactive";
          if (p.reviewer_active) patch.reviewer_application_status = "approved";
        }
        if (Array.isArray(p.editor_journal_ids)) patch.editor_roles = (await journalsById(db, p.editor_journal_ids)).map((j) => j.id);
        if (typeof p.author_approved === "boolean") patch.author_application_status = p.author_approved ? "approved" : "pending";
        await db.User.update(target.id, patch);
        return json({ ok: true, access: access({ ...target, ...patch }) });
      }

      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (err) {
    console.error("roleApplication", err?.message || err);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
