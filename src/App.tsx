import { useEffect, useState } from "react";
import {
  Building2,
  Compass,
  CreditCard,
  Home,
  Lightbulb,
  Menu,
  ShieldCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type {
  Credential,
  Language,
  NavView,
  TrustedIssuer,
  UserAccount,
  UserRole,
} from "./types";
import { getCopy } from "./i18n";
import { computeCredentialHash } from "./lib/crypto";
import { TrustPassMark, TrustPassSidebarBg } from "./components/TrustPassMark";
import { InteractiveBackground } from "./components/InteractiveBackground";
import { OverviewView } from "./components/OverviewView";
import { VerifyView } from "./components/VerifyView";
import { IssuerView } from "./components/IssuerView";
import { StudentCornerView } from "./components/StudentCornerView";
import { TeamView } from "./components/TeamView";
import { PlansView } from "./components/PlansView";
import { AccountModal } from "./components/AccountModal";

const STORAGE_KEY = "trustpass_state_v2";

const DEFAULT_ISSUERS: TrustedIssuer[] = [
  { topic: "0.0.4829104", name: "IHEC Sousse", mode: "simulated" },
];

const SEED_CRED_BASE = {
  id: "seed-ihec-2025-sarra",
  type: "UniversityDegree" as const,
  issuer: { name: "IHEC Sousse", topic: "0.0.4829104" },
  holder: "Sarra Ben Ali",
  claims: { degree: "Master in Finance", year: 2025 },
  salt: "8a91d4f20c3e7b6a154d9e82f3c0a17b",
  issuedAt: "2025-06-28T10:30:00.000Z",
};

interface PersistedState {
  language: Language;
  credentials: Credential[];
  trustedIssuers: TrustedIssuer[];
  account: UserAccount | null;
  activeRole: UserRole;
  freeChecksLeft: number;
  isPro: boolean;
}

function loadState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function App() {
  const initial = loadState();
  const [language, setLanguage] = useState<Language>(initial.language ?? "en");
  const [view, setView] = useState<NavView>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const [credentials, setCredentials] = useState<Credential[]>(initial.credentials ?? []);
  const [trustedIssuers, setTrustedIssuers] = useState<TrustedIssuer[]>(
    initial.trustedIssuers?.length ? initial.trustedIssuers : DEFAULT_ISSUERS
  );
  const [account, setAccount] = useState<UserAccount | null>(initial.account ?? null);
  const [activeRole, setActiveRole] = useState<UserRole>(initial.activeRole ?? "recruiter");
  const [freeChecksLeft, setFreeChecksLeft] = useState<number>(
    typeof initial.freeChecksLeft === "number" ? initial.freeChecksLeft : 3
  );
  const [isPro, setIsPro] = useState<boolean>(Boolean(initial.isPro));

  // Ensure a real SHA-256 demo credential exists on first visit
  useEffect(() => {
    if (credentials.length === 0) {
      computeCredentialHash(SEED_CRED_BASE).then((hash) => {
        setCredentials([
          {
            ...SEED_CRED_BASE,
            claims: {
              ...SEED_CRED_BASE.claims,
              grade: "16.4 / 20 (Très Bien)",
              nationalId: "09876543",
            },
            hash,
            revoked: false,
            onChainMode: "simulated",
          },
        ]);
      });
    }
  }, [credentials.length]);

  // Persist workspace state locally
  useEffect(() => {
    try {
      const payload: PersistedState = {
        language,
        credentials,
        trustedIssuers,
        account,
        activeRole,
        freeChecksLeft,
        isPro,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [language, credentials, trustedIssuers, account, activeRole, freeChecksLeft, isPro]);

  const copy = getCopy(language);
  const s = copy.sidebar;

  const navigate = (next: NavView) => {
    setView(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleIssueCredential = (cred: Credential, issuer: TrustedIssuer) => {
    setCredentials((prev) => [cred, ...prev]);
    setTrustedIssuers((prev) =>
      prev.some((i) => i.name.toLowerCase() === issuer.name.toLowerCase()) ? prev : [...prev, issuer]
    );
  };

  const handleRevokeCredential = (id: string) => {
    setCredentials((prev) => prev.map((c) => (c.id === id ? { ...c, revoked: true } : c)));
  };

  const handleSaveAccount = (nextAccount: UserAccount) => {
    setAccount(nextAccount);
    setActiveRole(nextAccount.role);
  };

  const roleStatusText =
    activeRole === "student"
      ? s.studentFree
      : activeRole === "issuer"
        ? s.issuerPay
        : isPro
          ? s.proActive
          : `${freeChecksLeft} ${s.freeRemaining}`;

  const mainNav: Array<{ key: NavView; label: string; icon: typeof Home }> = [
    { key: "overview", label: s.overview, icon: Home },
    { key: "verify", label: s.verify, icon: ShieldCheck },
    { key: "issuer", label: s.issuer, icon: Building2 },
  ];

  const studentNav: Array<{ key: NavView; label: string; icon: typeof Wallet }> = [
    { key: "student-wallet", label: s.wallet, icon: Wallet },
    { key: "student-coach", label: s.coach, icon: Lightbulb },
    { key: "student-opportunities", label: s.opportunities, icon: Compass },
  ];

  const renderSidebarContent = () => (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[#0A0D12] text-white">
      {/* Subtle TrustPass shield emblem rendered as the sidebar background */}
      <TrustPassSidebarBg />

      <div className="relative z-10 flex flex-1 flex-col overflow-y-auto px-4 py-6">
        {/* Brand lockup with uploaded TP logo */}
        <button
          onClick={() => navigate("overview")}
          className="flex items-center gap-3 px-2 text-left cursor-pointer"
        >
          <TrustPassMark className="h-9 w-9 shrink-0" onDark />
          <div className="min-w-0">
            <span className="block font-display text-lg font-bold tracking-tight text-white">
              {copy.brand}
            </span>
            <span className="block text-[11px] text-slate-400">{copy.tagline}</span>
          </div>
        </button>

        {/* Platform navigation */}
        <div className="mt-8">
          <p className="px-2 text-[11px] font-medium tracking-wide text-slate-400">
            {s.mainSection}
          </p>
          <nav className="mt-2 space-y-1">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = view === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => navigate(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-white text-slate-950"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Dedicated Student Corner */}
        <div className="mt-7">
          <p className="px-2 text-[11px] font-medium tracking-wide text-slate-400">
            {s.studentCorner}
          </p>
          <nav className="mt-2 space-y-1">
            {studentNav.map((item) => {
              const Icon = item.icon;
              const active = view === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => navigate(item.key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-white text-slate-950"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account, Team & Plans */}
        <div className="mt-7">
          <p className="px-2 text-[11px] font-medium tracking-wide text-slate-400">
            {s.businessSection}
          </p>
          <nav className="mt-2 space-y-1">
            <button
              onClick={() => navigate("team")}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                view === "team"
                  ? "bg-white text-slate-950"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Users className="h-4 w-4 shrink-0" />
              <span className="truncate">{s.team}</span>
            </button>
            <button
              onClick={() => navigate("plans")}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                view === "plans"
                  ? "bg-white text-slate-950"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <CreditCard className="h-4 w-4 shrink-0" />
              <span className="truncate">{s.plans}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Bottom controls: Language toggle + Role/Account */}
      <div className="relative z-10 space-y-3 border-t border-white/10 p-4">
        <div className="flex items-center gap-1 rounded-lg bg-white/10 p-1">
          <button
            onClick={() => setLanguage("en")}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              language === "en" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            English
          </button>
          <button
            onClick={() => setLanguage("fr")}
            className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              language === "fr" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            Français
          </button>
        </div>

        <button
          onClick={() => setAccountModalOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-left transition-colors hover:bg-white/10 cursor-pointer"
        >
          <UserCircle2 className="h-5 w-5 shrink-0 text-slate-300" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {account ? account.name : s.signIn}
            </p>
            <p className="truncate text-[11px] text-slate-400 tabular-nums">{roleStatusText}</p>
          </div>
        </button>

        <p className="px-1 text-[11px] text-slate-500">{s.footerNote}</p>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#f5f6f8] text-slate-950">
      {/* Interactive moving silver/hashgraph canvas background */}
      <InteractiveBackground />

      {/* Desktop fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile header bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button
          onClick={() => navigate("overview")}
          className="flex items-center gap-2 font-display text-base font-bold text-slate-950 whitespace-nowrap"
        >
          <TrustPassMark className="h-7 w-7" />
          {copy.brand}
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLanguage(language === "en" ? "fr" : "en")}
            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            {language === "en" ? "FR" : "EN"}
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-72 max-w-[82vw]">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main content area */}
      <main className="relative z-10 lg:pl-64">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
          {view === "overview" && (
            <OverviewView
              language={language}
              credentials={credentials}
              onNavigate={navigate}
            />
          )}

          {view === "verify" && (
            <VerifyView
              language={language}
              credentials={credentials}
              trustedIssuers={trustedIssuers}
              activeRole={activeRole}
              freeChecksLeft={freeChecksLeft}
              isPro={isPro}
              onConsumeCheck={() => setFreeChecksLeft((n) => Math.max(0, n - 1))}
              onOpenPlans={() => navigate("plans")}
              onOpenAccount={() => setAccountModalOpen(true)}
            />
          )}

          {view === "issuer" && (
            <IssuerView
              language={language}
              credentials={credentials}
              trustedIssuers={trustedIssuers}
              onIssueCredential={handleIssueCredential}
              onRevokeCredential={handleRevokeCredential}
            />
          )}

          {(view === "student-wallet" ||
            view === "student-coach" ||
            view === "student-opportunities") && (
            <StudentCornerView
              language={language}
              subView={
                view === "student-wallet"
                  ? "wallet"
                  : view === "student-coach"
                    ? "coach"
                    : "opportunities"
              }
              credentials={credentials}
              onGoToIssuer={() => navigate("issuer")}
            />
          )}

          {view === "team" && <TeamView language={language} />}

          {view === "plans" && (
            <PlansView
              language={language}
              activeRole={activeRole}
              isPro={isPro}
              onSelectRole={(role) => setActiveRole(role)}
              onActivatePro={() => {
                setIsPro(true);
                setActiveRole("recruiter");
              }}
            />
          )}
        </div>
      </main>

      {accountModalOpen && (
        <AccountModal
          language={language}
          currentAccount={account}
          onClose={() => setAccountModalOpen(false)}
          onSaveAccount={handleSaveAccount}
        />
      )}
    </div>
  );
}
