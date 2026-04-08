const STORAGE_KEY = "lifeCursorStateV1";
const AUTH_KEY = "lifeCursorAuthV1";
const SESSION_KEY = "lifeCursorSessionV1";
const NOTIFY_LOG_KEY = "lifeCursorNotifyLogV1";
const THEME_KEY = "srLifeThemeModeV1";
const UI_PREF_KEY = "srLifeUiPrefV1";
const AI_MEMORY_KEY = "srLifeAiMemoryV1";
const DEFAULT_SECTION_ID = "section-health";
const FITNESS_REST_SECONDS = 90;
const POMODORO_WORK_SECONDS = 25 * 60;
const POMODORO_BREAK_SECONDS = 5 * 60;

const DAY_ORDER = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const DAY_BY_INDEX = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DAY_LABEL = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miercoles",
  jueves: "Jueves",
  viernes: "Viernes",
  sabado: "Sabado",
  domingo: "Domingo"
};

const MOTIVATION_QUOTES = [
  "Tu disciplina hoy construye tu libertad de manana.",
  "Cada check es una promesa cumplida contigo.",
  "Pequenos avances diarios crean cambios grandes.",
  "No estas improvisando tu vida, la estas dirigiendo.",
  "Hazlo simple, hazlo constante, hazlo tuyo."
];

const BILL_STATUS = {
  pending: "Por pagar",
  paid: "Pagado",
  "not-arrived": "Aun no llega"
};

let state = loadState();
let selectedFitnessDay = state.fitness.selectedDay || getTodayDayKey();
let activeWorkDate = todayISO();
let deferredInstallPrompt = null;
let listenersBound = false;
let notificationTimer = null;
let heartbeatTimer = null;
let activeSectionId = DEFAULT_SECTION_ID;
let themeMode = loadThemeMode();
let systemThemeQuery = null;
let aiMemory = loadAiMemory();

const fitnessRuntime = {
  active: false,
  phase: "idle",
  running: false,
  currentIndex: -1,
  currentSet: 1,
  totalSets: 1,
  nextIndex: -1,
  nextSet: 1,
  elapsedSec: 0,
  restRemaining: FITNESS_REST_SECONDS,
  totalSec: 0
};

const workRuntime = {
  running: false,
  phase: "idle",
  remainingSec: POMODORO_WORK_SECONDS,
  cycle: 1
};

const dom = {
  authScreen: byId("authScreen"),
  appShell: byId("appShell"),
  authModeLabel: byId("authModeLabel"),
  authMessage: byId("authMessage"),
  registerForm: byId("registerForm"),
  loginForm: byId("loginForm"),
  registerUser: byId("registerUser"),
  registerPass: byId("registerPass"),
  registerPassConfirm: byId("registerPassConfirm"),
  loginUser: byId("loginUser"),
  loginPass: byId("loginPass"),
  todayLabel: byId("todayLabel"),
  logoutBtn: byId("logoutBtn"),
  installBtn: byId("installBtn"),
  notifyBtn: byId("notifyBtn"),
  systemMessage: byId("systemMessage"),
  themeLightBtn: byId("themeLightBtn"),
  themeDarkBtn: byId("themeDarkBtn"),
  themeAutoBtn: byId("themeAutoBtn"),
  themeColorMeta: byId("themeColorMeta"),

  overallRing: byId("overallRing"),
  overallPct: byId("overallPct"),
  overallTitle: byId("overallTitle"),
  overallCopy: byId("overallCopy"),

  healthSummary: byId("healthSummary"),
  healthForm: byId("healthForm"),
  healthSteps: byId("healthSteps"),
  healthSleep: byId("healthSleep"),
  healthWater: byId("healthWater"),
  healthHeart: byId("healthHeart"),
  healthMood: byId("healthMood"),

  fitnessDayTabs: byId("fitnessDayTabs"),
  fitnessList: byId("fitnessList"),
  fitnessMessage: byId("fitnessMessage"),
  fitnessProgressLabel: byId("fitnessProgressLabel"),
  fitnessProgressBar: byId("fitnessProgressBar"),
  fitnessLoadCoachPlanBtn: byId("fitnessLoadCoachPlanBtn"),
  fitnessRunnerPhase: byId("fitnessRunnerPhase"),
  fitnessRunnerExercise: byId("fitnessRunnerExercise"),
  fitnessRunnerTimer: byId("fitnessRunnerTimer"),
  fitnessStartBtn: byId("fitnessStartBtn"),
  fitnessPauseBtn: byId("fitnessPauseBtn"),
  fitnessCompleteBtn: byId("fitnessCompleteBtn"),
  fitnessSkipRestBtn: byId("fitnessSkipRestBtn"),
  fitnessExerciseForm: byId("fitnessExerciseForm"),
  exerciseName: byId("exerciseName"),
  exerciseSets: byId("exerciseSets"),
  exerciseCalories: byId("exerciseCalories"),

  incomeTotal: byId("incomeTotal"),
  expenseTotal: byId("expenseTotal"),
  balanceTotal: byId("balanceTotal"),
  financeChart: byId("financeChart"),
  transactionForm: byId("transactionForm"),
  txType: byId("txType"),
  txAmount: byId("txAmount"),
  txCategory: byId("txCategory"),
  txDate: byId("txDate"),
  transactionList: byId("transactionList"),

  billForm: byId("billForm"),
  billName: byId("billName"),
  billAmount: byId("billAmount"),
  billDueDate: byId("billDueDate"),
  billDueTime: byId("billDueTime"),
  billPayUrl: byId("billPayUrl"),
  billTableBody: byId("billTableBody"),

  workDatePicker: byId("workDatePicker"),
  workList: byId("workList"),
  workMessage: byId("workMessage"),
  workProgressLabel: byId("workProgressLabel"),
  workProgressBar: byId("workProgressBar"),
  workPomodoroPhase: byId("workPomodoroPhase"),
  workPomodoroTimer: byId("workPomodoroTimer"),
  workStartDayBtn: byId("workStartDayBtn"),
  workPomodoroStartBtn: byId("workPomodoroStartBtn"),
  workPomodoroPauseBtn: byId("workPomodoroPauseBtn"),
  workPomodoroSkipBtn: byId("workPomodoroSkipBtn"),
  freeAiStatus: byId("freeAiStatus"),
  freeAiPrompt: byId("freeAiPrompt"),
  freeAiAskBtn: byId("freeAiAskBtn"),
  freeAiReply: byId("freeAiReply"),
  workTaskForm: byId("workTaskForm"),
  workTaskTitle: byId("workTaskTitle"),
  tabLinks: document.querySelectorAll(".tab-link"),
  panels: document.querySelectorAll(".widget, .payments-section")
};

init();

function init() {
  const uiPrefs = loadUiPrefs();
  activeSectionId = uiPrefs.activeSection || DEFAULT_SECTION_ID;
  initThemeSystem();
  bindGlobalEvents();
  bindStaticEvents();
  registerServiceWorker();
  refreshAuthMode();
}

function byId(id) {
  return document.getElementById(id);
}

