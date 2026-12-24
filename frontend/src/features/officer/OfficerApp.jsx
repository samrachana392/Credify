import React from 'react';
import { ArrowRight, CircleDollarSign, Landmark, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { AppShell, BusyLabel, DocumentLinks, PageHeader, Status } from '../../components/common.jsx';
import { AssessmentPage } from './AssessmentPage.jsx';

function getAssessmentApplicationId() {
  return window.location.pathname.match(/^\/officer\/assessments\/([^/]+)\/?$/)?.[1] || null;
}

function ReviewReasonDialog({ action, error, busy, onCancel, onSubmit }) {
  const [reason, setReason] = React.useState("");
  const [validationError, setValidationError] = React.useState("");
  function submit(e) {
    e.preventDefault();
    if (!reason.trim()) {
      setValidationError("Enter a reason so the applicant knows what to address.");
      return;
    }
    setValidationError("");
    onSubmit(reason.trim());
  }
  const subject = action.type === "kyc" ? "KYC" : action.type === "profile" ? "financial profile" : "application";
  const actionLabel = action.status === "Rejected" ? `Reject ${subject}` : `Request correction · ${subject}`;
  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4">
    <form role="dialog" aria-modal="true" aria-labelledby="review-reason-title" onSubmit={submit} className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
      <div className="flex items-start justify-between"><div><h2 id="review-reason-title" className="text-lg font-semibold text-navy">{actionLabel}</h2><p className="mt-1 text-sm text-slate-500">This reason will be shown to the applicant in their review status.</p></div><button type="button" disabled={busy} onClick={onCancel} aria-label="Close dialog" className="rounded-md p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-50"><X size={18} /></button></div>
      <label className="mt-5 block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Reason <span className="text-red-600">*</span></span><textarea autoFocus required value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={1000} placeholder="Clearly explain what needs to be corrected..." className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500" /></label>
      {(validationError || error) && <p role="alert" className="mt-2 text-sm text-red-700">{validationError || error}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} onClick={onCancel} className="h-10 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 disabled:opacity-50">Cancel</button><button disabled={busy} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={busy} idle={actionLabel} loading="Saving review..." /></button></div>
    </form>
  </div>;
}

function DetailGrid({ items }) {
  return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
    {items.filter(([, value]) => value !== null && value !== undefined && value !== "").map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-800">{value}</dd></div>)}
  </dl>;
}

function FinancialProfileDetails({ data, onClose, onReview, onPreview, previewingId, reviewingKey }) {
  const profile = data.profile;
  const applicant = data.kyc;
  const actionsAvailable = ["Submitted", "Under Review", "Needs Correction"].includes(profile.status);
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="profile-detail-title" className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-[#F7F9FC] shadow-2xl">
      <header className="flex items-start justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
        <div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Financial profile review</p><h2 id="profile-detail-title" className="mt-1 text-xl font-semibold text-navy">{applicant?.full_name || `Applicant ${profile.user_id.slice(0, 8)}`}</h2><div className="mt-2 flex items-center gap-2"><Status value={profile.status} /><span className="text-xs text-slate-500">Profile version {profile.version || 1}</span></div></div>
        <button onClick={onClose} aria-label="Close profile details" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <div className="overflow-y-auto p-4 sm:p-6">
        {profile.correction_reason && <div className="mb-4 rounded-md border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800"><strong>Previous review note:</strong> {profile.correction_reason}</div>}
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-navy">Applicant & identity</h3>
            <DetailGrid items={[
              ["Full name", applicant?.full_name], ["Date of birth", applicant?.date_of_birth],
              ["Phone", applicant?.phone], ["District", applicant?.district],
              ["Address", applicant?.address], ["Citizenship number", applicant?.citizenship_number],
              ["KYC status", applicant?.status],
            ]} />
            <div className="mt-4 border-t border-slate-100 pt-4"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Identity documents</h4>
              {data.identity_documents.length ? <DocumentLinks documents={data.identity_documents} onPreview={onPreview} previewingId={previewingId} /> : <p className="text-sm text-slate-500">No identity documents on file.</p>}
            </div>
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-navy">Employment & financial position</h3>
            <DetailGrid items={[
              ["Employment type", profile.employment_type], ["Occupation", profile.occupation],
              ["Business / employer", profile.business_or_employer_name], ["Income pattern", profile.income_pattern],
              ["Income history", `${profile.income_history_months} months`],
              ["Average monthly income", `NPR ${Number(profile.average_monthly_income).toLocaleString()}`],
              ["Household expenses", `NPR ${Number(profile.monthly_household_expenses).toLocaleString()}`],
              ["Loan installments", `NPR ${Number(profile.existing_monthly_loan_installments).toLocaleString()}`],
              ["Savings balance", `NPR ${Number(profile.savings_balance).toLocaleString()}`],
              ["Dependents", profile.number_of_dependents],
              ["Income stability", profile.income_stability_description],
            ]} />
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-navy">Declared income sources <span className="ml-1 font-normal text-slate-500">({data.sources.length})</span></h3>
            {data.sources.length ? <div className="divide-y divide-slate-100">{data.sources.map((source) => <div key={source.id} className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-medium text-slate-800">{source.source_type}</p><p className="mt-0.5 text-xs text-slate-500">{source.description || "No description"}</p><p className="mt-1 text-xs capitalize text-slate-500">{source.frequency} · {source.active ? "Active" : "Inactive"}</p></div><p className="text-sm font-semibold text-navy">NPR {Number(source.estimated_amount).toLocaleString()} <span className="font-normal text-slate-500">/ {source.amount_period}</span></p></div>)}</div> : <p className="text-sm text-slate-500">No income sources declared.</p>}
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-navy">Assets & property <span className="ml-1 font-normal text-slate-500">({data.assets.length})</span></h3>
            {data.assets.length ? <div className="space-y-4">{data.assets.map((asset) => <div key={asset.id} className="rounded-md border border-slate-100 p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-medium capitalize text-slate-800">{asset.asset_type === "land" ? "Land / property" : asset.asset_type} · {asset.ownership_status}</p><p className="mt-1 text-xs text-slate-500">{asset.location}{asset.property_identifier ? ` · Ref: ${asset.property_identifier}` : ""}</p></div><p className="text-sm font-semibold text-navy">NPR {Number(asset.estimated_market_value).toLocaleString()}</p></div><p className="mt-2 text-xs text-slate-600">{asset.already_pledged ? `Already pledged${asset.pledged_details ? ` · ${asset.pledged_details}` : ""}` : "No existing pledge declared"}</p>{asset.description && <p className="mt-2 text-sm text-slate-600">{asset.description}</p>}{asset.documents?.length > 0 && <div className="mt-3 border-t border-slate-100 pt-3"><DocumentLinks documents={asset.documents} onPreview={onPreview} previewingId={previewingId} /></div>}</div>)}</div> : <p className="text-sm text-slate-500">No assets declared.</p>}
          </section>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-navy">Supporting financial documents <span className="ml-1 font-normal text-slate-500">({data.documents.length})</span></h3>
            {data.documents.length ? <DocumentLinks documents={data.documents} onPreview={onPreview} previewingId={previewingId} /> : <p className="text-sm text-slate-500">No supporting financial documents uploaded.</p>}
          </section>
        </div>
      </div>
      {actionsAvailable && <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
        <button disabled={Boolean(reviewingKey)} onClick={() => onReview("Needs Correction")} className="h-10 rounded-md border border-orange-200 px-4 text-sm font-medium text-orange-700 disabled:opacity-50">Request correction</button>
        <button disabled={Boolean(reviewingKey)} onClick={() => onReview("Rejected")} className="h-10 rounded-md border border-red-200 px-4 text-sm font-medium text-red-700 disabled:opacity-50">Reject</button>
        <button disabled={Boolean(reviewingKey)} onClick={() => onReview("Verified")} className="inline-flex h-10 items-center rounded-md bg-emerald-700 px-4 text-sm font-medium text-white disabled:opacity-50"><BusyLabel busy={reviewingKey === `profile-${profile.id}`} idle="Verify profile" loading="Verifying..." /></button>
      </footer>}
    </section>
  </div>;
}



function ApplicationDetails({ data, onClose, onPreview, previewingId, onStartAssessment, onOpenAssessment, startingAssessment, assessmentError }) {
  const application = data.application;
  const snapshot = data.snapshot;
  const profile = snapshot.financial_profile || {};
  const assessment = data.assessment;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="application-detail-title" className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-[#F7F9FC] shadow-2xl">
      <header className="flex items-start justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
        <div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Financing request · {application.id.slice(0, 8)}</p><h2 id="application-detail-title" className="mt-1 text-xl font-semibold text-navy">{data.kyc?.full_name || `Applicant ${application.user_id.slice(0, 8)}`}</h2><div className="mt-2"><Status value={application.status} /></div></div>
        <button onClick={onClose} aria-label="Close application details" className="rounded-md p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </header>
      <div className="overflow-y-auto p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[["Requested amount", `NPR ${Number(application.requested_amount).toLocaleString()}`], ["Purpose", application.financing_purpose], ["Requested tenure", `${application.requested_tenure_months} months`]].map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-base font-semibold text-navy">{value}</p></div>)}
        </div>
        {application.additional_information && <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold text-navy">Applicant’s additional information</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{application.additional_information}</p></div>}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-5"><h3 className="mb-4 text-sm font-semibold text-navy">Applicant & KYC</h3><DetailGrid items={[
            ["Name", data.kyc?.full_name], ["Date of birth", data.kyc?.date_of_birth], ["Phone", data.kyc?.phone],
            ["District", data.kyc?.district], ["Address", data.kyc?.address],
            ["Citizenship number", data.kyc?.citizenship_number], ["KYC status", data.kyc?.status],
          ]} /><div className="mt-4 border-t border-slate-100 pt-4"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Identity evidence</h4>{data.identity_documents?.length ? <DocumentLinks documents={data.identity_documents} onPreview={onPreview} previewingId={previewingId} /> : <p className="text-sm text-slate-500">No identity evidence on file.</p>}</div></section>
          <section className="rounded-lg border border-slate-200 bg-white p-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-navy">Financial snapshot</h3><span className="text-xs text-slate-500">Version {snapshot.financial_profile_version} · {new Date(snapshot.snapshot_created_at).toLocaleString()}</span></div><DetailGrid items={[
            ["Employment type", profile.employment_type], ["Occupation", profile.occupation],
            ["Business / employer", profile.business_or_employer_name], ["Income pattern", profile.income_pattern],
            ["Income history", `${profile.income_history_months ?? "—"} months`],
            ["Average monthly income", `NPR ${Number(profile.average_monthly_income || 0).toLocaleString()}`],
            ["Household expenses", `NPR ${Number(profile.monthly_household_expenses || 0).toLocaleString()}`],
            ["Loan installments", `NPR ${Number(profile.existing_monthly_loan_installments || 0).toLocaleString()}`],
            ["Savings balance", `NPR ${Number(profile.savings_balance || 0).toLocaleString()}`],
            ["Dependents", profile.number_of_dependents], ["Income stability", profile.income_stability_description],
          ]} /></section>
          <section className="rounded-lg border border-slate-200 bg-white p-5"><h3 className="mb-4 text-sm font-semibold text-navy">Snapshot income sources ({snapshot.income_sources?.length || 0})</h3>{snapshot.income_sources?.length ? <div className="divide-y divide-slate-100">{snapshot.income_sources.map((source) => <div key={source.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0"><div><p className="text-sm font-medium text-slate-800">{source.source_type}</p><p className="text-xs text-slate-500">{source.description || source.frequency}</p></div><p className="text-sm font-semibold text-navy">NPR {Number(source.estimated_amount).toLocaleString()} / {source.amount_period}</p></div>)}</div> : <p className="text-sm text-slate-500">No source records in this snapshot.</p>}</section>
          <section className="rounded-lg border border-slate-200 bg-white p-5"><h3 className="mb-4 text-sm font-semibold text-navy">Assets & collateral ({snapshot.financial_assets?.length || 0})</h3>{snapshot.financial_assets?.length ? <div className="space-y-3">{snapshot.financial_assets.map((asset) => <div key={asset.id} className="rounded-md border border-slate-100 p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-medium capitalize text-slate-800">{asset.asset_type === "land" ? "Land / property" : asset.asset_type} · {asset.ownership_status}</p><p className="mt-1 text-xs text-slate-500">{asset.location}{asset.property_identifier ? ` · Ref: ${asset.property_identifier}` : ""}</p></div><div className="text-right"><p className="text-sm font-semibold text-navy">NPR {Number(asset.estimated_market_value).toLocaleString()}</p>{asset.offered_as_collateral && <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">Offered as security</span>}</div></div><p className="mt-2 text-xs text-slate-600">{asset.already_pledged ? `Already pledged${asset.pledged_details ? ` · ${asset.pledged_details}` : ""}` : "No existing pledge declared"}</p>{asset.documents?.length > 0 && <div className="mt-3 border-t border-slate-100 pt-3"><DocumentLinks documents={asset.documents} onPreview={onPreview} previewingId={previewingId} /></div>}</div>)}</div> : <p className="text-sm text-slate-500">No assets included in this financial snapshot.</p>}</section>
          <section className="rounded-lg border border-slate-200 bg-white p-5"><h3 className="mb-4 text-sm font-semibold text-navy">Snapshot financial documents ({snapshot.financial_documents?.length || 0})</h3>{snapshot.financial_documents?.length ? <DocumentLinks documents={snapshot.financial_documents} onPreview={onPreview} previewingId={previewingId} /> : <p className="text-sm text-slate-500">No financial documents were included in this snapshot.</p>}</section>
        </div>
        <section className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><p className="text-sm font-semibold text-blue-950">Agentic assessment</p><p className="mt-1 text-xs text-blue-800">Run document, income, credit-indicator, compliance, and decision-support agents. The bank officer retains the lending decision.</p></div>
            <button type="button" onClick={onStartAssessment} disabled={startingAssessment || assessment?.status === "running"} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={startingAssessment || assessment?.status === "running"} idle={assessment ? "Run assessment again" : "Start assessment"} loading="Agents running..." /></button>
          </div>
          {assessmentError && <p role="alert" className="mt-3 text-sm text-red-700">{assessmentError}</p>}
          {assessment && <div className="mt-4 border-t border-blue-200 pt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-blue-900">Assessment status: {assessment.status.replaceAll("_", " ")}</p>
            {assessment.status === "running" && <p className="mt-2 text-sm text-blue-800">Agents are running. Progress and completion are also logged in the backend terminal.</p>}
            {assessment.error_summary && <p role="alert" className="mt-2 text-sm text-red-700">{assessment.error_summary}</p>}
            <button type="button" onClick={onOpenAssessment} className="mt-3 text-sm font-medium text-blue-700">Open assessment page<ArrowRight size={14} className="ml-1 inline" /></button>
          </div>}
        </section>
      </div>
    </section>
  </div>;
}

export function OfficerApp({ user, signOut }) {
  const [assessmentApplicationId, setAssessmentApplicationId] = React.useState(getAssessmentApplicationId);
  const [active, setActive] = React.useState(() => getAssessmentApplicationId() ? "applications" : "kyc");
  const [kyc, setKyc] = React.useState([]);
  const [profiles, setProfiles] = React.useState([]);
  const [applications, setApplications] = React.useState([]);
  const [selectedApp, setSelectedApp] = React.useState(null);
  const [selectedProfile, setSelectedProfile] = React.useState(null);
  const [reviewTarget, setReviewTarget] = React.useState(null);
  const [reviewingKey, setReviewingKey] = React.useState(null);
  const [reviewError, setReviewError] = React.useState("");
  const [openingApplication, setOpeningApplication] = React.useState(null);
  const [openingProfile, setOpeningProfile] = React.useState(null);
  const [previewingId, setPreviewingId] = React.useState(null);
  const [actionError, setActionError] = React.useState("");
  const [assessmentStarting, setAssessmentStarting] = React.useState(false);
  const [assessmentError, setAssessmentError] = React.useState("");
  const [listError, setListError] = React.useState("");
  const [listLoading, setListLoading] = React.useState(true);
  const nav = [
    { id: "kyc", label: "KYC review", icon: ShieldCheck },
    { id: "profiles", label: "Financial profiles", icon: CircleDollarSign },
    { id: "applications", label: "Financing requests", icon: Landmark },
  ];
  React.useEffect(() => {
    const handlePopState = () => {
      const applicationId = getAssessmentApplicationId();
      setAssessmentApplicationId(applicationId);
      if (!applicationId) setSelectedApp(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigateAssessment(applicationId) {
    window.history.pushState({}, "", `/officer/assessments/${encodeURIComponent(applicationId)}`);
    setActive("applications");
    setAssessmentApplicationId(applicationId);
  }

  function navigateDashboard(tab = "applications") {
    if (assessmentApplicationId) window.history.pushState({}, "", "/");
    setAssessmentApplicationId(null);
    setSelectedApp(null);
    setActive(tab);
  }

  const refresh = async () => {
    try {
      const [k, p, a] = await Promise.all([
        api.get("/api/officer/kyc"), api.get("/api/officer/financial-profiles"), api.get("/api/officer/applications")
      ]);
      setKyc(k.data); setProfiles(p.data); setApplications(a.data); setListError("");
    } catch (error) {
      setListError(error.response?.data?.detail || error.message || "Unable to load the review queue.");
    } finally { setListLoading(false); }
  };
  React.useEffect(() => { if (!assessmentApplicationId) refresh(); }, [assessmentApplicationId]);

  async function submitReview(target, reason) {
    if (!target || reviewingKey) return;
    const key = `${target.type}-${target.id}`;
    setReviewingKey(key); setReviewError(""); setActionError("");
    try {
      const route = target.type === "kyc"
        ? `/api/officer/kyc/${target.id}/review`
        : `/api/officer/financial-profiles/${target.id}/review`;
      const { data } = await api.post(route, { status: target.status, correction_reason: reason || null });
      if (target.type === "profile") setSelectedProfile((current) => current ? { ...current, profile: { ...current.profile, ...data } } : current);
      setReviewTarget(null);
      await refresh();
    } catch (error) {
      const message = error.response?.data?.detail || error.message || "Unable to save this review.";
      if (target.status === "Needs Correction" || target.status === "Rejected") setReviewError(message);
      else setActionError(message);
    } finally { setReviewingKey(null); }
  }
  function requestReview(type, id, status) {
    const target = { type, id, status };
    if (status === "Needs Correction" || status === "Rejected") {
      setReviewError("");
      setReviewTarget(target);
    } else {
      submitReview(target);
    }
  }

  async function openProfile(id) {
    if (openingProfile) return;
    setOpeningProfile(id); setActionError("");
    try {
      const { data } = await api.get(`/api/officer/financial-profiles/${id}`);
      setSelectedProfile(data);
    } catch (error) { setActionError(error.response?.data?.detail || error.message || "Unable to open the financial profile."); }
    finally { setOpeningProfile(null); }
  }

  async function openApplication(id) {
    if (openingApplication) return;
    setOpeningApplication(id); setActionError("");
    try {
      const { data } = await api.get(`/api/officer/applications/${id}`);
      setSelectedApp(data);
    } catch (error) { setActionError(error.response?.data?.detail || error.message || "Unable to open the financing request."); }
    finally { setOpeningApplication(null); }
  }

  async function startAssessment() {
    const applicationId = selectedApp?.application?.id;
    if (!applicationId || assessmentStarting || selectedApp?.assessment?.status === "running") return;
    setAssessmentStarting(true);
    setAssessmentError("");
    try {
      const { data } = await api.post(`/api/officer/applications/${applicationId}/assessment`);
      setSelectedApp((current) => current ? { ...current, assessment: data } : current);
      navigateAssessment(applicationId);
    } catch (error) {
      setAssessmentError(error.response?.data?.detail || error.message || "Unable to start the assessment.");
    } finally {
      setAssessmentStarting(false);
    }
  }

  React.useEffect(() => {
    const applicationId = selectedApp?.application?.id;
    if (assessmentApplicationId || !applicationId || selectedApp.assessment?.status !== "running") return undefined;
    let active = true;
    const pollAssessment = async () => {
      try {
        const { data } = await api.get(`/api/officer/applications/${applicationId}/assessment`);
        if (active && data) setSelectedApp((current) => current ? { ...current, assessment: data } : current);
      } catch (error) {
        if (active) setAssessmentError(error.response?.data?.detail || error.message || "Unable to refresh assessment status.");
      }
    };
    const interval = window.setInterval(pollAssessment, 1500);
    pollAssessment();
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [assessmentApplicationId, selectedApp?.application?.id, selectedApp?.assessment?.status]);

  async function previewDocument(id) {
    if (previewingId) return;
    setPreviewingId(id); setActionError("");
    try {
      const { data } = await api.post(`/api/documents/${id}/signed-url`);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (error) { setActionError(error.response?.data?.detail || error.message || "Unable to open this document."); }
    finally { setPreviewingId(null); }
  }

  let content;
  if (active === "profiles") content = <>
    <PageHeader title="Financial profiles" subtitle="Review the complete declared financial picture before verification." action={<button onClick={refresh} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-sm text-slate-700"><RefreshCw size={14} className="mr-2" />Refresh queue</button>} />
    {listError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{listError}</div>}
    {actionError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {listLoading ? <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" />Loading financial profiles...</div> : profiles.length === 0 ? <div className="p-10 text-center"><div className="text-sm font-medium text-navy">No financial profiles to review</div><p className="mt-1 text-sm text-slate-500">Submitted applicant profiles will appear here.</p></div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Applicant ID</th><th className="px-5 py-3">Occupation</th><th className="px-5 py-3">Income pattern</th><th className="px-5 py-3">Monthly income</th><th className="px-5 py-3">Status</th><th></th></tr></thead><tbody>{profiles.map((profile) => <tr key={profile.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"><td className="px-5 py-4 font-medium text-navy">{profile.user_id.slice(0, 8)}</td><td className="px-5 py-4">{profile.occupation}</td><td className="px-5 py-4 capitalize">{profile.income_pattern}</td><td className="px-5 py-4">NPR {Number(profile.average_monthly_income).toLocaleString()}</td><td className="px-5 py-4"><Status value={profile.status} /></td><td className="px-5 py-4 text-right"><button disabled={Boolean(openingProfile)} onClick={() => openProfile(profile.id)} className="inline-flex items-center font-medium text-blue-700 disabled:opacity-50">{openingProfile === profile.id ? <><Loader2 size={14} className="mr-1 animate-spin" />Opening</> : <>Review details<ArrowRight size={14} className="ml-1" /></>}</button></td></tr>)}</tbody></table>}
    </div>
  </>;
  else if (active === "applications") content = <>
    <PageHeader title="Financing requests" subtitle="Review applicant context and the immutable financial snapshot." action={<button onClick={refresh} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-sm text-slate-700"><RefreshCw size={14} className="mr-2" />Refresh queue</button>} />
    {listError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{listError}</div>}
    {actionError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {listLoading ? <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" />Loading financing requests...</div> : applications.length === 0 ? <div className="p-10 text-center"><div className="text-sm font-medium text-navy">No financing requests yet</div><p className="mt-1 text-sm text-slate-500">Requests become available after an applicant’s KYC and financial profile are verified.</p></div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Applicant</th><th className="px-5 py-3">Requested amount</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">Tenure</th><th className="px-5 py-3">Status</th><th></th></tr></thead><tbody>{applications.map((application) => <tr key={application.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"><td className="px-5 py-4 font-medium text-navy">{application.user_id.slice(0, 8)}</td><td className="px-5 py-4">NPR {Number(application.requested_amount).toLocaleString()}</td><td className="px-5 py-4">{application.financing_purpose}</td><td className="px-5 py-4">{application.requested_tenure_months} months</td><td className="px-5 py-4"><Status value={application.status} /></td><td className="px-5 py-4 text-right"><button disabled={Boolean(openingApplication)} onClick={() => openApplication(application.id)} className="inline-flex items-center font-medium text-blue-700 disabled:opacity-50">{openingApplication === application.id ? <><Loader2 size={14} className="mr-1 animate-spin" />Opening</> : <>Review request<ArrowRight size={14} className="ml-1" /></>}</button></td></tr>)}</tbody></table>}
    </div>
  </>;
  else content = <>
    <PageHeader title="KYC review" subtitle="Review identity details and citizenship evidence" />
    {listError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{listError}</div>}
    {actionError && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {listLoading ? <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" />Loading KYC submissions...</div> : kyc.length === 0 ? <div className="p-10 text-center"><div className="text-sm font-medium text-navy">No KYC submissions to review</div><p className="mt-1 text-sm text-slate-500">Applicant identity submissions will appear here.</p></div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Applicant</th><th className="px-5 py-3">District</th><th className="px-5 py-3">Citizenship</th><th className="px-5 py-3">Status</th><th></th></tr></thead><tbody>{kyc.map((item) => <tr key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"><td className="px-5 py-4"><div className="font-medium text-navy">{item.full_name}</div><div className="mt-0.5 text-xs text-slate-500">{item.phone}</div></td><td className="px-5 py-4">{item.district}</td><td className="px-5 py-4">{item.citizenship_number}</td><td className="px-5 py-4"><Status value={item.status} /></td><td className="px-5 py-4 text-right">{["Submitted", "Under Review", "Needs Correction"].includes(item.status) && <div className="flex justify-end gap-2"><button disabled={Boolean(reviewingKey)} onClick={() => requestReview("kyc", item.user_id, "Verified")} className="rounded-md border border-emerald-200 px-2 py-1.5 text-xs font-medium text-emerald-700 disabled:opacity-50"><BusyLabel busy={reviewingKey === `kyc-${item.user_id}`} idle="Verify" loading="Verifying..." /></button><button disabled={Boolean(reviewingKey)} onClick={() => requestReview("kyc", item.user_id, "Needs Correction")} className="rounded-md border border-orange-200 px-2 py-1.5 text-xs font-medium text-orange-700 disabled:opacity-50">Request correction</button><button disabled={Boolean(reviewingKey)} onClick={() => requestReview("kyc", item.user_id, "Rejected")} className="rounded-md border border-red-200 px-2 py-1.5 text-xs font-medium text-red-700 disabled:opacity-50">Reject</button></div>}</td></tr>)}</tbody></table>}
    </div>
  </>;

  if (assessmentApplicationId) {
    return <AssessmentPage
      applicationId={assessmentApplicationId}
      user={user}
      signOut={signOut}
      nav={nav}
      onNavigateDashboard={navigateDashboard}
    />;
  }

  return <AppShell role="bank_officer" user={user} signOut={signOut} active={active} setActive={setActive} nav={nav}>
    {content}
    {selectedProfile && <FinancialProfileDetails data={selectedProfile} onClose={() => setSelectedProfile(null)} onReview={(status) => requestReview("profile", selectedProfile.profile.id, status)} onPreview={previewDocument} previewingId={previewingId} reviewingKey={reviewingKey} />}
    {selectedApp && <ApplicationDetails data={selectedApp} onClose={() => setSelectedApp(null)} onPreview={previewDocument} previewingId={previewingId} onStartAssessment={startAssessment} onOpenAssessment={() => navigateAssessment(selectedApp.application.id)} startingAssessment={assessmentStarting} assessmentError={assessmentError} />}
    {reviewTarget && <ReviewReasonDialog action={reviewTarget} error={reviewError} busy={reviewingKey === `${reviewTarget.type}-${reviewTarget.id}`} onCancel={() => { setReviewTarget(null); setReviewError(""); }} onSubmit={(reason) => submitReview(reviewTarget, reason)} />}
  </AppShell>;
}
