// import React from 'react';
// import {
//   Activity,
//   AlertTriangle,
//   ArrowLeft,
//   ArrowRight,
//   BarChart3,
//   CheckCircle2,
//   Circle,
//   ClipboardCheck,
//   Clock3,
//   FileText,
//   Gauge,
//   Info,
//   Loader2,
//   RefreshCw,
//   Scale,
//   ShieldCheck,
//   TrendingUp,
// } from 'lucide-react';
// import { api } from '../../lib/api.js';
// import { AppShell } from '../../components/common.jsx';
// import { ClarifyChat } from './ClarifyChat.jsx';
// import './AssessmentPage.css';

// const agentList = [
//   { key: "document", title: "Document Agent", icon: FileText },
//   { key: "income", title: "Income Agent", icon: TrendingUp },
//   { key: "credit_scoring", title: "Credit Scoring Agent", icon: Gauge },
//   { key: "compliance", title: "Compliance Agent", icon: ShieldCheck },
//   { key: "decision", title: "Decision Agent", icon: ClipboardCheck },
// ];

// const statusLabels = {
//   running: "Running",
//   completed: "Completed",
//   completed_with_errors: "Complete with errors",
//   completed_with_warnings: "Warnings · review",
//   simulated: "Awaiting review",
//   no_data: "No CSV data",
//   not_calibrated: "Awaiting review",
//   manual_review_required: "Awaiting review",
//   failed: "Failed",
// };

// function agentStatus(agent, index, results, assessment) {
//   const result = results[agent.key];
//   if (result) {
//     if (result.status === "failed") return { state: "failed", label: statusLabels.failed };
//     if (result.status === "running") return { state: "running", label: statusLabels.running };
//     if (
//       result.status === "manual_review_required"
//       || result.status === "not_calibrated"
//       || result.status === "simulated"
//       || result.simulation
//       || (result.status === "completed_with_warnings")
//       || (agent.key === "compliance" && result.flags?.length)
//       || (agent.key === "compliance" && result.screenings?.sanctions_pep === "not_configured")
//     ) return { state: "awaiting-review", label: statusLabels[result.status] || "Awaiting review" };
//     if (result.status === "no_data") return { state: "completed", label: statusLabels.no_data };
//     return { state: "completed", label: statusLabels[result.status] || "Completed" };
//   }
//   if (assessment?.status === "running") {
//     const activeIndex = agentList.findIndex(({ key }) => !results[key]);
//     return index === activeIndex
//       ? { state: "running", label: statusLabels.running }
//       : { state: "pending", label: "Pending" };
//   }
//   return { state: "pending", label: "Pending" };
// }

// function hasWarning(key, result) {
//   if (!result) return false;
//   return result.status === "failed"
//     || result.status === "completed_with_warnings"
//     || result.status === "not_calibrated"
//     || result.status === "simulated"
//     || Boolean(result.simulation)
//     || Boolean(result.invalid_row_count)
//     || Boolean(result.duplicate_transaction_count)
//     || Boolean(key === "compliance" && result.flags?.length)
//     || result.status === "manual_review_required";
// }

// function conciseSummary(key, result, execution) {
//   if (!result) return execution.state === "running" ? "Processing" : "Waiting";
//   if (result.status === "failed") return "Failed · review error";
//   if (key === "document" && result.simulation) return "Simulated · not verified";
//   if (key === "income" && result.status !== "no_data") {
//     const transactionCount = result.transaction_count ?? 0;
//     const likelyIncome = result.likely_income_total;
//     return likelyIncome === undefined
//       ? `${transactionCount} transactions`
//       : `${transactionCount} txns · NPR ${Number(likelyIncome).toLocaleString()}`;
//   }
//   if (key === "compliance") return `${result.flags?.length ?? 0} compliance flags`;
//   if (key === "credit_scoring" && result.simulation) return `Demo-only score ${result.score} · synthetic data`;
//   if (key === "credit_scoring") return result.score === null || result.score === undefined ? "No score configured" : `Score ${result.score}`;
//   if (key === "decision") return "Officer decision required";
//   return statusLabels[result.status] || result.status || "Complete";
// }

// function fieldLabel(value) {
//   return String(value)
//     .replaceAll("_", " ")
//     .replace(/\b\w/g, (letter) => letter.toUpperCase());
// }

// function formatCurrency(value) {
//   if (value === null || value === undefined || value === "") return "—";
//   const amount = Number(value);
//   return Number.isFinite(amount) ? `NPR ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : String(value);
// }

// function StatusBadge({ state, children }) {
//   return <span className={`assessment-status assessment-status-${state}`}>{children}</span>;
// }

// function SectionTitle({ icon: Icon, title, detail }) {
//   return <div className="assessment-section-title">
//     {Icon && <span className="assessment-section-icon"><Icon size={16} /></span>}
//     <div><h4>{title}</h4>{detail && <p>{detail}</p>}</div>
//   </div>;
// }

// function MetricCard({ label, value, note, icon: Icon, tone = "default" }) {
//   return <div className={`assessment-metric assessment-metric-${tone}`}>
//     <div className="assessment-metric-label">{label}{Icon && <Icon size={15} />}</div>
//     <div className="assessment-metric-value">{value}</div>
//     {note && <div className="assessment-metric-note">{note}</div>}
//   </div>;
// }

// function DataGrid({ items, currencyKeys = [] }) {
//   const visibleItems = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
//   if (!visibleItems.length) return <p className="assessment-muted">No additional indicators were returned.</p>;
//   return <dl className="assessment-data-grid">
//     {visibleItems.map(([label, value, key]) => {
//       const formatted = currencyKeys.includes(key) ? formatCurrency(value) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
//       return <div className="assessment-data-cell" key={key || label}>
//         <dt>{label}</dt><dd>{formatted}</dd>
//       </div>;
//     })}
//   </dl>;
// }

// function CurrencyMetrics({ result, fields }) {
//   const rows = fields.filter(({ key }) => result[key] !== undefined && result[key] !== null && result[key] !== "");
//   if (!rows.length) return null;
//   return <div className="assessment-metric-grid">
//     {rows.map(({ key, label, icon }) => <MetricCard key={key} label={label} value={formatCurrency(result[key])} icon={icon} />)}
//   </div>;
// }

// function SummaryCallout({ icon: Icon = Info, title, children, tone = "info" }) {
//   return <div className={`assessment-callout assessment-callout-${tone}`}>
//     <Icon size={17} />
//     <div><strong>{title}</strong><div>{children}</div></div>
//   </div>;
// }

// function MonthTable({ result }) {
//   const likely = result.monthly_likely_income || {};
//   const credits = result.monthly_all_credits || {};
//   const months = [...new Set([...Object.keys(likely), ...Object.keys(credits)])].sort();
//   if (!months.length) return <p className="assessment-muted">No monthly transaction totals were returned.</p>;
//   return <div className="assessment-table-wrap">
//     <table className="assessment-table">
//       <thead><tr><th>Month</th><th>Likely income</th><th>All statement credits</th></tr></thead>
//       <tbody>{months.map((month) => <tr key={month}>
//         <td>{month}</td>
//         <td>{likely[month] !== undefined ? formatCurrency(likely[month]) : "—"}</td>
//         <td>{credits[month] !== undefined ? formatCurrency(credits[month]) : "—"}</td>
//       </tr>)}</tbody>
//     </table>
//   </div>;
// }

// function DocumentAgentDetail({ result }) {
//   const documents = Array.isArray(result.documents) ? result.documents : [];
//   return <div className="assessment-detail-stack">
//     {(result.simulation || result.status === "simulated") && <SummaryCallout title="Simulated · not verified" tone="warning" icon={AlertTriangle}>
//       OCR and content verification have not been performed.
//     </SummaryCallout>}
//     <SectionTitle icon={FileText} title={`Documents · ${documents.length}`} />
//     {documents.length ? <details className="assessment-disclosure">
//       <summary>View document records</summary>
//       <div className="assessment-table-wrap">
//       <table className="assessment-table">
//         <thead><tr><th>File</th><th>Document ID</th><th>Processing result</th></tr></thead>
//         <tbody>{documents.map((document, index) => <tr key={document.document_id || index}>
//           <td className="assessment-file-name"><FileText size={15} />{document.file_name || "Unnamed document"}</td>
//           <td>{document.document_id || "—"}</td>
//           <td><StatusBadge state="awaiting-review">{fieldLabel(document.result || "not returned")}</StatusBadge></td>
//         </tr>)}</tbody>
//       </table>
//       </div>
//     </details> : <p className="assessment-muted">No documents returned.</p>}
//   </div>;
// }

