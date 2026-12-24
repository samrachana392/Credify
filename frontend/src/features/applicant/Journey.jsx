import React from 'react';
import { ArrowRight, Check, ChevronRight, CircleDollarSign, Clock3, Landmark, RefreshCw, ShieldCheck, Upload } from 'lucide-react';
import { PageHeader, Status } from '../../components/common.jsx';
export function journeySteps(kyc, financial, documents, assets, applications) {
  const identityComplete = ["Submitted", "Under Review", "Verified"].includes(kyc?.status);
  const profileComplete = Boolean(financial?.profile);
  const sourcesComplete = (financial?.sources || []).length > 0;
  const reviewComplete = ["Submitted", "Under Review", "Verified"].includes(financial?.status);
  const documentsComplete = (documents?.financial || []).length > 0;
  const assetsComplete = (assets || []).length > 0;
  return [
    { id: "kyc", label: "Identity", complete: identityComplete, status: kyc?.status || "Not Submitted" },
    { id: "profile", label: "Financial profile", complete: profileComplete, status: profileComplete ? "Saved" : "Not Started" },
    { id: "sources", label: "Income sources", complete: sourcesComplete, status: sourcesComplete ? `${financial.sources.length} added` : "Not Started" },
    { id: "assets", label: "Assets & property", complete: assetsComplete, optional: true, status: assetsComplete ? `${assets.length} declared` : "Optional" },
    { id: "documents", label: "Evidence", complete: documentsComplete, optional: true, status: documentsComplete ? `${documents.financial.length} uploaded` : "Optional" },
    { id: "review", label: "Review & submit", complete: reviewComplete, status: financial?.status || "Draft" },
    { id: "application", label: "Financing request", complete: applications.length > 0, status: applications.length ? `${applications.length} submitted` : "Locked until verified" },
  ];
}

export function currentJourneyStep(kyc, financial, applications) {
  if (!kyc?.status || ["Not Submitted", "Needs Correction", "Rejected"].includes(kyc.status)) return "kyc";
  if (!financial?.profile || financial.status === "Needs Correction") return "profile";
  if (!financial.sources?.length) return "sources";
  if (financial.status === "Draft") return "review";
  if (["Submitted", "Under Review"].includes(financial.status)) return "review";
  if (financial.status === "Verified" && kyc.status !== "Verified") return "kyc";
  if (financial.status === "Verified" && kyc.status === "Verified" && !applications.length) return "application";
  return applications.length ? "application" : "overview";
}

