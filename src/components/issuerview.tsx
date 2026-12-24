import { useState } from "react";
import { Download, ExternalLink, KeyRound, RefreshCw, ShieldCheck, Ban } from "lucide-react";
import type { Credential, Language, TrustedIssuer } from "../types";
import { getCopy } from "../i18n";
import {
  computeCredentialHash,
  createPreviewHcsReceipt,
  generateIssuerKeyPair,
  hashscanTopicUrl,
  HCS_ESTIMATED_COST_USD,
  randomHex,
  readHederaTopic,
  signHashWithIssuerKey,
  type MirrorEvent,
} from "../lib/crypto";

interface IssuerViewProps {
  language: Language;
  credentials: Credential[];
  trustedIssuers: TrustedIssuer[];
  onIssueCredential: (cred: Credential, issuer: TrustedIssuer) => void;
  onRevokeCredential: (id: string) => void;
}

export function IssuerView({
  language,
  credentials,
  trustedIssuers,
  onIssueCredential,
  onRevokeCredential,
}: IssuerViewProps) {
  const t = getCopy(language).issuer;

  const [holder, setHolder] = useState("Sarra Ben Ali");
  const [institution, setInstitution] = useState("IHEC Sousse");
  const [degree, setDegree] = useState("Master in Finance");
  const [year, setYear] = useState("2025");
  const [credType, setCredType] = useState<Credential["type"]>("UniversityDegree");
  const [grade, setGrade] = useState("16.4 / 20 (Très Bien)");
  const [nationalId, setNationalId] = useState("09876543");
  const [issuing, setIssuing] = useState(false);
  const [lastIssued, setLastIssued] = useState<Credential | null>(null);

  // Per-issuer independent cryptographic key pair (never a single shared server key)
  const [issuerKeyPair, setIssuerKeyPair] = useState<{
    publicKeyJwk: JsonWebKey;
    privateKeyJwk: JsonWebKey;
    keyFingerprint: string;
  } | null>(null);
  const [generatingKey, setGeneratingKey] = useState(false);

  const handleGenerateKey = async () => {
    setGeneratingKey(true);
    try {
      const kp = await generateIssuerKeyPair();
      setIssuerKeyPair(kp);
    } finally {
      setGeneratingKey(false);
    }
  };

  // Real Hedera Testnet Mirror Node lookup state
  const [topicInput, setTopicInput] = useState("");
  const [mirrorLoading, setMirrorLoading] = useState(false);
  const [mirrorError, setMirrorError] = useState<string | null>(null);
  const [mirrorEvents, setMirrorEvents] = useState<MirrorEvent[] | null>(null);
  const [checkedTopic, setCheckedTopic] = useState<string | null>(null);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holder.trim() || !degree.trim() || !institution.trim()) return;
    setIssuing(true);
    try {
      // Ensure this issuer signs with its own independent ECDSA key pair
      let activeKey = issuerKeyPair;
      if (!activeKey) {
        activeKey = await generateIssuerKeyPair();
        setIssuerKeyPair(activeKey);
      }

      const existingIssuer = trustedIssuers.find(
        (i) => i.name.toLowerCase() === institution.trim().toLowerCase()
      );
      const topic = existingIssuer?.topic ?? `0.0.${Math.floor(4000000 + Math.random() * 900000)}`;
      const issuerObj: TrustedIssuer = {
        topic,
        name: institution.trim(),
        mode: existingIssuer?.mode ?? "simulated",
        keyFingerprint: activeKey.keyFingerprint,
        publicKeyJwk: activeKey.publicKeyJwk,
      };

      const id = crypto.randomUUID();
      const salt = randomHex(16);
      const issuedAt = new Date().toISOString();
      const yearNum = Number(year) || new Date().getFullYear();

      // Hash excludes private grade & nationalId so zero PII ever touches the ledger
      const hash = await computeCredentialHash({
        id,
        type: credType,
        issuer: { name: issuerObj.name, topic: issuerObj.topic },
        holder: holder.trim(),
        claims: { degree: degree.trim(), year: yearNum },
        salt,
        issuedAt,
      });

      // Sign the credential hash using this university admin's private key
      const issuerSignature = await signHashWithIssuerKey(hash, activeKey.privateKeyJwk);
      // In live Testnet mode this comes from TopicMessageSubmitTransaction -> getReceipt()
      const receipt = createPreviewHcsReceipt(topic);
      const nextSeq = credentials.filter((c) => c.issuer.topic === topic).length + 1;

      const cred: Credential = {
        id,
        type: credType,
        issuer: { name: issuerObj.name, topic: issuerObj.topic },
        holder: holder.trim(),
        claims: {
          degree: degree.trim(),
          year: yearNum,
          grade: grade.trim() || undefined,
          nationalId: nationalId.trim() || undefined,
        },
        salt,
        hash,
        issuedAt,
        revoked: false,
        onChainMode: issuerObj.mode,
        seq: nextSeq,
        txId: receipt.txId,
        consensusTimestamp: receipt.consensusTimestamp,
        issuerKeyFingerprint: activeKey.keyFingerprint,
        issuerPublicKeyJwk: activeKey.publicKeyJwk,
        issuerSignature,
      };

      onIssueCredential(cred, issuerObj);
      setLastIssued(cred);
    } finally {
      setIssuing(false);
    }
  };

  const handleMirrorCheck = async () => {
    setMirrorError(null);
    setMirrorEvents(null);
    setMirrorLoading(true);
    try {
      const clean = topicInput.trim();
      const events = await readHederaTopic(clean);
      setMirrorEvents(events);
      setCheckedTopic(clean);
    } catch (err) {
      setMirrorError(err instanceof Error ? err.message : "Failed to query Hedera Mirror Node.");
    } finally {
      setMirrorLoading(false);
    }
  };

  const downloadJson = (cred: Credential) => {
    const publicPayload = {
      id: cred.id,
      type: cred.type,
      issuer: cred.issuer,
      holder: cred.holder,
      claims: { degree: cred.claims.degree, year: cred.claims.year },
      salt: cred.salt,
      issuedAt: cred.issuedAt,
      hash: cred.hash,
    };
    const blob = new Blob([JSON.stringify(publicPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trustpass-${cred.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-tp-enter space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600">{t.subtitle}</p>
      </div>

      {/* Crystal-clear 10-second explainer for issuing credentials */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-950">{t.guideTitle}</h2>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{t.guide1Title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t.guide1Desc}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{t.guide2Title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t.guide2Desc}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{t.guide3Title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t.guide3Desc}</p>
          </div>
        </div>
        <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs text-slate-600">{t.demoTip}</p>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Issue form */}
        <form
          onSubmit={handleIssue}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <h2 className="text-base font-bold text-slate-950">{t.formTitle}</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">{t.holder}</label>
              <input
                value={holder}
                onChange={(e) => setHolder(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t.institution}</label>
              <input
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t.degree}</label>
              <input
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600">{t.year}</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  min={1990}
                  max={2035}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none focus:border-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">{t.credType}</label>
                <select
                  value={credType}
                  onChange={(e) => setCredType(e.target.value as Credential["type"])}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
                >
                  <option value="UniversityDegree">Degree</option>
                  <option value="Certification">Certification</option>
                  <option value="Internship">Internship</option>
                  <option value="SkillBadge">Skill Badge</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-500">{t.grade}</label>
              <input
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500">{t.nationalId}</label>
              <input
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-slate-500"
              />
            </div>
          </div>

          {/* Per-issuer cryptographic key management */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <KeyRound className="h-3.5 w-3.5 text-slate-900 shrink-0" />
              {issuerKeyPair ? (
                <span>
                  {language === "fr" ? "Clé émetteur active :" : "Issuer signing key:"}{" "}
                  <strong className="font-mono text-slate-950">{issuerKeyPair.keyFingerprint}</strong>{" "}
                  (ECDSA P-256)
                </span>
              ) : (
                <span>
                  {language === "fr"
                    ? "Une clé ECDSA indépendante sera générée automatiquement pour cet émetteur."
                    : "An independent ECDSA key pair will be created for this issuer on sign."}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleGenerateKey}
              disabled={generatingKey}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {issuerKeyPair
                ? language === "fr" ? "Renouveler la clé" : "Rotate key"
                : language === "fr" ? "Générer ma clé" : "Generate key"}
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={issuing}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              {issuing ? t.issuing : t.issueBtn}
            </button>
            <p className="max-w-xs text-xs text-slate-500">
              {language === "fr"
                ? `Coût réseau HCS Mainnet estimé : ${HCS_ESTIMATED_COST_USD} / message.`
                : `Est. Mainnet HCS fee: ${HCS_ESTIMATED_COST_USD} / message.`}
            </p>
          </div>

          {lastIssued && (
            <div className="mt-5 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">{t.issuedToast}</p>
                <span className="font-mono text-[11px] font-medium text-emerald-800">
                  {lastIssued.onChainMode === "hedera-testnet" ? "Hedera Testnet" : "Preview Receipt (simulated HCS)"}
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-1.5 border-t border-emerald-200/70 pt-2.5 font-mono text-[11px] sm:grid-cols-2">
                <div>
                  <dt className="text-emerald-700">Transaction ID</dt>
                  <dd className="break-all font-semibold text-emerald-950">{lastIssued.txId ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-emerald-700">Consensus Timestamp</dt>
                  <dd className="text-emerald-950">{lastIssued.consensusTimestamp ?? lastIssued.issuedAt}</dd>
                </div>
                <div>
                  <dt className="text-emerald-700">HCS Topic · Sequence</dt>
                  <dd className="text-emerald-950">{lastIssued.issuer.topic} · #{lastIssued.seq ?? 1}</dd>
                </div>
                <div>
                  <dt className="text-emerald-700">Issuer Key Fingerprint</dt>
                  <dd className="text-emerald-950">{lastIssued.issuerKeyFingerprint ?? "—"} (ECDSA signed)</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-emerald-700">SHA-256 Credential Hash (zero PII)</dt>
                  <dd className="break-all text-emerald-950">{lastIssued.hash}</dd>
                </div>
              </dl>
            </div>
          )}
        </form>

        {/* Live Hedera Testnet Mirror Node Inspector */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-slate-950">{t.mirrorSectionTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{t.mirrorSectionDesc}</p>
          <div className="mt-4 flex gap-2">
            <input
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={t.mirrorPlaceholder}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none focus:border-slate-950"
            />
            <button
              type="button"
              onClick={handleMirrorCheck}
              disabled={mirrorLoading || !topicInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mirrorLoading ? "animate-spin" : ""}`} />
              {t.mirrorBtn}
            </button>
          </div>

          {mirrorLoading && (
            <p className="mt-3 text-xs text-slate-500">{t.mirrorLoading}</p>
          )}
          {mirrorError && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{mirrorError}</p>
          )}
          {mirrorEvents && checkedTopic && (
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-medium text-slate-700">Topic {checkedTopic}</span>
                <a
                  href={hashscanTopicUrl(checkedTopic)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-slate-900 underline underline-offset-2"
                >
                  HashScan
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              {mirrorEvents.length === 0 ? (
                <p className="text-xs text-slate-500">{t.mirrorEmpty}</p>
              ) : (
                <div className="max-h-52 space-y-1.5 overflow-y-auto">
                  {mirrorEvents.map((ev) => (
                    <div key={ev.seq} className="rounded-md bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700">
                      <span className="font-semibold text-slate-950">#{ev.seq} {ev.t ?? "event"}</span>
                      <span className="ml-2 text-slate-500">{ev.h ? `${ev.h.slice(0, 22)}…` : ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Issued credentials ledger */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-slate-950">{t.ledgerTitle}</h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{credentials.length}</span>
        </div>
        {credentials.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-500">{t.noCreds}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">{t.colStudent}</th>
                  <th className="px-6 py-3">{t.colDegree}</th>
                  <th className="px-6 py-3">{t.colHash}</th>
                  <th className="px-6 py-3">{t.colStatus}</th>
                  <th className="px-6 py-3 text-right">{t.colAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {credentials.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-slate-900">{c.holder}</p>
                      <p className="text-xs text-slate-500">{c.issuer.name} · {c.issuer.topic}</p>
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="text-slate-900">{c.claims.degree}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{c.claims.year}</p>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600">
                      {c.hash.slice(0, 18)}…
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`text-xs font-semibold ${
                          c.revoked ? "text-red-700" : "text-emerald-700"
                        }`}
                      >
                        {c.revoked ? t.revokedLabel : t.activeLabel}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => downloadJson(c)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          {t.downloadJson}
                        </button>
                        {!c.revoked && (
                          <button
                            onClick={() => onRevokeCredential(c.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 cursor-pointer"
                          >
                            <Ban className="h-3 w-3" />
                            {t.revoke}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
