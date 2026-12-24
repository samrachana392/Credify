import React from 'react';
import { supabase, api } from './lib/api.js';
import { AuthScreen } from './features/auth/AuthScreen.jsx';
import { LandingPage } from './features/landing/LandingPage.jsx';
import { ApplicantApp } from './features/applicant/ApplicantApp.jsx';
import { OfficerApp } from './features/officer/OfficerApp.jsx';

export default function App() {
  const [session, setSession] = React.useState(null);
  const [me, setMe] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [showAuth, setShowAuth] = React.useState(false);
  async function loadSession(next) {
    setSession(next);
    if (next) {
      try { const { data } = await api.get("/api/me"); setMe(data); } catch { setMe({ id: next.user.id, email: next.user.email, role: "applicant" }); }
    } else setMe(null);
    setLoading(false);
  }
  React.useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => loadSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  async function signOut() { await supabase.auth.signOut(); setSession(null); setMe(null); }
  if (loading) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading secure workspace...</div>;
  if (!session) return showAuth
    ? <AuthScreen onBack={() => setShowAuth(false)} />
    : <LandingPage onSignIn={() => setShowAuth(true)} onGetStarted={() => setShowAuth(true)} />;
  return me?.role === "bank_officer" ? <OfficerApp user={me} signOut={signOut} /> : <ApplicantApp user={me} signOut={signOut} />;
}
