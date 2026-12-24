import React from 'react';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { AppShell, BusyLabel, PageHeader } from '../../components/common.jsx';

const agentList = [
  { key: "document", title: "Document Agent", note: "Simulated document result" },
  { key: "income", title: "Income Agent" },
  { key: "credit_scoring", title: "Credit Scoring Agent" },
  { key: "compliance", title: "Compliance Agent" },
  { key: "decision", title: "Decision Agent" },
];

const statusLabels = {
  running: "Running",
  completed: "Complete",
  completed_with_errors: "Complete with errors",
  completed_with_warnings: "Warnings",
  simulated: "Simulated",
  no_data: "No CSV data",
  not_calibrated: "Not calibrated",
  manual_review_required: "Officer review required",
  failed: "Failed",
};

function agentStatus(agent, results, assessment) {
  const result = results[agent.key];
  if (result) return statusLabels[result.status] || result.status || "Complete";
  if (assessment?.status === "running") {
    const activeIndex = agentList.findIndex(({ key }) => !results[key]);
    return agentList[activeIndex]?.key === agent.key ? "Running" : "Queued";
  }
  return "Waiting";
}

function conciseSummary(key, result) {
  if (!result) return "Waiting for this agent to run.";
  if (result.status === "failed") return result.error || "This agent did not finish.";
  if (result.llm_summary) return result.llm_summary;
  if (key === "income" && result.status !== "no_data") {
    const income = Number(result.likely_income_total || 0).toLocaleString();
    return `${result.transaction_count || 0} transactions reviewed · NPR ${income} likely income · ${result.duplicate_transaction_count || 0} duplicate rows excluded`;
  }
  if (key === "compliance") {
    return `${result.flags?.length || 0} review flag(s) · ${result.summary || ""}`;
  }
  if (key === "decision") return result.recommendation || result.summary || "Decision support completed.";
  if (key === "credit_scoring") {
    return result.status === "not_calibrated"
      ? "No predictive score; financial indicators are available for officer review."
      : result.summary || "Credit indicators calculated.";
  }
  return result.summary || statusLabels[result.status] || result.status || "Agent completed.";
}

function fieldLabel(value) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ResultValue({ value }) {
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-slate-400">None</span>;
    return <ul className="space-y-2">{value.map((item, index) => <li key={index} className="rounded-md bg-slate-50 p-3"><ResultValue value={item} /></li>)}</ul>;
  }
  if (value && typeof value === "object") {
    return <dl className="space-y-3">{Object.entries(value).map(([key, item]) => <div key={key} className="grid gap-1 sm:grid-cols-[minmax(9rem,0.35fr)_1fr]"><dt className="text-xs font-medium text-slate-500">{fieldLabel(key)}</dt><dd className="min-w-0 break-words text-sm text-slate-800"><ResultValue value={item} /></dd></div>)}</dl>;
  }
  if (value === null || value === undefined || value === "") return <span className="text-slate-400">Not available</span>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function AgentDetail({ result }) {
  if (!result) return <p className="text-sm text-slate-500">The full result will appear here when the agent finishes.</p>;
  const fields = Object.fromEntries(Object.entries(result).filter(([key]) => !["summary", "llm_summary"].includes(key)));
  return <div className="space-y-4">
    {result.llm_summary && <div className="rounded-md border border-blue-100 bg-blue-50 p-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-800">Ollama summary</p><p className="text-sm leading-6 text-blue-950">{result.llm_summary}</p></div>}
    {result.summary && <p className="rounded-md border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-950">{result.summary}</p>}
    <ResultValue value={fields} />
  </div>;
}

