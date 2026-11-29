import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Eye, Edit, Clock, CheckCircle, Loader2, ArrowRight } from "lucide-react";

/**
 * Shows the person's reviewer and editor status. Access itself is granted by the editorial team
 * (these fields are locked on the account); approved reviewers can pause or resume reviewing here.
 */
export default function RoleAccessCard({ user, onChanged }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const reviewerApproved = user.reviewer_status === "active" || user.reviewer_application_status === "approved";
  const reviewerPending = !reviewerApproved && user.reviewer_application_status === "pending";
  const editorJournals = Array.isArray(user.editor_roles) ? user.editor_roles.length : 0;
  const editorPending = !editorJournals && user.editor_interest;

  const setAvailable = async (available) => {
    setSaving(true);
    setError("");
    try {
      const res = await base44.functions.invoke("roleApplication", { action: "set_availability", available });
      const data = res?.data ?? res;
      if (data?.error) throw new Error(data.error);
      onChanged?.();
    } catch (e) {
      setError(e?.response?.data?.error || e.message || "Could not update availability");
    }
    setSaving(false);
  };

  const Row = ({ icon: Icon, title, children, action }) => (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl border border-slate-200 bg-white">
      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-slate-900">{title}</div>
        <div className="text-sm text-slate-600 mt-0.5">{children}</div>
      </div>
      {action}
    </div>
  );

  return (
    <Card className="shadow-lg border-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Reviewer &amp; editor roles</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Row
          icon={Eye}
          title={<span className="flex items-center gap-2">Peer reviewer
            {reviewerApproved && <Badge className="bg-emerald-100 text-emerald-800"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>}
            {reviewerPending && <Badge className="bg-amber-100 text-amber-800"><Clock className="w-3 h-3 mr-1" />Application pending</Badge>}
          </span>}
          action={reviewerApproved ? (
            <label className="flex items-center gap-2 text-sm text-slate-700 shrink-0">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <Switch checked={user.reviewer_status === "active"} disabled={saving} onCheckedChange={setAvailable} />
              {user.reviewer_status === "active" ? "Available" : "Paused"}
            </label>
          ) : reviewerPending ? null : (
            <Link to={createPageUrl("Apply?role=reviewer")}><Button size="sm" className="bg-blue-700 hover:bg-blue-800 text-white">Apply <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
          )}
        >
          {reviewerApproved
            ? user.reviewer_status === "active"
              ? "You can receive review invitations. Switch off to pause invitations while you are busy."
              : "Paused: editors will not invite you. Switch on when you are ready to review again."
            : reviewerPending
              ? "Our editors are reviewing your application. We will email you the decision."
              : "Help assess new research in your field and earn reviewer certificates."}
        </Row>

        <Row
          icon={Edit}
          title={<span className="flex items-center gap-2">Editor
            {editorJournals > 0 && <Badge className="bg-emerald-100 text-emerald-800"><CheckCircle className="w-3 h-3 mr-1" />{editorJournals} journal{editorJournals === 1 ? "" : "s"}</Badge>}
            {editorPending && <Badge className="bg-amber-100 text-amber-800"><Clock className="w-3 h-3 mr-1" />Application pending</Badge>}
          </span>}
          action={editorJournals > 0 ? (
            <Link to={createPageUrl("EditorDashboard")}><Button size="sm" variant="outline">Editor dashboard</Button></Link>
          ) : editorPending ? null : (
            <Link to={createPageUrl("Apply?role=editor")}><Button size="sm" className="bg-purple-700 hover:bg-purple-800 text-white">Apply <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
          )}
        >
          {editorJournals > 0
            ? "You are on the editorial team of your assigned journals."
            : editorPending
              ? "Our editors are reviewing your application. We will email you the decision."
              : "Join a journal's editorial board and guide manuscripts through peer review."}
        </Row>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </CardContent>
    </Card>
  );
}
