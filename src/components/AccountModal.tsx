import { useState } from "react";
import { Building2, GraduationCap, ShieldCheck, X } from "lucide-react";
import type { Language, UserAccount, UserRole } from "../types";
import { getCopy } from "../i18n";

interface AccountModalProps {
  language: Language;
  currentAccount: UserAccount | null;
  onClose: () => void;
  onSaveAccount: (account: UserAccount) => void;
}

export function AccountModal({
  language,
  currentAccount,
  onClose,
  onSaveAccount,
}: AccountModalProps) {
  const t = getCopy(language).account;
  const [role, setRole] = useState<UserRole>(currentAccount?.role ?? "student");
  const [name, setName] = useState(currentAccount?.name ?? "");
  const [email, setEmail] = useState(currentAccount?.email ?? "");
  const [organization, setOrganization] = useState(currentAccount?.organization ?? "");

  const submitWithProvider = (provider: UserAccount["provider"]) => {
    const resolvedName =
      name.trim() ||
      (provider === "email"
        ? role === "student"
          ? "Sarra Ben Ali"
          : role === "issuer"
            ? "IHEC Sousse Registrar"
            : "Hiring Manager"
        : `${role === "student" ? "Student" : role === "issuer" ? "Issuer" : "Recruiter"} (${provider})`);
    const resolvedEmail =
      email.trim() || `${resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@trustpass.demo`;

    onSaveAccount({
      id: `usr_${Date.now()}`,
      name: resolvedName,
      email: resolvedEmail,
      role,
      provider,
      organization: organization.trim() || (role === "issuer" ? "IHEC Sousse" : undefined),
      createdAt: new Date().toISOString(),
    });
    onClose();
  };

  const roles: Array<{ key: UserRole; label: string; sub: string; icon: typeof GraduationCap }> = [
    { key: "student", label: t.roleStudent, sub: t.roleStudentSub, icon: GraduationCap },
    { key: "issuer", label: t.roleIssuer, sub: t.roleIssuerSub, icon: Building2 },
    { key: "recruiter", label: t.roleRecruiter, sub: t.roleRecruiterSub, icon: ShieldCheck },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="animate-tp-enter w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="account-modal-title" className="text-xl font-bold text-slate-950">
              {t.title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-slate-500">{t.roleLabel}</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {roles.map((r) => {
              const Icon = r.icon;
              const active = role === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRole(r.key)}
                  className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="mt-2 text-sm font-semibold">{r.label}</span>
                  <span className={`mt-0.5 text-[11px] leading-snug ${active ? "text-slate-300" : "text-slate-500"}`}>
                    {r.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form
          className="mt-5 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            submitWithProvider("email");
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600">{t.nameLabel}</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sarra Ben Ali"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t.orgLabel}</label>
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder={role === "issuer" ? "IHEC Sousse" : "Optional"}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">{t.emailLabel}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.tn"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-950"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer"
          >
            {t.emailBtn}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          <span>{t.orContinue}</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => submitWithProvider("google")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            Google
          </button>
          <button
            type="button"
            onClick={() => submitWithProvider("apple")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            Apple / iOS
          </button>
          <button
            type="button"
            onClick={() => submitWithProvider("microsoft")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
          >
            Microsoft
          </button>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">{t.demoNote}</p>
      </div>
    </div>
  );
}
