import React from 'react';
import { ArrowRight, Loader2, Plus, Upload } from 'lucide-react';
import { api } from '../../lib/api.js';
import { BusyLabel, DocumentLinks, Field, PageHeader, Status } from '../../components/common.jsx';
export function AssetsPage({ assets, financial, refresh, setActive }) {
  const emptyAsset = {
    asset_type: "land",
    description: "",
    ownership_status: "sole",
    location: "",
    property_identifier: "",
    estimated_market_value: "",
    already_pledged: false,
    pledged_details: "",
  };
  const [form, setForm] = React.useState(emptyAsset);
  const [editingId, setEditingId] = React.useState(null);
  const [showForm, setShowForm] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState(null);
  const [error, setError] = React.useState("");
  const locked = !["Draft", "Needs Correction"].includes(financial.status);

  function startEdit(asset) {
    setEditingId(asset.id);
    setForm({
      asset_type: asset.asset_type,
      description: asset.description || "",
      ownership_status: asset.ownership_status,
      location: asset.location,
      property_identifier: asset.property_identifier || "",
      estimated_market_value: asset.estimated_market_value,
      already_pledged: asset.already_pledged,
      pledged_details: asset.pledged_details || "",
    });
    setShowForm(true);
    setError("");
  }
  function cancelEdit() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyAsset);
  }
  async function saveAsset(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true); setError("");
    try {
      const payload = { ...form, estimated_market_value: Number(form.estimated_market_value) };
      if (editingId) await api.patch(`/api/financial-assets/${editingId}`, payload);
      else await api.post("/api/financial-assets", payload);
      if (await refresh()) cancelEdit();
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setSaving(false); }
  }
  async function deleteAsset(id) {
    if (deletingId) return;
    setDeletingId(id); setError("");
    try { await api.delete(`/api/financial-assets/${id}`); await refresh(); }
    catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setDeletingId(null); }
  }

  return <>
    <PageHeader title="Assets & property ownership" subtitle="Declare assets you own or use. You can later choose eligible assets as financing security." action={!locked && financial.profile && <button onClick={() => { cancelEdit(); setShowForm(true); }} className="inline-flex h-9 items-center rounded-md bg-navy px-3 text-sm font-medium text-white"><Plus size={15} className="mr-2" />Add asset</button>} />
    <div className="mb-5 rounded-md border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
      <strong>Optional section.</strong> Land ownership documents such as Lalpurja belong with the land asset below. Declaring an asset does not automatically offer it as collateral.
    </div>
    {error && <div role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {!financial.profile && <div className="mb-5 rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-600">Save your financial profile before adding assets. <button onClick={() => setActive("profile")} className="font-medium text-blue-700">Go to financial profile</button></div>}
    {showForm && <form onSubmit={saveAsset} className="mb-5 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-sm font-semibold text-navy">{editingId ? "Edit asset" : "Add an asset"}</h2>
      <fieldset disabled={saving} className="grid gap-4 md:grid-cols-2">
        <Field as="select" label="Asset type" value={form.asset_type} onChange={(e) => setForm({ ...form, asset_type: e.target.value })}>
          <option value="land">Land</option><option value="house">House / property</option><option value="vehicle">Vehicle</option><option value="equipment">Equipment</option><option value="other">Other</option>
        </Field>
        <Field as="select" label="Ownership status" value={form.ownership_status} onChange={(e) => setForm({ ...form, ownership_status: e.target.value })}>
          <option value="sole">Sole ownership</option><option value="shared">Shared ownership</option><option value="family">Family-owned</option><option value="leased">Leased / rented use</option><option value="other">Other</option>
        </Field>
        <Field label="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
        <Field label="Estimated market value (NPR)" type="number" min="0" value={form.estimated_market_value} onChange={(e) => setForm({ ...form, estimated_market_value: e.target.value })} required />
        <Field label={form.asset_type === "land" ? "Land parcel / plot reference (optional)" : "Registration / asset reference (optional)"} value={form.property_identifier} onChange={(e) => setForm({ ...form, property_identifier: e.target.value })} />
        <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2"><input type="checkbox" checked={form.already_pledged} onChange={(e) => setForm({ ...form, already_pledged: e.target.checked })} />This asset is already pledged or used as security</label>
        {form.already_pledged && <Field label="Existing pledge / security details" value={form.pledged_details} onChange={(e) => setForm({ ...form, pledged_details: e.target.value })} className="md:col-span-2" />}
      </fieldset>
      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" disabled={saving} onClick={cancelEdit} className="h-10 rounded-md border border-slate-300 px-4 text-sm text-slate-700 disabled:opacity-50">Cancel</button><button disabled={saving} className="inline-flex h-10 items-center rounded-md bg-navy px-4 text-sm font-medium text-white disabled:cursor-wait disabled:opacity-60"><BusyLabel busy={saving} idle={editingId ? "Save changes" : "Add asset"} loading="Saving asset..." /></button></div>
    </form>}
    <div className="space-y-3">
      {assets.length ? assets.map((asset) => <AssetCard key={asset.id} asset={asset} editable={!locked} deleting={deletingId === asset.id} onEdit={() => startEdit(asset)} onDelete={() => deleteAsset(asset.id)} onRefresh={refresh} />) : !showForm && <div className="rounded-lg border border-slate-200 bg-white p-8 text-center"><div className="text-sm font-medium text-navy">No assets declared</div><p className="mt-1 text-sm text-slate-500">You can skip this step if you have no assets to disclose.</p></div>}
    </div>
    <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">Assets are optional. Ownership records support review but do not guarantee collateral acceptance.</p><button onClick={() => setActive("review")} className="inline-flex h-10 shrink-0 items-center rounded-md bg-navy px-4 text-sm font-medium text-white">Continue to review<ArrowRight size={15} className="ml-2" /></button></div>
  </>;
}

