import React from 'react';
import { ArrowRight, Loader2, Plus, Upload } from 'lucide-react';
import { api } from '../../lib/api.js';
import { BusyLabel, Field, PageHeader, Status } from '../../components/common.jsx';
export function KycPage({ kyc, documents, refresh, setActive }) {
  const [form, setForm] = React.useState({
    full_name: kyc?.full_name || "", date_of_birth: kyc?.date_of_birth || "", phone: kyc?.phone || "",
    address: kyc?.address || "", district: kyc?.district || "", citizenship_number: kyc?.citizenship_number || "",
    additional_identity_info: kyc?.additional_identity_info || "",
  });
  const [file, setFile] = React.useState(null);
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  React.useEffect(() => {
    if (kyc) setForm((old) => ({
      full_name: kyc.full_name || old.full_name, date_of_birth: kyc.date_of_birth || old.date_of_birth,
      phone: kyc.phone || old.phone, address: kyc.address || old.address, district: kyc.district || old.district,
      citizenship_number: kyc.citizenship_number || old.citizenship_number,
      additional_identity_info: kyc.additional_identity_info || old.additional_identity_info,
    }));
  }, [kyc]);
  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true); setError("");
    try {
      if (!file && !documents.identity.length) throw new Error("Upload a citizenship document before submitting.");
      if (file) {
        const upload = new FormData();
        upload.append("file", file);
        await api.post("/api/documents/identity", upload, { headers: { "Content-Type": "multipart/form-data" } });
      }
      await api.put("/api/kyc", form);
      if (await refresh()) setActive("profile");
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setSubmitting(false); }
  }
  const locked = ["Submitted", "Under Review", "Verified"].includes(kyc?.status);
  return <>
    <PageHeader title="Identity & KYC" subtitle="Submit identity details and citizenship evidence" action={<Status value={kyc?.status || "Not Submitted"} />} />
    {kyc?.status === "Verified" && <div role="status" className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><div className="font-semibold">Identity verified</div><p className="mt-1">The bank has verified your KYC. You can continue building your financial profile.</p></div>}
    {["Submitted", "Under Review"].includes(kyc?.status) && <div role="status" className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"><div className="font-semibold">KYC review in progress</div><p className="mt-1">Your identity details are with the bank for manual review. This status refreshes automatically.</p></div>}
    {kyc?.status === "Needs Correction" && <div role="alert" className="mb-5 rounded-md border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800"><div className="font-semibold">Changes requested</div><p className="mt-1">{kyc.correction_reason || "The bank requested an update to your identity details."}</p></div>}
    {kyc?.status === "Rejected" && <div role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"><div className="font-semibold">KYC not approved</div><p className="mt-1">{kyc.correction_reason || "Contact your bank for more information."}</p></div>}
    {error && <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-5">
      <fieldset disabled={locked || submitting} className="grid gap-4 md:grid-cols-2">
        <Field label="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
        <Field label="Date of birth" type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} required />
        <Field label="Phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
        <Field label="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} required />
        <Field label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required className="md:col-span-2" />
        <Field label="Citizenship number" value={form.citizenship_number} onChange={(e) => setForm({ ...form, citizenship_number: e.target.value })} required />
        <Field label="Additional identity information" value={form.additional_identity_info} onChange={(e) => setForm({ ...form, additional_identity_info: e.target.value })} />
      </fieldset>
      {!locked && <label className="mt-5 flex cursor-pointer items-center rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-600 hover:border-blue-400 hover:bg-blue-50/40">
        <Upload size={18} className="mr-3 text-slate-500" /><span>{file ? file.name : documents.identity.length ? `${documents.identity.length} identity document(s) on file · choose a replacement` : "Upload citizenship document (PDF, JPG, PNG, WebP · max 10 MB)"}</span><input type="file" disabled={submitting} accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => setFile(e.target.files[0])} />
      </label>}
      {!locked && <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Your information is securely submitted for manual bank review.</p><button disabled={submitting} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={submitting} idle={<>Save & continue<ArrowRight size={15} className="ml-2" /></>} loading={file ? "Uploading & submitting..." : "Submitting..."} /></button></div>}
      {locked && <div className="mt-5 flex items-center justify-between rounded-md bg-slate-50 p-4"><span className="text-sm text-slate-600">Identity details submitted. You can begin your financial profile while the bank reviews them.</span><button type="button" onClick={() => setActive("profile")} className="inline-flex items-center text-sm font-medium text-blue-700">Continue<ArrowRight size={15} className="ml-1" /></button></div>}
    </form>
  </>;
}

