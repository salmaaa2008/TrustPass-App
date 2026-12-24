import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  QrCode,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  Credential,
  ExtractedClaim,
  Language,
  ScannedPage,
  TrustedIssuer,
  UserRole,
  VerifiedClaimResult,
} from "../types";
import { getCopy } from "../i18n";
import {
  downloadPagesAsPdf,
  hashscanTopicUrl,
  hashscanTxUrl,
  processScanImage,
  readHederaTopic,
  verifyIssuerSignature,
} from "../lib/crypto";

const SAMPLE_CV = `Sarra Ben Ali — Finance Graduate (Tunisia)
DEGREE | Master in Finance | IHEC Sousse | 2025
DEGREE | MBA | HEC Paris | 2024
DEGREE | PhD in Finance | IHEC Sousse | 2025`;

interface VerifyViewProps {
  language: Language;
  credentials: Credential[];
  trustedIssuers: TrustedIssuer[];
  activeRole: UserRole;
  freeChecksLeft: number;
  isPro: boolean;
  onConsumeCheck: () => void;
  onOpenPlans: () => void;
  onOpenAccount: () => void;
}

export function VerifyView({
  language,
  credentials,
  trustedIssuers,
  activeRole,
  freeChecksLeft,
  isPro,
  onConsumeCheck,
  onOpenPlans,
  onOpenAccount,
}: VerifyViewProps) {
  const t = getCopy(language).verify;

  const [tab, setTab] = useState<"cv" | "scanner">("cv");

  // AI CV Verification state
  const [cvText, setCvText] = useState(SAMPLE_CV);
  const [attachedFile, setAttachedFile] = useState<{ name: string; data: string; mime: string } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [results, setResults] = useState<VerifiedClaimResult[] | null>(null);
  const [paidSettled, setPaidSettled] = useState(false);
  // Signature Trust View Toggle: compares a private Database row vs. independent Hedera Ledger proof
  const [trustView, setTrustView] = useState<"ledger" | "database">("ledger");

  // CamScanner-style live camera & PDF scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [activeFilter, setActiveFilter] = useState<"original" | "bw" | "crisp">("crisp");
  const [qrResultMsg, setQrResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const canVerify = activeRole === "student" || isPro || freeChecksLeft > 0;

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");

  const evaluateClaims = async (claims: ExtractedClaim[]): Promise<VerifiedClaimResult[]> => {
    const out: VerifiedClaimResult[] = [];
    for (const claim of claims) {
      const trusted = trustedIssuers.find((i) => norm(i.name) === norm(claim.institution));
      const matched = credentials.find(
        (c) =>
          norm(c.claims.degree) === norm(claim.degree) &&
          norm(c.issuer.name) === norm(claim.institution) &&
          (claim.year === 0 || c.claims.year === claim.year)
      );

      if (matched) {
        const sigValid = await verifyIssuerSignature(
          matched.hash,
          matched.issuerSignature,
          matched.issuerPublicKeyJwk
        );
        if (matched.revoked) {
          out.push({
            claim,
            status: "REVOKED",
            matchedCredential: matched,
            signatureValid: sigValid,
            reason:
              language === "fr"
                ? `Ce credential a été révoqué par ${matched.issuer.name}.`
                : `This credential was revoked by ${matched.issuer.name}.`,
            hashscanLink:
              matched.onChainMode === "hedera-testnet"
                ? matched.txId
                  ? hashscanTxUrl(matched.txId)
                  : hashscanTopicUrl(matched.issuer.topic)
                : undefined,
            source: matched.onChainMode === "hedera-testnet" ? "hedera-mirror" : "local-registry",
          });
        } else {
          out.push({
            claim,
            status: "VERIFIED",
            matchedCredential: matched,
            signatureValid: sigValid,
            reason:
              language === "fr"
                ? `Empreinte SHA-256 confirmée dans le registre ${matched.issuer.name}.`
                : `SHA-256 fingerprint matched in ${matched.issuer.name} registry.`,
            hashscanLink:
              matched.onChainMode === "hedera-testnet"
                ? matched.txId
                  ? hashscanTxUrl(matched.txId)
                  : hashscanTopicUrl(matched.issuer.topic)
                : undefined,
            source: matched.onChainMode === "hedera-testnet" ? "hedera-mirror" : "local-registry",
          });
        }
      } else if (trusted) {
        out.push({
          claim,
          status: "RED_FLAG",
          reason:
            language === "fr"
              ? `${trusted.name} est sur TrustPass mais n'a jamais émis ce diplôme.`
              : `${trusted.name} is on TrustPass but has no record of issuing this credential.`,
          source: "local-registry",
        });
      } else {
        out.push({
          claim,
          status: "UNVERIFIED",
          reason:
            language === "fr"
              ? `${claim.institution || "Cet établissement"} n'est pas encore inscrit sur TrustPass.`
              : `${claim.institution || "This institution"} is not onboarded onto TrustPass yet.`,
          source: "local-registry",
        });
      }
    }
    return out;
  };

  const handleCvFileChange = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedFile({
        name: file.name,
        data: String(reader.result || ""),
        mime: file.type || "application/pdf",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleVerifyCv = async () => {
    if (!canVerify) {
      setVerifyError(t.quotaDesc);
      return;
    }
    if (!cvText.trim() && !attachedFile) return;

    setVerifying(true);
    setVerifyError(null);
    setResults(null);
    setPaidSettled(false);

    try {
      const resp = await fetch("/api/ai/verify-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cvText,
          fileData: attachedFile?.data,
          fileMimeType: attachedFile?.mime,
          language,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `HTTP ${resp.status}`);
      }
      const claims: ExtractedClaim[] = Array.isArray(data.claims) ? data.claims : [];
      const evaluated = await evaluateClaims(claims);
      setResults(evaluated);
      if (activeRole === "recruiter" && !isPro) {
        onConsumeCheck();
      }
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : "Verification request failed.");
    } finally {
      setVerifying(false);
    }
  };

  // Camera controls
  const openCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(t.cameraError);
    }
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const addRawDataUrl = async (dataUrl: string, name: string) => {
    const processed = await processScanImage(dataUrl, activeFilter);
    const newPage: ScannedPage = {
      id: `pg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      originalDataUrl: dataUrl,
      processedDataUrl: processed.processedDataUrl,
      filter: activeFilter,
      detectedQr: processed.detectedQr,
    };
    setPages((prev) => [...prev, newPage]);
    setQrResultMsg(null);
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    await addRawDataUrl(canvas.toDataURL("image/jpeg", 0.92), `Scan-${pages.length + 1}.jpg`);
  };

  const handleUploadScanPhotos = async (fileList: FileList | null) => {
    if (!fileList) return;
    for (const file of Array.from(fileList)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ""));
        r.readAsDataURL(file);
      });
      await addRawDataUrl(dataUrl, file.name);
    }
  };

  const applyFilterToAll = async (filter: "original" | "bw" | "crisp") => {
    setActiveFilter(filter);
    const updated = await Promise.all(
      pages.map(async (p) => {
        const res = await processScanImage(p.originalDataUrl, filter);
        return { ...p, filter, processedDataUrl: res.processedDataUrl, detectedQr: res.detectedQr };
      })
    );
    setPages(updated);
  };

  const checkQrPayload = async (rawQr: string) => {
    try {
      const parsed = JSON.parse(rawQr);
      const hash: string | undefined = parsed.h || parsed.hash;
      const topic: string | undefined = parsed.topic || parsed.issuer?.topic;

      // 1. Check local issued registry first
      const localMatch = credentials.find((c) => c.hash === hash || (hash && c.hash.startsWith(hash)));
      if (localMatch) {
        if (localMatch.revoked) {
          setQrResultMsg({
            ok: false,
            text:
              language === "fr"
                ? `RÉVOQUÉ — ${localMatch.claims.degree} (${localMatch.issuer.name})`
                : `REVOKED — ${localMatch.claims.degree} (${localMatch.issuer.name})`,
          });
        } else {
          setQrResultMsg({
            ok: true,
            text:
              language === "fr"
                ? `VÉRIFIÉ — ${localMatch.claims.degree} · ${localMatch.issuer.name} (${localMatch.claims.year})`
                : `VERIFIED — ${localMatch.claims.degree} · ${localMatch.issuer.name} (${localMatch.claims.year})`,
          });
        }
        return;
      }

      // 2. If QR references a real Hedera Topic ID, try live Mirror Node lookup
      if (topic && /^0\.0\.\d+$/.test(topic) && hash) {
        const events = await readHederaTopic(topic);
        const matches = events.filter((e) => e.h === hash);
        const issued = matches.find((e) => e.t === "issue");
        const revoked = matches.some((e) => e.t === "revoke");
        if (issued && !revoked) {
          setQrResultMsg({
            ok: true,
            text: `VERIFIED ON HEDERA TESTNET — Topic ${topic} (#${issued.seq})`,
          });
          return;
        }
        if (revoked) {
          setQrResultMsg({
            ok: false,
            text: `REVOKED ON HEDERA TESTNET — Topic ${topic}`,
          });
          return;
        }
      }

      setQrResultMsg({
        ok: false,
        text:
          language === "fr"
            ? "QR détecté mais empreinte introuvable dans le registre actif."
            : "QR decoded, but fingerprint was not found in the active registry.",
      });
    } catch {
      setQrResultMsg({
        ok: false,
        text: language === "fr" ? "QR lu mais ce n'est pas un certificat TrustPass." : "QR read, but it is not a TrustPass JSON payload.",
      });
    }
  };

  const provenCount = results?.filter((r) => r.status === "VERIFIED").length ?? 0;

  return (
    <div className="animate-tp-enter space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.title}</h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">{t.subtitle}</p>
        </div>

        {/* Mode toggle tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          <button
            onClick={() => setTab("cv")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "cv" ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            {t.tabCv}
          </button>
          <button
            onClick={() => setTab("scanner")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === "scanner" ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            {t.tabScanner}
          </button>
        </div>
      </div>

      {/* Free trial quota indicator for regular/recruiter users */}
      {activeRole === "recruiter" && !isPro && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="text-slate-700 tabular-nums">
            {t.freeLeftPrefix} <strong className="text-slate-950">{freeChecksLeft}/3</strong> {t.freeLeftSuffix}
          </span>
          <button
            onClick={onOpenPlans}
            className="text-xs font-semibold text-slate-950 underline underline-offset-4 hover:text-slate-700 cursor-pointer"
          >
            {t.upgradeBtn}
          </button>
        </div>
      )}

      {tab === "cv" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* CV Input panel */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-semibold text-slate-950">CV Input</label>
              <button
                onClick={() => {
                  setCvText(SAMPLE_CV);
                  setAttachedFile(null);
                }}
                className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-950 cursor-pointer"
              >
                {t.sampleBtn}
              </button>
            </div>

            <textarea
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder={t.cvPlaceholder}
              rows={8}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3.5 font-mono text-sm leading-relaxed text-slate-900 outline-none focus:border-slate-950 focus:bg-white"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                {attachedFile ? attachedFile.name : t.uploadCvLabel}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => handleCvFileChange(e.target.files?.[0] ?? null)}
                />
              </label>
              {attachedFile && (
                <button
                  onClick={() => setAttachedFile(null)}
                  className="text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                >
                  Remove file
                </button>
              )}
            </div>

            <div className="mt-5">
              {canVerify ? (
                <button
                  onClick={handleVerifyCv}
                  disabled={verifying || (!cvText.trim() && !attachedFile)}
                  className="w-full rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {verifying ? t.verifying : t.verifyBtn}
                </button>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  <p className="font-semibold">{t.quotaTitle}</p>
                  <p className="mt-1 text-xs">{t.quotaDesc}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={onOpenPlans}
                      className="rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {t.upgradeBtn}
                    </button>
                    <button
                      onClick={onOpenAccount}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                    >
                      {language === "fr" ? "Passer en Étudiant" : "Switch to Student"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {verifyError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {verifyError}
              </p>
            )}
          </section>

          {/* Report & Atomic Split Payment */}
          <div className="space-y-6 lg:col-span-6">
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-950">{t.resultsTitle}</h2>
                {results && (
                  <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                    {provenCount}/{results.length} {t.trustScore}
                  </span>
                )}
              </div>

              {/* Signature Trust View Toggle: Database View vs Ledger View */}
              {results && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setTrustView("database")}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        trustView === "database"
                          ? "bg-white text-slate-950 shadow-sm"
                          : "text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      {language === "fr" ? "Vue Base de données" : "Database View"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrustView("ledger")}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        trustView === "ledger"
                          ? "bg-slate-950 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      {language === "fr" ? "Vue Registre Hedera" : "Ledger View (Hedera)"}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {trustView === "database"
                      ? language === "fr"
                        ? "Affiche uniquement le statut interne de l'app (aucune preuve externe)."
                        : "Internal app record only — no independent proof outsiders can audit."
                      : language === "fr"
                        ? "Affiche l'empreinte SHA-256, l'ID de transaction et l'horodatage."
                        : "Independent hash, Transaction ID, timestamp & issuer signature."}
                  </p>
                </div>
              )}

              {!results && !verifying && (
                <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 py-10 text-center">
                  <FileText className="h-6 w-6 text-slate-400" />
                  <p className="mt-2 max-w-xs text-sm text-slate-500">
                    {language === "fr"
                      ? "Cliquez sur « Vérifier ce CV » pour extraire les affirmations par IA et les confronter aux preuves."
                      : "Click 'Verify this CV' to extract claims with AI and check them against cryptographic proofs."}
                  </p>
                </div>
              )}

              {verifying && (
                <div className="mt-5 space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-lg bg-slate-100" />
                  ))}
                </div>
              )}

              {results && (
                <div className="mt-4 space-y-2.5">
                  {results.length === 0 && (
                    <p className="text-sm text-slate-500">
                      {language === "fr"
                        ? "Aucune affirmation de diplôme détectée dans ce texte."
                        : "No degree or certification claims were detected in this text."}
                    </p>
                  )}
                  {results.map((r, idx) => {
                    const meta =
                      r.status === "VERIFIED"
                        ? { label: t.statusVerified, cls: "text-emerald-800 bg-emerald-50/70 border-emerald-200", Icon: CheckCircle2 }
                        : r.status === "RED_FLAG" || r.status === "REVOKED"
                          ? { label: r.status === "REVOKED" ? t.statusRevoked : t.statusRedFlag, cls: "text-red-800 bg-red-50/70 border-red-200", Icon: ShieldAlert }
                          : { label: t.statusUnverified, cls: "text-amber-800 bg-amber-50/70 border-amber-200", Icon: AlertTriangle };
                    const Icon = meta.Icon;
                    const mc = r.matchedCredential;
                    return (
                      <div key={idx} className={`rounded-lg border p-3.5 ${meta.cls}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-950">
                              {r.claim.degree}
                            </p>
                            <p className="text-xs text-slate-600 tabular-nums">
                              {r.claim.institution} {r.claim.year > 0 ? `· ${r.claim.year}` : ""}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0">
                            <Icon className="h-3.5 w-3.5" />
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700">{r.reason}</p>

                        {/* Ledger View reveals undeniable proof fields; Database View hides them */}
                        {trustView === "database" && mc && (
                          <p className="mt-2 border-t border-current/10 pt-2 font-mono text-[11px] text-slate-600">
                            db_row.status = &quot;{r.status}&quot; · {language === "fr" ? "Aucune preuve externe affichée" : "Trust us — internal DB flag only"}
                          </p>
                        )}
                        {trustView === "ledger" && mc && (
                          <dl className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-current/15 pt-2.5 font-mono text-[11px] text-slate-800 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <dt className="text-slate-500">SHA-256 Hash</dt>
                              <dd className="break-all">{mc.hash}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Hedera Transaction ID</dt>
                              <dd className="break-all font-semibold">{mc.txId ?? `${mc.issuer.topic}@preview`}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Consensus Timestamp</dt>
                              <dd>{mc.consensusTimestamp ?? mc.issuedAt}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Issuer Signature</dt>
                              <dd>
                                {r.signatureValid
                                  ? `ECDSA Verified (${mc.issuerKeyFingerprint ?? "key"})`
                                  : "Pre-seeded demo proof"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-500">Explorer Proof</dt>
                              <dd>
                                {r.hashscanLink ? (
                                  <a
                                    href={r.hashscanLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-semibold underline underline-offset-2"
                                  >
                                    Open on HashScan Testnet ↗
                                  </a>
                                ) : (
                                  <span className="text-slate-600">
                                    Simulated preview · Topic {mc.issuer.topic}
                                  </span>
                                )}
                              </dd>
                            </div>
                          </dl>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Atomic Fee Split */}
            <section className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-bold text-slate-950">{t.payCardTitle}</h2>
              <p className="mt-1 text-sm text-slate-600">{t.payCardDesc}</p>

              <table className="mt-4 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th className="py-2">{t.colParty}</th>
                    <th className="py-2 text-right">{t.colShare}</th>
                    <th className="py-2 text-right">{t.colAmount}</th>
                    <th className="py-2 text-right">{t.colTnd}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  <tr>
                    <td className="py-2.5 text-slate-900">{t.partyStudent}</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">50%</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-900">0.05</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">5,000,000 tℏ</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-slate-900">{t.partyIssuer}</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">30%</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-900">0.03</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">3,000,000 tℏ</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-slate-900">{t.partyPlatform}</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">20%</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-900">0.02</td>
                    <td className="py-2.5 text-right font-mono text-xs text-slate-600">2,000,000 tℏ</td>
                  </tr>
                </tbody>
              </table>

              <button
                onClick={() => setPaidSettled(true)}
                className="mt-4 w-full rounded-lg border border-slate-950 bg-white px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-950 hover:text-white cursor-pointer"
              >
                {t.payBtn}
              </button>
              {paidSettled && (
                <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {t.paidConfirm}
                </p>
              )}
            </section>
          </div>
        </div>
      ) : (
        /* CamScanner-style live photo & PDF scanner */
        <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-950">{t.scannerTitle}</h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">{t.scannerDesc}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!cameraOpen ? (
                <button
                  onClick={openCamera}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  {t.openCamera}
                </button>
              ) : (
                <>
                  <button
                    onClick={captureFromCamera}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    {t.capturePhoto}
                  </button>
                  <button
                    onClick={closeCamera}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {t.closeCamera}
                  </button>
                </>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                {t.uploadPhotos}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  className="hidden"
                  onChange={(e) => handleUploadScanPhotos(e.target.files)}
                />
              </label>
            </div>
          </div>

          {cameraError && (
            <p className="rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-900">{cameraError}</p>
          )}

          {cameraOpen && (
            <div className="overflow-hidden rounded-xl border border-slate-900 bg-slate-950">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="mx-auto max-h-[380px] w-full object-contain"
              />
            </div>
          )}

          {/* Filter controls + Export PDF */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(["original", "bw", "crisp"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => applyFilterToAll(f)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeFilter === f ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  {f === "original" ? t.filterOriginal : f === "bw" ? t.filterBw : t.filterCrisp}
                </button>
              ))}
            </div>

            {pages.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadPagesAsPdf(pages, `TrustPass-Scan-${Date.now()}.pdf`)}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  {t.downloadPdf} ({pages.length})
                </button>
                <button
                  onClick={() => {
                    setPages([]);
                    setQrResultMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.clearPages}
                </button>
              </div>
            )}
          </div>

          {qrResultMsg && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm font-medium ${
                qrResultMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-red-200 bg-red-50 text-red-900"
              }`}
            >
              {qrResultMsg.text}
            </div>
          )}

          {pages.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 py-14 text-center">
              <Camera className="h-7 w-7 text-slate-400" />
              <p className="mt-2 max-w-md text-sm text-slate-500">{t.noPages}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pages.map((p, idx) => (
                <div key={p.id} className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <div className="aspect-[3/4] overflow-hidden bg-white">
                    <img
                      src={p.processedDataUrl}
                      alt={p.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="space-y-2 border-t border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-slate-900">
                        {idx + 1}. {p.name}
                      </span>
                      <button
                        onClick={() => setPages((prev) => prev.filter((item) => item.id !== p.id))}
                        className="text-slate-400 hover:text-red-700 cursor-pointer"
                        aria-label="Delete page"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {p.detectedQr ? (
                      <div className="space-y-1.5">
                        <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <QrCode className="h-3.5 w-3.5" />
                          {t.qrFound}
                        </p>
                        <button
                          onClick={() => checkQrPayload(p.detectedQr!)}
                          className="w-full rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          {t.verifyQrBtn}
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] leading-snug text-slate-500">{t.qrNone}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-500">{t.mirrorHint}</p>
        </section>
      )}
    </div>
  );
}