function uid(prefix) {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return `${prefix}-${window.crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

function loadThemeMode() {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === "light" || saved === "dark" || saved === "auto" ? saved : "auto";
}

function resolvedTheme(mode) {
  if (mode === "light" || mode === "dark") {
    return mode;
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function syncThemeButtons(mode) {
  const map = {
    light: dom.themeLightBtn,
    dark: dom.themeDarkBtn,
    auto: dom.themeAutoBtn
  };
  Object.keys(map).forEach((key) => {
    const btn = map[key];
    if (!btn) {
      return;
    }
    btn.classList.toggle("active", key === mode);
    btn.setAttribute("aria-pressed", key === mode ? "true" : "false");
  });
}

function applyTheme(mode) {
  const resolved = resolvedTheme(mode);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.setAttribute("data-theme-mode", mode);
  if (dom.themeColorMeta) {
    dom.themeColorMeta.setAttribute("content", resolved === "dark" ? "#0e1522" : "#f3f7fc");
  }
  syncThemeButtons(mode);
}

function setThemeMode(mode) {
  themeMode = mode;
  localStorage.setItem(THEME_KEY, mode);
  applyTheme(mode);
}

function initThemeSystem() {
  applyTheme(themeMode);
  if (!window.matchMedia) {
    return;
  }
  systemThemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    if (themeMode === "auto") {
      applyTheme("auto");
    }
  };
  if (typeof systemThemeQuery.addEventListener === "function") {
    systemThemeQuery.addEventListener("change", onChange);
  } else if (typeof systemThemeQuery.addListener === "function") {
    systemThemeQuery.addListener(onChange);
  }
}

function loadUiPrefs() {
  try {
    const raw = localStorage.getItem(UI_PREF_KEY);
    if (!raw) {
      return { activeSection: DEFAULT_SECTION_ID };
    }
    const parsed = JSON.parse(raw);
    const section = parsed && typeof parsed.activeSection === "string" ? parsed.activeSection : DEFAULT_SECTION_ID;
    return { activeSection: section };
  } catch {
    return { activeSection: DEFAULT_SECTION_ID };
  }
}

function saveUiPrefs() {
  localStorage.setItem(UI_PREF_KEY, JSON.stringify({ activeSection: activeSectionId }));
}

function loadAiMemory() {
  try {
    const raw = localStorage.getItem(AI_MEMORY_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .map((item) => ({
        at: typeof item.at === "string" ? item.at : new Date().toISOString(),
        prompt: typeof item.prompt === "string" ? item.prompt.slice(0, 280) : "",
        reply: typeof item.reply === "string" ? item.reply.slice(0, 320) : ""
      }))
      .filter((item) => item.prompt);
  } catch {
    return [];
  }
}

function saveAiMemory() {
  localStorage.setItem(AI_MEMORY_KEY, JSON.stringify(aiMemory));
}

function updateAiMemory(prompt, reply) {
  aiMemory.push({
    at: new Date().toISOString(),
    prompt: String(prompt || "").slice(0, 280),
    reply: String(reply || "").slice(0, 320)
  });
  if (aiMemory.length > 20) {
    aiMemory = aiMemory.slice(-20);
  }
  saveAiMemory();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysISO(isoDate, days) {
  const date = new Date(isoDate + "T00:00:00");
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatClock(totalSec) {
  const safe = Math.max(0, Number(totalSec) || 0);
  const mm = String(Math.floor(safe / 60)).padStart(2, "0");
  const ss = String(safe % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

function parseSetCount(setsText) {
  const raw = String(setsText || "").trim();
  const match = raw.match(/(\d{1,2})\s*[xX*×]/);
  if (!match) {
    return 1;
  }
  return Math.max(1, Math.min(20, Number(match[1]) || 1));
}

function startHeartbeatLoop() {
  if (heartbeatTimer) {
    return;
  }
  heartbeatTimer = setInterval(() => {
    tickFitnessRunner();
    tickWorkPomodoro();
  }, 1000);
}

function tickFitnessRunner() {
  if (!fitnessRuntime.active || !fitnessRuntime.running) {
    return;
  }

  if (fitnessRuntime.phase === "exercise") {
    fitnessRuntime.elapsedSec += 1;
    fitnessRuntime.totalSec += 1;
    renderFitnessRunner();
    return;
  }

  if (fitnessRuntime.phase === "rest") {
    fitnessRuntime.restRemaining -= 1;
    fitnessRuntime.totalSec += 1;
    if (fitnessRuntime.restRemaining <= 0) {
      moveToNextExerciseAfterRest();
    }
    renderFitnessRunner();
  }
}

function tickWorkPomodoro() {
  if (!workRuntime.running) {
    return;
  }
  workRuntime.remainingSec -= 1;
  if (workRuntime.remainingSec > 0) {
    renderWorkPomodoro();
    return;
  }

  if (workRuntime.phase === "focus") {
    workRuntime.phase = "break";
    workRuntime.remainingSec = POMODORO_BREAK_SECONDS;
    emitNotification("SR Life", "Bloque completado. Descansa 5 minutos.");
  } else {
    workRuntime.phase = "focus";
    workRuntime.remainingSec = POMODORO_WORK_SECONDS;
    workRuntime.cycle += 1;
    emitNotification("SR Life", "Descanso listo. Vuelve al enfoque.");
  }
  renderWorkPomodoro();
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getTodayDayKey() {
  return DAY_BY_INDEX[new Date().getDay()];
}

function formatDateLong(isoDate) {
  const date = new Date(isoDate + "T00:00:00");
  return date.toLocaleDateString("es-CO", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function formatShortDate(isoDate) {
  if (!isoDate) {
    return "Sin fecha";
  }
  const date = new Date(isoDate + "T00:00:00");
  return date.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function money(value) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
  }).format(value || 0);
}

function deepMerge(target, source) {
  if (!source || typeof source !== "object") {
    return target;
  }
  Object.keys(source).forEach((key) => {
    const sourceValue = source[key];
    if (Array.isArray(sourceValue)) {
      target[key] = sourceValue;
      return;
    }
    if (sourceValue && typeof sourceValue === "object") {
      if (!target[key] || typeof target[key] !== "object" || Array.isArray(target[key])) {
        target[key] = {};
      }
      deepMerge(target[key], sourceValue);
      return;
    }
    target[key] = sourceValue;
  });
  return target;
}

function buildExercise(title, sets, calories) {
  return {
    id: uid("ex"),
    title,
    sets,
    calories,
    done: false
  };
}

function createDefaultFitnessPlan() {
  return {
    lunes: [
      buildExercise("Sentadilla trasera", "4x8", 95),
      buildExercise("Prensa", "4x12", 80),
      buildExercise("Peso muerto rumano", "3x10", 70)
    ],
    martes: [
      buildExercise("Press banca", "4x8", 75),
      buildExercise("Remo con barra", "4x10", 72),
      buildExercise("Plancha", "4x45s", 35)
    ],
    miercoles: [
      buildExercise("Cardio zona 2", "35 min", 250),
      buildExercise("Movilidad cadera", "15 min", 50)
    ],
    jueves: [
      buildExercise("Hip thrust", "4x10", 88),
      buildExercise("Zancadas", "3x12", 70),
      buildExercise("Abduccion", "3x20", 48)
    ],
    viernes: [
      buildExercise("Dominadas asistidas", "4x8", 65),
      buildExercise("Press militar", "4x8", 60),
      buildExercise("Curl biceps", "3x12", 40)
    ],
    sabado: [buildExercise("Caminata larga", "45 min", 280)],
    domingo: []
  };
}

function createCoachWeeklyPlan() {
  return {
    lunes: [
      buildExercise("Press de pecho", "4x10-12", 95),
      buildExercise("Aperturas en maquina (fly)", "4x12-15", 80),
      buildExercise("Flexiones", "3xFallo", 70),
      buildExercise("Jalon de triceps en polea", "4x12-15", 55),
      buildExercise("Fondos en banca", "3x12-15", 50),
      buildExercise("Crunch", "3x25", 35),
      buildExercise("Plancha", "3x1 min", 30)
    ],
    martes: [
      buildExercise("Jalon al pecho", "4x10-12", 85),
      buildExercise("Remo en maquina", "4x12", 78),
      buildExercise("Superman", "3x20", 32),
      buildExercise("Curl en polea", "4x12", 48),
      buildExercise("Curl alterno", "3x12", 45)
    ],
    miercoles: [
      buildExercise("Caminadora o bici", "20-30 min", 220),
      buildExercise("Crunch", "3x25", 35),
      buildExercise("Plancha", "3x1 min", 30)
    ],
    jueves: [
      buildExercise("Prensa o sentadilla", "4x12", 100),
      buildExercise("Extension de pierna", "4x12-15", 72),
      buildExercise("Curl femoral", "4x12", 68),
      buildExercise("Pantorrillas", "5x20", 62)
    ],
    viernes: [
      buildExercise("Press hombro", "4x10-12", 70),
      buildExercise("Elevaciones laterales", "4x12", 52),
      buildExercise("Full body ligero", "3 rondas", 120)
    ],
    sabado: [
      buildExercise("Cardio suave (caminata o bici)", "25-35 min", 210)
    ],
    domingo: []
  };
}

function createDefaultState() {
  const today = todayISO();
  return {
    health: {
      steps: 8400,
      sleepHours: 7.3,
      waterLiters: 2.2,
      restingHeartRate: 61,
      mood: "Con enfoque"
    },
    fitness: {
      selectedDay: getTodayDayKey(),
      plan: createDefaultFitnessPlan()
    },
    finance: {
      transactions: [
        {
          id: uid("tx"),
          type: "income",
          amount: 2400000,
          category: "Ingreso principal",
          date: today
        },
        {
          id: uid("tx"),
          type: "expense",
          amount: 72000,
          category: "Comida",
          date: today
        }
      ],
      bills: [
        {
          id: uid("bill"),
          name: "Internet hogar",
          amount: 98000,
          dueDate: addDaysISO(today, 6),
          dueTime: "12:00",
          status: "pending",
          payUrl: "",
          lastPaymentDate: "",
          receiptName: "",
          receiptData: ""
        }
      ]
    },
    work: {
      tasksByDate: {
        [today]: [
          { id: uid("task"), title: "Planear bloque profundo de trabajo", done: false },
          { id: uid("task"), title: "Cerrar 3 tareas importantes", done: false }
        ]
      }
    }
  };
}

function normalizeState(data) {
  DAY_ORDER.forEach((day) => {
    if (!Array.isArray(data.fitness.plan[day])) {
      data.fitness.plan[day] = [];
    }
    data.fitness.plan[day] = data.fitness.plan[day].map((exercise) => ({
      id: exercise.id || uid("ex"),
      title: exercise.title || "Ejercicio",
      sets: exercise.sets || "3x10",
      calories: Number(exercise.calories) || 0,
      done: Boolean(exercise.done)
    }));
  });
  if (!data.fitness.selectedDay || !DAY_ORDER.includes(data.fitness.selectedDay)) {
    data.fitness.selectedDay = getTodayDayKey();
  }
  if (!data.work.tasksByDate || typeof data.work.tasksByDate !== "object") {
    data.work.tasksByDate = {};
  }
  if (!Array.isArray(data.finance.transactions)) {
    data.finance.transactions = [];
  }
  if (!Array.isArray(data.finance.bills)) {
    data.finance.bills = [];
  }
  data.finance.bills = data.finance.bills.map((bill) => ({
    ...bill,
    dueTime: bill.dueTime || "",
    payUrl: bill.payUrl || "",
    lastPaymentDate: bill.lastPaymentDate || "",
    receiptName: bill.receiptName || "",
    receiptData: bill.receiptData || ""
  }));
}

function loadState() {
  const fallback = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    const merged = deepMerge(clone(fallback), parsed);
    normalizeState(merged);
    return merged;
  } catch (error) {
    console.error("Error loading state", error);
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function setAuth(username, password) {
  const payload = {
    username,
    password: btoa(password)
  };
  localStorage.setItem(AUTH_KEY, JSON.stringify(payload));
}

function setSession(active) {
  localStorage.setItem(SESSION_KEY, active ? "1" : "0");
}

function hasSession() {
  return localStorage.getItem(SESSION_KEY) === "1";
}

function clearForm(formElement) {
  if (formElement) {
    formElement.reset();
  }
}

function setAuthMessage(message, type) {
  dom.authMessage.textContent = message || "";
  dom.authMessage.className = "feedback";
  if (type) {
    dom.authMessage.classList.add(type);
  }
}

function setSystemMessage(message, type) {
  dom.systemMessage.textContent = message || "";
  dom.systemMessage.className = "system-message";
  if (type) {
    dom.systemMessage.classList.add(type);
  }
}

function renderCurrentSection() {
  switch (activeSectionId) {
    case "section-health":
      renderHealth();
      break;
    case "section-fitness":
      renderFitness();
      break;
    case "section-finance":
      renderFinance();
      break;
    case "section-work":
      renderWork();
      break;
    case "section-payments":
      renderBills();
      break;
    default:
      activeSectionId = DEFAULT_SECTION_ID;
      renderHealth();
  }
}

function setActiveSection(targetId, shouldRender) {
  const nextId = byId(targetId) ? targetId : DEFAULT_SECTION_ID;
  activeSectionId = nextId;
  saveUiPrefs();

  dom.tabLinks.forEach((link) => {
    const isActive = link.dataset.target === activeSectionId;
    link.classList.toggle("active", isActive);
    link.setAttribute("aria-selected", isActive ? "true" : "false");
  });

  dom.panels.forEach((section) => {
    section.classList.toggle("active-tab", section.id === activeSectionId);
  });

  if (shouldRender !== false) {
    renderCurrentSection();
  }
}

function refreshAuthMode() {
  const auth = getAuth();
  const loggedIn = auth && hasSession();

  if (loggedIn) {
    showApp();
    return;
  }

  dom.authScreen.classList.remove("hidden");
  dom.appShell.classList.add("hidden");

  if (!auth) {
    dom.authModeLabel.textContent = "Crea tu usuario personal para iniciar este panel.";
    dom.registerForm.classList.remove("hidden");
    dom.loginForm.classList.add("hidden");
  } else {
    dom.authModeLabel.textContent = "Ingresa con tu usuario para abrir tu dashboard.";
    dom.registerForm.classList.add("hidden");
    dom.loginForm.classList.remove("hidden");
  }

  setAuthMessage("");
}

function showApp() {
  dom.authScreen.classList.add("hidden");
  dom.appShell.classList.remove("hidden");

  const today = todayISO();
  dom.txDate.value = today;
  dom.billDueDate.value = addDaysISO(today, 7);
  dom.billDueTime.value = "12:00";
  dom.workDatePicker.value = today;
  activeWorkDate = dom.workDatePicker.value;

  selectedFitnessDay = state.fitness.selectedDay || getTodayDayKey();
  setActiveSection(activeSectionId, false);

  renderAll();
  startHeartbeatLoop();
  checkFreeAiStatus();
  startNotificationLoop();
  checkDueNotifications();
}

function bindGlobalEvents() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    dom.installBtn.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    dom.installBtn.classList.add("hidden");
    setSystemMessage("App instalada en inicio.");
  });

  window.addEventListener("resize", () => {
    if (!dom.appShell.classList.contains("hidden") && activeSectionId === "section-finance") {
      drawFinanceChart();
    }
  });
}

function bindStaticEvents() {
  if (listenersBound) {
    return;
  }
  listenersBound = true;

  dom.registerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const username = dom.registerUser.value.trim();
    const pass = dom.registerPass.value;
    const confirmPass = dom.registerPassConfirm.value;

    if (username.length < 3) {
      setAuthMessage("El usuario debe tener minimo 3 caracteres.", "warn");
      return;
    }
    if (pass.length < 4) {
      setAuthMessage("La contrasena debe tener minimo 4 caracteres.", "warn");
      return;
    }
    if (pass !== confirmPass) {
      setAuthMessage("Las contrasenas no coinciden.", "error");
      return;
    }

    setAuth(username, pass);
    setSession(true);
    clearForm(dom.registerForm);
    setAuthMessage("");
    setSystemMessage("Usuario creado. Bienvenido a SR Life.");
    showApp();
  });

  dom.loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const auth = getAuth();
    if (!auth) {
      refreshAuthMode();
      return;
    }

    const username = dom.loginUser.value.trim();
    const pass = dom.loginPass.value;
    const valid = username === auth.username && btoa(pass) === auth.password;

    if (!valid) {
      setAuthMessage("Usuario o contrasena incorrectos.", "error");
      return;
    }

    setSession(true);
    clearForm(dom.loginForm);
    setAuthMessage("");
    setSystemMessage("Sesion iniciada.");
    showApp();
  });

  dom.logoutBtn.addEventListener("click", () => {
    setSession(false);
    resetFitnessRunner();
    workRuntime.running = false;
    workRuntime.phase = "idle";
    workRuntime.remainingSec = POMODORO_WORK_SECONDS;
    workRuntime.cycle = 1;
    renderWorkPomodoro();
    setSystemMessage("");
    refreshAuthMode();
  });

  dom.installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      setSystemMessage("La instalacion no esta disponible en este navegador.", "warn");
      return;
    }
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    dom.installBtn.classList.add("hidden");
  });

  dom.notifyBtn.addEventListener("click", async () => {
    await enableNotifications();
  });

  if (dom.themeLightBtn && dom.themeDarkBtn && dom.themeAutoBtn) {
    dom.themeLightBtn.addEventListener("click", () => {
      setThemeMode("light");
    });
    dom.themeDarkBtn.addEventListener("click", () => {
      setThemeMode("dark");
    });
    dom.themeAutoBtn.addEventListener("click", () => {
      setThemeMode("auto");
    });
  }

  dom.healthForm.addEventListener("submit", (event) => {
    event.preventDefault();
    state.health.steps = Number(dom.healthSteps.value) || 0;
    state.health.sleepHours = Number(dom.healthSleep.value) || 0;
    state.health.waterLiters = Number(dom.healthWater.value) || 0;
    state.health.restingHeartRate = Number(dom.healthHeart.value) || 0;
    state.health.mood = dom.healthMood.value.trim();
    saveAndRender("Datos de salud actualizados.");
  });

  dom.fitnessDayTabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-day]");
    if (!button) {
      return;
    }
    if (fitnessRuntime.active && selectedFitnessDay !== button.dataset.day) {
      resetFitnessRunner();
    }
    selectedFitnessDay = button.dataset.day;
    state.fitness.selectedDay = selectedFitnessDay;
    saveAndRender();
  });

  if (dom.fitnessLoadCoachPlanBtn) {
    dom.fitnessLoadCoachPlanBtn.addEventListener("click", () => {
      applyCoachWeeklyPlan();
    });
  }

  dom.fitnessList.addEventListener("change", (event) => {
    const checkbox = event.target.closest("input[data-role='exercise-check']");
    if (!checkbox) {
      return;
    }
    const id = checkbox.dataset.id;
    const dayPlan = getPlanForDay(selectedFitnessDay);
    const exercise = dayPlan.find((item) => item.id === id);
    if (!exercise) {
      return;
    }
    exercise.done = checkbox.checked;
    saveAndRender();
  });

  dom.fitnessList.addEventListener("click", (event) => {
    const remove = event.target.closest("button[data-role='exercise-delete']");
    if (!remove) {
      return;
    }
    const id = remove.dataset.id;
    state.fitness.plan[selectedFitnessDay] = getPlanForDay(selectedFitnessDay).filter((item) => item.id !== id);
    saveAndRender("Ejercicio eliminado.");
  });

  dom.fitnessExerciseForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = dom.exerciseName.value.trim();
    const sets = dom.exerciseSets.value.trim();
    const calories = Number(dom.exerciseCalories.value) || 0;
    if (!title || !sets || calories <= 0) {
      setSystemMessage("Completa bien el ejercicio para agregarlo.", "warn");
      return;
    }
    getPlanForDay(selectedFitnessDay).push({
      id: uid("ex"),
      title,
      sets,
      calories,
      done: false
    });
    clearForm(dom.fitnessExerciseForm);
    saveAndRender("Ejercicio agregado al plan.");
  });

  dom.tabLinks.forEach((link) => {
    link.addEventListener("click", () => {
      const targetId = link.dataset.target;
      setActiveSection(targetId, true);
    });
  });

  if (dom.fitnessStartBtn) {
    dom.fitnessStartBtn.addEventListener("click", () => {
      startFitnessRunner();
    });
  }
  if (dom.fitnessPauseBtn) {
    dom.fitnessPauseBtn.addEventListener("click", () => {
      toggleFitnessPause();
    });
  }
  if (dom.fitnessCompleteBtn) {
    dom.fitnessCompleteBtn.addEventListener("click", () => {
      completeCurrentSet();
    });
  }
  if (dom.fitnessSkipRestBtn) {
    dom.fitnessSkipRestBtn.addEventListener("click", () => {
      skipRestAndContinue();
    });
  }

  if (dom.workStartDayBtn) {
    dom.workStartDayBtn.addEventListener("click", () => {
      startWorkDayFocus();
    });
  }
  if (dom.workPomodoroStartBtn) {
    dom.workPomodoroStartBtn.addEventListener("click", () => {
      startOrResumePomodoro();
    });
  }
  if (dom.workPomodoroPauseBtn) {
    dom.workPomodoroPauseBtn.addEventListener("click", () => {
      togglePomodoroPause();
    });
  }
  if (dom.workPomodoroSkipBtn) {
    dom.workPomodoroSkipBtn.addEventListener("click", () => {
      skipPomodoroBreak();
    });
  }

  if (dom.freeAiAskBtn) {
    dom.freeAiAskBtn.addEventListener("click", async () => {
      await askFreeAssistant();
    });
  }

  dom.transactionForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const type = dom.txType.value;
    const amount = Number(dom.txAmount.value) || 0;
    const category = dom.txCategory.value.trim();
    const date = dom.txDate.value;

    if (!type || amount <= 0 || !category || !date) {
      setSystemMessage("Completa tipo, monto, categoria y fecha.", "warn");
      return;
    }

    state.finance.transactions.push({
      id: uid("tx"),
      type,
      amount,
      category,
      date
    });

    clearForm(dom.transactionForm);
    dom.txDate.value = todayISO();
    saveAndRender("Movimiento financiero agregado.");
  });

  dom.billForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = dom.billName.value.trim();
    const amount = Number(dom.billAmount.value) || 0;
    const dueDate = dom.billDueDate.value;
    const dueTime = dom.billDueTime.value;
    const payUrl = dom.billPayUrl.value.trim();

    if (!name || amount <= 0 || !dueDate) {
      setSystemMessage("Completa nombre, monto y fecha limite.", "warn");
      return;
    }

    state.finance.bills.push({
      id: uid("bill"),
      name,
      amount,
      dueDate,
      dueTime,
      status: "pending",
      payUrl,
      lastPaymentDate: "",
      receiptName: "",
      receiptData: ""
    });

    clearForm(dom.billForm);
    dom.billDueDate.value = addDaysISO(todayISO(), 7);
    dom.billDueTime.value = "12:00";
    saveAndRender("Recibo agregado con exito.");
  });

  dom.billTableBody.addEventListener("click", (event) => {
    const paidButton = event.target.closest("button[data-role='bill-paid']");
    if (paidButton) {
      const bill = findBillById(paidButton.dataset.id);
      if (!bill) {
        return;
      }
      bill.status = "paid";
      bill.lastPaymentDate = todayISO();
      saveAndRender("Recibo marcado como pagado.");
      return;
    }

    const removeButton = event.target.closest("button[data-role='bill-remove']");
    if (removeButton) {
      const targetId = removeButton.dataset.id;
      state.finance.bills = state.finance.bills.filter((item) => item.id !== targetId);
      saveAndRender("Recibo eliminado.");
    }
  });

  dom.billTableBody.addEventListener("change", async (event) => {
    const statusSelect = event.target.closest("select[data-role='bill-status']");
    if (statusSelect) {
      const bill = findBillById(statusSelect.dataset.id);
      if (!bill) {
        return;
      }
      bill.status = statusSelect.value;
      if (bill.status === "paid" && !bill.lastPaymentDate) {
        bill.lastPaymentDate = todayISO();
      }
      saveAndRender("Estado de recibo actualizado.");
      return;
    }

    const fileInput = event.target.closest("input[data-role='bill-receipt']");
    if (fileInput) {
      const bill = findBillById(fileInput.dataset.id);
      const file = fileInput.files && fileInput.files[0];
      if (!bill || !file) {
        return;
      }
      const dataUrl = await readFileAsDataUrl(file);
      bill.receiptData = dataUrl;
      bill.receiptName = file.name;
      saveAndRender("Comprobante adjuntado.");
    }
  });

  dom.workDatePicker.addEventListener("change", () => {
    activeWorkDate = dom.workDatePicker.value || todayISO();
    renderWork();
    renderOverall();
  });

  dom.workTaskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = dom.workTaskTitle.value.trim();
    if (!title) {
      setSystemMessage("Escribe una meta para agregarla.", "warn");
      return;
    }
    getTasksForDate(activeWorkDate).push({
      id: uid("task"),
      title,
      done: false
    });
    clearForm(dom.workTaskForm);
    saveAndRender("Meta agregada a tu dia.");
  });

  dom.workList.addEventListener("change", (event) => {
    const checkbox = event.target.closest("input[data-role='task-check']");
    if (!checkbox) {
      return;
    }
    const task = getTasksForDate(activeWorkDate).find((item) => item.id === checkbox.dataset.id);
    if (!task) {
      return;
    }
    task.done = checkbox.checked;
    saveAndRender();
  });

  dom.workList.addEventListener("click", (event) => {
    const remove = event.target.closest("button[data-role='task-delete']");
    if (!remove) {
      return;
    }
    const targetId = remove.dataset.id;
    state.work.tasksByDate[activeWorkDate] = getTasksForDate(activeWorkDate).filter((item) => item.id !== targetId);
    saveAndRender("Meta eliminada.");
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service worker registration failed", error);
    });
  });
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    setSystemMessage("Este navegador no soporta notificaciones web.", "warn");
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    setSystemMessage("No se habilitaron las notificaciones.", "warn");
    return;
  }

  dom.notifyBtn.textContent = "Notificaciones activas";
  await emitNotification("SR Life", "Listo. Te recordare pagos 2 dias antes de su fecha limite.");
  checkDueNotifications();
}

function startNotificationLoop() {
  if (notificationTimer) {
    clearInterval(notificationTimer);
  }
  notificationTimer = setInterval(() => {
    checkDueNotifications();
  }, 60 * 60 * 1000);
}

function readNotifyLog() {
  try {
    const raw = localStorage.getItem(NOTIFY_LOG_KEY);
    if (!raw) {
      return {};
    }
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function writeNotifyLog(log) {
  localStorage.setItem(NOTIFY_LOG_KEY, JSON.stringify(log));
}

function cleanOldNotifyLog(log, bills) {
  const validKeys = new Set(bills.map((bill) => `${bill.id}:${bill.dueDate}`));
  Object.keys(log).forEach((key) => {
    if (!validKeys.has(key)) {
      delete log[key];
    }
  });
}

async function emitNotification(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }
  if (navigator.serviceWorker) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.showNotification(title, {
        body,
        icon: "./assets/icon-192.png",
        badge: "./assets/icon-192.png",
        tag: "life-cursor-bill"
      });
      return;
    }
  }
  new Notification(title, {
    body,
    icon: "./assets/icon-192.png"
  });
}

async function checkDueNotifications() {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }

  const today = startOfDay(new Date());
  const log = readNotifyLog();
  let changed = false;

  cleanOldNotifyLog(log, state.finance.bills);

  for (const bill of state.finance.bills) {
    if (!bill.dueDate || bill.status === "paid") {
      continue;
    }

    const dueDate = startOfDay(new Date(bill.dueDate + "T00:00:00"));
    const daysLeft = Math.ceil((dueDate.getTime() - today.getTime()) / 86400000);
    const logKey = `${bill.id}:${bill.dueDate}`;

    if (daysLeft <= 2 && daysLeft >= 0 && !log[logKey]) {
      await emitNotification(
        `Pago pendiente: ${bill.name}`,
        `Faltan ${daysLeft} dia(s). Fecha limite: ${formatShortDate(bill.dueDate)}.`
      );
      log[logKey] = new Date().toISOString();
      changed = true;
    }
  }

  if (changed) {
    writeNotifyLog(log);
  }
}

function saveAndRender(message, type) {
  saveState();
  renderAll();
  if (message) {
    setSystemMessage(message, type);
  }
  checkDueNotifications();
}

function getPlanForDay(day) {
  if (!state.fitness.plan[day]) {
    state.fitness.plan[day] = [];
  }
  return state.fitness.plan[day];
}

function applyCoachWeeklyPlan() {
  state.fitness.plan = createCoachWeeklyPlan();
  state.fitness.selectedDay = selectedFitnessDay;
  resetFitnessRunner();
  saveAndRender("Plan semanal del coach cargado.");
}

function getTasksForDate(isoDate) {
  if (!state.work.tasksByDate[isoDate]) {
    state.work.tasksByDate[isoDate] = [];
  }
  return state.work.tasksByDate[isoDate];
}

function getNextPendingExerciseIndex(items, startIndex) {
  for (let i = startIndex; i < items.length; i += 1) {
    if (!items[i].done) {
      return i;
    }
  }
  return -1;
}

function resetFitnessRunner() {
  fitnessRuntime.active = false;
  fitnessRuntime.phase = "idle";
  fitnessRuntime.running = false;
  fitnessRuntime.currentIndex = -1;
  fitnessRuntime.currentSet = 1;
  fitnessRuntime.totalSets = 1;
  fitnessRuntime.nextIndex = -1;
  fitnessRuntime.nextSet = 1;
  fitnessRuntime.elapsedSec = 0;
  fitnessRuntime.restRemaining = FITNESS_REST_SECONDS;
  fitnessRuntime.totalSec = 0;
  renderFitnessRunner();
}

function queueFitnessRest(nextIndex, nextSet) {
  fitnessRuntime.phase = "rest";
  fitnessRuntime.running = true;
  fitnessRuntime.nextIndex = nextIndex;
  fitnessRuntime.nextSet = Math.max(1, Number(nextSet) || 1);
  fitnessRuntime.restRemaining = FITNESS_REST_SECONDS;
  fitnessRuntime.elapsedSec = 0;
}

function startFitnessRunner() {
  const dayPlan = getPlanForDay(selectedFitnessDay);
  if (!dayPlan.length) {
    setSystemMessage("No hay ejercicios para iniciar entrenamiento en este dia.", "warn");
    return;
  }

  let firstPending = dayPlan.findIndex((item) => !item.done);
  if (firstPending < 0) {
    dayPlan.forEach((item) => {
      item.done = false;
    });
    firstPending = 0;
    saveState();
    setSystemMessage("Plan reiniciado para una nueva sesion.");
  }

  const current = dayPlan[firstPending];
  fitnessRuntime.active = true;
  fitnessRuntime.phase = "exercise";
  fitnessRuntime.running = true;
  fitnessRuntime.currentIndex = firstPending;
  fitnessRuntime.currentSet = 1;
  fitnessRuntime.totalSets = parseSetCount(current && current.sets);
  fitnessRuntime.nextIndex = -1;
  fitnessRuntime.nextSet = 1;
  fitnessRuntime.elapsedSec = 0;
  fitnessRuntime.restRemaining = FITNESS_REST_SECONDS;
  fitnessRuntime.totalSec = 0;
  renderFitnessRunner();
}

function toggleFitnessPause() {
  if (!fitnessRuntime.active) {
    startFitnessRunner();
    return;
  }
  fitnessRuntime.running = !fitnessRuntime.running;
  renderFitnessRunner();
}

function completeCurrentSet() {
  if (!fitnessRuntime.active || fitnessRuntime.phase !== "exercise") {
    return;
  }
  const dayPlan = getPlanForDay(selectedFitnessDay);
  const current = dayPlan[fitnessRuntime.currentIndex];
  if (!current) {
    return;
  }

  if (fitnessRuntime.currentSet < fitnessRuntime.totalSets) {
    queueFitnessRest(fitnessRuntime.currentIndex, fitnessRuntime.currentSet + 1);
    renderFitnessRunner();
    return;
  }

  current.done = true;
  const nextIndex = getNextPendingExerciseIndex(dayPlan, fitnessRuntime.currentIndex + 1);
  if (nextIndex < 0) {
    fitnessRuntime.phase = "done";
    fitnessRuntime.running = false;
    fitnessRuntime.active = false;
    fitnessRuntime.nextIndex = -1;
    fitnessRuntime.nextSet = 1;
    saveAndRender("Entrenamiento completado. Excelente sesion.");
    renderFitnessRunner();
    return;
  }

  queueFitnessRest(nextIndex, 1);
  saveState();
  renderFitnessRunner();
}

function moveToNextExerciseAfterRest() {
  if (fitnessRuntime.nextIndex < 0) {
    fitnessRuntime.phase = "done";
    fitnessRuntime.running = false;
    fitnessRuntime.active = false;
    renderFitnessRunner();
    return;
  }
  const dayPlan = getPlanForDay(selectedFitnessDay);
  const nextExercise = dayPlan[fitnessRuntime.nextIndex];

  fitnessRuntime.phase = "exercise";
  fitnessRuntime.currentIndex = fitnessRuntime.nextIndex;
  fitnessRuntime.currentSet = fitnessRuntime.nextSet;
  fitnessRuntime.totalSets = parseSetCount(nextExercise && nextExercise.sets);
  fitnessRuntime.nextIndex = -1;
  fitnessRuntime.nextSet = 1;
  fitnessRuntime.elapsedSec = 0;
  fitnessRuntime.restRemaining = FITNESS_REST_SECONDS;
  fitnessRuntime.running = true;
}

function skipRestAndContinue() {
  if (fitnessRuntime.phase !== "rest") {
    return;
  }
  moveToNextExerciseAfterRest();
  renderFitnessRunner();
}

function renderFitnessRunner() {
  if (!dom.fitnessRunnerPhase || !dom.fitnessRunnerExercise || !dom.fitnessRunnerTimer) {
    return;
  }

  const dayPlan = getPlanForDay(selectedFitnessDay);
  const currentExercise = fitnessRuntime.currentIndex >= 0 ? dayPlan[fitnessRuntime.currentIndex] : null;

  let phaseLabel = "Listo para iniciar";
  let phaseClass = "idle";
  let timerValue = "00:00";

  if (fitnessRuntime.phase === "exercise") {
    phaseLabel = fitnessRuntime.running ? "En ejercicio" : "Ejercicio pausado";
    phaseClass = "exercise";
    timerValue = formatClock(fitnessRuntime.elapsedSec);
  } else if (fitnessRuntime.phase === "rest") {
    phaseLabel = fitnessRuntime.running ? "Descanso activo" : "Descanso pausado";
    phaseClass = "rest";
    timerValue = formatClock(fitnessRuntime.restRemaining);
  } else if (fitnessRuntime.phase === "done") {
    phaseLabel = "Entrenamiento completado";
    phaseClass = "done";
    timerValue = formatClock(fitnessRuntime.totalSec);
  }

  dom.fitnessRunnerPhase.textContent = phaseLabel;
  dom.fitnessRunnerPhase.className = `runner-phase ${phaseClass}`;
  dom.fitnessRunnerTimer.textContent = timerValue;

  if (fitnessRuntime.phase === "rest") {
    const nextExercise = fitnessRuntime.nextIndex >= 0 ? dayPlan[fitnessRuntime.nextIndex] : null;
    if (nextExercise) {
      const nextTotalSets = parseSetCount(nextExercise.sets);
      dom.fitnessRunnerExercise.textContent = `Descansa 90s. Luego: ${nextExercise.title} · Serie ${fitnessRuntime.nextSet}/${nextTotalSets}`;
    } else {
      dom.fitnessRunnerExercise.textContent = "Descansa 90s.";
    }
  } else if (currentExercise) {
    dom.fitnessRunnerExercise.textContent = `${currentExercise.title} · Serie ${fitnessRuntime.currentSet}/${fitnessRuntime.totalSets} (${currentExercise.sets})`;
  } else {
    dom.fitnessRunnerExercise.textContent = "Sin entrenamiento activo.";
  }

  if (dom.fitnessStartBtn) {
    dom.fitnessStartBtn.textContent = fitnessRuntime.phase === "done" ? "Reiniciar entrenamiento" : "Iniciar entrenamiento";
  }
  if (dom.fitnessPauseBtn) {
    dom.fitnessPauseBtn.textContent = fitnessRuntime.running ? "Pausar" : "Reanudar";
    dom.fitnessPauseBtn.disabled = fitnessRuntime.phase === "idle" || fitnessRuntime.phase === "done";
  }
  if (dom.fitnessCompleteBtn) {
    dom.fitnessCompleteBtn.textContent = "Completar serie";
    dom.fitnessCompleteBtn.disabled = fitnessRuntime.phase !== "exercise";
  }
  if (dom.fitnessSkipRestBtn) {
    dom.fitnessSkipRestBtn.disabled = fitnessRuntime.phase !== "rest";
  }
}

function startOrResumePomodoro() {
  if (workRuntime.phase === "idle") {
    workRuntime.phase = "focus";
    workRuntime.remainingSec = POMODORO_WORK_SECONDS;
    workRuntime.running = true;
    renderWorkPomodoro();
    return;
  }
  workRuntime.running = true;
  renderWorkPomodoro();
}

function togglePomodoroPause() {
  if (workRuntime.phase === "idle") {
    startOrResumePomodoro();
    return;
  }
  workRuntime.running = !workRuntime.running;
  renderWorkPomodoro();
}

function skipPomodoroBreak() {
  if (workRuntime.phase !== "break") {
    return;
  }
  workRuntime.phase = "focus";
  workRuntime.remainingSec = POMODORO_WORK_SECONDS;
  workRuntime.running = true;
  renderWorkPomodoro();
}

function startWorkDayFocus() {
  if (workRuntime.phase === "idle") {
    workRuntime.phase = "focus";
    workRuntime.remainingSec = POMODORO_WORK_SECONDS;
  }
  workRuntime.running = true;
  renderWorkPomodoro();
  setSystemMessage("Bloque de trabajo iniciado. Mantente en enfoque.");
}

function renderWorkPomodoro() {
  if (!dom.workPomodoroPhase || !dom.workPomodoroTimer) {
    return;
  }

  let label = "Pomodoro inactivo";
  let cls = "idle";

  if (workRuntime.phase === "focus") {
    label = workRuntime.running ? "En enfoque" : "Enfoque pausado";
    cls = "exercise";
  } else if (workRuntime.phase === "break") {
    label = workRuntime.running ? "En descanso" : "Descanso pausado";
    cls = "rest";
  }

  dom.workPomodoroPhase.textContent = `${label} · ciclo ${workRuntime.cycle}`;
  dom.workPomodoroPhase.className = `runner-phase ${cls}`;
  dom.workPomodoroTimer.textContent = formatClock(workRuntime.remainingSec);

  if (dom.workPomodoroPauseBtn) {
    dom.workPomodoroPauseBtn.textContent = workRuntime.running ? "Pausar" : "Reanudar";
    dom.workPomodoroPauseBtn.disabled = workRuntime.phase === "idle";
  }
  if (dom.workPomodoroSkipBtn) {
    dom.workPomodoroSkipBtn.disabled = workRuntime.phase !== "break";
  }
}

function setFreeAiStatus(label, phaseClass) {
  if (!dom.freeAiStatus) {
    return;
  }
  dom.freeAiStatus.textContent = label;
  dom.freeAiStatus.className = `runner-phase ${phaseClass || "idle"}`;
}

function freeAiContextSummary() {
  const fitness = fitnessStats(selectedFitnessDay);
  const tasks = getTasksForDate(activeWorkDate);
  const pendingTasks = tasks.filter((item) => !item.done).map((item) => item.title).slice(0, 6);
  const pendingExercises = fitness.items.filter((item) => !item.done).map((item) => item.title).slice(0, 6);
  const recentMemory = aiMemory.slice(-6);

  return {
    section: activeSectionId,
    date: todayISO(),
    fitness: {
      day: selectedFitnessDay,
      progress: `${fitness.done}/${fitness.total}`,
      pending: pendingExercises
    },
    work: {
      date: activeWorkDate,
      progress: tasks.length ? `${tasks.filter((item) => item.done).length}/${tasks.length}` : "0/0",
      pending: pendingTasks
    },
    memory: {
      totalInteractions: aiMemory.length,
      recent: recentMemory
    }
  };
}

async function checkFreeAiStatus() {
  if (!dom.freeAiStatus) {
    return;
  }
  setFreeAiStatus("Verificando...", "rest");
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error("health error");
    }
    if (data.freeAi && data.freeAi.available) {
      setFreeAiStatus("IA local activa", "exercise");
    } else {
      setFreeAiStatus("Instala Ollama", "idle");
    }
  } catch {
    setFreeAiStatus("Sin conexion IA", "done");
  }
}

async function askFreeAssistant() {
  if (!dom.freeAiAskBtn || !dom.freeAiPrompt || !dom.freeAiReply) {
    return;
  }
  const prompt = dom.freeAiPrompt.value.trim();
  if (!prompt) {
    dom.freeAiReply.textContent = "Escribe una pregunta para ayudarte.";
    setFreeAiStatus("Falta pregunta", "idle");
    return;
  }

  dom.freeAiAskBtn.disabled = true;
  setFreeAiStatus("Pensando...", "rest");
  dom.freeAiReply.textContent = "Generando respuesta...";

  try {
    const response = await fetch("/api/free-ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt,
        context: freeAiContextSummary()
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "No se pudo usar la IA local.");
    }
    const reply = data.reply || "Sin respuesta.";
    dom.freeAiReply.textContent = reply;
    updateAiMemory(prompt, reply);
    setFreeAiStatus("IA local activa", "exercise");
  } catch (error) {
    dom.freeAiReply.textContent = error.message || "Error usando IA local.";
    setFreeAiStatus("No disponible", "done");
  } finally {
    dom.freeAiAskBtn.disabled = false;
  }
}

function findBillById(id) {
  return state.finance.bills.find((bill) => bill.id === id);
}

function renderAll() {
  renderTopBar();
  renderOverall();
  renderCurrentSection();
}

function renderTopBar() {
  dom.todayLabel.textContent = formatDateLong(todayISO());
  if (window.Notification && Notification.permission === "granted") {
    dom.notifyBtn.textContent = "Notificaciones activas";
  }
}

function renderHealth() {
  const { health } = state;

  dom.healthSteps.value = health.steps || "";
  dom.healthSleep.value = health.sleepHours || "";
  dom.healthWater.value = health.waterLiters || "";
  dom.healthHeart.value = health.restingHeartRate || "";
  dom.healthMood.value = health.mood || "";

  const cards = [
    { label: "Pasos", value: `${health.steps || 0}` },
    { label: "Sueno", value: `${health.sleepHours || 0} h` },
    { label: "Agua", value: `${health.waterLiters || 0} L` },
    { label: "FC reposo", value: `${health.restingHeartRate || 0} bpm` },
    { label: "Animo", value: health.mood || "Sin registrar" }
  ];

  dom.healthSummary.innerHTML = cards
    .map((item) => {
      return `<div class="mini-card"><span>${item.label}</span><strong>${escapeHtml(item.value)}</strong></div>`;
    })
    .join("");
}

function fitnessStats(day) {
  const items = getPlanForDay(day);
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  const burned = items.filter((item) => item.done).reduce((acc, item) => acc + (Number(item.calories) || 0), 0);
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return {
    items,
    total,
    done,
    burned,
    percent,
    allDone: total > 0 && done === total
  };
}

function renderFitnessDayTabs() {
  dom.fitnessDayTabs.innerHTML = DAY_ORDER.map((day) => {
    const active = selectedFitnessDay === day ? "active" : "";
    return `<button class="day-chip ${active}" data-day="${day}" role="tab">${DAY_LABEL[day]}</button>`;
  }).join("");
}

function renderFitness() {
  if (!DAY_ORDER.includes(selectedFitnessDay)) {
    selectedFitnessDay = getTodayDayKey();
  }

  renderFitnessDayTabs();

  const stats = fitnessStats(selectedFitnessDay);
  dom.fitnessProgressLabel.textContent = `${stats.percent}%`;
  dom.fitnessProgressBar.style.width = `${stats.percent}%`;

  if (!stats.items.length) {
    dom.fitnessList.innerHTML = `<li class="empty">No hay ejercicios para ${DAY_LABEL[selectedFitnessDay]}.</li>`;
    dom.fitnessMessage.textContent = "Agrega un ejercicio para arrancar el dia.";
    if (fitnessRuntime.active) {
      resetFitnessRunner();
    }
  } else {
    dom.fitnessList.innerHTML = stats.items
      .map((item) => {
        const checked = item.done ? "checked" : "";
        return `
          <li class="check-item">
            <div class="check-row">
              <div class="check-left">
                <input type="checkbox" data-role="exercise-check" data-id="${item.id}" ${checked}>
                <strong>${escapeHtml(item.title)}</strong>
              </div>
              <button type="button" class="inline-link" data-role="exercise-delete" data-id="${item.id}">Quitar</button>
            </div>
            <p class="check-sub">${escapeHtml(item.sets)} | ${item.calories} kcal aprox</p>
          </li>
        `;
      })
      .join("");

    if (stats.allDone) {
      const quote = pickMotivation();
      dom.fitnessMessage.textContent = `Excelente. Plan completado. ${quote} Kcal estimadas: ${stats.burned}.`;
    } else {
      dom.fitnessMessage.textContent = `${stats.done}/${stats.total} ejercicios listos. Kcal acumuladas: ${stats.burned}.`;
    }
  }
  renderFitnessRunner();
}

function pickMotivation() {
  const index = new Date().getDate() % MOTIVATION_QUOTES.length;
  return MOTIVATION_QUOTES[index];
}

function renderFinance() {
  const tx = state.finance.transactions.slice();
  const income = tx.filter((item) => item.type === "income").reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  const expense = tx.filter((item) => item.type === "expense").reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  const balance = income - expense;

  dom.incomeTotal.textContent = money(income);
  dom.expenseTotal.textContent = money(expense);
  dom.balanceTotal.textContent = money(balance);

  const ordered = tx.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 7);
  dom.transactionList.innerHTML = ordered.length
    ? ordered
        .map((item) => {
          return `
            <li class="tx-item">
              <div>
                <strong>${escapeHtml(item.category)}</strong>
                <p class="tx-meta">${formatShortDate(item.date)} | ${item.type === "income" ? "Ingreso" : "Gasto"}</p>
              </div>
              <span class="tx-amount ${item.type}">${item.type === "income" ? "+" : "-"}${money(item.amount)}</span>
            </li>
          `;
        })
        .join("")
    : `<li class="empty">Aun no hay movimientos.</li>`;

  drawFinanceChart();
  renderBills();
}

function getMonthKey(dateObj) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
}

function getLastMonthsData(monthCount) {
  const months = [];
  const current = new Date();
  current.setDate(1);

  for (let i = monthCount - 1; i >= 0; i -= 1) {
    const date = new Date(current.getFullYear(), current.getMonth() - i, 1);
    const key = getMonthKey(date);
    const label = date.toLocaleDateString("es-CO", { month: "short" });
    months.push({ key, label: label.replace(".", "") });
  }

  const summary = months.map((month) => ({
    ...month,
    income: 0,
    expense: 0
  }));

  const pointer = Object.fromEntries(summary.map((item) => [item.key, item]));

  state.finance.transactions.forEach((item) => {
    if (!item.date) {
      return;
    }
    const key = item.date.slice(0, 7);
    if (!pointer[key]) {
      return;
    }
    if (item.type === "income") {
      pointer[key].income += Number(item.amount) || 0;
    } else {
      pointer[key].expense += Number(item.amount) || 0;
    }
  });

  return summary;
}

function drawFinanceChart() {
  const canvas = dom.financeChart;
  const ctx = canvas.getContext("2d");
  const cssWidth = canvas.clientWidth || 640;
  const cssHeight = 220;
  const dpr = window.devicePixelRatio || 1;
  const rootStyles = getComputedStyle(document.documentElement);
  const incomeColor = rootStyles.getPropertyValue("--accent").trim() || "#1f7bff";
  const labelColor = rootStyles.getPropertyValue("--muted").trim() || "#556b89";
  const axisColor = document.documentElement.getAttribute("data-theme") === "dark"
    ? "rgba(157, 177, 207, 0.3)"
    : "rgba(30, 52, 84, 0.08)";
  const expenseColor = document.documentElement.getAttribute("data-theme") === "dark" ? "#f2ab78" : "#ff8f4f";

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const data = getLastMonthsData(6);
  const maxValue = Math.max(1, ...data.flatMap((item) => [item.income, item.expense]));

  const padding = { top: 20, right: 18, bottom: 35, left: 14 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;
  const groupWidth = chartWidth / data.length;
  const barWidth = Math.max(8, groupWidth * 0.26);

  ctx.fillStyle = axisColor;
  ctx.fillRect(padding.left, padding.top + chartHeight, chartWidth, 1);

  data.forEach((item, idx) => {
    const gx = padding.left + idx * groupWidth + groupWidth / 2;

    const incomeHeight = (item.income / maxValue) * (chartHeight - 8);
    const expenseHeight = (item.expense / maxValue) * (chartHeight - 8);

    const incomeX = gx - barWidth - 2;
    const expenseX = gx + 2;

    ctx.fillStyle = incomeColor;
    roundedRect(ctx, incomeX, padding.top + chartHeight - incomeHeight, barWidth, incomeHeight, 6);
    ctx.fill();

    ctx.fillStyle = expenseColor;
    roundedRect(ctx, expenseX, padding.top + chartHeight - expenseHeight, barWidth, expenseHeight, 6);
    ctx.fill();

    ctx.fillStyle = labelColor;
    ctx.font = "12px Manrope";
    ctx.textAlign = "center";
    ctx.fillText(item.label, gx, cssHeight - 12);
  });

  ctx.fillStyle = incomeColor;
  ctx.fillRect(padding.left, 7, 10, 10);
  ctx.fillStyle = labelColor;
  ctx.font = "11px Manrope";
  ctx.textAlign = "left";
  ctx.fillText("Ingresos", padding.left + 14, 16);

  ctx.fillStyle = expenseColor;
  ctx.fillRect(padding.left + 80, 7, 10, 10);
  ctx.fillStyle = labelColor;
  ctx.fillText("Gastos", padding.left + 94, 16);
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function dueInfo(dueDate) {
  if (!dueDate) {
    return { text: "Sin fecha", className: "" };
  }
  const now = startOfDay(new Date());
  const due = startOfDay(new Date(dueDate + "T00:00:00"));
  const days = Math.ceil((due.getTime() - now.getTime()) / 86400000);

  if (days < 0) {
    return { text: `Vencido hace ${Math.abs(days)} dia(s)`, className: "danger" };
  }
  if (days === 0) {
    return { text: "Vence hoy", className: "danger" };
  }
  if (days <= 2) {
    return { text: `Faltan ${days} dia(s)`, className: "warn" };
  }
  return { text: `Faltan ${days} dias`, className: "" };
}

function formatDueDateTime(dueDate, dueTime) {
  const dateText = formatShortDate(dueDate);
  if (!dueTime) {
    return dateText;
  }
  return `${dateText} ${dueTime}`;
}

function renderBills() {
  const bills = state.finance.bills.slice().sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  if (!bills.length) {
    dom.billTableBody.innerHTML = `<tr><td colspan="7" class="empty">No hay servicios registrados.</td></tr>`;
    return;
  }

  dom.billTableBody.innerHTML = bills
    .map((bill) => {
      const statusClass = bill.status in BILL_STATUS ? bill.status : "pending";
      const due = dueInfo(bill.dueDate);
      const safeName = escapeHtml(bill.name);
      const safePayUrl = escapeHtml(bill.payUrl || "");
      const payLink = bill.payUrl ? `<a class="btn soft" href="${safePayUrl}" target="_blank" rel="noopener noreferrer">Pagar</a>` : "";
      const receiptLink = bill.receiptData ? `<a class="btn soft" href="${bill.receiptData}" download="${escapeHtml(bill.receiptName || "comprobante")}">Ver</a>` : "";

      return `
        <tr>
          <td data-label="Servicio"><span class="bill-name">${safeName}</span></td>
          <td data-label="Monto">${money(bill.amount)}</td>
          <td data-label="Estado">
            <div class="status-stack">
              <span class="bill-tag ${statusClass}">${BILL_STATUS[statusClass]}</span>
              <select class="status-select" data-role="bill-status" data-id="${bill.id}">
                <option value="pending" ${statusClass === "pending" ? "selected" : ""}>Por pagar</option>
                <option value="not-arrived" ${statusClass === "not-arrived" ? "selected" : ""}>Aun no llega</option>
                <option value="paid" ${statusClass === "paid" ? "selected" : ""}>Pagado</option>
              </select>
            </div>
          </td>
          <td data-label="Fecha de pago">
            <strong>${formatDueDateTime(bill.dueDate, bill.dueTime)}</strong>
            <span class="bill-date-meta ${due.className}">${due.text}</span>
          </td>
          <td data-label="Pagar">
            <div class="bill-row-actions">
              ${payLink}
              <button type="button" class="btn soft" data-role="bill-paid" data-id="${bill.id}">Check</button>
              <button type="button" class="btn ghost" data-role="bill-remove" data-id="${bill.id}">Eliminar</button>
            </div>
          </td>
          <td data-label="Comprobante">
            <div class="bill-receipt-cell">
              ${receiptLink}
              <label class="file-chip">Adjuntar
                <input type="file" accept="image/*,application/pdf" data-role="bill-receipt" data-id="${bill.id}">
              </label>
              <span class="bill-last">${bill.receiptName ? escapeHtml(bill.receiptName) : "Sin archivo"}</span>
            </div>
          </td>
          <td class="bill-last" data-label="Ultimo pago">${bill.lastPaymentDate ? formatShortDate(bill.lastPaymentDate) : "Sin registro"}</td>
        </tr>
      `;
    })
    .join("");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function renderWork() {
  if (!activeWorkDate) {
    activeWorkDate = todayISO();
  }
  dom.workDatePicker.value = activeWorkDate;

  const tasks = getTasksForDate(activeWorkDate);
  if (!tasks.length) {
    dom.workList.innerHTML = `<li class="empty">No hay metas para este dia.</li>`;
  } else {
    dom.workList.innerHTML = tasks
      .map((task) => {
        const checked = task.done ? "checked" : "";
        return `
          <li class="check-item">
            <div class="check-row">
              <div class="check-left">
                <input type="checkbox" data-role="task-check" data-id="${task.id}" ${checked}>
                <strong>${escapeHtml(task.title)}</strong>
              </div>
              <button type="button" class="inline-link" data-role="task-delete" data-id="${task.id}">Quitar</button>
            </div>
          </li>
        `;
      })
      .join("");
  }

  const done = tasks.filter((task) => task.done).length;
  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  dom.workProgressLabel.textContent = `${percent}%`;
  dom.workProgressBar.style.width = `${percent}%`;

  if (tasks.length && done === tasks.length) {
    dom.workMessage.textContent = "Excelente. Cerraste todas tus metas del dia.";
  } else {
    dom.workMessage.textContent = `${done}/${tasks.length} metas completadas.`;
  }

  renderWorkPomodoro();
}

function currentMonthFinanceScore() {
  const today = new Date();
  const month = today.getMonth();
  const year = today.getFullYear();

  const monthBills = state.finance.bills.filter((bill) => {
    if (!bill.dueDate) {
      return false;
    }
    const due = new Date(bill.dueDate + "T00:00:00");
    return due.getMonth() === month && due.getFullYear() === year;
  });

  if (!monthBills.length) {
    return 100;
  }

  const paid = monthBills.filter((bill) => bill.status === "paid").length;
  return Math.round((paid / monthBills.length) * 100);
}

function healthScore() {
  const health = state.health;
  let points = 0;
  points += health.steps >= 7000 ? 1 : 0;
  points += health.sleepHours >= 7 ? 1 : 0;
  points += health.waterLiters >= 2 ? 1 : 0;
  points += health.restingHeartRate > 0 ? 1 : 0;
  points += (health.mood || "").trim() ? 1 : 0;
  return Math.round((points / 5) * 100);
}

function renderOverall() {
  const todayKey = getTodayDayKey();
  const fitness = fitnessStats(todayKey).percent;

  const workTasks = getTasksForDate(todayISO());
  const workDone = workTasks.filter((task) => task.done).length;
  const work = workTasks.length ? Math.round((workDone / workTasks.length) * 100) : 0;

  const finance = currentMonthFinanceScore();
  const health = healthScore();

  const overall = Math.round((fitness + work + finance + health) / 4);
  const normalized = Math.max(0, Math.min(overall, 100));

  dom.overallPct.textContent = `${normalized}%`;
  dom.overallRing.style.background = `conic-gradient(var(--accent) ${normalized}%, #dbe5f2 ${normalized}% 100%)`;

  if (normalized >= 85) {
    dom.overallTitle.textContent = "Ritmo premium";
    dom.overallCopy.textContent = "Estas liderando tu dia como un reloj.";
  } else if (normalized >= 60) {
    dom.overallTitle.textContent = "Buen control";
    dom.overallCopy.textContent = "Vas estable, termina los pendientes clave.";
  } else {
    dom.overallTitle.textContent = "Reenfocar energia";
    dom.overallCopy.textContent = "Arranca por una tarea pequena y toma impulso.";
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