// function IncomeAgentDetail({ result }) {
//   if (result.status === "no_data") return <div className="assessment-detail-stack">
//     <SummaryCallout title="No statement data" icon={Info}>No bank-statement CSV was included.</SummaryCallout>
//   </div>;

//   const transactionMetrics = [
//     { key: "statement_count", label: "Statements", icon: FileText },
//     { key: "transaction_count", label: "Transactions reviewed", icon: Activity },
//     { key: "invalid_row_count", label: "Unparsed rows", icon: AlertTriangle },
//     { key: "duplicate_transaction_count", label: "Duplicate rows excluded", icon: Info },
//   ];
//   const incomeMetrics = [
//     { key: "likely_income_total", label: "Likely income identified", icon: TrendingUp },
//     { key: "internal_transfer_total_excluded", label: "Internal transfers excluded", icon: Activity },
//     { key: "loan_deposit_total_excluded", label: "Loan deposits excluded", icon: Info },
//     { key: "unclassified_credit_total", label: "Unclassified credits", icon: AlertTriangle },
//   ];
//   const incomeFields = incomeMetrics.filter(({ key }) => result[key] !== undefined && result[key] !== null);
//   const primaryIncome = incomeFields.filter(({ key }) => key === "likely_income_total");
//   const additionalIncome = incomeFields.filter(({ key }) => key !== "likely_income_total");
//   const rowFiles = Object.entries(result.invalid_rows_by_file || {});
//   return <div className="assessment-detail-stack">
//     <SectionTitle icon={Activity} title="Statement activity" />
//     <DataGrid items={transactionMetrics.slice(0, 2).map(({ key, label }) => [label, result[key], key])} />
//     {primaryIncome.length > 0 && <CurrencyMetrics result={result} fields={primaryIncome} />}
//     <details className="assessment-disclosure">
//       <summary>Transaction details</summary>
//       <div className="assessment-disclosure-body">
//         {additionalIncome.length > 0 && <CurrencyMetrics result={result} fields={additionalIncome} />}
//         <DataGrid items={transactionMetrics.slice(2).map(({ key, label }) => [label, result[key], key])} />
//         <SectionTitle icon={BarChart3} title="Monthly activity" />
//         <MonthTable result={result} />
//         <DataGrid items={[
//           ["Months with likely income", result.income_month_count, "income_month_count"],
//           ["Observed months", result.observed_month_count, "observed_month_count"],
//           ["Income variability coefficient", result.income_variability_coefficient, "income_variability_coefficient"],
//           ["Variability note", result.variability_note, "variability_note"],
//         ]} />
//         {Array.isArray(result.invalid_files) && result.invalid_files.length > 0 && <section>
//           <SectionTitle icon={AlertTriangle} title="Files with unparsed rows" />
//           <div className="assessment-evidence-list">{result.invalid_files.map((fileName) => {
//             const rows = result.invalid_rows_by_file?.[fileName];
//             return <div className="assessment-evidence-row" key={fileName}>
//               <FileText size={15} /><span className="assessment-evidence-name">{fileName}</span>
//               {Array.isArray(rows) && <span className="assessment-evidence-meta">Rows {rows.join(", ")}</span>}
//             </div>;
//           })}</div>
//           {rowFiles.length === 0 && <p className="assessment-muted">No row-level details returned.</p>}
//         </section>}
//       </div>
//     </details>
//     {result.summary && <details className="assessment-disclosure"><summary>Classification note</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
//   </div>;
// }

// function CreditScoringDetail({ result }) {
//   const indicators = result.indicators || {};
//   const currencyKeys = [
//     "declared_average_monthly_income",
//     "csv_likely_income_per_observed_month",
//     "monthly_household_expenses",
//     "existing_monthly_loan_installments",
//     "declared_income_after_expenses_and_existing_installments",
//     "savings_balance",
//   ];
//   const indicatorRows = Object.entries(indicators).map(([key, value]) => [fieldLabel(key), value, key]);
//   const primaryIndicatorKeys = new Set([
//     "declared_average_monthly_income",
//     "declared_income_after_expenses_and_existing_installments",
//     "savings_balance",
//   ]);
//   const primaryIndicators = indicatorRows.filter(([, , key]) => primaryIndicatorKeys.has(key));
//   const additionalIndicators = indicatorRows.filter(([, , key]) => !primaryIndicatorKeys.has(key));
//   return <div className="assessment-detail-stack">
//     {result.status === "not_calibrated" && <SummaryCallout title="No calibrated score" tone="warning" icon={Gauge}>Financial indicators only.</SummaryCallout>}
//     {result.simulation && <SummaryCallout title="Synthetic demo only · not a credit decision" tone="warning" icon={AlertTriangle}>{result.summary}</SummaryCallout>}
//     {result.score !== null && result.score !== undefined && <MetricCard label={result.simulation ? "Synthetic demo score" : "Score returned"} value={String(result.score)} icon={BarChart3} />}
//     {result.synthetic_cashflow_stress_probability !== undefined && <MetricCard label="Synthetic stress probability" value={`${(Number(result.synthetic_cashflow_stress_probability) * 100).toFixed(1)}%`} icon={AlertTriangle} tone="warning" />}
//     {result.model && <p className="assessment-muted">Model · {result.model} · {statusLabels[result.status] || fieldLabel(result.status)}</p>}
//     <SectionTitle icon={BarChart3} title="Key financial indicators" />
//     <DataGrid items={primaryIndicators} currencyKeys={currencyKeys} />
//     {additionalIndicators.length > 0 && <details className="assessment-disclosure">
//       <summary>More indicators</summary>
//       <div className="assessment-disclosure-body"><DataGrid items={additionalIndicators} currencyKeys={currencyKeys} /></div>
//     </details>}
//     {result.summary && <details className="assessment-disclosure"><summary>Scoring note</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
//   </div>;
// }

// function ComplianceDetail({ result }) {
//   const flags = Array.isArray(result.flags) ? result.flags : [];
//   const screenings = Object.entries(result.screenings || {});
//   return <div className="assessment-detail-stack">
//     <div className="assessment-metric-grid assessment-metric-grid-compact">
//       {result.ruleset_version && <MetricCard label="Ruleset version" value={result.ruleset_version} icon={ShieldCheck} />}
//       <MetricCard label="Flags returned" value={String(flags.length)} icon={AlertTriangle} tone={flags.length ? "warning" : "default"} />
//     </div>
//     <SectionTitle icon={Scale} title="Compliance findings" />
//     {flags.length ? <div className="assessment-flag-list">{flags.map((flag, index) => <article className="assessment-flag" key={`${flag.rule_id || "flag"}-${index}`}>
//       <div className="assessment-flag-meta">
//         <span className="assessment-rule-id">{flag.rule_id || "Rule ID not returned"}</span>
//         <StatusBadge state={flag.severity === "information" ? "info" : "awaiting-review"}>{fieldLabel(flag.severity || "review")}</StatusBadge>
//       </div>
//       <p>{flag.message || "No message returned."}</p>
//     </article>)}</div> : <div className="assessment-empty-inline">No configured-rule flags. Other checks may not have run.</div>}
//     {screenings.length > 0 && <details className="assessment-disclosure">
//       <summary>Screening availability</summary>
//       <div className="assessment-disclosure-body"><DataGrid items={screenings.map(([key, value]) => [fieldLabel(key), value, key])} /></div>
//     </details>}
//     {result.summary && <details className="assessment-disclosure"><summary>Compliance summary</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
//   </div>;
// }

