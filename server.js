const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const ENV_PATH = path.join(ROOT, ".env");
const ENV_LOADED = loadEnvFile(ENV_PATH);
const PORT = Number(process.env.PORT) || 4173;
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";
const OPENAI_API_URL = process.env.OPENAI_API_URL || "https://api.openai.com/v1/responses";
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return false;
  }

  const raw = fs.readFileSync(filePath, "utf8");
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }
    const idx = trimmed.indexOf("=");
    if (idx <= 0) {
      return;
    }
    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      return;
    }
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined || process.env[key] === "") {
      process.env[key] = value;
    }
  });
  return true;
}

function send(res, status, body, type) {
  res.writeHead(status, {
    "Content-Type": type || "text/plain; charset=utf-8",
    "Cache-Control": "no-cache"
  });
  res.end(body);
}

function sendJson(res, status, payload) {
  send(res, status, JSON.stringify(payload), "application/json; charset=utf-8");
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload demasiado grande."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed = raw ? JSON.parse(raw) : {};
        resolve(parsed);
      } catch (error) {
        reject(new Error("JSON invalido."));
      }
    });

    req.on("error", (error) => {
      reject(error);
    });
  });
}

function extractResponseText(data) {
  if (!data || typeof data !== "object") {
    return "";
  }
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data.output)) {
    const parts = [];
    data.output.forEach((entry) => {
      if (Array.isArray(entry.content)) {
        entry.content.forEach((item) => {
          if (typeof item.text === "string") {
            parts.push(item.text);
          } else if (typeof item.output_text === "string") {
            parts.push(item.output_text);
          }
        });
      }
    });
    if (parts.length) {
      return parts.join("\n").trim();
    }
  }
  if (Array.isArray(data.choices)) {
    const legacy = data.choices?.[0]?.message?.content;
    if (typeof legacy === "string") {
      return legacy.trim();
    }
  }
  return "";
}

function extractJsonObject(text) {
  if (!text) {
    return null;
  }
  const direct = text.trim();
  const cleaned = direct
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      return null;
    }
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function normalizeExercises(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      sets: typeof item.sets === "string" ? item.sets.trim() : "",
      calories: Number(item.calories) || 0
    }))
    .filter((item) => item.title && item.sets)
    .map((item) => ({
      title: item.title.slice(0, 60),
      sets: item.sets.slice(0, 20),
      calories: Math.max(20, Math.min(600, Math.round(item.calories || 60)))
    }))
    .slice(0, 8);
}

async function callOpenAI(systemPrompt, userPrompt) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Falta OPENAI_API_KEY en el entorno.");
  }
  if (typeof fetch !== "function") {
    throw new Error("Esta version de Node no soporta fetch global.");
  }

  const response = await fetch(OPENAI_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: systemPrompt }]
        },
        {
          role: "user",
          content: [{ type: "input_text", text: userPrompt }]
        }
      ],
      temperature: 0.6,
      max_output_tokens: 700
    })
  });

  const text = await response.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const message = parsed?.error?.message || text || `OpenAI error ${response.status}`;
    throw new Error(message);
  }
  return extractResponseText(parsed);
}

async function checkOllamaAvailability() {
  if (typeof fetch !== "function") {
    return false;
  }
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(3000)
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function callOllama(prompt, context) {
  if (typeof fetch !== "function") {
    throw new Error("Esta version de Node no soporta fetch.");
  }

  const systemPrompt = [
    "Eres SR Life Assistant.",
    "Responde siempre en espanol claro.",
    "Se practico, concreto y orientado a accion.",
    "Si te piden plan, entrega pasos cortos y medibles.",
    "Usa el bloque memory del contexto para personalizar recomendaciones."
  ].join(" ");

  const composedPrompt = [
    systemPrompt,
    "",
    `Contexto de la app: ${JSON.stringify(context || {}).slice(0, 2200)}`,
    "",
    `Pregunta del usuario: ${String(prompt || "").trim()}`
  ].join("\n");

  const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt: composedPrompt,
      stream: false
    })
  });

  const raw = await response.text();
  let parsed = {};
  try {
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok) {
    const message = parsed?.error || raw || `Ollama error ${response.status}`;
    throw new Error(message);
  }

  const answer = typeof parsed.response === "string" ? parsed.response.trim() : "";
  if (!answer) {
    throw new Error("La IA local no devolvio respuesta.");
  }
  return answer;
}

async function handleFreeAi(req, res) {
  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message || "Body invalido." });
    return;
  }

  const prompt = String(payload?.prompt || "").trim();
  const context = payload?.context || {};

  if (!prompt) {
    sendJson(res, 400, { error: "Escribe una pregunta para consultar la IA." });
    return;
  }

  try {
    const reply = await callOllama(prompt, context);
    sendJson(res, 200, {
      reply,
      provider: "ollama",
      model: OLLAMA_MODEL
    });
  } catch (error) {
    sendJson(res, 503, {
      error:
        "IA local no disponible. Instala Ollama, ejecuta `ollama pull llama3.2:3b` y deja corriendo `ollama serve`.",
      detail: error.message || "Ollama no responde."
    });
  }
}

