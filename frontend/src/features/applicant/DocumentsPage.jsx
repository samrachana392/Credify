import React from 'react';
import { ArrowRight, Check, Eye, Loader2, Upload } from 'lucide-react';
import { api } from '../../lib/api.js';
import { BusyLabel, DocumentLinks, Field, PageHeader, Status } from '../../components/common.jsx';
export function DocumentsPage({ documents, refresh, setActive }) {
  const [category, setCategory] = React.useState("financial");
  const [file, setFile] = React.useState(null);
  const [error, setError] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [previewingId, setPreviewingId] = React.useState(null);
  const isCsv = file?.name?.toLowerCase().endsWith(".csv");
  async function upload(e) {
    e.preventDefault();
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    try { const form = new FormData(); form.append("file", file); await api.post(`/api/documents/${category}`, form, { headers: { "Content-Type": "multipart/form-data" } }); setFile(null); await refresh(); }
    catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setUploading(false); }
  }
  async function preview(id) {
    if (previewingId) return;
    setPreviewingId(id); setError("");
    try {
      const { data } = await api.post(`/api/documents/${id}/signed-url`);
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setPreviewingId(null); }
  }
  const all = [...documents.identity, ...documents.financial];
  return <>
    <PageHeader title="Documents" subtitle="Private financial and identity evidence" />
    {error && <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <form onSubmit={upload} className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-5">
      <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Document category</span><select disabled={uploading} value={category} onChange={(e) => { setCategory(e.target.value); setFile(null); }} className="h-10 rounded-md border border-slate-300 px-3 text-sm disabled:opacity-60"><option value="financial">Financial evidence</option><option value="identity">Identity document</option></select></label>
      <label className={`flex h-10 items-center rounded-md border border-slate-300 px-3 text-sm text-slate-600 ${uploading ? "cursor-wait opacity-60" : "cursor-pointer"}`}><Upload size={16} className="mr-2" />{file ? file.name : "Choose file"}<input type="file" disabled={uploading} accept={category === "financial" ? ".pdf,.jpg,.jpeg,.png,.webp,.csv" : ".pdf,.jpg,.jpeg,.png,.webp"} className="hidden" onChange={(e) => setFile(e.target.files[0])} /></label>
      {isCsv && <span className="text-xs text-slate-500">Bank statement CSV · headers and transaction rows are validated on upload.</span>}
      <button disabled={!file || uploading} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"><BusyLabel busy={uploading} idle="Upload securely" loading="Uploading..." /></button>
    </form>
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {all.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No documents uploaded.</div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">File</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Size</th><th></th></tr></thead><tbody>{all.map((d) => <tr key={d.id} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4 font-medium text-navy">{d.file_name}</td><td className="px-5 py-4">{d.mime_type === "text/csv" ? "Bank statement CSV" : d.document_type}</td><td className="px-5 py-4">{(d.file_size / 1024).toFixed(0)} KB</td><td className="px-5 py-4 text-right"><button disabled={Boolean(previewingId)} onClick={() => preview(d.id)} className="inline-flex items-center text-sm text-blue-700 disabled:opacity-50">{previewingId === d.id ? <><Loader2 size={14} className="mr-1 animate-spin" />Opening</> : <><Eye size={14} className="mr-1" />Preview</>}</button></td></tr>)}</tbody></table>}
    </div>
    <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">Financial evidence is optional. Add bank statements as CSV, sales receipts, remittance records, or other relevant proof.</p>
      <button onClick={() => setActive("review")} className="inline-flex h-10 shrink-0 items-center rounded-md bg-navy px-4 text-sm font-medium text-white">Review profile<ArrowRight size={15} className="ml-2" /></button>
    </div>
  </>;
}