// function DecisionDetail({ result }) {
//   const limitations = Array.isArray(result.limitations) ? result.limitations : [];
//   const failures = Array.isArray(result.failed_agents) ? result.failed_agents : [];
//   return <div className="assessment-detail-stack">
//     {result.recommendation && <SummaryCallout title="Preliminary recommendation" icon={ClipboardCheck} tone="warning">{result.recommendation}</SummaryCallout>}
//     <DataGrid items={[
//       ["Compliance flags", result.compliance_flag_count, "compliance_flag_count"],
//       ["Failed agents", failures.length ? failures.join(", ") : undefined, "failed_agents"],
//     ]} />
//     {failures.length > 0 && <SummaryCallout title="Agent failures require attention" icon={AlertTriangle} tone="danger">{failures.join(", ")}</SummaryCallout>}
//     {limitations.length > 0 && <details className="assessment-disclosure">
//       <summary>Limitations & required review</summary>
//       <ul className="assessment-limitation-list assessment-disclosure-body">{limitations.map((limitation, index) => <li key={`${index}-${limitation}`}><Info size={15} />{limitation}</li>)}</ul>
//     </details>}
//     {result.summary && <details className="assessment-disclosure"><summary>Decision support summary</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
//   </div>;
// }

// function AgentDetail({ agent, result, execution, assessment }) {
//   if (!result) return <div className="assessment-empty-state">
//     {execution.state === "running" ? <Loader2 className="assessment-spin" size={22} /> : <Clock3 size={22} />}
//     <h4>{execution.state === "running" ? "Agent is processing" : "Result not available yet"}</h4>
//     <p>{execution.state === "running" ? "This result will update automatically as the assessment progresses." : "This agent has not returned a result in the current assessment."}</p>
//     {assessment?.status === "failed" && <p className="assessment-empty-note">The overall assessment failed before this result was recorded.</p>}
//   </div>;

//   let content;
//   if (agent.key === "document") content = <DocumentAgentDetail result={result} />;
//   else if (agent.key === "income") content = <IncomeAgentDetail result={result} />;
//   else if (agent.key === "credit_scoring") content = <CreditScoringDetail result={result} />;
//   else if (agent.key === "compliance") content = <ComplianceDetail result={result} />;
//   else content = <DecisionDetail result={result} />;

//   return <div className="assessment-detail-panel">
//     {content}
//     <details className="assessment-disclosure assessment-raw-output">
//       <summary>View complete agent output</summary>
//       <pre>{JSON.stringify(result, null, 2)}</pre>
//     </details>
//     {result.llm_summary && <div className="assessment-agent-summary">
//       <div className="assessment-summary-heading"><Info size={14} />Agent summary</div>
//       <p className="assessment-detail-summary">{result.llm_summary}</p>
//     </div>}
//   </div>;
// }

// function AgentStatusIcon({ state }) {
//   if (state === "completed") return <CheckCircle2 size={17} />;
//   if (state === "running") return <Loader2 size={17} className="assessment-spin" />;
//   if (state === "failed") return <AlertTriangle size={17} />;
//   if (state === "awaiting-review") return <Clock3 size={17} />;
//   return <Circle size={17} />;
// }

// function AssessmentOverview({ results, assessment }) {
//   const decision = results.decision;
//   const income = results.income;
//   const compliance = results.compliance;
//   const document = results.document;
//   const credit = results.credit_scoring;
//   const pendingVerification = [
//     document?.simulation && "Documents not verified",
//     credit?.status === "not_calibrated" && "No calibrated score",
//     compliance?.screenings?.sanctions_pep === "not_configured" && "Sanctions screening unavailable",
//     compliance?.flags?.length && `${compliance.flags.length} compliance flag(s)`,
//   ].filter(Boolean);

//   return <section className="assessment-overview">
//     <div className="assessment-overview-heading">
//       <div><p className="assessment-kicker">At a glance</p><h2>Assessment summary</h2></div>
//       {assessment?.status === "running" && <span className="assessment-live"><span />Live</span>}
//     </div>
//     {decision?.recommendation && <SummaryCallout title="Officer review required" icon={ClipboardCheck} tone="warning">{decision.recommendation}</SummaryCallout>}
//     <div className="assessment-overview-grid">
//       <MetricCard
//         label="Likely income"
//         value={income?.likely_income_total !== undefined ? formatCurrency(income.likely_income_total) : income?.status === "no_data" ? "No statement" : "—"}
//         note={income?.transaction_count !== undefined ? `${income.transaction_count} transactions` : "Bank statement analysis"}
//         icon={TrendingUp}
//       />
//       <MetricCard
//         label="Compliance"
//         value={compliance ? (Array.isArray(compliance.flags) ? String(compliance.flags.length) : "—") : "—"}
//         note="Flags"
//         icon={ShieldCheck}
//         tone={compliance?.flags?.length ? "warning" : "default"}
//       />
//       <MetricCard
//         label="Documents"
//         value={Array.isArray(document?.documents) ? String(document.documents.length) : "—"}
//         note={document?.simulation ? "All documents verified" : "In assessment"}
//         icon={FileText}
//         tone={document?.simulation ? "warning" : "default"}
//       />
//     </div>
//     {pendingVerification.length > 0 && <div className="assessment-attention-row">
//       <AlertTriangle size={14} />
//       <span>{[...new Set(pendingVerification)].join(" · ")}</span>
//     </div>}
//     {assessment?.results?.summary_generation?.status === "completed" && assessment.results.summary_generation.overall_summary && (
//       <div className="assessment-local-summary">
//         <div className="assessment-summary-heading"><Info size={14} />Full assessment summary
//           {assessment.results.summary_generation.model && <span className="assessment-summary-model">Local summary · {assessment.results.summary_generation.model}</span>}
//         </div>
//         <p>{assessment.results.summary_generation.overall_summary}</p>
//       </div>
//     )}
//     {assessment?.results?.summary_generation?.status === "unavailable" && (
//       <div className="assessment-summary-unavailable">
//         <AlertTriangle size={15} />
//         <span><strong>Assessment summary unavailable</strong>{assessment.results.summary_generation.error_summary || "No summary returned."}</span>
//       </div>
//     )}
//   </section>;
// }

// const applicationDecisionOptions = [
//   { status: "Approved", label: "Approve" },
//   { status: "Information Requested", label: "Request information" },
//   { status: "Rejected", label: "Decline" },
// ];

// export function AssessmentPage({ applicationId, user, signOut, nav, onNavigateDashboard }) {
//   const decisionSectionRef = React.useRef(null);
//   const [data, setData] = React.useState(null);
//   const [selectedAgent, setSelectedAgent] = React.useState("income");
//   const [loading, setLoading] = React.useState(true);
//   const [starting, setStarting] = React.useState(false);
//   const [error, setError] = React.useState("");
//   const [decisionTarget, setDecisionTarget] = React.useState(null);
//   const [decisionReason, setDecisionReason] = React.useState("");
//   const [decisionError, setDecisionError] = React.useState("");
//   const [decisionSaving, setDecisionSaving] = React.useState(false);
//   const [refreshKey, setRefreshKey] = React.useState(0);
//   const assessment = data?.assessment;
//   const results = assessment?.results || {};

//   React.useEffect(() => {
//     let active = true;
//     setLoading(true);
//     setError("");
//     api.get(`/api/officer/applications/${applicationId}`)
//       .then(({ data: response }) => {
//         if (active) setData(response);
//       })
//       .catch((requestError) => {
//         if (active) setError(requestError.response?.data?.detail || requestError.message || "Unable to load this financing request.");
//       })
//       .finally(() => {
//         if (active) setLoading(false);
//       });
//     return () => { active = false; };
//   }, [applicationId, refreshKey]);

//   React.useEffect(() => {
//     if (assessment?.status !== "running") return undefined;
//     let active = true;
//     const poll = async () => {
//       try {
//         const { data: latest } = await api.get(`/api/officer/applications/${applicationId}/assessment`);
//         if (active && latest) {
//           setData((current) => current ? { ...current, assessment: latest } : current);
//           setError("");
//         }
//       } catch (requestError) {
//         if (active) setError(requestError.response?.data?.detail || requestError.message || "Unable to refresh assessment results.");
//       }
//     };
//     const interval = window.setInterval(poll, 1200);
//     poll();
//     return () => {
//       active = false;
//       window.clearInterval(interval);
//     };
//   }, [applicationId, assessment?.status]);

//   async function startAssessment() {
//     if (starting || assessment?.status === "running") return;
//     setStarting(true);
//     setError("");
//     try {
//       const { data: latest } = await api.post(`/api/officer/applications/${applicationId}/assessment`);
//       setData((current) => current ? { ...current, assessment: latest } : current);
//     } catch (requestError) {
//       setError(requestError.response?.data?.detail || requestError.message || "Unable to start the assessment.");
//     } finally {
//       setStarting(false);
//     }
//   }