export function AssessmentPage({ applicationId, user, signOut, nav, onNavigateDashboard }) {
  const [data, setData] = React.useState(null);
  const [selectedAgent, setSelectedAgent] = React.useState("income");
  const [loading, setLoading] = React.useState(true);
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [refreshKey, setRefreshKey] = React.useState(0);
  const assessment = data?.assessment;
  const results = assessment?.results || {};
  const generatedSummary = results.summary_generation;

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.get(`/api/officer/applications/${applicationId}`)
      .then(({ data: response }) => {
        if (active) setData(response);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.detail || requestError.message || "Unable to load this financing request.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [applicationId, refreshKey]);

  React.useEffect(() => {
    if (assessment?.status !== "running") return undefined;
    let active = true;
    const poll = async () => {
      try {
        const { data: latest } = await api.get(`/api/officer/applications/${applicationId}/assessment`);
        if (active && latest) {
          setData((current) => current ? { ...current, assessment: latest } : current);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.detail || requestError.message || "Unable to refresh assessment results.");
      }
    };
    const interval = window.setInterval(poll, 1200);
    poll();
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [applicationId, assessment?.status]);

  async function startAssessment() {
    if (starting || assessment?.status === "running") return;
    setStarting(true);
    setError("");
    try {
      const { data: latest } = await api.post(`/api/officer/applications/${applicationId}/assessment`);
      setData((current) => current ? { ...current, assessment: latest } : current);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || requestError.message || "Unable to start the assessment.");
    } finally {
      setStarting(false);
    }
  }

  const selected = agentList.find(({ key }) => key === selectedAgent) || agentList[0];
  const doneCount = agentList.filter(({ key }) => Boolean(results[key])).length;
  const application = data?.application;

  return <AppShell role="bank_officer" user={user} signOut={signOut} active="applications" setActive={onNavigateDashboard} nav={nav}>
    <PageHeader
      title="Agent assessment"
      subtitle={application ? `Financing request · ${application.id.slice(0, 8)}` : "Review agent progress and findings"}
      action={<button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-sm text-slate-700"><RefreshCw size={14} className="mr-2" />Refresh</button>}
    />
    <button type="button" onClick={() => onNavigateDashboard("applications")} className="mb-5 inline-flex items-center text-sm font-medium text-blue-700"><ArrowLeft size={15} className="mr-1.5" />Back to financing requests</button>
    {error && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {loading && !data ? <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-12 text-sm text-slate-500"><Loader2 size={17} className="animate-spin" />Loading assessment...</div> : !data ? <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-600">This financing request could not be loaded.</div> : <>
      <section className="mb-5 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Applicant</p>
            <h2 className="mt-1 text-lg font-semibold text-navy">{data.kyc?.full_name || `Applicant ${application.user_id.slice(0, 8)}`}</h2>
            <p className="mt-1 text-sm text-slate-600">NPR {Number(application.requested_amount).toLocaleString()} · {application.financing_purpose} · {application.requested_tenure_months} months</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium capitalize text-slate-700">{assessment?.status?.replaceAll("_", " ") || "Not started"}</span>
            <button type="button" onClick={startAssessment} disabled={starting || assessment?.status === "running"} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={starting || assessment?.status === "running"} idle={assessment ? "Run again" : "Start assessment"} loading={starting ? "Starting..." : "Agents running..."} /></button>
          </div>
        </div>
        {assessment?.status === "running" && <div className="mt-4"><div className="mb-1.5 flex justify-between text-xs text-slate-500"><span>Agent progress</span><span>{doneCount} of {agentList.length} complete</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${(doneCount / agentList.length) * 100}%` }} /></div></div>}
        {assessment?.error_summary && <p role="alert" className="mt-3 text-sm text-red-700">{assessment.error_summary}</p>}
        {assessment?.status === "running" && <p className="mt-3 text-xs text-slate-500">Results appear here as each agent finishes. Agent lifecycle events are also logged in the backend terminal.</p>}
      </section>

      {assessment && <section className={`mb-5 rounded-lg border p-5 ${generatedSummary?.status === "unavailable" ? "border-orange-200 bg-orange-50" : "border-blue-200 bg-blue-50"}`}>
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Local Ollama assessment summary</p>
        {generatedSummary?.status === "completed" ? <>
          <p className="mt-2 text-sm leading-6 text-slate-800">{generatedSummary.overall_summary}</p>
          <p className="mt-2 text-xs text-slate-500">Generated on this machine with {generatedSummary.model}.</p>
        </> : generatedSummary?.status === "unavailable" ? <>
          <p role="alert" className="mt-2 text-sm leading-6 text-orange-900">Ollama could not generate the summary: {generatedSummary.error_summary}</p>
          <p className="mt-1 text-xs text-orange-800">Start Ollama locally and confirm the configured model is installed and available, then run the assessment again.</p>
        </> : <p className="mt-2 text-sm text-slate-700">{assessment.status === "running" ? "The overall summary will be generated after all agents finish." : "No local summary is available for this assessment."}</p>}
      </section>}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section aria-label="Agent results" className="space-y-3">
          {agentList.map((agent) => {
            const result = results[agent.key];
            const status = agentStatus(agent, results, assessment);
            return <button type="button" key={agent.key} onClick={() => setSelectedAgent(agent.key)} aria-pressed={selectedAgent === agent.key} className={`w-full rounded-lg border bg-white p-4 text-left transition-colors ${selectedAgent === agent.key ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200 hover:border-slate-300"}`}>
              <span className="flex items-start justify-between gap-3">
                <span><span className="block text-sm font-semibold text-navy">{agent.title}</span>{agent.note && <span className="mt-1 block text-xs text-amber-700">{agent.note}</span>}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{status}</span>
              </span>
              <span className="mt-3 block text-sm leading-5 text-slate-600">{conciseSummary(agent.key, result)}</span>
              <span className="mt-3 block text-xs font-medium text-blue-700">{selectedAgent === agent.key ? "Showing full result" : "Click to view full result"}</span>
            </button>;
          })}
        </section>
        <section aria-live="polite" aria-label={`${selected.title} full result`} className="min-h-72 rounded-lg border border-slate-200 bg-white p-5">
          <div className="mb-4 border-b border-slate-100 pb-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Full agent result</p>
            <h3 className="mt-1 text-lg font-semibold text-navy">{selected.title}</h3>
            {results[selected.key] && <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{statusLabels[results[selected.key].status] || results[selected.key].status}</span>}
          </div>
          <AgentDetail result={results[selected.key]} />
        </section>
      </div>
      <p className="mt-5 text-xs leading-5 text-slate-500">Agent outputs support review only. The bank officer must verify the source evidence and make the lending decision; no automated approval or decline is produced.</p>
    </>}
  </AppShell>;
}
