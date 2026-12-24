import React from 'react';
import { Eye, Landmark, Loader2, LogOut, Menu, ShieldCheck, X } from 'lucide-react';

export const statusStyles = {
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Submitted: "bg-blue-50 text-blue-700 border-blue-200",
  "Under Review": "bg-amber-50 text-amber-700 border-amber-200",
  "Needs Correction": "bg-orange-50 text-orange-700 border-orange-200",
  Rejected: "bg-red-50 text-red-700 border-red-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Information Requested": "bg-amber-50 text-amber-700 border-amber-200",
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
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#65806a]">Credify workspace</p><h1 className="text-2xl font-semibold tracking-tight text-navy">{title}</h1>{subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

export function AppShell({ role, user, signOut, children, active, setActive, nav }) {
  const [open, setOpen] = React.useState(false);
  const roleLabel = role === "bank_officer" ? "Officer workspace" : "Applicant workspace";
  const userInitial = user?.email?.[0]?.toUpperCase() || "U";
  return (
    <div className="min-h-screen bg-[#f5f7f4]">
      {open && <button aria-label="Close navigation" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-[#10251f]/35 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col bg-[#14352d] text-white shadow-xl shadow-[#0e2b23]/10 transition-transform duration-200 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[76px] shrink-0 items-center border-b border-white/10 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-[#e2f0db]"><Landmark size={18} /></div>
          <div className="ml-3"><div className="text-[15px] font-semibold tracking-tight">Credify</div><div className="mt-0.5 text-[11px] text-white/55">{roleLabel}</div></div>
          <button aria-label="Close navigation" className="ml-auto rounded-lg p-2 text-white/70 hover:bg-white/10 lg:hidden" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <div className="px-5 pb-2 pt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">Workspace</div>
        <nav aria-label="Workspace navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {nav.map((item, index) => {
            const selected = active === item.id;
            return (
              <button key={item.id} aria-current={selected ? "page" : undefined} onClick={() => { setActive(item.id); setOpen(false); }} className={`group flex w-full items-center rounded-xl px-3 py-2.5 text-left text-[13px] transition ${selected ? "bg-white text-[#17382e] shadow-sm" : "text-white/70 hover:bg-white/[0.08] hover:text-white"}`}>
                <span className={`mr-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-[#eaf2e8] text-[#38654a]" : "bg-white/[0.07] text-white/75 group-hover:bg-white/10"}`}><item.icon size={15} /></span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.label.replace(/^\d+\.\s*/, "")}</span>
                {item.id !== "overview" && item.id !== "kyc" && item.id !== "profiles" && item.id !== "applications" && (
                  <span className={`ml-2 text-[10px] ${selected ? "text-[#719074]" : "text-white/35"}`}>{String(index).padStart(2, "0")}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-white/10 p-3">
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/[0.06] px-3 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#cfe6bc] text-xs font-semibold text-[#17382e]">{userInitial}</span>
            <div className="min-w-0"><div className="truncate text-xs font-medium text-white/90">{user?.email || "Signed-in user"}</div><div className="mt-0.5 text-[10px] text-white/45">{role === "bank_officer" ? "Bank officer" : "Applicant"}</div></div>
          </div>
          <button onClick={signOut} className="flex w-full items-center rounded-xl px-3 py-2.5 text-xs font-medium text-white/65 transition hover:bg-white/[0.08] hover:text-white"><LogOut size={15} className="mr-3" />Sign out</button>
        </div>
      </aside>
      <main className="min-h-screen lg:pl-[268px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e7ebe5] bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button aria-label="Open navigation" className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)}><Menu size={19} /></button>
            <span className="hidden text-xs font-medium text-slate-400 sm:inline">{roleLabel}</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e4ece1] bg-[#f7faf6] px-3 py-1.5 text-[11px] font-medium text-[#486a50]"><ShieldCheck size={14} className="text-[#4a805a]" />Secure workspace</div>
        </header>
        <div className="mx-auto max-w-[1360px] p-5 sm:p-7 lg:p-9">{children}</div>
      </main>
    </div>
  );
}

export function DocumentLinks({ documents, onPreview, previewingId }) {
  return <div className="space-y-2">{documents.map((doc) => <div key={doc.id} className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium text-slate-800">{doc.file_name}</p><p className="text-xs text-slate-500">{(doc.file_size / 1024).toFixed(0)} KB · {doc.mime_type}</p></div><button disabled={Boolean(previewingId)} onClick={() => onPreview(doc.id)} className="inline-flex shrink-0 items-center text-xs font-medium text-blue-700 disabled:opacity-50">{previewingId === doc.id ? <><Loader2 size={13} className="mr-1 animate-spin" />Opening</> : <><Eye size={14} className="mr-1" />Preview</>}</button></div>)}</div>;
}