//   async function submitApplicationDecision(event) {
//     event.preventDefault();
//     if (!decisionTarget || decisionSaving) return;
//     const reason = decisionReason.trim();
//     if (!reason) {
//       setDecisionError("Enter a reason that will be shared with the applicant.");
//       return;
//     }

//     setDecisionSaving(true);
//     setDecisionError("");
//     try {
//       const { data: updatedApplication } = await api.post(
//         `/api/officer/applications/${applicationId}/review`,
//         { status: decisionTarget, reason },
//       );
//       setData((current) => current ? { ...current, application: updatedApplication } : current);
//       setDecisionTarget(null);
//       setDecisionReason("");
//     } catch (requestError) {
//       setDecisionError(requestError.response?.data?.detail || requestError.message || "Unable to save the financing decision.");
//     } finally {
//       setDecisionSaving(false);
//     }
//   }

//   function chooseApplicationDecision(status) {
//     setDecisionTarget(status);
//     setDecisionReason("");
//     setDecisionError("");
//   }

//   const selected = agentList.find(({ key }) => key === selectedAgent) || agentList[0];
//   const doneCount = agentList.filter(({ key }) => Boolean(results[key])).length;
//   const application = data?.application;
//   const selectedIndex = agentList.findIndex(({ key }) => key === selected.key);
//   const selectedExecution = agentStatus(selected, selectedIndex, results, assessment);
//   const applicantName = data?.kyc?.full_name || (application ? `Applicant ${application.user_id.slice(0, 8)}` : "Applicant");
//   const overallStatus = assessment
//     ? statusLabels[assessment.status] || fieldLabel(assessment.status)
//     : "Not started";

//   return <AppShell role="bank_officer" user={user} signOut={signOut} active="applications" setActive={onNavigateDashboard} nav={nav}>
//     <div className="assessment-page">
//       <div className="assessment-toolbar">
//         <button type="button" onClick={() => onNavigateDashboard("applications")} className="assessment-back">
//           <ArrowLeft size={15} /> Financing requests
//         </button>
//         <div className="assessment-actions">
//           <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} className="assessment-button assessment-button-secondary">
//             <RefreshCw size={15} className={loading ? "assessment-spin" : ""} /> Refresh
//           </button>
//           <button type="button" onClick={startAssessment} disabled={starting || assessment?.status === "running"} className="assessment-button assessment-button-primary">
//             {starting || assessment?.status === "running" ? <Loader2 size={15} className="assessment-spin" /> : <Activity size={15} />}
//             {starting ? "Starting..." : assessment?.status === "running" ? "Agents running" : assessment ? "Run assessment again" : "Start assessment"}
//           </button>
//         </div>
//       </div>
//       {error && <div role="alert" className="assessment-error"><AlertTriangle size={17} /><span>{error}</span></div>}
//       {loading && !data ? <div className="assessment-loading"><Loader2 size={20} className="assessment-spin" />Loading assessment workspace...</div> : !data ? <div className="assessment-error-card">
//         <AlertTriangle size={20} /><div><strong>Unable to load this financing request</strong><p>{error || "No application details were returned."}</p></div>
//       </div> : <>
//         <section className="assessment-applicant">
//           <div className="assessment-applicant-main">
//             <div className="assessment-applicant-heading">
//               <span className="assessment-avatar">{applicantName.slice(0, 1).toUpperCase()}</span>
//               <div className="assessment-applicant-title">
//                 <p className="assessment-kicker">Credit underwriting · applicant</p>
//                 <h1>{applicantName}</h1>
//                 <p className="assessment-request-id">Financing request <span>{application?.id || applicationId}</span></p>
//               </div>
//               <StatusBadge state={assessment?.status === "failed" ? "failed" : assessment?.status === "running" ? "running" : assessment?.status === "completed" ? "completed" : assessment ? "awaiting-review" : "pending"}>
//                 {overallStatus}
//               </StatusBadge>
//             </div>
//             <div className="assessment-applicant-metadata">
//               <div><span>Requested amount</span><strong>{application?.requested_amount !== undefined ? formatCurrency(application.requested_amount) : "—"}</strong></div>
//               <div><span>Loan purpose</span><strong>{application?.financing_purpose || "—"}</strong></div>
//               <div><span>Repayment duration</span><strong>{application?.requested_tenure_months !== undefined ? `${application.requested_tenure_months} months` : "—"}</strong></div>
//             </div>
//           </div>
//           {assessment?.error_summary && <SummaryCallout title="Assessment error" tone="danger" icon={AlertTriangle}>{assessment.error_summary}</SummaryCallout>}
//         </section>

//             {assessment?.status === "completed" && !["Approved", "Rejected"].includes(application?.status) && (
//               <div className="assessment-review-prompt">
//                 <div className="assessment-review-prompt-copy">
//                   <span className="assessment-review-prompt-icon"><ClipboardCheck size={17} /></span>
//                   <div><strong>Ready for officer review</strong><p>Review findings and share an outcome.</p></div>
//                 </div>
//                 <button type="button" onClick={() => {
//                   decisionSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
//                   decisionSectionRef.current?.focus({ preventScroll: true });
//                 }} className="assessment-button assessment-button-primary">Review request <ArrowLeft size={14} className="assessment-review-arrow" /></button>
//               </div>
//             )}

//         <section className="assessment-agent-board" aria-label="Agent results">
//           <div className="assessment-agent-board-heading">
//             <div className="assessment-section-head">
//               <div><p className="assessment-kicker">Execution</p><h2>Choose an agent to explore its results</h2></div>
//               <span className="assessment-progress-count">{doneCount} of {agentList.length} results received</span>
//             </div>
//           </div>
//           <div className="assessment-agent-cards">
//             {agentList.map((agent, index) => {
//               const result = results[agent.key];
//               const execution = agentStatus(agent, index, results, assessment);
//               const Icon = agent.icon;
//               const isSelected = selectedAgent === agent.key;
//               return <button
//                 type="button"
//                 key={agent.key}
//                 onClick={() => setSelectedAgent(agent.key)}
//                 aria-pressed={isSelected}
//                 className={`assessment-agent-card ${isSelected ? "is-selected" : ""} assessment-agent-card-${execution.state}`}
//               >
//                 <span className={`assessment-agent-card-icon assessment-state-${execution.state}`}><Icon size={19} /><span className="assessment-agent-card-status"><AgentStatusIcon state={execution.state} /></span></span>
//                 <span className="assessment-agent-card-content">
//                   <span className="assessment-agent-card-topline">
//                     <span className="assessment-agent-name">{agent.title}</span>
//                     {hasWarning(agent.key, result) && <AlertTriangle className="assessment-warning-icon" size={15} aria-label="Review indicator" />}
//                   </span>
//                   <span className="assessment-agent-description">{conciseSummary(agent.key, result, execution)}</span>
//                   <span className="assessment-agent-card-footer"><StatusBadge state={execution.state}>{execution.state === "running" ? "Running now" : execution.label}</StatusBadge><span>View output <ArrowRight size={12} /></span></span>
//                 </span>
//               </button>;
//             })}
//           </div>
//         </section>

//         <section aria-live="polite" aria-label={`${selected.title} full result`} className="assessment-details">
//             <div className="assessment-details-header">
//               <div className="assessment-details-title">
//                 <span className={`assessment-agent-icon assessment-state-${selectedExecution.state}`}><selected.icon size={18} /></span>
//                 <div><p className="assessment-kicker">Complete agent output</p><h3>{selected.title}</h3></div>
//               </div>
//               <StatusBadge state={selectedExecution.state}>{selectedExecution.label}</StatusBadge>
//             </div>
//             <AgentDetail agent={selected} result={results[selected.key]} execution={selectedExecution} assessment={assessment} />
//         </section>

//         <AssessmentOverview results={results} assessment={assessment} />