async function handleFitnessCoach(req, res) {
  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message || "Body invalido." });
    return;
  }

  const action = payload?.action;
  if (action !== "plan" && action !== "tip") {
    sendJson(res, 400, { error: "Accion invalida. Usa plan o tip." });
    return;
  }

  if (!process.env.OPENAI_API_KEY) {
    sendJson(res, 503, {
      error: "Configura OPENAI_API_KEY para activar el coach real."
    });
    return;
  }

  try {
    if (action === "plan") {
      const goal = (payload.goal || "").trim() || "Hipertrofia equilibrada de 60 minutos";
      const day = payload.day || "hoy";
      const existing = Array.isArray(payload.exercises) ? payload.exercises : [];
      const systemPrompt =
        "Eres un coach de gimnasio serio y claro. Responde SOLO JSON valido con estructura {\"motivation\":\"...\",\"exercises\":[{\"title\":\"...\",\"sets\":\"...\",\"calories\":120}]} .";
      const userPrompt = [
        `Dia: ${day}.`,
        `Objetivo: ${goal}.`,
        "Devuelve entre 4 y 7 ejercicios utiles para gym con series/reps realistas.",
        "calories debe ser numero entero aproximado por ejercicio.",
        `Ejercicios actuales de referencia: ${JSON.stringify(existing).slice(0, 2000)}`
      ].join("\n");

      const text = await callOpenAI(systemPrompt, userPrompt);
      const parsed = extractJsonObject(text) || {};
      const exercises = normalizeExercises(parsed.exercises);

      if (!exercises.length) {
        sendJson(res, 422, {
          error: "OpenAI no devolvio ejercicios validos. Intenta de nuevo."
        });
        return;
      }

      sendJson(res, 200, {
        exercises,
        motivation:
          typeof parsed.motivation === "string" && parsed.motivation.trim()
            ? parsed.motivation.trim().slice(0, 220)
            : "Rutina lista. Enfocate en tecnica y constancia."
      });
      return;
    }

    const goal = (payload.goal || "").trim() || "Entrenar con buena tecnica";
    const day = payload.day || "hoy";
    const currentExercise = payload.currentExercise || null;
    const systemPrompt =
      "Eres un coach de gimnasio. Responde SOLO JSON valido con estructura {\"tip\":\"...\"}.";
    const userPrompt = [
      `Dia: ${day}.`,
      `Objetivo: ${goal}.`,
      `Ejercicio actual o siguiente: ${JSON.stringify(currentExercise)}.`,
      "Da un tip corto y accionable en espanol (max 180 caracteres)."
    ].join("\n");

    const text = await callOpenAI(systemPrompt, userPrompt);
    const parsed = extractJsonObject(text) || {};
    const tip =
      typeof parsed.tip === "string" && parsed.tip.trim()
        ? parsed.tip.trim().slice(0, 220)
        : "Mantén técnica limpia, respira controlado y evita acelerar repeticiones.";

    sendJson(res, 200, { tip });
  } catch (error) {
    sendJson(res, 500, {
      error: error.message || "Error consultando OpenAI."
    });
  }
}

const server = http.createServer(async (req, res) => {
  const rawPath = decodeURIComponent((req.url || "/").split("?")[0]);

  if (req.method === "POST" && rawPath === "/api/free-ai") {
    await handleFreeAi(req, res);
    return;
  }

  if (req.method === "POST" && rawPath === "/api/fitness-coach") {
    await handleFitnessCoach(req, res);
    return;
  }

  if (req.method === "GET" && rawPath === "/api/health") {
    const ollamaAvailable = await checkOllamaAvailability();
    sendJson(res, 200, {
      ok: true,
      app: "SR Life",
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      model: OPENAI_MODEL,
      envFileLoaded: ENV_LOADED,
      freeAi: {
        provider: "ollama",
        model: OLLAMA_MODEL,
        baseUrl: OLLAMA_BASE_URL,
        available: ollamaAvailable
      }
    });
    return;
  }

  const requestedPath = rawPath === "/" ? "/index.html" : rawPath;
  const normalized = path.normalize(requestedPath).replace(/^(\.\.[\\/])+/, "");
  const filePath = path.join(ROOT, normalized);

  if (!filePath.startsWith(ROOT)) {
    send(res, 403, "Forbidden");
    return;
  }

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats) {
      send(res, 404, "Not found");
      return;
    }

    const finalPath = stats.isDirectory() ? path.join(filePath, "index.html") : filePath;
    fs.readFile(finalPath, (readErr, content) => {
      if (readErr) {
        send(res, 404, "Not found");
        return;
      }
      const ext = path.extname(finalPath).toLowerCase();
      send(res, 200, content, MIME[ext] || "application/octet-stream");
    });
  });
});

server.listen(PORT, () => {
  console.log(`SR Life running on http://localhost:${PORT}`);
  console.log(`OpenAI model: ${OPENAI_MODEL}`);
  console.log(`.env loaded: ${ENV_LOADED ? "yes" : "no"} (${ENV_PATH})`);
  console.log(`OpenAI key set: ${process.env.OPENAI_API_KEY ? "yes" : "no"}`);
  console.log(`Free AI provider: ollama (${OLLAMA_MODEL}) at ${OLLAMA_BASE_URL}`);
});

