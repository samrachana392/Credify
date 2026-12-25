import React from 'react';
import { BadgeCheck, CircleDollarSign, FileText, LayoutDashboard, Landmark, ReceiptText, UserCircle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { AppShell } from '../../components/common.jsx';
import { ApplicantStepper, Overview } from './Journey.jsx';
import { KycPage, FinancialProfilePage, IncomeSourcesPage } from './ProfilePages.jsx';
import { AssetsPage } from './AssetsPage.jsx';
import { DocumentsPage, ReviewPage } from './DocumentsPage.jsx';
import { FinancingPage } from './FinancingPage.jsx';
import { ClarifyChat } from '../officer/ClarifyChat.jsx';

export function ApplicantApp({ user, signOut }) {
  const [active, setActive] = React.useState("overview");
  const nav = [
    { id: "overview", label: "Application home", icon: LayoutDashboard },
    { id: "kyc", label: "1. Identity", icon: UserCircle },
    { id: "profile", label: "2. Financial profile", icon: CircleDollarSign },
    { id: "sources", label: "3. Income sources", icon: ReceiptText },
    { id: "assets", label: "4. Assets & property", icon: Landmark },
    { id: "documents", label: "5. Documents", icon: FileText },
    { id: "review", label: "6. Review & submit", icon: BadgeCheck },
    { id: "application", label: "Financing request", icon: Landmark },
  ];
  const [kyc, setKyc] = React.useState(null);
  const [financial, setFinancial] = React.useState({ status: "Draft", profile: null, sources: [] });
  const [documents, setDocuments] = React.useState({ identity: [], financial: [] });
  const [assets, setAssets] = React.useState([]);
  const [applications, setApplications] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [refreshingStatus, setRefreshingStatus] = React.useState(false);
  const refresh = async () => {
    try {
      const [k, f, d, a, assetRows] = await Promise.all([
        api.get("/api/kyc"), api.get("/api/financial-profile"), api.get("/api/documents"),
        api.get("/api/loan-applications"), api.get("/api/financial-assets")
      ]);
      setKyc(k.data); setFinancial(f.data); setDocuments(d.data); setApplications(a.data); setAssets(assetRows.data);
      setLoadError("");
      return true;
    } catch (error) {
      setLoadError(error.response?.data?.detail || error.message || "Unable to load your application.");
      return false;
    } finally {
      setLoading(false);
    }
  };
  const refreshStatuses = React.useCallback(async () => {
    setRefreshingStatus(true);
    try {
      const [kycResponse, financialResponse, applicationResponse] = await Promise.all([
        api.get("/api/kyc"),
        api.get("/api/financial-profile"),
        api.get("/api/loan-applications"),
      ]);
      setKyc(kycResponse.data);
      setFinancial(financialResponse.data);
      setApplications(applicationResponse.data);
      setLoadError("");
    } catch (error) {
      setLoadError(error.response?.data?.detail || error.message || "Unable to refresh review status.");
    } finally {
      setRefreshingStatus(false);
    }
  }, []);
  React.useEffect(() => {
    refresh();
    const refreshWhenVisible = () => {
      if (!document.hidden) refreshStatuses();
    };
    const interval = window.setInterval(refreshWhenVisible, 15000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshStatuses]);

  let content;
  if (active === "kyc") content = <KycPage kyc={kyc} documents={documents} refresh={refresh} setActive={setActive} />;
  else if (active === "profile") content = <FinancialProfilePage financial={financial} refresh={refresh} setActive={setActive} />;
  else if (active === "sources") content = <IncomeSourcesPage financial={financial} refresh={refresh} setActive={setActive} />;
  else if (active === "assets") content = <AssetsPage assets={assets} financial={financial} refresh={refresh} setActive={setActive} />;
  else if (active === "documents") content = <DocumentsPage documents={documents} refresh={refresh} setActive={setActive} />;
  else if (active === "review") content = <ReviewPage kyc={kyc} financial={financial} documents={documents} assets={assets} refresh={refresh} setActive={setActive} />;
  else if (active === "application") content = <FinancingPage kyc={kyc} financial={financial} assets={assets} applications={applications} refresh={refresh} />;
  else content = <Overview kyc={kyc} financial={financial} documents={documents} assets={assets} applications={applications} setActive={setActive} />;

  if (loading) content = <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading your application securely...</div>;

  return <AppShell role="applicant" user={user} signOut={signOut} active={active} setActive={setActive} nav={nav}>
    {loadError && <div role="alert" className="mb-5 flex items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      <span>{loadError}</span><button onClick={refresh} className="ml-4 font-medium underline">Retry</button>
    </div>}
    {!loading && <ApplicantStepper kyc={kyc} financial={financial} documents={documents} assets={assets} applications={applications} active={active} setActive={setActive} onRefresh={refreshStatuses} refreshing={refreshingStatus} />}
    {content}
    <ClarifyChat audience="applicant" />
  </AppShell>;
}
