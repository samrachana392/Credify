import React from 'react';
import { Eye, Landmark, Loader2, LogOut, Menu, ShieldCheck, X } from 'lucide-react';

export const statusStyles = {
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Submitted: "bg-blue-50 text-blue-700 border-blue-200",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200",
  "Needs Correction": "bg-orange-50 text-orange-700 border-orange-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  "Eligible to offer": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Already pledged": "bg-amber-50 text-amber-700 border-amber-200",
  "Document required": "bg-orange-50 text-orange-700 border-orange-200",
  "Not applicant-owned": "bg-slate-50 text-slate-600 border-slate-200",
  Draft: "bg-slate-50 text-slate-600 border-slate-200",
  "Not Submitted": "bg-slate-50 text-slate-600 border-slate-200",
};

export function Status({ value = "Not Submitted" }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[value] || statusStyles.Draft}`}>{value}</span>;
}

export function BusyLabel({ busy, idle, loading }) {
  return busy ? <span className="inline-flex items-center"><Loader2 size={15} className="mr-2 animate-spin" />{loading}</span> : idle;
}

export function Field({ label, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      {props.as === "textarea" ? (
        <textarea {...props} className="min-h-24 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500" />
      ) : props.as === "select" ? (
        <select {...props} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-blue-500" />
      ) : (
        <input {...props} className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-blue-500" />
      )}
    </label>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex items-start justify-between">
      <div><h1 className="text-xl font-semibold text-navy">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

export function AppShell({ role, user, signOut, children, active, setActive, nav }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-navy text-white"><Landmark size={17} /></div>
          <div className="ml-3"><div className="text-sm font-semibold text-navy">Credify</div><div className="text-xs text-slate-400">{role === "bank_officer" ? "Officer portal" : "Applicant portal"}</div></div>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <nav className="space-y-1 p-3">
          {nav.map((item) => (
            <button key={item.id} onClick={() => { setActive(item.id); setOpen(false); }} className={`flex w-full items-center rounded-md px-3 py-2.5 text-sm ${active === item.id ? "bg-slate-100 font-medium text-navy" : "text-slate-600 hover:bg-slate-50"}`}>
              <item.icon size={17} className="mr-3" />{item.label}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-0 w-full border-t border-slate-200 p-3">
          <div className="mb-2 px-3 text-xs text-slate-500">{user?.email}</div>
          <button onClick={signOut} className="flex w-full items-center rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><LogOut size={16} className="mr-3" />Sign out</button>
        </div>
      </aside>
      <main className="lg:pl-64">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <button className="lg:hidden" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <div className="ml-auto flex items-center gap-2 text-sm text-slate-600"><ShieldCheck size={16} className="text-emerald-600" />Secure workspace</div>
        </header>
        <div className="mx-auto max-w-7xl p-4 lg:p-8">{children}</div>
      </main>
    </div>
  );
}

export function DocumentLinks({ documents, onPreview, previewingId }) {
  return <div className="space-y-2">{documents.map((doc) => <div key={doc.id} className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{doc.file_name}</p><p className="text-xs text-slate-500">{(doc.file_size / 1024).toFixed(0)} KB · {doc.mime_type}</p></div><button disabled={Boolean(previewingId)} onClick={() => onPreview(doc.id)} className="inline-flex shrink-0 items-center text-xs font-medium text-blue-700 disabled:opacity-50">{previewingId === doc.id ? <><Loader2 size={13} className="mr-1 animate-spin" />Opening</> : <><Eye size={14} className="mr-1" />Preview</>}</button></div>)}</div>;
}