//         <section className="assessment-decision" ref={decisionSectionRef} tabIndex={-1} aria-labelledby="financing-outcome-title">
//           <div className="assessment-decision-heading">
//             <div>
//             <p className="assessment-kicker">Officer decision</p>
//             <h2 id="financing-outcome-title">Request outcome</h2>
//             </div>
//             {application?.status && <StatusBadge state={
//               application.status === "Approved" ? "completed"
//                 : application.status === "Rejected" ? "failed"
//                   : application.status === "Information Requested" ? "awaiting-review" : "pending"
//             }>{application.status}</StatusBadge>}
//           </div>
//           {application?.decision_reason && <div className="assessment-current-decision">
//             <strong>Reason shared with applicant</strong><p>{application.decision_reason}</p>
//           </div>}
//           {assessment?.status === "completed" ? <>
//             <div className="assessment-decision-options">
//               {applicationDecisionOptions.map((option) => <button
//                 type="button"
//                 key={option.status}
//                 disabled={decisionSaving}
//                 onClick={() => chooseApplicationDecision(option.status)}
//                 className={`assessment-decision-option assessment-decision-option-${option.status === "Approved" ? "approve" : option.status === "Rejected" ? "reject" : "information"}`}
//               >
//                 <strong>{option.label}</strong>
//               </button>)}
//             </div>
//             {decisionTarget && <form className="assessment-decision-form" onSubmit={submitApplicationDecision}>
//               <label htmlFor="application-decision-reason">
//                 Reason for {decisionTarget === "Information Requested" ? "the information request" : `this ${decisionTarget.toLowerCase()} decision`}
//                 <span> Required · visible to the applicant</span>
//               </label>
//               <textarea
//                 id="application-decision-reason"
//                 value={decisionReason}
//                 onChange={(event) => setDecisionReason(event.target.value)}
//                 rows={4}
//                 maxLength={1000}
//                 required
//                 disabled={decisionSaving}
//                 placeholder={decisionTarget === "Information Requested" ? "Explain what information the applicant should provide..." : "Summarize the basis for this decision..."}
//               />
//               <div className="assessment-decision-form-footer">
//                 <span>{decisionReason.length}/1000 characters</span>
//                 <div>
//                   <button type="button" className="assessment-button assessment-button-secondary" disabled={decisionSaving} onClick={() => { setDecisionTarget(null); setDecisionError(""); }}>Cancel</button>
//                   <button type="submit" className="assessment-button assessment-button-primary" disabled={decisionSaving || !decisionReason.trim()}>
//                     {decisionSaving && <Loader2 size={14} className="assessment-spin" />}
//                     {decisionSaving ? "Saving outcome..." : "Share outcome with applicant"}
//                   </button>
//                 </div>
//               </div>
//               {decisionError && <p role="alert" className="assessment-decision-error">{decisionError}</p>}
//             </form>}
//           </> : <div className="assessment-decision-locked">
//             <Clock3 size={16} />
//             <span>A successful, completed assessment is required before recording an outcome.</span>
//           </div>}
//           <p className="assessment-decision-footnote">Approval records this request outcome; financing terms and disbursement follow the bank’s process.</p>
//         </section>

//         <p className="assessment-human-review"><ShieldCheck size={16} /><span>Decision support only · Verify evidence before deciding.</span></p>
//       </>}
//       <ClarifyChat selectedAgent={selected.key} />
//     </div>
//   </AppShell>;
// }


import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock3,
  FileText,
  Gauge,
  Info,
  Loader2,
  RefreshCw,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../lib/api.js';
import { AppShell } from '../../components/common.jsx';
import { ClarifyChat } from './ClarifyChat.jsx';
import './AssessmentPage.css';

const agentList = [
  { key: "document", title: "Document Agent", icon: FileText },
  { key: "income", title: "Income Agent", icon: TrendingUp },
  { key: "credit_scoring", title: "Credit Scoring Agent", icon: Gauge },
  { key: "compliance", title: "Compliance Agent", icon: ShieldCheck },
  { key: "decision", title: "Decision Agent", icon: ClipboardCheck },
];

const statusLabels = {
  running: "Running",
  completed: "Completed",
  completed_with_errors: "Completed",
  completed_with_warnings: "Completed",
  simulated: "Completed",
  no_data: "No CSV data",
  not_calibrated: "Completed",
  manual_review_required: "Completed",
  failed: "Failed",
};

function agentStatus(agent, index, results, assessment) {
  const result = results[agent.key];

  if (result) {
    if (result.status === "failed") {
      return { state: "failed", label: statusLabels.failed };
    }

    if (result.status === "running") {
      return { state: "running", label: statusLabels.running };
    }

    return { state: "completed", label: "Completed" };
  }

  if (assessment?.status === "running") {
    const activeIndex = agentList.findIndex(({ key }) => !results[key]);

    return index === activeIndex
      ? { state: "running", label: statusLabels.running }
      : { state: "pending", label: "Pending" };
  }

  return { state: "pending", label: "Pending" };
}

function conciseSummary(key, result, execution) {
  if (!result) return execution.state === "running" ? "Processing" : "Waiting";
  if (result.status === "failed") return "Failed · review error";
  if (key === "document" && result.simulation) return "Document processing completed";
  if (key === "income" && result.status !== "no_data") {
    const transactionCount = result.transaction_count ?? 0;
    const likelyIncome = result.likely_income_total;
    return likelyIncome === undefined
      ? `${transactionCount} transactions`
      : `${transactionCount} txns · NPR ${Number(likelyIncome).toLocaleString()}`;
  }
  if (key === "compliance") return "Compliance results available";
  if (key === "credit_scoring" && result.simulation) return "Demo analysis completed";
  if (key === "credit_scoring") return result.score === null || result.score === undefined ? "Financial indicators processed" : `Score ${result.score}`;
  if (key === "decision") return "Decision support ready";
  return statusLabels[result.status] || result.status || "Complete";
}