export function ApplicantStepper({ kyc, financial, documents, assets, applications, active, setActive, onRefresh, refreshing }) {
  const steps = journeySteps(kyc, financial, documents, assets, applications);
  const current = currentJourneyStep(kyc, financial, applications);
  const requiredSteps = steps.filter((step) => !step.optional && step.id !== "application");
  const completeCount = requiredSteps.filter((step) => step.complete).length;
  return <section aria-label="Application progress" className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-4 shadow-sm shadow-slate-900/[0.02] sm:px-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-sm font-semibold text-navy">Your application journey</h2><p className="mt-0.5 text-xs text-slate-500">Complete each step in order. You can save and return at any time.</p></div>
      <div className="flex items-center gap-3"><span className="text-xs font-medium text-slate-500">{completeCount} of {requiredSteps.length} preparation steps complete</span><button type="button" onClick={onRefresh} disabled={refreshing} className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 disabled:opacity-50"><RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />Refresh status</button></div>
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
      {steps.map((step, index) => {
        const selected = active === step.id || (active === "overview" && current === step.id);
        const isCurrent = current === step.id;
        return <button key={step.id} onClick={() => setActive(step.id)} className={`group flex min-w-0 items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${selected ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-slate-50"}`}>
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${step.complete ? "bg-emerald-100 text-emerald-700" : isCurrent ? "bg-navy text-white" : "bg-slate-100 text-slate-500"}`}>
            {step.complete ? <Check size={14} /> : index + 1}
          </span>
          <span className="min-w-0"><span className={`block truncate text-xs font-medium ${selected ? "text-navy" : "text-slate-700"}`}>{step.label}</span>
            <span className="block truncate text-[11px] text-slate-500">{step.optional && !step.complete ? "Optional" : isCurrent && !step.complete ? "Next step" : step.complete ? "Complete" : step.status}</span>
          </span>
        </button>;
      })}
    </div>
  </section>;
}

export function Overview({ kyc, financial, documents, assets, applications, setActive }) {
  const nextStep = currentJourneyStep(kyc, financial, applications);
  const step = journeySteps(kyc, financial, documents, assets, applications).find((item) => item.id === nextStep);
  const labels = {
    kyc: ["Complete your identity details", "Verify your identity so your bank can review your application."],
    profile: ["Build your financial profile", "Tell us about your work, income pattern, and household finances."],
    sources: ["Add your income sources", "Include every income stream, even if it is seasonal or irregular."],
    assets: ["Declare property or other assets", "Add optional land, property, vehicles, or equipment and link ownership evidence."],
    documents: ["Add supporting evidence", "Upload documents that help explain your financial profile."],
    review: financial.status === "Draft"
      ? ["Review and submit your profile", "Check your information before sending it to the bank."]
      : ["Your profile is with the bank", "You can continue once the bank has completed its manual review."],
    application: ["Request financing", "Your verified information is ready to support a financing request."],
  };
  const [title, description] = labels[nextStep] || ["Application overview", "Track your application progress."];
  const requiredSteps = journeySteps(kyc, financial, documents, assets, applications).filter((item) => !item.optional && item.id !== "application");
  const completed = requiredSteps.filter((item) => item.complete).length;
  const cards = [
    { title: "Identity verification", status: kyc?.status || "Not Submitted", icon: ShieldCheck, target: "kyc" },
    { title: "Financial profile", status: financial?.status || "Draft", icon: CircleDollarSign, target: "profile" },
    { title: "Financing requests", status: `${applications.length} submitted`, icon: Landmark, target: "application" },
  ];
  return <>
    <PageHeader title="Application home" subtitle="A clear path from your financial information to a financing request." />
    <section className="mb-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
      <div className="grid lg:grid-cols-[1fr_260px]">
        <div className="p-6 sm:p-8">
          <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-blue-700"><Clock3 size={14} />Your next step</div>
          <h2 className="max-w-2xl text-2xl font-semibold tracking-tight text-navy">{title}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
          {step?.id === "review" && financial.status !== "Draft" && <div className="mt-4"><Status value={financial.status} /></div>}
          <button onClick={() => setActive(nextStep)} className="mt-6 inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800">
            {nextStep === "review" && financial.status !== "Draft" ? "View review status" : nextStep === "application" ? "Open financing request" : "Continue application"}
            <ArrowRight size={16} className="ml-2" />
          </button>
        </div>
        <div className="flex flex-col justify-center border-t border-slate-200 bg-slate-50 p-6 lg:border-l lg:border-t-0">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Preparation progress</div>
          <div className="mt-2 flex items-baseline gap-2"><span className="text-3xl font-semibold text-navy">{completed}</span><span className="text-sm text-slate-500">of {requiredSteps.length} steps</span></div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.round((completed / requiredSteps.length) * 100)}%` }} /></div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Supporting documents are optional, but can help the bank understand irregular or seasonal income.</p>
        </div>
      </div>
    </section>
    <div className="mb-3 text-sm font-semibold text-navy">Application status</div>
    <div className="grid gap-3 md:grid-cols-3">
      {cards.map((card) => <button key={card.title} onClick={() => setActive(card.target)} className="rounded-lg border border-slate-200 bg-white p-5 text-left hover:border-slate-300">
        <div className="flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-navy"><card.icon size={18} /></div><ChevronRight size={16} className="text-slate-400" /></div>
        <div className="mt-4 text-sm font-medium text-navy">{card.title}</div><div className="mt-2"><Status value={card.status} /></div>
      </button>)}
    </div>
  </>;
}
