import { useEffect, useState } from "react";
import {
  Compass,
  Download,
  ExternalLink,
  Lightbulb,
  Lock,
  Search,
  ShieldCheck,
} from "lucide-react";
import type {
  Credential,
  CvAdviceResult,
  Language,
  OpportunitiesResult,
} from "../types";
import { getCopy } from "../i18n";
import { downloadCredentialPdf, generateQrDataUrl } from "../lib/crypto";

interface StudentCornerViewProps {
  language: Language;
  subView: "wallet" | "coach" | "opportunities";
  credentials: Credential[];
  onGoToIssuer: () => void;
}

const DEFAULT_STUDENT_CV = `Sarra Ben Ali — Finance Graduate, IHEC Sousse
Master in Finance | IHEC Sousse | 2025
Coursework: Corporate Valuation, Portfolio Management, Financial Modeling (Excel)
Seeking an analyst role or international fintech fellowship.`;

export function StudentCornerView({
  language,
  subView,
  credentials,
  onGoToIssuer,
}: StudentCornerViewProps) {
  const t = getCopy(language).student;

  // Wallet & Selective Disclosure state
  const [selectedId, setSelectedId] = useState<string>(credentials[0]?.id ?? "");
  const [showDegree, setShowDegree] = useState(true);
  const [showIssuer, setShowIssuer] = useState(true);
  const [showYear, setShowYear] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // AI CV Coach state
  const [targetCareer, setTargetCareer] = useState("Financial Analyst / Fintech");
  const [cvText, setCvText] = useState(DEFAULT_STUDENT_CV);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [adviceError, setAdviceError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<CvAdviceResult | null>(null);

  // Opportunities Finder state (live Google Search grounding)
  const [oppCareer, setOppCareer] = useState("Finance, Fintech & Data Analytics");
  const [oppType, setOppType] = useState<"all" | "internship" | "scholarship" | "summer">("all");
  const [oppRegion, setOppRegion] = useState("Tunisia, North Africa & Europe");
  const [oppLoading, setOppLoading] = useState(false);
  const [oppError, setOppError] = useState<string | null>(null);
  const [opportunities, setOpportunities] = useState<OpportunitiesResult | null>(null);

  const selectedCred = credentials.find((c) => c.id === selectedId) ?? credentials[0] ?? null;

  useEffect(() => {
    if (!selectedCred) {
      setQrDataUrl(null);
      return;
    }
    const qrPayload = JSON.stringify({
      h: selectedCred.hash,
      topic: selectedCred.issuer.topic,
      issuer: showIssuer ? selectedCred.issuer.name : undefined,
      degree: showDegree ? selectedCred.claims.degree : undefined,
      year: showYear ? selectedCred.claims.year : undefined,
    });
    generateQrDataUrl(qrPayload).then(setQrDataUrl).catch(() => setQrDataUrl(null));
  }, [selectedCred, showDegree, showIssuer, showYear]);

  const handleGetAdvice = async () => {
    setAdviceLoading(true);
    setAdviceError(null);
    try {
      const proven = credentials
        .filter((c) => !c.revoked)
        .map((c) => `${c.claims.degree} — ${c.issuer.name} (${c.claims.year})`);
      const resp = await fetch("/api/ai/cv-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cvText,
          targetCareer,
          verifiedCredentials: proven,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setAdvice(data);
    } catch (err) {
      setAdviceError(err instanceof Error ? err.message : "Could not generate CV advice.");
    } finally {
      setAdviceLoading(false);
    }
  };

  const handleCheckOpportunities = async () => {
    setOppLoading(true);
    setOppError(null);
    try {
      const proven = credentials
        .filter((c) => !c.revoked)
        .map((c) => `${c.claims.degree} at ${c.issuer.name} (${c.claims.year})`)
        .join(", ");
      const resp = await fetch("/api/ai/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          career: oppCareer,
          oppType,
          region: oppRegion,
          skillsSummary: proven || "University student seeking early-career growth.",
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
      setOpportunities(data);
    } catch (err) {
      setOppError(err instanceof Error ? err.message : "Could not fetch live opportunities.");
    } finally {
      setOppLoading(false);
    }
  };

  const disclosedSummary = selectedCred
    ? [
        showDegree ? selectedCred.claims.degree : null,
        showIssuer ? selectedCred.issuer.name : null,
        showYear ? String(selectedCred.claims.year) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  if (subView === "wallet") {
    return (
      <div className="animate-tp-enter space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.walletTitle}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">{t.walletSubtitle}</p>
        </div>

        {!selectedCred ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">{t.noWalletCreds}</p>
            <button
              onClick={onGoToIssuer}
              className="mt-4 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {language === "fr" ? "Aller au Portail Émetteur" : "Go to Issuer Portal"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Selective disclosure controls */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
              <label className="block text-xs font-medium text-slate-500">{t.selectCred}</label>
              <select
                value={selectedCred.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              >
                {credentials.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.holder} — {c.claims.degree} ({c.issuer.name}, {c.claims.year})
                    {c.revoked ? " [REVOKED]" : ""}
                  </option>
                ))}
              </select>

              <div className="mt-6">
                <p className="text-xs font-medium text-slate-500">{t.discloseLabel}</p>
                <div className="mt-3 space-y-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm hover:bg-slate-50">
                    <span className="font-medium text-slate-900">{t.fieldDegree}</span>
                    <input
                      type="checkbox"
                      checked={showDegree}
                      onChange={(e) => setShowDegree(e.target.checked)}
                      className="h-4 w-4 accent-slate-950"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm hover:bg-slate-50">
                    <span className="font-medium text-slate-900">{t.fieldIssuer}</span>
                    <input
                      type="checkbox"
                      checked={showIssuer}
                      onChange={(e) => setShowIssuer(e.target.checked)}
                      className="h-4 w-4 accent-slate-950"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm hover:bg-slate-50">
                    <span className="font-medium text-slate-900">{t.fieldYear}</span>
                    <input
                      type="checkbox"
                      checked={showYear}
                      onChange={(e) => setShowYear(e.target.checked)}
                      className="h-4 w-4 accent-slate-950"
                    />
                  </label>
                </div>

                <p className="mt-5 text-xs font-medium text-slate-500">{t.alwaysHidden}</p>
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-2.5 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5" />
                      {t.fieldGrade}
                    </span>
                    <span className="font-mono text-xs">{selectedCred.claims.grade ? "Private" : "—"}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-2.5 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5" />
                      {t.fieldId}
                    </span>
                    <span className="font-mono text-xs">{selectedCred.claims.nationalId ? "Private" : "—"}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">{t.previewTitle}</p>
                <p className="mt-1 text-base font-bold text-slate-950">
                  {disclosedSummary || (language === "fr" ? "Aucun champ partagé" : "No fields disclosed")}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                  SHA-256: {selectedCred.hash.slice(0, 32)}…
                </p>
              </div>
            </section>

            {/* Real QR & PDF certificate export */}
            <section className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-6 text-center lg:col-span-5">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                {t.qrTitle}
              </p>

              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="TrustPass verification QR" className="h-52 w-52" />
                ) : (
                  <div className="h-52 w-52 animate-pulse rounded-lg bg-slate-100" />
                )}
              </div>

              <p className="mt-3 text-sm font-semibold text-slate-950">{selectedCred.holder}</p>
              <p className="text-xs text-slate-500 tabular-nums">
                {selectedCred.issuer.topic} · {selectedCred.revoked ? "REVOKED" : "ACTIVE"}
              </p>

              <button
                onClick={() =>
                  downloadCredentialPdf(
                    selectedCred,
                    { degree: showDegree, issuer: showIssuer, year: showYear },
                    JSON.stringify({
                      h: selectedCred.hash,
                      topic: selectedCred.issuer.topic,
                    })
                  )
                }
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {t.downloadCert}
              </button>
            </section>
          </div>
        )}
      </div>
    );
  }

  if (subView === "coach") {
    return (
      <div className="animate-tp-enter space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.coachTitle}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">{t.coachSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <label className="block text-xs font-medium text-slate-600">{t.targetCareer}</label>
            <input
              value={targetCareer}
              onChange={(e) => setTargetCareer(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
            />

            <label className="mt-4 block text-xs font-medium text-slate-600">{t.cvInputLabel}</label>
            <textarea
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              rows={9}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50/60 p-3 text-sm leading-relaxed text-slate-900 outline-none focus:border-slate-950 focus:bg-white"
            />

            <button
              onClick={handleGetAdvice}
              disabled={adviceLoading || !cvText.trim()}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <Lightbulb className="h-4 w-4" />
              {adviceLoading ? t.adviceLoading : t.adviceBtn}
            </button>

            {adviceError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{adviceError}</p>
            )}
          </section>

          <section className="space-y-4 lg:col-span-7">
            {!advice && !adviceLoading && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white py-16 text-center">
                <Lightbulb className="h-7 w-7 text-slate-400" />
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  {language === "fr"
                    ? "Cliquez sur « Me donner des conseils » pour analyser votre CV selon vos preuves réelles."
                    : "Click 'Give me advice' to get honest CV feedback anchored to your verified credentials."}
                </p>
              </div>
            )}

            {adviceLoading && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
                <div className="h-5 w-40 animate-pulse rounded bg-slate-100" />
                <div className="h-16 animate-pulse rounded bg-slate-100" />
                <div className="h-24 animate-pulse rounded bg-slate-100" />
              </div>
            )}

            {advice && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-slate-950">{t.summaryTitle}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">{advice.summary}</p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-emerald-800">{t.strengthsTitle}</h3>
                    <ul className="mt-2.5 space-y-2 text-sm text-slate-700">
                      {advice.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-amber-800">{t.gapsTitle}</h3>
                    <ul className="mt-2.5 space-y-2 text-sm text-slate-700">
                      {advice.gaps.map((g, i) => (
                        <li key={i}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {advice.wordingImprovements?.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-950">{t.wordingTitle}</h3>
                    <div className="mt-3 space-y-3">
                      {advice.wordingImprovements.map((w, i) => (
                        <div key={i} className="rounded-lg bg-slate-50 p-3.5 text-sm">
                          <p className="text-xs text-slate-500 line-through">{w.original}</p>
                          <p className="mt-1 font-medium text-slate-950">{w.improved}</p>
                          <p className="mt-1 text-xs text-slate-600">{w.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {advice.recommendedCredentials?.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-bold text-slate-950">{t.recsTitle}</h3>
                    <div className="mt-3 divide-y divide-slate-100">
                      {advice.recommendedCredentials.map((rec, i) => (
                        <div key={i} className="py-3 first:pt-0 last:pb-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {rec.title} <span className="font-normal text-slate-500">· {rec.provider}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">{rec.why}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  /* Opportunities Finder — Live Google Search grounding returning REAL links */
  return (
    <div className="animate-tp-enter space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.oppTitle}</h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600">{t.oppSubtitle}</p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-600">{t.oppCareer}</label>
            <input
              value={oppCareer}
              onChange={(e) => setOppCareer(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600">{t.oppType}</label>
            <select
              value={oppType}
              onChange={(e) => setOppType(e.target.value as typeof oppType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
            >
              <option value="all">{t.oppAll}</option>
              <option value="scholarship">{t.oppScholarship}</option>
              <option value="internship">{t.oppInternship}</option>
              <option value="summer">{t.oppSummer}</option>
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600">{t.oppRegion}</label>
            <input
              value={oppRegion}
              onChange={(e) => setOppRegion(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
            />
          </div>
        </div>

        <button
          onClick={handleCheckOpportunities}
          disabled={oppLoading}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          <Search className="h-4 w-4" />
          {oppLoading ? t.oppLoading : t.oppBtn}
        </button>

        {oppError && (
          <p className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-xs text-red-700">{oppError}</p>
        )}
      </section>

      {!opportunities && !oppLoading && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white py-14 text-center">
          <Compass className="h-7 w-7 text-slate-400" />
          <p className="mt-2 max-w-md text-sm text-slate-500">{t.emptyOpp}</p>
        </div>
      )}

      {oppLoading && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
          <div className="h-5 w-48 animate-pulse rounded bg-slate-100" />
          <div className="h-20 animate-pulse rounded bg-slate-100" />
          <div className="h-20 animate-pulse rounded bg-slate-100" />
        </div>
      )}

      {opportunities && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <article className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {opportunities.markdown}
            </div>
          </article>

          <aside className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <h2 className="text-sm font-bold text-slate-950">{t.sourcesTitle}</h2>
            {opportunities.sources.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                {language === "fr"
                  ? "Les liens officiels sont listés directement dans les résultats."
                  : "Official links are included inline inside the program results."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {opportunities.sources.map((src) => (
                  <li key={src.url}>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs transition-colors hover:border-slate-400 hover:bg-slate-50"
                    >
                      <span className="min-w-0 font-medium text-slate-900 break-words">
                        {src.title}
                      </span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
