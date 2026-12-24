import { useState } from "react";
import { Check } from "lucide-react";
import type { Language, UserRole } from "../types";
import { getCopy } from "../i18n";

interface PlansViewProps {
  language: Language;
  activeRole: UserRole;
  isPro: boolean;
  onSelectRole: (role: UserRole) => void;
  onActivatePro: () => void;
}

export function PlansView({
  language,
  activeRole,
  isPro,
  onSelectRole,
  onActivatePro,
}: PlansViewProps) {
  const t = getCopy(language).plans;
  const isFr = language === "fr";
  const [simFee, setSimFee] = useState(0.1);
  const tinybarsTotal = Math.round(simFee * 100_000_000);

  const tiers = [
    {
      role: "student" as UserRole,
      name: t.studentName,
      price: t.studentPrice,
      cadence: t.studentCadence,
      desc: t.studentDesc,
      features: [t.studentF1, t.studentF2, t.studentF3, t.studentF4],
      accent: false,
    },
    {
      role: "recruiter" as UserRole,
      name: t.recruiterName,
      price: t.recruiterPrice,
      cadence: t.recruiterCadence,
      desc: t.recruiterDesc,
      features: [t.recruiterF1, t.recruiterF2, t.recruiterF3, t.recruiterF4],
      accent: true,
    },
    {
      role: "issuer" as UserRole,
      name: t.issuerName,
      price: t.issuerPrice,
      cadence: t.issuerCadence,
      desc: t.issuerDesc,
      features: [t.issuerF1, t.issuerF2, t.issuerF3, t.issuerF4],
      accent: false,
    },
  ];

  return (
    <div className="animate-tp-enter space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-base text-slate-600">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {tiers.map((tier) => {
          const isCurrent = activeRole === tier.role;
          return (
            <div
              key={tier.role}
              className={`flex flex-col justify-between rounded-xl border p-6 transition-transform duration-200 hover:-translate-y-0.5 ${
                tier.accent
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-200 bg-white/95 text-slate-950"
              }`}
            >
              <div>
                <p className={`text-xs font-medium ${tier.accent ? "text-slate-300" : "text-slate-500"}`}>
                  {tier.name}
                </p>
                <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">{tier.price}</p>
                <p className={`mt-1 text-xs ${tier.accent ? "text-slate-300" : "text-slate-500"}`}>
                  {tier.cadence}
                </p>
                <p className={`mt-4 text-sm leading-relaxed ${tier.accent ? "text-slate-200" : "text-slate-600"}`}>
                  {tier.desc}
                </p>
                <ul className="mt-6 space-y-2.5 border-t border-current/10 pt-5">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${tier.accent ? "text-emerald-400" : "text-emerald-700"}`} />
                      <span className={tier.accent ? "text-slate-100" : "text-slate-700"}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 space-y-2">
                <button
                  onClick={() => onSelectRole(tier.role)}
                  className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                    tier.accent
                      ? "bg-white text-slate-950 hover:bg-slate-100"
                      : "bg-slate-950 text-white hover:bg-slate-800"
                  }`}
                >
                  {isCurrent ? t.activeLabel : t.switchRoleBtn}
                </button>
                {tier.role === "recruiter" && !isPro && (
                  <button
                    onClick={onActivatePro}
                    className="w-full rounded-lg border border-slate-600 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
                  >
                    {isFr ? "Activer Pro en démo (25 HBAR / mois)" : "Simulate Pro activation (25 HBAR / mo)"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive HBAR Fee Split Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white/95 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-950">{t.economicsTitle}</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{t.economicsNote}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">
              {isFr ? "Frais par vérification" : "Verification fee"}
            </p>
            <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
              {simFee.toFixed(2)} HBAR
            </p>
          </div>
        </div>

        <div className="mt-5">
          <input
            type="range"
            min="0.05"
            max="1.0"
            step="0.05"
            value={simFee}
            onChange={(e) => setSimFee(Number(e.target.value))}
            aria-label="HBAR verification fee"
            className="w-full accent-slate-950 cursor-pointer"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
            <span>0.05 HBAR</span>
            <span>0.50 HBAR</span>
            <span>1.00 HBAR</span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">{isFr ? "Part étudiant" : "Student share"}</p>
            <p className="mt-1 text-2xl font-bold text-slate-950 tabular-nums">50%</p>
            <p className="font-mono text-xs text-slate-600 tabular-nums">
              {(simFee * 0.5).toFixed(3)} HBAR · {Math.round(tinybarsTotal * 0.5).toLocaleString()} tℏ
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{isFr ? "Part université" : "Issuer share"}</p>
            <p className="mt-1 text-2xl font-bold text-slate-950 tabular-nums">30%</p>
            <p className="font-mono text-xs text-slate-600 tabular-nums">
              {(simFee * 0.3).toFixed(3)} HBAR · {Math.round(tinybarsTotal * 0.3).toLocaleString()} tℏ
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">{isFr ? "Part plateforme" : "Platform share"}</p>
            <p className="mt-1 text-2xl font-bold text-slate-950 tabular-nums">20%</p>
            <p className="font-mono text-xs text-slate-600 tabular-nums">
              {(simFee * 0.2).toFixed(3)} HBAR · {Math.round(tinybarsTotal * 0.2).toLocaleString()} tℏ
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