export function FinancialProfilePage({ financial, refresh, setActive }) {
  const p = financial.profile || {};
  const [form, setForm] = React.useState({
    employment_type: p.employment_type || "", occupation: p.occupation || "", business_or_employer_name: p.business_or_employer_name || "",
    income_pattern: p.income_pattern || "regular", income_history_months: p.income_history_months || 0,
    income_stability_description: p.income_stability_description || "", average_monthly_income: p.average_monthly_income || "",
    monthly_household_expenses: p.monthly_household_expenses || "", existing_monthly_loan_installments: p.existing_monthly_loan_installments || "",
    savings_balance: p.savings_balance || "", number_of_dependents: p.number_of_dependents || 0,
  });
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { if (p.id) setForm({
    employment_type: p.employment_type, occupation: p.occupation, business_or_employer_name: p.business_or_employer_name || "",
    income_pattern: p.income_pattern, income_history_months: p.income_history_months,
    income_stability_description: p.income_stability_description || "", average_monthly_income: p.average_monthly_income,
    monthly_household_expenses: p.monthly_household_expenses, existing_monthly_loan_installments: p.existing_monthly_loan_installments,
    savings_balance: p.savings_balance, number_of_dependents: p.number_of_dependents,
  }); }, [financial.profile]);
  async function save(e, continueFlow = true) {
    e.preventDefault();
    if (saving) return;
    setSaving(true); setError("");
    try {
      const payload = { ...form, income_history_months: Number(form.income_history_months), average_monthly_income: Number(form.average_monthly_income),
        monthly_household_expenses: Number(form.monthly_household_expenses), existing_monthly_loan_installments: Number(form.existing_monthly_loan_installments),
        savings_balance: Number(form.savings_balance), number_of_dependents: Number(form.number_of_dependents) };
      await api.put("/api/financial-profile", payload);
      if (await refresh() && continueFlow) setActive("sources");
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setSaving(false); }
  }
  const locked = ["Submitted", "Under Review", "Verified"].includes(financial.status);
  return <>
    <PageHeader title="Financial profile" subtitle="Describe your employment and household finances" action={<Status value={financial.status} />} />
    {financial.profile?.correction_reason && <div className="mb-5 rounded-md border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">Correction requested: {financial.profile.correction_reason}</div>}
    {error && <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <form onSubmit={save} className="rounded-lg border border-slate-200 bg-white p-5">
      <fieldset disabled={locked || saving} className="grid gap-4 md:grid-cols-2">
        <Field label="Employment type" value={form.employment_type} onChange={(e) => setForm({ ...form, employment_type: e.target.value })} required />
        <Field label="Occupation" value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} required />
        <Field label="Business or employer name" value={form.business_or_employer_name} onChange={(e) => setForm({ ...form, business_or_employer_name: e.target.value })} />
        <Field as="select" label="Income pattern" value={form.income_pattern} onChange={(e) => setForm({ ...form, income_pattern: e.target.value })}><option value="regular">Regular</option><option value="seasonal">Seasonal</option><option value="irregular">Irregular</option></Field>
        <Field label="Income history (months)" type="number" min="0" value={form.income_history_months} onChange={(e) => setForm({ ...form, income_history_months: e.target.value })} required />
        <Field label="Number of dependents" type="number" min="0" value={form.number_of_dependents} onChange={(e) => setForm({ ...form, number_of_dependents: e.target.value })} required />
        <Field label="Average monthly income (NPR)" type="number" min="0" value={form.average_monthly_income} onChange={(e) => setForm({ ...form, average_monthly_income: e.target.value })} required />
        <Field label="Monthly household expenses (NPR)" type="number" min="0" value={form.monthly_household_expenses} onChange={(e) => setForm({ ...form, monthly_household_expenses: e.target.value })} required />
        <Field label="Existing monthly loan installments (NPR)" type="number" min="0" value={form.existing_monthly_loan_installments} onChange={(e) => setForm({ ...form, existing_monthly_loan_installments: e.target.value })} required />
        <Field label="Savings balance (NPR)" type="number" min="0" value={form.savings_balance} onChange={(e) => setForm({ ...form, savings_balance: e.target.value })} required />
        <Field as="textarea" label="Description of income stability" value={form.income_stability_description} onChange={(e) => setForm({ ...form, income_stability_description: e.target.value })} className="md:col-span-2" />
      </fieldset>
      {!locked && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4"><p className="text-xs text-slate-500">Your profile stays a draft until you review and submit it.</p><div className="flex gap-2"><button type="button" disabled={saving} onClick={(e) => save(e, false)} className="h-10 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"><BusyLabel busy={saving} idle="Save draft" loading="Saving..." /></button><button disabled={saving} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={saving} idle={<>Save & continue<ArrowRight size={15} className="ml-2" /></>} loading="Saving..." /></button></div></div>}
      {locked && <div className="mt-5 flex items-center justify-between rounded-md bg-slate-50 p-4"><span className="text-sm text-slate-600">Your profile has been submitted for review.</span><button type="button" onClick={() => setActive("review")} className="inline-flex items-center text-sm font-medium text-blue-700">View status<ArrowRight size={15} className="ml-1" /></button></div>}
    </form>
  </>;
}

