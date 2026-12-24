import React from 'react';
import { Upload } from 'lucide-react';
import { api } from '../../lib/api.js';
import { BusyLabel, Field, PageHeader, Status } from '../../components/common.jsx';
export function selectedCollateralNames(application, assets) {
  const selectedIds = application.selected_collateral_asset_ids || [];
  if (!selectedIds.length) return "None";
  return selectedIds.map((id) => {
    const asset = assets.find((item) => item.id === id);
    return asset?.asset_type === "land" ? "Land" : asset?.asset_type || "Declared asset";
  }).join(", ");
}

export function FinancingPage({ kyc, financial, assets, applications, refresh }) {
  const [form, setForm] = React.useState({ requested_amount: "", financing_purpose: "", requested_tenure_months: "", additional_information: "", selected_collateral_asset_ids: [] });
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true); setError("");
    try {
      await api.post("/api/loan-applications", { ...form, requested_amount: Number(form.requested_amount), requested_tenure_months: Number(form.requested_tenure_months) });
      setForm({ requested_amount: "", financing_purpose: "", requested_tenure_months: "", additional_information: "", selected_collateral_asset_ids: [] }); await refresh();
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setSubmitting(false); }
  }
  const eligible = kyc?.status === "Verified" && financial.status === "Verified";
  return <>
    <PageHeader title="Financing request" subtitle="Submit a request using your verified financial profile" />
    {!eligible && <div className="mb-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Both Identity & KYC and the Financial Profile must be verified before submission.</div>}
    {error && <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {eligible && <form onSubmit={submit} className="mb-6 rounded-lg border border-slate-200 bg-white p-5">
      <fieldset disabled={submitting} className="grid gap-4 md:grid-cols-2">
        <Field label="Requested amount (NPR)" type="number" min="1" value={form.requested_amount} onChange={(e) => setForm({ ...form, requested_amount: e.target.value })} required />
        <Field label="Requested tenure (months)" type="number" min="1" value={form.requested_tenure_months} onChange={(e) => setForm({ ...form, requested_tenure_months: e.target.value })} required />
        <Field label="Financing purpose" value={form.financing_purpose} onChange={(e) => setForm({ ...form, financing_purpose: e.target.value })} required className="md:col-span-2" />
        <Field as="textarea" label="Additional information" value={form.additional_information} onChange={(e) => setForm({ ...form, additional_information: e.target.value })} className="md:col-span-2" />
      </fieldset>
      <fieldset disabled={submitting} className="mt-5 rounded-lg border border-slate-200 p-4">
        <legend className="px-2 text-sm font-semibold text-navy">Collateral / security <span className="font-normal text-slate-500">(optional)</span></legend>
        <p className="mb-3 text-xs leading-5 text-slate-500">Choose assets you are offering as security for this request. The bank will review ownership and eligibility; adding an asset does not mean it is accepted as collateral.</p>
        {assets.length ? <div className="grid gap-2 sm:grid-cols-2">{assets.map((asset) => {
          const eligibleCollateral = !asset.already_pledged && ["sole", "shared"].includes(asset.ownership_status) && asset.documents?.length > 0;
          const checked = form.selected_collateral_asset_ids.includes(asset.id);
          return <label key={asset.id} className={`flex gap-3 rounded-md border p-3 ${eligibleCollateral ? "cursor-pointer border-slate-200 hover:border-blue-300" : "cursor-not-allowed border-slate-100 bg-slate-50 opacity-70"}`}>
            <input type="checkbox" disabled={!eligibleCollateral} checked={checked} onChange={(e) => setForm({ ...form, selected_collateral_asset_ids: e.target.checked ? [...form.selected_collateral_asset_ids, asset.id] : form.selected_collateral_asset_ids.filter((id) => id !== asset.id) })} className="mt-1" />
            <span className="min-w-0"><span className="block text-sm font-medium capitalize text-slate-800">{asset.asset_type === "land" ? "Land / property" : asset.asset_type}</span><span className="block truncate text-xs text-slate-500">{asset.location} · NPR {Number(asset.estimated_market_value).toLocaleString()}</span><span className="mt-1 block text-xs text-slate-500">{asset.already_pledged ? "Already pledged" : !["sole", "shared"].includes(asset.ownership_status) ? "Not applicant-owned" : !asset.documents?.length ? "Upload ownership evidence first" : asset.ownership_status === "shared" ? "Shared ownership may require consent" : `${asset.documents.length} ownership document(s)`}</span></span>
          </label>;
        })}</div> : <p className="text-sm text-slate-500">No assets declared. You can submit this request without collateral.</p>}
      </fieldset>
      <button disabled={submitting} className="mt-5 inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={submitting} idle="Submit financing request" loading="Submitting request..." /></button>
    </form>}
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-semibold text-navy">Your financing requests</h2>
      <button type="button" onClick={refresh} className="text-xs font-medium text-blue-700 hover:text-blue-900">Refresh status</button>
    </div>
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {applications.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No financing requests submitted.</div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">Tenure</th><th className="px-5 py-3">Security offered</th><th className="px-5 py-3">Status & bank note</th></tr></thead><tbody>{applications.map((a) => <tr key={a.id} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4 font-medium text-navy">NPR {Number(a.requested_amount).toLocaleString()}</td><td className="px-5 py-4">{a.financing_purpose}</td><td className="px-5 py-4">{a.requested_tenure_months} months</td><td className="px-5 py-4">{selectedCollateralNames(a, assets)}</td><td className="px-5 py-4"><Status value={a.status} />{a.decision_reason && <p className="mt-2 max-w-sm whitespace-pre-wrap text-xs leading-5 text-slate-600"><span className="font-medium text-slate-700">Bank note:</span> {a.decision_reason}</p>}{a.status === "Approved" && <p className="mt-2 max-w-sm text-xs leading-5 text-slate-500">The request is approved. The bank will communicate any next steps and financing terms.</p>}</td></tr>)}</tbody></table>}
    </div>
  </>;
}