export function AssetCard({ asset, editable, deleting, onEdit, onDelete, onRefresh }) {
  const [file, setFile] = React.useState(null);
  const [uploading, setUploading] = React.useState(false);
  const [previewingId, setPreviewingId] = React.useState(null);
  const [error, setError] = React.useState("");
  async function uploadDocument(e) {
    e.preventDefault();
    if (!file || uploading) return;
    setUploading(true); setError("");
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("asset_id", asset.id);
      await api.post("/api/documents/asset", data, { headers: { "Content-Type": "multipart/form-data" } });
      setFile(null);
      await onRefresh();
    } catch (err) { setError(err.response?.data?.detail || err.message); }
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
  const eligibleCollateral = !asset.already_pledged && ["sole", "shared"].includes(asset.ownership_status) && asset.documents?.length > 0;
  const eligibilityLabel = asset.already_pledged ? "Already pledged" : !["sole", "shared"].includes(asset.ownership_status) ? "Not applicant-owned" : !asset.documents?.length ? "Document required" : "Eligible to offer";
  return <article className="rounded-lg border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2"><h2 className="text-sm font-semibold capitalize text-navy">{asset.asset_type === "land" ? "Land / property" : asset.asset_type}</h2><Status value={eligibilityLabel} /></div><p className="mt-1 text-sm text-slate-600">{asset.location}{asset.property_identifier ? ` · Ref: ${asset.property_identifier}` : ""}</p></div>
      <div className="flex items-center gap-2">{editable && <><button disabled={Boolean(deleting) || uploading} onClick={onEdit} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50">Edit</button><button disabled={Boolean(deleting) || uploading} onClick={onDelete} className="inline-flex items-center rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 disabled:opacity-50">{deleting ? <><Loader2 size={13} className="mr-1 animate-spin" />Deleting</> : "Delete"}</button></>}</div>
    </div>
    <dl className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
      <div><dt className="text-xs text-slate-500">Ownership</dt><dd className="mt-1 flex items-center gap-2 text-sm capitalize text-slate-800">{asset.ownership_status}<Status value={eligibilityLabel} /></dd></div>
      <div><dt className="text-xs text-slate-500">Estimated value</dt><dd className="mt-1 text-sm font-medium text-slate-800">NPR {Number(asset.estimated_market_value).toLocaleString()}</dd></div>
      <div><dt className="text-xs text-slate-500">Existing security</dt><dd className="mt-1 text-sm text-slate-800">{asset.already_pledged ? asset.pledged_details || "Already pledged" : "None declared"}</dd></div>
    </dl>
    {asset.description && <p className="mt-3 text-sm text-slate-600">{asset.description}</p>}
    <div className="mt-4 border-t border-slate-100 pt-4"><h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{asset.asset_type === "land" ? "Land ownership document (e.g. Lalpurja)" : "Ownership / supporting documents"}</h3>
      {asset.documents?.length ? <DocumentLinks documents={asset.documents} onPreview={preview} previewingId={previewingId} /> : <p className="mb-3 text-sm text-slate-500">No ownership document uploaded.</p>}
      {editable && <form onSubmit={uploadDocument} className="mt-3 flex flex-wrap items-center gap-2">
        <label className={`flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs text-slate-600 ${uploading ? "cursor-wait opacity-60" : "cursor-pointer"}`}><Upload size={14} className="mr-2" />{file?.name || "Choose ownership document"}<input type="file" disabled={uploading} accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(e) => setFile(e.target.files[0])} /></label>
        <button disabled={!file || uploading} className="inline-flex h-9 items-center rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"><BusyLabel busy={uploading} idle="Upload document" loading="Uploading..." /></button>
      </form>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  </article>;
}