export function IncomeSourcesPage({ financial, refresh, setActive }) {
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState(null);
  const [form, setForm] = React.useState({ source_type: "Agriculture", description: "", estimated_amount: "", amount_period: "monthly", frequency: "monthly", active: true });
  async function save(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true); setError("");
    try {
      await api.post("/api/income-sources", { ...form, estimated_amount: Number(form.estimated_amount) });
      setShow(false); setForm({ source_type: "Agriculture", description: "", estimated_amount: "", amount_period: "monthly", frequency: "monthly", active: true }); await refresh();
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setSaving(false); }
  }
  async function remove(id) {
    if (deletingId) return;
    setDeletingId(id); setError("");
    try { await api.delete(`/api/income-sources/${id}`); await refresh(); }
    catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setDeletingId(null); }
  }
  const locked = ["Submitted", "Under Review", "Verified"].includes(financial.status);
  return <>
    <PageHeader title="Income sources" subtitle="Add every source that contributes to household income" action={!locked && <button onClick={() => setShow(true)} className="flex items-center rounded-md bg-navy px-3 py-2 text-sm font-medium text-white"><Plus size={16} className="mr-2" />Add source</button>} />
    {error && <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {show && <form onSubmit={save} className="mb-5 rounded-lg border border-slate-200 bg-white p-5">
      <div className="grid gap-4 md:grid-cols-3">
        <Field as="select" label="Source type" value={form.source_type} onChange={(e) => setForm({ ...form, source_type: e.target.value })}>
          {["Agriculture","Small business","Salary","Freelancing","Daily wages","Rental income","Remittance","Other"].map((v) => <option key={v}>{v}</option>)}
        </Field>
        <Field label="Estimated amount (NPR)" type="number" min="0" value={form.estimated_amount} onChange={(e) => setForm({ ...form, estimated_amount: e.target.value })} required />
        <Field as="select" label="Amount period" value={form.amount_period} onChange={(e) => setForm({ ...form, amount_period: e.target.value })}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="seasonal">Seasonal</option><option value="annual">Annual</option></Field>
        <Field as="select" label="Frequency" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="seasonal">Seasonal</option><option value="irregular">Irregular</option></Field>
        <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="md:col-span-2" />
      </div>
      <div className="mt-4 flex gap-3"><button disabled={saving} className="rounded-md bg-navy px-4 py-2 text-sm font-medium text-white disabled:opacity-60"><BusyLabel busy={saving} idle="Save source" loading="Saving..." /></button><button type="button" disabled={saving} onClick={() => setShow(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm disabled:opacity-60">Cancel</button></div>
    </form>}
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      {financial.sources.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No income sources have been added.</div> : <table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Source</th><th className="px-5 py-3">Estimated amount</th><th className="px-5 py-3">Pattern</th><th className="px-5 py-3"></th></tr></thead><tbody>{financial.sources.map((s) => <tr key={s.id} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4"><div className="font-medium text-navy">{s.source_type}</div><div className="mt-0.5 text-xs text-slate-500">{s.description || "No description"}</div></td><td className="px-5 py-4">NPR {Number(s.estimated_amount).toLocaleString()}<div className="text-xs text-slate-500">per {s.amount_period}</div></td><td className="px-5 py-4 capitalize">{s.frequency}</td><td className="px-5 py-4 text-right">{!locked && <button disabled={Boolean(deletingId)} onClick={() => remove(s.id)} className="inline-flex items-center text-sm text-red-600 disabled:opacity-50">{deletingId === s.id ? <><Loader2 size={14} className="mr-1 animate-spin" />Deleting</> : "Delete"}</button>}</td></tr>)}</tbody></table>}
    </div>
    <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{financial.sources.length ? `${financial.sources.length} income source(s) added.` : "Add at least one source to continue. Seasonal and irregular income are supported."}</p>
      <button disabled={!financial.sources.length} onClick={() => setActive("documents")} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">Continue<ArrowRight size={15} className="ml-2" /></button>
    </div>
  </>;
}