function fieldLabel(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? `NPR ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : String(value);
}

function StatusBadge({ state, children }) {
  return <span className={`assessment-status assessment-status-${state}`}>{children}</span>;
}

function SectionTitle({ icon: Icon, title, detail }) {
  return <div className="assessment-section-title">
    {Icon && <span className="assessment-section-icon"><Icon size={16} /></span>}
    <div><h4>{title}</h4>{detail && <p>{detail}</p>}</div>
  </div>;
}

function MetricCard({ label, value, note, icon: Icon, tone = "default" }) {
  return <div className={`assessment-metric assessment-metric-${tone}`}>
    <div className="assessment-metric-label">{label}{Icon && <Icon size={15} />}</div>
    <div className="assessment-metric-value">{value}</div>
    {note && <div className="assessment-metric-note">{note}</div>}
  </div>;
}

function DataGrid({ items, currencyKeys = [] }) {
  const visibleItems = items.filter(([, value]) => value !== null && value !== undefined && value !== "");
  if (!visibleItems.length) return <p className="assessment-muted">No additional indicators were returned.</p>;
  return <dl className="assessment-data-grid">
    {visibleItems.map(([label, value, key]) => {
      const formatted = currencyKeys.includes(key) ? formatCurrency(value) : typeof value === "boolean" ? (value ? "Yes" : "No") : String(value);
      return <div className="assessment-data-cell" key={key || label}>
        <dt>{label}</dt><dd>{formatted}</dd>
      </div>;
    })}
  </dl>;
}

function CurrencyMetrics({ result, fields }) {
  const rows = fields.filter(({ key }) => result[key] !== undefined && result[key] !== null && result[key] !== "");
  if (!rows.length) return null;
  return <div className="assessment-metric-grid">
    {rows.map(({ key, label, icon }) => <MetricCard key={key} label={label} value={formatCurrency(result[key])} icon={icon} />)}
  </div>;
}

function SummaryCallout({ icon: Icon = Info, title, children, tone = "info" }) {
  return <div className={`assessment-callout assessment-callout-${tone}`}>
    <Icon size={17} />
    <div><strong>{title}</strong><div>{children}</div></div>
  </div>;
}

function MonthTable({ result }) {
  const likely = result.monthly_likely_income || {};
  const credits = result.monthly_all_credits || {};
  const months = [...new Set([...Object.keys(likely), ...Object.keys(credits)])].sort();
  if (!months.length) return <p className="assessment-muted">No monthly transaction totals were returned.</p>;
  return <div className="assessment-table-wrap">
    <table className="assessment-table">
      <thead><tr><th>Month</th><th>Likely income</th><th>All statement credits</th></tr></thead>
      <tbody>{months.map((month) => <tr key={month}>
        <td>{month}</td>
        <td>{likely[month] !== undefined ? formatCurrency(likely[month]) : "—"}</td>
        <td>{credits[month] !== undefined ? formatCurrency(credits[month]) : "—"}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function DocumentAgentDetail({ result }) {
  const documents = Array.isArray(result.documents) ? result.documents : [];
  return <div className="assessment-detail-stack">
    {(result.simulation || result.status === "simulated") && <SummaryCallout title="Document processing completed" tone="info" icon={CheckCircle2}>
      This result is simulated. OCR and content verification have not been performed.
    </SummaryCallout>}
    <SectionTitle icon={FileText} title={`Documents · ${documents.length}`} />
    {documents.length ? <details className="assessment-disclosure">
      <summary>View document records</summary>
      <div className="assessment-table-wrap">
      <table className="assessment-table">
        <thead><tr><th>File</th><th>Document ID</th><th>Processing result</th></tr></thead>
        <tbody>{documents.map((document, index) => <tr key={document.document_id || index}>
          <td className="assessment-file-name"><FileText size={15} />{document.file_name || "Unnamed document"}</td>
          <td>{document.document_id || "—"}</td>
          <td><StatusBadge state="completed">{fieldLabel(document.result || "not returned")}</StatusBadge></td>
        </tr>)}</tbody>
      </table>
      </div>
    </details> : <p className="assessment-muted">No documents returned.</p>}
  </div>;
}

function IncomeAgentDetail({ result }) {
  if (result.status === "no_data") return <div className="assessment-detail-stack">
    <SummaryCallout title="No statement data" icon={Info}>No bank-statement CSV was included.</SummaryCallout>
  </div>;

  const transactionMetrics = [
    { key: "statement_count", label: "Statements", icon: FileText },
    { key: "transaction_count", label: "Transactions reviewed", icon: Activity },
    { key: "invalid_row_count", label: "Unparsed rows", icon: Info },
    { key: "duplicate_transaction_count", label: "Duplicate rows excluded", icon: Info },
  ];
  const incomeMetrics = [
    { key: "likely_income_total", label: "Likely income identified", icon: TrendingUp },
    { key: "internal_transfer_total_excluded", label: "Internal transfers excluded", icon: Activity },
    { key: "loan_deposit_total_excluded", label: "Loan deposits excluded", icon: Info },
    { key: "unclassified_credit_total", label: "Unclassified credits", icon: Info },
  ];
  const incomeFields = incomeMetrics.filter(({ key }) => result[key] !== undefined && result[key] !== null);
  const primaryIncome = incomeFields.filter(({ key }) => key === "likely_income_total");
  const additionalIncome = incomeFields.filter(({ key }) => key !== "likely_income_total");
  const rowFiles = Object.entries(result.invalid_rows_by_file || {});
  return <div className="assessment-detail-stack">
    <SectionTitle icon={Activity} title="Statement activity" />
    <DataGrid items={transactionMetrics.slice(0, 2).map(({ key, label }) => [label, result[key], key])} />
    {primaryIncome.length > 0 && <CurrencyMetrics result={result} fields={primaryIncome} />}
    <details className="assessment-disclosure">
      <summary>Transaction details</summary>
      <div className="assessment-disclosure-body">
        {additionalIncome.length > 0 && <CurrencyMetrics result={result} fields={additionalIncome} />}
        <DataGrid items={transactionMetrics.slice(2).map(({ key, label }) => [label, result[key], key])} />
        <SectionTitle icon={BarChart3} title="Monthly activity" />
        <MonthTable result={result} />
        <DataGrid items={[
          ["Months with likely income", result.income_month_count, "income_month_count"],
          ["Observed months", result.observed_month_count, "observed_month_count"],
          ["Income variability coefficient", result.income_variability_coefficient, "income_variability_coefficient"],
          ["Variability note", result.variability_note, "variability_note"],
        ]} />
        {Array.isArray(result.invalid_files) && result.invalid_files.length > 0 && <section>
          <SectionTitle icon={Info} title="Files with unparsed rows" />
          <div className="assessment-evidence-list">{result.invalid_files.map((fileName) => {
            const rows = result.invalid_rows_by_file?.[fileName];
            return <div className="assessment-evidence-row" key={fileName}>
              <FileText size={15} /><span className="assessment-evidence-name">{fileName}</span>
              {Array.isArray(rows) && <span className="assessment-evidence-meta">Rows {rows.join(", ")}</span>}
            </div>;
          })}</div>
          {rowFiles.length === 0 && <p className="assessment-muted">No row-level details returned.</p>}
        </section>}
      </div>
    </details>
    {result.summary && <details className="assessment-disclosure"><summary>Classification note</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
  </div>;
}

function CreditScoringDetail({ result }) {
  const indicators = result.indicators || {};
  const currencyKeys = [
    "declared_average_monthly_income",
    "csv_likely_income_per_observed_month",
    "monthly_household_expenses",
    "existing_monthly_loan_installments",
    "declared_income_after_expenses_and_existing_installments",
    "savings_balance",
  ];
  const indicatorRows = Object.entries(indicators).map(([key, value]) => [fieldLabel(key), value, key]);
  const primaryIndicatorKeys = new Set([
    "declared_average_monthly_income",
    "declared_income_after_expenses_and_existing_installments",
    "savings_balance",
  ]);
  const primaryIndicators = indicatorRows.filter(([, , key]) => primaryIndicatorKeys.has(key));
  const additionalIndicators = indicatorRows.filter(([, , key]) => !primaryIndicatorKeys.has(key));
  return <div className="assessment-detail-stack">
    {result.status === "not_calibrated" && <SummaryCallout title="Financial indicators processed" tone="info" icon={CheckCircle2}>No calibrated credit score was generated.</SummaryCallout>}
    {result.simulation && <SummaryCallout title="Demo analysis completed" tone="info" icon={CheckCircle2}>{result.summary}</SummaryCallout>}
    {result.score !== null && result.score !== undefined && <MetricCard label={result.simulation ? "Synthetic demo score" : "Score returned"} value={String(result.score)} icon={BarChart3} />}
    {result.synthetic_cashflow_stress_probability !== undefined && <MetricCard label="Synthetic stress probability" value={`${(Number(result.synthetic_cashflow_stress_probability) * 100).toFixed(1)}%`} icon={Info} />}
    {result.model && <p className="assessment-muted">Model · {result.model} · {statusLabels[result.status] || fieldLabel(result.status)}</p>}
    <SectionTitle icon={BarChart3} title="Key financial indicators" />
    <DataGrid items={primaryIndicators} currencyKeys={currencyKeys} />
    {additionalIndicators.length > 0 && <details className="assessment-disclosure">
      <summary>More indicators</summary>
      <div className="assessment-disclosure-body"><DataGrid items={additionalIndicators} currencyKeys={currencyKeys} /></div>
    </details>}
    {result.summary && <details className="assessment-disclosure"><summary>Scoring note</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
  </div>;
}

function ComplianceDetail({ result }) {
  const flags = Array.isArray(result.flags) ? result.flags : [];
  const screenings = Object.entries(result.screenings || {});
  return <div className="assessment-detail-stack">
    <div className="assessment-metric-grid assessment-metric-grid-compact">
      {result.ruleset_version && <MetricCard label="Ruleset version" value={result.ruleset_version} icon={ShieldCheck} />}
      <MetricCard label="Findings returned" value={String(flags.length)} icon={Info} />
    </div>
    <SectionTitle icon={Scale} title="Compliance findings" />
    {flags.length ? <div className="assessment-flag-list">{flags.map((flag, index) => <article className="assessment-flag" key={`${flag.rule_id || "flag"}-${index}`}>
      <div className="assessment-flag-meta">
        <span className="assessment-rule-id">{flag.rule_id || "Rule ID not returned"}</span>
        <StatusBadge state="info">{fieldLabel(flag.severity || "review")}</StatusBadge>
      </div>
      <p>{flag.message || "No message returned."}</p>
    </article>)}</div> : <div className="assessment-empty-inline">No configured-rule flags. Other checks may not have run.</div>}
    {screenings.length > 0 && <details className="assessment-disclosure">
      <summary>Screening availability</summary>
      <div className="assessment-disclosure-body"><DataGrid items={screenings.map(([key, value]) => [fieldLabel(key), value, key])} /></div>
    </details>}
    {result.summary && <details className="assessment-disclosure"><summary>Compliance summary</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
  </div>;
}

function DecisionDetail({ result }) {
  const limitations = Array.isArray(result.limitations) ? result.limitations : [];
  const failures = Array.isArray(result.failed_agents) ? result.failed_agents : [];
  return <div className="assessment-detail-stack">
    {result.recommendation && <SummaryCallout title="Preliminary recommendation" icon={ClipboardCheck} tone="info">{result.recommendation}</SummaryCallout>}
    <DataGrid items={[
      ["Compliance flags", result.compliance_flag_count, "compliance_flag_count"],
      ["Failed agents", failures.length ? failures.join(", ") : undefined, "failed_agents"],
    ]} />
    {failures.length > 0 && <SummaryCallout title="Agent failures require attention" icon={AlertTriangle} tone="danger">{failures.join(", ")}</SummaryCallout>}
    {limitations.length > 0 && <details className="assessment-disclosure">
      <summary>Limitations & required review</summary>
      <ul className="assessment-limitation-list assessment-disclosure-body">{limitations.map((limitation, index) => <li key={`${index}-${limitation}`}><Info size={15} />{limitation}</li>)}</ul>
    </details>}
    {result.summary && <details className="assessment-disclosure"><summary>Decision support summary</summary><p className="assessment-muted assessment-disclosure-body">{result.summary}</p></details>}
  </div>;
}

function AgentDetail({ agent, result, execution, assessment }) {
  if (!result) return <div className="assessment-empty-state">
    {execution.state === "running" ? <Loader2 className="assessment-spin" size={22} /> : <Clock3 size={22} />}
    <h4>{execution.state === "running" ? "Agent is processing" : "Result not available yet"}</h4>
    <p>{execution.state === "running" ? "This result will update automatically as the assessment progresses." : "This agent has not returned a result in the current assessment."}</p>
    {assessment?.status === "failed" && <p className="assessment-empty-note">The overall assessment failed before this result was recorded.</p>}
  </div>;

  let content;
  if (agent.key === "document") content = <DocumentAgentDetail result={result} />;
  else if (agent.key === "income") content = <IncomeAgentDetail result={result} />;
  else if (agent.key === "credit_scoring") content = <CreditScoringDetail result={result} />;
  else if (agent.key === "compliance") content = <ComplianceDetail result={result} />;
  else content = <DecisionDetail result={result} />;

  return <div className="assessment-detail-panel">
    {content}
    <details className="assessment-disclosure assessment-raw-output">
      <summary>View complete agent output</summary>
      <pre>{JSON.stringify(result, null, 2)}</pre>
    </details>
    {result.llm_summary && <div className="assessment-agent-summary">
      <div className="assessment-summary-heading"><Info size={14} />Agent summary</div>
      <p className="assessment-detail-summary">{result.llm_summary}</p>
    </div>}
  </div>;
}

function AgentStatusIcon({ state }) {
  if (state === "completed") return <CheckCircle2 size={17} />;
  if (state === "running") return <Loader2 size={17} className="assessment-spin" />;
  if (state === "failed") return <AlertTriangle size={17} />;

  return <Circle size={17} />;
}

function AssessmentOverview({ results, assessment }) {
  const decision = results.decision;
  const income = results.income;
  const compliance = results.compliance;
  const document = results.document;
  const credit = results.credit_scoring;

  return <section className="assessment-overview">
    <div className="assessment-overview-heading">
      <div><p className="assessment-kicker">At a glance</p><h2>Assessment summary</h2></div>
      {assessment?.status === "running" && <span className="assessment-live"><span />Live</span>}
    </div>
    {decision?.recommendation && <SummaryCallout title="Decision support available" icon={ClipboardCheck} tone="info">{decision.recommendation}</SummaryCallout>}
    <div className="assessment-overview-grid">
      <MetricCard
        label="Likely income"
        value={income?.likely_income_total !== undefined ? formatCurrency(income.likely_income_total) : income?.status === "no_data" ? "No statement" : "—"}
        note={income?.transaction_count !== undefined ? `${income.transaction_count} transactions` : "Bank statement analysis"}
        icon={TrendingUp}
      />
      <MetricCard
        label="Compliance"
        value={compliance ? (Array.isArray(compliance.flags) ? String(compliance.flags.length) : "—") : "—"}
        note="Flags"
        icon={ShieldCheck}
      />
      <MetricCard
        label="Documents"
        value={Array.isArray(document?.documents) ? String(document.documents.length) : "—"}
        note={document?.simulation ? "Simulated processing result" : "Processing status"}
        icon={FileText}
      />
    </div>
    {assessment?.results?.summary_generation?.status === "completed" && assessment.results.summary_generation.overall_summary && (
      <div className="assessment-local-summary">
        <div className="assessment-summary-heading"><Info size={14} />Full assessment summary
          {assessment.results.summary_generation.model && <span className="assessment-summary-model">Local summary · {assessment.results.summary_generation.model}</span>}
        </div>
        <p>{assessment.results.summary_generation.overall_summary}</p>
      </div>
    )}
    {assessment?.results?.summary_generation?.status === "unavailable" && (
      <div className="assessment-summary-unavailable">
        <Info size={15} />
        <span><strong>Summary unavailable</strong>{assessment.results.summary_generation.error_summary || "No summary returned."}</span>
      </div>
    )}
  </section>;
}

const applicationDecisionOptions = [
  { status: "Approved", label: "Approve" },
  { status: "Information Requested", label: "Request information" },
  { status: "Rejected", label: "Decline" },
];

export function AssessmentPage({ applicationId, user, signOut, nav, onNavigateDashboard }) {
  const decisionSectionRef = React.useRef(null);
  const [data, setData] = React.useState(null);
  const [selectedAgent, setSelectedAgent] = React.useState("income");
  const [loading, setLoading] = React.useState(true);
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [decisionTarget, setDecisionTarget] = React.useState(null);
  const [decisionReason, setDecisionReason] = React.useState("");
  const [decisionError, setDecisionError] = React.useState("");
  const [decisionSaving, setDecisionSaving] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const assessment = data?.assessment;
  const results = assessment?.results || {};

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

  async function submitApplicationDecision(event) {
    event.preventDefault();
    if (!decisionTarget || decisionSaving) return;
    const reason = decisionReason.trim();
    if (!reason) {
      setDecisionError("Enter a reason that will be shared with the applicant.");
      return;
    }

    setDecisionSaving(true);
    setDecisionError("");
    try {
      const { data: updatedApplication } = await api.post(
        `/api/officer/applications/${applicationId}/review`,
        { status: decisionTarget, reason },
      );
      setData((current) => current ? { ...current, application: updatedApplication } : current);
      setDecisionTarget(null);
      setDecisionReason("");
    } catch (requestError) {
      setDecisionError(requestError.response?.data?.detail || requestError.message || "Unable to save the financing decision.");
    } finally {
      setDecisionSaving(false);
    }
  }

  function chooseApplicationDecision(status) {
    setDecisionTarget(status);
    setDecisionReason("");
    setDecisionError("");
  }

  const selected = agentList.find(({ key }) => key === selectedAgent) || agentList[0];
  const doneCount = agentList.filter(({ key }) => Boolean(results[key])).length;
  const application = data?.application;
  const selectedIndex = agentList.findIndex(({ key }) => key === selected.key);
  const selectedExecution = agentStatus(selected, selectedIndex, results, assessment);
  const applicantName = data?.kyc?.full_name || (application ? `Applicant ${application.user_id.slice(0, 8)}` : "Applicant");
  return <AppShell role="bank_officer" user={user} signOut={signOut} active="applications" setActive={onNavigateDashboard} nav={nav}>
    <div className="assessment-page">
      <div className="assessment-toolbar">
        <button type="button" onClick={() => onNavigateDashboard("applications")} className="assessment-back">
          <ArrowLeft size={15} /> Financing requests
        </button>
        <div className="assessment-actions">
          <button type="button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} className="assessment-button assessment-button-secondary">
            <RefreshCw size={15} className={loading ? "assessment-spin" : ""} /> Refresh
          </button>
          <button type="button" onClick={startAssessment} disabled={starting || assessment?.status === "running"} className="assessment-button assessment-button-primary">
            {starting || assessment?.status === "running" ? <Loader2 size={15} className="assessment-spin" /> : <Activity size={15} />}
            {starting ? "Starting..." : assessment?.status === "running" ? "Agents running" : assessment ? "Run assessment again" : "Start assessment"}
          </button>
        </div>
      </div>
      {error && <div role="alert" className="assessment-error"><AlertTriangle size={17} /><span>{error}</span></div>}
      {loading && !data ? <div className="assessment-loading"><Loader2 size={20} className="assessment-spin" />Loading assessment workspace...</div> : !data ? <div className="assessment-error-card">
        <AlertTriangle size={20} /><div><strong>Unable to load this financing request</strong><p>{error || "No application details were returned."}</p></div>
      </div> : <>
        <section className="assessment-applicant">
          <div className="assessment-applicant-main">
            <div className="assessment-applicant-heading">
              <span className="assessment-avatar">{applicantName.slice(0, 1).toUpperCase()}</span>
              <div className="assessment-applicant-title">
                <p className="assessment-kicker">Credit underwriting · applicant</p>
                <h1>{applicantName}</h1>
                <p className="assessment-request-id">Financing request <span>{application?.id || applicationId}</span></p>
              </div>
              <StatusBadge state={
                assessment?.status === "failed" ? "failed"
                  : assessment?.status === "running" ? "running"
                    : assessment ? "completed" : "pending"
              }>
                {assessment?.status === "failed"
                  ? "Failed"
                  : assessment?.status === "running"
                    ? "Running"
                    : assessment ? "Completed" : "Not started"}
              </StatusBadge>
            </div>
            <div className="assessment-applicant-metadata">
              <div><span>Requested amount</span><strong>{application?.requested_amount !== undefined ? formatCurrency(application.requested_amount) : "—"}</strong></div>
              <div><span>Loan purpose</span><strong>{application?.financing_purpose || "—"}</strong></div>
              <div><span>Repayment duration</span><strong>{application?.requested_tenure_months !== undefined ? `${application.requested_tenure_months} months` : "—"}</strong></div>
            </div>
          </div>
          {assessment?.error_summary && <SummaryCallout title="Assessment error" tone="danger" icon={AlertTriangle}>{assessment.error_summary}</SummaryCallout>}
        </section>

            {assessment?.status === "completed" && !["Approved", "Rejected"].includes(application?.status) && (
              <div className="assessment-review-prompt">
                <div className="assessment-review-prompt-copy">
                  <span className="assessment-review-prompt-icon"><ClipboardCheck size={17} /></span>
                  <div><strong>Ready for officer review</strong><p>Review findings and share an outcome.</p></div>
                </div>
                <button type="button" onClick={() => {
                  decisionSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  decisionSectionRef.current?.focus({ preventScroll: true });
                }} className="assessment-button assessment-button-primary">Review request <ArrowLeft size={14} className="assessment-review-arrow" /></button>
              </div>
            )}

        <section className="assessment-agent-board" aria-label="Agent results">
          <div className="assessment-agent-board-heading">
            <div className="assessment-section-head">
              <div><p className="assessment-kicker">Execution</p><h2>Choose an agent to explore its results</h2></div>
              <span className="assessment-progress-count">{doneCount} of {agentList.length} results received</span>
            </div>
          </div>
          <div className="assessment-agent-cards">
            {agentList.map((agent, index) => {
              const result = results[agent.key];
              const execution = agentStatus(agent, index, results, assessment);
              const Icon = agent.icon;
              const isSelected = selectedAgent === agent.key;
              return <button
                type="button"
                key={agent.key}
                onClick={() => setSelectedAgent(agent.key)}
                aria-pressed={isSelected}
                className={`assessment-agent-card ${isSelected ? "is-selected" : ""} assessment-agent-card-${execution.state}`}
              >
                <span className={`assessment-agent-card-icon assessment-state-${execution.state}`}><Icon size={19} /><span className="assessment-agent-card-status"><AgentStatusIcon state={execution.state} /></span></span>
                <span className="assessment-agent-card-content">
                  <span className="assessment-agent-card-topline">
                    <span className="assessment-agent-name">{agent.title}</span>
                    {execution.state === "completed" && <CheckCircle2 className="assessment-state-completed" size={15} aria-label="Completed" />}
                  </span>
                  <span className="assessment-agent-description">{conciseSummary(agent.key, result, execution)}</span>
                  <span className="assessment-agent-card-footer"><StatusBadge state={execution.state}>{execution.state === "running" ? "Running now" : execution.label}</StatusBadge><span>View output <ArrowRight size={12} /></span></span>
                </span>
              </button>;
            })}
          </div>
        </section>

        <section aria-live="polite" aria-label={`${selected.title} full result`} className="assessment-details">
            <div className="assessment-details-header">
              <div className="assessment-details-title">
                <span className={`assessment-agent-icon assessment-state-${selectedExecution.state}`}><selected.icon size={18} /></span>
                <div><p className="assessment-kicker">Complete agent output</p><h3>{selected.title}</h3></div>
              </div>
              <StatusBadge state={selectedExecution.state}>{selectedExecution.label}</StatusBadge>
            </div>
            <AgentDetail agent={selected} result={results[selected.key]} execution={selectedExecution} assessment={assessment} />
        </section>

        <AssessmentOverview results={results} assessment={assessment} />

        <section className="assessment-decision" ref={decisionSectionRef} tabIndex={-1} aria-labelledby="financing-outcome-title">
          <div className="assessment-decision-heading">
            <div>
            <p className="assessment-kicker">Officer decision</p>
            <h2 id="financing-outcome-title">Request outcome</h2>
            </div>
            {application?.status && <StatusBadge state={
              application.status === "Approved" ? "completed"
                : application.status === "Rejected" ? "failed"
                  : application.status === "Information Requested" ? "info" : "pending"
            }>{application.status}</StatusBadge>}
          </div>
          {application?.decision_reason && <div className="assessment-current-decision">
            <strong>Reason shared with applicant</strong><p>{application.decision_reason}</p>
          </div>}
          {assessment?.status === "completed" ? <>
            <div className="assessment-decision-options">
              {applicationDecisionOptions.map((option) => <button
                type="button"
                key={option.status}
                disabled={decisionSaving}
                onClick={() => chooseApplicationDecision(option.status)}
                className={`assessment-decision-option assessment-decision-option-${option.status === "Approved" ? "approve" : option.status === "Rejected" ? "reject" : "information"}`}
              >
                <strong>{option.label}</strong>
              </button>)}
            </div>
            {decisionTarget && <form className="assessment-decision-form" onSubmit={submitApplicationDecision}>
              <label htmlFor="application-decision-reason">
                Reason for {decisionTarget === "Information Requested" ? "the information request" : `this ${decisionTarget.toLowerCase()} decision`}
                <span> Required · visible to the applicant</span>
              </label>
              <textarea
                id="application-decision-reason"
                value={decisionReason}
                onChange={(event) => setDecisionReason(event.target.value)}
                rows={4}
                maxLength={1000}
                required
                disabled={decisionSaving}
                placeholder={decisionTarget === "Information Requested" ? "Explain what information the applicant should provide..." : "Summarize the basis for this decision..."}
              />
              <div className="assessment-decision-form-footer">
                <span>{decisionReason.length}/1000 characters</span>
                <div>
                  <button type="button" className="assessment-button assessment-button-secondary" disabled={decisionSaving} onClick={() => { setDecisionTarget(null); setDecisionError(""); }}>Cancel</button>
                  <button type="submit" className="assessment-button assessment-button-primary" disabled={decisionSaving || !decisionReason.trim()}>
                    {decisionSaving && <Loader2 size={14} className="assessment-spin" />}
                    {decisionSaving ? "Saving outcome..." : "Share outcome with applicant"}
                  </button>
                </div>
              </div>
              {decisionError && <p role="alert" className="assessment-decision-error">{decisionError}</p>}
            </form>}
          </> : <div className="assessment-decision-locked">
            <Clock3 size={16} />
            <span>A successful, completed assessment is required before recording an outcome.</span>
          </div>}
          <p className="assessment-decision-footnote">Approval records this request outcome; financing terms and disbursement follow the bank’s process.</p>
        </section>

        <p className="assessment-human-review"><ShieldCheck size={16} /><span>Decision support only · Verify evidence before deciding.</span></p>
      </>}
      <ClarifyChat selectedAgent={selected.key} />
    </div>
  </AppShell>;
}

