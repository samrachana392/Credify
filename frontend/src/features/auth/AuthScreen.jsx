import React from 'react';
import { Landmark } from 'lucide-react';
import { api, supabase } from '../../lib/api.js';
import { Field } from '../../components/common.jsx';

export function AuthScreen({ onAuth }) {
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
    <div className="grid min-h-screen lg:grid-cols-[1fr_480px]">
      <div className="hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center"><div className="flex h-9 w-9 items-center justify-center rounded-md border border-white/20"><Landmark size={19} /></div><span className="ml-3 font-semibold">Credify</span></div>
        <div className="max-w-xl">
          <div className="mb-5 text-sm text-blue-200">Alternative credit assessment for Nepal</div>
          <h1 className="text-3xl font-semibold leading-tight">Build a complete financial picture.</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">A structured, transparent process for applicants and bank officers—without assuming a fixed monthly salary.</p>
        </div>
        <div className="text-xs text-slate-400">Private and secure financial workspace</div>
      </div>
      <div className="flex items-center justify-center bg-white p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><div className="flex items-center font-semibold text-navy"><Landmark size={20} className="mr-2" />Credify</div></div>
          <h2 className="text-xl font-semibold text-navy">{mode === "signin" ? "Sign in" : "Create account"}</h2>
          <p className="mt-1 text-sm text-slate-500">{mode === "signin" ? "Access your secure workspace." : "Register to begin the application."}</p>
          {error && <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-5" />
          <Field label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required className="mt-4" />
          <button disabled={loading} className="mt-6 h-10 w-full rounded-md bg-navy text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">{loading ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}</button>
          <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="mt-4 w-full text-sm text-blue-700">{mode === "signin" ? "Create an account" : "Already have an account? Sign in"}</button>
        </form>
      </div>
    </div>
  );
}