export function ReviewPage({ kyc, financial, documents, assets, refresh, setActive }) {
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const profile = financial.profile;
  const alreadySubmitted = ["Submitted", "Under Review", "Verified"].includes(financial.status);
  async function submitProfile() {
    setSubmitting(true); setError("");
    try {
      await api.post("/api/financial-profile/submit");
      if (await refresh()) setActive("overview");
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <>
    <PageHeader title="Review your financial profile" subtitle="Check your details before sending them to the bank for manual review." action={<Status value={financial.status} />} />
    {error && <div role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {financial.status === "Needs Correction" && profile?.correction_reason && <div className="mb-5 rounded-md border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">Bank feedback: {profile.correction_reason}</div>}
    {alreadySubmitted && <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
      {financial.status === "Verified" ? "Your financial profile has been verified. This confirms manual review, not loan approval." : "Your profile is with the bank for manual review. You can continue when the review is complete."}
    </div>}
    <div className="space-y-4">
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-navy">Employment & finances</h2><p className="mt-1 text-xs text-slate-500">Your declared financial profile</p></div><button onClick={() => setActive("profile")} className="text-sm font-medium text-blue-700">Edit</button></div>
        {profile ? <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {[["Occupation", profile.occupation], ["Employment type", profile.employment_type], ["Business / employer", profile.business_or_employer_name || "Not provided"], ["Income pattern", profile.income_pattern], ["Income history", `${profile.income_history_months} months`], ["Average monthly income", `NPR ${Number(profile.average_monthly_income).toLocaleString()}`], ["Household expenses", `NPR ${Number(profile.monthly_household_expenses).toLocaleString()}`], ["Loan installments", `NPR ${Number(profile.existing_monthly_loan_installments).toLocaleString()}`], ["Savings", `NPR ${Number(profile.savings_balance).toLocaleString()}`], ["Dependents", profile.number_of_dependents]].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-medium capitalize text-slate-800">{value}</dd></div>)}
          {profile.income_stability_description && <div className="sm:col-span-2 lg:col-span-3"><dt className="text-xs text-slate-500">Income stability</dt><dd className="mt-1 text-sm text-slate-800">{profile.income_stability_description}</dd></div>}
        </dl> : <div className="p-5 text-sm text-slate-500">Complete your financial profile first. <button onClick={() => setActive("profile")} className="font-medium text-blue-700">Add details</button></div>}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-semibold text-navy">Income sources</h2></div>
        {financial.sources.length ? <div className="divide-y divide-slate-100">{financial.sources.map((source) => <div key={source.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><div><div className="text-sm font-medium text-slate-800">{source.source_type}</div><div className="text-xs text-slate-500">{source.description || source.frequency}</div></div><div className="text-sm font-medium text-slate-800">NPR {Number(source.estimated_amount).toLocaleString()} <span className="font-normal text-slate-500">/ {source.amount_period}</span></div></div>)}</div> : <div className="p-5 text-sm text-slate-500">Add at least one income source before submitting. <button onClick={() => setActive("sources")} className="font-medium text-blue-700">Add income</button></div>}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-navy">Assets & property</h2><p className="mt-1 text-xs text-slate-500">Optional declarations; only selected assets are offered as security in a financing request.</p></div><button onClick={() => setActive("assets")} className="text-sm font-medium text-blue-700">Manage</button></div>
        {assets.length ? <div className="divide-y divide-slate-100">{assets.map((asset) => <div key={asset.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"><div><div className="text-sm font-medium capitalize text-slate-800">{asset.asset_type === "land" ? "Land / property" : asset.asset_type} · {asset.ownership_status} ownership</div><div className="text-xs text-slate-500">{asset.location}{asset.property_identifier ? ` · Ref: ${asset.property_identifier}` : ""}</div></div><div className="text-sm font-medium text-slate-800">NPR {Number(asset.estimated_market_value).toLocaleString()}<div className="text-xs font-normal text-slate-500">{asset.documents?.length || 0} document(s)</div></div></div>)}</div> : <div className="p-5 text-sm text-slate-500">No assets declared. This step is optional.</div>}
      </section>
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-navy">Supporting documents</h2><p className="mt-1 text-xs text-slate-500">Optional evidence attached to your profile</p></div><button onClick={() => setActive("documents")} className="text-sm font-medium text-blue-700">Manage</button></div>
        <div className="p-5 text-sm text-slate-600">{documents.financial.length ? `${documents.financial.length} financial document(s) uploaded` : "No financial documents uploaded."}</div>
      </section>
    </div>
    {!alreadySubmitted && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-5">
      <p className="max-w-xl text-xs leading-5 text-slate-500">By submitting, you confirm these details are accurate to the best of your knowledge. A bank officer will review them manually.</p>
      <button disabled={!profile || !financial.sources.length || submitting} onClick={submitProfile} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">
        {submitting ? "Submitting..." : "Submit for bank review"}<ArrowRight size={15} className="ml-2" />
      </button>
    </div>}
  </>;
}
