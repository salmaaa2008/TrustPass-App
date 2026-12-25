export type Language = "en" | "fr";

export type UserRole = "student" | "issuer" | "recruiter";

export type NavView =
  | "overview"
  | "verify"
  | "issuer"
  | "student-wallet"
  | "student-coach"
  | "student-opportunities"
  | "team"
  | "plans";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  provider: "email" | "google" | "apple" | "microsoft";
  organization?: string;
  createdAt: string;
}

export interface Credential {
  id: string;
  type: "UniversityDegree" | "SkillBadge" | "Internship" | "Certification";
  issuer: {
    name: string;
    topic: string;
  };
  holder: string;
  claims: {
    degree: string;
    year: number;
    grade?: string;
    nationalId?: string;
  };
  salt: string;
  hash: string;
  issuedAt: string;
  revoked: boolean;
  onChainMode: "simulated" | "hedera-testnet";
  seq?: number;
  txId?: string;
  consensusTimestamp?: string;
  issuerKeyFingerprint?: string;
  issuerPublicKeyJwk?: JsonWebKey;
  issuerSignature?: string;
}

export interface TrustedIssuer {
  topic: string;
  name: string;
  mode: "simulated" | "hedera-testnet";
  keyFingerprint?: string;
  publicKeyJwk?: JsonWebKey;
}

export interface ExtractedClaim {
  degree: string;
  institution: string;
  year: number;
  category: string;
  rawLine: string;
}

export type VerdictStatus =
  | "VERIFIED"
  | "UNVERIFIED"
  | "RED_FLAG"
  | "REVOKED"
  | "UNTRUSTED_ISSUER";

export interface VerifiedClaimResult {
  claim: ExtractedClaim;
  status: VerdictStatus;
  matchedCredential?: Credential;
  reason: string;
  hashscanLink?: string;
  source?: "local-registry" | "hedera-mirror";
  signatureValid?: boolean;
}

export interface ScannedPage {
  id: string;
  name: string;
  originalDataUrl: string;
  processedDataUrl: string;
  filter: "original" | "bw" | "crisp";
  detectedQr?: string | null;
}

export interface CvAdviceResult {
  summary: string;
  strengths: string[];
  gaps: string[];
  wordingImprovements: Array<{
    original: string;
    improved: string;
    reason: string;
  }>;
  recommendedCredentials: Array<{
    title: string;
    provider: string;
    why: string;
  }>;
}

export interface OpportunitySource {
  url: string;
  title: string;
}

export interface OpportunitiesResult {
  markdown: string;
  sources: OpportunitySource[];
}

export interface VerificationLog {
  id: string;
  candidateName: string;
  provenCount: number;
  totalCount: number;
  timestamp: string;
  paidFeeHbar: number;
}
