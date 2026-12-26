import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in the server environment.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 502;

  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED") || raw.toLowerCase().includes("quota")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for this feature. Please wait a moment and try again, or attach a billing-enabled API key in Settings > Secrets for higher limits.",
    };
  }
  if (status === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "API key permission or configuration issue. Please check your key in Settings > Secrets.",
    };
  }
  return {
    status: 502,
    message: raw.length > 220 ? `${raw.slice(0, 220)}…` : raw,
  };
}

const app = express();
app.use(express.json({ limit: "15mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. Extract structured claims from a CV (text or multimodal image/PDF)
app.post("/api/ai/verify-cv", async (req, res) => {
  try {
    const { cvText, fileData, fileMimeType, language } = req.body ?? {};
    const hasText = typeof cvText === "string" && cvText.trim().length > 0;
    const hasFile =
      typeof fileData === "string" &&
      fileData.length > 0 &&
      typeof fileMimeType === "string" &&
      fileMimeType.length > 0;

    if (!hasText && !hasFile) {
      res.status(400).json({ error: "Provide CV text or an uploaded document." });
      return;
    }

    const ai = getAiClient();
    const langNote = language === "fr" ? "French" : "English";
    const prompt = `Extract every academic degree, certification, bootcamp, or internship claim from this CV (it may be in Arabic, French, or English, or structured with | separators).
Rules:
- Extract ONLY claims explicitly stated in the CV. Never invent or infer unstated degrees.
- For "degree", return the clean title (e.g. "Master in Finance", "MBA", "PhD in Finance").
- For "institution", return the clean school or organization name (e.g. "IHEC Sousse", "HEC Paris").
- For "year", return the integer graduation/completion year (use 0 if missing).
- For "category", return one of: "degree", "certification", "internship".
- Write any brief note in ${langNote}.`;

    const input = hasFile
      ? [
          {
            type: fileMimeType.startsWith("image/") ? ("image" as const) : ("document" as const),
            mime_type: fileMimeType,
            data: fileData.replace(/^data:[^;]+;base64,/, ""),
          },
          {
            type: "text" as const,
            text: hasText ? `${prompt}\n\nAdditional text:\n${cvText}` : prompt,
          },
        ]
      : `${prompt}\n\nCV content:\n${cvText}`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input,
      system_instruction:
        "You are a precise document claim extractor. Output strictly valid JSON matching the schema. Never fabricate credentials.",
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            candidateName: { type: "string" },
            claims: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  degree: { type: "string" },
                  institution: { type: "string" },
                  year: { type: "integer" },
                  category: { type: "string" },
                  rawLine: { type: "string" },
                },
                required: ["degree", "institution", "year", "category", "rawLine"],
              },
            },
          },
          required: ["claims"],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{"claims":[]}';
    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err) {
    const { status, message } = extractApiError(err);
    console.error(`[verify-cv] HTTP ${status}: ${message}`);
    res.status(status).json({ error: message });
  }
});

// 2. Student AI CV Coach: honest gap analysis & wording tips (never invents claims)
app.post("/api/ai/cv-advice", async (req, res) => {
  try {
    const { cvText, targetCareer, verifiedCredentials, language } = req.body ?? {};
    if (typeof cvText !== "string" || cvText.trim().length < 5) {
      res.status(400).json({ error: "Please paste or scan your CV text first." });
      return;
    }

    const ai = getAiClient();
    const langLabel = language === "fr" ? "French" : "English";
    const verifiedList = Array.isArray(verifiedCredentials) ? verifiedCredentials : [];

    const prompt = `You are a career coach inside a verifiable credential platform. Respond strictly in ${langLabel}.
Analyze the student's CV for the target role: "${targetCareer || "Finance / Business Analyst"}".

Student's verified on-chain credentials (ONLY these are cryptographically proven):
${verifiedList.length > 0 ? JSON.stringify(verifiedList, null, 2) : "None yet."}

Student's CV text:
${cvText}

Rules:
- NEVER suggest adding fake degrees, fake internships, or unproven claims.
- Distinguish clearly between what is already proven and what still lacks verification.
- Provide practical, concise, high-impact recommendations tailored to students in Tunisia, North Africa, or Europe.`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are an honest, encouraging career advisor. Output strictly valid JSON matching the schema. Never invent achievements.",
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            strengths: { type: "array", items: { type: "string" } },
            gaps: { type: "array", items: { type: "string" } },
            wordingImprovements: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  original: { type: "string" },
                  improved: { type: "string" },
                  reason: { type: "string" },
                },
                required: ["original", "improved", "reason"],
              },
            },
            recommendedCredentials: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  provider: { type: "string" },
                  why: { type: "string" },
                },
                required: ["title", "provider", "why"],
              },
            },
          },
          required: ["summary", "strengths", "gaps", "wordingImprovements", "recommendedCredentials"],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || "{}";
    res.json(JSON.parse(raw));
  } catch (err) {
    const { status, message } = extractApiError(err);
    console.error(`[cv-advice] HTTP ${status}: ${message}`);
    res.status(status).json({ error: message });
  }
});

// 3. Live Opportunities Finder with Google Search grounding (REAL links!)
app.post("/api/ai/opportunities", async (req, res) => {
  try {
    const { career, oppType, region, skillsSummary, language } = req.body ?? {};
    const ai = getAiClient();
    const langLabel = language === "fr" ? "French" : "English";

    const typeFilter =
      oppType === "scholarship"
        ? "scholarships and funded fellowships"
        : oppType === "internship"
          ? "internships and graduate programs"
          : oppType === "summer"
            ? "summer programs, bootcamps, and exchange schools"
            : "scholarships, internships, and summer programs";

    const prompt = `Search the web for REAL, currently active or recurring reputable ${typeFilter} relevant to a university student pursuing "${career || "Finance, Fintech & Economics"}" from "${region || "Tunisia & North Africa (also open to international applicants)"}".
Student background/credentials: ${skillsSummary || "Master in Finance candidate at IHEC Sousse, Tunisia."}

Respond strictly in ${langLabel} using clear Markdown sections with 5 to 7 concrete programs. For EVERY program include:
- Program name & hosting organization
- Type (Scholarship / Internship / Summer Program)
- Why it fits this student
- Typical timeline / eligibility note
- Official application or information URL from search results

Do not fabricate URLs. Rely strictly on live web search results.`;

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      tools: [{ type: "google_search" }],
      store: false,
    });

    // Extract grounded web citation URLs from model_output annotations
    const sourceMap = new Map<string, { url: string; title: string }>();
    for (const step of interaction.steps ?? []) {
      if (step.type === "model_output") {
        for (const block of step.content ?? []) {
          if (block.type === "text") {
            for (const ann of block.annotations ?? []) {
              if (ann.type === "url_citation" && ann.url && !sourceMap.has(ann.url)) {
                sourceMap.set(ann.url, {
                  url: ann.url,
                  title: ann.title || new URL(ann.url).hostname,
                });
              }
            }
          }
        }
      }
    }

    res.json({
      markdown: interaction.output_text?.trim() || "",
      sources: Array.from(sourceMap.values()),
    });
  } catch (err) {
    const { status, message } = extractApiError(err);
    console.error(`[opportunities] HTTP ${status}: ${message}`);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TrustPass server running at http://localhost:${PORT}`);
  });
}

export default app;

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Failed to start TrustPass server:", err);
    process.exit(1);
  });
}
