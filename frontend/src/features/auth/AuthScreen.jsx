import React from 'react';
import { ArrowLeft, ArrowRight, Check, Landmark, ShieldCheck } from 'lucide-react';
import { api, supabase } from '../../lib/api.js';
import { Field } from '../../components/common.jsx';

export function AuthScreen({ onBack }) {
  const [mode, setMode] = React.useState("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          await api.post("/api/profiles", { full_name: "", phone: "" });
          await supabase.auth.updateUser({ data: { role: "applicant" } });
        } else throw new Error("Check your email to confirm your account, then sign in.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) { setError(err.response?.data?.detail || err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="auth-page min-h-screen bg-[#f7f8f5]">
      <div className="mx-auto grid min-h-screen max-w-[1440px] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="auth-story relative hidden overflow-hidden bg-[#14352d] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10"><Landmark size={19} /></span>
            <span className="text-lg font-semibold tracking-tight">Credify</span>
          </div>
          <div className="relative z-10 max-w-xl py-14">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-[#d3e2d3]"><ShieldCheck size={14} /> Your secure financial workspace</span>
            <h1 className="mt-7 text-5xl font-medium leading-[1.05] tracking-[-0.055em] xl:text-6xl">Bring your whole financial story together.</h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-white/65">Prepare a clear application around your work, income and commitments—with a human bank review at the end.</p>
            <div className="mt-9 space-y-3 text-sm text-white/80">
              {['Save your progress and return anytime', 'Include seasonal and multiple income sources', 'Track review updates in one place'].map((item) => (
                <div key={item} className="flex items-center gap-3"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c4e79a] text-[#17382e]"><Check size={12} strokeWidth={2.5} /></span>{item}</div>
              ))}
            </div>
          </div>
          <p className="relative z-10 text-xs text-white/45">Financing decisions remain with your financial institution.</p>
          <div className="auth-story-mark" aria-hidden="true"><Landmark size={280} strokeWidth={0.45} /></div>
        </section>
        <section className="flex min-h-screen flex-col bg-[#f7f8f5] px-5 py-6 sm:px-8 lg:bg-white lg:px-12">
          <div className="flex items-center justify-between">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg py-2 text-sm font-medium text-slate-600 transition hover:text-navy">
              <ArrowLeft size={16} /> Back to Credify
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><ShieldCheck size={14} className="text-[#4d8060]" /> Secure sign-in</span>
          </div>
          <div className="flex flex-1 items-center justify-center py-12">
            <form onSubmit={submit} className="w-full max-w-[390px]">
              <div className="mb-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf1e9] text-[#37674b] lg:hidden"><Landmark size={22} /></div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#52735c]">{mode === 'signin' ? 'Welcome back' : 'Get started'}</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.045em] text-[#17211d]">{mode === "signin" ? "Sign in to Credify" : "Create your account"}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{mode === "signin" ? "Pick up where you left off on your application." : "Set up a secure workspace for your application."}</p>
              {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-5 text-red-700">{error}</div>}
              <Field label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-7" />
              <Field label="Password" type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required className="mt-5" />
              <button disabled={loading} className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-semibold text-white transition hover:bg-[#1b493b] disabled:cursor-wait disabled:opacity-60">
                {loading ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
                {!loading && <ArrowRight size={16} />}
              </button>
              <p className="mt-6 text-center text-sm text-slate-500">
                {mode === "signin" ? "New to Credify?" : "Already have an account?"}{' '}
                <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="font-semibold text-[#37674b] hover:text-[#17382e]">
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
              <div className="mt-9 flex items-start gap-3 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#4d8060]" />
                <span>Your details are used to prepare and review your application. Approval is decided by your financial institution.</span>
              </div>
            </form>
          </div>
          <p className="text-center text-[11px] text-slate-400">Credify · A clearer way to prepare for financing</p>
        </section>
      </div>
    </div>
  );
}
