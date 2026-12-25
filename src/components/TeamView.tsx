import { Code2, ExternalLink, Palette, ShieldCheck } from "lucide-react";
import type { Language } from "../types";

const LOGO_URL = "/assets/aistudio/p_6ec655f0.png";

interface TeamViewProps {
  language: Language;
}

export function TeamView({ language }: TeamViewProps) {
  const isFr = language === "fr";

  const members = [
    {
      name: "Salma Amara",
      initials: "SA",
      role: isFr ? "Développeuse & Architecture Blockchain" : "Developer & Blockchain Architecture",
      icon: Code2,
      bio: isFr
        ? "Conçoit l'architecture cryptographique de TrustPass, l'intégration Hedera (HCS, Mirror Node, transferts HBAR), l'agent IA vérificateur de CV et la plateforme web complète."
        : "Builds TrustPass's cryptographic engine, Hedera integration (HCS, Mirror Node, HBAR transfers), the AI CV-checking agent, and the full-stack web platform.",
      focus: isFr
        ? "Hedera SDK · SHA-256 · IA / Backend · React"
        : "Hedera SDK · SHA-256 · AI / Backend · React",
    },
    {
      name: "Youssef Saidia",
      initials: "YS",
      role: isFr ? "Designer & Direction Créative" : "Designer & Creative Direction",
      icon: Palette,
      bio: isFr
        ? "Façonne l'identité visuelle de TrustPass, le logo chromé TP, l'expérience utilisateur fluide, le storytelling produit et le pitch deck pour la finale internationale."
        : "Crafts TrustPass's brand identity, chrome TP logo system, intuitive user experience, product storytelling, and the international final pitch deck.",
      focus: isFr
        ? "UI / UX · Identité de marque · Pitch Deck · Storytelling"
        : "UI / UX · Brand Identity · Pitch Deck · Storytelling",
    },
  ];

  return (
    <div className="animate-tp-enter space-y-8">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium tracking-wide text-slate-500">
            Veritas Labs · IHEC Sousse · Tunisia
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            {isFr ? "Deux bâtisseurs. Une mission : la vérité vérifiable." : "Two builders. One mission: verifiable truth."}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            {isFr
              ? "Veritas Labs est le duo représentant l'IHEC Sousse, vainqueur de la phase campus et finaliste international du Hedera Cross Campus Challenge 2026. Petite équipe, exécution rapide et engagement total sur chaque détail."
              : "Veritas Labs is the duo representing IHEC Sousse, official campus winner advancing to the International Final of the Hedera Cross Campus Challenge 2026. Small team, sharp focus, and full ownership from cryptography to demo."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm font-medium text-slate-800">
            <a
              href="https://github.com/salmaaa2008/TrustPass"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-slate-600"
            >
              GitHub Repository
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <a
              href="https://salmaaa2008.github.io/TrustPass/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-slate-600"
            >
              Campus Demo
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <img
            src={LOGO_URL}
            alt="TrustPass logo"
            className="h-44 w-auto object-contain"
          />
        </div>
      </div>

      {/* Member cards */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {members.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.name}
              className="group rounded-xl border border-slate-200 bg-white/95 p-7 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-950 font-display text-lg font-bold text-white">
                    {m.initials}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-950">{m.name}</h2>
                    <p className="text-sm font-medium text-slate-600">{m.role}</p>
                  </div>
                </div>
                <Icon className="h-5 w-5 shrink-0 text-slate-400 transition-colors group-hover:text-slate-950" />
              </div>

              <p className="mt-5 text-sm leading-relaxed text-slate-600">{m.bio}</p>

              <p className="mt-5 border-t border-slate-100 pt-4 font-mono text-xs text-slate-500">
                {m.focus}
              </p>
            </div>
          );
        })}
      </section>

      {/* Competition milestone bar */}
      <section className="rounded-xl border border-slate-200 bg-white/95 p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-slate-950" />
          <div>
            <h2 className="text-base font-bold text-slate-950">
              {isFr ? "Parcours & vision" : "Milestone & vision"}
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
              {isFr
                ? "La Tunisie déploie depuis 2025 un registre national blockchain pour les diplômes : TrustPass ne le concurrence pas, il l'intègre comme émetteur de confiance et sécurise tout le parcours (stages, certifications, compétences) tout en aidant les étudiants à bâtir un CV prouvé."
                : "Tunisia began rolling out a national blockchain diploma registry in 2025. TrustPass complements it as a trusted issuer and secures the entire career — internships, certifications, skills, and verified AI CV coaching — settled in HBAR."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
