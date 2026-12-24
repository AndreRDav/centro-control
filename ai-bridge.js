// CENTRO DE CONTROL - PUENTE IA UNIVERSAL (FASE 5 · OLAS 5A + 5B)
// Exportador automático centro_control_briefing.md + Parser/Importador cc-ai-bridge v1 + Inbox IA Google Doc
'use strict';

(function (root) {
  const GOOGLE_DRIVE_BRIEFING_FILENAME = 'centro_control_briefing.md';
  const GOOGLE_DRIVE_INBOX_DOC_NAME = 'Centro de Control · Inbox IA';
  const GOOGLE_DRIVE_DOC_MIME = 'application/vnd.google-apps.document';
  const INBOX_FILE_ID_LS_KEY = 'gdrive_ai_inbox_file_id';
  const INBOX_PROCESSED_HASHES_LS_KEY = 'cc_ai_inbox_processed_hashes';
  const INBOX_LAST_CHECK_LS_KEY = 'cc_ai_inbox_last_check_ts';
  const INBOX_CHECK_COOLDOWN_MS = 90000;
  const INBOX_IMPORTED_MARKER_RE = /^\[IMPORTADO\s*·\s*\d{4}-\d{2}-\d{2}[^\]]*\]$/i;
  const INBOX_ARCHIVE_HEADING = '--- HISTORIAL IMPORTADO ---';
  const AI_BRIDGE_SCHEMA = 'cc-ai-bridge';
  const AI_BRIDGE_VERSION = 1;

  const FALLBACK_MUSCLE_GROUPS = [
    { id: 'chest', label: 'Pectoral / Pecho' },
    { id: 'delts', label: 'Hombros / Deltoides' },
    { id: 'biceps', label: 'Bíceps' },
    { id: 'triceps', label: 'Tríceps' },
    { id: 'forearms', label: 'Antebrazos' },
    { id: 'abs', label: 'Abdomen / Core' },
    { id: 'obliques', label: 'Oblicuos / Serratos' },
    { id: 'lats', label: 'Dorsal / Espalda Alta' },
    { id: 'traps', label: 'Trapecio' },
    { id: 'lower_back', label: 'Lumbar / Espalda Baja' },
    { id: 'glutes', label: 'Glúteos' },
    { id: 'quads', label: 'Cuádriceps' },
    { id: 'hams', label: 'Isquiotibiales' },
    { id: 'calves', label: 'Gemelos / Sóleo' }
  ];

  const MUSCLE_SYNONYMS = {
    chest: 'chest', pecho: 'chest', pectoral: 'chest', pectorales: 'chest',
    delts: 'delts', hombro: 'delts', hombros: 'delts', deltoides: 'delts', deltoide: 'delts', shoulders: 'delts', shoulder: 'delts',
    biceps: 'biceps',
    triceps: 'triceps',
    forearms: 'forearms', antebrazo: 'forearms', antebrazos: 'forearms', forearm: 'forearms',
    abs: 'abs', abdomen: 'abs', abdominales: 'abs', core: 'abs',
    obliques: 'obliques', oblicuo: 'obliques', oblicuos: 'obliques', serrato: 'obliques', serratos: 'obliques',
    lats: 'lats', dorsal: 'lats', dorsales: 'lats', espalda: 'lats', 'espalda alta': 'lats', back: 'lats',
    traps: 'traps', trapecio: 'traps', trapecios: 'traps',
    lower_back: 'lower_back', 'lower back': 'lower_back', lumbar: 'lower_back', lumbares: 'lower_back', 'espalda baja': 'lower_back', erector: 'lower_back', erectores: 'lower_back',
    glutes: 'glutes', gluteo: 'glutes', gluteos: 'glutes', glute: 'glutes',
    quads: 'quads', cuadriceps: 'quads', quad: 'quads', piernas: 'quads', pierna: 'quads',
    hams: 'hams', isquios: 'hams', isquiotibiales: 'hams', femoral: 'hams', femorales: 'hams', hamstrings: 'hams',
    calves: 'calves', gemelo: 'calves', gemelos: 'calves', soleo: 'calves', pantorrilla: 'calves', calf: 'calves'
  };

  const RUN_EFFORT_ALIASES = {
    easy: 'easy', suave: 'easy', regenerativo: 'easy', recuperacion: 'easy', recovery: 'easy',
    base: 'base', aerobico: 'base', rodaje: 'base',
    long: 'long', tirada: 'long', 'tirada larga': 'long',
    tempo: 'tempo', umbral: 'tempo', threshold: 'tempo',
    fartlek: 'fartlek', cambios: 'fartlek',
    intervals: 'intervals', series: 'intervals', intervalos: 'intervals', pista: 'intervals',
    race: 'race', competicion: 'race', cross: 'race', carrera: 'race'
  };

  // ========================================================
  // 1. UTILIDADES PURAS Y NORMALIZADORES
  // ========================================================

  function normalizeMatchKey(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toYmdLocal(d) {
    const dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return '';
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function parseYmdDate(dateStr) {
    if (typeof dateStr !== 'string') return null;
    const clean = dateStr.trim().slice(0, 10);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    const dt = new Date(y, mo - 1, d, 12, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== (mo - 1) || dt.getDate() !== d) return null;
    return { ymd: clean, date: dt, year: y, month: mo, day: d };
  }

  function getHelper(name, globalFallback) {
    if (typeof root[name] === 'function') return root[name];
    if (typeof globalFallback === 'function') return globalFallback;
    return null;
  }

  function getConst(name, globalFallback) {
    if (root[name] !== undefined) return root[name];
    if (globalFallback !== undefined) return globalFallback;
    return undefined;
  }

  function formatHoursSafe(hrs) {
    const fn = getHelper('formatHoursToHMin', typeof formatHoursToHMin !== 'undefined' ? formatHoursToHMin : null);
    if (fn) return fn(hrs);
    const val = Number(hrs) || 0;
    const totalMinutes = Math.round(val * 60);
    if (totalMinutes <= 0) return '0h';
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  function parseTimeSafe(rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === '') return null;
    const fn = getHelper('parseTimeInputToHours', typeof parseTimeInputToHours !== 'undefined' ? parseTimeInputToHours : null);
    if (fn) return fn(rawVal);
    if (typeof rawVal === 'number') {
      return Number.isFinite(rawVal) && rawVal >= 0 ? Number(rawVal.toFixed(4)) : null;
    }
    const str = String(rawVal).trim().toLowerCase().replace(/,/g, '.');
    const cMatch = /^(\d{1,3})?:(\d{1,2})?$/.exec(str);
    if (cMatch) {
      const hh = cMatch[1] ? parseInt(cMatch[1], 10) : 0;
      const mm = cMatch[2] ? parseInt(cMatch[2], 10) : 0;
      if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && mm >= 0) {
        return Number((hh + mm / 60).toFixed(4));
      }
    }
    const hmMatch = /^(\d+(?:\.\d+)?)\s*h(?:r|rs|s|ora|oras)?(?:\s*(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutos)?)?$/.exec(str);
    if (hmMatch) {
      const hh = parseFloat(hmMatch[1]);
      const mm = hmMatch[2] !== undefined ? parseFloat(hmMatch[2]) : 0;
      if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && mm >= 0) {
        return Number((hh + mm / 60).toFixed(4));
      }
    }
    const mMatch = /^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutos)$/.exec(str);
    if (mMatch) {
      const mm = parseFloat(mMatch[1]);
      return Number.isFinite(mm) && mm >= 0 ? Number((mm / 60).toFixed(4)) : null;
    }
    const num = parseFloat(str);
    return Number.isFinite(num) && num >= 0 ? Number(num.toFixed(4)) : null;
  }

  function normalizeMuscleKey(raw) {
    const k = normalizeMatchKey(raw);
    if (!k) return null;
    const underscoreKey = k.replace(/\s+/g, '_');
    const direct = MUSCLE_SYNONYMS[k] || MUSCLE_SYNONYMS[underscoreKey];
    if (direct) return direct;
    const validList = getConst('ALL_MUSCLE_GROUPS', typeof ALL_MUSCLE_GROUPS !== 'undefined' ? ALL_MUSCLE_GROUPS : null) || FALLBACK_MUSCLE_GROUPS;
    const byId = validList.find(m => normalizeMatchKey(m.id) === k || normalizeMatchKey(m.id) === underscoreKey);
    if (byId) return byId.id;
    const byLabel = validList.find(m => normalizeMatchKey(m.label).includes(k));
    return byLabel ? byLabel.id : null;
  }

  function normalizeMuscleArray(arr) {
    if (!Array.isArray(arr)) {
      if (typeof arr === 'string' && arr.trim()) {
        arr = arr.split(/[;,/|]+/);
      } else {
        return [];
      }
    }
    const out = [];
    const seen = new Set();
    arr.forEach(raw => {
      const resolved = normalizeMuscleKey(raw);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        out.push(resolved);
      }
    });
    return out;
  }

  function inferWorkoutCategoryFromMuscles(primaryMuscles = []) {
    const prim = Array.isArray(primaryMuscles) ? primaryMuscles : [];
    if (prim.includes('chest')) return 'Pecho';
    if (prim.includes('lats') || prim.includes('lower_back')) return 'Espalda';
    if (prim.includes('quads') || prim.includes('hams') || prim.includes('glutes') || prim.includes('calves')) return 'Pierna';
    if (prim.includes('delts') || prim.includes('traps')) return 'Hombro';
    if (prim.includes('biceps') || prim.includes('triceps') || prim.includes('forearms')) return 'Brazo';
    if (prim.includes('abs') || prim.includes('obliques')) return 'Core';
    return 'Fullbody';
  }

  function normalizeRunEffortKey(raw) {
    const k = normalizeMatchKey(raw);
    if (!k) return 'base';
    if (RUN_EFFORT_ALIASES[k]) return RUN_EFFORT_ALIASES[k];
    const defs = getConst('RUNNING_EFFORT_TYPES', typeof RUNNING_EFFORT_TYPES !== 'undefined' ? RUNNING_EFFORT_TYPES : null) || [];
    const match = defs.find(d => normalizeMatchKey(d.key) === k || normalizeMatchKey(d.label).includes(k) || normalizeMatchKey(d.shortLabel) === k);
    return match ? match.key : 'base';
  }

  function getRunEffortMetaSafe(effortKey) {
    const defs = getConst('RUNNING_EFFORT_TYPES', typeof RUNNING_EFFORT_TYPES !== 'undefined' ? RUNNING_EFFORT_TYPES : null) || [
          { key: 'easy', label: 'Suave / Regenerativo', shortLabel: 'Suave', legacyType: 'Recuperación' },
          { key: 'base', label: 'Aeróbico / Base', shortLabel: 'Base', legacyType: 'Rodaje' },
          { key: 'long', label: 'Tirada larga', shortLabel: 'Tirada', legacyType: 'Tirada Larga' },
          { key: 'tempo', label: 'Tempo / Umbral', shortLabel: 'Tempo', legacyType: 'Tempo' },
          { key: 'fartlek', label: 'Fartlek / Cambios', shortLabel: 'Fartlek', legacyType: 'Fartlek' },
          { key: 'intervals', label: 'Series / Intervalos', shortLabel: 'Series', legacyType: 'Series' },
          { key: 'race', label: 'Competición / Cross', shortLabel: 'Competición', legacyType: 'Cross' }
        ];
    const norm = normalizeRunEffortKey(effortKey);
    return defs.find(d => d.key === norm) || defs[1] || { key: 'base', label: 'Aeróbico / Base', shortLabel: 'Base', legacyType: 'Rodaje' };
  }

  function parsePaceSec(paceStr) {
    const fn = getHelper('parsePaceToSecPerKm', typeof parsePaceToSecPerKm !== 'undefined' ? parsePaceToSecPerKm : null);
    if (fn) return fn(paceStr);
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(paceStr || '').trim());
    if (!m) return 0;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  }

  function calcRunIntervalsEstimate(intervals) {
    const fn = getHelper('calculateRunIntervalsMetrics', typeof calculateRunIntervalsMetrics !== 'undefined' ? calculateRunIntervalsMetrics : null);
    if (fn) {
      return fn(intervals);
    }
    if (!intervals || typeof intervals !== 'object' || !intervals.enabled) {
      return { totalKm: 0, estimatedDurationMin: 0 };
    }
    const warmupKm = Math.max(0, Number(intervals.warmupKm) || 0);
    const cooldownKm = Math.max(0, Number(intervals.cooldownKm) || 0);
    const blocks = Array.isArray(intervals.blocks) && intervals.blocks.length > 0
      ? intervals.blocks
      : [{
          kind: 'intervals',
          reps: intervals.reps || 1,
          mode: intervals.mode || 'distance',
          distanceM: intervals.distanceM || 0,
          repTimeSec: intervals.repTimeSec || 0,
          targetPace: intervals.targetPace || '4:30',
          restSec: intervals.restSec || 0
        }];
    let workKm = 0;
    let workMin = 0;
    let restMin = 0;
    blocks.forEach(b => {
      if (!b) return;
      const reps = Math.max(1, parseInt(b.reps, 10) || 1);
      const paceSec = parsePaceSec(b.targetPace) || 270;
      const isTime = b.fastUnit === 'time' || (b.fastUnit !== 'm' && b.mode === 'time');
      if (isTime) {
        const repSec = Math.max(0, Number(b.repTimeSec) || 0);
        workMin += (reps * repSec) / 60;
        workKm += paceSec > 0 ? (reps * repSec) / paceSec : 0;
      } else {
        const distKm = (reps * Math.max(0, Number(b.distanceM) || 0)) / 1000;
        workKm += distKm;
        workMin += (distKm * paceSec) / 60;
      }
      if (b.kind === 'fartlek') {
        const recPace = parsePaceSec(b.recoveryPace) || (paceSec + 75);
        const recIsDist = b.recoveryUnit === 'm' || (b.recoveryUnit !== 'time' && b.recoveryMode === 'distance');
        if (recIsDist) {
          const rKm = (reps * Math.max(0, Number(b.recoveryDistanceM) || 0)) / 1000;
          workKm += rKm;
          workMin += (rKm * recPace) / 60;
        } else {
          const rSec = Math.max(0, Number(b.recoveryTimeSec) || 0);
          workMin += (reps * rSec) / 60;
          workKm += recPace > 0 ? (reps * rSec) / recPace : 0;
        }
      } else if (reps > 1 && Number(b.restSec) > 0) {
        restMin += ((reps - 1) * Number(b.restSec)) / 60;
      }
    });
    const totalKm = Number((warmupKm + workKm + cooldownKm).toFixed(2));
    const warmCoolMin = ((warmupKm + cooldownKm) * 330) / 60;
    const estimatedDurationMin = Number((workMin + warmCoolMin + restMin).toFixed(1));
    return { totalKm, estimatedDurationMin };
  }

  function formatRunIntervalsQuick(intervals) {
    const fn = getHelper('formatRunIntervalsSummary', typeof formatRunIntervalsSummary !== 'undefined' ? formatRunIntervalsSummary : null);
    if (fn) {
      return fn(intervals);
    }
    if (!intervals || !intervals.enabled) return '';
    const blocks = Array.isArray(intervals.blocks) ? intervals.blocks : [];
    if (blocks.length === 0 && intervals.reps) {
      return `${intervals.reps}×${intervals.mode === 'time' ? `${Math.round((intervals.repTimeSec || 0) / 60)}'` : `${intervals.distanceM || 0}m`}`;
    }
    return blocks.map(b => {
      const reps = Math.max(1, parseInt(b.reps, 10) || 1);
      const isTime = b.fastUnit === 'time' || (b.fastUnit !== 'm' && b.mode === 'time');
      const part = isTime
        ? `${Math.round((Number(b.repTimeSec) || 0) / 60)}'`
        : `${Math.round(Number(b.distanceM) || 0)}m`;
      return reps > 1 ? `${reps}×${part}` : part;
    }).join(' + ');
  }

  function getWeekDayIsoSafe(weekNum, dIdx, st) {
    const fn = getHelper('getWeekDayIsoCanonical', typeof getWeekDayIsoCanonical !== 'undefined' ? getWeekDayIsoCanonical : null)
      || getHelper('getWeekDayIsoDate', typeof getWeekDayIsoDate !== 'undefined' ? getWeekDayIsoDate : null);
    if (fn) {
      return fn(weekNum, dIdx, st);
    }
    const baseStr = (st && typeof st.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.startDate.trim()))
      ? st.startDate.trim()
      : toYmdLocal(new Date());
    const [y, m, d] = baseStr.split('-').map(Number);
    const baseDate = new Date(y, m - 1, d, 0, 0, 0, 0);
    const mondayOffset = (baseDate.getDay() + 6) % 7;
    const wk = Math.max(1, parseInt(weekNum, 10) || 1);
    const u = new Date(Date.UTC(y, m - 1, d - mondayOffset + (wk - 1) * 7 + (Number(dIdx) || 0)));
    return `${u.getUTCFullYear()}-${String(u.getUTCMonth() + 1).padStart(2, '0')}-${String(u.getUTCDate()).padStart(2, '0')}`;
  }

  function createWeekFallback(weekNum, st) {
    const createFn = getHelper('createEmptyWeek', typeof createEmptyWeek !== 'undefined' ? createEmptyWeek : null);
    if (createFn) {
      const wk = createFn(weekNum, st.goalsTemplate || {}, st.scheduleTemplate || [[], [], [], [], [], [], []]);
      if (st && st.financeSettings) {
        const calcAutoFn = getHelper('calculateAutoWeeklyBudget', typeof calculateAutoWeeklyBudget !== 'undefined' ? calculateAutoWeeklyBudget : null);
        wk.budgetLimit = st.financeSettings.mode === 'auto' && calcAutoFn
          ? calcAutoFn(st)
          : (Number(st.financeSettings.manualBudget) || wk.budgetLimit || 60);
      }
      return wk;
    }
    const tplGoals = JSON.parse(JSON.stringify(st.goalsTemplate || {
      gymSessions: 4,
      runSessions: 3,
      runKm: 15,
      nutri: { phase: 'mantenimiento', kcal: 2400, margin: 150, prot: 150, minDays: 6 },
      academic: { attMinPercent: 85, termWeeks: 15 },
      studyHoursDaily: [3, 3, 3, 3, 3, 0, 0]
    }));
    const tplSched = Array.isArray(st.scheduleTemplate) ? st.scheduleTemplate : [[], [], [], [], [], [], []];
    return {
      weekNum,
      isClosed: false,
      closedAt: null,
      budgetLimit: Number(st.financeSettings?.manualBudget) || 60,
      goals: tplGoals,
      enabledModules: Object.assign({ gym: true, run: true, study: true, academic: true, nutri: true, biometrics: true, budget: true }, st.enabledModules || {}),
      studyHoursPlan: Array.isArray(tplGoals.studyHoursDaily) ? [...tplGoals.studyHoursDaily] : [3, 3, 3, 3, 3, 0, 0],
      studyRealHours: [0, 0, 0, 0, 0, 0, 0],
      studyBySubject: {},
      days: Array.from({ length: 7 }, (_, d) => ({
        gym: { sessions: 0, s1: { type: 'Pierna', custom: '' }, s2: { type: 'Core/Movilidad', custom: '' } },
        run: { sessions: 0, s1: { type: 'Rodaje', km: 0, custom: '' }, s2: { type: 'Series', km: 0, custom: '' }, km: 0 },
        attendance: (tplSched[d] || []).map(c => ({ subject: c.subject, type: c.type || 'T', status: 'pending' })),
        nutrition: 'pending',
        nutritionKcal: null,
        nutritionProt: null
      })),
      customHabitsData: {},
      expenses: [],
      surplusDistribution: { piggy: 0, carryNext: 0 }
    };
  }

  function evalNutritionStatusSafe(kcal, targetKcal, phase, customMargin) {
    const fn = getHelper('evalNutritionStatus', typeof evalNutritionStatus !== 'undefined' ? evalNutritionStatus : null);
    if (fn) return fn(kcal, targetKcal, phase, customMargin);
    const numKcal = (kcal != null && kcal !== '') ? Number(kcal) : null;
    if (numKcal === null || isNaN(numKcal) || numKcal <= 0) {
      return { status: 'pending', score: 0, diff: 0 };
    }
    const p = String(phase || 'volumen').toLowerCase();
    const target = Number(targetKcal) || 2800;
    const margin = Number(customMargin) || 150;
    const diff = Math.round(numKcal - target);
    if (p === 'volumen') {
      if (diff < -margin) return { status: 'fail', score: 0, diff };
      if (diff <= margin * 2.5) return { status: 'success', score: 1.0, diff };
      return { status: 'success', score: 0.8, diff };
    }
    if (p === 'definicion') {
      if (diff > margin) return { status: 'fail', score: 0, diff };
      if (diff >= -margin * 2.5) return { status: 'success', score: 1.0, diff };
      return { status: 'success', score: 0.8, diff };
    }
    if (Math.abs(diff) <= margin) return { status: 'success', score: 1.0, diff };
    if (Math.abs(diff) <= margin * 2) return { status: 'success', score: 0.8, diff };
    return { status: 'fail', score: 0, diff };
  }

  function isHistoricalDateInFuture(dateStr, refDate = new Date()) {
    const parsed = parseYmdDate(dateStr);
    if (!parsed) return false;
    const todayIso = toYmdLocal(refDate instanceof Date ? refDate : new Date());
    return Boolean(todayIso && parsed.ymd > todayIso);
  }

  function resolveOrCreateWeekAndDayForDate(dateStr, st, refDate = new Date()) {
    const parsed = parseYmdDate(dateStr);
    const now = refDate instanceof Date ? refDate : new Date();
    const todayIso = toYmdLocal(now);
    if (parsed && parsed.ymd > todayIso) {
      return {
        rejected: true,
        reason: 'future_date',
        weekNum: null,
        dayIdx: -1,
        week: null,
        dateStr: parsed.ymd,
        todayIso
      };
    }
    const curWkNum = Math.max(1, Number(st?.currentWeek) || 1);
    const fallbackDayIdx = ((parsed ? parsed.date.getDay() : now.getDay()) + 6) % 7;

    if (!st.weeks || typeof st.weeks !== 'object') st.weeks = {};

    let targetWkNum = curWkNum;
    let targetDayIdx = fallbackDayIdx;

    if (parsed) {
      const hasStart = typeof st.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.startDate);
      const startParts = hasStart ? st.startDate.split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
      const baseDate = new Date(startParts[0], startParts[1] - 1, startParts[2]);
      const mondayOffset = (baseDate.getDay() + 6) % 7;
      const firstMonday = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - mondayOffset);
      const targetUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
      const firstMondayUtc = Date.UTC(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate());
      const diffDays = Math.round((targetUtc - firstMondayUtc) / 86400000);
      if (Number.isFinite(diffDays) && diffDays >= 0) {
        const calcWk = Math.floor(diffDays / 7) + 1;
        if (calcWk <= curWkNum + 52) {
          targetWkNum = calcWk;
          targetDayIdx = ((diffDays % 7) + 7) % 7;
        }
      }
    }

    if (!st.weeks[targetWkNum]) {
      st.weeks[targetWkNum] = createWeekFallback(targetWkNum, st);
    }
    return {
      rejected: false,
      weekNum: targetWkNum,
      dayIdx: targetDayIdx,
      week: st.weeks[targetWkNum],
      dateStr: parsed ? parsed.ymd : todayIso
    };
  }

  function getRegisteredSubjectsCanonical(st) {
    const map = new Map();
    const register = (name) => {
      const clean = String(name || '').trim().replace(/\s+/g, ' ');
      if (!clean) return;
      const k = normalizeMatchKey(clean);
      if (k && !map.has(k)) map.set(k, clean);
    };
    register('Estudio General');
    if (st && st.subjectRules && typeof st.subjectRules === 'object') {
      Object.keys(st.subjectRules).forEach(register);
    }
    if (st && Array.isArray(st.scheduleTemplate)) {
      st.scheduleTemplate.forEach(day => {
        if (Array.isArray(day)) day.forEach(c => c && register(c.subject));
      });
    }
    const curWk = st && st.weeks ? (st.weeks[st.currentWeek] || st.weeks[st.viewingWeek]) : null;
    if (curWk && curWk.studyBySubject) {
      Object.keys(curWk.studyBySubject).forEach(register);
    }
    return map;
  }

  function resolveSubjectMatch(rawSubject, st) {
    const clean = String(rawSubject || '').trim().replace(/\s+/g, ' ');
    if (!clean) return { canonical: '', matched: false };
    const map = getRegisteredSubjectsCanonical(st);
    const key = normalizeMatchKey(clean);
    if (map.has(key)) return { canonical: map.get(key), matched: true };
    // Coincidencia parcial segura si solo hay una asignatura que contenga/sea contenida
    const partials = [];
    map.forEach((val, k) => {
      if (k !== 'estudio general' && (k.includes(key) || key.includes(k))) partials.push(val);
    });
    if (partials.length === 1) return { canonical: partials[0], matched: true };
    return { canonical: clean, matched: false };
  }

  function resolveFinanceCategoryMatch(rawCat, st) {
    const stripFn = getHelper('stripCategoryEmoji', typeof stripCategoryEmoji !== 'undefined' ? stripCategoryEmoji : null);
    const clean = stripFn
      ? stripFn(rawCat)
      : String(rawCat || '').trim();
    const cats = (st && st.financeSettings && Array.isArray(st.financeSettings.customCategories))
      ? st.financeSettings.customCategories
      : [];
    const key = normalizeMatchKey(clean);
    if (key) {
      const exact = cats.find(c => c && normalizeMatchKey(c.name) === key);
      if (exact) {
        return {
          name: exact.name,
          iconId: exact.iconId || 'layers',
          excludeFromWeeklyByDefault: Boolean(exact.excludeFromWeeklyByDefault),
          matched: true
        };
      }
      const idMatch = cats.find(c => c && normalizeMatchKey(c.id) === key);
      if (idMatch) {
        return {
          name: idMatch.name,
          iconId: idMatch.iconId || 'layers',
          excludeFromWeeklyByDefault: Boolean(idMatch.excludeFromWeeklyByDefault),
          matched: true
        };
      }
    }
    const resolveCatFn = getHelper('resolveCategoryMeta', typeof resolveCategoryMeta !== 'undefined' ? resolveCategoryMeta : null);
    if (resolveCatFn) {
      const meta = resolveCatFn(clean || 'Otros', st);
      return {
        name: meta.name,
        iconId: meta.iconId || 'layers',
        excludeFromWeeklyByDefault: Boolean(meta.excludeFromWeeklyByDefault),
        matched: Boolean(meta.id)
      };
    }
    return { name: clean || 'Otros', iconId: 'layers', excludeFromWeeklyByDefault: false, matched: false };
  }

  function collectNoteFolders(nodes, out = []) {
    if (!Array.isArray(nodes)) return out;
    nodes.forEach(n => {
      if (!n || typeof n !== 'object') return;
      if (n.isContainer || (Array.isArray(n.children) && n.children.length > 0)) {
        out.push(n);
      }
      if (Array.isArray(n.children)) collectNoteFolders(n.children, out);
    });
    return out;
  }

  function findNoteFolderByName(nodes, folderName) {
    const key = normalizeMatchKey(folderName);
    if (!key) return null;
    const folders = collectNoteFolders(nodes, []);
    return folders.find(f => normalizeMatchKey(f.title) === key) || null;
  }

  function findCatalogExerciseMatch(catalog, exerciseId, name) {
    const list = Array.isArray(catalog) ? catalog : [];
    if (exerciseId) {
      const byId = list.find(c => c && String(c.id) === String(exerciseId));
      if (byId) return byId;
    }
    const key = normalizeMatchKey(name);
    if (!key) return null;
    return list.find(c => c && normalizeMatchKey(c.name) === key) || null;
  }

  function hashStringFnv1a(str) {
    const s = String(str || '');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  // ========================================================
  // 2. EXPORTADOR AUTOMÁTICO centro_control_briefing.md
  // ========================================================

  function generateAiBriefingMarkdown(stOverride = null, refDateInput = new Date()) {
    const st = stOverride || (typeof root.state !== 'undefined' ? root.state : (typeof state !== 'undefined' ? state : {}));
    const refDate = refDateInput instanceof Date ? refDateInput : new Date(refDateInput);
    const todayStr = toYmdLocal(refDate);
    const start14Dt = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - 13);
    const start14Str = toYmdLocal(start14Dt);
    const activeWeekNum = Number(st?.viewingWeek || st?.currentWeek) || 1;
    const activeWk = (st?.weeks && (st.weeks[activeWeekNum] || st.weeks[st.currentWeek])) || null;

    const lines = [];
    lines.push('# Centro de Control · Briefing IA (Últimos 14 días)');
    lines.push(`- Generado: ${todayStr} | Ventana analizada: ${start14Str} .. ${todayStr} | Semana activa: #${activeWeekNum}`);
    lines.push('');

    // --- 1. GIMNASIO Y FUERZA ---
    const gymSessions14d = [];
    const runSessions14d = [];
    const weeksObj = (st && st.weeks && typeof st.weeks === 'object') ? st.weeks : {};
    Object.values(weeksObj).forEach(wk => {
      if (!wk || !Array.isArray(wk.days)) return;
      const wNum = Number(wk.weekNum) || 1;
      wk.days.forEach((day, dIdx) => {
        if (!day) return;
        const isoDate = getWeekDayIsoSafe(wNum, dIdx, st);
        if (!isoDate || isoDate < start14Str || isoDate > todayStr) return;

        if (day.gym && Number(day.gym.sessions) > 0) {
          for (let sIdx = 1; sIdx <= day.gym.sessions; sIdx++) {
            const sess = day.gym[`s${sIdx}`];
            if (!sess) continue;
            const exs = Array.isArray(sess.exercises) ? sess.exercises : [];
            const exSummary = exs.map(ex => {
              const sets = ex.sets || (Array.isArray(ex.setLogs) ? ex.setLogs.length : 0);
              const reps = ex.reps || ex.targetReps || '';
              const kg = Number(ex.weightKg) || 0;
              return `${ex.name} (${sets}x${reps}${kg > 0 ? ` @ ${kg}kg` : ''})`;
            }).join('; ');
            gymSessions14d.push({
              date: isoDate,
              type: sess.type === 'Personalizado...' && sess.custom ? sess.custom : (sess.type || 'Gym'),
              rpe: sess.rpe || null,
              exSummary,
              notes: sess.notes || ''
            });
          }
        }

        if (day.run && Number(day.run.sessions) > 0) {
          for (let sIdx = 1; sIdx <= day.run.sessions; sIdx++) {
            const sess = day.run[`s${sIdx}`];
            if (!sess) continue;
            let km = Number(sess.km) || 0;
            if (km <= 0 && sess.intervals && sess.intervals.enabled) {
              km = calcRunIntervalsEstimate(sess.intervals).totalKm || 0;
            }
            if (km <= 0 && day.run.sessions === 1 && sIdx === 1) km = Number(day.run.km) || 0;
            const durMin = Number(sess.durationMin) || 0;
            const fmtPaceFn = getHelper('formatRunningPace', typeof formatRunningPace !== 'undefined' ? formatRunningPace : null);
            const paceStr = (km > 0 && durMin > 0)
              ? (fmtPaceFn ? fmtPaceFn(km, durMin) : `${Math.floor((durMin * 60 / km) / 60)}:${String(Math.round((durMin * 60 / km) % 60)).padStart(2, '0')} min/km`)
              : '';
            const effMeta = getRunEffortMetaSafe(sess.effortType || 'base');
            const blocksText = (sess.intervals && sess.intervals.enabled) ? formatRunIntervalsQuick(sess.intervals) : '';
            runSessions14d.push({
              date: isoDate,
              effort: effMeta.shortLabel || sess.type || 'Rodaje',
              km: Number(km.toFixed(2)),
              durationMin: durMin,
              paceStr,
              bpm: sess.avgBpm || null,
              rpe: sess.rpe || null,
              blocksText,
              notes: sess.notes || ''
            });
          }
        }
      });
    });

    gymSessions14d.sort((a, b) => b.date.localeCompare(a.date));
    runSessions14d.sort((a, b) => b.date.localeCompare(a.date));

    lines.push('## 1. Gimnasio y Fuerza (14d)');
    if (gymSessions14d.length === 0) {
      lines.push('- Sin sesiones de gimnasio registradas en los últimos 14 días.');
    } else {
      gymSessions14d.slice(0, 10).forEach(g => {
        const meta = [`${g.date} · ${g.type}`];
        if (g.rpe) meta.push(`RPE ${g.rpe}`);
        lines.push(`- **${meta.join(' · ')}**: ${g.exSummary || 'Sesión completada'}${g.notes ? ` (${g.notes})` : ''}`);
      });
    }

    const catalog = Array.isArray(st?.workoutCatalog) ? st.workoutCatalog : [];
    const prsWithWeight = catalog
      .filter(ex => ex && (Number(ex.prWeightKg) > 0 || Number(ex.lastWeightKg) > 0))
      .sort((a, b) => String(b.lastPerformedAt || '').localeCompare(String(a.lastPerformedAt || '')) || (Number(b.pr1RM) || 0) - (Number(a.pr1RM) || 0))
      .slice(0, 12);
    if (prsWithWeight.length > 0) {
      const prTxt = prsWithWeight.map(ex => {
        const lastPart = Number(ex.lastWeightKg) > 0 ? `último ${ex.lastWeightKg}kg x${ex.lastReps || 0}` : '';
        const prPart = Number(ex.prWeightKg) > 0 ? `PR ${ex.prWeightKg}kg${ex.pr1RM > 0 ? ` (1RM ${ex.pr1RM}kg)` : ''}` : '';
        return `${ex.name}: ${[lastPart, prPart].filter(Boolean).join(' / ')}`;
      }).join(' | ');
      lines.push(`- Marcas y PRs recientes: ${prTxt}`);
    }

    const gymTpls = Array.isArray(st?.workoutTemplates) ? st.workoutTemplates : [];
    if (gymTpls.length > 0) {
      lines.push(`- Rutinas guardadas (${gymTpls.length}): ${gymTpls.slice(0, 8).map(t => `${t.name} [${t.gymType || 'Gym'}, ${(t.exercises || []).length} ej.]`).join(', ')}`);
    }
    lines.push('');

    // --- 2. RUNNING Y CARDIO ---
    lines.push('## 2. Running y Cardio (14d)');
    const totalRunKm14d = Number(runSessions14d.reduce((acc, r) => acc + (Number(r.km) || 0), 0).toFixed(2));
    lines.push(`- Total 14d: ${runSessions14d.length} sesiones · ${totalRunKm14d} km`);
    if (runSessions14d.length > 0) {
      runSessions14d.slice(0, 10).forEach(r => {
        const parts = [`${r.date} · ${r.effort}`, `${r.km} km`];
        if (r.durationMin > 0) parts.push(`${Math.round(r.durationMin)}m`);
        if (r.paceStr && r.paceStr !== '—') parts.push(r.paceStr);
        if (r.bpm) parts.push(`${r.bpm} bpm`);
        if (r.rpe) parts.push(`RPE ${r.rpe}`);
        if (r.blocksText) parts.push(`Bloques: ${r.blocksText}`);
        lines.push(`- ${parts.join(' · ')}${r.notes ? ` (${r.notes})` : ''}`);
      });
    }
    const runTpls = Array.isArray(st?.runningTemplates) ? st.runningTemplates : [];
    if (runTpls.length > 0) {
      lines.push(`- Presets guardados (${runTpls.length}): ${runTpls.slice(0, 8).map(t => t.label).join(', ')}`);
    }
    lines.push('');

    // --- 3. BIOMETRÍA, HÁBITOS Y CUMPLIMIENTO ---
    lines.push('## 3. Biometría, Hábitos y Cumplimiento');
    const bioFn = getHelper('computeBiometricsSummary', typeof computeBiometricsSummary !== 'undefined' ? computeBiometricsSummary : null);
    const bioSummary = bioFn
      ? bioFn(st, refDate)
      : null;
    if (bioSummary) {
      const sleep14Entries = (bioSummary.series14d || []).filter(x => x.sleepHours !== null && x.sleepHours !== undefined);
      const avgSleep14d = sleep14Entries.length > 0
        ? (sleep14Entries.reduce((a, b) => a + Number(b.sleepHours), 0) / sleep14Entries.length)
        : null;
      const weightParts = [];
      if (bioSummary.latestWeightKg !== null) weightParts.push(`actual ${bioSummary.latestWeightKg} kg`);
      if (bioSummary.avg7dWeight !== null) {
        weightParts.push(`media 7d ${bioSummary.avg7dWeight} kg`);
      } else if (Number(bioSummary.weightDaysCount7d) === 1) {
        weightParts.push('1 reg. en 7d');
      }
      if (bioSummary.weightDeltaKg !== null) weightParts.push(`delta ${bioSummary.weightDeltaKg > 0 ? '+' : ''}${bioSummary.weightDeltaKg} kg`);
      if (bioSummary.targetWeightKg !== null) weightParts.push(`objetivo ${bioSummary.targetWeightKg} kg`);
      lines.push(`- Peso y fase (${bioSummary.phaseLabel || 'Mantenimiento'}): ${weightParts.length > 0 ? weightParts.join(' · ') : 'sin registros recientes'}`);
      const sleep7Txt = bioSummary.avgSleep7d !== null ? formatHoursSafe(bioSummary.avgSleep7d) : 'sin datos';
      const sleep14Txt = avgSleep14d !== null ? formatHoursSafe(avgSleep14d) : 'sin datos';
      lines.push(`- Sueño medio: 7d ${sleep7Txt} · 14d ${sleep14Txt} (meta diaria ${formatHoursSafe(bioSummary.dailySleepGoalH || 8)})`);
    } else {
      lines.push('- Biometría: sin registros disponibles.');
    }

    const calcMetricsFn = getHelper('calculateWeekMetrics', typeof calculateWeekMetrics !== 'undefined' ? calculateWeekMetrics : null);
    const weekMetrics = (activeWk && calcMetricsFn) ? calcMetricsFn(activeWk) : null;
    if (activeWk && weekMetrics) {
      const studyRealH = (activeWk.studyRealHours || []).reduce((a, b) => a + (Number(b) || 0), 0);
      const studyPlanH = (activeWk.studyHoursPlan || []).reduce((a, b) => a + (Number(b) || 0), 0);
      const gymReal = (activeWk.days || []).reduce((a, d) => a + (Number(d?.gym?.sessions) || 0), 0);
      const gymGoal = activeWk.goals?.gymSessions || st.goalsTemplate?.gymSessions || 4;
      const runKmWk = (activeWk.days || []).reduce((a, d) => a + (Number(d?.run?.km) || 0), 0);
      const runGoalKm = activeWk.goals?.runKm || st.goalsTemplate?.runKm || 15;
      lines.push(`- Cumplimiento Sem. #${activeWeekNum}: Score ${Math.round(weekMetrics.score || 0)}/100 · Gym ${gymReal}/${gymGoal} ses. · Run ${runKmWk.toFixed(1)}/${runGoalKm} km · Estudio ${formatHoursSafe(studyRealH)} / ${formatHoursSafe(studyPlanH)}`);
    }

    const activeHabits = (Array.isArray(st?.customHabits) ? st.customHabits : []).filter(h => h && h.active !== false);
    if (activeHabits.length > 0) {
      const habItems = activeHabits.slice(0, 16).map(h => {
        const pct = weekMetrics?.customHabitsPct?.[h.id];
        const slotsPart = h.type === 'binary_check' && Number(h.slotsCount) > 1
          ? `, ${h.slotsCount} slots${Array.isArray(h.slotLabels) && h.slotLabels.length > 0 ? `: ${h.slotLabels.join('/')}` : ''}`
          : '';
        return `${h.name} [id:${h.id}; ${h.type || 'binary_check'}${slotsPart}]${pct !== undefined ? ` (${Math.round(pct)}%)` : ''}`;
      });
      lines.push(`- Hábitos activos (${activeHabits.length}): ${habItems.join(', ')}`);
    }
    lines.push('');

    // --- 4. FINANZAS ---
    lines.push('## 4. Finanzas');
    const finSumFn = getHelper('computeFinancialSummary', typeof computeFinancialSummary !== 'undefined' ? computeFinancialSummary : null);
    const finSum = finSumFn
      ? finSumFn(st, activeWk, refDate)
      : null;
    if (finSum) {
      const availStr = finSum.monthAvailable !== null ? `${finSum.monthAvailable.toFixed(2)} €` : 'sin ingreso configurado';
      const projStr = (finSum.monthProjectedAvailable !== null && finSum.plannedAvailableThisMonth > 0)
        ? ` (proyectado tras previstos: ${finSum.monthProjectedAvailable.toFixed(2)} €)`
        : '';
      lines.push(`- Mes ${finSum.monthKey}: Disponible del mes ${availStr}${projStr} | Ingresos ${finSum.monthlyIncome.toFixed(2)} € | Fijos ${finSum.fixedTotal.toFixed(2)} € | Gastos mes ${finSum.monthExpenses.toFixed(2)} €`);
      lines.push(`- Hucha libre: ${finSum.freePiggy.toFixed(2)} € | Total ahorro: ${finSum.totalSavings.toFixed(2)} €`);
    }
    if (activeWk && weekMetrics) {
      const weeklyLimit = Number(activeWk.budgetLimit) || Number(st.financeSettings?.manualBudget) || 60;
      const spentInLimit = Number(weekMetrics.spentInLimit ?? weekMetrics.spent ?? 0);
      const spentExcl = Number(weekMetrics.spentExcluded ?? 0);
      lines.push(`- Tope semanal (#${activeWeekNum}): ${spentInLimit.toFixed(2)} € / ${weeklyLimit.toFixed(2)} €${spentExcl > 0 ? ` (+${spentExcl.toFixed(2)} € puntuales excluidos)` : ''}`);
    }

    const recentExpenses = [];
    Object.values(weeksObj).forEach(wk => {
      if (!wk || !Array.isArray(wk.expenses)) return;
      wk.expenses.forEach(e => {
        if (!e) return;
        let dateYmd = '';
        const resExpFn = getHelper('resolveExpenseDate', typeof resolveExpenseDate !== 'undefined' ? resolveExpenseDate : null);
        if (resExpFn) {
          dateYmd = toYmdLocal(resExpFn(e, wk, st));
        } else if (e.timestamp) {
          dateYmd = String(e.timestamp).slice(0, 10);
        }
        if (!dateYmd || (dateYmd >= start14Str && dateYmd <= todayStr)) {
          recentExpenses.push({
            date: dateYmd || todayStr,
            concept: e.concept || 'Gasto',
            amount: Number(e.amount) || 0,
            category: e.category || 'Otros',
            excluded: Boolean(e.excludeFromWeeklyLimit)
          });
        }
      });
    });
    recentExpenses.sort((a, b) => b.date.localeCompare(a.date));
    if (recentExpenses.length > 0) {
      lines.push('- Últimos gastos relevantes (14d):');
      recentExpenses.slice(0, 12).forEach(e => {
        lines.push(`  - ${e.date} · ${e.concept}: ${e.amount.toFixed(2)} € [${e.category}${e.excluded ? ' · puntual' : ''}]`);
      });
    }
    const plannedActive = (Array.isArray(st?.plannedExpenses) ? st.plannedExpenses : []).filter(p => p && (!p.status || p.status === 'planned'));
    if (plannedActive.length > 0) {
      lines.push(`- Previstos futuros (${plannedActive.length}): ${plannedActive.slice(0, 6).map(p => `${p.title} ${Number(p.amount).toFixed(2)} €${p.dueDate ? ` (${p.dueDate})` : ''}`).join(' | ')}`);
    }
    const fixedItemsAll = (Array.isArray(st?.monthlyFixedItems) ? st.monthlyFixedItems : []).filter(f => f && !f.paused);
    const fixedPending = fixedItemsAll.filter(f => !f.paid);
    if (fixedPending.length > 0) {
      lines.push(`- Gastos fijos pendientes del mes (${fixedPending.length}): ${fixedPending.slice(0, 12).map(f => `${f.name} [id:${f.id}; ${Number(f.amount || 0).toFixed(2)} €; día ${f.dueDay || 1}]`).join(' | ')}`);
    } else if (fixedItemsAll.length > 0) {
      lines.push(`- Gastos fijos del mes: todos pagados (${fixedItemsAll.length}).`);
    }
    lines.push('');

    // --- 5. UNIVERSIDAD Y PRODUCTIVIDAD ---
    lines.push('## 5. Universidad y Productividad');
    const subjectMap = getRegisteredSubjectsCanonical(st);
    const activeSubjects = Array.from(subjectMap.values());
    const studyBySub = (activeWk && activeWk.studyBySubject) ? activeWk.studyBySubject : {};
    const subjSummary = activeSubjects.map(sub => {
      const hrs = Number(studyBySub[sub]) || 0;
      return hrs > 0 ? `${sub} (${formatHoursSafe(hrs)})` : sub;
    });
    lines.push(`- Asignaturas (${activeSubjects.length}): ${subjSummary.join(', ')}`);

    const flattenOpenItems = (nodes, folder = '') => {
      const acc = [];
      if (!Array.isArray(nodes)) return acc;
      nodes.forEach(n => {
        if (!n) return;
        const isDone = n.done === true || n.status === 'done' || n.status === 'completed';
        if (n.isContainer) {
          if (Array.isArray(n.children)) {
            acc.push(...flattenOpenItems(n.children, n.title || folder));
          }
          return;
        }
        if (!isDone) {
          acc.push({
            title: n.title || 'Sin título',
            date: n.date || '',
            subject: n.subject || '',
            folder,
            pinned: Boolean(n.pinned),
            note: n.note || ''
          });
        }
        if (Array.isArray(n.children) && n.children.length > 0) {
          acc.push(...flattenOpenItems(n.children, folder));
        }
      });
      return acc;
    };

    const openEntregas = flattenOpenItems(st?.lists?.entregas);
    openEntregas.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));
    if (openEntregas.length > 0) {
      lines.push(`- Entregas próximas/abiertas (${openEntregas.length}): ${openEntregas.slice(0, 10).map(e => `${e.title}${e.date ? ` [${e.date}]` : ''}${e.subject ? ` (${e.subject})` : ''}`).join(' | ')}`);
    } else {
      lines.push('- Entregas próximas/abiertas: ninguna.');
    }

    const openTasks = [
      ...flattenOpenItems(st?.lists?.objetivos).map(x => Object.assign({ list: 'objetivos' }, x)),
      ...flattenOpenItems(st?.lists?.compras).map(x => Object.assign({ list: 'compras' }, x))
    ];
    if (openTasks.length > 0) {
      lines.push(`- Tareas y listas abiertas (${openTasks.length}): ${openTasks.slice(0, 10).map(t => `${t.title}${t.date ? ` [${t.date}]` : ''}${t.pinned ? ' (alta)' : ''} <${t.list}>`).join(' | ')}`);
    }

    const openNotes = flattenOpenItems(st?.lists?.notas);
    if (openNotes.length > 0) {
      lines.push(`- Notas abiertas (${openNotes.length}): ${openNotes.slice(0, 10).map(n => `${n.title}${n.subject ? ` (${n.subject})` : ''}${n.folder ? ` [${n.folder}]` : ''}`).join(' | ')}`);
    }
    lines.push('');

    // --- 6. DICCIONARIO DE ENTIDADES EXACTAS ---
    lines.push('## 6. Diccionario de Entidades (para payloads `cc-ai-bridge v1`)');
    const muscleDefs = getConst('ALL_MUSCLE_GROUPS', typeof ALL_MUSCLE_GROUPS !== 'undefined' ? ALL_MUSCLE_GROUPS : null) || FALLBACK_MUSCLE_GROUPS;
    lines.push(`- Claves musculares válidas: ${muscleDefs.map(m => `\`${m.id}\` (${m.label})`).join(', ')}`);

    const effortDefs = (typeof root.RUNNING_EFFORT_TYPES !== 'undefined' && Array.isArray(root.RUNNING_EFFORT_TYPES))
      ? root.RUNNING_EFFORT_TYPES
      : [
          { key: 'easy', shortLabel: 'Suave' },
          { key: 'base', shortLabel: 'Base' },
          { key: 'long', shortLabel: 'Tirada' },
          { key: 'tempo', shortLabel: 'Tempo' },
          { key: 'fartlek', shortLabel: 'Fartlek' },
          { key: 'intervals', shortLabel: 'Series' },
          { key: 'race', shortLabel: 'Competición' }
        ];
    lines.push(`- Esfuerzos Running válidos (\`effortType\`): ${effortDefs.map(e => `\`${e.key}\` (${e.shortLabel})`).join(', ')}`);

    const cats = (st?.financeSettings && Array.isArray(st.financeSettings.customCategories))
      ? st.financeSettings.customCategories
      : [];
    lines.push(`- Categorías de gasto exactas: ${cats.map(c => `${c.name}${c.excludeFromWeeklyByDefault ? ' [puntual por defecto]' : ''}`).join(', ')}`);
    lines.push(`- Asignaturas exactas: ${activeSubjects.join(', ')}`);

    const noteFolders = collectNoteFolders(st?.lists?.notas, []);
    lines.push(`- Carpetas de notas existentes: ${noteFolders.length > 0 ? noteFolders.map(f => `${f.title}${f.subject ? ` (${f.subject})` : ''}`).join(', ') : 'ninguna (puedes crear nueva con folder)'}`);
    lines.push('- Listas de tareas válidas (`list`): `entregas`, `objetivos`, `compras`, `notas`');
    if (activeHabits.length > 0) {
      lines.push(`- Hábitos personalizados (\`customHabits[]\`): ${activeHabits.map(h => `${h.name} [id:${h.id}; ${h.type || 'binary_check'}]`).join(', ')}`);
    }
    if (fixedItemsAll.length > 0) {
      lines.push(`- Recibos fijos (\`fixedPayments[]\`): ${fixedItemsAll.map(f => `${f.name} [id:${f.id}; ${f.paid ? 'pagado' : 'pendiente'}]`).join(', ')}`);
    }
    lines.push('- Nuevos dominios opcionales `cc-ai-bridge v1`: `customHabits[]`, `weekGoals[]`, `fixedPayments[]`, `taskUpdates[]`');

    lines.push(`- Repositorio de ejercicios (${catalog.length} — usa \`id\` o \`name\` exacto para heredar músculos y marcas):`);
    if (catalog.length === 0) {
      lines.push('  - (Catálogo vacío: especifica primaryMuscles y secondaryMuscles al crear)');
    } else {
      const byCat = new Map();
      catalog.forEach(ex => {
        if (!ex) return;
        const c = ex.category || 'Otros';
        if (!byCat.has(c)) byCat.set(c, []);
        const prim = Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0 ? ex.primaryMuscles.join('+') : (Array.isArray(ex.muscles) ? ex.muscles.join('+') : '');
        const sec = Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length > 0 ? `/${ex.secondaryMuscles.join('+')}` : '';
        byCat.get(c).push(`${ex.name} [${ex.id}; ${prim}${sec}]`);
      });
      byCat.forEach((arr, catName) => {
        lines.push(`  - **${catName}**: ${arr.join(' · ')}`);
      });
    }

    lines.push('');
    lines.push('### Formato esperado de respuesta (`cc-ai-bridge v1`)');
    lines.push('```json');
    lines.push(JSON.stringify({
      schema: AI_BRIDGE_SCHEMA,
      version: AI_BRIDGE_VERSION,
      items: {
        gymRoutines: [{ name: 'Torso A', gymType: 'Torso', exercises: [{ exerciseId: 'ex_seed_bench', name: 'Press banca barra', sets: 4, targetReps: '6-8', weights: [75, 80, 80, 82.5] }] }],
        gymLogs: [{ date: todayStr, gymType: 'Torso', rpe: 8, notes: 'Buena técnica', exercises: [{ exerciseId: 'ex_seed_bench', name: 'Press banca barra', sets: [{ weightKg: 80, reps: 8, rpe: 8 }, { weightKg: 82.5, reps: 6, rpe: 9 }] }] }],
        runningPresets: [{ label: 'Fartlek 8x1\'', effortType: 'fartlek', intervals: { enabled: true, warmupKm: 2, cooldownKm: 1.5, blocks: [{ kind: 'fartlek', reps: 8, fastUnit: 'time', repTimeSec: 60, targetPace: '3:55', recoveryUnit: 'time', recoveryTimeSec: 60, recoveryPace: '5:20' }] } }],
        runningLogs: [{ date: todayStr, effortType: 'base', km: 8, durationMin: 40, avgBpm: 152, rpe: 6 }],
        notes: [{ title: 'Resumen Tema 3', subject: activeSubjects[0] || 'Estudio General', folder: 'Apuntes', content: '...' }],
        tasks: [{ title: 'Revisar entrega', list: 'entregas', date: todayStr, priority: 'high', subtasks: ['Ejercicio 1'] }],
        lists: [{ title: 'Lista compra semanal', list: 'compras', items: ['Avena', 'Huevos'] }],
        expenses: [{ concept: 'Café', amount: 2.2, category: cats[0]?.name || 'Café', date: todayStr }],
        plannedExpenses: [{ title: 'Zapatillas', amount: 120, dueDate: todayStr, category: 'Compras', source: 'available' }],
        incomes: [{ concept: 'Clase extra', amount: 40, date: todayStr, type: 'extra' }],
        biometrics: [{ date: todayStr, weightKg: 72.4, sleep: '7:45', sleepQuality: 4, waterL: 2.5, energy: 4, kcal: 2450, proteinG: 160, study: '2:30', studySubject: activeSubjects[0] || 'Estudio General' }],
        customHabits: [{ date: todayStr, habitId: activeHabits[0]?.id || 'hab_ejemplo', habitName: activeHabits[0]?.name || 'Hábito', value: true }],
        weekGoals: [{ weekNum: activeWeekNum, gymTarget: 4, runKmTarget: 15, studyHoursTarget: 15, budgetCap: 60, nutritionKcal: 2400, nutritionMargin: 150, nutritionProtTarget: 160, applyToTemplate: false }],
        fixedPayments: [{ id: fixedPending[0]?.id || fixedItemsAll[0]?.id || 'fix_ejemplo', concept: fixedPending[0]?.name || fixedItemsAll[0]?.name || 'Gimnasio', month: todayStr.slice(0, 7), paid: true }],
        taskUpdates: [{ title: openEntregas[0]?.title || 'Entrega pendiente', list: 'entregas', done: true }]
      }
    }, null, 2));
    lines.push('```');

    return lines.join('\n');
  }

  // ========================================================
  // 3. SUBIDA SILENCIOSA A GOOGLE DRIVE
  // ========================================================

  async function findGdriveBriefingFileId(token, forceRefresh = false) {
    if (!token) return null;
    try {
      const cachedId = typeof localStorage !== 'undefined' ? localStorage.getItem('gdrive_briefing_file_id') : null;
      if (cachedId && !forceRefresh) return cachedId;
      const q = encodeURIComponent(`name = '${GOOGLE_DRIVE_BRIEFING_FILENAME}' and trashed = false`);
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && Array.isArray(data.files) && data.files.length > 0) {
        const fid = data.files[0].id;
        if (typeof localStorage !== 'undefined') localStorage.setItem('gdrive_briefing_file_id', fid);
        return fid;
      }
      if (typeof localStorage !== 'undefined') localStorage.removeItem('gdrive_briefing_file_id');
      return null;
    } catch (err) {
      console.warn('[AI-Bridge] No se pudo localizar briefing en Drive:', err?.message || err);
      return null;
    }
  }

  async function syncAiBriefingToGdrive(token, stOverride = null, opts = {}) {
    if (!token) return { success: false, skipped: true, reason: 'no_token' };
    try {
      const markdown = generateAiBriefingMarkdown(stOverride);
      const mdHash = hashStringFnv1a(markdown);
      const prevHash = typeof localStorage !== 'undefined' ? localStorage.getItem('gdrive_briefing_hash') : null;
      let fileId = await findGdriveBriefingFileId(token, false);

      if (!opts.force && fileId && prevHash && prevHash === mdHash) {
        return { success: true, action: 'unchanged', fileId, hash: mdHash };
      }

      if (fileId) {
        const patchRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'text/markdown; charset=utf-8'
          },
          body: markdown
        });
        if (patchRes.ok) {
          if (typeof localStorage !== 'undefined') localStorage.setItem('gdrive_briefing_hash', mdHash);
          return { success: true, action: 'updated', fileId, hash: mdHash };
        }
        if (patchRes.status === 404) {
          fileId = null;
          if (typeof localStorage !== 'undefined') localStorage.removeItem('gdrive_briefing_file_id');
        } else {
          console.warn(`[AI-Bridge] Falló PATCH ${GOOGLE_DRIVE_BRIEFING_FILENAME} (HTTP ${patchRes.status}).`);
          return { success: false, reason: `http_${patchRes.status}` };
        }
      }

      if (!fileId) {
        const metadata = { name: GOOGLE_DRIVE_BRIEFING_FILENAME, mimeType: 'text/markdown' };
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', new Blob([markdown], { type: 'text/markdown; charset=utf-8' }));

        const createRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form
        });
        if (createRes.ok) {
          const created = await createRes.json();
          const newId = created && created.id ? created.id : null;
          if (newId && typeof localStorage !== 'undefined') {
            localStorage.setItem('gdrive_briefing_file_id', newId);
            localStorage.setItem('gdrive_briefing_hash', mdHash);
          }
          return { success: true, action: 'created', fileId: newId, hash: mdHash };
        }
        console.warn(`[AI-Bridge] Falló POST ${GOOGLE_DRIVE_BRIEFING_FILENAME} (HTTP ${createRes.status}).`);
        return { success: false, reason: `http_${createRes.status}` };
      }
      return { success: false, reason: 'unknown' };
    } catch (err) {
      console.warn('[AI-Bridge] Error silencioso subiendo briefing a Drive:', err?.message || err);
      return { success: false, error: err?.message || String(err) };
    }
  }

  // ========================================================
  // 4. EXTRACTOR Y PARSER cc-ai-bridge v1
  // ========================================================

  function findBalancedJsonObject(str) {
    const start = str.indexOf('{');
    if (start === -1) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < str.length; i++) {
      const ch = str[i];
      if (escaped) { escaped = false; continue; }
      if (ch === '\\' && inString) { escaped = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return str.slice(start, i + 1);
      }
    }
    return null;
  }

  function extractAiBridgeJson(rawInput) {
    if (rawInput && typeof rawInput === 'object') {
      return { ok: true, payload: rawInput, rawJson: JSON.stringify(rawInput) };
    }
    const text = String(rawInput || '').trim();
    if (!text) return { ok: false, error: 'Pega un JSON o bloque ```json ... ``` para analizar.' };

    // 1. Intentar parseo directo si parece JSON puro
    if (text.startsWith('{')) {
      try {
        const parsed = JSON.parse(text);
        return { ok: true, payload: parsed, rawJson: text };
      } catch (_) {}
    }

    // 2. Buscar bloques Markdown ```json ... ``` o ``` ... ```
    const codeBlockRe = /```(?:json)?\s*([\s\S]*?)```/gi;
    const candidates = [];
    let match;
    while ((match = codeBlockRe.exec(text)) !== null) {
      if (match[1] && match[1].trim()) candidates.push(match[1].trim());
    }
    candidates.sort((a, b) => (b.includes(AI_BRIDGE_SCHEMA) ? 1 : 0) - (a.includes(AI_BRIDGE_SCHEMA) ? 1 : 0));

    for (let i = 0; i < candidates.length; i++) {
      try {
        const parsed = JSON.parse(candidates[i]);
        if (parsed && typeof parsed === 'object') {
          return { ok: true, payload: parsed, rawJson: candidates[i] };
        }
      } catch (_) {
        const balanced = findBalancedJsonObject(candidates[i]);
        if (balanced) {
          try {
            const parsed = JSON.parse(balanced);
            if (parsed && typeof parsed === 'object') return { ok: true, payload: parsed, rawJson: balanced };
          } catch (_) {}
        }
      }
    }

    // 3. Fallback: primer objeto JSON balanceado en texto libre
    const balancedRoot = findBalancedJsonObject(text);
    if (balancedRoot) {
      try {
        const parsed = JSON.parse(balancedRoot);
        if (parsed && typeof parsed === 'object') return { ok: true, payload: parsed, rawJson: balancedRoot };
      } catch (_) {}
    }

    return { ok: false, error: 'No se encontró un JSON válido dentro del texto pegado.' };
  }

  function normalizeSubtasksTree(rawChildren) {
    if (!Array.isArray(rawChildren)) return [];
    return rawChildren.map((ch, idx) => {
      if (typeof ch === 'string') {
        const title = ch.trim();
        if (!title) return null;
        return { id: `sub_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`, title, done: false, children: [] };
      }
      if (!ch || typeof ch !== 'object') return null;
      const title = String(ch.title || ch.name || '').trim();
      if (!title) return null;
      return {
        id: String(ch.id || `sub_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`),
        title,
        note: String(ch.note || ch.content || '').trim(),
        date: parseYmdDate(ch.date)?.ymd || null,
        time: typeof ch.time === 'string' && /^\d{1,2}:\d{2}$/.test(ch.time.trim()) ? ch.time.trim() : null,
        done: Boolean(ch.done),
        children: normalizeSubtasksTree(ch.subtasks || ch.children || ch.items)
      };
    }).filter(Boolean);
  }

  function normalizeListTargetKey(rawList) {
    const k = normalizeMatchKey(rawList);
    if (!k) return null;
    if (['entregas', 'entrega', 'deadlines', 'deadline', 'examenes'].includes(k)) return 'entregas';
    if (['notas', 'nota', 'notes', 'note', 'apuntes'].includes(k)) return 'notas';
    if (['compras', 'compra', 'shopping', 'supermercado'].includes(k)) return 'compras';
    if (['objetivos', 'objetivo', 'tareas', 'tarea', 'tasks', 'task', 'todos', 'todo'].includes(k)) return 'objetivos';
    return null;
  }

  const DOMAIN_META = {
    gymRoutines: { label: 'Rutinas de Gimnasio', iconId: 'dumbbell', order: 1 },
    gymLogs: { label: 'Sesiones de Gimnasio', iconId: 'dumbbell', order: 2 },
    runningPresets: { label: 'Presets de Running', iconId: 'run', order: 3 },
    runningLogs: { label: 'Sesiones de Running', iconId: 'timer', order: 4 },
    notes: { label: 'Notas y Apuntes', iconId: 'book', order: 5 },
    tasks: { label: 'Tareas y Entregas', iconId: 'check-circle', order: 6 },
    lists: { label: 'Listas Completas', iconId: 'layers', order: 7 },
    expenses: { label: 'Gastos', iconId: 'receipt', order: 8 },
    plannedExpenses: { label: 'Gastos Futuros', iconId: 'calendar', order: 9 },
    incomes: { label: 'Ingresos', iconId: 'wallet', order: 10 },
    biometrics: { label: 'Biometría, Nutrición y Estudio', iconId: 'activity', order: 11 },
    customHabits: { label: 'Hábitos Personalizados', iconId: 'check-circle', order: 12 },
    weekGoals: { label: 'Objetivos Semanales', iconId: 'target', order: 13 },
    fixedPayments: { label: 'Pagos de Gastos Fijos', iconId: 'receipt', order: 14 },
    taskUpdates: { label: 'Actualización de Tareas', iconId: 'check-circle', order: 15 }
  };

  function resolveCustomHabitMatch(habitId, habitName, refState) {
    const list = Array.isArray(refState?.customHabits) ? refState.customHabits : [];
    if (habitId) {
      const byId = list.find(h => h && String(h.id) === String(habitId));
      if (byId) return byId;
    }
    const key = normalizeMatchKey(habitName);
    if (!key) return null;
    const exact = list.find(h => h && normalizeMatchKey(h.name || h.title) === key);
    if (exact) return exact;
    const partials = list.filter(h => {
      if (!h) return false;
      const hk = normalizeMatchKey(h.name || h.title);
      return hk && (hk.includes(key) || key.includes(hk));
    });
    return partials.length === 1 ? partials[0] : null;
  }

  function resolveFixedItemMatch(fixedId, concept, refState) {
    const list = Array.isArray(refState?.monthlyFixedItems) ? refState.monthlyFixedItems : [];
    if (fixedId) {
      const byId = list.find(f => f && String(f.id) === String(fixedId));
      if (byId) return byId;
    }
    const key = normalizeMatchKey(concept);
    if (!key) return null;
    const exact = list.find(f => f && normalizeMatchKey(f.name || f.concept) === key);
    if (exact) return exact;
    const partials = list.filter(f => {
      if (!f) return false;
      const fk = normalizeMatchKey(f.name || f.concept);
      return fk && (fk.includes(key) || key.includes(fk));
    });
    return partials.length === 1 ? partials[0] : null;
  }

  function findListNodeRecursiveByIdOrTitle(nodes, targetId, targetTitleNorm) {
    if (!Array.isArray(nodes)) return null;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || typeof n !== 'object') continue;
      if (targetId && String(n.id) === String(targetId)) return n;
      if (!targetId && targetTitleNorm && normalizeMatchKey(n.title || n.name) === targetTitleNorm) return n;
      if (Array.isArray(n.children)) {
        const sub = findListNodeRecursiveByIdOrTitle(n.children, targetId, targetTitleNorm);
        if (sub) return sub;
      }
    }
    return null;
  }

  function resolveTaskNodeMatch(rawId, rawTitle, listHint, refState) {
    const listsObj = (refState && refState.lists && typeof refState.lists === 'object') ? refState.lists : {};
    const validLists = ['entregas', 'objetivos', 'compras', 'notas'];
    const orderedLists = (listHint && validLists.includes(listHint)) ? [listHint] : validLists;
    const targetId = rawId ? String(rawId).trim() : '';
    const titleKey = normalizeMatchKey(rawTitle);
    if (!targetId && !titleKey) return null;

    for (let i = 0; i < orderedLists.length; i++) {
      const lk = orderedLists[i];
      const hit = findListNodeRecursiveByIdOrTitle(listsObj[lk], targetId, titleKey);
      if (hit) return { list: lk, node: hit };
    }
    // Búsqueda parcial segura si no hubo exacta
    if (!targetId && titleKey) {
      const candidates = [];
      const collectPartials = (nodes, lk) => {
        if (!Array.isArray(nodes)) return;
        nodes.forEach(n => {
          if (!n || typeof n !== 'object') return;
          const nk = normalizeMatchKey(n.title || n.name);
          if (nk && (nk.includes(titleKey) || titleKey.includes(nk))) candidates.push({ list: lk, node: n });
          if (Array.isArray(n.children)) collectPartials(n.children, lk);
        });
      };
      orderedLists.forEach(lk => collectPartials(listsObj[lk], lk));
      if (candidates.length === 1) return candidates[0];
    }
    return null;
  }

  function normalizeCustomHabitValueForDay(habit, rawValue, dayIdx) {
    if (!habit || rawValue === undefined || rawValue === null) return { ok: false, value: null, display: '' };
    const daySlots = (Array.isArray(habit.dailySlots) && habit.dailySlots[dayIdx] !== undefined)
      ? Number(habit.dailySlots[dayIdx])
      : (Number(habit.slotsCount) || 1);

    if (habit.type === 'binary_check') {
      if (Array.isArray(rawValue)) {
        const totalSlots = Math.max(1, daySlots || rawValue.length);
        const labels = Array.isArray(habit.slotLabels) ? habit.slotLabels.map(normalizeMatchKey) : [];
        const hasLabelStrings = rawValue.length > 0 && rawValue.every(v => typeof v === 'string') && labels.some(Boolean) &&
          rawValue.some(v => labels.includes(normalizeMatchKey(v)));
        if (hasLabelStrings) {
          const picked = new Set(rawValue.map(normalizeMatchKey));
          const arr = Array.from({ length: totalSlots }, (_, idx) => Boolean(labels[idx] && picked.has(labels[idx])));
          return { ok: true, value: arr, display: `${arr.filter(Boolean).length}/${totalSlots} bloques` };
        }
        const arr = Array.from({ length: totalSlots }, (_, idx) => {
          const v = rawValue[idx];
          if (typeof v === 'boolean') return v;
          if (typeof v === 'number') return v > 0;
          if (typeof v === 'string') {
            const k = normalizeMatchKey(v);
            if (!k || k === 'false' || k === '0' || k === 'no' || k === 'pending' || k === 'pendiente') return false;
            return true;
          }
          return false;
        });
        return { ok: true, value: arr, display: `${arr.filter(Boolean).length}/${totalSlots} bloques` };
      }
      if (typeof rawValue === 'boolean' || typeof rawValue === 'string') {
        const boolVal = typeof rawValue === 'boolean'
          ? rawValue
          : !['', 'false', '0', 'no', 'pending', 'pendiente'].includes(normalizeMatchKey(rawValue));
        if (daySlots > 1) {
          const arr = Array.from({ length: daySlots }, () => boolVal);
          return { ok: true, value: arr, display: boolVal ? `Completado (${daySlots}/${daySlots})` : `Pendiente (0/${daySlots})` };
        }
        return { ok: true, value: boolVal, display: boolVal ? 'Hecho' : 'Pendiente' };
      }
      if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
        const boolVal = rawValue > 0;
        if (daySlots > 1) {
          const arr = Array.from({ length: daySlots }, () => boolVal);
          return { ok: true, value: arr, display: boolVal ? `Completado (${daySlots}/${daySlots})` : `Pendiente (0/${daySlots})` };
        }
        return { ok: true, value: boolVal, display: boolVal ? 'Hecho' : 'Pendiente' };
      }
      return { ok: false, value: null, display: '' };
    }

    // Hábito numérico (min_daily, min_accum, max_limit, target_range) — admite explícitamente 0
    if (typeof rawValue === 'string') {
      const parsedTime = parseTimeSafe(rawValue);
      if (parsedTime !== null && Number.isFinite(parsedTime) && parsedTime >= 0) {
        return { ok: true, value: parsedTime, display: `${parsedTime}${habit.unit ? ' ' + habit.unit : ''}` };
      }
    }
    const num = Number(rawValue);
    if (Number.isFinite(num) && num >= 0) {
      const clean = Number(num.toFixed(4));
      return { ok: true, value: clean, display: `${clean}${habit.unit ? ' ' + habit.unit : ''}` };
    }
    return { ok: false, value: null, display: '' };
  }

  function recalculateWeekNutritionStatuses(wk, st) {
    if (!wk || !Array.isArray(wk.days)) return;
    const nutriGoals = (wk.goals && wk.goals.nutri) || (st && st.goalsTemplate && st.goalsTemplate.nutri) || {};
    wk.days.forEach(day => {
      if (!day || typeof day !== 'object') return;
      if (day.nutritionKcal === null || day.nutritionKcal === undefined) return;
      const kcalNum = Number(day.nutritionKcal);
      if (!Number.isFinite(kcalNum) || kcalNum <= 0) {
        day.nutrition = 'pending';
        day.nutritionScore = 0;
        return;
      }
      const ev = evalNutritionStatusSafe(kcalNum, nutriGoals.kcal, nutriGoals.phase, nutriGoals.margin);
      day.nutrition = ev.status === 'pending' ? 'pending' : (ev.score >= 0.8 ? 'success' : 'fail');
      day.nutritionScore = ev.score;
    });
  }

  function parsePositiveIntFromReps(rawReps, fallback = 8) {
    if (typeof rawReps === 'number' && Number.isFinite(rawReps) && rawReps > 0) {
      return Math.max(1, Math.round(rawReps));
    }
    const m = /(\d+)/.exec(String(rawReps || ''));
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return Math.max(1, parseInt(fallback, 10) || 8);
  }

  function parseOptionalRpe(rawVal) {
    if (rawVal === undefined || rawVal === null || rawVal === '') return null;
    const n = Number(rawVal);
    if (!Number.isFinite(n)) return null;
    return Math.max(1, Math.min(10, Number(n.toFixed(1))));
  }

  function computeEpley1RMSafe(weightKg, reps) {
    const fn = getHelper('computeExerciseEpley1RM', typeof computeExerciseEpley1RM !== 'undefined' ? computeExerciseEpley1RM : null);
    if (fn) return fn(weightKg, reps);
    const w = Number(weightKg) || 0;
    const r = Number(reps) || 0;
    if (w <= 0) return 0;
    if (r <= 1) return Number(w.toFixed(1));
    return Number((w * (1 + r / 30)).toFixed(1));
  }

  function normalizeRoutineExerciseWeights(rawEx, fallbackSets = 3) {
    const rawDetailArr = Array.isArray(rawEx.setsDetail)
      ? rawEx.setsDetail
      : (Array.isArray(rawEx.sets) ? rawEx.sets : null);

    let setsDetail = null;
    if (rawDetailArr && rawDetailArr.length > 0) {
      const cleaned = rawDetailArr.map(s => {
        if (!s || typeof s !== 'object') return null;
        const kgRaw = s.weightKg !== undefined ? s.weightKg : (s.weight !== undefined ? s.weight : s.kg);
        const kgNum = (kgRaw !== undefined && kgRaw !== null && kgRaw !== '') ? Number(kgRaw) : null;
        const cleanKg = (kgNum !== null && Number.isFinite(kgNum) && kgNum >= 0) ? Number(kgNum.toFixed(2)) : 0;
        const repsRaw = s.reps !== undefined ? s.reps : s.targetReps;
        const repsVal = (repsRaw !== undefined && repsRaw !== null && String(repsRaw).trim() !== '')
          ? (Number.isFinite(Number(repsRaw)) ? Math.max(1, parseInt(repsRaw, 10)) : String(repsRaw).trim())
          : null;
        const rpeVal = parseOptionalRpe(s.rpe);
        const obj = { weightKg: cleanKg };
        if (repsVal !== null) obj.reps = repsVal;
        if (rpeVal !== null) obj.rpe = rpeVal;
        return obj;
      }).filter(Boolean);
      if (cleaned.length > 0) setsDetail = cleaned;
    }

    let weights = null;
    if (Array.isArray(rawEx.weights) && rawEx.weights.length > 0) {
      const cleanedW = rawEx.weights
        .map(w => Number(w))
        .filter(w => Number.isFinite(w) && w >= 0)
        .map(w => Number(w.toFixed(2)));
      if (cleanedW.length > 0) weights = cleanedW;
    }

    const scalarRaw = rawEx.weightKg !== undefined ? rawEx.weightKg : (rawEx.weight !== undefined ? rawEx.weight : rawEx.kg);
    const scalarNum = (scalarRaw !== undefined && scalarRaw !== null && scalarRaw !== '') ? Number(scalarRaw) : null;
    let weightKg = (scalarNum !== null && Number.isFinite(scalarNum) && scalarNum >= 0)
      ? Number(scalarNum.toFixed(2))
      : null;

    if (weightKg === null && weights && weights.length > 0) {
      weightKg = weights[0];
    } else if (weightKg === null && setsDetail && setsDetail.length > 0) {
      const firstPos = setsDetail.find(sd => sd.weightKg > 0);
      weightKg = firstPos ? firstPos.weightKg : setsDetail[0].weightKg;
    }

    const explicitSets = (!Array.isArray(rawEx.sets) && rawEx.sets !== undefined)
      ? parseInt(rawEx.sets, 10)
      : parseInt(rawEx.defaultSets, 10);
    const inferredSets = setsDetail ? setsDetail.length : (weights ? weights.length : fallbackSets);
    const setsCount = Math.max(1, Math.min(20, (Number.isFinite(explicitSets) && explicitSets > 0) ? explicitSets : inferredSets));

    let weightSummary = '';
    if (setsDetail && setsDetail.some(s => s.weightKg > 0)) {
      const vals = setsDetail.map(s => s.weightKg);
      const allSame = vals.every(v => v === vals[0]);
      weightSummary = allSame ? `${vals[0]}kg` : `${vals.join('/')}kg`;
    } else if (weights && weights.some(w => w > 0)) {
      const allSame = weights.every(v => v === weights[0]);
      weightSummary = allSame ? `${weights[0]}kg` : `${weights.join('/')}kg`;
    } else if (weightKg !== null && weightKg > 0) {
      weightSummary = `${weightKg}kg`;
    }

    return { setsCount, weightKg, weights, setsDetail, weightSummary };
  }

  function normalizeGymLogExercise(rawEx, catalog) {
    if (!rawEx || typeof rawEx !== 'object') return null;
    const exName = String(rawEx.name || '').trim();
    const exId = rawEx.exerciseId || rawEx.id || null;
    if (!exName && !exId) return null;

    const catMatch = findCatalogExerciseMatch(catalog, exId, exName);
    const exRpe = parseOptionalRpe(rawEx.rpe);
    const defaultRepsFallback = parsePositiveIntFromReps(
      Array.isArray(rawEx.reps) ? rawEx.reps[0] : (rawEx.reps || rawEx.targetReps || catMatch?.targetReps || 8),
      8
    );

    const detailedSource = Array.isArray(rawEx.sets)
      ? rawEx.sets
      : (Array.isArray(rawEx.setLogs) ? rawEx.setLogs : (Array.isArray(rawEx.setsDetail) ? rawEx.setsDetail : null));

    let setLogs = [];
    if (detailedSource && detailedSource.length > 0) {
      setLogs = detailedSource.map((s, idx) => {
        if (typeof s === 'number') {
          return { weightKg: Math.max(0, Number(s) || 0), reps: defaultRepsFallback, done: true };
        }
        if (!s || typeof s !== 'object') return null;
        const kgRaw = s.weightKg !== undefined ? s.weightKg : (s.weight !== undefined ? s.weight : s.kg);
        const kg = Math.max(0, Number(kgRaw) || 0);
        const repsVal = parsePositiveIntFromReps(
          s.reps !== undefined ? s.reps : (Array.isArray(rawEx.reps) ? rawEx.reps[idx] : defaultRepsFallback),
          defaultRepsFallback
        );
        const sRpe = parseOptionalRpe(s.rpe !== undefined ? s.rpe : exRpe);
        const row = {
          weightKg: Number(kg.toFixed(2)),
          reps: repsVal,
          done: s.done === undefined ? true : Boolean(s.done)
        };
        if (sRpe !== null) row.rpe = sRpe;
        return row;
      }).filter(Boolean);
    } else if (Array.isArray(rawEx.weights) && rawEx.weights.length > 0) {
      const cleanWeights = rawEx.weights.map(w => Math.max(0, Number(w) || 0));
      const explicitCount = parseInt(rawEx.sets, 10);
      const setsCount = Math.max(1, Math.min(20, (Number.isFinite(explicitCount) && explicitCount > 0) ? explicitCount : cleanWeights.length));
      for (let i = 0; i < setsCount; i++) {
        const kg = cleanWeights[i] !== undefined ? cleanWeights[i] : cleanWeights[cleanWeights.length - 1];
        const repsVal = Array.isArray(rawEx.reps)
          ? parsePositiveIntFromReps(rawEx.reps[i] ?? rawEx.reps[rawEx.reps.length - 1], defaultRepsFallback)
          : defaultRepsFallback;
        const row = { weightKg: Number(kg.toFixed(2)), reps: repsVal, done: true };
        if (exRpe !== null) row.rpe = exRpe;
        setLogs.push(row);
      }
    } else {
      const explicitCount = parseInt(rawEx.sets || rawEx.defaultSets, 10);
      const setsCount = Math.max(1, Math.min(20, (Number.isFinite(explicitCount) && explicitCount > 0) ? explicitCount : (Number(catMatch?.defaultSets) || 3)));
      const kgRaw = rawEx.weightKg !== undefined ? rawEx.weightKg : (rawEx.weight !== undefined ? rawEx.weight : rawEx.kg);
      const kg = Math.max(0, Number(kgRaw) || 0);
      for (let i = 0; i < setsCount; i++) {
        const repsVal = Array.isArray(rawEx.reps)
          ? parsePositiveIntFromReps(rawEx.reps[i] ?? rawEx.reps[rawEx.reps.length - 1], defaultRepsFallback)
          : defaultRepsFallback;
        const row = { weightKg: Number(kg.toFixed(2)), reps: repsVal, done: true };
        if (exRpe !== null) row.rpe = exRpe;
        setLogs.push(row);
      }
    }

    if (setLogs.length === 0) {
      setLogs = [{ weightKg: 0, reps: defaultRepsFallback, done: true }];
    }

    const doneLogs = setLogs.filter(s => s && s.done);
    const activeLogs = doneLogs.length > 0 ? doneLogs : setLogs;
    const bestSet = activeLogs.reduce((best, cur) => {
      const curScore = (Number(cur.weightKg) || 0) * 1000 + (Number(cur.reps) || 0);
      const bestScore = (Number(best.weightKg) || 0) * 1000 + (Number(best.reps) || 0);
      return curScore >= bestScore ? cur : best;
    }, activeLogs[0]);

    const consolidatedKg = Number((Number(bestSet?.weightKg) || 0).toFixed(2));
    const consolidatedReps = Math.max(1, parseInt(bestSet?.reps, 10) || defaultRepsFallback);
    const derivedRpe = exRpe !== null
      ? exRpe
      : setLogs.reduce((acc, s) => (s.rpe !== undefined && s.rpe !== null ? Math.max(acc || 0, Number(s.rpe)) : acc), null);

    const targetRepsStr = String(
      rawEx.targetReps
      || (typeof rawEx.reps === 'string' && rawEx.reps.trim() ? rawEx.reps.trim() : '')
      || catMatch?.targetReps
      || String(consolidatedReps)
    ).trim();

    if (catMatch) {
      const prim = Array.isArray(catMatch.primaryMuscles) && catMatch.primaryMuscles.length > 0
        ? [...catMatch.primaryMuscles]
        : (Array.isArray(catMatch.muscles) ? [...catMatch.muscles] : []);
      const sec = Array.isArray(catMatch.secondaryMuscles) ? [...catMatch.secondaryMuscles] : [];
      return {
        exerciseId: catMatch.id,
        name: catMatch.name,
        sets: setLogs.length,
        reps: consolidatedReps,
        weightKg: consolidatedKg,
        targetReps: targetRepsStr || '8-12',
        notes: String(rawEx.notes || '').trim(),
        rpe: derivedRpe,
        primaryMuscles: prim,
        secondaryMuscles: sec,
        muscles: [...prim],
        setLogs,
        isNewCatalogExercise: false
      };
    }

    const prim = normalizeMuscleArray(rawEx.primaryMuscles || rawEx.muscles);
    const sec = normalizeMuscleArray(rawEx.secondaryMuscles).filter(m => !prim.includes(m));
    const finalPrim = prim.length > 0 ? prim : ['chest'];
    return {
      exerciseId: exId ? String(exId) : null,
      name: exName || String(exId),
      category: String(rawEx.category || inferWorkoutCategoryFromMuscles(finalPrim)).trim(),
      sets: setLogs.length,
      reps: consolidatedReps,
      weightKg: consolidatedKg,
      targetReps: targetRepsStr || '8-12',
      notes: String(rawEx.notes || '').trim(),
      rpe: derivedRpe,
      primaryMuscles: finalPrim,
      secondaryMuscles: sec,
      muscles: [...finalPrim],
      setLogs,
      isNewCatalogExercise: true
    };
  }

  function parseAiBridgePayload(rawInput, refStateOverride = null, opts = {}) {
    const refState = refStateOverride || (typeof root.state !== 'undefined' ? root.state : (typeof state !== 'undefined' ? state : {}));
    const refDate = (opts && opts.refDate instanceof Date) ? opts.refDate : new Date();
    const todayIso = toYmdLocal(refDate);
    const extracted = extractAiBridgeJson(rawInput);
    if (!extracted.ok) return { ok: false, error: extracted.error, items: [], warnings: [] };

    const payload = extracted.payload;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, error: 'El JSON raíz debe ser un objeto válido.', items: [], warnings: [] };
    }
    if (payload.schema !== AI_BRIDGE_SCHEMA) {
      return { ok: false, error: `Esquema no compatible ("${payload.schema || 'sin schema'}"). Se esperaba "${AI_BRIDGE_SCHEMA}".`, items: [], warnings: [] };
    }
    if (Number(payload.version) !== AI_BRIDGE_VERSION) {
      return { ok: false, error: `Versión no soportada (${payload.version}). Se esperaba versión ${AI_BRIDGE_VERSION}.`, items: [], warnings: [] };
    }
    if (!payload.items || typeof payload.items !== 'object' || Array.isArray(payload.items)) {
      return { ok: false, error: 'Falta el objeto "items" con los elementos a importar.', items: [], warnings: [] };
    }

    const src = payload.items;
    const catalog = Array.isArray(refState?.workoutCatalog) ? refState.workoutCatalog : [];
    const previewItems = [];
    const warnings = [];
    let uidSeq = 1;
    const nextUid = (domain) => `${domain}_${uidSeq++}`;

    // 1. gymRoutines
    if (Array.isArray(src.gymRoutines)) {
      src.gymRoutines.forEach((rawRoutine) => {
        if (!rawRoutine || typeof rawRoutine !== 'object') return;
        const name = String(rawRoutine.name || rawRoutine.title || '').trim();
        if (!name) return;
        const rawExercises = Array.isArray(rawRoutine.exercises) ? rawRoutine.exercises : [];
        let matchedCount = 0;
        let newCount = 0;
        let withWeightsCount = 0;
        const resolvedExercises = rawExercises.map(ex => {
          if (!ex || typeof ex !== 'object') return null;
          const exName = String(ex.name || '').trim();
          const exId = ex.exerciseId || ex.id || null;
          if (!exName && !exId) return null;
          const catMatch = findCatalogExerciseMatch(catalog, exId, exName);
          const wInfo = normalizeRoutineExerciseWeights(ex, catMatch?.defaultSets || 3);
          if (wInfo.weightSummary) withWeightsCount++;
          if (catMatch) {
            matchedCount++;
            const entry = {
              exerciseId: catMatch.id,
              name: catMatch.name,
              sets: wInfo.setsCount,
              targetReps: String(ex.targetReps || ex.reps || catMatch.targetReps || '8-12').trim(),
              notes: String(ex.notes || catMatch.notes || '').trim(),
              primaryMuscles: Array.isArray(catMatch.primaryMuscles) ? [...catMatch.primaryMuscles] : [...(catMatch.muscles || [])],
              secondaryMuscles: Array.isArray(catMatch.secondaryMuscles) ? [...catMatch.secondaryMuscles] : [],
              lastWeightKg: Number(catMatch.lastWeightKg) || 0,
              prWeightKg: Number(catMatch.prWeightKg) || 0,
              weightSummary: wInfo.weightSummary,
              isNewCatalogExercise: false
            };
            if (wInfo.weightKg !== null) entry.weightKg = wInfo.weightKg;
            if (wInfo.weights) entry.weights = wInfo.weights;
            if (wInfo.setsDetail) entry.setsDetail = wInfo.setsDetail;
            return entry;
          }
          newCount++;
          const prim = normalizeMuscleArray(ex.primaryMuscles || ex.muscles);
          const sec = normalizeMuscleArray(ex.secondaryMuscles).filter(m => !prim.includes(m));
          const finalPrim = prim.length > 0 ? prim : ['chest'];
          const entry = {
            exerciseId: exId ? String(exId) : null,
            name: exName || String(exId),
            sets: wInfo.setsCount,
            targetReps: String(ex.targetReps || ex.reps || '8-12').trim(),
            notes: String(ex.notes || '').trim(),
            category: String(ex.category || inferWorkoutCategoryFromMuscles(finalPrim)).trim(),
            primaryMuscles: finalPrim,
            secondaryMuscles: sec,
            weightSummary: wInfo.weightSummary,
            isNewCatalogExercise: true
          };
          if (wInfo.weightKg !== null) entry.weightKg = wInfo.weightKg;
          if (wInfo.weights) entry.weights = wInfo.weights;
          if (wInfo.setsDetail) entry.setsDetail = wInfo.setsDetail;
          return entry;
        }).filter(Boolean);

        const badges = [`${resolvedExercises.length} ej.`];
        if (withWeightsCount > 0) badges.push('Con pesos');
        if (matchedCount > 0) badges.push(`${matchedCount} emparejados`);
        if (newCount > 0) badges.push(`+${newCount} nuevos en catálogo`);

        previewItems.push({
          uid: nextUid('gymRoutines'),
          domain: 'gymRoutines',
          domainLabel: DOMAIN_META.gymRoutines.label,
          iconId: DOMAIN_META.gymRoutines.iconId,
          title: name,
          subtitle: `${rawRoutine.gymType || 'Torso'} · ${resolvedExercises.map(e => `${e.name}${e.weightSummary ? ` (${e.weightSummary})` : ''}`).slice(0, 3).join(', ')}${resolvedExercises.length > 3 ? '...' : ''}`,
          badges,
          selected: true,
          data: {
            id: rawRoutine.id ? String(rawRoutine.id) : null,
            name,
            gymType: String(rawRoutine.gymType || 'Torso').trim() || 'Torso',
            notes: String(rawRoutine.notes || '').trim(),
            exercises: resolvedExercises
          }
        });
      });
    }

    // 1b. gymLogs (sesiones diarias de gimnasio por fecha)
    if (Array.isArray(src.gymLogs)) {
      src.gymLogs.forEach((rawLog) => {
        if (!rawLog || typeof rawLog !== 'object') return;
        const parsedDate = parseYmdDate(rawLog.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        if (dateStr > todayIso) {
          warnings.push(`Sesión de gimnasio ignorada por fecha futura (${dateStr} > ${todayIso}).`);
          return;
        }
        const gymType = String(rawLog.gymType || rawLog.type || 'Torso').trim() || 'Torso';
        const rpe = parseOptionalRpe(rawLog.rpe);
        const notes = String(rawLog.notes || rawLog.note || '').trim();
        const rawExercises = Array.isArray(rawLog.exercises) ? rawLog.exercises : [];
        const resolvedExercises = rawExercises.map(ex => normalizeGymLogExercise(ex, catalog)).filter(Boolean);

        if (resolvedExercises.length === 0 && !notes && rpe === null && !rawLog.gymType && !rawLog.type) {
          return;
        }
        const matchedCount = resolvedExercises.filter(e => !e.isNewCatalogExercise).length;
        const newCount = resolvedExercises.filter(e => e.isNewCatalogExercise).length;
        const exPreviewText = resolvedExercises.slice(0, 3).map(e => {
          const kgPart = e.weightKg > 0 ? ` @ ${e.weightKg}kg` : '';
          return `${e.name} ${e.sets}×${e.reps}${kgPart}`;
        }).join(' · ');
        const badges = [`${resolvedExercises.length} ej.`];
        if (rpe !== null) badges.push(`RPE ${rpe}`);
        if (matchedCount > 0) badges.push(`${matchedCount} emparejados`);
        if (newCount > 0) badges.push(`+${newCount} nuevos en catálogo`);

        previewItems.push({
          uid: nextUid('gymLogs'),
          domain: 'gymLogs',
          domainLabel: DOMAIN_META.gymLogs.label,
          iconId: DOMAIN_META.gymLogs.iconId,
          title: `${dateStr} · ${gymType}`,
          subtitle: exPreviewText ? `${exPreviewText}${resolvedExercises.length > 3 ? '...' : ''}` : (notes || 'Sesión de gimnasio'),
          badges,
          selected: true,
          data: {
            date: dateStr,
            gymType,
            rpe,
            notes,
            exercises: resolvedExercises
          }
        });
      });
    }

    // 2. runningPresets
    if (Array.isArray(src.runningPresets)) {
      src.runningPresets.forEach((rawPreset) => {
        if (!rawPreset || typeof rawPreset !== 'object') return;
        const label = String(rawPreset.label || rawPreset.name || '').trim();
        if (!label) return;
        const effortType = normalizeRunEffortKey(rawPreset.effortType || rawPreset.type || 'intervals');
        const rawIntervals = (rawPreset.intervals && typeof rawPreset.intervals === 'object')
          ? Object.assign({}, rawPreset.intervals)
          : (Array.isArray(rawPreset.blocks) && rawPreset.blocks.length > 0
              ? { enabled: true, warmupKm: rawPreset.warmupKm ?? 2, cooldownKm: rawPreset.cooldownKm ?? 1.5, blocks: rawPreset.blocks }
              : { enabled: false });
        if (rawIntervals.blocks && rawIntervals.blocks.length > 0 && rawIntervals.enabled === undefined) {
          rawIntervals.enabled = true;
        }
        const normIntFn = getHelper('normalizeRunIntervals', typeof normalizeRunIntervals !== 'undefined' ? normalizeRunIntervals : null);
        const normIntervals = normIntFn
          ? normIntFn(rawIntervals, effortType)
          : rawIntervals;
        const calc = normIntervals.enabled ? calcRunIntervalsEstimate(normIntervals) : { totalKm: 0, estimatedDurationMin: 0 };
        const km = Number(rawPreset.km) > 0 ? Number(rawPreset.km) : (calc.totalKm || 0);
        const durationMin = Number(rawPreset.durationMin) > 0 ? Number(rawPreset.durationMin) : (calc.estimatedDurationMin || 0);
        const rpe = (rawPreset.rpe !== undefined && rawPreset.rpe !== null && rawPreset.rpe !== '')
          ? Math.max(1, Math.min(10, Math.round(Number(rawPreset.rpe))))
          : null;
        const effMeta = getRunEffortMetaSafe(effortType);
        const blockSum = normIntervals.enabled ? formatRunIntervalsQuick(normIntervals) : '';

        previewItems.push({
          uid: nextUid('runningPresets'),
          domain: 'runningPresets',
          domainLabel: DOMAIN_META.runningPresets.label,
          iconId: DOMAIN_META.runningPresets.iconId,
          title: label,
          subtitle: `${effMeta.shortLabel}${blockSum ? ` · ${blockSum}` : ''}${km > 0 ? ` · ${km} km` : ''}`,
          badges: [effMeta.shortLabel, rpe ? `RPE ${rpe}` : null].filter(Boolean),
          selected: true,
          data: {
            id: rawPreset.id ? String(rawPreset.id) : null,
            label,
            effortType,
            km,
            durationMin,
            rpe,
            structured: Boolean(normIntervals.enabled),
            intervals: normIntervals,
            notes: String(rawPreset.notes || '').trim()
          }
        });
      });
    }

    // 3. runningLogs
    if (Array.isArray(src.runningLogs)) {
      src.runningLogs.forEach((rawLog) => {
        if (!rawLog || typeof rawLog !== 'object') return;
        const parsedDate = parseYmdDate(rawLog.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        if (dateStr > todayIso) {
          warnings.push(`Sesión de running ignorada por fecha futura (${dateStr} > ${todayIso}).`);
          return;
        }
        const effortType = normalizeRunEffortKey(rawLog.effortType || rawLog.type || 'base');
        const effMeta = getRunEffortMetaSafe(effortType);
        const rawIntervals = (rawLog.intervals && typeof rawLog.intervals === 'object')
          ? Object.assign({}, rawLog.intervals)
          : (Array.isArray(rawLog.blocks) && rawLog.blocks.length > 0
              ? { enabled: true, warmupKm: rawLog.warmupKm ?? 2, cooldownKm: rawLog.cooldownKm ?? 1.5, blocks: rawLog.blocks }
              : { enabled: false });
        if (rawIntervals.blocks && rawIntervals.blocks.length > 0 && rawIntervals.enabled === undefined) {
          rawIntervals.enabled = true;
        }
        const normIntFn = getHelper('normalizeRunIntervals', typeof normalizeRunIntervals !== 'undefined' ? normalizeRunIntervals : null);
        const normIntervals = normIntFn
          ? normIntFn(rawIntervals, effortType)
          : rawIntervals;
        const calc = normIntervals.enabled ? calcRunIntervalsEstimate(normIntervals) : { totalKm: 0, estimatedDurationMin: 0 };
        const km = Number(rawLog.km) > 0 ? Number(Number(rawLog.km).toFixed(2)) : (calc.totalKm || 0);
        const durationMin = Number(rawLog.durationMin) > 0 ? Number(Number(rawLog.durationMin).toFixed(1)) : (calc.estimatedDurationMin || 0);
        const avgBpm = Number(rawLog.avgBpm) > 0 ? Math.round(Number(rawLog.avgBpm)) : null;
        const rpe = (rawLog.rpe !== undefined && rawLog.rpe !== null && rawLog.rpe !== '')
          ? Math.max(1, Math.min(10, Math.round(Number(rawLog.rpe))))
          : null;
        if (km <= 0 && durationMin <= 0 && !normIntervals.enabled) return;

        const blockSum = normIntervals.enabled ? formatRunIntervalsQuick(normIntervals) : '';
        const fmtPaceFn = getHelper('formatRunningPace', typeof formatRunningPace !== 'undefined' ? formatRunningPace : null);
        const paceStr = (km > 0 && durationMin > 0 && fmtPaceFn)
          ? fmtPaceFn(km, durationMin)
          : '';
        previewItems.push({
          uid: nextUid('runningLogs'),
          domain: 'runningLogs',
          domainLabel: DOMAIN_META.runningLogs.label,
          iconId: DOMAIN_META.runningLogs.iconId,
          title: `${dateStr} · ${effMeta.shortLabel} ${km > 0 ? `${km} km` : ''}`.trim(),
          subtitle: [blockSum, durationMin > 0 ? `${Math.round(durationMin)} min` : '', paceStr && paceStr !== '—' ? paceStr : '', avgBpm ? `${avgBpm} bpm` : ''].filter(Boolean).join(' · ') || 'Sesión registrada',
          badges: [effMeta.shortLabel, rpe ? `RPE ${rpe}` : null].filter(Boolean),
          selected: true,
          data: {
            date: dateStr,
            effortType,
            type: effMeta.legacyType || 'Rodaje',
            km,
            durationMin,
            avgBpm,
            rpe,
            notes: String(rawLog.notes || rawLog.note || '').trim(),
            intervals: normIntervals
          }
        });
      });
    }

    // 4. notes
    if (Array.isArray(src.notes)) {
      const existingNoteFolders = collectNoteFolders(refState?.lists?.notas, []);
      src.notes.forEach((rawNote) => {
        if (!rawNote || typeof rawNote !== 'object') return;
        const title = String(rawNote.title || rawNote.name || '').trim();
        if (!title) return;
        const content = String(rawNote.content ?? rawNote.note ?? rawNote.body ?? '').trim();
        const rawSubj = rawNote.subjectId || rawNote.subjectName || rawNote.subject || '';
        const subjMatch = resolveSubjectMatch(rawSubj, refState);
        const folderName = String(rawNote.folder || rawNote.folderName || '').trim();
        const matchedFolder = folderName
          ? existingNoteFolders.find(f => normalizeMatchKey(f.title) === normalizeMatchKey(folderName))
          : null;
        const parsedDate = parseYmdDate(rawNote.date || '');
        const badges = [];
        if (subjMatch.canonical) badges.push(subjMatch.matched ? `Asig: ${subjMatch.canonical}` : `Asig nueva: ${subjMatch.canonical}`);
        if (folderName) badges.push(matchedFolder ? `Carpeta: ${matchedFolder.title}` : `Nueva carpeta: ${folderName}`);

        previewItems.push({
          uid: nextUid('notes'),
          domain: 'notes',
          domainLabel: DOMAIN_META.notes.label,
          iconId: DOMAIN_META.notes.iconId,
          title,
          subtitle: content ? (content.length > 72 ? content.slice(0, 72) + '...' : content) : 'Nota sin cuerpo adicional',
          badges,
          selected: true,
          data: {
            title,
            note: content,
            subject: subjMatch.canonical,
            folder: matchedFolder ? matchedFolder.title : folderName,
            folderId: matchedFolder ? matchedFolder.id : null,
            date: parsedDate ? parsedDate.ymd : null,
            pinned: Boolean(rawNote.pinned),
            children: normalizeSubtasksTree(rawNote.subtasks || rawNote.children)
          }
        });
      });
    }

    // 5. tasks
    if (Array.isArray(src.tasks)) {
      src.tasks.forEach((rawTask) => {
        if (!rawTask || typeof rawTask !== 'object') return;
        const title = String(rawTask.title || rawTask.name || '').trim();
        if (!title) return;
        const targetList = normalizeListTargetKey(rawTask.list) || 'objetivos';
        const parsedDate = parseYmdDate(rawTask.date || rawTask.dueDate || '');
        const rawPriority = normalizeMatchKey(rawTask.priority || '');
        const priority = (rawPriority === 'high' || rawPriority === 'alta') ? 'high' : ((rawPriority === 'low' || rawPriority === 'baja') ? 'low' : 'medium');
        const pinned = Boolean(rawTask.pinned) || priority === 'high';
        const subjMatch = resolveSubjectMatch(rawTask.subjectId || rawTask.subjectName || rawTask.subject || '', refState);
        const subtasks = normalizeSubtasksTree(rawTask.subtasks || rawTask.children || rawTask.items);
        const timeStr = (typeof rawTask.time === 'string' && /^\d{1,2}:\d{2}$/.test(rawTask.time.trim())) ? rawTask.time.trim() : null;
        const badges = [targetList];
        if (parsedDate) badges.push(parsedDate.ymd);
        if (priority === 'high') badges.push('Prioridad alta');
        if (subtasks.length > 0) badges.push(`${subtasks.length} subtareas`);

        previewItems.push({
          uid: nextUid('tasks'),
          domain: 'tasks',
          domainLabel: DOMAIN_META.tasks.label,
          iconId: DOMAIN_META.tasks.iconId,
          title,
          subtitle: [subjMatch.canonical, String(rawTask.note || '').trim()].filter(Boolean).join(' · ') || `Lista ${targetList}`,
          badges,
          selected: true,
          data: {
            list: targetList,
            title,
            note: String(rawTask.note || '').trim(),
            date: parsedDate ? parsedDate.ymd : null,
            time: timeStr,
            priority,
            pinned,
            subject: subjMatch.canonical,
            children: subtasks
          }
        });
      });
    }

    // 6. lists
    if (Array.isArray(src.lists)) {
      src.lists.forEach((rawList) => {
        if (!rawList || typeof rawList !== 'object') return;
        const title = String(rawList.title || rawList.name || '').trim();
        if (!title) return;
        const targetList = normalizeListTargetKey(rawList.list) || 'compras';
        const subjMatch = resolveSubjectMatch(rawList.subjectId || rawList.subjectName || rawList.subject || '', refState);
        const children = normalizeSubtasksTree(rawList.items || rawList.children || rawList.subtasks);
        const parsedDate = parseYmdDate(rawList.date || '');

        previewItems.push({
          uid: nextUid('lists'),
          domain: 'lists',
          domainLabel: DOMAIN_META.lists.label,
          iconId: DOMAIN_META.lists.iconId,
          title,
          subtitle: `${children.length} elementos en ${targetList}`,
          badges: [targetList, `${children.length} ítems`, subjMatch.canonical || null].filter(Boolean),
          selected: true,
          data: {
            list: targetList,
            title,
            note: String(rawList.note || '').trim(),
            date: parsedDate ? parsedDate.ymd : null,
            pinned: Boolean(rawList.pinned),
            subject: subjMatch.canonical,
            children
          }
        });
      });
    }

    // 7. expenses
    if (Array.isArray(src.expenses)) {
      src.expenses.forEach((rawExp) => {
        if (!rawExp || typeof rawExp !== 'object') return;
        const concept = String(rawExp.concept || rawExp.title || '').trim();
        const amount = Number(rawExp.amount);
        if (!concept || !Number.isFinite(amount) || amount <= 0) return;
        const catMatch = resolveFinanceCategoryMatch(rawExp.category || 'Otros', refState);
        const parsedDate = parseYmdDate(rawExp.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        if (dateStr > todayIso) {
          warnings.push(`Gasto "${concept}" ignorado por fecha futura (${dateStr} > ${todayIso}). Usa plannedExpenses para gastos futuros.`);
          return;
        }
        const excludeFromWeeklyLimit = (rawExp.excludeFromWeeklyLimit !== undefined && rawExp.excludeFromWeeklyLimit !== null)
          ? Boolean(rawExp.excludeFromWeeklyLimit)
          : Boolean(catMatch.excludeFromWeeklyByDefault);

        previewItems.push({
          uid: nextUid('expenses'),
          domain: 'expenses',
          domainLabel: DOMAIN_META.expenses.label,
          iconId: DOMAIN_META.expenses.iconId,
          title: `${concept} · ${amount.toFixed(2)} €`,
          subtitle: `${dateStr} · Categoría: ${catMatch.name}`,
          badges: [catMatch.name, excludeFromWeeklyLimit ? 'Puntual (excluido tope)' : 'En tope semanal'],
          selected: true,
          data: {
            concept,
            amount: Number(amount.toFixed(2)),
            category: catMatch.name,
            date: dateStr,
            excludeFromWeeklyLimit
          }
        });
      });
    }

    // 8. plannedExpenses
    if (Array.isArray(src.plannedExpenses)) {
      src.plannedExpenses.forEach((rawPl) => {
        if (!rawPl || typeof rawPl !== 'object') return;
        const title = String(rawPl.title || rawPl.concept || '').trim();
        const amount = Number(rawPl.amount);
        if (!title || !Number.isFinite(amount) || amount <= 0) return;
        const catMatch = resolveFinanceCategoryMatch(rawPl.category || 'Otros', refState);
        const parsedDate = parseYmdDate(rawPl.dueDate || rawPl.date || '');
        const source = ['available', 'piggy', 'goal'].includes(rawPl.source) ? rawPl.source : 'available';

        previewItems.push({
          uid: nextUid('plannedExpenses'),
          domain: 'plannedExpenses',
          domainLabel: DOMAIN_META.plannedExpenses.label,
          iconId: DOMAIN_META.plannedExpenses.iconId,
          title: `${title} · ${amount.toFixed(2)} €`,
          subtitle: `${parsedDate ? `Fecha: ${parsedDate.ymd}` : 'Sin fecha'} · ${catMatch.name}`,
          badges: [catMatch.name, source === 'piggy' ? 'Hucha' : (source === 'goal' ? 'Meta' : 'Disponible')],
          selected: true,
          data: {
            title,
            amount: Number(amount.toFixed(2)),
            dueDate: parsedDate ? parsedDate.ymd : '',
            source,
            category: catMatch.name,
            note: String(rawPl.note || '').trim()
          }
        });
      });
    }

    // 9. incomes
    if (Array.isArray(src.incomes)) {
      src.incomes.forEach((rawInc) => {
        if (!rawInc || typeof rawInc !== 'object') return;
        const amount = Number(rawInc.amount);
        if (!Number.isFinite(amount) || amount <= 0) return;
        const parsedDate = parseYmdDate(rawInc.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        const monthKey = (typeof rawInc.monthKey === 'string' && /^\d{4}-\d{2}$/.test(rawInc.monthKey.trim()))
          ? rawInc.monthKey.trim()
          : dateStr.slice(0, 7);
        const type = rawInc.type === 'base' ? 'base' : 'extra';
        if (type === 'extra' && (dateStr > todayIso || monthKey > todayIso.slice(0, 7))) {
          warnings.push(`Ingreso extra ignorado por fecha futura (${dateStr} > ${todayIso}).`);
          return;
        }
        const concept = String(rawInc.concept || rawInc.title || (type === 'base' ? 'Ingreso base mensual' : 'Ingreso extra')).trim();

        previewItems.push({
          uid: nextUid('incomes'),
          domain: 'incomes',
          domainLabel: DOMAIN_META.incomes.label,
          iconId: DOMAIN_META.incomes.iconId,
          title: `${concept} · +${amount.toFixed(2)} €`,
          subtitle: `Mes ${monthKey} (${type === 'base' ? 'Sueldo / Base' : 'Ingreso extra'})`,
          badges: [monthKey, type === 'base' ? 'Base' : 'Extra'],
          selected: true,
          data: {
            concept,
            amount: Number(amount.toFixed(2)),
            date: dateStr,
            monthKey,
            type
          }
        });
      });
    }

    // 10. biometrics (incluye nutrición kcal / proteinG opcional y estudio)
    if (Array.isArray(src.biometrics)) {
      src.biometrics.forEach((rawBio) => {
        if (!rawBio || typeof rawBio !== 'object') return;
        const parsedDate = parseYmdDate(rawBio.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        if (dateStr > todayIso) {
          warnings.push(`Registro biométrico/nutricional ignorado por fecha futura (${dateStr} > ${todayIso}).`);
          return;
        }
        const weightKg = (rawBio.weightKg !== undefined && rawBio.weightKg !== null && rawBio.weightKg !== '')
          ? Number(rawBio.weightKg)
          : null;
        const cleanWeight = (weightKg !== null && Number.isFinite(weightKg) && weightKg > 0 && weightKg < 400)
          ? Number(weightKg.toFixed(2))
          : null;
        const rawSleep = rawBio.sleep !== undefined ? rawBio.sleep : rawBio.sleepHours;
        const sleepHours = parseTimeSafe(rawSleep);
        const cleanSleep = (sleepHours !== null && sleepHours >= 0 && sleepHours <= 24) ? sleepHours : null;
        const sleepQuality = (rawBio.sleepQuality !== undefined && rawBio.sleepQuality !== null && rawBio.sleepQuality !== '')
          ? Math.max(1, Math.min(5, Math.round(Number(rawBio.sleepQuality))))
          : null;
        const waterL = (rawBio.waterL !== undefined && rawBio.waterL !== null && rawBio.waterL !== '')
          ? Math.max(0, Math.min(15, Number(rawBio.waterL)))
          : null;
        const energy = (rawBio.energy !== undefined && rawBio.energy !== null && rawBio.energy !== '')
          ? Math.max(1, Math.min(5, Math.round(Number(rawBio.energy))))
          : null;
        const rawKcal = rawBio.kcal !== undefined ? rawBio.kcal : rawBio.nutritionKcal;
        const parsedKcal = (rawKcal !== undefined && rawKcal !== null && rawKcal !== '') ? Number(rawKcal) : null;
        const cleanKcal = (parsedKcal !== null && Number.isFinite(parsedKcal) && parsedKcal >= 0)
          ? Math.min(20000, Math.round(parsedKcal))
          : null;
        const rawProt = rawBio.proteinG !== undefined ? rawBio.proteinG : (rawBio.nutritionProt !== undefined ? rawBio.nutritionProt : rawBio.protein);
        const parsedProt = (rawProt !== undefined && rawProt !== null && rawProt !== '') ? Number(rawProt) : null;
        const cleanProteinG = (parsedProt !== null && Number.isFinite(parsedProt) && parsedProt >= 0)
          ? Math.min(600, Math.round(parsedProt))
          : null;
        const rawStudy = rawBio.study !== undefined ? rawBio.study : rawBio.studyHours;
        const studyProvided = rawStudy !== undefined && rawStudy !== null && rawStudy !== '';
        const studyHours = studyProvided ? parseTimeSafe(rawStudy) : null;
        const cleanStudy = (studyHours !== null && Number.isFinite(studyHours) && studyHours >= 0 && studyHours <= 24) ? studyHours : null;
        const subjMatch = resolveSubjectMatch(rawBio.studySubject || rawBio.subject || '', refState);
        const note = String(rawBio.note || '').trim();

        if (cleanWeight === null && cleanSleep === null && sleepQuality === null && waterL === null && energy === null && cleanKcal === null && cleanProteinG === null && cleanStudy === null && !note) {
          return;
        }
        const parts = [];
        if (cleanWeight !== null) parts.push(`${cleanWeight} kg`);
        if (cleanSleep !== null) parts.push(`Sueño ${formatHoursSafe(cleanSleep)}`);
        if (waterL !== null) parts.push(`${waterL} L agua`);
        if (energy !== null) parts.push(`Energía ${energy}/5`);
        if (cleanKcal !== null) parts.push(`${cleanKcal} kcal`);
        if (cleanProteinG !== null) parts.push(`${cleanProteinG}g prot`);
        if (cleanStudy !== null) parts.push(`Estudio ${formatHoursSafe(cleanStudy)}${subjMatch.canonical ? ` (${subjMatch.canonical})` : ''}`);

        previewItems.push({
          uid: nextUid('biometrics'),
          domain: 'biometrics',
          domainLabel: DOMAIN_META.biometrics.label,
          iconId: DOMAIN_META.biometrics.iconId,
          title: `Registro ${dateStr}`,
          subtitle: parts.join(' · ') || note,
          badges: [
            cleanWeight !== null ? 'Peso' : null,
            cleanSleep !== null ? 'Sueño' : null,
            (cleanKcal !== null || cleanProteinG !== null) ? 'Nutrición' : null,
            cleanStudy !== null ? 'Estudio' : null
          ].filter(Boolean),
          selected: true,
          data: {
            date: dateStr,
            weightKg: cleanWeight,
            sleepHours: cleanSleep,
            sleepQuality,
            waterL: waterL !== null ? Number(waterL.toFixed(2)) : null,
            energy,
            kcal: cleanKcal,
            proteinG: cleanProteinG,
            studyHours: cleanStudy,
            studySubject: subjMatch.canonical,
            note
          }
        });
      });
    }

    // 11. customHabits (registros diarios de hábitos personalizados)
    if (Array.isArray(src.customHabits)) {
      src.customHabits.forEach((rawHab) => {
        if (!rawHab || typeof rawHab !== 'object') return;
        const parsedDate = parseYmdDate(rawHab.date || '');
        const dateStr = parsedDate ? parsedDate.ymd : todayIso;
        if (dateStr > todayIso) {
          warnings.push(`Hábito personalizado ignorado por fecha futura (${dateStr} > ${todayIso}).`);
          return;
        }
        const habit = resolveCustomHabitMatch(rawHab.habitId || rawHab.id, rawHab.habitName || rawHab.name, refState);
        if (!habit) {
          warnings.push(`Hábito personalizado no encontrado: "${rawHab.habitName || rawHab.habitId || 'sin nombre'}".`);
          return;
        }
        const dIdx = parsedDate ? ((parsedDate.date.getDay() + 6) % 7) : ((refDate.getDay() + 6) % 7);
        const normVal = normalizeCustomHabitValueForDay(habit, rawHab.value, dIdx);
        if (!normVal.ok) {
          warnings.push(`Valor inválido para hábito "${habit.name}".`);
          return;
        }
        previewItems.push({
          uid: nextUid('customHabits'),
          domain: 'customHabits',
          domainLabel: DOMAIN_META.customHabits.label,
          iconId: DOMAIN_META.customHabits.iconId,
          title: `${habit.name} · ${dateStr}`,
          subtitle: `Valor: ${normVal.display}`,
          badges: [habit.type || 'binary_check', dateStr],
          selected: true,
          data: {
            date: dateStr,
            habitId: habit.id,
            habitName: habit.name,
            value: normVal.value
          }
        });
      });
    }

    // 12. weekGoals (objetivos semanales / goalsTemplate)
    if (Array.isArray(src.weekGoals)) {
      src.weekGoals.forEach((rawGoal) => {
        if (!rawGoal || typeof rawGoal !== 'object') return;
        const optNum = (v) => {
          if (v === undefined || v === null || v === '') return null;
          const n = Number(v);
          return Number.isFinite(n) && n >= 0 ? n : null;
        };
        const fields = {
          gymTarget: optNum(rawGoal.gymTarget ?? rawGoal.gymSessions),
          runKmTarget: optNum(rawGoal.runKmTarget ?? rawGoal.runKm),
          studyHoursTarget: optNum(rawGoal.studyHoursTarget ?? rawGoal.studyHours),
          budgetCap: optNum(rawGoal.budgetCap ?? rawGoal.budgetLimit),
          nutritionKcal: optNum(rawGoal.nutritionKcal ?? rawGoal.kcal),
          nutritionMargin: optNum(rawGoal.nutritionMargin ?? rawGoal.margin),
          nutritionProtTarget: optNum(rawGoal.nutritionProtTarget ?? rawGoal.prot)
        };
        const hasAny = Object.values(fields).some(v => v !== null);
        if (!hasAny) return;
        const parsedDate = parseYmdDate(rawGoal.date || '');
        const weekNum = (rawGoal.weekNum !== undefined && rawGoal.weekNum !== null && Number.isFinite(Number(rawGoal.weekNum)))
          ? Math.max(1, parseInt(rawGoal.weekNum, 10))
          : null;
        const applyToTemplate = Boolean(rawGoal.applyToTemplate);
        const parts = [];
        if (fields.gymTarget !== null) parts.push(`Gym ${fields.gymTarget}`);
        if (fields.runKmTarget !== null) parts.push(`Run ${fields.runKmTarget} km`);
        if (fields.studyHoursTarget !== null) parts.push(`Estudio ${formatHoursSafe(fields.studyHoursTarget)}`);
        if (fields.budgetCap !== null) parts.push(`Tope ${fields.budgetCap.toFixed(2)} €`);
        if (fields.nutritionKcal !== null) parts.push(`${Math.round(fields.nutritionKcal)} kcal`);
        if (fields.nutritionMargin !== null) parts.push(`±${Math.round(fields.nutritionMargin)} kcal`);
        if (fields.nutritionProtTarget !== null) parts.push(`${Math.round(fields.nutritionProtTarget)}g P`);

        const targetLabel = weekNum ? `Semana #${weekNum}` : (parsedDate ? `Semana de ${parsedDate.ymd}` : (applyToTemplate ? 'Plantilla global' : `Semana #${refState?.currentWeek || 1}`));
        previewItems.push({
          uid: nextUid('weekGoals'),
          domain: 'weekGoals',
          domainLabel: DOMAIN_META.weekGoals.label,
          iconId: DOMAIN_META.weekGoals.iconId,
          title: `Metas · ${targetLabel}`,
          subtitle: parts.join(' · '),
          badges: [targetLabel, applyToTemplate ? 'Plantilla' : null].filter(Boolean),
          selected: true,
          data: Object.assign({
            weekNum,
            date: parsedDate ? parsedDate.ymd : null,
            applyToTemplate
          }, fields)
        });
      });
    }

    // 13. fixedPayments (marcar gastos fijos pagados/pendientes)
    if (Array.isArray(src.fixedPayments)) {
      src.fixedPayments.forEach((rawPay) => {
        if (!rawPay || typeof rawPay !== 'object') return;
        const matched = resolveFixedItemMatch(rawPay.id || rawPay.fixedId, rawPay.concept || rawPay.name, refState);
        if (!matched) {
          warnings.push(`Gasto fijo no encontrado: "${rawPay.concept || rawPay.name || rawPay.id || 'sin nombre'}".`);
          return;
        }
        const month = (typeof rawPay.month === 'string' && /^\d{4}-\d{2}$/.test(rawPay.month.trim()))
          ? rawPay.month.trim()
          : todayIso.slice(0, 7);
        const paid = rawPay.paid === undefined ? true : Boolean(rawPay.paid);
        previewItems.push({
          uid: nextUid('fixedPayments'),
          domain: 'fixedPayments',
          domainLabel: DOMAIN_META.fixedPayments.label,
          iconId: DOMAIN_META.fixedPayments.iconId,
          title: `${matched.name} · ${month}`,
          subtitle: `${Number(matched.amount || 0).toFixed(2)} € → ${paid ? 'Pagado' : 'Pendiente'}`,
          badges: [paid ? 'Pagado' : 'Pendiente', month],
          selected: true,
          data: {
            id: matched.id,
            concept: matched.name,
            month,
            paid
          }
        });
      });
    }

    // 14. taskUpdates (completar o reabrir tareas/entregas/subtareas existentes)
    if (Array.isArray(src.taskUpdates)) {
      src.taskUpdates.forEach((rawUpd) => {
        if (!rawUpd || typeof rawUpd !== 'object') return;
        const listHint = normalizeListTargetKey(rawUpd.list || '');
        const match = resolveTaskNodeMatch(rawUpd.id, rawUpd.title || rawUpd.name, listHint, refState);
        if (!match) {
          warnings.push(`Tarea/entrega no encontrada: "${rawUpd.title || rawUpd.name || rawUpd.id || 'sin título'}".`);
          return;
        }
        const done = rawUpd.done === undefined ? true : Boolean(rawUpd.done);
        const subtaskTitle = String(rawUpd.subtaskTitle || '').trim();
        let matchedSubtask = null;
        if (subtaskTitle) {
          const subKey = normalizeMatchKey(subtaskTitle);
          matchedSubtask = findListNodeRecursiveByIdOrTitle(match.node.children, '', subKey);
          if (!matchedSubtask) {
            warnings.push(`Subtarea "${subtaskTitle}" no encontrada dentro de "${match.node.title}".`);
            return;
          }
        }
        const displayTitle = matchedSubtask
          ? `${match.node.title} › ${matchedSubtask.title}`
          : match.node.title;
        previewItems.push({
          uid: nextUid('taskUpdates'),
          domain: 'taskUpdates',
          domainLabel: DOMAIN_META.taskUpdates.label,
          iconId: DOMAIN_META.taskUpdates.iconId,
          title: displayTitle,
          subtitle: `Lista ${match.list} → ${done ? 'Completada' : 'Pendiente'}`,
          badges: [match.list, done ? 'Hecha' : 'Pendiente', matchedSubtask ? 'Subtarea' : null].filter(Boolean),
          selected: true,
          data: {
            list: match.list,
            nodeId: match.node.id,
            title: match.node.title,
            subtaskId: matchedSubtask ? matchedSubtask.id : null,
            subtaskTitle: matchedSubtask ? matchedSubtask.title : null,
            done
          }
        });
      });
    }

    if (previewItems.length === 0) {
      return { ok: false, error: 'El bloque JSON es válido pero no contiene elementos importables.', items: [], domains: [], warnings };
    }

    const domainOrder = {};
    Object.keys(DOMAIN_META).forEach(k => { domainOrder[k] = DOMAIN_META[k].order; });
    const groupedMap = new Map();
    previewItems.forEach(it => {
      if (!groupedMap.has(it.domain)) {
        groupedMap.set(it.domain, {
          domain: it.domain,
          label: it.domainLabel,
          iconId: it.iconId,
          order: domainOrder[it.domain] || 99,
          items: []
        });
      }
      groupedMap.get(it.domain).items.push(it);
    });
    const domains = Array.from(groupedMap.values()).sort((a, b) => a.order - b.order);

    return {
      ok: true,
      schema: AI_BRIDGE_SCHEMA,
      version: AI_BRIDGE_VERSION,
      items: previewItems,
      domains,
      warnings
    };
  }

  // ========================================================
  // 5. APLICADOR ATÓMICO CON pushUndo() Y sanitizeState()
  // ========================================================

  function applyAiBridgeImport(preview, selectedUids = null, targetStateOverride = null, opts = {}) {
    if (!preview || !preview.ok || !Array.isArray(preview.items)) {
      return { ok: false, error: 'No hay vista previa válida para importar.' };
    }
    const selSet = selectedUids instanceof Set
      ? selectedUids
      : (Array.isArray(selectedUids) ? new Set(selectedUids) : null);

    const chosen = preview.items.filter(it => it && (selSet ? selSet.has(it.uid) : it.selected !== false));
    if (chosen.length === 0) {
      return { ok: false, error: 'Selecciona al menos un elemento para importar.' };
    }

    let st = targetStateOverride || (typeof root.state !== 'undefined' ? root.state : (typeof state !== 'undefined' ? state : null));
    if (!st || typeof st !== 'object') {
      return { ok: false, error: 'Estado de la aplicación no disponible.' };
    }

    const pushUndoFn = getHelper('pushUndo', typeof pushUndo !== 'undefined' ? pushUndo : null);
    if (!opts.skipUndo && pushUndoFn) {
      pushUndoFn(`Importar desde IA (${chosen.length} elem.)`);
    }

    if (!Array.isArray(st.workoutCatalog)) st.workoutCatalog = [];
    if (!Array.isArray(st.workoutTemplates)) st.workoutTemplates = [];
    if (!Array.isArray(st.runningTemplates)) st.runningTemplates = [];
    if (!Array.isArray(st.plannedExpenses)) st.plannedExpenses = [];
    if (!st.monthlyIncomes || typeof st.monthlyIncomes !== 'object') st.monthlyIncomes = {};
    if (!st.biometrics || typeof st.biometrics !== 'object') st.biometrics = { targetWeightKg: null, dailyWaterGoalL: 2.5, dailySleepGoalH: 8.0, logs: {} };
    if (!st.biometrics.logs || typeof st.biometrics.logs !== 'object') st.biometrics.logs = {};
    if (!st.lists || typeof st.lists !== 'object') st.lists = { entregas: [], notas: [], compras: [], objetivos: [] };
    ['entregas', 'notas', 'compras', 'objetivos'].forEach(k => {
      if (!Array.isArray(st.lists[k])) st.lists[k] = [];
    });

    const countsByDomain = {};
    let newCatalogExercisesCount = 0;
    const nowTs = Date.now();
    const refDateApply = (opts && opts.refDate instanceof Date) ? opts.refDate : new Date();
    const todayIsoApply = toYmdLocal(refDateApply);
    let idSeq = 1;
    const makeId = (prefix) => `${prefix}_${nowTs.toString(36)}_${idSeq++}_${Math.random().toString(36).slice(2, 5)}`;

    const bumpCount = (dom) => {
      countsByDomain[dom] = (countsByDomain[dom] || 0) + 1;
    };

    chosen.forEach((entry) => {
      const d = entry.data;
      switch (entry.domain) {
        case 'gymRoutines': {
          const tplExercises = d.exercises.map(ex => {
            let catItem = findCatalogExerciseMatch(st.workoutCatalog, ex.exerciseId, ex.name);
            if (!catItem) {
              const prim = Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0 ? [...ex.primaryMuscles] : ['chest'];
              const sec = Array.isArray(ex.secondaryMuscles) ? [...ex.secondaryMuscles] : [];
              const rawNewCat = {
                id: ex.exerciseId || makeId('ex_ai'),
                name: ex.name,
                category: ex.category || inferWorkoutCategoryFromMuscles(prim),
                primaryMuscles: prim,
                secondaryMuscles: sec,
                muscles: [...prim],
                defaultSets: ex.sets || 3,
                targetReps: ex.targetReps || '8-12',
                notes: ex.notes || '',
                lastWeightKg: 0,
                lastReps: 0,
                lastSets: 0,
                lastRpe: null,
                lastPerformedAt: null,
                prWeightKg: 0,
                pr1RM: 0,
                updatedAt: toYmdLocal(new Date())
              };
              const normCatFn = getHelper('normalizeWorkoutCatalogItem', typeof normalizeWorkoutCatalogItem !== 'undefined' ? normalizeWorkoutCatalogItem : null);
              catItem = normCatFn ? normCatFn(rawNewCat) : rawNewCat;
              st.workoutCatalog.push(catItem);
              newCatalogExercisesCount++;
            }
            const tplEx = {
              exerciseId: catItem.id,
              name: catItem.name,
              sets: ex.sets || catItem.defaultSets || 3,
              targetReps: ex.targetReps || catItem.targetReps || '8-12',
              notes: ex.notes || ''
            };
            if (ex.weightKg !== undefined && ex.weightKg !== null) tplEx.weightKg = ex.weightKg;
            if (Array.isArray(ex.weights) && ex.weights.length > 0) tplEx.weights = [...ex.weights];
            if (Array.isArray(ex.setsDetail) && ex.setsDetail.length > 0) {
              tplEx.setsDetail = ex.setsDetail.map(sd => Object.assign({}, sd));
            }
            return tplEx;
          });

          const tplRaw = {
            id: d.id || makeId('tpl_ai'),
            name: d.name,
            gymType: d.gymType || 'Torso',
            notes: d.notes || '',
            exercises: tplExercises,
            createdAt: nowTs,
            updatedAt: nowTs
          };
          const normTplFn = getHelper('normalizeWorkoutTemplateItem', typeof normalizeWorkoutTemplateItem !== 'undefined' ? normalizeWorkoutTemplateItem : null);
          const normTpl = normTplFn ? normTplFn(tplRaw) : tplRaw;
          const existingIdx = d.id
            ? st.workoutTemplates.findIndex(t => t && t.id === d.id)
            : st.workoutTemplates.findIndex(t => t && normalizeMatchKey(t.name) === normalizeMatchKey(normTpl.name));
          if (existingIdx !== -1) {
            normTpl.id = st.workoutTemplates[existingIdx].id;
            normTpl.createdAt = st.workoutTemplates[existingIdx].createdAt || nowTs;
            st.workoutTemplates[existingIdx] = normTpl;
          } else {
            st.workoutTemplates.push(normTpl);
          }
          bumpCount('gymRoutines');
          break;
        }

        case 'gymLogs': {
          if (isHistoricalDateInFuture(d.date, refDateApply)) break;
          const loc = resolveOrCreateWeekAndDayForDate(d.date, st, refDateApply);
          if (!loc || loc.rejected || !loc.week) break;
          const day = loc.week.days[loc.dayIdx];
          if (!day.gym || typeof day.gym !== 'object') {
            day.gym = { sessions: 0 };
          }
          const nextIdx = (Number(day.gym.sessions) || 0) + 1;
          const normCatFn = getHelper('normalizeWorkoutCatalogItem', typeof normalizeWorkoutCatalogItem !== 'undefined' ? normalizeWorkoutCatalogItem : null);

          const sessionExercises = (Array.isArray(d.exercises) ? d.exercises : []).map(ex => {
            let catItem = findCatalogExerciseMatch(st.workoutCatalog, ex.exerciseId, ex.name);
            const exPrim = Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
              ? [...ex.primaryMuscles]
              : (Array.isArray(ex.muscles) ? [...ex.muscles] : []);
            const exSec = Array.isArray(ex.secondaryMuscles) ? [...ex.secondaryMuscles] : [];
            const est1RM = computeEpley1RMSafe(ex.weightKg, ex.reps);
            const effRpe = ex.rpe !== null && ex.rpe !== undefined ? ex.rpe : (d.rpe !== null && d.rpe !== undefined ? d.rpe : null);

            if (!catItem) {
              const finalPrim = exPrim.length > 0 ? exPrim : ['chest'];
              const rawNewCat = {
                id: ex.exerciseId || makeId('ex_ai'),
                name: ex.name,
                category: ex.category || inferWorkoutCategoryFromMuscles(finalPrim),
                primaryMuscles: finalPrim,
                secondaryMuscles: exSec,
                muscles: [...finalPrim],
                defaultSets: ex.sets || 3,
                targetReps: ex.targetReps || String(ex.reps || 8),
                notes: ex.notes || '',
                lastWeightKg: ex.weightKg || 0,
                lastReps: ex.reps || 0,
                lastSets: ex.sets || 0,
                lastRpe: effRpe,
                lastPerformedAt: d.date,
                prWeightKg: ex.weightKg || 0,
                pr1RM: est1RM || 0,
                updatedAt: d.date
              };
              catItem = normCatFn ? normCatFn(rawNewCat) : rawNewCat;
              st.workoutCatalog.push(catItem);
              newCatalogExercisesCount++;
            } else {
              const shouldUpdateRecent = !catItem.lastPerformedAt || d.date >= catItem.lastPerformedAt || (Number(catItem.lastWeightKg) || 0) === 0;
              if (shouldUpdateRecent) {
                catItem.lastWeightKg = ex.weightKg;
                catItem.lastReps = ex.reps;
                catItem.lastSets = ex.sets;
                if (effRpe !== null) catItem.lastRpe = effRpe;
                catItem.lastPerformedAt = d.date;
                catItem.updatedAt = d.date;
              }
              const prevKg = Number(catItem.prWeightKg) || 0;
              const prev1RM = Number(catItem.pr1RM) || 0;
              if (ex.weightKg > prevKg || est1RM > prev1RM) {
                catItem.prWeightKg = Math.max(prevKg, ex.weightKg);
                catItem.pr1RM = Math.max(prev1RM, est1RM);
                catItem.updatedAt = d.date;
              }
            }

            const catPrim = Array.isArray(catItem.primaryMuscles) && catItem.primaryMuscles.length > 0
              ? [...catItem.primaryMuscles]
              : (Array.isArray(catItem.muscles) && catItem.muscles.length > 0 ? [...catItem.muscles] : exPrim);
            const catSec = Array.isArray(catItem.secondaryMuscles) && catItem.secondaryMuscles.length > 0
              ? [...catItem.secondaryMuscles]
              : exSec;

            return {
              exerciseId: catItem.id,
              name: catItem.name,
              sets: Math.max(1, ex.sets || (Array.isArray(ex.setLogs) ? ex.setLogs.length : 1)),
              reps: Math.max(1, parseInt(ex.reps, 10) || 8),
              weightKg: Math.max(0, Number(ex.weightKg) || 0),
              targetReps: ex.targetReps || catItem.targetReps || '8-12',
              notes: ex.notes || '',
              rpe: ex.rpe !== undefined ? ex.rpe : null,
              primaryMuscles: catPrim,
              secondaryMuscles: catSec,
              muscles: [...catPrim],
              setLogs: (Array.isArray(ex.setLogs) ? ex.setLogs : []).map(s => {
                const row = {
                  reps: Math.max(1, parseInt(s.reps, 10) || ex.reps || 8),
                  weightKg: Math.max(0, Number(s.weightKg) || 0),
                  done: s.done === undefined ? true : Boolean(s.done)
                };
                if (s.rpe !== undefined && s.rpe !== null) row.rpe = s.rpe;
                return row;
              })
            };
          });

          day.gym[`s${nextIdx}`] = {
            type: d.gymType || 'Torso',
            custom: '',
            rpe: d.rpe !== undefined ? d.rpe : null,
            notes: d.notes || '',
            exercises: sessionExercises
          };
          day.gym.sessions = nextIdx;
          bumpCount('gymLogs');
          break;
        }

        case 'runningPresets': {
          const tplRaw = {
            id: d.id || makeId('run_tpl_ai'),
            label: d.label,
            effortType: d.effortType,
            km: d.km,
            durationMin: d.durationMin,
            rpe: d.rpe,
            structured: d.structured,
            intervals: d.intervals,
            notes: d.notes,
            updatedAt: new Date().toISOString()
          };
          const normRunTplFn = getHelper('normalizeRunningTemplateItem', typeof normalizeRunningTemplateItem !== 'undefined' ? normalizeRunningTemplateItem : null);
          const normRunTpl = normRunTplFn ? normRunTplFn(tplRaw) : tplRaw;
          if (normRunTpl) {
            const exIdx = d.id
              ? st.runningTemplates.findIndex(t => t && t.id === d.id)
              : st.runningTemplates.findIndex(t => t && normalizeMatchKey(t.label) === normalizeMatchKey(normRunTpl.label));
            if (exIdx !== -1) {
              normRunTpl.id = st.runningTemplates[exIdx].id;
              st.runningTemplates[exIdx] = normRunTpl;
            } else {
              st.runningTemplates.push(normRunTpl);
            }
            bumpCount('runningPresets');
          }
          break;
        }

        case 'runningLogs': {
          if (isHistoricalDateInFuture(d.date, refDateApply)) break;
          const loc = resolveOrCreateWeekAndDayForDate(d.date, st, refDateApply);
          if (!loc || loc.rejected || !loc.week) break;
          const day = loc.week.days[loc.dayIdx];
          if (!day.run || typeof day.run !== 'object') day.run = { sessions: 0, km: 0 };
          const nextIdx = (Number(day.run.sessions) || 0) + 1;
          const sessRaw = {
            type: d.type,
            effortType: d.effortType,
            km: d.km,
            durationMin: d.durationMin,
            avgBpm: d.avgBpm,
            rpe: d.rpe,
            notes: d.notes,
            custom: '',
            intervals: d.intervals
          };
          const normSessFn = getHelper('normalizeRunSession', typeof normalizeRunSession !== 'undefined' ? normalizeRunSession : null);
          day.run[`s${nextIdx}`] = normSessFn
            ? normSessFn(sessRaw, d.type)
            : sessRaw;
          day.run.sessions = nextIdx;
          let sumKm = 0;
          for (let i = 1; i <= nextIdx; i++) {
            const si = day.run[`s${i}`];
            sumKm += Number(si?.km) || (si?.intervals?.enabled ? calcRunIntervalsEstimate(si.intervals).totalKm : 0);
          }
          day.run.km = Number(sumKm.toFixed(2));
          bumpCount('runningLogs');
          break;
        }

        case 'notes': {
          const node = {
            id: makeId('note_ai'),
            title: d.title,
            note: d.note,
            date: d.date,
            pinned: Boolean(d.pinned),
            isContainer: false,
            done: false,
            status: 'pending',
            subject: d.subject || '',
            children: d.children || []
          };
          const assignSubFn = getHelper('assignSubjectToListNode', typeof assignSubjectToListNode !== 'undefined' ? assignSubjectToListNode : null);
          if (assignSubFn && node.subject) {
            assignSubFn(node, node.subject, st, { cascadeChildren: true });
          }
          if (d.folder) {
            let folderNode = findNoteFolderByName(st.lists.notas, d.folder);
            if (!folderNode) {
              folderNode = {
                id: makeId('fld_ai'),
                title: d.folder,
                note: '',
                pinned: false,
                isContainer: true,
                done: false,
                status: 'pending',
                subject: node.subject || '',
                children: []
              };
              if (assignSubFn && folderNode.subject) {
                assignSubFn(folderNode, folderNode.subject, st, { cascadeChildren: false });
              }
              st.lists.notas.push(folderNode);
            }
            if (!Array.isArray(folderNode.children)) folderNode.children = [];
            folderNode.children.push(node);
          } else {
            st.lists.notas.push(node);
          }
          bumpCount('notes');
          break;
        }

        case 'tasks': {
          const listKey = st.lists[d.list] ? d.list : 'objetivos';
          const node = {
            id: makeId('tsk_ai'),
            title: d.title,
            note: d.note || '',
            date: d.date,
            time: d.time,
            priority: d.priority || 'medium',
            pinned: Boolean(d.pinned),
            isContainer: false,
            done: false,
            status: 'pending',
            subject: d.subject || '',
            children: d.children || []
          };
          const assignTaskSubFn = getHelper('assignSubjectToListNode', typeof assignSubjectToListNode !== 'undefined' ? assignSubjectToListNode : null);
          if (assignTaskSubFn && node.subject) {
            assignTaskSubFn(node, node.subject, st, { cascadeChildren: true });
          }
          st.lists[listKey].push(node);
          bumpCount('tasks');
          break;
        }

        case 'lists': {
          const listKey = st.lists[d.list] ? d.list : 'compras';
          const containerNode = {
            id: makeId('lst_ai'),
            title: d.title,
            note: d.note || '',
            date: d.date,
            pinned: Boolean(d.pinned),
            isContainer: true,
            done: false,
            status: 'pending',
            subject: d.subject || '',
            children: d.children || []
          };
          const assignListSubFn = getHelper('assignSubjectToListNode', typeof assignSubjectToListNode !== 'undefined' ? assignSubjectToListNode : null);
          if (assignListSubFn && containerNode.subject) {
            assignListSubFn(containerNode, containerNode.subject, st, { cascadeChildren: true });
          }
          st.lists[listKey].push(containerNode);
          bumpCount('lists');
          break;
        }

        case 'expenses': {
          if (isHistoricalDateInFuture(d.date, refDateApply)) break;
          const loc = resolveOrCreateWeekAndDayForDate(d.date, st, refDateApply);
          if (!loc || loc.rejected || !loc.week) break;
          if (!Array.isArray(loc.week.expenses)) loc.week.expenses = [];
          const tsIso = d.date ? `${d.date}T12:00:00.000Z` : new Date().toISOString();
          loc.week.expenses.push({
            id: makeId('exp_ai'),
            dayIndex: loc.dayIdx,
            amount: d.amount,
            concept: d.concept,
            category: d.category,
            excludeFromWeeklyLimit: Boolean(d.excludeFromWeeklyLimit),
            timestamp: tsIso
          });
          bumpCount('expenses');
          break;
        }

        case 'plannedExpenses': {
          st.plannedExpenses.push({
            id: makeId('pln_ai'),
            title: d.title,
            amount: d.amount,
            dueDate: d.dueDate || '',
            source: d.source || 'available',
            goalId: null,
            category: d.category,
            note: d.note || '',
            status: 'planned',
            createdAt: new Date().toISOString()
          });
          bumpCount('plannedExpenses');
          break;
        }

        case 'incomes': {
          if (d.type !== 'base' && (isHistoricalDateInFuture(d.date, refDateApply) || (d.monthKey && d.monthKey > todayIsoApply.slice(0, 7)))) {
            break;
          }
          const mk = d.monthKey;
          if (!st.monthlyIncomes[mk] || typeof st.monthlyIncomes[mk] !== 'object') {
            st.monthlyIncomes[mk] = {
              base: Number(st.financeSettings?.monthlyIncome) || 0,
              extras: []
            };
          }
          if (d.type === 'base') {
            st.monthlyIncomes[mk].base = d.amount;
          } else {
            if (!Array.isArray(st.monthlyIncomes[mk].extras)) st.monthlyIncomes[mk].extras = [];
            st.monthlyIncomes[mk].extras.push({
              id: makeId('inc_ai'),
              concept: d.concept,
              amount: d.amount,
              date: d.date
            });
          }
          bumpCount('incomes');
          break;
        }

        case 'biometrics': {
          const dk = d.date;
          if (isHistoricalDateInFuture(dk, refDateApply)) break;
          const hasField = (v) => v !== undefined && v !== null;
          const hasBioFields = hasField(d.weightKg) || hasField(d.sleepHours) || hasField(d.sleepQuality) || hasField(d.waterL) || hasField(d.energy) || Boolean(d.note);
          if (hasBioFields) {
            const prev = st.biometrics.logs[dk] && typeof st.biometrics.logs[dk] === 'object'
              ? st.biometrics.logs[dk]
              : { date: dk, weightKg: null, sleepHours: null, sleepQuality: null, waterL: null, energy: null, note: '', updatedAt: 0 };
            if (hasField(d.weightKg)) prev.weightKg = d.weightKg;
            if (hasField(d.sleepHours)) prev.sleepHours = d.sleepHours;
            if (hasField(d.sleepQuality)) prev.sleepQuality = d.sleepQuality;
            if (hasField(d.waterL)) prev.waterL = d.waterL;
            if (hasField(d.energy)) prev.energy = d.energy;
            if (d.note) prev.note = d.note;
            prev.date = dk;
            prev.updatedAt = Date.now();
            st.biometrics.logs[dk] = prev;
            const clearTombFn = getHelper('clearTombstone', typeof clearTombstone !== 'undefined' ? clearTombstone : null);
            if (clearTombFn) clearTombFn(st, 'biometricsLogs', dk);
          }

          if (hasField(d.kcal) || hasField(d.proteinG)) {
            const loc = resolveOrCreateWeekAndDayForDate(dk, st, refDateApply);
            if (loc && !loc.rejected && loc.week && loc.week.days && loc.week.days[loc.dayIdx]) {
              const day = loc.week.days[loc.dayIdx];
              if (hasField(d.kcal)) {
                const roundedKcal = Math.max(0, Math.min(20000, Math.round(Number(d.kcal))));
                day.nutritionKcal = roundedKcal;
                if (roundedKcal > 0) {
                  const nutriGoals = (loc.week.goals && loc.week.goals.nutri) || (st.goalsTemplate && st.goalsTemplate.nutri) || {};
                  const ev = evalNutritionStatusSafe(day.nutritionKcal, nutriGoals.kcal, nutriGoals.phase, nutriGoals.margin);
                  day.nutrition = ev.status === 'pending' ? 'pending' : (ev.score >= 0.8 ? 'success' : 'fail');
                  day.nutritionScore = ev.score;
                } else {
                  day.nutrition = 'pending';
                  day.nutritionScore = 0;
                }
              }
              if (hasField(d.proteinG)) {
                day.nutritionProt = Math.max(0, Math.min(600, Math.round(Number(d.proteinG))));
              }
            }
          }

          if (hasField(d.studyHours)) {
            const loc = resolveOrCreateWeekAndDayForDate(dk, st, refDateApply);
            if (loc && !loc.rejected && loc.week) {
              if (!Array.isArray(loc.week.studyRealHours) || loc.week.studyRealHours.length !== 7) {
                loc.week.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
              }
              const sVal = Number(d.studyHours);
              if (sVal === 0) {
                loc.week.studyRealHours[loc.dayIdx] = 0;
                if (d.studySubject && loc.week.studyBySubject && typeof loc.week.studyBySubject === 'object') {
                  loc.week.studyBySubject[d.studySubject] = 0;
                }
              } else if (sVal > 0) {
                const curH = Number(loc.week.studyRealHours[loc.dayIdx]) || 0;
                loc.week.studyRealHours[loc.dayIdx] = Number((curH + sVal).toFixed(4));
                if (d.studySubject) {
                  if (!loc.week.studyBySubject || typeof loc.week.studyBySubject !== 'object') loc.week.studyBySubject = {};
                  const prevSub = Number(loc.week.studyBySubject[d.studySubject]) || 0;
                  loc.week.studyBySubject[d.studySubject] = Number((prevSub + sVal).toFixed(4));
                }
              }
            }
          }
          bumpCount('biometrics');
          break;
        }

        case 'customHabits': {
          if (isHistoricalDateInFuture(d.date, refDateApply)) break;
          const loc = resolveOrCreateWeekAndDayForDate(d.date, st, refDateApply);
          if (!loc || loc.rejected || !loc.week) break;
          if (!loc.week.customHabitsData || typeof loc.week.customHabitsData !== 'object') {
            loc.week.customHabitsData = {};
          }
          if (!Array.isArray(loc.week.customHabitsData[d.habitId]) || loc.week.customHabitsData[d.habitId].length !== 7) {
            loc.week.customHabitsData[d.habitId] = [null, null, null, null, null, null, null];
          }
          loc.week.customHabitsData[d.habitId][loc.dayIdx] = Array.isArray(d.value)
            ? [...d.value]
            : d.value;
          bumpCount('customHabits');
          break;
        }

        case 'weekGoals': {
          const applyGoalFields = (goalsObj, studyPlanRef) => {
            if (!goalsObj.nutri || typeof goalsObj.nutri !== 'object') {
              goalsObj.nutri = { phase: 'mantenimiento', kcal: 2400, margin: 150, prot: 150, minDays: 6 };
            }
            if (d.gymTarget !== null && d.gymTarget !== undefined) goalsObj.gymSessions = Math.round(d.gymTarget);
            if (d.runKmTarget !== null && d.runKmTarget !== undefined) goalsObj.runKm = Number(d.runKmTarget);
            if (d.nutritionKcal !== null && d.nutritionKcal !== undefined) goalsObj.nutri.kcal = Math.round(d.nutritionKcal);
            if (d.nutritionMargin !== null && d.nutritionMargin !== undefined) goalsObj.nutri.margin = Math.round(d.nutritionMargin);
            if (d.nutritionProtTarget !== null && d.nutritionProtTarget !== undefined) goalsObj.nutri.prot = Math.round(d.nutritionProtTarget);
            if (d.studyHoursTarget !== null && d.studyHoursTarget !== undefined) {
              const targetH = Number(d.studyHoursTarget);
              const baseArr = Array.isArray(studyPlanRef) && studyPlanRef.length === 7 ? studyPlanRef : [3, 3, 3, 3, 3, 0, 0];
              const baseSum = baseArr.reduce((a, b) => a + (Number(b) || 0), 0);
              if (baseSum > 0) {
                const ratio = targetH / baseSum;
                const scaled = baseArr.map(v => Number(((Number(v) || 0) * ratio).toFixed(2)));
                return scaled;
              }
              const perWeekday = Number((targetH / 5).toFixed(2));
              return [perWeekday, perWeekday, perWeekday, perWeekday, perWeekday, 0, 0];
            }
            return null;
          };

          if (d.applyToTemplate) {
            if (!st.goalsTemplate || typeof st.goalsTemplate !== 'object') st.goalsTemplate = {};
            const newTplStudy = applyGoalFields(st.goalsTemplate, st.goalsTemplate.studyHoursDaily);
            if (newTplStudy) st.goalsTemplate.studyHoursDaily = newTplStudy;
            if (d.budgetCap !== null && d.budgetCap !== undefined) {
              if (!st.financeSettings || typeof st.financeSettings !== 'object') st.financeSettings = {};
              st.financeSettings.manualBudget = Number(d.budgetCap);
            }
          }

          let targetWk = null;
          if (!st.weeks || typeof st.weeks !== 'object') st.weeks = {};
          if (d.weekNum !== null && d.weekNum !== undefined) {
            if (!st.weeks[d.weekNum]) st.weeks[d.weekNum] = createWeekFallback(d.weekNum, st);
            targetWk = st.weeks[d.weekNum];
          } else if (d.date) {
            const loc = resolveOrCreateWeekAndDayForDate(d.date, st, refDateApply);
            if (loc && !loc.rejected && loc.week) targetWk = loc.week;
          } else if (!d.applyToTemplate) {
            const curN = Math.max(1, Number(st.currentWeek) || 1);
            if (!st.weeks[curN]) st.weeks[curN] = createWeekFallback(curN, st);
            targetWk = st.weeks[curN];
          }

          if (targetWk) {
            if (!targetWk.goals || typeof targetWk.goals !== 'object') targetWk.goals = {};
            const newWkStudy = applyGoalFields(targetWk.goals, targetWk.studyHoursPlan);
            if (newWkStudy) {
              targetWk.studyHoursPlan = newWkStudy;
              targetWk.goals.studyHoursDaily = [...newWkStudy];
            }
            if (d.budgetCap !== null && d.budgetCap !== undefined) {
              targetWk.budgetLimit = Number(d.budgetCap);
            }
            recalculateWeekNutritionStatuses(targetWk, st);
          }
          bumpCount('weekGoals');
          break;
        }

        case 'fixedPayments': {
          if (!Array.isArray(st.monthlyFixedItems)) st.monthlyFixedItems = [];
          if (!Array.isArray(st.fixedChargeHistory)) st.fixedChargeHistory = [];
          const item = st.monthlyFixedItems.find(x => x && x.id === d.id);
          if (!item) break;
          const targetMonth = d.month || todayIsoApply.slice(0, 7);
          const curMonth = todayIsoApply.slice(0, 7);
          if (targetMonth === curMonth) {
            item.paid = Boolean(d.paid);
            item.lastChargedMonth = d.paid ? targetMonth : null;
          }
          if (d.paid) {
            if (!st.fixedChargeHistory.some(h => h && h.fixedId === item.id && h.month === targetMonth)) {
              st.fixedChargeHistory.push({
                id: `fchg_${targetMonth}_${item.id}`,
                fixedId: item.id,
                name: item.name,
                amount: Number(item.amount) || 0,
                month: targetMonth,
                chargedAt: new Date().toISOString(),
                mode: 'manual',
                category: item.category || 'Otros'
              });
            }
          } else {
            st.fixedChargeHistory = st.fixedChargeHistory.filter(h => !(h && h.fixedId === item.id && h.month === targetMonth));
          }
          bumpCount('fixedPayments');
          break;
        }

        case 'taskUpdates': {
          const listArr = st.lists && Array.isArray(st.lists[d.list]) ? st.lists[d.list] : null;
          if (!listArr) break;
          const parentNode = findListNodeRecursiveByIdOrTitle(listArr, d.nodeId, '');
          if (!parentNode) break;
          const targetNode = d.subtaskId
            ? findListNodeRecursiveByIdOrTitle(parentNode.children, d.subtaskId, '')
            : parentNode;
          if (!targetNode) break;
          targetNode.done = Boolean(d.done);
          targetNode.status = d.done ? 'done' : 'pending';
          targetNode.updatedAt = Date.now();
          bumpCount('taskUpdates');
          break;
        }
      }
    });

    const sanitizeFn = getHelper('sanitizeState', typeof sanitizeState !== 'undefined' ? sanitizeState : null);
    if (sanitizeFn) {
      st = sanitizeFn(st, { refDate: refDateApply });
    }
    if (typeof root.state !== 'undefined' && targetStateOverride === null) {
      root.state = st;
    }

    const summaryParts = Object.entries(countsByDomain).map(([dom, cnt]) => {
      const label = DOMAIN_META[dom] ? DOMAIN_META[dom].label : dom;
      return `${cnt} ${label.toLowerCase()}`;
    });

    return {
      ok: true,
      state: st,
      appliedCount: chosen.length,
      countsByDomain,
      newCatalogExercisesCount,
      summaryText: summaryParts.join(', ')
    };
  }

  // ========================================================
  // 6. VÍA CERO · GOOGLE DOC "Centro de Control · Inbox IA" (OLA 5B)
  // ========================================================

  function getInboxDocHeaderTemplate() {
    return [
      'CENTRO DE CONTROL · INBOX IA',
      '========================================',
      'Pega o guarda debajo bloques JSON con el contrato "cc-ai-bridge" (version: 1).',
      'Centro de Control detecta automaticamente los bloques pendientes al abrir o enfocar la app.',
      'Cada bloque importado se marca como [IMPORTADO · AAAA-MM-DD HH:MM] para evitar duplicados entre dispositivos.',
      '',
      '--- BLOQUES PENDIENTES ---',
      ''
    ].join('\n');
  }

  function getInboxDocUrl(fileId) {
    if (!fileId) return '';
    return `https://docs.google.com/document/d/${encodeURIComponent(fileId)}/edit`;
  }

  function formatStampYmdHm(d = new Date()) {
    const dt = d instanceof Date ? d : new Date(d);
    const ymd = toYmdLocal(dt);
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return `${ymd} ${hh}:${mm}`;
  }

  function getCachedAiInboxFileId() {
    try {
      return typeof localStorage !== 'undefined' ? (localStorage.getItem(INBOX_FILE_ID_LS_KEY) || null) : null;
    } catch (_) {
      return null;
    }
  }

  function setCachedAiInboxFileId(fileId) {
    try {
      if (typeof localStorage === 'undefined') return;
      if (fileId) localStorage.setItem(INBOX_FILE_ID_LS_KEY, String(fileId));
      else localStorage.removeItem(INBOX_FILE_ID_LS_KEY);
    } catch (_) {}
  }

  function clearGdriveAiInboxCache() {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.removeItem(INBOX_FILE_ID_LS_KEY);
      localStorage.removeItem(INBOX_LAST_CHECK_LS_KEY);
    } catch (_) {}
  }

  function getProcessedInboxHashes(stOverride = null) {
    const st = stOverride || (typeof root.state !== 'undefined' ? root.state : (typeof state !== 'undefined' ? state : null));
    const set = new Set();
    if (st && st.aiBridge && Array.isArray(st.aiBridge.processedInboxHashes)) {
      st.aiBridge.processedInboxHashes.forEach(h => { if (h) set.add(String(h)); });
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(INBOX_PROCESSED_HASHES_LS_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr)) arr.forEach(h => { if (h) set.add(String(h)); });
        }
      }
    } catch (_) {}
    return set;
  }

  function rememberProcessedInboxHashes(newHashes = [], stOverride = null) {
    const st = stOverride || (typeof root.state !== 'undefined' ? root.state : (typeof state !== 'undefined' ? state : null));
    const set = getProcessedInboxHashes(st);
    (Array.isArray(newHashes) ? newHashes : []).forEach(h => {
      if (h) set.add(String(h));
    });
    const bounded = Array.from(set).slice(-200);
    if (st && typeof st === 'object') {
      if (!st.aiBridge || typeof st.aiBridge !== 'object') {
        st.aiBridge = { autoImportInbox: false, processedInboxHashes: [] };
      }
      st.aiBridge.processedInboxHashes = bounded;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(INBOX_PROCESSED_HASHES_LS_KEY, JSON.stringify(bounded));
      }
    } catch (_) {}
    return bounded;
  }

  function parseJsonTolerantForDoc(rawCandidate) {
    try {
      return JSON.parse(rawCandidate);
    } catch (_) {
      const normalized = String(rawCandidate || '')
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\u00A0/g, ' ');
      try {
        return JSON.parse(normalized);
      } catch (__) {
        return null;
      }
    }
  }

  function findBalancedJsonSpanAt(str, startIdx) {
    if (str[startIdx] !== '{') return -1;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = startIdx; i < str.length; i++) {
      const ch = str[i];
      if (escaped) { escaped = false; continue; }
      if (ch === '\\' && inString) { escaped = true; continue; }
      if (ch === '"' || ch === '\u201C' || ch === '\u201D') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) return i + 1;
      }
    }
    return -1;
  }

  function findEnclosingMarkdownFence(text, jsonStart, jsonEnd) {
    const before = text.slice(0, jsonStart);
    const openMatch = /(^|\r?\n)([ \t]*```(?:json)?[ \t]*\r?\n)[ \t]*$/i.exec(before);
    if (!openMatch) return { spanStart: jsonStart, spanEnd: jsonEnd, fenced: false };
    const fenceStart = jsonStart - openMatch[2].length;
    const after = text.slice(jsonEnd);
    const closeMatch = /^[ \t]*\r?\n[ \t]*```[ \t]*(?=\r?\n|$)/.exec(after);
    if (!closeMatch) return { spanStart: jsonStart, spanEnd: jsonEnd, fenced: false };
    return {
      spanStart: fenceStart,
      spanEnd: jsonEnd + closeMatch[0].length,
      fenced: true
    };
  }

  function isSpanPrecededByImportedMarker(text, spanStart) {
    const prefix = text.slice(0, spanStart);
    const lines = prefix.split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      return INBOX_IMPORTED_MARKER_RE.test(trimmed);
    }
    return false;
  }

  function extractAiBridgeBlocksFromText(rawText, processedHashesInput = null) {
    const cleanText = String(rawText || '').replace(/^\uFEFF/, '');
    const processedSet = processedHashesInput instanceof Set
      ? processedHashesInput
      : new Set(Array.isArray(processedHashesInput) ? processedHashesInput.map(String) : []);

    const archiveIdx = cleanText.indexOf(INBOX_ARCHIVE_HEADING);
    const blocks = [];
    let cursor = 0;

    while (cursor < cleanText.length) {
      const openIdx = cleanText.indexOf('{', cursor);
      if (openIdx === -1) break;
      const closeEnd = findBalancedJsonSpanAt(cleanText, openIdx);
      if (closeEnd === -1) {
        cursor = openIdx + 1;
        continue;
      }
      const candidate = cleanText.slice(openIdx, closeEnd);
      const parsed = parseJsonTolerantForDoc(candidate);
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        parsed.schema === AI_BRIDGE_SCHEMA &&
        Number(parsed.version) === AI_BRIDGE_VERSION &&
        parsed.items &&
        typeof parsed.items === 'object' &&
        !Array.isArray(parsed.items)
      ) {
        const fenceInfo = findEnclosingMarkdownFence(cleanText, openIdx, closeEnd);
        const canonicalStr = JSON.stringify(parsed);
        const hash = hashStringFnv1a(canonicalStr);
        const explicitId = (typeof parsed.id === 'string' && parsed.id.trim())
          ? parsed.id.trim()
          : ((typeof parsed.blockId === 'string' && parsed.blockId.trim()) ? parsed.blockId.trim() : null);
        const blockKey = explicitId ? `id:${explicitId}` : `h:${hash}`;
        const inArchive = archiveIdx !== -1 && fenceInfo.spanStart > archiveIdx;
        const isMarkedInDoc = inArchive || isSpanPrecededByImportedMarker(cleanText, fenceInfo.spanStart);
        const isKnownHash = processedSet.has(blockKey) || processedSet.has(hash) || processedSet.has(`h:${hash}`);
        blocks.push({
          blockKey,
          hash,
          explicitId,
          payload: parsed,
          rawJson: candidate,
          jsonStart: openIdx,
          jsonEnd: closeEnd,
          spanStart: fenceInfo.spanStart,
          spanEnd: fenceInfo.spanEnd,
          fenced: fenceInfo.fenced,
          isMarkedInDoc,
          isKnownHash,
          alreadyImported: isMarkedInDoc || isKnownHash
        });
        cursor = Math.max(closeEnd, fenceInfo.spanEnd);
      } else {
        cursor = openIdx + 1;
      }
    }

    const pendingBlocks = blocks.filter(b => !b.alreadyImported);
    const importedBlocks = blocks.filter(b => b.alreadyImported);
    return {
      cleanText,
      blocks,
      pendingBlocks,
      importedBlocks,
      totalCount: blocks.length,
      pendingCount: pendingBlocks.length,
      ignoredCount: importedBlocks.length
    };
  }

  function buildPreviewFromInboxBlocks(pendingBlocks = [], refStateOverride = null) {
    const validBlocks = Array.isArray(pendingBlocks) ? pendingBlocks : [];
    const allItems = [];
    const warnings = [];
    const activeBlocks = [];

    validBlocks.forEach((blk, idx) => {
      const parsed = parseAiBridgePayload(blk.payload, refStateOverride);
      if (parsed && parsed.ok && Array.isArray(parsed.items) && parsed.items.length > 0) {
        activeBlocks.push(blk);
        parsed.items.forEach(it => {
          allItems.push(Object.assign({}, it, {
            uid: `blk${idx}_${it.uid}`,
            blockKey: blk.blockKey,
            blockHash: blk.hash
          }));
        });
        if (Array.isArray(parsed.warnings)) warnings.push(...parsed.warnings);
      }
    });

    if (allItems.length === 0) {
      return {
        ok: false,
        source: 'inbox_doc',
        error: 'No hay elementos importables pendientes en Inbox IA.',
        items: [],
        domains: [],
        warnings,
        blocks: [],
        batchSignature: ''
      };
    }

    const domainOrder = {};
    Object.keys(DOMAIN_META).forEach(k => { domainOrder[k] = DOMAIN_META[k].order; });
    const groupedMap = new Map();
    allItems.forEach(it => {
      if (!groupedMap.has(it.domain)) {
        groupedMap.set(it.domain, {
          domain: it.domain,
          label: it.domainLabel,
          iconId: it.iconId,
          order: domainOrder[it.domain] || 99,
          items: []
        });
      }
      groupedMap.get(it.domain).items.push(it);
    });
    const domains = Array.from(groupedMap.values()).sort((a, b) => a.order - b.order);
    const batchSignature = hashStringFnv1a(activeBlocks.map(b => b.blockKey).join('|'));

    return {
      ok: true,
      schema: AI_BRIDGE_SCHEMA,
      version: AI_BRIDGE_VERSION,
      source: 'inbox_doc',
      items: allItems,
      domains,
      warnings,
      blocks: activeBlocks,
      batchSignature
    };
  }

  function markAiInboxBlocksImported(rawText, blocksToMark = [], nowDate = new Date()) {
    let text = String(rawText || '').replace(/^\uFEFF/, '');
    const list = (Array.isArray(blocksToMark) ? blocksToMark : [])
      .filter(b => b && Number.isFinite(b.spanStart))
      .slice()
      .sort((a, b) => b.spanStart - a.spanStart);

    const stamp = formatStampYmdHm(nowDate);
    list.forEach(b => {
      if (isSpanPrecededByImportedMarker(text, b.spanStart)) return;
      const needsLeadingNewline = b.spanStart > 0 && text[b.spanStart - 1] !== '\n';
      const marker = `${needsLeadingNewline ? '\n' : ''}[IMPORTADO · ${stamp} · #${b.hash}]\n`;
      text = text.slice(0, b.spanStart) + marker + text.slice(b.spanStart);
    });
    return text;
  }

  async function findGdriveAiInboxFileId(token, forceRefresh = false) {
    if (!token) return null;
    try {
      const cachedId = getCachedAiInboxFileId();
      if (cachedId && !forceRefresh) return cachedId;
      const q = encodeURIComponent(`name = '${GOOGLE_DRIVE_INBOX_DOC_NAME}' and mimeType = '${GOOGLE_DRIVE_DOC_MIME}' and trashed = false`);
      const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && Array.isArray(data.files) && data.files.length > 0) {
        const fid = data.files[0].id;
        setCachedAiInboxFileId(fid);
        return fid;
      }
      setCachedAiInboxFileId(null);
      return null;
    } catch (err) {
      console.warn('[AI-Bridge] No se pudo localizar Inbox IA en Drive:', err?.message || err);
      return null;
    }
  }

  async function createGdriveAiInboxDoc(token) {
    if (!token) return { success: false, reason: 'no_token' };
    try {
      const metadata = {
        name: GOOGLE_DRIVE_INBOX_DOC_NAME,
        mimeType: GOOGLE_DRIVE_DOC_MIME
      };
      const initialContent = getInboxDocHeaderTemplate();
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([initialContent], { type: 'text/plain; charset=utf-8' }));

      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form
      });
      if (!res.ok) {
        console.warn(`[AI-Bridge] Falló creación de ${GOOGLE_DRIVE_INBOX_DOC_NAME} (HTTP ${res.status}).`);
        return { success: false, reason: `http_${res.status}` };
      }
      const created = await res.json();
      const newId = created && created.id ? created.id : null;
      if (newId) setCachedAiInboxFileId(newId);
      return {
        success: Boolean(newId),
        action: 'created',
        fileId: newId,
        url: created?.webViewLink || getInboxDocUrl(newId)
      };
    } catch (err) {
      console.warn('[AI-Bridge] Error creando Google Doc Inbox IA:', err?.message || err);
      return { success: false, error: err?.message || String(err) };
    }
  }

  async function ensureGdriveAiInboxDoc(token, opts = {}) {
    if (!token) return { success: false, reason: 'no_token' };
    const existingId = await findGdriveAiInboxFileId(token, opts.forceRefresh !== false);
    if (existingId) {
      return {
        success: true,
        action: 'existing',
        fileId: existingId,
        url: getInboxDocUrl(existingId)
      };
    }
    return createGdriveAiInboxDoc(token);
  }

  async function readGdriveAiInboxText(token, fileId) {
    if (!token || !fileId) return { ok: false, reason: 'missing_params' };
    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=text/plain`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 404) {
        setCachedAiInboxFileId(null);
        return { ok: false, notFound: true, status: 404 };
      }
      if (!res.ok) {
        console.warn(`[AI-Bridge] Falló lectura de Inbox IA (HTTP ${res.status}).`);
        return { ok: false, status: res.status, reason: `http_${res.status}` };
      }
      const text = await res.text();
      return { ok: true, text: String(text || '').replace(/^\uFEFF/, '') };
    } catch (err) {
      console.warn('[AI-Bridge] Error leyendo Google Doc Inbox IA:', err?.message || err);
      return { ok: false, error: err?.message || String(err) };
    }
  }

  async function writeGdriveAiInboxText(token, fileId, text) {
    if (!token || !fileId) return { ok: false, reason: 'missing_params' };
    try {
      const res = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'text/plain; charset=utf-8'
        },
        body: String(text || '')
      });
      if (!res.ok) {
        console.warn(`[AI-Bridge] Falló actualización de Inbox IA en Drive (HTTP ${res.status}). Se conserva hash local para evitar duplicados.`);
        return { ok: false, status: res.status, reason: `http_${res.status}` };
      }
      return { ok: true, fileId };
    } catch (err) {
      console.warn('[AI-Bridge] Error escribiendo marcado en Inbox IA:', err?.message || err);
      return { ok: false, error: err?.message || String(err) };
    }
  }

  async function checkGdriveAiInbox(token, stOverride = null, opts = {}) {
    if (!token) return { ok: false, skipped: true, reason: 'no_token' };
    const nowMs = Date.now();
    const cooldownMs = Number.isFinite(Number(opts.cooldownMs)) ? Number(opts.cooldownMs) : INBOX_CHECK_COOLDOWN_MS;
    if (opts.respectCooldown) {
      try {
        const lastTs = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(INBOX_LAST_CHECK_LS_KEY) || '0') : 0;
        if (lastTs > 0 && (nowMs - lastTs) < cooldownMs) {
          return { ok: true, skipped: true, reason: 'cooldown', nextCheckInMs: cooldownMs - (nowMs - lastTs) };
        }
      } catch (_) {}
    }

    let fileId = getCachedAiInboxFileId();
    if (!fileId && opts.allowDiscovery) {
      fileId = await findGdriveAiInboxFileId(token, true);
    }
    if (!fileId) {
      return { ok: true, status: 'not_created', pendingCount: 0 };
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(INBOX_LAST_CHECK_LS_KEY, String(nowMs));
      }
    } catch (_) {}

    let readRes = await readGdriveAiInboxText(token, fileId);
    if (!readRes.ok && readRes.notFound) {
      fileId = await findGdriveAiInboxFileId(token, true);
      if (!fileId) return { ok: true, status: 'not_created', pendingCount: 0 };
      readRes = await readGdriveAiInboxText(token, fileId);
    }
    if (!readRes.ok) {
      return { ok: false, status: 'error', reason: readRes.reason || readRes.error || 'read_failed' };
    }

    const processedSet = getProcessedInboxHashes(stOverride);
    const extracted = extractAiBridgeBlocksFromText(readRes.text, processedSet);
    if (extracted.pendingBlocks.length === 0) {
      return {
        ok: true,
        status: 'empty',
        fileId,
        url: getInboxDocUrl(fileId),
        rawText: extracted.cleanText,
        totalBlocks: extracted.totalCount,
        ignoredCount: extracted.ignoredCount,
        pendingCount: 0,
        pendingBlocks: [],
        preview: null
      };
    }

    const preview = buildPreviewFromInboxBlocks(extracted.pendingBlocks, stOverride);
    if (!preview.ok) {
      return {
        ok: true,
        status: 'empty',
        fileId,
        url: getInboxDocUrl(fileId),
        rawText: extracted.cleanText,
        totalBlocks: extracted.totalCount,
        ignoredCount: extracted.ignoredCount,
        pendingCount: 0,
        pendingBlocks: [],
        preview: null
      };
    }

    return {
      ok: true,
      status: 'pending',
      fileId,
      url: getInboxDocUrl(fileId),
      rawText: extracted.cleanText,
      totalBlocks: extracted.totalCount,
      ignoredCount: extracted.ignoredCount,
      pendingBlocks: preview.blocks,
      pendingCount: preview.items.length,
      preview,
      batchSignature: preview.batchSignature
    };
  }

  async function completeAiInboxImport(batch, selectedUids = null, token = null, stOverride = null, opts = {}) {
    if (!batch || !batch.preview || !batch.preview.ok) {
      return { ok: false, error: 'No hay bloque pendiente válido de Inbox IA.' };
    }
    const selSet = selectedUids instanceof Set
      ? selectedUids
      : (Array.isArray(selectedUids) ? new Set(selectedUids) : null);

    const chosenItems = batch.preview.items.filter(it => it && (selSet ? selSet.has(it.uid) : it.selected !== false));
    if (chosenItems.length === 0) {
      return { ok: false, error: 'Selecciona al menos un elemento para importar.' };
    }

    const importResult = applyAiBridgeImport(batch.preview, selSet, stOverride, opts);
    if (!importResult || !importResult.ok) {
      return { ok: false, error: (importResult && importResult.error) || 'Error aplicando importación.' };
    }

    const processedBlockKeys = new Set(chosenItems.map(it => it.blockKey).filter(Boolean));
    const blocksToMark = (Array.isArray(batch.pendingBlocks) ? batch.pendingBlocks : (batch.preview.blocks || []))
      .filter(b => processedBlockKeys.size === 0 || processedBlockKeys.has(b.blockKey));

    const hashesToRemember = [];
    blocksToMark.forEach(b => {
      if (b.blockKey) hashesToRemember.push(b.blockKey);
      if (b.hash) hashesToRemember.push(b.hash);
    });
    rememberProcessedInboxHashes(hashesToRemember, importResult.state);

    let docUpdated = false;
    let docUpdateError = null;
    if (token && batch.fileId && blocksToMark.length > 0) {
      const updatedText = markAiInboxBlocksImported(batch.rawText || '', blocksToMark, opts.nowDate || new Date());
      const writeRes = await writeGdriveAiInboxText(token, batch.fileId, updatedText);
      docUpdated = Boolean(writeRes && writeRes.ok);
      if (!docUpdated) {
        docUpdateError = (writeRes && (writeRes.reason || writeRes.error)) || 'patch_failed';
      }
    }

    return {
      ok: true,
      importResult,
      markedBlocksCount: blocksToMark.length,
      processedHashes: hashesToRemember,
      docUpdated,
      docUpdateError
    };
  }

  const AiBridge = {
    SCHEMA: AI_BRIDGE_SCHEMA,
    VERSION: AI_BRIDGE_VERSION,
    BRIEFING_FILENAME: GOOGLE_DRIVE_BRIEFING_FILENAME,
    INBOX_DOC_NAME: GOOGLE_DRIVE_INBOX_DOC_NAME,
    INBOX_DOC_MIME: GOOGLE_DRIVE_DOC_MIME,
    INBOX_CHECK_COOLDOWN_MS,
    DOMAIN_META,
    normalizeMatchKey,
    normalizeMuscleKey,
    normalizeMuscleArray,
    inferWorkoutCategoryFromMuscles,
    normalizeRunEffortKey,
    resolveOrCreateWeekAndDayForDate,
    generateAiBriefingMarkdown,
    findGdriveBriefingFileId,
    syncAiBriefingToGdrive,
    extractAiBridgeJson,
    parseAiBridgePayload,
    applyAiBridgeImport,
    getInboxDocHeaderTemplate,
    getInboxDocUrl,
    getCachedAiInboxFileId,
    setCachedAiInboxFileId,
    clearGdriveAiInboxCache,
    getProcessedInboxHashes,
    rememberProcessedInboxHashes,
    extractAiBridgeBlocksFromText,
    buildPreviewFromInboxBlocks,
    markAiInboxBlocksImported,
    findGdriveAiInboxFileId,
    createGdriveAiInboxDoc,
    ensureGdriveAiInboxDoc,
    readGdriveAiInboxText,
    writeGdriveAiInboxText,
    checkGdriveAiInbox,
    completeAiInboxImport
  };

  root.AiBridge = AiBridge;
  if (typeof globalThis !== 'undefined') globalThis.AiBridge = AiBridge;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
