import { ArrowRight, CheckCircle2, FileCheck2, GraduationCap, ShieldAlert, AlertTriangle } from "lucide-react";
import type { Credential, Language, NavView } from "../types";
import { getCopy } from "../i18n";

interface OverviewViewProps {
  language: Language;
  credentials: Credential[];
  onNavigate: (view: NavView) => void;
}

export function OverviewView({ language, credentials, onNavigate }: OverviewViewProps) {
  const t = getCopy(language).overview;
  const activeCount = credentials.filter((c) => !c.revoked).length;

  const steps = [
    {
      title: t.step1Title,
      role: t.step1Role,
      desc: t.step1Desc,
      target: "issuer" as NavView,
    },
    {
      title: t.step2Title,
      role: t.step2Role,
      desc: t.step2Desc,
      target: "student-wallet" as NavView,
    },
    {
      title: t.step3Title,
      role: t.step3Role,
      desc: t.step3Desc,
      target: "verify" as NavView,
    },
    {
      title: t.step4Title,
      role: t.step4Role,
      desc: t.step4Desc,
      target: "plans" as NavView,
    },
  ];

  const rows = [
    { f: t.row1F, s: t.row1S, h: t.row1H, live: true },
    { f: t.row2F, s: t.row2S, h: t.row2H, live: true },
    { f: t.row3F, s: t.row3S, h: t.row3H, live: true },
    { f: t.row4F, s: t.row4S, h: t.row4H, live: true },
    { f: t.row5F, s: t.row5S, h: t.row5H, live: false },
    { f: t.row6F, s: t.row6S, h: t.row6H, live: false },
  ];

  return (
    <div className="animate-tp-enter space-y-12">
      {/* Hero section — Proof Over Promises */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="text-xs font-medium tracking-wide text-slate-500">{t.kicker}</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:leading-[1.08]">
              {language === "fr"
                ? "D'une simple affirmation à un fait vérifiable."
                : "From a claim into a verifiable fact."}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
              {language === "fr"
                ? "N'importe qui peut retoucher un PDF ou écrire une fausse ligne sur un CV. TrustPass ancre uniquement une empreinte cryptographique (SHA-256) sur Hedera Consensus Service : aucun appel à l'université, aucune donnée personnelle on-chain, une preuve publique vérifiable en 3 à 5 secondes."
                : "Anyone can photoshop a diploma or add a fake line to a CV. TrustPass anchors only a salted SHA-256 fingerprint on Hedera Consensus Service — turning any credential into an independent, publicly verifiable fact in 3–5 seconds with zero personal data on-chain."}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate("verify")}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ctaVerify}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => onNavigate("student-wallet")}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GraduationCap className="h-4 w-4" />
              {t.ctaStudent}
            </button>
            <button
              onClick={() => onNavigate("issuer")}
              className="px-2 py-2 text-sm font-medium text-slate-600 underline-offset-4 transition-colors hover:text-slate-950 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.ctaIssue}
            </button>
          </div>
        </div>

        {/* Live verdict preview panel */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{t.principleTitle}</span>
              <span className="font-mono tabular-nums">{activeCount} active proof{activeCount === 1 ? "" : "s"}</span>
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950">
              {t.principleQuote}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t.principleDesc}
            </p>
          </div>

          <div className="mt-6 space-y-2 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">Master in Finance</p>
                <p className="text-xs text-slate-500">IHEC Sousse · 2025</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verified
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">MBA</p>
                <p className="text-xs text-slate-500">HEC Paris · 2024</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap shrink-0">
                <AlertTriangle className="h-3.5 w-3.5" />
                Unverified
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">PhD in Finance</p>
                <p className="text-xs text-slate-500">IHEC Sousse · 2025</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
                <ShieldAlert className="h-3.5 w-3.5" />
                Red flag
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Full-Width Flow */}
      <section>
        <h2 className="text-xl font-bold tracking-tight text-slate-950">{t.howTitle}</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <button
              key={s.title}
              onClick={() => onNavigate(s.target)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-400 cursor-pointer"
            >
              <div>
                <p className="text-xs text-slate-500">{s.role}</p>
                <h3 className="mt-1.5 text-base font-bold text-slate-950">{s.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{s.desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 group-hover:underline">
                <FileCheck2 className="h-3.5 w-3.5" />
                <span>{language === "fr" ? "Ouvrir" : "Open"}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Why Hedera HCS instead of a centralized database */}
      <section className="rounded-xl border border-slate-200 bg-white/95">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-950">
            {language === "fr"
              ? "Pourquoi Hedera HCS plutôt qu'une base de données centralisée ?"
              : "Why Hedera HCS instead of a centralized database?"}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {language === "fr"
              ? "HCS est conçu pour l'horodatage immuable : plus léger qu'un smart contract et moins cher que le stockage de fichiers (HFS)."
              : "HCS is purpose-built for tamper-evident event logging — leaner than a smart contract and cheaper than file storage (HFS)."}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">{language === "fr" ? "Critère" : "Dimension"}</th>
                <th className="px-6 py-3">{language === "fr" ? "Base de données classique" : "Centralized database"}</th>
                <th className="px-6 py-3">{language === "fr" ? "TrustPass sur Hedera HCS" : "TrustPass on Hedera HCS"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-medium text-slate-900">{language === "fr" ? "Qui détient la preuve ?" : "Who controls trust?"}</td>
                <td className="px-6 py-3 text-slate-600">{language === "fr" ? "Un admin peut modifier ou supprimer une ligne" : "A single admin can edit or delete records"}</td>
                <td className="px-6 py-3 font-medium text-emerald-800">{language === "fr" ? "Registre public neutre, vérifiable par tous" : "Public, neutral ledger verified via Mirror Node"}</td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-medium text-slate-900">{language === "fr" ? "Finalité" : "Finality"}</td>
                <td className="px-6 py-3 text-slate-600">{language === "fr" ? "Locale seulement (pas de consensus externe)" : "Local only (no independent proof)"}</td>
                <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-900">3–5 seconds (deterministic)</td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-medium text-slate-900">{language === "fr" ? "Coût Mainnet par émission" : "Predictable Mainnet cost"}</td>
                <td className="px-6 py-3 text-slate-600">{language === "fr" ? "Serveurs + audits de sécurité manuels" : "Hosting + manual trust audits"}</td>
                <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-900">~$0.0001 / HCS message</td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-medium text-slate-900">{language === "fr" ? "Confidentialité" : "Privacy"}</td>
                <td className="px-6 py-3 text-slate-600">{language === "fr" ? "Copies complètes (CIN, notes) échangées" : "Full PDF scans & IDs emailed around"}</td>
                <td className="px-6 py-3 font-medium text-emerald-800">{language === "fr" ? "Hash SHA-256 salé uniquement — zéro PII" : "Salted SHA-256 hash only — zero PII on-chain"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Honest Transparency Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-950">{t.transparencyTitle}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">{t.colFeature}</th>
                <th className="px-6 py-3">{t.colStatus}</th>
                <th className="px-6 py-3">{t.colHow}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.f} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 font-medium text-slate-900">{r.f}</td>
                  <td className={`px-6 py-3.5 text-xs font-semibold whitespace-nowrap ${r.live ? "text-emerald-700" : "text-slate-600"}`}>
                    {r.s}
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">{r.h}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Veritas Labs team preview */}
      <section className="flex flex-wrap items-center justify-between gap-6 rounded-xl border border-slate-200 bg-white/95 p-6">
        <div className="flex items-center gap-5">
          <img
            src="/assets/aistudio/p_6ec655f0.png"
            alt="TrustPass logo"
            className="hidden h-14 w-auto object-contain sm:block"
          />
          <div>
            <p className="text-xs font-medium text-slate-500">Veritas Labs · IHEC Sousse</p>
            <h2 className="mt-1 text-base font-bold text-slate-950">
              {language === "fr"
                ? "Salma Amara (Développeuse) & Youssef Saidia (Designer)"
                : "Salma Amara (Developer) & Youssef Saidia (Designer)"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {language === "fr"
                ? "Règlements 100% en HBAR · Vainqueurs campus, finalistes internationaux."
                : "100% HBAR settlement · Campus winners advancing to the International Final."}
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigate("team")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {language === "fr" ? "Découvrir l'équipe" : "Meet the team"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
