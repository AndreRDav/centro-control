// CENTRO DE CONTROL - PERSISTENCE & STATE MODULE
// Auto-save, Google Drive Sync, Local Storage, DEFAULT_STATE & Migrations
'use strict';


      function escapeHtml(str) {
        if (str == null) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      const APP_VERSION = '3.1.5';

      // Fuente única pura de calendario local (sin derivas UTC ni DST)
      function toLocalIsoDate(d) {
        const dt = d instanceof Date ? d : new Date(d);
        if (isNaN(dt.getTime())) return '';
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      }

      function getTodayLocalIso(refDate = null) {
        return toLocalIsoDate(refDate instanceof Date ? refDate : new Date());
      }

      function parseLocalIsoDate(dateStr) {
        if (typeof dateStr !== 'string') return null;
        const clean = dateStr.trim().slice(0, 10);
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
        if (!m) return null;
        const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
        const dt = new Date(y, mo - 1, d, 0, 0, 0, 0);
        if (dt.getFullYear() !== y || dt.getMonth() !== (mo - 1) || dt.getDate() !== d) return null;
        return { ymd: clean, y, m: mo, d, date: dt };
      }

      function isFutureHistoricalIsoDate(dateStr, refDate = null) {
        const parsed = parseLocalIsoDate(dateStr);
        if (!parsed) return false;
        const todayIso = getTodayLocalIso(refDate);
        return Boolean(todayIso && parsed.ymd > todayIso);
      }

      function extractHistoricalExpenseIsoDate(exp) {
        if (!exp || typeof exp !== 'object') return null;
        if (typeof exp.date === 'string') {
          const p = parseLocalIsoDate(exp.date);
          if (p) return p.ymd;
        }
        if (exp.timestamp !== undefined && exp.timestamp !== null && exp.timestamp !== '') {
          if (typeof exp.timestamp === 'string') {
            const trimmed = exp.timestamp.trim();
            const isoPrefix = parseLocalIsoDate(trimmed.slice(0, 10));
            const dt = new Date(trimmed);
            if (!isNaN(dt.getTime())) {
              // Para cadenas tipo YYYY-MM-DDT12:00:00.000Z usar toLocalIsoDate mantiene la fecha real local sin deriva
              return toLocalIsoDate(dt);
            }
            if (isoPrefix) return isoPrefix.ymd;
          } else if (typeof exp.timestamp === 'number' && Number.isFinite(exp.timestamp)) {
            const dt = new Date(exp.timestamp);
            if (!isNaN(dt.getTime())) return toLocalIsoDate(dt);
          }
        }
        return null;
      }

      function addDaysToIsoDate(isoStr, daysDelta) {
        const p = parseLocalIsoDate(isoStr);
        if (!p) return toLocalIsoDate(new Date());
        const utcMs = Date.UTC(p.y, p.m - 1, p.d + (Number(daysDelta) || 0));
        const u = new Date(utcMs);
        return `${u.getUTCFullYear()}-${String(u.getUTCMonth() + 1).padStart(2, '0')}-${String(u.getUTCDate()).padStart(2, '0')}`;
      }

      function getMondayIsoOf(isoStr) {
        const p = parseLocalIsoDate(isoStr);
        if (!p) {
          const n = new Date();
          return getMondayIsoOf(toLocalIsoDate(n));
        }
        const dayOffset = (p.date.getDay() + 6) % 7;
        return addDaysToIsoDate(p.ymd, -dayOffset);
      }

      function getWeekMondayIso(weekNum, refState = null) {
        const st = refState || (typeof state !== 'undefined' ? state : {});
        const baseStr = (st && typeof st.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.startDate.trim()))
          ? st.startDate.trim()
          : toLocalIsoDate(new Date());
        const firstMondayIso = getMondayIsoOf(baseStr);
        const wk = Math.max(1, parseInt(weekNum, 10) || 1);
        return addDaysToIsoDate(firstMondayIso, (wk - 1) * 7);
      }

      function getWeekDayIsoCanonical(weekNum, dIdx = 0, refState = null) {
        const mondayIso = getWeekMondayIso(weekNum, refState);
        return addDaysToIsoDate(mondayIso, Number(dIdx) || 0);
      }
      const STORAGE_KEY = 'CENTRO_CONTROL_STATE';
      const CC_BOOT_PREFS_KEY = 'cc_boot_prefs';
      const CC_IDB_NAME = 'CentroControlDB';
      const CC_IDB_VERSION = 1;
      const CC_IDB_STORE = 'app_state';
      let _ccDbPromise = null;
      let _ccDbInstance = null;
      let _lastSyncSnapshotCache = null;

      function openCCDatabase() {
        if (_ccDbInstance) return Promise.resolve(_ccDbInstance);
        if (_ccDbPromise) return _ccDbPromise;
        _ccDbPromise = new Promise((resolve, reject) => {
          if (typeof window === 'undefined' || !('indexedDB' in window)) {
            _ccDbPromise = null;
            return reject(new Error('IndexedDB no soportado'));
          }
          const req = window.indexedDB.open(CC_IDB_NAME, CC_IDB_VERSION);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(CC_IDB_STORE)) {
              db.createObjectStore(CC_IDB_STORE);
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            _ccDbInstance = db;
            db.onclose = () => { _ccDbInstance = null; _ccDbPromise = null; };
            db.onversionchange = () => {
              try { db.close(); } catch (_) {}
              _ccDbInstance = null;
              _ccDbPromise = null;
            };
            resolve(db);
          };
          req.onerror = () => {
            _ccDbPromise = null;
            reject(req.error);
          };
        });
        return _ccDbPromise;
      }

      async function idbGet(key) {
        try {
          const db = await openCCDatabase();
          return new Promise((resolve, reject) => {
            const tx = db.transaction(CC_IDB_STORE, 'readonly');
            const store = tx.objectStore(CC_IDB_STORE);
            const req = store.get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
          });
        } catch (_) {
          return null;
        }
      }

      async function idbSet(key, value) {
        try {
          const db = await openCCDatabase();
          return new Promise((resolve, reject) => {
            const tx = db.transaction(CC_IDB_STORE, 'readwrite');
            const store = tx.objectStore(CC_IDB_STORE);
            const req = store.put(value, key);
            req.onsuccess = () => resolve(true);
            req.onerror = () => reject(req.error);
          });
        } catch (_) {
          return false;
        }
      }

      async function idbDelete(key) {
        try {
          const db = await openCCDatabase();
          return new Promise((resolve, reject) => {
            const tx = db.transaction(CC_IDB_STORE, 'readwrite');
            const store = tx.objectStore(CC_IDB_STORE);
            const req = store.delete(key);
            req.onsuccess = () => resolve(true);
            req.onerror = () => reject(req.error);
          });
        } catch (_) {
          return false;
        }
      }

      function saveBootPreferences(st) {
        try {
          if (typeof localStorage === 'undefined' || !st) return;
          const prefs = {
            theme: st.theme || 'dark',
            themePalette: st.themePalette || 'blue_red',
            activeTab: st.activeTab || 1,
            updatedAt: st.updatedAt || Date.now()
          };
          localStorage.setItem(CC_BOOT_PREFS_KEY, JSON.stringify(prefs));
        } catch (_) {}
      }

      function loadBootPreferences() {
        try {
          if (typeof localStorage === 'undefined') return null;
          const raw = localStorage.getItem(CC_BOOT_PREFS_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch (_) {
          return null;
        }
      }
      const DAYS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];
      const DAY_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
      const GYM_TYPES = ['Pierna', 'Torso', 'Empuje', 'Tirón', 'Fullbody', 'Core/Movilidad', 'Personalizado...'];
      const RUN_TYPES = ['Rodaje', 'Series', 'Tirada Larga', 'Tempo', 'Fartlek', 'Cross', 'Recuperación', 'Personalizado...'];

      const RUNNING_EFFORT_TYPES = [
        { key: 'easy', label: 'Suave / Regenerativo', shortLabel: 'Suave', zone: 'aerobic', legacyType: 'Recuperación' },
        { key: 'base', label: 'Aeróbico / Base', shortLabel: 'Base', zone: 'aerobic', legacyType: 'Rodaje' },
        { key: 'long', label: 'Tirada larga', shortLabel: 'Tirada', zone: 'aerobic', legacyType: 'Tirada Larga' },
        { key: 'tempo', label: 'Tempo / Umbral', shortLabel: 'Tempo', zone: 'quality', legacyType: 'Tempo' },
        { key: 'fartlek', label: 'Fartlek / Cambios', shortLabel: 'Fartlek', zone: 'quality', legacyType: 'Fartlek' },
        { key: 'intervals', label: 'Series / Intervalos', shortLabel: 'Series', zone: 'quality', legacyType: 'Series' },
        { key: 'race', label: 'Competición / Cross', shortLabel: 'Competición', zone: 'quality', legacyType: 'Cross' }
      ];
      const RUNNING_EFFORT_MAP = RUNNING_EFFORT_TYPES.reduce((acc, item) => {
        acc[item.key] = item;
        return acc;
      }, {});
      const RUNNING_PRESETS = [
        {
          id: 'run_preset_6x600',
          label: 'Series pista 6×600m',
          effortType: 'intervals',
          rpe: 8,
          structured: true,
          intervals: {
            enabled: true, warmupKm: 2, cooldownKm: 1.5, manualKmOverride: false,
            reps: 6, mode: 'distance', distanceM: 600, repTimeSec: 180, targetPace: '3:55', restSec: 90,
            blocks: [{ id: 'blk_1', kind: 'intervals', reps: 6, mode: 'distance', distanceM: 600, repTimeSec: 180, targetPace: '3:55', restSec: 90 }]
          }
        },
        {
          id: 'run_preset_5x1k',
          label: 'Series 5×1km',
          effortType: 'intervals',
          rpe: 8,
          structured: true,
          intervals: {
            enabled: true, warmupKm: 2, cooldownKm: 1.5, manualKmOverride: false,
            reps: 5, mode: 'distance', distanceM: 1000, repTimeSec: 250, targetPace: '4:10', restSec: 120,
            blocks: [{ id: 'blk_1', kind: 'intervals', reps: 5, mode: 'distance', distanceM: 1000, repTimeSec: 250, targetPace: '4:10', restSec: 120 }]
          }
        },
        {
          id: 'run_preset_tempo25',
          label: "Tempo 25'",
          effortType: 'tempo',
          rpe: 7,
          structured: true,
          intervals: {
            enabled: true, warmupKm: 1.5, cooldownKm: 1, manualKmOverride: false,
            reps: 1, mode: 'time', distanceM: 5000, repTimeSec: 1500, targetPace: '4:30', restSec: 0,
            blocks: [{ id: 'blk_1', kind: 'steady', reps: 1, mode: 'time', distanceM: 5000, repTimeSec: 1500, targetPace: '4:30', restSec: 0 }]
          }
        },
        {
          id: 'run_preset_easy6',
          label: 'Rodaje suave 6 km',
          effortType: 'easy',
          rpe: 4,
          structured: false,
          km: 6,
          durationMin: 34,
          intervals: { enabled: false }
        }
      ];

      const ALL_MUSCLE_GROUPS = [
        { id: 'chest', label: 'Pectoral / Pecho', iconId: 'shield', desc: 'Presión pectoral, flexiones, press con mancuerna o barra.' },
        { id: 'delts', label: 'Hombros / Deltoides', iconId: 'target', desc: 'Elevaciones laterales, press militar, pájaros.' },
        { id: 'biceps', label: 'Bíceps', iconId: 'dumbbell', desc: 'Curl con barra, dominadas supinas, curl martillo.' },
        { id: 'triceps', label: 'Tríceps', iconId: 'zap', desc: 'Fondos, press francés, extensiones en polea.' },
        { id: 'forearms', label: 'Antebrazos', iconId: 'activity', desc: 'Paseo del granjero, agarre de barra, flexión de muñeca.' },
        { id: 'abs', label: 'Abdomen / Core', iconId: 'layers', desc: 'Planchas, elevaciones de piernas, rueda abdominal.' },
        { id: 'obliques', label: 'Oblicuos / Serratos', iconId: 'activity', desc: 'Giros rusos, plancha lateral, leñador en polea.' },
        { id: 'lats', label: 'Dorsal / Espalda Alta', iconId: 'dumbbell', desc: 'Dominadas, remo con barra, jalón al pecho.' },
        { id: 'traps', label: 'Trapecio', iconId: 'shield', desc: 'Encogimientos con mancuernas, remo al mentón.' },
        { id: 'lower_back', label: 'Lumbar / Espalda Baja', iconId: 'activity', desc: 'Hiperextensiones, peso muerto rumano, bird-dog.' },
        { id: 'glutes', label: 'Glúteos', iconId: 'flame', desc: 'Hip thrust, sentadilla profunda, zancadas búlgaras.' },
        { id: 'quads', label: 'Cuádriceps', iconId: 'run', desc: 'Sentadilla, prensa de piernas, extensiones de cuádriceps.' },
        { id: 'hams', label: 'Isquiotibiales', iconId: 'run', desc: 'Curl femoral, peso muerto rumano, buenos días.' },
        { id: 'calves', label: 'Gemelos / Sóleo', iconId: 'footsteps', desc: 'Elevación de talones de pie y sentado, carrera de impacto.' }
      ];

      const ACCENT_PALETTES = {
        // --- GRUPO 1: ALTO CONTRASTE ---
        blue_red: {
          id: 'blue_red',
          name: 'Azul Ultramar & Bermellón',
          category: 'high_contrast',
          dot1: '#1D4ED8',
          dot2: '#D93829',
          light: {
            bg: '#F4F7FB',
            panel: '#FFFFFF',
            subpanel: '#EEF3F9',
            input: '#FFFFFF',
            theme900: '#0F172A',
            theme700: '#1D4ED8',
            theme500: '#3B82F6',
            theme100: 'rgba(29, 78, 216, 0.10)',
            themeBorder: 'rgba(29, 78, 216, 0.22)',
            accent: '#D93829',
            accentHover: '#B91C1C',
            accentSoft: 'rgba(217, 56, 41, 0.12)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#D93829',
            negativeBg: 'rgba(217, 56, 41, 0.12)',
            negativeBorder: 'rgba(217, 56, 41, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#070B14',
            panel: 'rgba(13, 20, 36, 0.90)',
            subpanel: 'rgba(8, 14, 28, 0.85)',
            input: '#080F1E',
            theme900: '#0B152B',
            theme700: '#2563EB',
            theme500: '#60A5FA',
            theme100: 'rgba(59, 130, 246, 0.16)',
            themeBorder: 'rgba(59, 130, 246, 0.32)',
            accent: '#EF4444',
            accentHover: '#DC2626',
            accentSoft: 'rgba(239, 68, 68, 0.20)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.18)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#F59E0B',
            warningBg: 'rgba(245, 158, 11, 0.18)',
            warningBorder: 'rgba(245, 158, 11, 0.40)'
          }
        },
        blue_yellow: {
          id: 'blue_yellow',
          name: 'Azul Cobalto & Amarillo Sol',
          category: 'high_contrast',
          dot1: '#1E40AF',
          dot2: '#EAB308',
          light: {
            bg: '#F6F8FC',
            panel: '#FFFFFF',
            subpanel: '#EDF2F9',
            input: '#FFFFFF',
            theme900: '#0A2540',
            theme700: '#1E40AF',
            theme500: '#3B82F6',
            theme100: 'rgba(30, 64, 175, 0.10)',
            themeBorder: 'rgba(30, 64, 175, 0.22)',
            accent: '#D97706',
            accentHover: '#B45309',
            accentSoft: 'rgba(217, 119, 6, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#DC2626',
            negativeBg: 'rgba(220, 38, 38, 0.12)',
            negativeBorder: 'rgba(220, 38, 38, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.14)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#060E1A',
            panel: 'rgba(10, 24, 44, 0.90)',
            subpanel: 'rgba(6, 17, 32, 0.85)',
            input: '#061222',
            theme900: '#081D38',
            theme700: '#2563EB',
            theme500: '#60A5FA',
            theme100: 'rgba(37, 99, 235, 0.18)',
            themeBorder: 'rgba(59, 130, 246, 0.32)',
            accent: '#FACC15',
            accentHover: '#EAB308',
            accentSoft: 'rgba(250, 204, 21, 0.20)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.18)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#FACC15',
            warningBg: 'rgba(250, 204, 21, 0.20)',
            warningBorder: 'rgba(250, 204, 21, 0.40)'
          }
        },
        red_green: {
          id: 'red_green',
          name: 'Rojo Burdeos & Verde Bosque',
          category: 'high_contrast',
          dot1: '#991B1B',
          dot2: '#059669',
          light: {
            bg: '#FDF7F7',
            panel: '#FFFFFF',
            subpanel: '#FAECEC',
            input: '#FFFFFF',
            theme900: '#450A0A',
            theme700: '#991B1B',
            theme500: '#DC2626',
            theme100: 'rgba(153, 27, 27, 0.10)',
            themeBorder: 'rgba(153, 27, 27, 0.24)',
            accent: '#059669',
            accentHover: '#047857',
            accentSoft: 'rgba(5, 150, 105, 0.14)',
            // Roles Semánticos Corregidos: el verde es positivo, el burdeos es negativo
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.14)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#991B1B',
            negativeBg: 'rgba(153, 27, 27, 0.12)',
            negativeBorder: 'rgba(153, 27, 27, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#120606',
            panel: 'rgba(32, 12, 12, 0.92)',
            subpanel: 'rgba(22, 8, 8, 0.88)',
            input: '#1A0808',
            theme900: '#2A0808',
            theme700: '#DC2626',
            theme500: '#F87171',
            theme100: 'rgba(220, 38, 38, 0.18)',
            themeBorder: 'rgba(239, 68, 68, 0.32)',
            accent: '#10B981',
            accentHover: '#059669',
            accentSoft: 'rgba(16, 185, 129, 0.20)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.20)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.20)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#F59E0B',
            warningBg: 'rgba(245, 158, 11, 0.18)',
            warningBorder: 'rgba(245, 158, 11, 0.40)'
          }
        },
        navy_crimson: {
          id: 'navy_crimson',
          name: 'Azul Noche & Rojo Infierno',
          category: 'high_contrast',
          dot1: '#1E293B',
          dot2: '#EF4444',
          light: {
            bg: '#F6F8FB',
            panel: '#FFFFFF',
            subpanel: '#EDF1F7',
            input: '#FFFFFF',
            theme900: '#0F172A',
            theme700: '#1E293B',
            theme500: '#475569',
            theme100: 'rgba(30, 41, 59, 0.10)',
            themeBorder: 'rgba(30, 41, 59, 0.24)',
            accent: '#DC2626',
            accentHover: '#B91C1C',
            accentSoft: 'rgba(220, 38, 38, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#DC2626',
            negativeBg: 'rgba(220, 38, 38, 0.12)',
            negativeBorder: 'rgba(220, 38, 38, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#0A0D17',
            panel: 'rgba(18, 24, 42, 0.92)',
            subpanel: 'rgba(12, 16, 29, 0.88)',
            input: '#0F1424',
            theme900: '#111827',
            theme700: '#334155',
            theme500: '#94A3B8',
            theme100: 'rgba(71, 85, 105, 0.20)',
            themeBorder: 'rgba(148, 163, 184, 0.35)',
            accent: '#EF4444',
            accentHover: '#DC2626',
            accentSoft: 'rgba(239, 68, 68, 0.22)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.20)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#F59E0B',
            warningBg: 'rgba(245, 158, 11, 0.18)',
            warningBorder: 'rgba(245, 158, 11, 0.40)'
          }
        },
        purple_amber: {
          id: 'purple_amber',
          name: 'Amatista & Mandarina',
          category: 'high_contrast',
          dot1: '#6D28D9',
          dot2: '#EA580C',
          light: {
            bg: '#FCF7FF',
            panel: '#FFFFFF',
            subpanel: '#F4EAFC',
            input: '#FFFFFF',
            theme900: '#2E1065',
            theme700: '#6D28D9',
            theme500: '#8B5CF6',
            theme100: 'rgba(109, 40, 217, 0.10)',
            themeBorder: 'rgba(109, 40, 217, 0.24)',
            accent: '#EA580C',
            accentHover: '#C2410C',
            accentSoft: 'rgba(234, 88, 12, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#DC2626',
            negativeBg: 'rgba(220, 38, 38, 0.12)',
            negativeBorder: 'rgba(220, 38, 38, 0.35)',
            warning: '#EA580C',
            warningBg: 'rgba(234, 88, 12, 0.14)',
            warningBorder: 'rgba(234, 88, 12, 0.35)'
          },
          dark: {
            bg: '#0F071A',
            panel: 'rgba(30, 14, 52, 0.92)',
            subpanel: 'rgba(20, 9, 36, 0.88)',
            input: '#170B2B',
            theme900: '#1F0B38',
            theme700: '#7C3AED',
            theme500: '#C4B5FD',
            theme100: 'rgba(124, 58, 237, 0.20)',
            themeBorder: 'rgba(196, 181, 253, 0.35)',
            accent: '#FB923C',
            accentHover: '#F97316',
            accentSoft: 'rgba(251, 146, 60, 0.22)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.20)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#FB923C',
            warningBg: 'rgba(251, 146, 60, 0.20)',
            warningBorder: 'rgba(251, 146, 60, 0.40)'
          }
        },
        emerald_plum: {
          id: 'emerald_plum',
          name: 'Esmeralda & Ciruela',
          category: 'high_contrast',
          dot1: '#047857',
          dot2: '#9D174D',
          light: {
            bg: '#F3FAF6',
            panel: '#FFFFFF',
            subpanel: '#E8F6EE',
            input: '#FFFFFF',
            theme900: '#064E3B',
            theme700: '#047857',
            theme500: '#10B981',
            theme100: 'rgba(4, 120, 87, 0.10)',
            themeBorder: 'rgba(4, 120, 87, 0.24)',
            accent: '#9D174D',
            accentHover: '#831843',
            accentSoft: 'rgba(157, 23, 77, 0.14)',
            positive: '#047857',
            positiveBg: 'rgba(4, 120, 87, 0.12)',
            positiveBorder: 'rgba(4, 120, 87, 0.35)',
            negative: '#9D174D',
            negativeBg: 'rgba(157, 23, 77, 0.14)',
            negativeBorder: 'rgba(157, 23, 77, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#05140D',
            panel: 'rgba(10, 36, 24, 0.92)',
            subpanel: 'rgba(6, 24, 16, 0.88)',
            input: '#071A11',
            theme900: '#064E3B',
            theme700: '#10B981',
            theme500: '#6EE7B7',
            theme100: 'rgba(16, 185, 129, 0.18)',
            themeBorder: 'rgba(16, 185, 129, 0.35)',
            accent: '#F472B6',
            accentHover: '#EC4899',
            accentSoft: 'rgba(244, 114, 182, 0.22)',
            positive: '#34D399',
            positiveBg: 'rgba(52, 211, 153, 0.20)',
            positiveBorder: 'rgba(52, 211, 153, 0.40)',
            negative: '#F472B6',
            negativeBg: 'rgba(244, 114, 182, 0.20)',
            negativeBorder: 'rgba(244, 114, 182, 0.40)',
            warning: '#FBBF24',
            warningBg: 'rgba(251, 191, 36, 0.18)',
            warningBorder: 'rgba(251, 191, 36, 0.40)'
          }
        },

        // --- GRUPO 2: CONTRASTE SUAVE / EDITORIAL ---
        green_red: {
          id: 'green_red',
          name: 'Verde Salvia & Terracota',
          category: 'soft_contrast',
          dot1: '#1B4332',
          dot2: '#C84B31',
          light: {
            bg: '#F5F9F6',
            panel: '#FFFFFF',
            subpanel: '#ECF4EE',
            input: '#FFFFFF',
            theme900: '#0F291E',
            theme700: '#1B4332',
            theme500: '#2D6A4F',
            theme100: 'rgba(27, 67, 50, 0.10)',
            themeBorder: 'rgba(27, 67, 50, 0.24)',
            accent: '#C84B31',
            accentHover: '#B03A22',
            accentSoft: 'rgba(200, 75, 49, 0.14)',
            positive: '#2D6A4F',
            positiveBg: 'rgba(45, 106, 79, 0.12)',
            positiveBorder: 'rgba(45, 106, 79, 0.35)',
            negative: '#C84B31',
            negativeBg: 'rgba(200, 75, 49, 0.14)',
            negativeBorder: 'rgba(200, 75, 49, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#06110B',
            panel: 'rgba(14, 32, 22, 0.92)',
            subpanel: 'rgba(9, 22, 15, 0.88)',
            input: '#091810',
            theme900: '#0D271C',
            theme700: '#1B4D36',
            theme500: '#52B788',
            theme100: 'rgba(45, 106, 79, 0.20)',
            themeBorder: 'rgba(82, 183, 136, 0.35)',
            accent: '#F87171',
            accentHover: '#EF4444',
            accentSoft: 'rgba(248, 113, 113, 0.22)',
            positive: '#52B788',
            positiveBg: 'rgba(82, 183, 136, 0.20)',
            positiveBorder: 'rgba(82, 183, 136, 0.40)',
            negative: '#F87171',
            negativeBg: 'rgba(248, 113, 113, 0.20)',
            negativeBorder: 'rgba(248, 113, 113, 0.40)',
            warning: '#FBBF24',
            warningBg: 'rgba(251, 191, 36, 0.18)',
            warningBorder: 'rgba(251, 191, 36, 0.40)'
          }
        },
        orange_yellow: {
          id: 'orange_yellow',
          name: 'Terracota & Amarillo Cálido',
          category: 'soft_contrast',
          dot1: '#C2410C',
          dot2: '#D97706',
          light: {
            bg: '#FDFAF6',
            panel: '#FFFFFF',
            subpanel: '#F9F0E6',
            input: '#FFFFFF',
            theme900: '#431407',
            theme700: '#C2410C',
            theme500: '#F97316',
            theme100: 'rgba(194, 65, 12, 0.10)',
            themeBorder: 'rgba(194, 65, 12, 0.24)',
            accent: '#D97706',
            accentHover: '#B45309',
            accentSoft: 'rgba(217, 119, 6, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#C2410C',
            negativeBg: 'rgba(194, 65, 12, 0.12)',
            negativeBorder: 'rgba(194, 65, 12, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.14)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#140803',
            panel: 'rgba(34, 18, 10, 0.92)',
            subpanel: 'rgba(24, 12, 6, 0.88)',
            input: '#1A0B04',
            theme900: '#2E0E04',
            theme700: '#EA580C',
            theme500: '#FDBA74',
            theme100: 'rgba(234, 88, 12, 0.18)',
            themeBorder: 'rgba(249, 115, 22, 0.32)',
            accent: '#FBBF24',
            accentHover: '#F59E0B',
            accentSoft: 'rgba(251, 191, 36, 0.22)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#F87171',
            negativeBg: 'rgba(248, 113, 113, 0.20)',
            negativeBorder: 'rgba(248, 113, 113, 0.40)',
            warning: '#FBBF24',
            warningBg: 'rgba(251, 191, 36, 0.20)',
            warningBorder: 'rgba(251, 191, 36, 0.40)'
          }
        },
        petrol_coral: {
          id: 'petrol_coral',
          name: 'Azul Petróleo & Coral Suave',
          category: 'soft_contrast',
          dot1: '#0E7490',
          dot2: '#FB7185',
          light: {
            bg: '#F2F8F9',
            panel: '#FFFFFF',
            subpanel: '#E5F1F3',
            input: '#FFFFFF',
            theme900: '#155E75',
            theme700: '#0E7490',
            theme500: '#06B6D4',
            theme100: 'rgba(14, 116, 144, 0.10)',
            themeBorder: 'rgba(14, 116, 144, 0.24)',
            accent: '#E11D48',
            accentHover: '#BE123C',
            accentSoft: 'rgba(225, 29, 72, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#E11D48',
            negativeBg: 'rgba(225, 29, 72, 0.14)',
            negativeBorder: 'rgba(225, 29, 72, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#041014',
            panel: 'rgba(8, 28, 36, 0.92)',
            subpanel: 'rgba(5, 20, 26, 0.88)',
            input: '#07171E',
            theme900: '#083344',
            theme700: '#0891B2',
            theme500: '#67E8F9',
            theme100: 'rgba(8, 145, 178, 0.18)',
            themeBorder: 'rgba(8, 145, 178, 0.35)',
            accent: '#FB7185',
            accentHover: '#F43F5E',
            accentSoft: 'rgba(251, 113, 133, 0.22)',
            positive: '#34D399',
            positiveBg: 'rgba(52, 211, 153, 0.20)',
            positiveBorder: 'rgba(52, 211, 153, 0.40)',
            negative: '#FB7185',
            negativeBg: 'rgba(251, 113, 133, 0.20)',
            negativeBorder: 'rgba(251, 113, 133, 0.40)',
            warning: '#FBBF24',
            warningBg: 'rgba(251, 191, 36, 0.18)',
            warningBorder: 'rgba(251, 191, 36, 0.40)'
          }
        },
        charcoal_blue: {
          id: 'charcoal_blue',
          name: 'Monocromo Grafito & Azul Eléctrico',
          category: 'soft_contrast',
          dot1: '#27272A',
          dot2: '#2563EB',
          light: {
            bg: '#F7F7F8',
            panel: '#FFFFFF',
            subpanel: '#EDEDF0',
            input: '#FFFFFF',
            theme900: '#09090B',
            theme700: '#27272A',
            theme500: '#52525B',
            theme100: 'rgba(39, 39, 42, 0.10)',
            themeBorder: 'rgba(39, 39, 42, 0.24)',
            accent: '#2563EB',
            accentHover: '#1D4ED8',
            accentSoft: 'rgba(37, 99, 235, 0.14)',
            positive: '#059669',
            positiveBg: 'rgba(5, 150, 105, 0.12)',
            positiveBorder: 'rgba(5, 150, 105, 0.35)',
            negative: '#DC2626',
            negativeBg: 'rgba(220, 38, 38, 0.12)',
            negativeBorder: 'rgba(220, 38, 38, 0.35)',
            warning: '#D97706',
            warningBg: 'rgba(217, 119, 6, 0.12)',
            warningBorder: 'rgba(217, 119, 6, 0.35)'
          },
          dark: {
            bg: '#09090B',
            panel: 'rgba(24, 24, 27, 0.92)',
            subpanel: 'rgba(16, 16, 18, 0.90)',
            input: '#121214',
            theme900: '#18181B',
            theme700: '#3F3F46',
            theme500: '#A1A1AA',
            theme100: 'rgba(82, 82, 91, 0.20)',
            themeBorder: 'rgba(161, 161, 170, 0.35)',
            accent: '#3B82F6',
            accentHover: '#2563EB',
            accentSoft: 'rgba(59, 130, 246, 0.22)',
            positive: '#10B981',
            positiveBg: 'rgba(16, 185, 129, 0.18)',
            positiveBorder: 'rgba(16, 185, 129, 0.40)',
            negative: '#EF4444',
            negativeBg: 'rgba(239, 68, 68, 0.20)',
            negativeBorder: 'rgba(239, 68, 68, 0.40)',
            warning: '#F59E0B',
            warningBg: 'rgba(245, 158, 11, 0.18)',
            warningBorder: 'rgba(245, 158, 11, 0.40)'
          }
        }
      };

      function computeRelativeLuminance(hex) {
        if (!hex || typeof hex !== 'string') return 0;
        const clean = hex.replace('#', '').trim();
        const full = clean.length === 3
          ? clean.split('').map(c => c + c).join('')
          : clean;
        if (full.length !== 6) return 0;
        const r = parseInt(full.slice(0, 2), 16) / 255;
        const g = parseInt(full.slice(2, 4), 16) / 255;
        const b = parseInt(full.slice(4, 6), 16) / 255;
        const toLin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      }

      function getBestForegroundColor(bgHex) {
        const lum = computeRelativeLuminance(bgHex);
        const contrastWhite = (1.0 + 0.05) / (lum + 0.05);
        const contrastDark = (lum + 0.05) / (0.009 + 0.05); // #090d16
        return (contrastDark > contrastWhite && contrastDark >= 4.5) ? '#090d16' : '#ffffff';
      }

      function applyAccentPalette(paletteKey) {
        // Migración de paletas legacy a las nuevas claves
        const legacyMap = {
          emerald: 'green_red',
          sapphire: 'blue_red',
          crimson: 'navy_crimson',
          amber: 'orange_yellow',
          amethyst: 'purple_amber',
          nordic: 'blue_yellow'
        };
        const resolvedKey = legacyMap[paletteKey] || paletteKey;
        const key = ACCENT_PALETTES[resolvedKey] ? resolvedKey : 'blue_red';
        const pal = ACCENT_PALETTES[key];
        const isDark = (typeof state !== 'undefined' && state?.theme) ? (state.theme === 'dark') : document.documentElement.classList.contains('dark');
        const colors = isDark ? pal.dark : pal.light;

        const root = document.documentElement;
        const mainFg = getBestForegroundColor(colors.theme700);
        const accentFg = getBestForegroundColor(colors.accent);

        // Inyección de Variables Globales del Motor Bicolor + Escala de 4 Superficies
        root.style.setProperty('--theme-bg', colors.bg);
        root.style.setProperty('--theme-panel', colors.panel);
        root.style.setProperty('--theme-subpanel', colors.subpanel);
        root.style.setProperty('--theme-input', colors.input);
        root.style.setProperty('--surface-0', colors.bg);
        root.style.setProperty('--surface-1', colors.panel);
        root.style.setProperty('--surface-2', colors.subpanel);
        root.style.setProperty('--surface-3', isDark ? 'rgba(13, 21, 38, 0.96)' : 'rgba(255, 253, 249, 0.97)');
        root.style.setProperty('--theme-900', colors.theme900);
        root.style.setProperty('--theme-700', colors.theme700);
        root.style.setProperty('--theme-main', colors.theme700);
        root.style.setProperty('--theme-main-fg', mainFg);
        root.style.setProperty('--theme-500', colors.theme500);
        root.style.setProperty('--theme-100', colors.theme100);
        root.style.setProperty('--theme-soft', colors.theme100);
        root.style.setProperty('--theme-border', colors.themeBorder);
        root.style.setProperty('--theme-border-soft', isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(180, 160, 140, 0.35)');
        root.style.setProperty('--theme-accent', colors.accent);
        root.style.setProperty('--theme-accent-fg', accentFg);
        root.style.setProperty('--theme-accent-hover', colors.accentHover);
        root.style.setProperty('--theme-accent-soft', colors.accentSoft);

        // Tokens Semánticos Universales (Éxito / Fallo / Advertencia)
        const pos = colors.positive || colors.theme700;
        const posBg = colors.positiveBg || colors.theme100;
        const posBorder = colors.positiveBorder || colors.themeBorder;
        const neg = colors.negative || colors.accent;
        const negBg = colors.negativeBg || colors.accentSoft;
        const negBorder = colors.negativeBorder || colors.accent;
        const warn = colors.warning || '#D97706';
        const warnBg = colors.warningBg || 'rgba(217, 119, 6, 0.14)';
        const warnBorder = colors.warningBorder || 'rgba(217, 119, 6, 0.35)';

        root.style.setProperty('--theme-positive', pos);
        root.style.setProperty('--theme-positive-bg', posBg);
        root.style.setProperty('--theme-positive-border', posBorder);
        root.style.setProperty('--theme-negative', neg);
        root.style.setProperty('--theme-negative-bg', negBg);
        root.style.setProperty('--theme-negative-border', negBorder);
        root.style.setProperty('--theme-warning', warn);
        root.style.setProperty('--theme-warning-bg', warnBg);
        root.style.setProperty('--theme-warning-border', warnBorder);

        // Retrocompatibilidad con selectores y botones existentes
        root.style.setProperty('--color-accent-green', pos);
        root.style.setProperty('--color-accent-green-hover', colors.theme500);
        root.style.setProperty('--color-accent-green-bg', posBg);

        const dot1 = document.getElementById('palettePickerActiveDot');
        const dot2 = document.getElementById('palettePickerActiveDot2');
        const nameEl = document.getElementById('palettePickerActiveName');
        if (dot1) dot1.style.backgroundColor = isDark ? pal.dark.theme700 : pal.light.theme700;
        if (dot2) dot2.style.backgroundColor = isDark ? pal.dark.accent : pal.light.accent;
        if (nameEl) nameEl.textContent = pal.name.split(' ')[0];

        if (typeof document !== 'undefined') {
          const metaTheme = document.querySelector('meta[name="theme-color"]');
          if (metaTheme && colors.bg) metaTheme.content = colors.bg;
        }
        if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.syncStatusBar === 'function') {
          window.PlatformBridge.syncStatusBar(isDark ? 'dark' : 'light', colors.bg);
        }

        // Asegurar contraste óptimo de texto según la luminosidad del color de acento
        const closeWeekBtn = document.getElementById('headerCloseWeekBtn');
        if (closeWeekBtn) {
          closeWeekBtn.style.color = accentFg;
        }

        // 1. Logo dinámico en la cabecera de la aplicación (Plano: fondo un color y logo el otro de la paleta con máximo contraste)
        const headerLogo = document.getElementById('appHeaderLogo');
        if (headerLogo) {
          const bgCol = colors.theme700;
          headerLogo.style.background = bgCol;
          headerLogo.style.boxShadow = `0 3px 10px ${colors.themeBorder || 'rgba(0,0,0,0.2)'}`;

          // Calcular contraste relativo
          const getLuminance = (hex) => {
            const h = (hex || '#000000').replace('#', '');
            const r = parseInt(h.substring(0, 2), 16) || 0;
            const g = parseInt(h.substring(2, 4), 16) || 0;
            const b = parseInt(h.substring(4, 6), 16) || 0;
            return ((r * 299) + (g * 587) + (b * 114)) / 1000;
          };
          const bgLum = getLuminance(bgCol);
          const accentLum = getLuminance(colors.accent);
          const contrastDiff = Math.abs(bgLum - accentLum);

          // Si el color de acento contrasta fuertemente con el fondo (diff >= 90), usar el acento de la paleta.
          // De lo contrario, usar blanco puro para fondo oscuro o negro puro para fondo claro garantizando legibilidad total.
          let iconColor = (contrastDiff >= 90) ? colors.accent : (bgLum < 128 ? '#ffffff' : '#0a0a0c');

          headerLogo.innerHTML = `
            <svg class="w-5 h-5 drop-shadow-xs" viewBox="0 0 24 24" fill="${iconColor}">
              <polygon points="13 2 4 14 11 14 9 22 20 10 13 10 13 2"></polygon>
            </svg>
          `;
        }

        // 2. Favicon e icono de pestaña dinámicos según paleta activa (SVG Data URI en estilo plano y alto contraste)
        try {
          const bgCol = colors.theme700;
          const getLum = (hex) => {
            const h = (hex || '#000000').replace('#', '');
            const r = parseInt(h.substring(0, 2), 16) || 0;
            const g = parseInt(h.substring(2, 4), 16) || 0;
            const b = parseInt(h.substring(4, 6), 16) || 0;
            return ((r * 299) + (g * 587) + (b * 114)) / 1000;
          };
          const bgLum = getLum(bgCol);
          const accentLum = getLum(colors.accent);
          const contrastDiff = Math.abs(bgLum - accentLum);
          const iconColor = (contrastDiff >= 90) ? colors.accent : (bgLum < 128 ? '#ffffff' : '#0a0a0c');

          const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${bgCol}"/><polygon points="35 6 16 34 31 34 27 58 48 26 33 26 35 6" fill="${iconColor}"/></svg>`;
          const iconUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgIcon)}`;
          
          let favEl = document.getElementById('favicon');
          if (!favEl) {
            favEl = document.createElement('link');
            favEl.id = 'favicon';
            favEl.rel = 'icon';
            document.head.appendChild(favEl);
          }
          favEl.type = 'image/svg+xml';
          favEl.href = iconUri;

          const appleTouch = document.querySelector('link[rel="apple-touch-icon"]');
          if (appleTouch) appleTouch.href = iconUri;
        } catch (e) {
          console.warn('No se pudo actualizar el favicon dinámico:', e);
        }
      }

      // ==========================================
      // BIBLIOTECA DE ICONOS VECTORIALES SVG CURADA
      // ==========================================
      const SVG_ICON_LIBRARY = {
        // --- 1. FITNESS & DEPORTE ---
        'dumbbell': { name: 'Pesas / Gym', cat: 'fitness', tags: 'pesas gym fitness entrenamiento fuerza gimnasio musculacion', svg: '<path d="M6 5v14M18 5v14M6 12h12M3 8v8M21 8v8"/>' },
        'run': { name: 'Running / Carrera', cat: 'fitness', tags: 'correr run running cardio trotar sprint zapatilla km maraton', svg: '<circle cx="17" cy="4" r="2"/><path d="M15 8h-3l-2.5 4.5 3 2.5v5"/><path d="m9 13.5-3 3.5v4"/><path d="M11 8 8 5 4 7"/>' },
        'bike': { name: 'Bicicleta / Ciclo', cat: 'fitness', tags: 'bici bicicleta ciclismo spinning cardio ruta paseo', svg: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm-3 11.5L9 11l3-5 4 4h3M5.5 17.5l4-6.5"/>' },
        'waves': { name: 'Natación / Surf', cat: 'fitness', tags: 'nadar natacion olas mar piscina surf agua', svg: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>' },
        'shield': { name: 'Escudo / Disciplina', cat: 'fitness', tags: 'escudo defensa artes marciales seguridad proteccion disciplina constancia autocontrol', svg: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' },
        'medal': { name: 'Medalla / Logro', cat: 'fitness', tags: 'medalla premio victoria podio honor merito record', svg: '<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><circle cx="12" cy="17" r="5"/>' },
        'flame': { name: 'Fuego / Calorías', cat: 'fitness', tags: 'fuego calorias quema energia intensidad racha', svg: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>' },
        'heart': { name: 'Corazón / Cardio', cat: 'fitness', tags: 'corazon cardio salud pulso vida esfuerzo', svg: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>' },
        'activity': { name: 'Pulso / Actividad', cat: 'fitness', tags: 'pulso actividad frecuencia cardio electrocardiograma', svg: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>' },
        'target': { name: 'Diana / Puntería', cat: 'fitness', tags: 'diana objetivo meta foco punteria reto acierto', svg: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>' },
        'timer': { name: 'Cronómetro', cat: 'fitness', tags: 'cronometro tiempo series descansos ritmo reloj', svg: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>' },
        'trophy': { name: 'Trofeo / Victoria', cat: 'fitness', tags: 'trofeo copa ganador record meta victoria exito', svg: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>' },
        'footsteps': { name: 'Pasos / Caminata', cat: 'fitness', tags: 'pasos caminar paseo 10000 pasos actividad', svg: '<path d="M4 16v-2.38C4 11.5 6 9 8 9s4 2.5 4 4.62V16M12 21v-2.38C12 16.5 14 14 16 14s4 2.5 4 4.62V21"/>' },
        'zap': { name: 'Rayo / Energía', cat: 'fitness', tags: 'rayo energia potencia fuerza chispa rapido', svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>' },

        // --- 2. ESTUDIO & PRODUCTIVIDAD ---
        'book': { name: 'Libro / Lectura', cat: 'study', tags: 'libro lectura estudiar paginas leer cultura', svg: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/>' },
        'graduation-cap': { name: 'Universidad / Clase', cat: 'study', tags: 'universidad clase carrera grado master examen birrete', svg: '<path d="M22 10v6M2 10l10-5 10 5-10 5zM6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/>' },
        'pen': { name: 'Pluma / Apuntes', cat: 'study', tags: 'pluma boli escribir apuntes redaccion tarea', svg: '<path d="M12 19l7-7 3 3-7 7-3-3zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5zM2 2l7.586 7.586M11 11l-4 4"/>' },
        'check-circle': { name: 'Check / Tarea', cat: 'study', tags: 'check tarea completada ok exito listo deberes', svg: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>' },
        'clock': { name: 'Reloj / Pomodoro', cat: 'study', tags: 'reloj tiempo horas puntualidad pomodoro temporizador', svg: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' },
        'lightbulb': { name: 'Bombilla / Ideas', cat: 'study', tags: 'bombilla idea creatividad proyecto ingenio foco', svg: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>' },
        'folder': { name: 'Carpeta / Archivo', cat: 'study', tags: 'carpeta archivo organizacion temario documentos', svg: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>' },
        'briefcase': { name: 'Maletín / Trabajo', cat: 'study', tags: 'maletin trabajo oficina profesional curro empleo', svg: '<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>' },
        'code': { name: 'Código / Dev', cat: 'study', tags: 'codigo programar software programacion web python dev', svg: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>' },

        // --- 3. SALUD & NUTRICIÓN & HÁBITOS ---
        'droplet': { name: 'Agua / Hidratación', cat: 'health', tags: 'agua gota hidratacion sed botella beber', svg: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>' },
        'apple': { name: 'Manzana / Nutrición', cat: 'health', tags: 'manzana fruta comida nutricion dieta sano saludable verdura', svg: '<path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-4 1.44-5 2-1-.56-2.78-2-5-2a4.9 4.9 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z"/><path d="M10 2c1 .5 2 2 2 5"/>' },
        'pill': { name: 'Píldora / Creatina', cat: 'health', tags: 'pildora pastilla medicamento creatina suplementos vitaminas proteina', svg: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>' },
        'moon': { name: 'Luna / Sueño', cat: 'health', tags: 'luna sueno dormir descanso noche 8h descanso reparador', svg: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>' },
        'sun': { name: 'Sol / Despertar', cat: 'health', tags: 'sol manana despertar madrugar luz vitd vitalidad', svg: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>' },
        'scale': { name: 'Báscula / Peso', cat: 'health', tags: 'peso bascula volumen definicion seguimiento kilos', svg: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>' },
        'utensils': { name: 'Comida / Restaurante', cat: 'health', tags: 'cubiertos comida restaurante cenar almorzar taper plato', svg: '<path d="M18 2v20M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm-17 0h3a2 2 0 0 0 2-2V7a5 5 0 0 0-5-5v13ZM4 22V15"/>' },
        'coffee': { name: 'Café / Energía', cat: 'health', tags: 'cafe cafeina taza desayuno relax te infusion', svg: '<path d="M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/>' },

        // --- 4. FINANZAS & CONSUMO ---
        'cart': { name: 'Supermercado / Compra', cat: 'finance', tags: 'compra carrito super supermercado mercadona viveres comida', svg: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>' },
        'wallet': { name: 'Cartera / Efectivo', cat: 'finance', tags: 'cartera dinero billetes efectivo sueldo pagos presupuesto', svg: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4Z"/>' },
        'piggy': { name: 'Hucha / Ahorro', cat: 'finance', tags: 'hucha cerdito ahorro sobrante guardar futuro cerdito monedas', svg: '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.5-1 2-2.5 1-3.5-.5-8.5-1-8.5Z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/><path d="M10 5v2"/>' },
        'coins': { name: 'Monedas / Dinero', cat: 'finance', tags: 'monedas suelto cash dinero cambio ahorro', svg: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M17 12h1v4"/>' },
        'trending-up': { name: 'Inversión / Subida', cat: 'finance', tags: 'inversion bolsa finanzas grafico subida mejora rendimiento rentabilidad', svg: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>' },
        'brain': { name: 'Cerebro / Mente', cat: 'health', tags: 'cerebro mente foco mental meditacion memoria concentracion salud', svg: '<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-5.04zM14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-5.04z"/>' },
        'bed': { name: 'Cama / Sueño', cat: 'health', tags: 'cama dormir siesta descanso noche hotel relajacion 8h', svg: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>' },
        'smile': { name: 'Sonrisa / Ánimo', cat: 'health', tags: 'sonrisa animo humor felicidad psicologia positivo bienestar positividad', svg: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>' },
        'sparkles': { name: 'Brillo / Rutina', cat: 'lifestyle', tags: 'brillo magia habitos rutina exito inspiracion estrellas chispas evolucion transformar', svg: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>' },
        'calendar': { name: 'Calendario / Agenda', cat: 'study', tags: 'calendario fecha dia evento plan organizacion agenda', svg: '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>' },
        'bookmark': { name: 'Marcador / Lectura', cat: 'study', tags: 'marcador guardar pagina libro capitulo lectura', svg: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>' },
        'headphones': { name: 'Auriculares / Audio', cat: 'lifestyle', tags: 'auriculares cascos musica podcast spotify audio concentracion estudio canciones sonido', svg: '<path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>' },
        'camera': { name: 'Cámara / Fotos', cat: 'lifestyle', tags: 'camara fotos recuerdos fotografia contenido video redes', svg: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>' },
        'users': { name: 'Gente / Social', cat: 'lifestyle', tags: 'amigos familia grupo personas comunidad reunion social amigos', svg: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>' },
        'credit-card': { name: 'Tarjeta / Banco', cat: 'finance', tags: 'tarjeta credito debito banco cuenta visa mastercard pago', svg: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>' },
        'receipt': { name: 'Ticket / Factura', cat: 'finance', tags: 'ticket recibo factura cuenta gasto desglose', svg: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>' },
        'fuel': { name: 'Gasolina / Transporte', cat: 'finance', tags: 'gasolina combustible coche moto repostar transporte diesel', svg: '<path d="M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>' },
        'home': { name: 'Hogar / Alquiler', cat: 'finance', tags: 'casa hogar alquiler piso comunidad luz agua wifi gas', svg: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>' },
        'tag': { name: 'Ropa / Moda / Tag', cat: 'finance', tags: 'ropa compras zara moda estilo compras calzado', svg: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>' },
        'gift': { name: 'Regalo / Cumple', cat: 'finance', tags: 'regalo sorpresa fiesta detalle cumpleano amigo', svg: '<polyline points="20 12 20 22 4 22 4 12"/><rect width="20" height="5" x="2" y="7"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>' },
        'beer': { name: 'Ocio / Bares / Fiesta', cat: 'finance', tags: 'cerveza copa bar bares fiesta caña ocio salir noche amigos', svg: '<path d="M17 11h1a3 3 0 0 1 0 6h-1M9 12v6M13 12v6M5 8h12v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8Z"/><path d="M5 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>' },
        'car': { name: 'Coche / Transporte', cat: 'finance', tags: 'coche auto transporte bus metro taxi uber tren desplazamiento', svg: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>' },
        'layers': { name: 'Varios / Otros', cat: 'finance', tags: 'otros varios miscelanea general caja capas categoria', svg: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>' },

        // --- 5. ESTILO DE VIDA, TECNOLOGÍA & OCIO ---
        'smartphone': { name: 'Móvil / Pantalla', cat: 'lifestyle', tags: 'movil telefono redes instagram tiktok pantalla limite tiempo', svg: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>' },
        'monitor': { name: 'Ordenador / Setup', cat: 'lifestyle', tags: 'pantalla monitor pc gaming tecnologia ordenador escritorio', svg: '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>' },
        'gamepad': { name: 'Videojuegos / Ocio', cat: 'lifestyle', tags: 'videojuegos play xbox switch jugar ocio diversion relax', svg: '<line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect width="20" height="12" x="2" y="6" rx="6"/>' },
        'film': { name: 'Cine / Películas', cat: 'lifestyle', tags: 'cine pelicula serie netflix cine filmin ver entretenimiento', svg: '<rect width="20" height="20" x="2" y="2" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>' },
        'plane': { name: 'Viajes / Vacaciones', cat: 'lifestyle', tags: 'avion viaje viajar vacaciones vuelo escapada turismo', svg: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>' },
        'star': { name: 'Estrella / Prioridad', cat: 'lifestyle', tags: 'estrella favorito importante destacada clave exito', svg: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' }
      };

      // Helper universal para renderizar el icono vectorial SVG o emoji según corresponda
      function renderItemIcon(iconIdOrEmoji, className = 'w-4 h-4', fallbackIcon = 'star') {
        if (!iconIdOrEmoji) {
          const fb = SVG_ICON_LIBRARY[fallbackIcon] || SVG_ICON_LIBRARY['star'];
          return `<svg class="${className} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${fb.svg}</svg>`;
        }

        // Si es un ID de la biblioteca SVG
        if (SVG_ICON_LIBRARY[iconIdOrEmoji]) {
          const it = SVG_ICON_LIBRARY[iconIdOrEmoji];
          return `<svg class="${className} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${it.svg}</svg>`;
        }

        // Si es un emoji antiguo o texto corto
        return `<span class="inline-flex items-center justify-center leading-none text-center shrink-0 ${className}">${iconIdOrEmoji}</span>`;
      }

      const BASE_MODULES_CATALOG = [
        { key: 'gym', label: 'Gimnasio', iconId: 'dumbbell', description: 'Sesiones semanales de entrenamiento de fuerza' },
        { key: 'run', label: 'Running / Cardio', iconId: 'run', description: 'Kilómetros, ritmo y carga cardiovascular semanal' },
        { key: 'study', label: 'Estudio', iconId: 'book', description: 'Plan y horas reales de estudio diario' },
        { key: 'academic', label: 'Asistencia Clases', iconId: 'graduation-cap', description: 'Asistencia diaria y colchón de faltas por asignatura' },
        { key: 'nutri', label: 'Nutrición / Kcal', iconId: 'apple', description: 'Calorías, proteína y fase nutricional diaria' },
        { key: 'biometrics', label: 'Pulso Biométrico', iconId: 'activity', description: 'Sueño, peso corporal, hidratación y nivel de energía' },
        { key: 'budget', label: 'Presupuesto Semanal', iconId: 'wallet', description: 'Control de gasto semanal y ahorro' }
      ];
      const VALID_BASE_MODULE_KEYS = BASE_MODULES_CATALOG.map(m => m.key);
      if (typeof window !== 'undefined') {
        window.BASE_MODULES_CATALOG = BASE_MODULES_CATALOG;
        window.VALID_BASE_MODULE_KEYS = VALID_BASE_MODULE_KEYS;
      }

      const DEFAULT_STATE = {
        deviceProfiles: {},
        activeDeviceProfileId: null,
        views: {
          activeViewId: 'base',
          items: {}
        },
        activeAreasSetupDone: false,
        isDemoData: false,
        isVirginLocalState: true,
        lastUserEditAt: 0,
        onboardingChecklistDismissed: false,
        uiPreferences: {
          activePreset: 'balanced',
          showSystemBanners: true,
          showOverdueAlert: true,
          showUpcomingMilestone: true,
          showKpis: true,
          showDailyCards: true,
          showWeekMatrix: true,
          showRecentExpenses: true,
          showListsPanel: true,
          showMiniCalendar: true,
          showDocks: true,
          tab2ShowGoals: true,
          tab2ShowSchedule: true,
          tab2ShowAttendance: true,
          tab3ShowBudget: true,
          tab3ShowSavingsGoals: true,
          tab3ShowPiggy: true,
          tab3ShowFixedExpenses: true,
          tab3ShowExpensesTable: true,
          tab3ShowExpenseCharts: true,
          tab4ShowStudyAudit: true,
          tab4ShowCustomHabits: true,
          tab4ShowBiometrics: true,
          tab4ShowEvolution: true,
          density: 'cozy',
          kpisCollapsed: true,
          habitsSplitPercent: 42,
          welcomeDismissed: false,
          gridLayouts: {
            desktop: {
              tab1: {
                topKpisWrapper: { col: 1, colSpan: 12, row: 1, minRows: 2, manualRows: null, rowSpan: 2, name: 'Métricas & 4 KPIs Semanales' },
                todayFocusContainer: { col: 1, colSpan: 12, row: 3, minRows: 12, manualRows: null, rowSpan: 16, name: 'Hábitos: Hoy y Matriz Semanal' },
                notesMiniCalendarPanel: { col: 1, colSpan: 6, row: 19, minRows: 6, manualRows: null, rowSpan: 8, name: 'Calendario' },
                interactiveListsPanel: { col: 7, colSpan: 6, row: 19, minRows: 8, manualRows: null, rowSpan: 12, name: 'Listas y Tareas' },
                tab1RecentExpensesBar: { col: 1, colSpan: 6, row: 27, minRows: 3, manualRows: null, rowSpan: 4, name: 'Movimientos Recientes' }
              },
              tab2: {
                tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 1, minRows: 5, manualRows: null, rowSpan: 8, name: 'Plantilla de Metas' },
                tab2ScheduleSection: { col: 1, colSpan: 8, row: 9, minRows: 8, manualRows: null, rowSpan: 14, name: 'Horario Semanal' },
                tab2AttendanceRulesSection: { col: 9, colSpan: 4, row: 9, minRows: 6, manualRows: null, rowSpan: 14, name: 'Reglas de Asistencia' }
              },
              tab3: {
                tab3BudgetConfigCard: { col: 1, colSpan: 6, row: 1, minRows: 5, manualRows: null, rowSpan: 8, name: 'Presupuesto Semanal' },
                tab3SavingsGoalsCard: { col: 7, colSpan: 6, row: 1, minRows: 5, manualRows: null, rowSpan: 8, name: 'Metas de Ahorro' },
                tab3PiggyCard: { col: 1, colSpan: 12, row: 9, minRows: 5, manualRows: null, rowSpan: 8, name: 'Hucha Global' },
                tab3FixedExpensesCard: { col: 1, colSpan: 5, row: 17, minRows: 5, manualRows: null, rowSpan: 8, name: 'Gastos Fijos' },
                tab3ExpensesTableCard: { col: 6, colSpan: 7, row: 17, minRows: 5, manualRows: null, rowSpan: 8, name: 'Tabla de Gastos' },
                tab3ExpenseChartsSection: { col: 1, colSpan: 12, row: 25, minRows: 7, manualRows: null, rowSpan: 10, name: 'Evolución y Dinámica de Gastos' },
                tab3FinanceAnalysisCard: { col: 1, colSpan: 12, row: 35, minRows: 6, manualRows: null, rowSpan: 9, name: 'Análisis por Categoría y Concepto' },
                tab3AntExpensesCard: { col: 1, colSpan: 12, row: 44, minRows: 5, manualRows: null, rowSpan: 8, name: 'Analítica de Gastos Hormiga' }
              },
              tab4: {
                tab4StudyAuditSection: { col: 1, colSpan: 12, row: 1, minRows: 5, manualRows: null, rowSpan: 8, name: 'Auditoría de Estudio' },
                tab4CustomHabitsSection: { col: 1, colSpan: 12, row: 9, minRows: 5, manualRows: null, rowSpan: 8, name: 'Hábitos Personalizados' },
                tab4AnatomyCard: { col: 1, colSpan: 7, row: 17, minRows: 6, manualRows: null, rowSpan: 8, name: 'Mapa Muscular Anatómico' },
                tab4RunningRadarCard: { col: 8, colSpan: 5, row: 17, minRows: 6, manualRows: null, rowSpan: 8, name: 'Tri-Sistema Running y Pista' },
                tab4EvolutionSection: { col: 1, colSpan: 12, row: 25, minRows: 7, manualRows: null, rowSpan: 12, name: 'Histórico y Gráficos' }
              }
            },
            mobile: {
              tab1: ['todayFocusContainer', 'interactiveListsPanel', 'tab1RecentExpensesBar', 'notesMiniCalendarPanel'],
              tab2: ['tab2ModularHabitsSection', 'tab2ScheduleSection', 'tab2AttendanceRulesSection'],
              tab3: ['tab3BudgetConfigCard', 'tab3SavingsGoalsCard', 'tab3PiggyCard', 'tab3ExpensesTableCard', 'tab3FixedExpensesCard', 'tab3ExpenseChartsSection', 'tab3FinanceAnalysisCard', 'tab3AntExpensesCard'],
              tab4: ['tab4StudyAuditSection', 'tab4CustomHabitsSection', 'tab4AnatomyCard', 'tab4RunningRadarCard', 'tab4EvolutionSection']
            }
          }
        },
        version: 5,
        schemaVersion: 5,
        biometrics: {
          targetWeightKg: null,
          dailyWaterGoalL: 2.5,
          dailySleepGoalH: 8.0,
          logs: {}
        },
        focusSessions: [],
        monthlyIncomes: {},
        categoryBudgets: {},
        workoutCatalog: [],
        workoutCatalogSeeded: false,
        workoutTemplates: [],
        runningTemplates: [],
        deletedWorkoutCatalogIds: [],
        deletedWorkoutTemplateIds: [],
        deletedRunningTemplateIds: [],
        deletedIds: {
          monthlyFixedItems: {},
          subjectRules: {},
          lists: {},
          biometricsLogs: {},
          expenses: {},
          monthlyIncomesExtras: {},
          plannedExpenses: {}
        },
        aiBridge: {
          autoImportInbox: false,
          processedInboxHashes: []
        },
        theme: 'dark',
        themePalette: 'blue_red',
        currentWeek: 1,
        viewingWeek: 1,
        isReadOnlyLocked: false,
        activeTab: 1,
        activeWorkspaceId: 'ws-1',
        workspaces: [],
        globalSidebar: { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel'] },
        globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] },
        startDate: toLocalIsoDate(new Date()),
        piggyBank: { balance: 0.00, history: [] },
        savingsGoals: [],
        carryOverToCurrent: 0.00,
        deletedBaseModules: [],
        academicMode: 'classes', // 'classes' | 'no_classes'
        academicTermStartWeek: 1,
        academicTermStartDate: null,
        archivedTerms: [],
        enabledModules: {
          gym: true,
          run: true,
          study: true,
          academic: true,
          nutri: true,
          biometrics: true,
          budget: true
        },
        customHabits: [],
        goalsTemplate: {
          gymSessions: 4,
          runSessions: 3,
          runKm: 15.0,
          nutri: { phase: 'volumen', kcal: 2800, margin: 150, prot: 160, minDays: 6 },
          academic: { attMinPercent: 85, termWeeks: 15 },
          studyHoursDaily: [3.0, 3.0, 3.0, 3.0, 3.0, 0.0, 0.0]
        },
        scheduleTemplate: [
          [],
          [],
          [],
          [],
          [],
          [],
          []
        ],
        subjectRules: {},
        customWorkoutMuscles: {
          'brazo': ['biceps', 'triceps', 'forearms'],
          'hombro': ['delts', 'traps'],
          'espalda': ['lats', 'traps', 'lower_back', 'biceps']
        },
        manualMuscleStimulus: {},
        financeSettings: {
          mode: 'manual',
          manualBudget: 60.00,
          monthlyIncome: 800.00,
          monthlySavingsGoal: 200.00,
          antThreshold: 5.00,
          customCategories: [
            { id: 'cat_super', name: 'Súper', iconId: 'cart', excludeFromWeeklyByDefault: false },
            { id: 'cat_cafe', name: 'Café', iconId: 'coffee', excludeFromWeeklyByDefault: false },
            { id: 'cat_ocio', name: 'Ocio', iconId: 'beer', excludeFromWeeklyByDefault: false },
            { id: 'cat_transporte', name: 'Transporte', iconId: 'car', excludeFromWeeklyByDefault: false },
            { id: 'cat_compras', name: 'Compras', iconId: 'tag', excludeFromWeeklyByDefault: false },
            { id: 'cat_salud', name: 'Salud', iconId: 'heart', excludeFromWeeklyByDefault: true },
            { id: 'cat_regalos', name: 'Regalos', iconId: 'gift', excludeFromWeeklyByDefault: true },
            { id: 'cat_otros', name: 'Otros', iconId: 'layers', excludeFromWeeklyByDefault: false }
          ]
        },
        lastFixedResetMonth: new Date().toISOString().slice(0, 7),
        monthlyFixedItems: [],
        plannedExpenses: [],
        fixedChargeHistory: [],
        monthlyPaydayLog: {},
        lists: {
          entregas: [],
          notas: [],
          compras: [],
          objetivos: []
        },
        weeks: {},
        pomo: {
          preset: '25-5',
          studyMin: 25,
          restMin: 5,
          timeLeft: 1500,
          isRunning: false,
          targetEndTime: null,
          lastTick: null,
          phase: 'work',
          effectiveSeconds: 0,
          selectedSubject: 'Estudio General',
          linkedTaskId: null,
          linkedTaskList: null,
          linkedHabitId: null,
          autoCompleteLinkedHabit: true,
          startedAt: null,
          focusModeActive: false,
          sound: 'bowl',
          volume: 80
        },
        dictionary: {
          frequentConcepts: ['Mercadona', 'Café', 'Comedor', 'Metro', 'Copistería']
        },
        mobileSettings: {
          dailyReviewReminderEnabled: false,
          dailyReviewReminderTime: '21:30',
          androidOAuthClientId: ''
        },
        ui: {
          dailyViewMode: 'today', // 'week' | 'today'
          habitsSubView: 'today',
          habitsSplitPercent: 42,
          weekTableCollapsed: true,
          lastExpenseDayIdx: null,
          listTab: 'entregas',
          listSort: 'manual',
          labScope: 'week',
          evolMetric: 'score',
          selectedMuscle: null,
          financeHorizon: 'week',
          financePeriodOffset: 0,
          biometricsWeightPeriod: '14d',
          focusHistoryRange: 'today'
        }
      };

      // Semillas de ejemplo estrictamente aisladas de DEFAULT_STATE (nunca se inyectan en sanitizeState ni mergeStatesByField)
      const DEMO_SEED_DATA = {
        scheduleTemplate: [
          [{ id: 'demo_s1', subject: 'Cálculo', type: 'T', time: '09:00 - 11:00', isDemoSeed: true }],
          [{ id: 'demo_s2', subject: 'Física', type: 'P', time: '11:00 - 13:00', isDemoSeed: true }],
          [{ id: 'demo_s3', subject: 'Programación', type: 'T', time: '09:00 - 11:00', isDemoSeed: true }],
          [{ id: 'demo_s4', subject: 'Cálculo', type: 'P', time: '11:00 - 13:00', isDemoSeed: true }],
          [{ id: 'demo_s5', subject: 'Física', type: 'T', time: '09:00 - 11:00', isDemoSeed: true }],
          [],
          []
        ],
        subjectRules: {
          'Cálculo': { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3, isDemoSeed: true },
          'Física': { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3, isDemoSeed: true },
          'Programación': { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3, isDemoSeed: true }
        },
        monthlyFixedItems: [
          { id: 'demo_f1', name: 'Gimnasio', amount: 35.00, paid: true, dueDay: 1, frequency: 'monthly', startMonth: new Date().getMonth() + 1, category: 'Salud/Gym', autoCharge: false, paused: false, lastChargedMonth: null, isDemoSeed: true },
          { id: 'demo_f2', name: 'Móvil', amount: 15.00, paid: false, dueDay: 5, frequency: 'monthly', startMonth: new Date().getMonth() + 1, category: 'Suscripciones', autoCharge: false, paused: false, lastChargedMonth: null, isDemoSeed: true },
          { id: 'demo_f3', name: 'Transporte', amount: 20.00, paid: true, dueDay: 1, frequency: 'monthly', startMonth: new Date().getMonth() + 1, category: 'Transporte', autoCharge: false, paused: false, lastChargedMonth: null, isDemoSeed: true }
        ],
        lists: {
          entregas: [
            { id: 'demo_e1', title: 'Entrega Práctica Cálculo', note: 'Ejercicios 1 al 8', date: addDaysToIsoDate(toLocalIsoDate(new Date()), 3), pinned: true, status: 'pending', children: [], isDemoSeed: true }
          ]
        }
      };

      const TOMBSTONE_COLLECTIONS = [
        'monthlyFixedItems',
        'subjectRules',
        'lists',
        'biometricsLogs',
        'expenses',
        'monthlyIncomesExtras',
        'plannedExpenses'
      ];

      function ensureDeletedIdsStructure(st) {
        if (!st || typeof st !== 'object') return {};
        if (!st.deletedIds || typeof st.deletedIds !== 'object' || Array.isArray(st.deletedIds)) {
          st.deletedIds = {};
        }
        TOMBSTONE_COLLECTIONS.forEach(col => {
          const raw = st.deletedIds[col];
          const clean = {};
          if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
            Object.keys(raw).forEach(k => {
              const key = String(k || '').trim();
              const ts = Number(raw[k]);
              if (key && Number.isFinite(ts) && ts > 0) {
                clean[key] = ts;
              }
            });
          }
          st.deletedIds[col] = clean;
        });
        return st.deletedIds;
      }

      function recordTombstone(st, collection, idOrKey, ts = Date.now()) {
        if (!st || typeof st !== 'object' || !TOMBSTONE_COLLECTIONS.includes(collection)) return;
        const key = String(idOrKey || '').trim();
        if (!key) return;
        ensureDeletedIdsStructure(st);
        const stamp = Number(ts) || Date.now();
        const prev = Number(st.deletedIds[collection][key]) || 0;
        st.deletedIds[collection][key] = Math.max(prev, stamp);
      }

      function clearTombstone(st, collection, idOrKey) {
        if (!st || typeof st !== 'object' || !TOMBSTONE_COLLECTIONS.includes(collection)) return;
        const key = String(idOrKey || '').trim();
        if (!key || !st.deletedIds || !st.deletedIds[collection]) return;
        delete st.deletedIds[collection][key];
      }

      function getItemTimestampMs(item) {
        if (typeof item === 'number') return Number.isFinite(item) ? item : 0;
        if (!item || typeof item !== 'object') return 0;
        // No usar item.timestamp (ej. gastos importados con T12:00:00Z) para evitar falsas recreaciones frente a tombstones del mismo día
        const candidates = [item.recreatedAt, item.updatedAt];
        for (let i = 0; i < candidates.length; i++) {
          const v = candidates[i];
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
          if (typeof v === 'string' && v.trim()) {
            const p = Date.parse(v);
            if (Number.isFinite(p) && p > 0) return p;
          }
        }
        return 0;
      }

      function isDeletedByTombstone(tombstonesMap, idOrKey, itemOrTs = null) {
        if (!tombstonesMap || typeof tombstonesMap !== 'object') return false;
        const key = String(idOrKey || '').trim();
        if (!key) return false;
        const delTs = Number(tombstonesMap[key]) || 0;
        if (delTs <= 0) return false;
        const itemTs = itemOrTs !== null && itemOrTs !== undefined ? getItemTimestampMs(itemOrTs) : 0;
        if (itemTs > delTs) return false; // Recreación explícita posterior al borrado
        return true;
      }

      function mergeTombstones(localDeleted, cloudDeleted) {
        const out = {};
        TOMBSTONE_COLLECTIONS.forEach(col => {
          const map = {};
          const lMap = (localDeleted && typeof localDeleted[col] === 'object' && localDeleted[col]) ? localDeleted[col] : {};
          const cMap = (cloudDeleted && typeof cloudDeleted[col] === 'object' && cloudDeleted[col]) ? cloudDeleted[col] : {};
          const keys = new Set([...Object.keys(lMap), ...Object.keys(cMap)]);
          keys.forEach(k => {
            const key = String(k || '').trim();
            if (!key) return;
            const ts = Math.max(Number(lMap[k]) || 0, Number(cMap[k]) || 0);
            if (ts > 0) map[key] = ts;
          });
          out[col] = map;
        });
        return out;
      }

      const DEFAULT_WORKOUT_CATEGORIES = ['Pecho', 'Espalda', 'Pierna', 'Hombro', 'Brazo', 'Core', 'Fullbody'];

      const DEFAULT_WORKOUT_CATALOG = [
        // PECHO (9)
        { id: 'ex_seed_bench', name: 'Press banca barra', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'delts'], muscles: ['chest'], defaultSets: 4, targetReps: '6-10', notes: 'Retracción escapular y bajada controlada', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_db_bench', name: 'Press banca mancuernas', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'delts'], muscles: ['chest'], defaultSets: 3, targetReps: '8-12', notes: 'Rango amplio con control escapular', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_incline_bar', name: 'Press inclinado barra', category: 'Pecho', primaryMuscles: ['chest', 'delts'], secondaryMuscles: ['triceps'], muscles: ['chest', 'delts'], defaultSets: 4, targetReps: '6-10', notes: 'Banco a 30°, foco clavicular', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_incline', name: 'Press inclinado mancuernas', category: 'Pecho', primaryMuscles: ['chest', 'delts'], secondaryMuscles: ['triceps'], muscles: ['chest', 'delts'], defaultSets: 3, targetReps: '8-12', notes: 'Banco a 30°', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_decline_press', name: 'Press declinado', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'delts'], muscles: ['chest'], defaultSets: 3, targetReps: '8-12', notes: 'Codos ligeramente cerrados', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_dips', name: 'Fondos en paralelas', category: 'Pecho', primaryMuscles: ['chest', 'triceps'], secondaryMuscles: ['delts'], muscles: ['chest', 'triceps'], defaultSets: 3, targetReps: '8-12', notes: 'Ligera inclinación hacia delante', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_db_fly', name: 'Aperturas con mancuernas', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['delts'], muscles: ['chest'], defaultSets: 3, targetReps: '12-15', notes: 'Tensión constante sin bloquear codos', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_cable_fly', name: 'Cruces en polea', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['delts'], muscles: ['chest'], defaultSets: 3, targetReps: '12-15', notes: 'Pausa de 1s al cerrar delante', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_chest_machine', name: 'Press en máquina / Peck Deck', category: 'Pecho', primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'delts'], muscles: ['chest'], defaultSets: 3, targetReps: '10-12', notes: 'Empuje estable hasta fallo técnico', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },

        // ESPALDA (10)
        { id: 'ex_seed_pullup', name: 'Dominadas pronas', category: 'Espalda', primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'traps'], muscles: ['lats'], defaultSets: 4, targetReps: '6-10', notes: 'Pecho arriba, codos hacia cadera', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_chinup', name: 'Dominadas neutras/supinas', category: 'Espalda', primaryMuscles: ['lats', 'biceps'], secondaryMuscles: ['forearms', 'traps'], muscles: ['lats', 'biceps'], defaultSets: 3, targetReps: '6-10', notes: 'Recorrido completo sin balanceo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_lat_pulldown_wide', name: 'Jalón al pecho ancho', category: 'Espalda', primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'traps'], muscles: ['lats'], defaultSets: 3, targetReps: '8-12', notes: 'Depresión escapular antes de traccionar', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_lat_pulldown_close', name: 'Jalón agarre estrecho', category: 'Espalda', primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'forearms'], muscles: ['lats'], defaultSets: 3, targetReps: '10-12', notes: 'Codos pegados al costado', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_row', name: 'Remo con barra', category: 'Espalda', primaryMuscles: ['lats', 'traps'], secondaryMuscles: ['lower_back', 'biceps'], muscles: ['lats', 'traps'], defaultSets: 4, targetReps: '8-10', notes: 'Espalda neutra y pausa arriba', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_db_row', name: 'Remo con mancuerna a una mano', category: 'Espalda', primaryMuscles: ['lats'], secondaryMuscles: ['traps', 'biceps', 'forearms'], muscles: ['lats'], defaultSets: 3, targetReps: '8-12', notes: 'Tracción hacia la cadera sin rotar torso', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_cable_row', name: 'Remo en polea baja', category: 'Espalda', primaryMuscles: ['lats', 'traps'], secondaryMuscles: ['biceps'], muscles: ['lats', 'traps'], defaultSets: 3, targetReps: '10-12', notes: 'Aprieta escápulas al final del recorrido', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_tbar_row', name: 'Remo en máquina / T-Bar', category: 'Espalda', primaryMuscles: ['lats', 'traps'], secondaryMuscles: ['lower_back', 'biceps'], muscles: ['lats', 'traps'], defaultSets: 3, targetReps: '8-12', notes: 'Pecho apoyado o torso fijo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_pullover_cable', name: 'Pull-over en polea alta', category: 'Espalda', primaryMuscles: ['lats'], secondaryMuscles: ['triceps', 'abs'], muscles: ['lats'], defaultSets: 3, targetReps: '12-15', notes: 'Brazos semirrígidos bajando hacia muslos', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_face_pull', name: 'Face pull', category: 'Espalda', primaryMuscles: ['traps', 'delts'], secondaryMuscles: ['biceps'], muscles: ['traps', 'delts'], defaultSets: 3, targetReps: '12-15', notes: 'Rotación externa hacia la frente', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },

        // HOMBRO (6)
        { id: 'ex_seed_ohp', name: 'Press militar barra', category: 'Hombro', primaryMuscles: ['delts'], secondaryMuscles: ['triceps', 'traps', 'abs'], muscles: ['delts'], defaultSets: 4, targetReps: '6-10', notes: 'Core firme, trayectoria vertical', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_db_ohp', name: 'Press hombro mancuernas sentado', category: 'Hombro', primaryMuscles: ['delts'], secondaryMuscles: ['triceps', 'traps'], muscles: ['delts'], defaultSets: 3, targetReps: '8-12', notes: 'Plano escapular, sin hiperextender lumbar', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_latraise', name: 'Elevaciones laterales mancuernas', category: 'Hombro', primaryMuscles: ['delts'], secondaryMuscles: ['traps'], muscles: ['delts'], defaultSets: 3, targetReps: '12-15', notes: 'Control excéntrico sin balanceo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_cable_latraise', name: 'Elevaciones laterales en polea', category: 'Hombro', primaryMuscles: ['delts'], secondaryMuscles: ['traps'], muscles: ['delts'], defaultSets: 3, targetReps: '12-15', notes: 'Polea a altura de muñeca para tensión continua', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_rear_delt_fly', name: 'Pájaros / Elevaciones posteriores', category: 'Hombro', primaryMuscles: ['delts', 'traps'], secondaryMuscles: ['lats'], muscles: ['delts', 'traps'], defaultSets: 3, targetReps: '12-15', notes: 'Deltoides posterior sin encoger cuello', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_shrugs', name: 'Encogimientos de trapecio', category: 'Hombro', primaryMuscles: ['traps'], secondaryMuscles: ['forearms'], muscles: ['traps'], defaultSets: 3, targetReps: '10-15', notes: 'Pausa de 1s arriba', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },

        // PIERNA Y GLÚTEO (15)
        { id: 'ex_seed_legpress', name: 'Prensa de piernas', category: 'Pierna', primaryMuscles: ['quads'], secondaryMuscles: ['glutes', 'hams'], muscles: ['quads'], defaultSets: 3, targetReps: '10-12', notes: 'Rango completo sin despegar lumbar', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_lunges', name: 'Zancadas (lunges)', category: 'Pierna', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hams', 'calves'], muscles: ['quads', 'glutes'], defaultSets: 3, targetReps: '10-12', notes: 'Paso estable con rodilla alineada', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_bulgarian', name: 'Sentadilla búlgara', category: 'Pierna', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hams', 'abs'], muscles: ['quads', 'glutes'], defaultSets: 3, targetReps: '8-12', notes: 'Unilateral, descenso vertical profundo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_leg_ext', name: 'Extensión de cuádriceps', category: 'Pierna', primaryMuscles: ['quads'], secondaryMuscles: [], muscles: ['quads'], defaultSets: 3, targetReps: '12-15', notes: 'Contracción máxima arriba 1s', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_squat', name: 'Sentadilla trasera', category: 'Pierna', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['lower_back', 'abs'], muscles: ['quads', 'glutes'], defaultSets: 4, targetReps: '6-8', notes: 'Romper paralelo con rodillas estables', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_front_hack_squat', name: 'Sentadilla frontal / Hack', category: 'Pierna', primaryMuscles: ['quads'], secondaryMuscles: ['glutes', 'abs'], muscles: ['quads'], defaultSets: 3, targetReps: '8-10', notes: 'Torso erguido y máxima flexión de rodilla', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_deadlift', name: 'Peso muerto convencional', category: 'Pierna', primaryMuscles: ['hams', 'glutes', 'lower_back'], secondaryMuscles: ['traps', 'forearms', 'quads'], muscles: ['hams', 'glutes', 'lower_back'], defaultSets: 3, targetReps: '3-6', notes: 'Barra pegada a tibias y tensión dorsal', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_rdl', name: 'Peso muerto rumano (RDL)', category: 'Pierna', primaryMuscles: ['hams', 'glutes'], secondaryMuscles: ['lower_back', 'forearms'], muscles: ['hams', 'glutes'], defaultSets: 3, targetReps: '8-10', notes: 'Bisagra de cadera controlada', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_lying_leg_curl', name: 'Curl femoral tumbado', category: 'Pierna', primaryMuscles: ['hams'], secondaryMuscles: ['calves'], muscles: ['hams'], defaultSets: 3, targetReps: '10-12', notes: 'Cadera pegada al banco sin levantar pelvis', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_seated_leg_curl', name: 'Curl femoral sentado / unilateral', category: 'Pierna', primaryMuscles: ['hams'], secondaryMuscles: ['calves'], muscles: ['hams'], defaultSets: 3, targetReps: '10-15', notes: 'Estiramiento completo en isquios', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_hip_thrust', name: 'Hip thrust', category: 'Pierna', primaryMuscles: ['glutes'], secondaryMuscles: ['hams', 'abs'], muscles: ['glutes'], defaultSets: 4, targetReps: '8-12', notes: 'Retroversión pélvica y pausa arriba', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_hip_abduction', name: 'Abducción de cadera en máquina', category: 'Pierna', primaryMuscles: ['glutes'], secondaryMuscles: [], muscles: ['glutes'], defaultSets: 3, targetReps: '12-15', notes: 'Control excéntrico evitando rebote', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_standing_calf', name: 'Elevación de gemelos de pie', category: 'Pierna', primaryMuscles: ['calves'], secondaryMuscles: [], muscles: ['calves'], defaultSets: 4, targetReps: '12-15', notes: 'Pausa 2s abajo en máximo estiramiento', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_seated_calf', name: 'Elevación de gemelos sentado / unilateral', category: 'Pierna', primaryMuscles: ['calves'], secondaryMuscles: [], muscles: ['calves'], defaultSets: 3, targetReps: '12-20', notes: 'Foco en sóleo con recorrido lento', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_box_jumps', name: 'Saltos al cajón (box jumps)', category: 'Pierna', primaryMuscles: ['quads', 'glutes', 'calves'], secondaryMuscles: ['abs'], muscles: ['quads', 'glutes', 'calves'], defaultSets: 3, targetReps: '6-8', notes: 'Potencia explosiva y recepción suave', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },

        // BRAZOS (9)
        { id: 'ex_seed_curl', name: 'Curl bíceps barra Z', category: 'Brazo', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], muscles: ['biceps'], defaultSets: 3, targetReps: '8-12', notes: 'Codos pegados al torso sin impulso', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_db_curl', name: 'Curl alterno mancuernas', category: 'Brazo', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], muscles: ['biceps'], defaultSets: 3, targetReps: '10-12', notes: 'Supinación progresiva al subir', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_hammer_curl', name: 'Curl martillo', category: 'Brazo', primaryMuscles: ['biceps', 'forearms'], secondaryMuscles: [], muscles: ['biceps', 'forearms'], defaultSets: 3, targetReps: '10-12', notes: 'Agarre neutro enfocando braquiorradial', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_preacher_curl', name: 'Curl predicador (preacher)', category: 'Brazo', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], muscles: ['biceps'], defaultSets: 3, targetReps: '10-12', notes: 'Bajada controlada sin hiperextender codo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_conc_curl', name: 'Curl concentrado', category: 'Brazo', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], muscles: ['biceps'], defaultSets: 3, targetReps: '10-15', notes: 'Aislamiento estricto apoyado en muslo', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_cable_curl', name: 'Curl en polea baja', category: 'Brazo', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], muscles: ['biceps'], defaultSets: 3, targetReps: '12-15', notes: 'Tensión continua en todo el rango', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_triceps', name: 'Extensión tríceps polea (cuerda/barra)', category: 'Brazo', primaryMuscles: ['triceps'], secondaryMuscles: [], muscles: ['triceps'], defaultSets: 3, targetReps: '10-15', notes: 'Bloqueo completo abajo con hombros fijos', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_skullcrusher', name: 'Press francés', category: 'Brazo', primaryMuscles: ['triceps'], secondaryMuscles: ['forearms'], muscles: ['triceps'], defaultSets: 3, targetReps: '8-12', notes: 'Barra Z hacia la frente o detrás de cabeza', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_oh_triceps', name: 'Extensión tríceps sobre cabeza', category: 'Brazo', primaryMuscles: ['triceps'], secondaryMuscles: ['abs'], muscles: ['triceps'], defaultSets: 3, targetReps: '10-15', notes: 'Máximo estiramiento de la cabeza larga', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },

        // CORE (6)
        { id: 'ex_seed_plank', name: 'Plancha abdominal', category: 'Core', primaryMuscles: ['abs'], secondaryMuscles: ['obliques', 'lower_back'], muscles: ['abs'], defaultSets: 3, targetReps: '45-60s', notes: 'Respiración controlada y retroversión pélvica', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_side_plank', name: 'Plancha lateral', category: 'Core', primaryMuscles: ['obliques'], secondaryMuscles: ['abs', 'glutes'], muscles: ['obliques'], defaultSets: 3, targetReps: '30-45s', notes: 'Cuerpo alineado sin hundir la cadera', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_cable_crunch', name: 'Crunch en polea alta', category: 'Core', primaryMuscles: ['abs'], secondaryMuscles: ['obliques'], muscles: ['abs'], defaultSets: 3, targetReps: '12-15', notes: 'Flexionar columna torácica, cadera fija', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_hanging_leg_raise', name: 'Elevaciones de piernas colgado', category: 'Core', primaryMuscles: ['abs'], secondaryMuscles: ['obliques', 'forearms'], muscles: ['abs'], defaultSets: 3, targetReps: '10-15', notes: 'Bascular pelvis hacia arriba sin columpiarse', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_ab_wheel', name: 'Rueda abdominal', category: 'Core', primaryMuscles: ['abs', 'lower_back'], secondaryMuscles: ['obliques', 'lats'], muscles: ['abs', 'lower_back'], defaultSets: 3, targetReps: '8-12', notes: 'Extensión progresiva bloqueando glúteo y abdomen', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 },
        { id: 'ex_seed_pallof_press', name: 'Press Pallof', category: 'Core', primaryMuscles: ['obliques', 'abs'], secondaryMuscles: ['delts'], muscles: ['obliques', 'abs'], defaultSets: 3, targetReps: '10-12', notes: 'Antirrotación con pausa 2s extendido', lastWeightKg: 0, lastReps: 0, lastSets: 0, lastRpe: null, lastPerformedAt: null, prWeightKg: 0, pr1RM: 0 }
      ];

      function normalizeWorkoutNameKey(name) {
        return String(name || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .trim();
      }

      function mergeDefaultWorkoutCatalog(existingCatalog, deletedIds = []) {
        const delSet = new Set(Array.isArray(deletedIds) ? deletedIds.map(String) : []);
        const normalizedExisting = (Array.isArray(existingCatalog) ? existingCatalog : [])
          .map(normalizeWorkoutCatalogItem)
          .filter(c => c && !delSet.has(c.id));
        const seenIds = new Set(normalizedExisting.map(c => c.id));
        const seenNames = new Set(normalizedExisting.map(c => normalizeWorkoutNameKey(c.name)).filter(Boolean));
        const result = [...normalizedExisting];
        DEFAULT_WORKOUT_CATALOG.forEach(seed => {
          if (!seed || delSet.has(seed.id)) return;
          const seedNameKey = normalizeWorkoutNameKey(seed.name);
          if (seenIds.has(seed.id) || (seedNameKey && seenNames.has(seedNameKey))) return;
          const item = normalizeWorkoutCatalogItem(seed);
          if (item) {
            result.push(item);
            seenIds.add(item.id);
            if (seedNameKey) seenNames.add(seedNameKey);
          }
        });
        return result;
      }

      function createDefaultRunBlockForEffort(effortType = 'intervals', idx = 1) {
        const key = String(effortType || 'intervals').toLowerCase();
        const id = `blk_${idx}_${Math.random().toString(36).slice(2, 5)}`;
        if (key === 'fartlek') {
          return {
            id, kind: 'fartlek', reps: 6, mode: 'time', fastUnit: 'time', distanceM: 400, repTimeSec: 120, targetPace: '4:05',
            restSec: 0, recoveryMode: 'time', recoveryUnit: 'time', recoveryTimeSec: 120, recoveryDistanceM: 300, recoveryPace: '5:30', label: ''
          };
        }
        if (key === 'tempo' || key === 'long' || key === 'base' || key === 'easy' || key === 'race') {
          const distMap = { tempo: 5000, long: 14000, base: 8000, easy: 6000, race: 10000 };
          const paceMap = { tempo: '4:30', long: '5:05', base: '5:00', easy: '5:40', race: '4:15' };
          const modeVal = key === 'tempo' ? 'time' : 'distance';
          return {
            id, kind: 'steady', reps: 1, mode: modeVal, fastUnit: modeVal === 'time' ? 'time' : 'm',
            distanceM: distMap[key] || 6000, repTimeSec: key === 'tempo' ? 1200 : 1800,
            targetPace: paceMap[key] || '4:45', restSec: 0,
            recoveryMode: 'time', recoveryUnit: 'time', recoveryTimeSec: 0, recoveryDistanceM: 0, recoveryPace: '', label: ''
          };
        }
        return {
          id, kind: 'intervals', reps: 6, mode: 'distance', fastUnit: 'm', distanceM: 600, repTimeSec: 180,
          targetPace: '4:00', restSec: 90,
          recoveryMode: 'time', recoveryUnit: 'time', recoveryTimeSec: 0, recoveryDistanceM: 0, recoveryPace: '', label: ''
        };
      }

      function normalizeRunBlock(rawBlk, fallbackEffort = 'intervals', idx = 1) {
        const def = createDefaultRunBlockForEffort(fallbackEffort, idx);
        if (!rawBlk || typeof rawBlk !== 'object') return def;
        const kind = (rawBlk.kind === 'steady' || rawBlk.kind === 'fartlek' || rawBlk.kind === 'intervals')
          ? rawBlk.kind
          : def.kind;
        const reps = kind === 'steady'
          ? Math.max(1, Math.min(20, parseInt(rawBlk.reps, 10) || 1))
          : Math.max(1, Math.min(50, parseInt(rawBlk.reps, 10) || def.reps));
        const fastUnit = (rawBlk.fastUnit === 'time' || rawBlk.fastUnit === 'm')
          ? rawBlk.fastUnit
          : (rawBlk.mode === 'time' ? 'time' : (rawBlk.mode === 'distance' ? 'm' : (def.fastUnit || (def.mode === 'time' ? 'time' : 'm'))));
        const mode = fastUnit === 'time' ? 'time' : 'distance';
        const recoveryUnit = (rawBlk.recoveryUnit === 'm' || rawBlk.recoveryUnit === 'time')
          ? rawBlk.recoveryUnit
          : (rawBlk.recoveryMode === 'distance' ? 'm' : (rawBlk.recoveryMode === 'time' ? 'time' : (def.recoveryUnit || 'time')));
        const recoveryMode = recoveryUnit === 'm' ? 'distance' : 'time';
        return {
          id: String(rawBlk.id || def.id),
          kind,
          reps,
          mode,
          fastUnit,
          distanceM: rawBlk.distanceM !== undefined ? Math.max(0, Math.round(Number(rawBlk.distanceM) || 0)) : def.distanceM,
          repTimeSec: rawBlk.repTimeSec !== undefined ? Math.max(0, Math.round(Number(rawBlk.repTimeSec) || 0)) : def.repTimeSec,
          targetPace: String(rawBlk.targetPace !== undefined ? rawBlk.targetPace : def.targetPace).trim(),
          restSec: rawBlk.restSec !== undefined ? Math.max(0, Math.round(Number(rawBlk.restSec) || 0)) : (kind === 'steady' ? 0 : def.restSec),
          recoveryMode,
          recoveryUnit,
          recoveryTimeSec: rawBlk.recoveryTimeSec !== undefined ? Math.max(0, Math.round(Number(rawBlk.recoveryTimeSec) || 0)) : def.recoveryTimeSec,
          recoveryDistanceM: rawBlk.recoveryDistanceM !== undefined ? Math.max(0, Math.round(Number(rawBlk.recoveryDistanceM) || 0)) : def.recoveryDistanceM,
          recoveryPace: String(rawBlk.recoveryPace !== undefined ? rawBlk.recoveryPace : def.recoveryPace).trim(),
          label: String(rawBlk.label || '').trim()
        };
      }

      function normalizeRunIntervals(raw, effortType = 'intervals') {
        const fallbackEff = effortType || 'intervals';
        if (!raw || typeof raw !== 'object') {
          const b0 = createDefaultRunBlockForEffort(fallbackEff, 1);
          return {
            enabled: false,
            warmupKm: fallbackEff === 'easy' || fallbackEff === 'base' ? 0 : 2,
            cooldownKm: fallbackEff === 'easy' || fallbackEff === 'base' ? 0 : 1.5,
            manualKmOverride: false,
            blocks: [b0],
            reps: b0.reps,
            mode: b0.mode,
            distanceM: b0.distanceM,
            repTimeSec: b0.repTimeSec,
            targetPace: b0.targetPace,
            restSec: b0.restSec
          };
        }
        const rawBlocks = (Array.isArray(raw.blocks) && raw.blocks.length > 0)
          ? raw.blocks
          : [{
              id: 'blk_1',
              kind: (fallbackEff === 'tempo' || fallbackEff === 'long') && (Number(raw.reps) || 1) === 1 ? 'steady' : (fallbackEff === 'fartlek' ? 'fartlek' : 'intervals'),
              reps: raw.reps !== undefined ? raw.reps : 6,
              mode: raw.mode === 'time' ? 'time' : 'distance',
              distanceM: raw.distanceM !== undefined ? raw.distanceM : 600,
              repTimeSec: raw.repTimeSec !== undefined ? raw.repTimeSec : 180,
              targetPace: raw.targetPace !== undefined ? raw.targetPace : '4:00',
              restSec: raw.restSec !== undefined ? raw.restSec : 90
            }];
        const blocks = rawBlocks.map((b, i) => normalizeRunBlock(b, fallbackEff, i + 1));
        const first = blocks[0];
        return {
          enabled: Boolean(raw.enabled),
          warmupKm: (raw.warmupKm !== undefined && raw.warmupKm !== null) ? Math.max(0, Number(raw.warmupKm) || 0) : 2,
          cooldownKm: (raw.cooldownKm !== undefined && raw.cooldownKm !== null) ? Math.max(0, Number(raw.cooldownKm) || 0) : 1.5,
          manualKmOverride: Boolean(raw.manualKmOverride),
          blocks,
          reps: first.reps,
          mode: first.mode,
          distanceM: first.distanceM,
          repTimeSec: first.repTimeSec,
          targetPace: first.targetPace,
          restSec: first.restSec
        };
      }

      function normalizeRunningTemplateItem(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const label = String(raw.label || raw.name || '').trim();
        if (!label) return null;
        const effortType = (raw.effortType && RUNNING_EFFORT_MAP[raw.effortType]) ? raw.effortType : 'base';
        const intervals = normalizeRunIntervals(raw.intervals || { enabled: false }, effortType);
        const km = Math.max(0, Number(raw.km) || 0);
        const durationMin = Math.max(0, Number(raw.durationMin) || 0);
        const rpe = (raw.rpe !== undefined && raw.rpe !== null && raw.rpe !== '') ? Math.max(1, Math.min(10, Math.round(Number(raw.rpe)))) : null;
        return {
          id: String(raw.id || `run_tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
          label,
          effortType,
          km: Number(km.toFixed(2)),
          durationMin: Number(durationMin.toFixed(1)),
          rpe,
          structured: Boolean(intervals.enabled),
          intervals,
          notes: String(raw.notes || '').trim(),
          updatedAt: String(raw.updatedAt || new Date().toISOString())
        };
      }

      function normalizeRunSession(rawSess, fallbackType = 'Rodaje') {
        const base = (rawSess && typeof rawSess === 'object')
          ? Object.assign({}, rawSess)
          : { type: (typeof rawSess === 'string' && rawSess) ? rawSess : fallbackType, km: 0.0, custom: '' };
        base.type = String(base.type || fallbackType || 'Rodaje');
        base.km = Math.max(0, Number(base.km) || 0);
        base.custom = String(base.custom || '');
        if (base.effortType !== undefined && base.effortType !== null && base.effortType !== '') {
          const cleanEffort = String(base.effortType).trim().toLowerCase();
          base.effortType = RUNNING_EFFORT_MAP[cleanEffort] ? cleanEffort : null;
        }
        if (base.durationMin !== undefined && base.durationMin !== null && base.durationMin !== '') {
          const dVal = Number(base.durationMin);
          base.durationMin = Number.isFinite(dVal) && dVal >= 0 ? dVal : 0;
        }
        if (base.avgBpm !== undefined && base.avgBpm !== null && base.avgBpm !== '') {
          const bVal = Number(base.avgBpm);
          base.avgBpm = Number.isFinite(bVal) && bVal > 0 ? Math.round(bVal) : null;
        }
        if (base.rpe !== undefined && base.rpe !== null && base.rpe !== '') {
          const rVal = Number(base.rpe);
          base.rpe = Number.isFinite(rVal) ? Math.max(1, Math.min(10, Math.round(rVal))) : null;
        } else {
          base.rpe = null;
        }
        if (base.intervals && typeof base.intervals === 'object') {
          base.intervals = normalizeRunIntervals(base.intervals, base.effortType || 'intervals');
        }
        return base;
      }

      function normalizeWorkoutCatalogItem(item) {
        if (!item || typeof item !== 'object') return null;
        const name = String(item.name || '').trim();
        if (!name) return null;
        const prim = Array.isArray(item.primaryMuscles) && item.primaryMuscles.length > 0
          ? item.primaryMuscles.map(String)
          : (Array.isArray(item.muscles) ? item.muscles.map(String) : []);
        const sec = Array.isArray(item.secondaryMuscles) ? item.secondaryMuscles.map(String) : [];
        const catRaw = String(item.category || '').trim();
        return {
          id: String(item.id || `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
          name,
          category: DEFAULT_WORKOUT_CATEGORIES.includes(catRaw) ? catRaw : (catRaw || 'Fullbody'),
          primaryMuscles: prim,
          secondaryMuscles: sec,
          muscles: [...prim],
          defaultSets: Math.max(1, Math.min(20, parseInt(item.defaultSets, 10) || 3)),
          targetReps: String(item.targetReps || '8-12').trim() || '8-12',
          notes: String(item.notes || '').trim(),
          lastWeightKg: Math.max(0, Number(item.lastWeightKg) || 0),
          lastReps: Math.max(0, parseInt(item.lastReps, 10) || 0),
          lastSets: Math.max(0, parseInt(item.lastSets, 10) || 0),
          lastRpe: (item.lastRpe !== undefined && item.lastRpe !== null && item.lastRpe !== '') ? Number(item.lastRpe) : null,
          lastPerformedAt: item.lastPerformedAt ? String(item.lastPerformedAt) : null,
          prWeightKg: Math.max(0, Number(item.prWeightKg) || 0),
          pr1RM: Math.max(0, Number(item.pr1RM) || 0),
          updatedAt: item.updatedAt ? String(item.updatedAt) : null
        };
      }

      function normalizeWorkoutTemplateItem(tpl) {
        if (!tpl || typeof tpl !== 'object') return null;
        const name = String(tpl.name || '').trim();
        if (!name) return null;
        const exList = Array.isArray(tpl.exercises)
          ? tpl.exercises.map(ex => {
              if (!ex || typeof ex !== 'object') return null;
              const exName = String(ex.name || '').trim();
              if (!exName) return null;

              const rawSetsDetail = Array.isArray(ex.setsDetail) ? ex.setsDetail : null;
              const cleanSetsDetail = rawSetsDetail
                ? rawSetsDetail.map(sd => {
                    if (!sd || typeof sd !== 'object') return null;
                    const kgRaw = sd.weightKg !== undefined ? sd.weightKg : (sd.weight !== undefined ? sd.weight : sd.kg);
                    const kgNum = (kgRaw !== undefined && kgRaw !== null && kgRaw !== '') ? Number(kgRaw) : null;
                    const cleanKg = (kgNum !== null && Number.isFinite(kgNum) && kgNum >= 0) ? Number(kgNum.toFixed(2)) : 0;
                    const repsRaw = sd.reps !== undefined ? sd.reps : sd.targetReps;
                    const repsStr = (repsRaw !== undefined && repsRaw !== null && String(repsRaw).trim() !== '')
                      ? (Number.isFinite(Number(repsRaw)) ? Math.max(1, parseInt(repsRaw, 10)) : String(repsRaw).trim())
                      : null;
                    const rpeRaw = (sd.rpe !== undefined && sd.rpe !== null && sd.rpe !== '') ? Number(sd.rpe) : null;
                    const item = { weightKg: cleanKg };
                    if (repsStr !== null) item.reps = repsStr;
                    if (rpeRaw !== null && Number.isFinite(rpeRaw)) item.rpe = Math.max(1, Math.min(10, Number(rpeRaw.toFixed(1))));
                    return item;
                  }).filter(Boolean)
                : null;

              const rawWeights = Array.isArray(ex.weights) ? ex.weights : null;
              const cleanWeights = rawWeights
                ? rawWeights
                    .map(w => Number(w))
                    .filter(w => Number.isFinite(w) && w >= 0)
                    .map(w => Number(w.toFixed(2)))
                : null;

              const rawWeightKg = ex.weightKg !== undefined ? ex.weightKg : (ex.weight !== undefined ? ex.weight : ex.kg);
              const parsedWeightKg = (rawWeightKg !== undefined && rawWeightKg !== null && rawWeightKg !== '')
                ? Number(rawWeightKg)
                : null;
              let cleanWeightKg = (parsedWeightKg !== null && Number.isFinite(parsedWeightKg) && parsedWeightKg >= 0)
                ? Number(parsedWeightKg.toFixed(2))
                : null;

              if (cleanWeightKg === null && cleanWeights && cleanWeights.length > 0) {
                cleanWeightKg = cleanWeights[0];
              } else if (cleanWeightKg === null && cleanSetsDetail && cleanSetsDetail.length > 0) {
                const firstSdKg = cleanSetsDetail.find(sd => sd.weightKg > 0)?.weightKg ?? cleanSetsDetail[0].weightKg;
                if (Number.isFinite(firstSdKg)) cleanWeightKg = firstSdKg;
              }

              const explicitSets = parseInt(ex.sets, 10);
              const inferredSets = (cleanSetsDetail && cleanSetsDetail.length > 0)
                ? cleanSetsDetail.length
                : ((cleanWeights && cleanWeights.length > 0) ? cleanWeights.length : 3);
              const setsCount = Math.max(1, Math.min(20, (Number.isFinite(explicitSets) && explicitSets > 0) ? explicitSets : inferredSets));

              const normalized = {
                exerciseId: ex.exerciseId ? String(ex.exerciseId) : null,
                name: exName,
                sets: setsCount,
                targetReps: String(ex.targetReps || ex.reps || '8-12').trim() || '8-12',
                notes: String(ex.notes || '').trim()
              };
              if (cleanWeightKg !== null) normalized.weightKg = cleanWeightKg;
              if (cleanWeights && cleanWeights.length > 0) normalized.weights = cleanWeights;
              if (cleanSetsDetail && cleanSetsDetail.length > 0) normalized.setsDetail = cleanSetsDetail;
              return normalized;
            }).filter(Boolean)
          : [];
        return {
          id: String(tpl.id || `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
          name,
          gymType: String(tpl.gymType || 'Torso').trim() || 'Torso',
          notes: String(tpl.notes || '').trim(),
          exercises: exList,
          createdAt: Number(tpl.createdAt) || Date.now(),
          updatedAt: Number(tpl.updatedAt) || Date.now()
        };
      }

      const DEFAULT_FINANCE_CATEGORIES = [
        { id: 'cat_super', name: 'Súper', iconId: 'cart', excludeFromWeeklyByDefault: false },
        { id: 'cat_cafe', name: 'Café', iconId: 'coffee', excludeFromWeeklyByDefault: false },
        { id: 'cat_ocio', name: 'Ocio', iconId: 'beer', excludeFromWeeklyByDefault: false },
        { id: 'cat_transporte', name: 'Transporte', iconId: 'car', excludeFromWeeklyByDefault: false },
        { id: 'cat_compras', name: 'Compras', iconId: 'tag', excludeFromWeeklyByDefault: false },
        { id: 'cat_salud', name: 'Salud', iconId: 'heart', excludeFromWeeklyByDefault: true },
        { id: 'cat_regalos', name: 'Regalos', iconId: 'gift', excludeFromWeeklyByDefault: true },
        { id: 'cat_otros', name: 'Otros', iconId: 'layers', excludeFromWeeklyByDefault: false }
      ];

      function stripCategoryEmoji(raw) {
        if (!raw) return '';
        return String(raw)
          .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, '')
          .replace(/\s+/g, ' ')
          .trim();
      }

      function inferIconIdForCategory(rawCat) {
        const str = String(rawCat || '');
        const clean = stripCategoryEmoji(str).toLowerCase();
        if (typeof SVG_ICON_LIBRARY !== 'undefined' && SVG_ICON_LIBRARY[clean]) return clean;
        if (str.includes('🛒') || /super|mercado|aliment|comida|despensa/.test(clean)) return 'cart';
        if (str.includes('☕') || /caf[eé]|desayuno|merienda|barista/.test(clean)) return 'coffee';
        if (str.includes('🍻') || str.includes('🍺') || /ocio|fiesta|cine|copa|salid/.test(clean)) return 'beer';
        if (str.includes('🚗') || str.includes('🚇') || /transporte|metro|bus|gasolina|coche|uber|taxi|tren/.test(clean)) return 'car';
        if (str.includes('🏥') || str.includes('💊') || str.includes('🏋') || /salud|dentista|m[eé]dic|farmac|gym|fisio/.test(clean)) return 'heart';
        if (str.includes('🎁') || /regal|cumple|sorpresa|detalle/.test(clean)) return 'gift';
        if (str.includes('✈') || /viaje|vuelo|hotel|escapad/.test(clean)) return 'plane';
        if (str.includes('🏠') || /hogar|casa|alquiler|luz|agua|piso/.test(clean)) return 'home';
        if (str.includes('📱') || /suscrip|m[oó]vil|app|stream|internet/.test(clean)) return 'smartphone';
        if (/compra|ropa|moda|tech|puntual|extra/.test(clean)) return 'tag';
        if (/restaurante|cena|almuerzo|taper/.test(clean)) return 'utensils';
        return 'layers';
      }

      function resolveCategoryMeta(catName, stOverride = null) {
        const refState = stOverride || (typeof state !== 'undefined' ? state : null);
        const clean = stripCategoryEmoji(catName) || 'Otros';
        const cats = (refState && refState.financeSettings && Array.isArray(refState.financeSettings.customCategories))
          ? refState.financeSettings.customCategories
          : DEFAULT_FINANCE_CATEGORIES;
        const found = cats.find(c => c && stripCategoryEmoji(c.name).toLowerCase() === clean.toLowerCase());
        if (found) {
          const validIcon = found.iconId && (typeof SVG_ICON_LIBRARY === 'undefined' || SVG_ICON_LIBRARY[found.iconId]);
          return {
            id: found.id || null,
            name: stripCategoryEmoji(found.name) || clean,
            iconId: validIcon ? found.iconId : inferIconIdForCategory(found.emoji || found.name),
            excludeFromWeeklyByDefault: Boolean(found.excludeFromWeeklyByDefault)
          };
        }
        const lower = clean.toLowerCase();
        const autoExcl = /^(salud|dentista|m[eé]dico|farmacia|regalos?|extraordinari[oa]s?|viajes?)$/i.test(lower);
        return {
          id: null,
          name: clean,
          iconId: inferIconIdForCategory(catName),
          excludeFromWeeklyByDefault: autoExcl
        };
      }

      function renderCategoryIcon(catName, className = 'w-3.5 h-3.5 text-theme-main', stOverride = null) {
        const meta = resolveCategoryMeta(catName, stOverride);
        return typeof renderItemIcon === 'function' ? renderItemIcon(meta.iconId || 'layers', className, 'layers') : '';
      }

      // ESTADO DEL MINI-CALENDARIO DE NOTAS
      let miniCalendarState = {
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
        selectedDateStr: null,
        isCollapsed: false
      };

      // AUDIO API
      let audioCtx = null;

      // Helper de compatibilidad para iconos vectoriales
      function renderIcon(iconId, className, fallback) {
        return typeof renderItemIcon === 'function' ? renderItemIcon(iconId, className, fallback) : '';
      }
      window.renderIcon = renderIcon;

      function getAudioContext() {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
      }

      function playTone(freq, duration, type = 'sine', gainVal = 0.15) {
        try {
          const volFactor = ((state && state.pomo && state.pomo.volume !== undefined) ? state.pomo.volume : 80) / 100;
          if (volFactor <= 0) return;
          const ctx = getAudioContext();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, ctx.currentTime);
          gain.gain.setValueAtTime(gainVal * volFactor, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + duration);
        } catch (_) {}
      }

      function triggerHaptic(type = 'light') {
        if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.haptic === 'function') {
          window.PlatformBridge.haptic(type);
          return;
        }
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            if (type === 'light') navigator.vibrate(10);
            else if (type === 'medium') navigator.vibrate(20);
            else if (type === 'success') navigator.vibrate([15, 40, 20]);
            else if (type === 'warning') navigator.vibrate([25, 50, 25]);
          } catch (_) {}
        }
      }
      window.triggerHaptic = triggerHaptic;

      function playTickSound() {
        playTone(880, 0.04, 'sine', 0.08);
        triggerHaptic('light');
      }

      // SINTETIZADOR DE AUDIO WAV EN MEMORIA (Inmunidad al reposo y segundo plano en móviles)
      function createToneWavDataUri(type = 'silence', durationMs = 1500, volume = 0.8) {
        const sampleRate = 22050;
        const numSamples = Math.floor(sampleRate * (durationMs / 1000));
        const samples = new Float32Array(numSamples);

        if (type === 'silence') {
          // Micro-dither inaudible para mantener activo el bus de audio sin apagado de pantalla en iOS
          for (let i = 0; i < numSamples; i++) {
            samples[i] = (Math.random() - 0.5) * 0.0002;
          }
        } else if (type === 'bowl') {
          const freqs = [261.63, 392.00, 523.25];
          for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            const decay = Math.exp(-t * 2.0);
            let s = 0;
            freqs.forEach((f, idx) => {
              s += Math.sin(2 * Math.PI * f * t) * (0.4 / (idx + 1));
            });
            samples[i] = s * decay * volume;
          }
        } else if (type === 'bell') {
          const freqs = [587.33, 880, 1174.66, 1760];
          for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            const decay = Math.exp(-t * 3.0);
            let s = 0;
            freqs.forEach((f, idx) => {
              s += Math.sin(2 * Math.PI * f * t) * (0.35 / (idx + 1));
            });
            samples[i] = s * decay * volume;
          }
        } else if (type === 'chord') {
          const freqs = [440, 554.37, 659.25, 880];
          for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            const decay = Math.exp(-t * 2.5);
            let s = 0;
            freqs.forEach(f => {
              s += (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * f * t)) * 0.25;
            });
            samples[i] = s * decay * volume;
          }
        } else if (type === 'pulse') {
          for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            const f = t < 0.15 ? 784 : (t < 0.3 ? 0 : 987.77);
            const amp = (t < 0.12 || (t > 0.3 && t < 0.45)) ? 0.3 : 0;
            samples[i] = (Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1) * amp * volume;
          }
        } else {
          for (let i = 0; i < numSamples; i++) {
            const t = i / sampleRate;
            samples[i] = Math.sin(2 * Math.PI * 440 * t) * Math.exp(-t * 3) * volume;
          }
        }

        const buffer = new ArrayBuffer(44 + numSamples * 2);
        const view = new DataView(buffer);
        function writeString(v, off, str) {
          for (let j = 0; j < str.length; j++) v.setUint8(off + j, str.charCodeAt(j));
        }
        writeString(view, 0, 'RIFF');
        view.setUint32(4, 36 + numSamples * 2, true);
        writeString(view, 8, 'WAVE');
        writeString(view, 12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeString(view, 36, 'data');
        view.setUint32(40, numSamples * 2, true);

        let offset = 44;
        for (let i = 0; i < numSamples; i++) {
          const s = Math.max(-1, Math.min(1, samples[i]));
          view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
          offset += 2;
        }
        let binary = '';
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        return 'data:audio/wav;base64,' + (typeof btoa === 'function' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64'));
      }
      window.createToneWavDataUri = createToneWavDataUri;

      function startPomoKeepAlive() {
        // No-op para iPadOS/iOS: evitamos crear y reproducir Audio() para no pausar reproductores de música (Spotify, Apple Music).
      }
      window.startPomoKeepAlive = startPomoKeepAlive;

      function stopPomoKeepAlive() {
        // No-op
      }
      window.stopPomoKeepAlive = stopPomoKeepAlive;

      function playPomoAlarmAudio(type) {
        // En iOS/iPadOS usamos exclusivamente Web Audio API a través de playSoundAlarm
        playSoundAlarm(type);
      }
      window.playPomoAlarmAudio = playPomoAlarmAudio;

      function syncPomoImmediate() {
        saveState();
        if (typeof syncGdriveCloud === 'function' && typeof canAutoSyncGdrive === 'function' && canAutoSyncGdrive()) {
          syncGdriveCloud(false, true); // forzar subida inmediata
        }
      }
      window.syncPomoImmediate = syncPomoImmediate;

      // Polling liviano cada 60 segundos en primer plano (bloqueado si hay edición local pendiente de subir)
      if (typeof window !== 'undefined') {
        setInterval(() => {
          if (document.visibilityState === 'visible' && typeof canAutoSyncGdrive === 'function' && canAutoSyncGdrive() && !isGdriveSyncing) {
            if (typeof hasLocalPendingSync === 'function' && hasLocalPendingSync()) {
              return; // Dejar que la subida debounced local termine primero sin competir con descargas
            }
            syncGdriveCloud(true, false, false, true); // comprobar en silencio total
          }
        }, 60000);
      }

      function playSoundAlarm(type = 'bowl') {
        try {
          const volFactor = ((state && state.pomo && state.pomo.volume !== undefined) ? state.pomo.volume : 80) / 100;
          if (volFactor <= 0 || type === 'silent') return;
          const ctx = getAudioContext();
          if (type === 'bowl') {
            [261.63, 392.00, 523.25].forEach((f, i) => {
              setTimeout(() => playTone(f, 2.4, 'sine', 0.12 * volFactor), i * 180);
            });
          } else if (type === 'chord') {
            [440, 554.37, 659.25, 880].forEach((f, i) => {
              setTimeout(() => playTone(f, 0.65, 'triangle', 0.1 * volFactor), i * 85);
            });
          } else if (type === 'bell') {
            // Campana Cristalina: brillo limpio y resonancia cristalina
            [587.33, 880, 1174.66, 1760].forEach((f, i) => {
              setTimeout(() => playTone(f, 1.8, 'sine', (0.09 / (i + 1)) * volFactor), i * 60);
            });
          } else if (type === 'pulse') {
            // Pulso Digital: doble pulso moderno estilo smartwatch
            playTone(784, 0.08, 'square', 0.08 * volFactor);
            setTimeout(() => playTone(987.77, 0.12, 'square', 0.08 * volFactor), 120);
          } else {
            playTone(440, 0.5, 'sine', 0.2 * volFactor);
          }
        } catch (_) {}
      }

      let titleFlashInterval = null;
      let screenFlashTimeout = null;
      function triggerPomoAlert(phase, sound) {
        // 1. Sonido escalado por volumen (no sonará si está en 'silent')
        playSoundAlarm(sound || (state?.pomo?.sound) || 'bowl');

        // 2. Alerta visual perimetral de pantalla (#zenScreenFlash) con parpadeo de alta visibilidad
        const flashEl = document.getElementById('zenScreenFlash');
        if (flashEl) {
          if (screenFlashTimeout) clearTimeout(screenFlashTimeout);
          flashEl.classList.remove('hidden');
          flashEl.classList.add('zen-flash-active');
          screenFlashTimeout = setTimeout(() => {
            flashEl.classList.remove('zen-flash-active');
            flashEl.classList.add('hidden');
            screenFlashTimeout = null;
          }, 3500);
        }

        // 3. Destello de alerta dinámico en el título de la pestaña
        if (titleFlashInterval) clearInterval(titleFlashInterval);
        const originalTitle = document.title || 'Centro de Control';
        const alertTitle = phase === 'work' ? '¡ENFOQUE CUMPLIDO!' : '¡DESCANSO TERMINADO!';
        let flashStep = 0;
        titleFlashInterval = setInterval(() => {
          document.title = (flashStep % 2 === 0) ? alertTitle : originalTitle;
          flashStep++;
          if (flashStep >= 12) {
            clearInterval(titleFlashInterval);
            titleFlashInterval = null;
            document.title = originalTitle;
          }
        }, 500);

        // 4. Notificación de escritorio/sistema si está en segundo plano (Capacitor en móvil o Tauri nativo en Windows)
        if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.isNative === 'function' && window.PlatformBridge.isNative()) {
          window.PlatformBridge.haptic('success');
          if (typeof window.PlatformBridge.showImmediatePomodoroNotification === 'function') {
            window.PlatformBridge.showImmediatePomodoroNotification({
              phase,
              subject: state?.pomo?.selectedSubject
            });
          }
        } else if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.isTauriDesktop === 'function' && window.PlatformBridge.isTauriDesktop()) {
          if (typeof window.PlatformBridge.showImmediatePomodoroNotification === 'function') {
            window.PlatformBridge.showImmediatePomodoroNotification({
              phase,
              subject: state?.pomo?.selectedSubject
            });
          }
        } else if ('Notification' in window && Notification.permission === 'granted') {
          const notifTitle = 'Centro de Control - Pomodoro';
          const notifOpts = {
            body: phase === 'work' ? '¡Bloque de enfoque completado! Tómate un respiro merecido.' : '¡Descanso terminado! Volvamos al bloque de enfoque.',
            icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"%3E%3Ccircle cx="12" cy="12" r="10" fill="%231D4ED8"/%3E%3C/svg%3E'
          };
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration().then(reg => {
              if (reg && typeof reg.showNotification === 'function') {
                return reg.showNotification(notifTitle, notifOpts);
              }
              new Notification(notifTitle, notifOpts);
            }).catch(() => {
              try { new Notification(notifTitle, notifOpts); } catch (_) {}
            });
          } else {
            try { new Notification(notifTitle, notifOpts); } catch (_) {}
          }
        }
      }

      // Funciones de gestión de Wake Lock (evita que la pantalla se apague en iPad / tablets / móviles durante el Pomodoro)
      async function requestPomoWakeLock() {
        if ('wakeLock' in navigator) {
          try {
            if (!pomoWakeLock) {
              pomoWakeLock = await navigator.wakeLock.request('screen');
              pomoWakeLock.addEventListener('release', () => {
                pomoWakeLock = null;
              });
            }
          } catch (err) {
            // Wake Lock puede ser denegado por batería baja o configuración del sistema
            console.log('Wake Lock no disponible o denegado:', err);
          }
        }
      }

      async function releasePomoWakeLock() {
        if (pomoWakeLock) {
          try {
            await pomoWakeLock.release();
          } catch (_) {}
          pomoWakeLock = null;
        }
      }

      function getLocalDateStr(d = new Date()) {
        const dt = d instanceof Date ? d : new Date(d);
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const day = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
      window.getLocalDateStr = getLocalDateStr;

      function recordFocusSession(durationSec, opts = {}) {
        if (!state || !Number.isFinite(durationSec) || durationSec < 60) return null;
        if (!Array.isArray(state.focusSessions)) state.focusSessions = [];
        const p = state.pomo || {};
        const endedAt = opts.endedAt || Date.now();
        const startedAt = opts.startedAt || p.startedAt || (endedAt - durationSec * 1000);
        const endDate = new Date(endedAt);

        let linkedTaskTitle = opts.linkedTaskTitle || null;
        const taskId = opts.linkedTaskId !== undefined ? opts.linkedTaskId : (p.linkedTaskId || null);
        const taskList = opts.linkedTaskList !== undefined ? opts.linkedTaskList : (p.linkedTaskList || null);
        if (!linkedTaskTitle && taskId && taskList && state.lists && Array.isArray(state.lists[taskList]) && typeof findNodeAndParentInTree === 'function') {
          const foundTask = findNodeAndParentInTree(state.lists[taskList], taskId);
          if (foundTask && foundTask.node) linkedTaskTitle = foundTask.node.title || null;
        }

        let linkedHabitTitle = opts.linkedHabitTitle || null;
        const habitId = opts.linkedHabitId !== undefined ? opts.linkedHabitId : (p.linkedHabitId || null);
        if (!linkedHabitTitle && habitId && Array.isArray(state.customHabits)) {
          const h = state.customHabits.find(x => x && x.id === habitId);
          if (h) linkedHabitTitle = h.name || null;
        }

        const session = {
          id: 'fs_' + endedAt + '_' + Math.random().toString(36).slice(2, 6),
          startedAt,
          endedAt,
          durationSec: Math.round(durationSec),
          subject: opts.subject || p.selectedSubject || 'Estudio General',
          linkedTaskId: taskId,
          linkedTaskList: taskList,
          linkedTaskTitle,
          linkedHabitId: habitId,
          linkedHabitTitle,
          completedHabit: Boolean(opts.completedHabit),
          dateStr: getLocalDateStr(endDate),
          hourOfDay: new Date(startedAt).getHours()
        };
        state.focusSessions.unshift(session);
        if (state.focusSessions.length > 500) state.focusSessions = state.focusSessions.slice(0, 500);
        return session;
      }
      window.recordFocusSession = recordFocusSession;

      function completeLinkedPomoHabitIfAny() {
        const p = state?.pomo;
        if (!p || !p.linkedHabitId || p.autoCompleteLinkedHabit === false) return null;
        const habit = Array.isArray(state.customHabits) ? state.customHabits.find(h => h && h.id === p.linkedHabitId) : null;
        if (!habit) {
          p.linkedHabitId = null;
          return null;
        }
        const activeWk = (typeof MetricsEngine !== 'undefined' && typeof MetricsEngine.getActiveWeek === 'function')
          ? MetricsEngine.getActiveWeek()
          : (state.weeks && state.weeks[state.currentWeek]);
        if (!activeWk) return null;
        const todayIdx = (new Date().getDay() + 6) % 7;
        if (!activeWk.customHabitsData) activeWk.customHabitsData = {};
        if (!Array.isArray(activeWk.customHabitsData[habit.id])) {
          activeWk.customHabitsData[habit.id] = [null, null, null, null, null, null, null];
        }
        const curVal = activeWk.customHabitsData[habit.id][todayIdx];
        if (habit.blocksPerDay && habit.blocksPerDay > 1) {
          const arr = Array.isArray(curVal) ? curVal.slice() : Array(habit.blocksPerDay).fill(false);
          const nextIdx = arr.findIndex(v => !v);
          if (nextIdx !== -1) arr[nextIdx] = true;
          else arr[0] = true;
          activeWk.customHabitsData[habit.id][todayIdx] = arr;
        } else {
          activeWk.customHabitsData[habit.id][todayIdx] = true;
        }
        const completedName = habit.name || 'Hábito';
        p.linkedHabitId = null;
        return completedName;
      }

      function handlePomoPhaseExpired(expiredPhase, now = Date.now(), skipToast = false) {
        const p = state?.pomo;
        if (!p) return;
        p.isRunning = false;
        p.targetEndTime = null;
        p.lastTick = null;
        if (pomoTimerInterval) {
          clearInterval(pomoTimerInterval);
          pomoTimerInterval = null;
        }
        stopPomoKeepAlive();
        releasePomoWakeLock();
        if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.cancelPomodoroAlarm === 'function') {
          window.PlatformBridge.cancelPomodoroAlarm();
        }
        triggerPomoAlert(expiredPhase, p.sound);

        let completedHabitName = null;
        if (expiredPhase === 'work') {
          const durSec = Math.max(60, Math.round((p.studyMin || 25) * 60));
          completedHabitName = completeLinkedPomoHabitIfAny();
          recordFocusSession(durSec, {
            endedAt: now,
            startedAt: p.startedAt || (now - durSec * 1000),
            completedHabit: Boolean(completedHabitName)
          });
          p.startedAt = null;
        }

        // Avanzar a la siguiente fase
        p.phase = expiredPhase === 'work' ? 'rest' : 'work';
        p.timeLeft = (p.phase === 'work' ? p.studyMin : p.restMin) * 60;
        renderPomodoroUI();

        if (!skipToast && typeof app !== 'undefined' && app.showToast) {
          if (completedHabitName) {
            app.showToast(`Bloque completado y hábito "${completedHabitName}" marcado hoy.`, 'success', 4500);
          } else {
            app.showToast(`¡Tiempo de ${p.phase === 'work' ? 'Enfoque' : 'Descanso'}!`, 'info', 5000);
          }
        }
        if (typeof app !== 'undefined' && typeof app.renderFocusHistoryCard === 'function') {
          try { app.renderFocusHistoryCard(); } catch (_) {}
        }
        if (completedHabitName && typeof renderApp === 'function') {
          try { renderApp('habits'); } catch (_) {}
        }
        if (typeof syncPomoImmediate === 'function') syncPomoImmediate();
        else saveState();
      }

      // Sincronización precisa de Pomodoro contra el reloj de la vida real (Date.now)
      // Resuelve la congelación del temporizador al apagarse o bloquearse la pantalla en iPad / iOS / Android
      function syncPomoTime(now = Date.now()) {
        const p = state?.pomo;
        if (!p || !p.isRunning) return;

        if (p.targetEndTime) {
          if (p.targetEndTime > now) {
            const remaining = Math.max(0, Math.round((p.targetEndTime - now) / 1000));
            const elapsedSec = p.timeLeft - remaining;
            if (elapsedSec > 0 && p.phase === 'work') {
              p.effectiveSeconds = (p.effectiveSeconds || 0) + elapsedSec;
            }
            p.timeLeft = remaining;
            p.lastTick = now;
            renderPomodoroUI();
            return;
          } else {
            if (p.phase === 'work') {
              p.effectiveSeconds = (p.effectiveSeconds || 0) + p.timeLeft;
            }
            handlePomoPhaseExpired(p.phase, now, false);
            return;
          }
        }

        const lastTick = p.lastTick || now;
        const elapsedSec = Math.floor((now - lastTick) / 1000);
        if (elapsedSec <= 0) return;

        p.lastTick = now;

        if (p.timeLeft > elapsedSec) {
          p.timeLeft -= elapsedSec;
          if (p.phase === 'work') {
            p.effectiveSeconds = (p.effectiveSeconds || 0) + elapsedSec;
          }
          renderPomodoroUI();
        } else {
          const remainingInCurrent = p.timeLeft;
          if (p.phase === 'work') {
            p.effectiveSeconds = (p.effectiveSeconds || 0) + remainingInCurrent;
          }
          handlePomoPhaseExpired(p.phase, now, false);
        }
      }

      function checkAndResumePomo() {
        const p = state?.pomo;
        if (!p) return;
        if (p.isRunning && p.targetEndTime) {
          const now = Date.now();
          if (p.targetEndTime > now) {
            const remaining = Math.max(0, Math.round((p.targetEndTime - now) / 1000));
            const elapsedSec = Math.max(0, (Number(p.timeLeft) || 0) - remaining);
            if (elapsedSec > 0 && p.phase === 'work') {
              p.effectiveSeconds = (p.effectiveSeconds || 0) + elapsedSec;
            }
            p.timeLeft = remaining;
            p.lastTick = now;
            if (pomoTimerInterval) clearInterval(pomoTimerInterval);
            requestPomoWakeLock();
            pomoTimerInterval = setInterval(() => {
              syncPomoTime();
            }, 1000);
            if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.schedulePomodoroAlarm === 'function') {
              window.PlatformBridge.schedulePomodoroAlarm({
                targetEndTime: p.targetEndTime,
                phase: p.phase,
                subject: p.selectedSubject
              });
            }
          } else {
            if (p.phase === 'work' && (Number(p.timeLeft) || 0) > 0) {
              p.effectiveSeconds = (p.effectiveSeconds || 0) + Number(p.timeLeft);
            }
            handlePomoPhaseExpired(p.phase, now, true);
          }
          renderPomodoroUI();
        }
      }
      window.checkAndResumePomo = checkAndResumePomo;

      // ESTADO GLOBAL Y PERSISTENCIA
var state = null;
var pomoTimerInterval = null;
var pomoWakeLock = null;
var lastDeletedItem = null;
var undoTimeout = null;
var fileHandle = null;
var activeCustomModalContext = null;
var activeScheduleAddContext = null; // { dayIdx, classType: 'T' }
var activeCustomRunContext = null; // { dayIdx, sIdx }
var activeSubjectPromptContext = null; // { mode: 'add'|'rename', oldName }
      var activeSubtaskPromptContext = null; // { cat, itemId }
      var activeSubtaskSeriesContext = null; // { cat, itemId }
      var manualSeriesDates = {}; // { [idx]: { date, time } }
      var activeSmartDuplicateContext = null; // { cat, id }
      var activeMoveContext = null; // { cat, id, sourceNode }
      var moveModalExpandedIds = new Set();
      var activeActionsMenuContext = null; // { cat, id, node, isContainer, pinned }
      var activeExpenseMenuContext = null; // { expenseId }
      var activeHabitMenuContext = null; // { habitId }
      var activeClassMenuContext = null; // { dIdx, cIdx }
      var activeSubjectMenuContext = null; // { subjectName }
      var activeWorkspaceTabContext = null; // { wsId }
      var activeBaseModuleContext = null; // { moduleKey }
      var activeBaseModuleEditKey = null; // 'gym'|'run'|...
      var piggyModalCurrentType = 'deposit'; // 'deposit' | 'withdraw'
      var piggyModalCalculatedValue = 0;
      var customConfirmResolve = null;
      var customPromptResolve = null;
      var draggedItemData = null; // { cat, id }
      var touchDragTimer = null;
      var touchStartPos = { x: 0, y: 0 };
      var isTouchDragging = false;
      var currentTouchTargetEl = null;
      var datePickerState = {
        activeInput: null,
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
        selectedDateStr: ''
      };

      // ESTADO DE SELECCIÓN MÚLTIPLE DE NOTAS
      var selectedListItemIds = new Set();
      var lastSelectedId = null;
      var visibleListItemIds = [];
      var selectionModeActive = false;
      
      // PILA DE DESHACER (HISTORIAL GLOBAL PARA CTRL+Z)
      const undoStack = [];
      const MAX_UNDO = 35;

      function pushUndo(actionName = 'Acción') {
        try {
          if (!state) return;
          const snapshot = JSON.parse(JSON.stringify(state));
          undoStack.push({ actionName, snapshot });
          if (undoStack.length > MAX_UNDO) undoStack.shift();
        } catch (_) {}
      }
      if (typeof window !== 'undefined') {
        window.pushUndo = pushUndo;
        window.undoStack = undoStack;
      }

      // PERSISTENCIA DE MANEJADOR DE ARCHIVO DISCO / DRIVE VÍA INDEXEDDB
      const IDB_NAME = 'CENTRO_CONTROL_IDB';
      const IDB_STORE = 'handles';

      function openHandlesDB() {
        return new Promise((resolve, reject) => {
          if (!window.indexedDB) return reject(new Error('IndexedDB no disponible'));
          const req = indexedDB.open(IDB_NAME, 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
              db.createObjectStore(IDB_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }

      async function storeFileHandleInDB(handle) {
        try {
          const db = await openHandlesDB();
          return new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(handle, 'drive_file_handle');
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          });
        } catch (_) {}
      }

      async function clearStoredFileHandleFromDB() {
        try {
          const db = await openHandlesDB();
          return new Promise((resolve) => {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete('drive_file_handle');
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          });
        } catch (_) {}
      }
      async function getStoredFileHandleFromDB() {
        try {
          const db = await openHandlesDB();
          return new Promise((resolve) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get('drive_file_handle');
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          });
        } catch (_) {
          return null;
        }
      }

      // ========================================================
      // GOOGLE DRIVE CLOUD REST API SYNC ENGINE (PC, IPAD, IPHONE)
      // ========================================================
      const GOOGLE_CLIENT_ID = '476175954573-hnkthgi1rogipd4q2999oid916virp25.apps.googleusercontent.com';
      const GOOGLE_DRIVE_FILENAME = 'centro_control_data.json';
      const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
var gdriveAccessToken = localStorage.getItem('gdrive_access_token') || null;
var gdriveTokenExpiry = parseInt(localStorage.getItem('gdrive_token_expiry'), 10) || 0;
var gdriveUserEmail = localStorage.getItem('gdrive_user_email') || null;
var gdriveFileId = localStorage.getItem('gdrive_file_id') || null;
var tokenClient = null;
var isGdriveSyncing = false;
var isDriveRequestActive = false;
var lastDriveSyncTimestamp = 0;
var gdriveDebounceTimer = null;
var lastDriveHttpWas401 = false;

      function isNativeGoogleAuthPlatform() {
        return Boolean(
          typeof window !== 'undefined' &&
          window.PlatformBridge &&
          typeof window.PlatformBridge.isNative === 'function' &&
          window.PlatformBridge.isNative()
        );
      }

      function isTauriDesktopGoogleAuthPlatform() {
        return Boolean(
          typeof window !== 'undefined' &&
          window.PlatformBridge &&
          typeof window.PlatformBridge.isTauriDesktop === 'function' &&
          window.PlatformBridge.isTauriDesktop()
        );
      }

      function getAndroidOAuthClientId() {
        const customId = String((typeof state !== 'undefined' && state && state.mobileSettings && state.mobileSettings.androidOAuthClientId) ? state.mobileSettings.androidOAuthClientId : '').trim();
        if (customId) return customId;
        if (typeof window !== 'undefined' && window.PlatformBridge && window.PlatformBridge.DEFAULT_ANDROID_OAUTH_CLIENT_ID) {
          return window.PlatformBridge.DEFAULT_ANDROID_OAUTH_CLIENT_ID;
        }
        return '476175954573-5u8sott6sk1uqu6sra55qnnr823vuijd.apps.googleusercontent.com';
      }

      function canAutoSyncGdrive() {
        if (isGdriveConnected()) return true;
        return Boolean(gdriveUserEmail && isNativeGoogleAuthPlatform());
      }

      async function fetchGdriveUserEmail(accessToken) {
        if (!accessToken) return gdriveUserEmail || 'Conectado';
        try {
          const aboutRes = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)', {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          if (aboutRes.ok) {
            const aboutData = await aboutRes.json();
            const email = aboutData && aboutData.user && aboutData.user.emailAddress;
            if (email) return email;
          }
        } catch (_) {}
        try {
          const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${accessToken}` }
          });
          if (userRes.ok) {
            const uData = await userRes.json();
            if (uData && uData.email) return uData.email;
          }
        } catch (_) {}
        return gdriveUserEmail || 'Cuenta de Google';
      }

      async function hydrateNativeGoogleSession() {
        if (!isNativeGoogleAuthPlatform()) return false;
        if (!window.PlatformBridge || typeof window.PlatformBridge.restoreNativeGoogleSession !== 'function') return false;
        try {
          const restored = await window.PlatformBridge.restoreNativeGoogleSession();
          if (!restored) return false;
          if (!gdriveAccessToken && restored.accessToken) {
            gdriveAccessToken = restored.accessToken;
            localStorage.setItem('gdrive_access_token', gdriveAccessToken);
          }
          if ((!gdriveTokenExpiry || isNaN(gdriveTokenExpiry)) && restored.expiryMs) {
            gdriveTokenExpiry = restored.expiryMs;
            localStorage.setItem('gdrive_token_expiry', String(gdriveTokenExpiry));
          }
          if (!gdriveUserEmail && restored.userEmail) {
            gdriveUserEmail = restored.userEmail;
            localStorage.setItem('gdrive_user_email', gdriveUserEmail);
          }
          if (restored.hasRefreshToken && !isGdriveConnected()) {
            await ensureGdriveToken(false, false);
          }
          updateGdriveUI();
          return Boolean(gdriveAccessToken || restored.hasRefreshToken);
        } catch (_) {
          return false;
        }
      }

      function logDriveDebug(message, isError = false) {
        const box = document.getElementById('driveLiveDebugBox');
        const timeStr = new Date().toLocaleTimeString();
        const colorClass = isError ? 'text-theme-negative font-semibold' : 'text-stone-600 dark:text-slate-300';
        console.log(`[Drive ${timeStr}] ${message}`);
        if (box) {
          if (box.querySelector('.italic')) {
            box.innerHTML = '';
          }
          const line = document.createElement('div');
          line.className = `leading-tight text-[9.5px] truncate ${colorClass}`;
          line.textContent = `[${timeStr}] ${message}`;
          box.prepend(line);
          while (box.children.length > 30) {
            box.removeChild(box.lastChild);
          }
        }
      }
      window.logDriveDebug = logDriveDebug;
      window.clearDriveDebug = () => {
        const box = document.getElementById('driveLiveDebugBox');
        if (box) box.innerHTML = '<div class="italic text-stone-400 dark:text-slate-500">Sin eventos registrados</div>';
      };

      let last401ToastTime = 0;
      function handleDrive401(silent = false) {
        lastDriveHttpWas401 = true;
        gdriveAccessToken = null;
        gdriveTokenExpiry = 0;
        localStorage.removeItem('gdrive_access_token');
        localStorage.removeItem('gdrive_token_expiry');
        try { localStorage.setItem('cc_pending_cloud_sync', '1'); } catch (_) {}
        if (silent) return;
        updateGdriveUI('RENOVAR SESIÓN', 'bg-theme-warning-soft text-theme-warning border border-theme-warning/40');
        updateHeaderPendingSyncBadge();
        logDriveDebug('Error 401: Sesión de Google Drive expirada.', true);
        const now = Date.now();
        if (now - last401ToastTime > 15000) {
          last401ToastTime = now;
          if (window.renderSystemToast) {
            window.renderSystemToast('Sesión de Google Drive expirada. Pulsa Sincronizar para reconectar.', 'warning', 4000);
          }
        }
      }

      function updateHeaderPendingSyncBadge() {
        if (typeof document === 'undefined') return;
        const badge = document.getElementById('headerPendingSyncBadge');
        if (!badge) return;
        const isOffline = (typeof navigator !== 'undefined' && 'onLine' in navigator && !navigator.onLine);
        const hasPending = (typeof localStorage !== 'undefined') && (localStorage.getItem('cc_pending_cloud_sync') === '1' || localStorage.getItem('cc_pending_offline_sync') === 'true');
        if (isOffline) {
          badge.classList.remove('hidden');
          badge.textContent = 'Sin red';
          badge.title = 'Sin conexión: los cambios se guardan en local y se subirán al reconectar';
        } else if (hasPending && gdriveUserEmail) {
          badge.classList.remove('hidden');
          badge.textContent = 'Pendiente';
          badge.title = 'Hay cambios pendientes de sincronizar con Google Drive (clic para sincronizar)';
        } else {
          badge.classList.add('hidden');
        }
      }
      window.updateHeaderPendingSyncBadge = updateHeaderPendingSyncBadge;

      function getLocalDeviceId() {
        let devId = localStorage.getItem('cc_local_device_id');
        if (!devId) {
          devId = 'dev_' + Math.random().toString(36).substr(2, 9);
          localStorage.setItem('cc_local_device_id', devId);
        }
        return devId;
      }

      function isGdriveConnected() {
        return !!(gdriveAccessToken && Date.now() < gdriveTokenExpiry);
      }

      function formatSyncTime(ts) {
        if (!ts || isNaN(ts)) return 'Nunca';
        const d = new Date(Number(ts));
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const mins = String(d.getMinutes()).padStart(2, '0');
        const secs = String(d.getSeconds()).padStart(2, '0');
        return `${day}/${month} ${hours}:${mins}:${secs}`;
      }

      function updateGdriveUI(statusText, badgeClass = null) {
        const badge = document.getElementById('driveSyncStatusBadge');
        const emailSpan = document.getElementById('driveSyncUserEmail');
        const connectBtnTxt = document.getElementById('driveConnectBtnText');
        const loggedOutActions = document.getElementById('driveLoggedOutActions');
        const loggedInActions = document.getElementById('driveLoggedInActions');
        const descText = document.getElementById('driveSyncDescText');
        const changeAccountTxt = document.getElementById('driveAccountActionBtnText');
        
        const hasSession = !!gdriveUserEmail;
        const isOnline = isGdriveConnected();

        if (loggedOutActions && loggedInActions) {
          loggedOutActions.classList.toggle('hidden', hasSession);
          loggedInActions.classList.toggle('hidden', !hasSession);
        }

        if (hasSession) {
          if (emailSpan) {
            emailSpan.textContent = gdriveUserEmail;
            emailSpan.classList.remove('hidden');
          }
          if (descText) {
            descText.textContent = isOnline ? 'Sincronizado con Google Drive.' : 'Sesión pausada. Pulsa Sincronizar para reconectar.';
          }
          if (changeAccountTxt) {
            changeAccountTxt.textContent = 'Cuenta';
          }
        } else {
          if (emailSpan) emailSpan.classList.add('hidden');
          if (descText) {
            descText.textContent = 'Vincula tu cuenta de Google para guardar y sincronizar entre dispositivos.';
          }
          if (connectBtnTxt) connectBtnTxt.textContent = 'Iniciar Sesión con Google';
        }

        // Diagnóstico visual en el modal
        const lastSyncEl = document.getElementById('driveLastSyncTimeText');
        if (lastSyncEl) {
          const lastTs = localStorage.getItem('gdrive_last_synced_time');
          lastSyncEl.textContent = formatSyncTime(lastTs);
        }
        const localModEl = document.getElementById('driveLocalModTimeText');
        if (localModEl) {
          localModEl.textContent = formatSyncTime(state.updatedAt);
        }

        if (badge) {
          if (statusText) badge.textContent = statusText;
          if (badgeClass) {
            badge.className = `px-2 py-0.5 rounded font-mono text-[9px] font-bold ${badgeClass}`;
          } else if (isGdriveConnected()) {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-theme-positive-soft text-theme-positive border border-theme-positive/40';
            badge.textContent = 'CONECTADO';
          } else if (gdriveUserEmail) {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-theme-warning-soft text-theme-warning border border-theme-warning/40';
            badge.textContent = 'RENOVAR SESIÓN';
          } else {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold subpanel-bg border text-stone-500 dark:text-slate-400';
            badge.textContent = 'NO CONECTADO';
          }
        }

        const dot = document.getElementById('autoSaveIndicatorDot');
        if (dot) {
          if (isGdriveConnected()) {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-theme-main animate-pulse cursor-pointer hover:scale-125 transition shrink-0';
            dot.title = `Sincronizado con Google Drive (${gdriveUserEmail || 'Activo'})`;
          } else if (gdriveUserEmail) {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-theme-accent cursor-pointer hover:scale-125 transition shrink-0';
            dot.title = 'Sesión de Google Drive expirada (clic para renovar)';
          } else if (fileHandle) {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-theme-main/80 cursor-pointer hover:scale-125 transition shrink-0';
            dot.title = 'Autoguardado en archivo local activo';
          } else {
            dot.className = 'w-2.5 h-2.5 rounded-full bg-stone-400 dark:bg-slate-600 cursor-pointer hover:scale-125 transition shrink-0';
            dot.title = 'Sin sincronización activa (clic para conectar Drive)';
          }
        }

        const reconnectChip = document.getElementById('headerGdriveReconnectChip');
        if (reconnectChip) {
          const needsReconnect = !!gdriveUserEmail && !isGdriveConnected();
          reconnectChip.classList.toggle('hidden', !needsReconnect);
        }
      }

      let pendingForceAction = null;

      function initGsiClient() {
        if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) return;
        if (!tokenClient) {
          tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: GOOGLE_DRIVE_SCOPE,
            prompt: '',
            callback: () => {}
          });
        }
      }

      async function ensureGdriveToken(interactive = false, forceSelectAccount = false) {
        if (!forceSelectAccount && isGdriveConnected()) return gdriveAccessToken;

        // Rama Nativa Capacitor (Android/iOS): OAuth 2.0 PKCE con refresh_token cifrado
        if (isNativeGoogleAuthPlatform()) {
          const androidClientId = getAndroidOAuthClientId();
          if (!forceSelectAccount && androidClientId) {
            try {
              const refreshed = await window.PlatformBridge.refreshNativeGoogleToken({ clientId: androidClientId });
              if (refreshed && refreshed.accessToken) {
                gdriveAccessToken = refreshed.accessToken;
                gdriveTokenExpiry = refreshed.expiryMs || (Date.now() + 3000000);
                localStorage.setItem('gdrive_access_token', gdriveAccessToken);
                localStorage.setItem('gdrive_token_expiry', String(gdriveTokenExpiry));
                if (!gdriveUserEmail) {
                  gdriveUserEmail = await fetchGdriveUserEmail(gdriveAccessToken);
                  if (gdriveUserEmail) {
                    localStorage.setItem('gdrive_user_email', gdriveUserEmail);
                    if (typeof window.PlatformBridge.setSecureItem === 'function') {
                      await window.PlatformBridge.setSecureItem('gdrive_user_email', gdriveUserEmail);
                    }
                  }
                }
                logDriveDebug('Token renovado silenciosamente vía PKCE refresh_token.');
                updateGdriveUI();
                return gdriveAccessToken;
              }
            } catch (_) {}
          }

          if (!interactive) {
            updateGdriveUI();
            return null;
          }

          try {
            logDriveDebug('Abriendo navegador seguro para OAuth 2.0 PKCE...');
            const authRes = await window.PlatformBridge.startNativeGooglePkceAuth({
              clientId: androidClientId,
              scope: GOOGLE_DRIVE_SCOPE,
              forceSelectAccount,
              loginHint: gdriveUserEmail
            });
            if (authRes && authRes.accessToken) {
              gdriveAccessToken = authRes.accessToken;
              gdriveTokenExpiry = authRes.expiryMs || (Date.now() + 3000000);
              localStorage.setItem('gdrive_access_token', gdriveAccessToken);
              localStorage.setItem('gdrive_token_expiry', String(gdriveTokenExpiry));

              gdriveUserEmail = await fetchGdriveUserEmail(gdriveAccessToken);
              if (gdriveUserEmail) {
                localStorage.setItem('gdrive_user_email', gdriveUserEmail);
                if (typeof window.PlatformBridge.setSecureItem === 'function') {
                  await window.PlatformBridge.setSecureItem('gdrive_user_email', gdriveUserEmail);
                }
              }

              logDriveDebug('Sesión OAuth PKCE concedida para ' + (gdriveUserEmail || 'usuario'));
              updateGdriveUI();
              if (window.renderSystemToast) {
                window.renderSystemToast('¡Conectado a Google Drive (PKCE)!', 'success', 2500);
              }
              return gdriveAccessToken;
            }
          } catch (pkceErr) {
            logDriveDebug('Error OAuth PKCE: ' + (pkceErr ? pkceErr.message : 'desconocido'), true);
            updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
          }
          return null;
        }

        // Rama Escritorio Nativo Tauri v2 (Windows): OAuth 2.0 loopback en navegador del sistema
        if (isTauriDesktopGoogleAuthPlatform()) {
          if (!interactive) {
            updateGdriveUI();
            return null;
          }
          try {
            logDriveDebug('Abriendo navegador del sistema para OAuth en escritorio (loopback)...');
            const desktopRes = await window.PlatformBridge.startTauriGoogleOAuth({
              clientId: GOOGLE_CLIENT_ID,
              scope: GOOGLE_DRIVE_SCOPE,
              forceSelectAccount,
              loginHint: gdriveUserEmail
            });
            if (desktopRes && desktopRes.accessToken) {
              gdriveAccessToken = desktopRes.accessToken;
              gdriveTokenExpiry = desktopRes.expiryMs || (Date.now() + 3000000);
              localStorage.setItem('gdrive_access_token', gdriveAccessToken);
              localStorage.setItem('gdrive_token_expiry', String(gdriveTokenExpiry));

              gdriveUserEmail = await fetchGdriveUserEmail(gdriveAccessToken);
              if (gdriveUserEmail) {
                localStorage.setItem('gdrive_user_email', gdriveUserEmail);
              }

              logDriveDebug('Sesión OAuth de escritorio concedida para ' + (gdriveUserEmail || 'usuario'));
              updateGdriveUI();
              if (window.renderSystemToast) {
                window.renderSystemToast('¡Conectado a Google Drive (Escritorio)!', 'success', 2500);
              }
              return gdriveAccessToken;
            }
          } catch (desktopErr) {
            logDriveDebug('Error OAuth escritorio: ' + (desktopErr ? desktopErr.message : 'desconocido'), true);
            updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
          }
          return null;
        }

        // Rama Web PWA: Google Identity Services (GIS)
        if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
          logDriveDebug('Google Identity Services no está listo.', true);
          return null;
        }
        initGsiClient();
        if (!tokenClient) {
          logDriveDebug('No se pudo inicializar tokenClient.', true);
          return null;
        }

        if (!interactive) {
          updateGdriveUI();
          return null;
        }

        return new Promise((resolve) => {
          let hasResolved = false;
          tokenClient.callback = async (resp) => {
            if (resp.error) {
              logDriveDebug('Error OAuth: ' + (resp.error_description || resp.error), true);
              updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
              if (!hasResolved) {
                hasResolved = true;
                resolve(null);
              }
              return;
            }
            if (resp.access_token) {
              gdriveAccessToken = resp.access_token;
              gdriveTokenExpiry = Date.now() + (parseInt(resp.expires_in, 10) - 120) * 1000;
              localStorage.setItem('gdrive_access_token', gdriveAccessToken);
              localStorage.setItem('gdrive_token_expiry', gdriveTokenExpiry);

              try {
                const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${gdriveAccessToken}` }
                });
                if (userRes.ok) {
                  const uData = await userRes.json();
                  gdriveUserEmail = uData.email || 'Conectado';
                  localStorage.setItem('gdrive_user_email', gdriveUserEmail);
                }
              } catch (_) {}

              logDriveDebug('Token OAuth concedido para ' + (gdriveUserEmail || 'usuario'));
              updateGdriveUI();
              if (window.renderSystemToast) {
                window.renderSystemToast('¡Conectado a Google Drive!', 'success', 2500);
              }
              if (!hasResolved) {
                hasResolved = true;
                resolve(resp.access_token);
              }
            } else {
              if (!hasResolved) {
                hasResolved = true;
                resolve(null);
              }
            }
          };

          const requestOpts = {};
          if (forceSelectAccount || !gdriveUserEmail) {
            requestOpts.prompt = 'select_account';
          } else {
            requestOpts.prompt = '';
            requestOpts.hint = gdriveUserEmail;
          }

          logDriveDebug('Solicitando token a Google (' + (requestOpts.prompt || 'auto') + ')...');
          try {
            tokenClient.requestAccessToken(requestOpts);
          } catch (tokErr) {
            logDriveDebug('Fallo en requestAccessToken: ' + tokErr.message, true);
            if (!hasResolved) {
              hasResolved = true;
              resolve(null);
            }
          }
        });
      }

      async function findGdriveFileId(token, forceRefresh = false, silent401 = false) {
        if (gdriveFileId && !forceRefresh) return gdriveFileId;
        logDriveDebug('Buscando archivo ' + GOOGLE_DRIVE_FILENAME + ' en Drive...');
        const q = encodeURIComponent(`name = '${GOOGLE_DRIVE_FILENAME}' and trashed = false`);
        try {
          const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id, name, modifiedTime)&orderBy=modifiedTime desc`, {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) {
            if (res.status === 401) {
              handleDrive401(silent401);
            } else {
              logDriveDebug(`Fallo búsqueda Drive HTTP ${res.status}`, true);
            }
            return null;
          }
          const data = await res.json();
          if (data.files && data.files.length > 0) {
            gdriveFileId = data.files[0].id;
            localStorage.setItem('gdrive_file_id', gdriveFileId);
            logDriveDebug(`Archivo encontrado: ${gdriveFileId.substr(0, 8)}... (${data.files[0].modifiedTime || ''})`);
            return gdriveFileId;
          } else {
            logDriveDebug('No se encontró archivo ' + GOOGLE_DRIVE_FILENAME + ' en Drive.');
            gdriveFileId = null;
            localStorage.removeItem('gdrive_file_id');
            return null;
          }
        } catch (err) {
          logDriveDebug('Error en búsqueda de archivo: ' + err.message, true);
          return null;
        }
      }
var pendingCloudConflictJson = null;
var pendingCloudMergeResult = null;
let lastLocalEditAt = 0;

      function hasLocalPendingSync() {
        try {
          if (gdriveDebounceTimer !== null) return true;
          if (Date.now() - lastLocalEditAt < 5000) return true;
          if (typeof localStorage !== 'undefined' && localStorage.getItem('cc_pending_cloud_sync') === '1') return true;
        } catch (_) {}
        return false;
      }

      function buildCompactSyncBase(st) {
        if (!st || typeof st !== 'object') return null;
        const compactWeeks = {};
        if (st.weeks && typeof st.weeks === 'object') {
          const wkArr = Array.isArray(st.weeks) ? st.weeks : Object.values(st.weeks);
          wkArr.forEach(w => {
            if (!w || w.weekNum === undefined) return;
            compactWeeks[w.weekNum] = {
              weekNum: w.weekNum,
              days: w.days || [],
              studyRealHours: w.studyRealHours || [],
              customHabitsData: w.customHabitsData || {},
              expenses: w.expenses || []
            };
          });
        }
        return {
          currentWeek: Number(st.currentWeek) || 1,
          lists: JSON.parse(JSON.stringify(st.lists || {})),
          customHabits: JSON.parse(JSON.stringify(st.customHabits || [])),
          savingsGoals: JSON.parse(JSON.stringify(st.savingsGoals || [])),
          monthlyFixedItems: JSON.parse(JSON.stringify(st.monthlyFixedItems || [])),
          plannedExpenses: JSON.parse(JSON.stringify(st.plannedExpenses || [])),
          fixedChargeHistory: JSON.parse(JSON.stringify(st.fixedChargeHistory || [])),
          piggyBank: JSON.parse(JSON.stringify(st.piggyBank || { balance: 0, history: [] })),
          weeks: JSON.parse(JSON.stringify(compactWeeks))
        };
      }

      function collectTreeIdsRecursive(nodes, outArr) {
        if (!Array.isArray(nodes)) return;
        nodes.forEach(n => {
          if (n && n.id) outArr.push(n.id);
          if (n && Array.isArray(n.children)) collectTreeIdsRecursive(n.children, outArr);
        });
      }

      function saveLastSyncSnapshot(st) {
        try {
          if (!st || typeof localStorage === 'undefined') return;
          const wks = st.weeks ? (Array.isArray(st.weeks) ? st.weeks : Object.values(st.weeks)) : [];
          const expIds = [];
          wks.forEach(w => {
            if (w && Array.isArray(w.expenses)) {
              w.expenses.forEach(e => { if (e && e.id) expIds.push(e.id); });
            }
          });
          const listIds = [];
          if (st.lists && typeof st.lists === 'object') {
            Object.values(st.lists).forEach(arr => {
              collectTreeIdsRecursive(arr, listIds);
            });
          }
          const habIds = Array.isArray(st.customHabits) ? st.customHabits.map(h => h && h.id).filter(Boolean) : [];
          const goalIds = Array.isArray(st.savingsGoals) ? st.savingsGoals.map(g => g && g.id).filter(Boolean) : [];
          const fixedIds = Array.isArray(st.monthlyFixedItems) ? st.monthlyFixedItems.map(f => f && f.id).filter(Boolean) : [];
          const plannedIds = Array.isArray(st.plannedExpenses) ? st.plannedExpenses.map(p => p && p.id).filter(Boolean) : [];
          const fixedHistIds = Array.isArray(st.fixedChargeHistory) ? st.fixedChargeHistory.map(h => h && h.id).filter(Boolean) : [];
          const piggyIds = (st.piggyBank && Array.isArray(st.piggyBank.history)) ? st.piggyBank.history.map(p => p && p.id).filter(Boolean) : [];
          const payload = {
            expIds,
            listIds,
            habIds,
            goalIds,
            fixedIds,
            plannedIds,
            fixedHistIds,
            piggyIds,
            baseState: buildCompactSyncBase(st),
            savedAt: Date.now()
          };
          _lastSyncSnapshotCache = payload;
          idbSet('gdrive_last_synced_snapshot', payload);
          if (typeof localStorage !== 'undefined') {
            try { localStorage.removeItem('gdrive_last_synced_snapshot'); } catch (_) {}
          }
        } catch (_) {}
      }

      function getLastSyncSnapshot() {
        if (_lastSyncSnapshotCache) return _lastSyncSnapshotCache;
        try {
          if (typeof localStorage === 'undefined') return null;
          const raw = localStorage.getItem('gdrive_last_synced_snapshot');
          if (raw) {
            _lastSyncSnapshotCache = JSON.parse(raw);
            return _lastSyncSnapshotCache;
          }
          return null;
        } catch (_) {
          return null;
        }
      }

      function hasUserData(st) {
        if (!st || typeof st !== 'object') return false;
        try {
          if (st.isDemoData === true) return false;
          if (Number(st.currentWeek) > 1) return true;
          if (st.activeAreasSetupDone === true) return true;
          if (st.weeks && typeof st.weeks === 'object') {
            const wkList = Array.isArray(st.weeks) ? st.weeks : Object.values(st.weeks);
            if (wkList.length > 1) return true;
            if (wkList.some(w => Array.isArray(w?.expenses) && w.expenses.some(e => e && !e.isDemoSeed))) return true;
            if (wkList.some(w => Array.isArray(w?.studyRealHours) && w.studyRealHours.some(h => Number(h) > 0))) return true;
            if (wkList.some(w => Array.isArray(w?.days) && w.days.some(d =>
              (d?.gym && Number(d.gym.sessions) > 0) ||
              (d?.run && (Number(d.run.km) > 0 || Number(d.run.sessions) > 0)) ||
              (d?.nutrition && (d.nutrition === 'success' || d.nutrition === 'fail' || Number(d.nutritionKcal) > 0 || Number(d.nutritionProt) > 0)) ||
              (Array.isArray(d?.attendance) && d.attendance.some(c => c && c.status && c.status !== 'pending'))
            ))) return true;
            if (wkList.some(w => w?.customHabitsData && Object.values(w.customHabitsData).some(arr =>
              Array.isArray(arr) && arr.some(v => v !== null && v !== false && v !== 0 && v !== '')
            ))) return true;
          }
          if (st.biometrics && st.biometrics.logs && typeof st.biometrics.logs === 'object') {
            const hasBio = Object.values(st.biometrics.logs).some(l =>
              l && typeof l === 'object' && (
                l.weightKg != null || l.sleepHours != null || l.sleepQuality != null ||
                l.waterL != null || l.energy != null || (typeof l.note === 'string' && l.note.trim() !== '')
              )
            );
            if (hasBio) return true;
          }
          if (Array.isArray(st.customHabits) && st.customHabits.length > 0) return true;
          if (Array.isArray(st.savingsGoals) && st.savingsGoals.some(g => g && !g.isDemoSeed)) return true;
          if (st.piggyBank && ((Array.isArray(st.piggyBank.history) && st.piggyBank.history.length > 0) || Number(st.piggyBank.balance) !== 0)) return true;
          if (st.lists && typeof st.lists === 'object') {
            const listCats = Object.values(st.lists);
            if (listCats.some(arr => Array.isArray(arr) && arr.some(it => it && !it.isDemoSeed))) return true;
          }
          if (Array.isArray(st.monthlyFixedItems) && st.monthlyFixedItems.some(f => f && !f.isDemoSeed)) return true;
          if (st.subjectRules && typeof st.subjectRules === 'object' && Object.values(st.subjectRules).some(r => r && !r.isDemoSeed)) return true;
          if (Array.isArray(st.scheduleTemplate) && st.scheduleTemplate.some(day => Array.isArray(day) && day.some(c => c && !c.isDemoSeed))) return true;
          if (Array.isArray(st.plannedExpenses) && st.plannedExpenses.length > 0) return true;
          if (st.monthlyIncomes && typeof st.monthlyIncomes === 'object' && Object.keys(st.monthlyIncomes).length > 0) return true;
          if (Array.isArray(st.workoutTemplates) && st.workoutTemplates.length > 0) return true;
          if (Array.isArray(st.runningTemplates) && st.runningTemplates.length > 0) return true;
          if (Array.isArray(st.focusSessions) && st.focusSessions.length > 0) return true;
          if (Array.isArray(st.archivedTerms) && st.archivedTerms.length > 0) return true;
          if (st.deletedIds && typeof st.deletedIds === 'object') {
            const hasTombstones = Object.values(st.deletedIds).some(m => m && typeof m === 'object' && Object.keys(m).length > 0);
            if (hasTombstones) return true;
          }
        } catch (_) {}
        return false;
      }

      function isVirginLocalState(st) {
        if (!st || typeof st !== 'object') return true;
        if (Number(st.lastUserEditAt) > 0) return false;
        if (st.isVirginLocalState === false) return false;
        if (hasUserData(st)) return false;
        return true;
      }

      function applyCloudDownload(cloudJson, cloudTimestamp, myDeviceId, isSilentBackground = false, preserveLocalLayout = false) {
        logDriveDebug('Aplicando descarga de la nube...');
        idbSet('pre_sync_backup', state);

        try {
          const conflictModal = document.getElementById('modalSyncConflict');
          if (conflictModal) conflictModal.classList.add('hidden');
          const backupModal = document.getElementById('backupModal');
          if (backupModal) backupModal.classList.add('hidden');
        } catch (_) {}

        const prevLocalLayout = preserveLocalLayout ? {
          activeViewId: state?.views?.activeViewId,
          localViewItems: JSON.parse(JSON.stringify(state?.views?.items || {})),
          workspaces: JSON.parse(JSON.stringify(state?.workspaces || [])),
          activeWorkspaceId: state?.activeWorkspaceId,
          globalSidebar: JSON.parse(JSON.stringify(state?.globalSidebar || { isOpen: false, position: 'right', widgets: [] })),
          globalDock: JSON.parse(JSON.stringify(state?.globalDock || { widgets: ['dockPomoPill', 'dockExpensePill'] }))
        } : null;

        state = sanitizeState(cloudJson);
        state.deviceId = myDeviceId;
        state.lastSyncedCloudUpdatedAt = cloudTimestamp;
        state.viewingWeek = state.currentWeek || 1;
        if (!isVirginLocalState(cloudJson) || hasUserData(state)) {
          state.isVirginLocalState = false;
          if (!Number(state.lastUserEditAt)) {
            state.lastUserEditAt = Number(cloudJson?.lastUserEditAt) || Number(cloudTimestamp) || Date.now();
          }
        }

        if (prevLocalLayout) {
          if (prevLocalLayout.workspaces && prevLocalLayout.workspaces.length > 0) {
            state.workspaces = prevLocalLayout.workspaces;
          }
          if (prevLocalLayout.activeWorkspaceId) {
            state.activeWorkspaceId = prevLocalLayout.activeWorkspaceId;
          }
          if (prevLocalLayout.globalSidebar) {
            state.globalSidebar = prevLocalLayout.globalSidebar;
          }
          if (prevLocalLayout.globalDock) {
            state.globalDock = prevLocalLayout.globalDock;
          }
          if (prevLocalLayout.activeViewId && state.views && state.views.items) {
            state.views.items = Object.assign({}, state.views.items, prevLocalLayout.localViewItems);
            state.views.activeViewId = prevLocalLayout.activeViewId;
          }
        }

        checkAndResumePomo();
        localStorage.setItem('gdrive_last_synced_time', String(cloudTimestamp));
        idbSet('root_state', state);
        saveBootPreferences(state);
        saveLastSyncSnapshot(state);
        pendingCloudConflictJson = null;
        pendingCloudMergeResult = null;

        if (window.WorkspacesManager) {
          try {
            if (window.WorkspacesManager.ensureViews) window.WorkspacesManager.ensureViews();
            window.WorkspacesManager.ensureWorkspaces();
            window.WorkspacesManager.mountActiveWorkspace();
          } catch (wmErr) {
            logDriveDebug('Error montando workspace: ' + wmErr.message, true);
          }
        }

        if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
          try { window.renderApp(); } catch (rErr) { console.warn('Error en renderApp tras descarga:', rErr); }
        } else if (typeof renderApp === 'function') {
          try { renderApp(); } catch (rErr) { console.warn('Error en renderApp tras descarga:', rErr); }
        }
        if (typeof app !== 'undefined' && typeof app.renderBiometricsCheckinCard === 'function') {
          try { app.renderBiometricsCheckinCard(); } catch (_) {}
        }
        if (typeof app !== 'undefined' && app.applyGridLayout) {
          try { app.applyGridLayout(); } catch (_) {}
        }
        updateGdriveUI();
        publishNativeWidgetSnapshotNow();
        logDriveDebug('¡Datos de Google Drive descargados y aplicados!');
        if (!isSilentBackground && window.renderSystemToast) {
          window.renderSystemToast('Datos de Google Drive descargados y aplicados.', 'success');
        }
        return { success: true, action: 'downloaded', timestamp: cloudTimestamp };
      }

      let _queuedGdriveSync = null;

      async function _syncGdriveCloudCore(allowPull = false, forceUpload = false, forceDownload = false, isSilentBackground = false, isRetryAfterRefresh = false, bypassThrottle = false) {
        if (isGdriveSyncing || isDriveRequestActive) {
          logDriveDebug('Sincronización en curso: encolando resincronización coalescida al terminar.');
          const prev = _queuedGdriveSync || { allowPull: false, forceUpload: false, forceDownload: false, isSilentBackground: true, bypassThrottle: false };
          _queuedGdriveSync = {
            allowPull: prev.allowPull || Boolean(allowPull),
            forceUpload: prev.forceUpload || Boolean(forceUpload),
            forceDownload: prev.forceDownload || Boolean(forceDownload),
            isSilentBackground: prev.isSilentBackground && Boolean(isSilentBackground),
            bypassThrottle: prev.bypassThrottle || Boolean(bypassThrottle)
          };
          return { success: false, reason: 'already_syncing', queued: true };
        }

        // Throttling en segundo plano: no más de 1 petición cada 5 segundos (omitido en reintento, flush explícito o acciones manuales)
        const now = Date.now();
        if (!isRetryAfterRefresh && !bypassThrottle && !forceDownload && !forceUpload && (now - lastDriveSyncTimestamp < 5000)) {
          return { success: false, reason: 'throttled' };
        }

        const silent401OnFirstTry = isNativeGoogleAuthPlatform() && !isRetryAfterRefresh;
        lastDriveHttpWas401 = false;
        isGdriveSyncing = true;
        isDriveRequestActive = true;
        lastDriveSyncTimestamp = now;

        updateGdriveUI('SINCRONIZANDO...', 'bg-theme-soft text-theme-main border border-theme/40 animate-pulse');

        try {
          const isInteractive = !isSilentBackground && (forceDownload || forceUpload || allowPull);
          const token = isGdriveConnected() ? gdriveAccessToken : await ensureGdriveToken(isInteractive);
          if (!token) {
            updateGdriveUI();
            logDriveDebug('Sincronización cancelada: no hay token activo.');
            return { success: false, reason: 'no_token' };
          }

          const myDeviceId = getLocalDeviceId();

          // ========================
          // CASO 1: FORZAR DESCARGA
          // ========================
          if (forceDownload) {
            logDriveDebug('Ejecutando forzar bajada desde Drive...');
            const fileId = await findGdriveFileId(token, true, silent401OnFirstTry);
            if (lastDriveHttpWas401) {
              return { success: false, reason: 'token_expired' };
            }
            if (!fileId) {
              logDriveDebug('Forzar bajada falló: no existe archivo en Drive.', true);
              updateGdriveUI();
              if (window.renderSystemToast) {
                window.renderSystemToast('No se encontró ningún archivo en Google Drive. Sube tus datos primero con "Forzar Subida".', 'warning', 5000);
              }
              return { success: false, reason: 'file_not_found' };
            }
            const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
              cache: 'no-store',
              headers: { Authorization: `Bearer ${token}` }
            });
            if (dlRes.status === 401) {
              handleDrive401(silent401OnFirstTry);
              return { success: false, reason: 'token_expired' };
            }
            if (!dlRes.ok) {
              logDriveDebug(`Error HTTP al descargar archivo: ${dlRes.status}`, true);
              updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
              return { success: false, reason: 'download_http_' + dlRes.status };
            }
            const cloudJson = await dlRes.json();
            const cloudTimestamp = Number(cloudJson?.updatedAt) || Date.now();
            return applyCloudDownload(cloudJson, cloudTimestamp, myDeviceId, isSilentBackground);
          }

          // ========================
          // CASO 2: FORZAR SUBIDA
          // ========================
          if (forceUpload) {
            logDriveDebug('Ejecutando forzar subida a Drive...');
            let fileId = await findGdriveFileId(token, true, silent401OnFirstTry);
            if (lastDriveHttpWas401) {
              return { success: false, reason: 'token_expired' };
            }
            const uploadTs = Date.now();
            state.updatedAt = uploadTs;
            state.lastSyncedCloudUpdatedAt = uploadTs;
            state.deviceId = myDeviceId;
            const content = JSON.stringify(state);

            let uploadSuccess = false;
            if (fileId) {
              const patchRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
                method: 'PATCH',
                headers: {
                  Authorization: `Bearer ${token}`,
                  'Content-Type': 'application/json'
                },
                body: content
              });
              if (patchRes.ok) {
                uploadSuccess = true;
                logDriveDebug(`Archivo ${fileId.substr(0, 8)}... actualizado en Drive.`);
              } else if (patchRes.status === 401) {
                handleDrive401(silent401OnFirstTry);
                return { success: false, reason: 'token_expired' };
              } else if (patchRes.status === 404) {
                fileId = null;
                gdriveFileId = null;
                localStorage.removeItem('gdrive_file_id');
              }
            }

            if (!fileId) {
              logDriveDebug('Creando nuevo archivo ' + GOOGLE_DRIVE_FILENAME + ' en Drive...');
              const metadata = {
                name: GOOGLE_DRIVE_FILENAME,
                mimeType: 'application/json'
              };
              const form = new FormData();
              form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
              form.append('file', new Blob([content], { type: 'application/json' }));

              const createRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: form
              });
              if (createRes.ok) {
                const cData = await createRes.json();
                gdriveFileId = cData.id;
                localStorage.setItem('gdrive_file_id', gdriveFileId);
                uploadSuccess = true;
                logDriveDebug('Nuevo archivo creado con ID: ' + gdriveFileId.substr(0, 8) + '...');
              } else if (createRes.status === 401) {
                handleDrive401(silent401OnFirstTry);
                return { success: false, reason: 'token_expired' };
              }
            }

            if (uploadSuccess) {
              localStorage.setItem('gdrive_last_synced_time', String(uploadTs));
              if (state.updatedAt <= uploadTs) {
                localStorage.removeItem('cc_pending_cloud_sync');
              }
              localStorage.removeItem('cc_pending_offline_sync');
              idbSet('root_state', state);
              saveBootPreferences(state);
              saveLastSyncSnapshot(state);
              pendingCloudConflictJson = null;
              pendingCloudMergeResult = null;
              updateGdriveUI();
              updateHeaderPendingSyncBadge();
              logDriveDebug('¡Subida forzada completada con éxito!');
              if (window.renderSystemToast) {
                window.renderSystemToast('¡Copia local guardada en Google Drive con éxito!', 'success', 3500);
              }
              return { success: true, action: 'uploaded', timestamp: uploadTs };
            } else {
              updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
              logDriveDebug('Fallo en la subida a Drive.', true);
              return { success: false, reason: 'upload_failed' };
            }
          }

          // ========================
          // CASO 3: SINCRONIZACIÓN INTELIGENTE POR CAMPO (Auto o Manual)
          // ========================
          let fileId = (allowPull)
            ? await findGdriveFileId(token, true, silent401OnFirstTry)
            : await findGdriveFileId(token, false, silent401OnFirstTry);
          if (lastDriveHttpWas401) {
            return { success: false, reason: 'token_expired' };
          }

          if (fileId) {
            try {
              const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
                cache: 'no-store',
                headers: { Authorization: `Bearer ${token}` }
              });
              if (dlRes.status === 401) {
                handleDrive401(silent401OnFirstTry);
                return { success: false, reason: 'token_expired' };
              }
              if (dlRes.status === 404) {
                fileId = await findGdriveFileId(token, true, silent401OnFirstTry);
                if (lastDriveHttpWas401) {
                  return { success: false, reason: 'token_expired' };
                }
              } else if (dlRes.ok) {
                const cloudJson = await dlRes.json();
                if (cloudJson && (cloudJson.weeks || cloudJson.history)) {
                  const cloudTimestamp = Number(cloudJson.updatedAt) || 0;
                  const localTimestamp = Number(state.updatedAt) || 0;
                  const lastSynced = Math.max(
                    Number(localStorage.getItem('gdrive_last_synced_time') || 0),
                    Number(state.lastSyncedCloudUpdatedAt || 0)
                  );
                  const pendingFlag = localStorage.getItem('cc_pending_cloud_sync') === '1';
                  const hasPendingLocal = pendingFlag || (gdriveDebounceTimer !== null) || (localTimestamp > (lastSynced + 1500));
                  const cloudChangedSinceLastSync = (lastSynced === 0) ? true : (cloudTimestamp > (lastSynced + 1500));
                  const sameDeviceNewerOrEqual = !!(cloudJson.deviceId && cloudJson.deviceId === myDeviceId && localTimestamp >= cloudTimestamp);

                  const cloudHasData = hasUserData(cloudJson);
                  const localHasData = hasUserData(state);
                  const localIsVirgin = isVirginLocalState(state);
                  const cloudIsVirgin = isVirginLocalState(cloudJson);

                  // Caso virgen: un estado recién inicializado desde DEFAULT_STATE nunca se fusiona encima de la nube; adopta el remoto íntegramente
                  if ((localIsVirgin && !cloudIsVirgin) || (!localHasData && cloudHasData)) {
                    logDriveDebug('Dispositivo local virgen o sin datos: adoptando copia remota íntegra...');
                    return applyCloudDownload(cloudJson, cloudTimestamp, myDeviceId, isSilentBackground, false);
                  }

                  // FAST-FORWARD DESDE ESTE EQUIPO: Drive NO cambió desde nuestra última sincronización
                  // o el archivo en Drive es una versión anterior escrita por este mismo dispositivo.
                  if ((lastSynced > 0 && !cloudChangedSinceLastSync) || sameDeviceNewerOrEqual) {
                    if (hasPendingLocal || localTimestamp > (cloudTimestamp + 1500)) {
                      logDriveDebug('Fast-forward local: sin cambios externos en Drive; subiendo ediciones locales...');
                      // Continúa directo al bloque de subida PATCH
                    } else {
                      const syncedTs = Math.max(cloudTimestamp, localTimestamp);
                      localStorage.setItem('gdrive_last_synced_time', String(syncedTs));
                      state.lastSyncedCloudUpdatedAt = syncedTs;
                      saveLastSyncSnapshot(state);
                      updateGdriveUI();
                      logDriveDebug('Todo está al día (sin cambios remotos ni locales).');
                      return { success: true, action: 'up_to_date', timestamp: syncedTs };
                    }
                  } else if (cloudHasData && localHasData) {
                    const lastSnap = getLastSyncSnapshot();
                    const mergeRes = mergeStatesByField(state, cloudJson, lastSnap);

                    if (mergeRes.collisions.length > 0) {
                      logDriveDebug(`Conflicto real detectado (${mergeRes.collisions.length} diferencias reales).`);
                      pendingCloudConflictJson = cloudJson;
                      pendingCloudMergeResult = mergeRes;
                      updateGdriveUI('CONFLICTO', 'bg-theme-warning-soft text-theme-warning border border-theme-warning/40 animate-pulse');
                      try {
                        const backupModal = document.getElementById('backupModal');
                        if (backupModal) backupModal.classList.add('hidden');
                      } catch (_) {}
                      if (typeof app !== 'undefined' && app.showSyncConflictModal) {
                        app.showSyncConflictModal(cloudJson, mergeRes);
                      }
                      return { success: true, action: 'conflict', collisions: mergeRes.collisions.length };
                    }

                    // Sin colisiones reales: fusión limpia en 3 vías
                    if (mergeRes.autoFilledCount > 0 && mergeRes.localContributedCount === 0) {
                      logDriveDebug(`Actualización automática sin conflictos (${mergeRes.autoFilledCount} cambios desde la nube).`);
                      return applyCloudDownload(mergeRes.mergedState, Math.max(cloudTimestamp, localTimestamp), myDeviceId, isSilentBackground, true);
                    }

                    if (mergeRes.autoFilledCount > 0 && mergeRes.localContributedCount > 0) {
                      logDriveDebug(`Fusión bidireccional automática: +${mergeRes.autoFilledCount} desde nube, +${mergeRes.localContributedCount} locales.`);
                      idbSet('pre_sync_backup', state);
                      state = sanitizeState(mergeRes.mergedState);
                      state.deviceId = myDeviceId;
                      state.updatedAt = Date.now();
                      idbSet('root_state', state);
                      saveBootPreferences(state);
                      if (window.WorkspacesManager) {
                        try {
                          if (window.WorkspacesManager.ensureViews) window.WorkspacesManager.ensureViews();
                          window.WorkspacesManager.ensureWorkspaces();
                          window.WorkspacesManager.mountActiveWorkspace();
                        } catch (_) {}
                      }
                      if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
                        try { window.renderApp(); } catch (_) {}
                      }
                      if (typeof app !== 'undefined' && typeof app.renderBiometricsCheckinCard === 'function') {
                        try { app.renderBiometricsCheckinCard(); } catch (_) {}
                      }
                      if (!isSilentBackground && window.renderSystemToast) {
                        window.renderSystemToast('Cambios de ambos dispositivos combinados sin conflictos.', 'success', 3000);
                      }
                      // Continúa abajo para subir el estado combinado a Drive
                    } else if (mergeRes.localContributedCount > 0 && mergeRes.autoFilledCount === 0) {
                      logDriveDebug('Solo cambios locales detectados tras comparación en 3 vías: subiendo a Drive...');
                      // Continúa abajo para subir a Drive
                    } else if (cloudTimestamp > (localTimestamp + 1500) && cloudTimestamp > (lastSynced + 1500)) {
                      logDriveDebug('Versión en la nube más reciente (sin conflictos): sincronizando...');
                      return applyCloudDownload(mergeRes.mergedState, cloudTimestamp, myDeviceId, isSilentBackground, true);
                    } else if (Math.abs(cloudTimestamp - localTimestamp) <= 1500 && cloudTimestamp <= (lastSynced + 1500)) {
                      localStorage.setItem('gdrive_last_synced_time', String(Math.max(cloudTimestamp, localTimestamp)));
                      saveLastSyncSnapshot(state);
                      updateGdriveUI();
                      logDriveDebug('Todo está al día (0 diferencias).');
                      return { success: true, action: 'up_to_date', timestamp: Math.max(cloudTimestamp, localTimestamp) };
                    }
                  } else if (cloudTimestamp > (localTimestamp + 1500) && cloudTimestamp > (lastSynced + 1500)) {
                    logDriveDebug('Versión en la nube es más reciente: descargando...');
                    return applyCloudDownload(cloudJson, cloudTimestamp, myDeviceId, isSilentBackground, false);
                  }
                }
              }
            } catch (dlErr) {
              logDriveDebug('Error en lectura de nube: ' + dlErr.message, true);
            }
          }

          // Si el estado local es más reciente o combinó cambios, subimos a Drive
          const uploadTs = Date.now();
          state.updatedAt = uploadTs;
          state.lastSyncedCloudUpdatedAt = uploadTs;
          state.deviceId = myDeviceId;
          const content = JSON.stringify(state);

          let uploadSuccess = false;
          if (fileId) {
            const updateRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
              },
              body: content
            });
            if (updateRes.ok) {
              uploadSuccess = true;
              logDriveDebug('Estado local sincronizado con Drive.');
            } else if (updateRes.status === 401) {
              handleDrive401(silent401OnFirstTry);
              return { success: false, reason: 'token_expired' };
            } else if (updateRes.status === 404) {
              fileId = null;
              gdriveFileId = null;
              localStorage.removeItem('gdrive_file_id');
            }
          }

          if (!fileId) {
            const metadata = {
              name: GOOGLE_DRIVE_FILENAME,
              mimeType: 'application/json'
            };
            const form = new FormData();
            form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
            form.append('file', new Blob([content], { type: 'application/json' }));

            const createRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
              body: form
            });
            if (createRes.ok) {
              const cData = await createRes.json();
              gdriveFileId = cData.id;
              localStorage.setItem('gdrive_file_id', gdriveFileId);
              uploadSuccess = true;
              logDriveDebug('Archivo inicial creado y subido.');
            } else if (createRes.status === 401) {
              handleDrive401(silent401OnFirstTry);
              return { success: false, reason: 'token_expired' };
            }
          }

          if (uploadSuccess) {
            localStorage.setItem('gdrive_last_synced_time', String(uploadTs));
            if (state.updatedAt <= uploadTs) {
              localStorage.removeItem('cc_pending_cloud_sync');
            }
            localStorage.removeItem('cc_pending_offline_sync');
            idbSet('root_state', state);
            saveBootPreferences(state);
            saveLastSyncSnapshot(state);
            pendingCloudConflictJson = null;
            pendingCloudMergeResult = null;
            updateGdriveUI();
            updateHeaderPendingSyncBadge();
            return { success: true, action: 'uploaded', timestamp: uploadTs };
          } else {
            try { localStorage.setItem('cc_pending_cloud_sync', '1'); } catch (_) {}
            updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative/40');
            updateHeaderPendingSyncBadge();
            return { success: false, reason: 'upload_failed' };
          }
        } catch (err) {
          logDriveDebug('Excepción en sincronización: ' + err.message, true);
          updateGdriveUI('ERROR', 'bg-theme-negative-soft text-theme-negative border border-theme-negative');
          return { success: false, reason: err.message || 'unknown_error' };
        } finally {
          isGdriveSyncing = false;
          isDriveRequestActive = false;
          if (_queuedGdriveSync) {
            const nextSync = _queuedGdriveSync;
            _queuedGdriveSync = null;
            Promise.resolve().then(() => {
              syncGdriveCloud(nextSync.allowPull, nextSync.forceUpload, nextSync.forceDownload, nextSync.isSilentBackground, nextSync.bypassThrottle);
            }).catch(() => {});
          }
        }
      }

      async function syncGdriveCloud(allowPull = false, forceUpload = false, forceDownload = false, isSilentBackground = false, bypassThrottle = false) {
        let res = await _syncGdriveCloudCore(allowPull, forceUpload, forceDownload, isSilentBackground, false, bypassThrottle);
        if (res && res.reason === 'token_expired' && isNativeGoogleAuthPlatform()) {
          const refreshed = await ensureGdriveToken(false, false);
          if (refreshed) {
            res = await _syncGdriveCloudCore(allowPull, forceUpload, forceDownload, isSilentBackground, true, true);
          } else {
            handleDrive401(false);
          }
        }
        if (res && res.success && res.action !== 'conflict' && gdriveAccessToken) {
          if (typeof window !== 'undefined' && window.AiBridge && typeof window.AiBridge.syncAiBriefingToGdrive === 'function') {
            window.AiBridge.syncAiBriefingToGdrive(gdriveAccessToken, state, {
              force: res.action === 'uploaded' || res.action === 'downloaded'
            }).catch(err => {
              console.warn('[AI-Bridge] Error silencioso al actualizar briefing en Drive:', err);
            });
          }
        }
        return res;
      }

      function scheduleGdriveAutoSync() {
        if (!gdriveUserEmail || !canAutoSyncGdrive()) return;
        if (gdriveDebounceTimer) clearTimeout(gdriveDebounceTimer);
        gdriveDebounceTimer = setTimeout(() => {
          gdriveDebounceTimer = null;
          syncGdriveCloud(true, false, false, true, true);
        }, 2500);
      }

      function flushPendingGdriveSync(options = {}) {
        const force = Boolean(options && options.force);
        const allowPull = (options && options.allowPull !== undefined) ? Boolean(options.allowPull) : true;
        const hasPendingTimer = Boolean(gdriveDebounceTimer);
        if (gdriveDebounceTimer) {
          clearTimeout(gdriveDebounceTimer);
          gdriveDebounceTimer = null;
        }
        if (!gdriveUserEmail || !canAutoSyncGdrive()) return Promise.resolve({ success: false, reason: 'cannot_auto_sync' });
        const hasPending = hasPendingTimer || (typeof hasLocalPendingSync === 'function' && hasLocalPendingSync());
        if (!force && !hasPending) return Promise.resolve({ success: false, reason: 'no_pending_changes' });
        return syncGdriveCloud(allowPull, false, false, true, true);
      }

      function updateAutoSaveUI(isActive, isPending = false) {
        const badge = document.getElementById('autoSaveModalBadge');
        const fileCard = document.getElementById('fileAutoSaveCard');
        const hasFSA = ('showSaveFilePicker' in window) || ('showOpenFilePicker' in window);

        // En navegadores móviles sin FSA (iPad, iPhone, Android), ocultar la tarjeta de archivo local para no liar
        if (fileCard) {
          fileCard.classList.toggle('hidden', !hasFSA);
        }

        if (badge) {
          if (isActive) {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-theme-positive-soft text-theme-positive border border-theme-positive';
            badge.textContent = 'ACTIVO';
          } else if (isPending) {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-theme-warning-soft text-theme-warning border border-theme-warning cursor-pointer';
            badge.textContent = 'REANUDAR';
          } else {
            badge.className = 'px-2 py-0.5 rounded font-mono text-[9px] font-bold bg-slate-800 text-slate-400';
            badge.textContent = 'OFF';
          }
        }

        // Refrescar el punto indicador en la barra superior considerando Drive y Disco
        updateGdriveUI();
      }

      async function initAutoSaveDrive() {
        try {
          const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
          const handle = await getStoredFileHandleFromDB();
          if (handle) {
            fileHandle = handle;
            let perm = 'prompt';
            try {
              if (fileHandle.queryPermission) {
                perm = await fileHandle.queryPermission({ mode: 'readwrite' });
              }
            } catch (_) {}

            // En móviles nunca ejecutar sincronización continua en disco en arranque
            if (perm === 'granted' && !isMobileDevice) {
              updateAutoSaveUI(true);
              syncDiskFile();
            } else {
              updateAutoSaveUI(false, !isMobileDevice);
            }
          } else {
            updateAutoSaveUI(false);
          }
        } catch (_) {
          updateAutoSaveUI(false);
        }
      }

      function createEmptyWeek(weekNum, templateGoals, templateSchedule) {
        const safeGoals = (templateGoals && typeof templateGoals === 'object') ? templateGoals : DEFAULT_STATE.goalsTemplate;
        const safeSched = (Array.isArray(templateSchedule) && templateSchedule.length === 7) ? templateSchedule : [[], [], [], [], [], [], []];
        const studyDaily = Array.isArray(safeGoals.studyHoursDaily) && safeGoals.studyHoursDaily.length === 7
          ? [...safeGoals.studyHoursDaily]
          : [3.0, 3.0, 3.0, 3.0, 3.0, 0.0, 0.0];
        return {
          weekNum,
          isClosed: false,
          closedAt: null,
          budgetLimit: state?.financeSettings ? (state.financeSettings.mode === 'auto' ? calculateAutoWeeklyBudget() : state.financeSettings.manualBudget) : 60.0,
          goals: JSON.parse(JSON.stringify(safeGoals)),
          enabledModules: Object.assign({
            gym: true,
            run: true,
            study: true,
            academic: true,
            nutri: true,
            biometrics: true,
            budget: true
          }, state?.enabledModules || {}),
          studyHoursPlan: studyDaily,
          studyRealHours: [0, 0, 0, 0, 0, 0, 0],
          studyBySubject: {},
          days: Array.from({ length: 7 }, (_, d) => ({
            gym: { sessions: 0, s1: { type: 'Pierna', custom: '' }, s2: { type: 'Core/Movilidad', custom: '' } },
            run: { sessions: 0, s1: { type: 'Rodaje', km: 0.0, custom: '' }, s2: { type: 'Series', km: 0.0, custom: '' }, km: 0.0 },
            attendance: (safeSched[d] || []).map(c => ({ subject: c.subject, type: c.type || 'T', status: 'pending' })),
            nutrition: 'pending',
            nutritionKcal: null,
            nutritionProt: null
          })),
          customHabitsData: {},
          expenses: [],
          surplusDistribution: { piggy: 0, carryNext: 0 }
        };
      }

      // Al cerrar semana N: si state.weeks[N+1] ya existe con datos adelantados (gastos, entrenamientos, biometría/nutrición),
      // la promueve como semana activa preservando todo su contenido en lugar de machacarla con una semana vacía.
      function promoteOrCreateNextWeek(targetState, nextNum, carryAmt = 0) {
        const st = targetState || state;
        if (!st || typeof st !== 'object') return null;
        if (!st.weeks || typeof st.weeks !== 'object') st.weeks = {};
        const carry = Number.isFinite(Number(carryAmt)) ? parseFloat(Number(carryAmt).toFixed(2)) : 0;
        const freshNext = createEmptyWeek(nextNum, st.goalsTemplate || DEFAULT_STATE.goalsTemplate, st.scheduleTemplate || [[], [], [], [], [], [], []]);
        if (st.financeSettings) {
          freshNext.budgetLimit = st.financeSettings.mode === 'auto'
            ? (typeof calculateAutoWeeklyBudget === 'function' ? calculateAutoWeeklyBudget(st) : Number(st.financeSettings.manualBudget) || 60)
            : (Number(st.financeSettings.manualBudget) || 60);
        }
        const existing = st.weeks[nextNum];
        if (!existing || typeof existing !== 'object') {
          freshNext.carriedOverAmount = carry;
          freshNext.budgetLimit = Number(((Number(freshNext.budgetLimit) || 0) + carry).toFixed(2));
          st.weeks[nextNum] = freshNext;
          return st.weeks[nextNum];
        }

        existing.weekNum = nextNum;
        existing.isClosed = false;
        existing.closedAt = null;
        if (!existing.goals || typeof existing.goals !== 'object') {
          existing.goals = freshNext.goals;
        } else {
          existing.goals = Object.assign({}, freshNext.goals, existing.goals);
          existing.goals.nutri = Object.assign({}, freshNext.goals.nutri || {}, existing.goals.nutri || {});
          existing.goals.academic = Object.assign({}, freshNext.goals.academic || {}, existing.goals.academic || {});
        }
        existing.enabledModules = Object.assign({}, freshNext.enabledModules, existing.enabledModules || {});
        if (!Array.isArray(existing.studyHoursPlan) || existing.studyHoursPlan.length !== 7) {
          existing.studyHoursPlan = freshNext.studyHoursPlan;
        }
        if (!Array.isArray(existing.studyRealHours) || existing.studyRealHours.length !== 7) {
          existing.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
        }
        if (!existing.studyBySubject || typeof existing.studyBySubject !== 'object') {
          existing.studyBySubject = {};
        }
        if (!Array.isArray(existing.days) || existing.days.length !== 7) {
          const origDays = Array.isArray(existing.days) ? existing.days : [];
          existing.days = freshNext.days.map((fd, idx) => Object.assign({}, fd, origDays[idx] && typeof origDays[idx] === 'object' ? origDays[idx] : {}));
        } else {
          existing.days.forEach((d, idx) => {
            if (!d || typeof d !== 'object') {
              existing.days[idx] = freshNext.days[idx];
              return;
            }
            if (!Array.isArray(d.attendance) || d.attendance.length === 0) {
              d.attendance = freshNext.days[idx].attendance;
            }
            if (!d.gym || typeof d.gym !== 'object') d.gym = freshNext.days[idx].gym;
            if (!d.run || typeof d.run !== 'object') d.run = freshNext.days[idx].run;
            if (d.nutrition === undefined) d.nutrition = 'pending';
            if (d.nutritionKcal === undefined) d.nutritionKcal = null;
            if (d.nutritionProt === undefined) d.nutritionProt = null;
          });
        }
        if (!existing.customHabitsData || typeof existing.customHabitsData !== 'object') {
          existing.customHabitsData = {};
        }
        if (!Array.isArray(existing.expenses)) existing.expenses = [];
        if (!existing.surplusDistribution || typeof existing.surplusDistribution !== 'object') {
          existing.surplusDistribution = { piggy: 0, carryNext: 0 };
        }
        const prevCarry = Number(existing.carriedOverAmount) || 0;
        const currentBudget = Number(existing.budgetLimit);
        const baseBudget = (Number.isFinite(currentBudget) && currentBudget > 0)
          ? Math.max(0, currentBudget - prevCarry)
          : (Number(freshNext.budgetLimit) || 60);
        existing.carriedOverAmount = carry;
        existing.budgetLimit = Number((baseBudget + carry).toFixed(2));
        st.weeks[nextNum] = existing;
        return existing;
      }

      const CURRENT_SCHEMA_VERSION = 5;

      const STATE_MIGRATORS = {
        // Migrador v4 (o v2.9.x sin schemaVersion) -> v5 (Ola 2A)
        4: (draft) => {
          if (!draft.biometrics || typeof draft.biometrics !== 'object') {
            draft.biometrics = {
              targetWeightKg: null,
              dailyWaterGoalL: 2.5,
              dailySleepGoalH: 8.0,
              logs: {}
            };
          } else {
            if (!draft.biometrics.logs || typeof draft.biometrics.logs !== 'object') draft.biometrics.logs = {};
            if (draft.biometrics.dailyWaterGoalL === undefined) draft.biometrics.dailyWaterGoalL = 2.5;
            if (draft.biometrics.dailySleepGoalH === undefined) draft.biometrics.dailySleepGoalH = 8.0;
            if (draft.biometrics.targetWeightKg === undefined) draft.biometrics.targetWeightKg = null;
          }
          if (!Array.isArray(draft.focusSessions)) draft.focusSessions = [];
          if (!draft.monthlyIncomes || typeof draft.monthlyIncomes !== 'object') draft.monthlyIncomes = {};
          if (!draft.categoryBudgets || typeof draft.categoryBudgets !== 'object') draft.categoryBudgets = {};
          if (!Array.isArray(draft.workoutCatalog)) draft.workoutCatalog = [];
          if (!Array.isArray(draft.workoutTemplates)) draft.workoutTemplates = [];
          if (!Array.isArray(draft.deletedWorkoutCatalogIds)) draft.deletedWorkoutCatalogIds = [];
          if (!Array.isArray(draft.deletedWorkoutTemplateIds)) draft.deletedWorkoutTemplateIds = [];

          // Extensiones opcionales retrocompatibles en sesiones de gimnasio/carrera
          if (draft.weeks && typeof draft.weeks === 'object') {
            Object.values(draft.weeks).forEach(wk => {
              if (!wk || !Array.isArray(wk.days)) return;
              wk.days.forEach(d => {
                if (!d || typeof d !== 'object') return;
                if (d.gym && typeof d.gym === 'object') {
                  if (d.gym.exercises !== undefined && !Array.isArray(d.gym.exercises)) d.gym.exercises = [];
                  if (d.gym.rpe !== undefined && d.gym.rpe !== null) {
                    const r = Number(d.gym.rpe);
                    d.gym.rpe = Number.isFinite(r) ? Math.max(1, Math.min(10, r)) : null;
                  }
                }
                if (d.run && typeof d.run === 'object') {
                  if (d.run.durationMin !== undefined && d.run.durationMin !== null) {
                    const dur = Number(d.run.durationMin);
                    d.run.durationMin = Number.isFinite(dur) && dur >= 0 ? dur : null;
                  }
                  if (d.run.rpe !== undefined && d.run.rpe !== null) {
                    const r = Number(d.run.rpe);
                    d.run.rpe = Number.isFinite(r) ? Math.max(1, Math.min(10, r)) : null;
                  }
                }
              });
            });
          }

          draft.schemaVersion = 5;
          draft.version = 5;
          return draft;
        }
      };

      function migrateState(loaded) {
        if (!loaded || typeof loaded !== 'object') {
          return { schemaVersion: CURRENT_SCHEMA_VERSION, version: CURRENT_SCHEMA_VERSION };
        }
        let draft;
        try {
          draft = JSON.parse(JSON.stringify(loaded));
        } catch (_) {
          draft = Object.assign({}, loaded);
        }
        const rawVer = Number(draft.schemaVersion || draft.version || 4);
        let ver = Number.isFinite(rawVer) && rawVer >= 1 ? Math.floor(rawVer) : 4;
        if (ver < 4) ver = 4; // Cualquier esquema v1-v3 heredado entra al pipeline en v4 -> v5 sin pérdida
        while (ver < CURRENT_SCHEMA_VERSION) {
          const migrator = STATE_MIGRATORS[ver];
          if (typeof migrator === 'function') {
            draft = migrator(draft) || draft;
          }
          ver++;
        }
        draft.schemaVersion = CURRENT_SCHEMA_VERSION;
        draft.version = CURRENT_SCHEMA_VERSION;
        return draft;
      }

      function sanitizeState(loaded, opts = {}) {
        const migrated = migrateState(loaded);
        const defaultClone = JSON.parse(JSON.stringify(DEFAULT_STATE));
        const s = Object.assign(defaultClone, migrated);
        const todayIso = getTodayLocalIso(opts && opts.refDate ? opts.refDate : null);
        s.schemaVersion = CURRENT_SCHEMA_VERSION;
        s.version = CURRENT_SCHEMA_VERSION;
        ensureDeletedIdsStructure(s);
        const validBaseKeys = (typeof VALID_BASE_MODULE_KEYS !== 'undefined' && Array.isArray(VALID_BASE_MODULE_KEYS))
          ? VALID_BASE_MODULE_KEYS
          : ['gym', 'run', 'study', 'academic', 'nutri', 'biometrics', 'budget'];
        const iconLib = (typeof SVG_ICON_LIBRARY !== 'undefined' && SVG_ICON_LIBRARY && typeof SVG_ICON_LIBRARY === 'object')
          ? SVG_ICON_LIBRARY
          : null;
        const rawEnabled = (s.enabledModules && typeof s.enabledModules === 'object') ? s.enabledModules : {};
        const cleanEnabled = {};
        validBaseKeys.forEach(k => {
          cleanEnabled[k] = rawEnabled[k] !== undefined ? Boolean(rawEnabled[k]) : true;
        });
        s.enabledModules = cleanEnabled;

        const rawAcadMode = (loaded && typeof loaded === 'object') ? loaded.academicMode : undefined;
        if (rawAcadMode === 'no_classes' || rawAcadMode === 'classes') {
          s.academicMode = rawAcadMode;
          if (rawAcadMode === 'no_classes') s.enabledModules.academic = false;
        } else {
          s.academicMode = s.enabledModules.academic === false ? 'no_classes' : 'classes';
        }
        const parsedTermStartWeek = parseInt(s.academicTermStartWeek, 10);
        s.academicTermStartWeek = (Number.isFinite(parsedTermStartWeek) && parsedTermStartWeek >= 1) ? parsedTermStartWeek : 1;
        s.startDate = (typeof s.startDate === 'string' && parseLocalIsoDate(s.startDate))
          ? s.startDate.trim().slice(0, 10)
          : todayIso;
        if (s.startDate > todayIso) {
          s.startDate = todayIso;
        }
        s.academicTermStartDate = (typeof s.academicTermStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.academicTermStartDate.trim()))
          ? s.academicTermStartDate.trim()
          : null;
        if (!Array.isArray(s.archivedTerms)) s.archivedTerms = [];
        const seenTermIds = new Set();
        s.archivedTerms = s.archivedTerms
          .filter(t => t && typeof t === 'object')
          .map((t, idx) => {
            const id = String(t.id || `term_${idx + 1}`).trim();
            if (!id || seenTermIds.has(id)) return null;
            seenTermIds.add(id);
            const name = String(t.name || `Cuatrimestre ${idx + 1}`).trim() || `Cuatrimestre ${idx + 1}`;
            const startWeek = Math.max(1, parseInt(t.startWeek, 10) || 1);
            const endWeek = Math.max(startWeek, parseInt(t.endWeek, 10) || startWeek);
            const attPresent = Math.max(0, parseInt(t.attPresent, 10) || 0);
            const attTotal = Math.max(0, parseInt(t.attTotal, 10) || 0);
            const attendancePct = (t.attendancePct !== null && t.attendancePct !== undefined && !isNaN(Number(t.attendancePct)))
              ? Math.max(0, Math.min(100, Number(Number(t.attendancePct).toFixed(1))))
              : (attTotal > 0 ? Number(((attPresent / attTotal) * 100).toFixed(1)) : null);
            const totalStudyHours = Number((Number(t.totalStudyHours) || 0).toFixed(2));
            const rawSubjects = Array.isArray(t.subjects) ? t.subjects : [];
            const seenSub = new Set();
            const subjects = rawSubjects
              .map(sub => {
                if (typeof sub === 'string') {
                  const n = sub.trim();
                  if (!n || seenSub.has(n)) return null;
                  seenSub.add(n);
                  return { name: n, studyHours: 0, attPresent: 0, attTotal: 0, attAbsent: 0, attendancePct: null };
                }
                if (!sub || typeof sub !== 'object') return null;
                const n = String(sub.name || sub.subject || '').trim();
                if (!n || seenSub.has(n)) return null;
                seenSub.add(n);
                const sp = Math.max(0, parseInt(sub.attPresent, 10) || 0);
                const st = Math.max(0, parseInt(sub.attTotal, 10) || 0);
                const sa = Math.max(0, parseInt(sub.attAbsent, 10) || 0);
                return {
                  name: n,
                  studyHours: Number((Number(sub.studyHours) || 0).toFixed(2)),
                  attPresent: sp,
                  attTotal: st,
                  attAbsent: sa,
                  attendancePct: (sub.attendancePct !== null && sub.attendancePct !== undefined && !isNaN(Number(sub.attendancePct)))
                    ? Math.max(0, Math.min(100, Number(Number(sub.attendancePct).toFixed(1))))
                    : (st > 0 ? Number(((sp / st) * 100).toFixed(1)) : null)
                };
              })
              .filter(Boolean);
            return {
              id,
              name,
              archivedAt: Number(t.archivedAt) || Date.now(),
              startWeek,
              endWeek,
              startDate: (typeof t.startDate === 'string' && t.startDate.trim()) ? t.startDate.trim() : null,
              endDate: (typeof t.endDate === 'string' && t.endDate.trim()) ? t.endDate.trim() : null,
              attPresent,
              attTotal,
              attendancePct,
              totalStudyHours,
              subjects,
              scheduleSnapshot: (Array.isArray(t.scheduleSnapshot) && t.scheduleSnapshot.length === 7)
                ? JSON.parse(JSON.stringify(t.scheduleSnapshot))
                : null,
              subjectRulesSnapshot: (t.subjectRulesSnapshot && typeof t.subjectRulesSnapshot === 'object' && !Array.isArray(t.subjectRulesSnapshot))
                ? JSON.parse(JSON.stringify(t.subjectRulesSnapshot))
                : null
            };
          })
          .filter(Boolean);

        if (!Array.isArray(s.deletedBaseModules)) s.deletedBaseModules = [];
        const seenDelBase = new Set();
        s.deletedBaseModules = s.deletedBaseModules.filter(k => {
          const valid = typeof k === 'string' && validBaseKeys.includes(k) && !seenDelBase.has(k);
          if (valid) seenDelBase.add(k);
          return valid;
        });

        if (!Array.isArray(s.customHabits)) s.customHabits = [];
        const seenHabIds = new Set();
        s.customHabits = s.customHabits
          .filter(h => h && typeof h === 'object')
          .map(h => {
            const cleanId = String(h.id || '').trim();
            const cleanName = String(h.name || h.title || '').trim();
            if (!cleanId || !cleanName || seenHabIds.has(cleanId)) return null;
            seenHabIds.add(cleanId);
            const rawIcon = String(h.iconId || h.icon || '').trim();
            const resolvedIcon = iconLib ? (iconLib[rawIcon] ? rawIcon : 'star') : (rawIcon || 'star');
            return Object.assign({}, h, {
              id: cleanId,
              name: cleanName,
              iconId: resolvedIcon,
              icon: resolvedIcon
            });
          })
          .filter(Boolean);
        if (!s.deviceProfiles || typeof s.deviceProfiles !== "object") s.deviceProfiles = {};
        if (s.activeDeviceProfileId === undefined) s.activeDeviceProfileId = null;
        if (!s.views || typeof s.views !== 'object') {
          s.views = { activeViewId: 'base', items: {} };
        }
        if (!s.views.items || typeof s.views.items !== 'object') s.views.items = {};
        if (!s.views.activeViewId || s.views.activeViewId === 'minimal') s.views.activeViewId = 'base';
        if (s.activeAreasSetupDone === undefined) {
          s.activeAreasSetupDone = Object.keys((loaded && loaded.weeks) || {}).length > 0;
        }
        s.isDemoData = Boolean(s.isDemoData);
        s.onboardingChecklistDismissed = Boolean(s.onboardingChecklistDismissed);
        if (!Array.isArray(s.workspaces)) s.workspaces = [];
        if (!s.activeWorkspaceId) s.activeWorkspaceId = 'ws-1';
        if (!s.globalSidebar || typeof s.globalSidebar !== 'object') s.globalSidebar = { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: [] };
        s.globalSidebar.width = Math.max(260, Math.min(480, Number(s.globalSidebar.width) || 320));
        if (!s.globalSidebar.boxStates || typeof s.globalSidebar.boxStates !== 'object') s.globalSidebar.boxStates = {};
        if (!s.globalDock || typeof s.globalDock !== 'object') s.globalDock = { widgets: ['dockPomoPill', 'dockExpensePill'] };
        s.uiPreferences = Object.assign({
          activePreset: 'balanced',
          showSystemBanners: true,
          showOverdueAlert: true,
          showUpcomingMilestone: true,
          showKpis: true,
          showDailyCards: true,
          showWeekMatrix: true,
          showRecentExpenses: true,
          showListsPanel: true,
          showMiniCalendar: true,
          showDocks: true,
          tab2ShowGoals: true,
          tab2ShowSchedule: true,
          tab2ShowAttendance: true,
          tab3ShowBudget: true,
          tab3ShowSavingsGoals: true,
          tab3ShowPiggy: true,
          tab3ShowFixedExpenses: true,
          tab3ShowExpensesTable: true,
          tab3ShowExpenseCharts: true,
          tab4ShowStudyAudit: true,
          tab4ShowCustomHabits: true,
          tab4ShowBiometrics: true,
          tab4ShowEvolution: true,
          density: 'cozy',
          kpisCollapsed: true,
          welcomeDismissed: false
        }, (loaded && loaded.uiPreferences) || s.uiPreferences || {});

        // Garantizar que ningún módulo o tarjeta del catálogo quede oculto por flags legadas
        s.uiPreferences.tab2ShowGoals = true;
        s.uiPreferences.tab2ShowSchedule = true;
        s.uiPreferences.tab2ShowAttendance = true;
        s.uiPreferences.tab3ShowBudget = true;
        s.uiPreferences.tab3ShowSavingsGoals = true;
        s.uiPreferences.tab3ShowPiggy = true;
        s.uiPreferences.tab3ShowFixedExpenses = true;
        s.uiPreferences.tab3ShowExpensesTable = true;
        s.uiPreferences.tab3ShowExpenseCharts = true;
        s.uiPreferences.tab4ShowStudyAudit = true;
        s.uiPreferences.tab4ShowCustomHabits = true;
        s.uiPreferences.tab4ShowBiometrics = true;
        s.uiPreferences.tab4ShowEvolution = true;
        s.uiPreferences.habitsSplitPercent = Math.max(32, Math.min(62, Number(s.uiPreferences.habitsSplitPercent) || 42));
        if (!s.deviceId) s.deviceId = 'dev_' + Math.random().toString(36).substr(2, 9);
        s.ui = Object.assign({}, DEFAULT_STATE.ui, (loaded && loaded.ui) || s.ui || {});
        if (!['today', 'week', 'month', 'year'].includes(s.ui.financeHorizon)) s.ui.financeHorizon = 'week';
        s.ui.financePeriodOffset = parseInt(s.ui.financePeriodOffset, 10) || 0;
        if (s.ui && s.ui.dismissedBanners) delete s.ui.dismissedBanners;
        s.goalsTemplate = Object.assign({}, DEFAULT_STATE.goalsTemplate, s.goalsTemplate);
        s.financeSettings = Object.assign({}, DEFAULT_STATE.financeSettings, s.financeSettings);
        if (!Array.isArray(s.financeSettings.customCategories) || s.financeSettings.customCategories.length === 0) {
          s.financeSettings.customCategories = JSON.parse(JSON.stringify(DEFAULT_STATE.financeSettings.customCategories));
        } else {
          s.financeSettings.customCategories.forEach((c, idx) => {
            if (!c.id) c.id = 'cat_' + idx + '_' + Math.random().toString(36).substr(2, 6);
            const legacyIconRef = c.iconId || c.emoji || c.name;
            c.name = stripCategoryEmoji(c.name) || 'Otros';
            if (!c.iconId || (typeof SVG_ICON_LIBRARY !== 'undefined' && !SVG_ICON_LIBRARY[c.iconId])) {
              c.iconId = inferIconIdForCategory(legacyIconRef);
            }
            if (c.excludeFromWeeklyByDefault === undefined) {
              c.excludeFromWeeklyByDefault = /^(salud|regalos?|extraordinari[oa]s?|viajes?)$/i.test(c.name);
            } else {
              c.excludeFromWeeklyByDefault = Boolean(c.excludeFromWeeklyByDefault);
            }
            if ('emoji' in c) delete c.emoji;
          });
        }
        s.customWorkoutMuscles = Object.assign({}, DEFAULT_STATE.customWorkoutMuscles, s.customWorkoutMuscles);
        s.manualMuscleStimulus = Object.assign({}, DEFAULT_STATE.manualMuscleStimulus, s.manualMuscleStimulus);
        s.piggyBank = Object.assign({}, DEFAULT_STATE.piggyBank, s.piggyBank);
        if (!Array.isArray(s.savingsGoals)) s.savingsGoals = [];
        s.lists = Object.assign({}, DEFAULT_STATE.lists, s.lists);
        s.pomo = Object.assign({}, DEFAULT_STATE.pomo, s.pomo);
        if (!s.pomo.selectedSubject || typeof s.pomo.selectedSubject !== 'string' || !s.pomo.selectedSubject.trim()) {
          s.pomo.selectedSubject = 'Estudio General';
        }
        s.pomo.isRunning = !!s.pomo.isRunning;
        s.pomo.focusModeActive = !!s.pomo.focusModeActive;
        if (!s.pomo.linkedTaskId) s.pomo.linkedTaskId = null;
        if (!s.pomo.linkedTaskList) s.pomo.linkedTaskList = null;
        if (!s.pomo.linkedHabitId) s.pomo.linkedHabitId = null;
        if (s.pomo.autoCompleteLinkedHabit === undefined) s.pomo.autoCompleteLinkedHabit = true;
        else s.pomo.autoCompleteLinkedHabit = Boolean(s.pomo.autoCompleteLinkedHabit);
        if (s.pomo.startedAt !== undefined) {
          s.pomo.startedAt = s.pomo.startedAt ? Number(s.pomo.startedAt) : null;
        }
        if (s.pomo.targetEndTime !== undefined) {
          s.pomo.targetEndTime = s.pomo.targetEndTime ? Number(s.pomo.targetEndTime) : null;
        }

        // Sanitización de estructuras v5 (Ola 2A y preparación Ola 2B)
        if (!s.biometrics || typeof s.biometrics !== 'object') {
          s.biometrics = { targetWeightKg: null, dailyWaterGoalL: 2.5, dailySleepGoalH: 8.0, logs: {} };
        }
        s.biometrics.targetWeightKg = (s.biometrics.targetWeightKg !== null && s.biometrics.targetWeightKg !== undefined && s.biometrics.targetWeightKg !== '')
          ? (Number.isFinite(Number(s.biometrics.targetWeightKg)) ? Number(s.biometrics.targetWeightKg) : null)
          : null;
        s.biometrics.dailyWaterGoalL = Math.max(0.5, Math.min(8, Number(s.biometrics.dailyWaterGoalL) || 2.5));
        s.biometrics.dailySleepGoalH = Math.max(4, Math.min(12, Number(s.biometrics.dailySleepGoalH) || 8.0));
        if (!s.biometrics.logs || typeof s.biometrics.logs !== 'object') s.biometrics.logs = {};
        Object.keys(s.biometrics.logs).forEach(dk => {
          const parsedDk = parseLocalIsoDate(dk);
          if (!parsedDk || parsedDk.ymd > todayIso) {
            delete s.biometrics.logs[dk];
            return;
          }
          const entry = s.biometrics.logs[dk];
          if (!entry || typeof entry !== 'object') {
            delete s.biometrics.logs[dk];
            return;
          }
          entry.date = parsedDk.ymd;
          entry.weightKg = (entry.weightKg !== null && entry.weightKg !== undefined && entry.weightKg !== '') ? Number(entry.weightKg) : null;
          if (entry.weightKg !== null && (!Number.isFinite(entry.weightKg) || entry.weightKg <= 0)) entry.weightKg = null;
          entry.sleepHours = (entry.sleepHours !== null && entry.sleepHours !== undefined && entry.sleepHours !== '') ? Number(entry.sleepHours) : null;
          if (entry.sleepHours !== null && (!Number.isFinite(entry.sleepHours) || entry.sleepHours < 0 || entry.sleepHours > 24)) entry.sleepHours = null;
          entry.sleepQuality = (entry.sleepQuality !== null && entry.sleepQuality !== undefined && entry.sleepQuality !== '') ? Math.max(1, Math.min(5, Math.round(Number(entry.sleepQuality)))) : null;
          entry.waterL = (entry.waterL !== null && entry.waterL !== undefined && entry.waterL !== '') ? Math.max(0, Number(entry.waterL)) : null;
          entry.energy = (entry.energy !== null && entry.energy !== undefined && entry.energy !== '') ? Math.max(1, Math.min(5, Math.round(Number(entry.energy)))) : null;
          entry.note = typeof entry.note === 'string' ? entry.note : '';
          entry.updatedAt = Number(entry.updatedAt) || 0;
        });

        if (!Array.isArray(s.focusSessions)) s.focusSessions = [];
        s.focusSessions = s.focusSessions.filter(fs => fs && typeof fs === 'object' && fs.id).map(fs => ({
          id: String(fs.id),
          startedAt: Number(fs.startedAt) || Date.now(),
          endedAt: Number(fs.endedAt) || Number(fs.startedAt) || Date.now(),
          durationSec: Math.max(60, Math.round(Number(fs.durationSec) || 1500)),
          subject: String(fs.subject || 'Estudio General'),
          linkedTaskId: fs.linkedTaskId || null,
          linkedTaskList: fs.linkedTaskList || null,
          linkedTaskTitle: fs.linkedTaskTitle || null,
          linkedHabitId: fs.linkedHabitId || null,
          linkedHabitTitle: fs.linkedHabitTitle || null,
          completedHabit: Boolean(fs.completedHabit),
          dateStr: fs.dateStr || getLocalDateStr(new Date(Number(fs.endedAt) || Date.now())),
          hourOfDay: Number.isFinite(Number(fs.hourOfDay)) ? Math.max(0, Math.min(23, Number(fs.hourOfDay))) : new Date(Number(fs.startedAt) || Date.now()).getHours()
        })).filter(fs => {
          const p = parseLocalIsoDate(fs.dateStr);
          return !p || p.ymd <= todayIso;
        }).slice(0, 500);

        if (!s.monthlyIncomes || typeof s.monthlyIncomes !== 'object') s.monthlyIncomes = {};
        const todayMonthKey = todayIso.slice(0, 7);
        Object.keys(s.monthlyIncomes).forEach(mk => {
          const mEntry = s.monthlyIncomes[mk];
          if (!mEntry || typeof mEntry !== 'object') {
            delete s.monthlyIncomes[mk];
            return;
          }
          if (Array.isArray(mEntry.extras)) {
            mEntry.extras = mEntry.extras.filter(ex => {
              if (!ex || typeof ex !== 'object') return false;
              const pDate = parseLocalIsoDate(ex.date);
              if (pDate) return pDate.ymd <= todayIso;
              if (/^\d{4}-\d{2}$/.test(mk) && mk > todayMonthKey) return false;
              return true;
            });
          }
        });
        if (!s.categoryBudgets || typeof s.categoryBudgets !== 'object') s.categoryBudgets = {};
        s.deletedWorkoutCatalogIds = Array.isArray(s.deletedWorkoutCatalogIds) ? Array.from(new Set(s.deletedWorkoutCatalogIds.map(String))) : [];
        s.deletedWorkoutTemplateIds = Array.isArray(s.deletedWorkoutTemplateIds) ? Array.from(new Set(s.deletedWorkoutTemplateIds.map(String))) : [];
        s.deletedRunningTemplateIds = Array.isArray(s.deletedRunningTemplateIds) ? Array.from(new Set(s.deletedRunningTemplateIds.map(String))) : [];
        if (!Array.isArray(s.workoutCatalog)) s.workoutCatalog = [];
        s.workoutCatalog = mergeDefaultWorkoutCatalog(s.workoutCatalog, s.deletedWorkoutCatalogIds);
        s.workoutCatalog.forEach(item => {
          if (item && typeof item.lastPerformedAt === 'string') {
            const lp = parseLocalIsoDate(item.lastPerformedAt);
            if (lp && lp.ymd > todayIso) {
              item.lastPerformedAt = null;
            }
          }
        });
        s.workoutCatalogSeeded = true;
        if (!Array.isArray(s.workoutTemplates)) s.workoutTemplates = [];
        s.workoutTemplates = s.workoutTemplates.map(normalizeWorkoutTemplateItem).filter(Boolean);
        if (!Array.isArray(s.runningTemplates)) s.runningTemplates = [];
        const delRunTplSet = new Set(s.deletedRunningTemplateIds);
        s.runningTemplates = s.runningTemplates.map(normalizeRunningTemplateItem).filter(item => item && !delRunTplSet.has(item.id));
        if (!s.aiBridge || typeof s.aiBridge !== 'object') {
          s.aiBridge = { autoImportInbox: false, processedInboxHashes: [] };
        } else {
          s.aiBridge = {
            autoImportInbox: Boolean(s.aiBridge.autoImportInbox),
            processedInboxHashes: Array.isArray(s.aiBridge.processedInboxHashes)
              ? Array.from(new Set(s.aiBridge.processedInboxHashes.map(String).filter(Boolean))).slice(-200)
              : []
          };
        }
        s.ui = Object.assign({}, DEFAULT_STATE.ui, s.ui);
        if (!s.ui.dailyViewMode) s.ui.dailyViewMode = 'today';
        if (!s.ui.habitsSubView) s.ui.habitsSubView = 'today';
        s.ui.habitsSplitPercent = Math.max(32, Math.min(62, Number(s.ui.habitsSplitPercent) || 42));
        if (s.ui.weekTableCollapsed === undefined || window.innerWidth < 768) {
          // En móviles (<768px) inicia plegada por comodidad y espacio
          s.ui.weekTableCollapsed = true;
        }

        // Migración transparente: weekTableContainer ahora está integrado dentro de todayFocusContainer
        if (Array.isArray(s.workspaces)) {
          s.workspaces.forEach(ws => {
            if (ws && ws.grid) {
              if (ws.grid['weekTableContainer']) {
                delete ws.grid['weekTableContainer'];
              }
              if (ws.grid['topKpisWrapper']) {
                if (s.uiPreferences && s.uiPreferences.kpisCollapsed) {
                  ws.grid['topKpisWrapper'].rowSpan = 2;
                  ws.grid['topKpisWrapper'].minRows = 2;
                }
              }
              if (ws.grid['todayFocusContainer']) {
                const hCfg = ws.grid['todayFocusContainer'];
                if (!hCfg.colSpan || hCfg.colSpan < 4) {
                  hCfg.colSpan = 12;
                  hCfg.col = 1;
                }
                if (!hCfg.minRows || hCfg.minRows < 12) {
                  hCfg.minRows = 14;
                }
                if (!hCfg.rowSpan || hCfg.rowSpan < 12) {
                  hCfg.rowSpan = 18;
                }
                if (ws.grid['topKpisWrapper'] && ws.grid['topKpisWrapper'].row === 1) {
                  const kpiRows = ws.grid['topKpisWrapper'].rowSpan || 2;
                  if (hCfg.row <= kpiRows) {
                    hCfg.row = kpiRows + 1;
                  }
                }
              }
              if (ws.grid['interactiveListsPanel']) {
                const lCfg = ws.grid['interactiveListsPanel'];
                if (!lCfg.colSpan || lCfg.colSpan < 3) lCfg.colSpan = 6;
                if (!lCfg.minRows || lCfg.minRows < 6) lCfg.minRows = 10;
                if (!lCfg.rowSpan || lCfg.rowSpan < 6) lCfg.rowSpan = 14;
              }
              if (ws.grid['notesMiniCalendarPanel']) {
                const cCfg = ws.grid['notesMiniCalendarPanel'];
                if (!cCfg.colSpan || cCfg.colSpan < 3) cCfg.colSpan = 6;
                if (!cCfg.minRows || cCfg.minRows < 4) cCfg.minRows = 6;
                if (!cCfg.rowSpan || cCfg.rowSpan < 4) cCfg.rowSpan = 8;
              }
              if (ws.grid['tab1RecentExpensesBar']) {
                const rCfg = ws.grid['tab1RecentExpensesBar'];
                if (!rCfg.colSpan || rCfg.colSpan < 3) rCfg.colSpan = 6;
                if (!rCfg.minRows || rCfg.minRows < 2) rCfg.minRows = 3;
                if (!rCfg.rowSpan || rCfg.rowSpan < 2) rCfg.rowSpan = 4;
              }
              if (ws.id === 'ws-1' || ws.id === 'tab1') {
                const tf = ws.grid['todayFocusContainer'];
                const il = ws.grid['interactiveListsPanel'];
                const mc = ws.grid['notesMiniCalendarPanel'];
                const re = ws.grid['tab1RecentExpensesBar'];
                // Auto-recuperación si los módulos quedaron colisionados en fila única
                if (tf && il && tf.row === il.row) {
                  tf.col = 1; tf.colSpan = 12; tf.row = 3; tf.rowSpan = 18;
                  if (mc) { mc.col = 1; mc.colSpan = 6; mc.row = 21; mc.rowSpan = 8; }
                  il.col = 7; il.colSpan = 6; il.row = 21; il.rowSpan = 14;
                  if (re) { re.col = 1; re.colSpan = 6; re.row = 29; re.rowSpan = 4; }
                }
              }
            }
            if (ws && (ws.id === 'ws-3' || ws.id === 'tab3') && ws.grid) {
              if (!ws.grid['tab3ExpenseChartsSection']) {
                ws.grid['tab3ExpenseChartsSection'] = { col: 1, colSpan: 12, row: 25, rowSpan: 10, minRows: 9, isPinned: false, compact: false, name: 'Evolución y Dinámica de Gastos' };
              } else if (ws.grid['tab3ExpenseChartsSection'].rowSpan < 8) {
                ws.grid['tab3ExpenseChartsSection'].rowSpan = 10;
                ws.grid['tab3ExpenseChartsSection'].minRows = 9;
              }
              if (!ws.grid['tab3AntExpensesCard']) {
                ws.grid['tab3AntExpensesCard'] = { col: 1, colSpan: 12, row: 35, rowSpan: 8, minRows: 7, isPinned: false, compact: false, name: 'Analítica de Gastos Hormiga' };
              } else if (ws.grid['tab3AntExpensesCard'].rowSpan < 6) {
                ws.grid['tab3AntExpensesCard'].rowSpan = 8;
                ws.grid['tab3AntExpensesCard'].minRows = 7;
                if (ws.grid['tab3AntExpensesCard'].row <= 29) {
                  ws.grid['tab3AntExpensesCard'].row = 35;
                }
              }
            }
            if (ws && Array.isArray(ws.sidebarWidgets)) {
              ws.sidebarWidgets = ws.sidebarWidgets.filter(id => id !== 'weekTableContainer');
              if (ws.sidebarWidgets.length > 0 && s.globalSidebar && Array.isArray(s.globalSidebar.widgets)) {
                ws.sidebarWidgets.forEach(wId => {
                  if (!s.globalSidebar.widgets.includes(wId)) s.globalSidebar.widgets.push(wId);
                });
                ws.sidebarWidgets = [];
              }
            }
            if (ws && Array.isArray(ws.dockWidgets)) {
              ws.dockWidgets = ws.dockWidgets.filter(id => id !== 'weekTableContainer');
            }
          });
        }
        if (s.deviceProfiles && typeof s.deviceProfiles === 'object') {
          Object.values(s.deviceProfiles).forEach(prof => {
            if (prof && prof.layouts) {
              Object.values(prof.layouts).forEach(layout => {
                if (layout && layout['weekTableContainer']) {
                  delete layout['weekTableContainer'];
                }
              });
            }
          });
        }
        if (!s.pomo.sound) s.pomo.sound = 'bowl';
        s.dictionary = Object.assign({}, DEFAULT_STATE.dictionary, s.dictionary);

        const rawMobile = (s.mobileSettings && typeof s.mobileSettings === 'object') ? s.mobileSettings : {};
        const rawTime = String(rawMobile.dailyReviewReminderTime || '21:30').trim();
        s.mobileSettings = {
          dailyReviewReminderEnabled: Boolean(rawMobile.dailyReviewReminderEnabled),
          dailyReviewReminderTime: /^([01]?\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime.padStart(5, '0') : '21:30',
          androidOAuthClientId: String(rawMobile.androidOAuthClientId || '').trim()
        };

        // Auto-reinicio mensual de recibos fijos y normalización retrocompatible
        const nowObj = new Date();
        const currentMonth = nowObj.toISOString().slice(0, 7);
        const currentMonthNum = nowObj.getMonth() + 1;
        if (!Array.isArray(s.monthlyFixedItems)) s.monthlyFixedItems = [];
        s.monthlyFixedItems.forEach(item => {
          if (!item || typeof item !== 'object') return;
          item.dueDay = Math.max(1, Math.min(31, parseInt(item.dueDay, 10) || 1));
          if (!['monthly', 'bimonthly', 'quarterly', 'annual'].includes(item.frequency)) item.frequency = 'monthly';
          item.startMonth = Math.max(1, Math.min(12, parseInt(item.startMonth, 10) || currentMonthNum));
          item.category = stripCategoryEmoji(item.category) || 'Otros';
          item.autoCharge = !!item.autoCharge;
          item.paused = !!item.paused;
          if (item.lastChargedMonth === undefined) item.lastChargedMonth = item.paid ? currentMonth : null;
        });
        if (!Array.isArray(s.plannedExpenses)) s.plannedExpenses = [];
        s.plannedExpenses.forEach(p => {
          if (!p || typeof p !== 'object') return;
          if (!['planned', 'executed', 'cancelled'].includes(p.status)) p.status = 'planned';
          if (!['available', 'piggy', 'goal'].includes(p.source)) p.source = 'available';
          p.category = stripCategoryEmoji(p.category) || 'Otros';
        });
        if (!Array.isArray(s.fixedChargeHistory)) s.fixedChargeHistory = [];
        if (!s.monthlyPaydayLog || typeof s.monthlyPaydayLog !== 'object') s.monthlyPaydayLog = {};

        if (!s.lastFixedResetMonth) {
          s.lastFixedResetMonth = currentMonth;
        } else if (s.lastFixedResetMonth !== currentMonth) {
          (s.monthlyFixedItems || []).forEach(item => { item.paid = false; });
          s.lastFixedResetMonth = currentMonth;
        }

        // Sanitización profunda y recursiva de listas, notas, entregas y subnotas (incluyendo asignatura y periodo archivado)
        const sanitizeListNodeRecursive = (node) => {
          if (!node || typeof node !== 'object') return;
          if (node.pinned === undefined) node.pinned = false;
          if (node.note === undefined) node.note = '';
          if (node.isContainer === undefined) node.isContainer = false;
          if (node.done === undefined) node.done = (node.status === 'done' || node.status === 'completed');
          node.subject = typeof node.subject === 'string' ? node.subject.trim().replace(/\s+/g, ' ') : '';
          node.archivedTermId = (typeof node.archivedTermId === 'string' && node.archivedTermId.trim()) ? node.archivedTermId.trim() : null;
          node.archivedTermLabel = typeof node.archivedTermLabel === 'string' ? node.archivedTermLabel.trim() : '';
          if (!Array.isArray(node.children)) node.children = [];
          node.children.forEach(child => sanitizeListNodeRecursive(child));
        };
        ['entregas', 'notas', 'compras', 'objetivos'].forEach(cat => {
          if (!Array.isArray(s.lists[cat])) s.lists[cat] = [];
          s.lists[cat].forEach(it => sanitizeListNodeRecursive(it));
        });
        
        if (!s.weeks || typeof s.weeks !== 'object' || Object.keys(s.weeks).length === 0) {
          s.weeks = { 1: createEmptyWeek(1, s.goalsTemplate, s.scheduleTemplate) };
        }
        // Purgar semanas fantasma futuras cuya fecha de inicio (lunes) supera hoy real y están por encima de currentWeek
        const curWkSan = Math.max(1, parseInt(s.currentWeek, 10) || 1);
        s.currentWeek = curWkSan;
        Object.keys(s.weeks).forEach(wkKey => {
          const wkNum = parseInt(wkKey, 10);
          if (!Number.isFinite(wkNum) || wkNum < 1) {
            delete s.weeks[wkKey];
            return;
          }
          if (wkNum > curWkSan) {
            const wkMondayIso = getWeekMondayIso(wkNum, s);
            if (wkMondayIso && wkMondayIso > todayIso) {
              delete s.weeks[wkKey];
            }
          }
        });
        if (!s.weeks[s.currentWeek]) {
          s.weeks[s.currentWeek] = createEmptyWeek(s.currentWeek, s.goalsTemplate, s.scheduleTemplate);
        }
        s.viewingWeek = s.currentWeek || 1;
        s.isReadOnlyLocked = false;

        if (!s.goalsTemplate.nutri) s.goalsTemplate.nutri = { phase: 'volumen', kcal: 2800, margin: 150, minDays: 6 };
        if (s.goalsTemplate.nutri.kcal === undefined) s.goalsTemplate.nutri.kcal = 2800;
        if (s.goalsTemplate.nutri.margin === undefined) s.goalsTemplate.nutri.margin = 150;

        // Sanitización profunda de cada día en cada semana para evitar fallos de renderizado
        Object.values(s.weeks).forEach(wk => {
          if (!wk.enabledModules || typeof wk.enabledModules !== 'object') {
            wk.enabledModules = Object.assign({
              gym: true,
              run: true,
              study: true,
              academic: true,
              nutri: true,
              biometrics: true,
              budget: true
            }, s.enabledModules || {});
          } else {
            wk.enabledModules = Object.assign({
              gym: true,
              run: true,
              study: true,
              academic: true,
              nutri: true,
              biometrics: true,
              budget: true
            }, wk.enabledModules);
          }
          if (wk.goals && wk.goals.nutri) {
            if (wk.goals.nutri.kcal === undefined) wk.goals.nutri.kcal = s.goalsTemplate.nutri.kcal;
            if (wk.goals.nutri.margin === undefined) wk.goals.nutri.margin = s.goalsTemplate.nutri.margin;
            if (wk.goals.nutri.prot === undefined) wk.goals.nutri.prot = s.goalsTemplate?.nutri?.prot || 0;
          }
          if (!Array.isArray(wk.days) || wk.days.length !== 7) {
            const origDays = Array.isArray(wk.days) ? wk.days : [];
            wk.days = Array.from({ length: 7 }, (_, idx) => Object.assign({
              gym: { sessions: 0, s1: { type: 'Pierna', custom: '' }, s2: { type: 'Core/Movilidad', custom: '' } },
              run: { sessions: 0, s1: { type: 'Rodaje', km: 0.0, custom: '' }, s2: { type: 'Series', km: 0.0, custom: '' }, km: 0.0 },
              attendance: [],
              nutrition: 'pending',
              nutritionKcal: null,
              nutritionProt: null
            }, origDays[idx] && typeof origDays[idx] === 'object' ? origDays[idx] : {}));
          }
          wk.days.forEach(day => {
            day.gym = day.gym || { sessions: 0 };
            day.gym.sessions = Number(day.gym.sessions) || 0;
            day.gym.s1 = (typeof day.gym.s1 === 'object' && day.gym.s1) ? day.gym.s1 : { type: (typeof day.gym.s1 === 'string' ? day.gym.s1 : 'Pierna'), custom: '' };
            day.gym.s2 = (typeof day.gym.s2 === 'object' && day.gym.s2) ? day.gym.s2 : { type: (typeof day.gym.s2 === 'string' ? day.gym.s2 : 'Core/Movilidad'), custom: '' };
            // Purgar sesiones de gimnasio con fecha explícita futura (> todayIso)
            if (day.gym.sessions > 0) {
              const validGymSessions = [];
              for (let sIdx = 1; sIdx <= day.gym.sessions; sIdx++) {
                const gs = day.gym[`s${sIdx}`];
                if (!gs) continue;
                const gDate = parseLocalIsoDate(gs.date);
                if (gDate && gDate.ymd > todayIso) continue;
                validGymSessions.push(gs);
              }
              if (validGymSessions.length !== day.gym.sessions) {
                for (let sIdx = 1; sIdx <= day.gym.sessions; sIdx++) delete day.gym[`s${sIdx}`];
                day.gym.sessions = validGymSessions.length;
                validGymSessions.forEach((gs, i) => { day.gym[`s${i + 1}`] = gs; });
                if (!day.gym.s1) day.gym.s1 = { type: 'Pierna', custom: '' };
                if (!day.gym.s2) day.gym.s2 = { type: 'Core/Movilidad', custom: '' };
              }
            }
            
            day.run = day.run || { sessions: 0, km: 0.0 };
            day.run.sessions = Number(day.run.sessions) || 0;
            day.run.km = Number(day.run.km) || 0.0;
            day.run.s1 = normalizeRunSession(day.run.s1, 'Rodaje');
            day.run.s2 = normalizeRunSession(day.run.s2, 'Series');
            const totalRunSlots = Math.max(2, day.run.sessions);
            for (let sIdx = 3; sIdx <= totalRunSlots; sIdx++) {
              if (day.run[`s${sIdx}`]) {
                day.run[`s${sIdx}`] = normalizeRunSession(day.run[`s${sIdx}`], 'Rodaje');
              }
            }
            // Purgar sesiones de running con fecha explícita futura (> todayIso)
            if (day.run.sessions > 0) {
              const validRunSessions = [];
              for (let sIdx = 1; sIdx <= day.run.sessions; sIdx++) {
                const rs = day.run[`s${sIdx}`];
                if (!rs) continue;
                const rDate = parseLocalIsoDate(rs.date);
                if (rDate && rDate.ymd > todayIso) continue;
                validRunSessions.push(rs);
              }
              if (validRunSessions.length !== day.run.sessions) {
                for (let sIdx = 1; sIdx <= day.run.sessions; sIdx++) delete day.run[`s${sIdx}`];
                day.run.sessions = validRunSessions.length;
                validRunSessions.forEach((rs, i) => { day.run[`s${i + 1}`] = rs; });
                day.run.s1 = normalizeRunSession(day.run.s1, 'Rodaje');
                day.run.s2 = normalizeRunSession(day.run.s2, 'Series');
              }
            }
            if ((Number(day.run.s1.km) || 0) === 0 && day.run.km > 0 && day.run.sessions === 1) {
              day.run.s1.km = day.run.km;
            }
            if (day.run.sessions >= 2) {
              let sumRunKm = 0;
              for (let sIdx = 1; sIdx <= day.run.sessions; sIdx++) {
                sumRunKm += Number(day.run[`s${sIdx}`]?.km) || 0;
              }
              day.run.km = parseFloat(sumRunKm.toFixed(2));
            } else if (day.run.sessions === 1) {
              day.run.km = day.run.s1.km;
            } else {
              day.run.km = 0.0;
            }

            if (!Array.isArray(day.attendance)) day.attendance = [];
            day.attendance.forEach(c => { if (!c.type) c.type = 'T'; });

            if (day.nutritionKcal === undefined) day.nutritionKcal = null;
            if (day.nutritionProt === undefined) day.nutritionProt = null;
          });

          // Sanitización y consistencia de horas de estudio:
          // Las horas acumuladas por asignatura nunca deben superar el total semanal de horas de estudio
          if (!Array.isArray(wk.studyRealHours) || wk.studyRealHours.length !== 7) {
            wk.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
          }
          if (!wk.studyBySubject || typeof wk.studyBySubject !== 'object') {
            wk.studyBySubject = {};
          }
          const totalRealHrs = wk.studyRealHours.reduce((acc, h) => acc + (Number(h) || 0), 0);
          const totalSubHrs = Object.values(wk.studyBySubject).reduce((acc, h) => acc + (Number(h) || 0), 0);
          if (totalSubHrs > totalRealHrs + 0.01) {
            // Reconciliar sumando el exceso a los días de estudio (o al día actual) para que el total siempre sea >= suma de asignaturas
            const diff = parseFloat((totalSubHrs - totalRealHrs).toFixed(1));
            const todayIdx = (new Date().getDay() + 6) % 7;
            const curVal = Number(wk.studyRealHours[todayIdx]) || 0;
            wk.studyRealHours[todayIdx] = parseFloat((curVal + diff).toFixed(1));
          }
          if (!Array.isArray(wk.expenses)) {
            wk.expenses = [];
          } else {
            wk.expenses = wk.expenses.filter(exp => {
              if (!exp || typeof exp !== 'object') return false;
              const expIso = extractHistoricalExpenseIsoDate(exp);
              if (expIso && expIso > todayIso) return false;
              return true;
            });
            wk.expenses.forEach(exp => {
              if (!exp || typeof exp !== 'object') return;
              exp.excludeFromWeeklyLimit = Boolean(exp.excludeFromWeeklyLimit);
            });
          }
        });

        // Migración de tab4BiometricsSection -> tab4AnatomyCard + tab4RunningRadarCard
        if (Array.isArray(s.workspaces)) {
          s.workspaces.forEach(ws => {
            if (ws && ws.grid && ws.grid['tab4BiometricsSection']) {
              const oldCfg = ws.grid['tab4BiometricsSection'];
              delete ws.grid['tab4BiometricsSection'];
              if (!ws.grid['tab4AnatomyCard']) {
                ws.grid['tab4AnatomyCard'] = {
                  col: oldCfg.col || 1,
                  colSpan: Math.min(oldCfg.colSpan || 7, 7),
                  row: oldCfg.row || 17,
                  minRows: oldCfg.minRows || 8,
                  manualRows: oldCfg.manualRows || null,
                  rowSpan: oldCfg.rowSpan || 8,
                  name: 'Mapa Muscular Anatómico'
                };
              }
              if (!ws.grid['tab4RunningRadarCard']) {
                ws.grid['tab4RunningRadarCard'] = {
                  col: (oldCfg.col || 1) + 7 <= 12 ? (oldCfg.col || 1) + 7 : 8,
                  colSpan: 5,
                  row: oldCfg.row || 17,
                  minRows: oldCfg.minRows || 8,
                  manualRows: oldCfg.manualRows || null,
                  rowSpan: oldCfg.rowSpan || 8,
                  name: 'Tri-Sistema Running y Pista'
                };
              }
            }
            if (ws && Array.isArray(ws.sidebarWidgets)) {
              const idx = ws.sidebarWidgets.indexOf('tab4BiometricsSection');
              if (idx !== -1) {
                ws.sidebarWidgets.splice(idx, 1, 'tab4AnatomyCard', 'tab4RunningRadarCard');
              }
            }
            if (ws && Array.isArray(ws.dockWidgets)) {
              const idx = ws.dockWidgets.indexOf('tab4BiometricsSection');
              if (idx !== -1) {
                ws.dockWidgets.splice(idx, 1, 'tab4AnatomyCard', 'tab4RunningRadarCard');
              }
            }
          });
        }
        if (s.deviceProfiles && typeof s.deviceProfiles === 'object') {
          Object.values(s.deviceProfiles).forEach(dp => {
            if (dp && dp.desktop && dp.desktop.tab4) {
              if (dp.desktop.tab4['tab4BiometricsSection']) {
                const oldCfg = dp.desktop.tab4['tab4BiometricsSection'];
                delete dp.desktop.tab4['tab4BiometricsSection'];
                dp.desktop.tab4['tab4AnatomyCard'] = { col: 1, colSpan: 7, row: oldCfg.row || 17, minRows: 8, rowSpan: 8, name: 'Mapa Muscular Anatómico' };
                dp.desktop.tab4['tab4RunningRadarCard'] = { col: 8, colSpan: 5, row: oldCfg.row || 17, minRows: 8, rowSpan: 8, name: 'Tri-Sistema Running y Pista' };
              }
            }
            if (dp && dp.mobile && Array.isArray(dp.mobile.tab4)) {
              const idx = dp.mobile.tab4.indexOf('tab4BiometricsSection');
              if (idx !== -1) {
                dp.mobile.tab4.splice(idx, 1, 'tab4AnatomyCard', 'tab4RunningRadarCard');
              }
            }
          });
        }
        if (s.globalSidebar && Array.isArray(s.globalSidebar.widgets)) {
          // Filtrar diagramas anatómicos del panel lateral estrecho y asegurar singularidad
          s.globalSidebar.widgets = s.globalSidebar.widgets.filter(id => id !== 'tab4BiometricsSection' && id !== 'tab4AnatomyCard' && id !== 'tab4RunningRadarCard');
          s.globalSidebar.widgets = Array.from(new Set(s.globalSidebar.widgets));
        }
        if (s.globalDock && Array.isArray(s.globalDock.widgets)) {
          const idx = s.globalDock.widgets.indexOf('tab4BiometricsSection');
          if (idx !== -1) s.globalDock.widgets.splice(idx, 1, 'tab4AnatomyCard', 'tab4RunningRadarCard');
        }

        // Blindaje contra colapso de filas en módulos complejos o diagramas SVG guardados previamente
        if (s.workspaces && Array.isArray(s.workspaces)) {
          s.workspaces.forEach(ws => {
            if (ws && ws.grid) {
              if (ws.grid.tab4AnatomyCard && ws.grid.tab4AnatomyCard.rowSpan < 7) {
                ws.grid.tab4AnatomyCard.rowSpan = 8;
                ws.grid.tab4AnatomyCard.minRows = 6;
              }
              if (ws.grid.tab4RunningRadarCard && ws.grid.tab4RunningRadarCard.rowSpan < 7) {
                ws.grid.tab4RunningRadarCard.rowSpan = 8;
                ws.grid.tab4RunningRadarCard.minRows = 6;
              }
              if (ws.grid.tab4EvolutionSection && ws.grid.tab4EvolutionSection.rowSpan < 7) {
                ws.grid.tab4EvolutionSection.rowSpan = 8;
                ws.grid.tab4EvolutionSection.minRows = 7;
              }
              if (ws.grid.tab2ModularHabitsSection && ws.grid.tab2ModularHabitsSection.rowSpan < 5) {
                ws.grid.tab2ModularHabitsSection.rowSpan = 5;
                ws.grid.tab2ModularHabitsSection.minRows = 5;
              }
              if (ws.grid.tab3ExpenseChartsSection && ws.grid.tab3ExpenseChartsSection.rowSpan < 8) {
                ws.grid.tab3ExpenseChartsSection.rowSpan = 10;
                ws.grid.tab3ExpenseChartsSection.minRows = 8;
              }
              if (ws.grid.tab3AntExpensesCard && ws.grid.tab3AntExpensesCard.rowSpan < 6) {
                ws.grid.tab3AntExpensesCard.rowSpan = 8;
                ws.grid.tab3AntExpensesCard.minRows = 6;
              }
            }
          });
        }

        // Determinar estado virgen vs editado sin falsos positivos en respaldos heredados
        const loadedObj = (loaded && typeof loaded === 'object') ? loaded : null;
        const explicitLastEdit = loadedObj ? (Number(loadedObj.lastUserEditAt) || 0) : 0;
        const hasRealLoadedData = hasUserData(s);
        if (explicitLastEdit > 0 || (loadedObj && loadedObj.isVirginLocalState === false) || hasRealLoadedData) {
          s.isVirginLocalState = false;
          s.lastUserEditAt = explicitLastEdit || (loadedObj ? (Number(loadedObj.updatedAt) || 0) : 0);
        } else {
          s.isVirginLocalState = true;
          s.lastUserEditAt = 0;
        }

        return s;
      }

      // ========================================================
      // MOTOR DE FUSIÓN INTELIGENTE POR CAMPO (SYNC SIN FALSOS CONFLICTOS)
      // ========================================================
      function syncDeepEqual(a, b) {
        if (a === b) return true;
        if ((a === null || a === undefined || a === false || a === '') && (b === null || b === undefined || b === false || b === '')) return true;
        if (Array.isArray(a) && Array.isArray(b)) {
          if (a.length !== b.length) return false;
          for (let i = 0; i < a.length; i++) {
            if (!syncDeepEqual(a[i], b[i])) return false;
          }
          return true;
        }
        if (typeof a === 'object' && typeof b === 'object' && a !== null && b !== null) {
          const ka = Object.keys(a);
          const kb = Object.keys(b);
          if (ka.length !== kb.length) return false;
          return ka.every(k => syncDeepEqual(a[k], b[k]));
        }
        return false;
      }

      function isHabitFieldEmpty(val) {
        if (val === null || val === undefined || val === '' || val === false) return true;
        if (Array.isArray(val)) return val.every(x => !x);
        return false;
      }

      function formatSyncHoursHuman(hrs) {
        const totalMin = Math.round((Number(hrs) || 0) * 60);
        if (totalMin <= 0) return '0m';
        const h = Math.floor(totalMin / 60);
        const m = totalMin % 60;
        if (h === 0) return `${m}m`;
        return m > 0 ? `${h}h ${m}m` : `${h}h`;
      }

      function formatHabitValueHuman(habit, val) {
        if (isHabitFieldEmpty(val)) return 'Sin registrar';
        if (Array.isArray(val)) {
          const done = val.filter(Boolean).length;
          const total = val.length;
          if (done === total) return `Completado (${done}/${total})`;
          const activeBlocks = val.map((v, i) => v ? `B${i + 1}` : null).filter(Boolean);
          return `${done} de ${total} (${activeBlocks.join(', ')})`;
        }
        if (val === true || val === 'true') return 'Hecho';
        const unit = habit && habit.unit ? ` ${habit.unit}` : '';
        return `${val}${unit}`;
      }

      function mergeByIdCollection(localArr, cloudArr, lastSnapshotIdsSet = null, tombstonesMap = null) {
        const loc = Array.isArray(localArr) ? localArr : [];
        const cld = Array.isArray(cloudArr) ? cloudArr : [];
        const map = new Map();
        const locIds = new Set(loc.map(x => x && x.id).filter(Boolean));
        const cldIds = new Set(cld.map(x => x && x.id).filter(Boolean));
        let autoAddedFromCloud = 0;
        let keptLocalOnly = 0;

        loc.forEach(item => {
          if (!item || !item.id) return;
          if (tombstonesMap && isDeletedByTombstone(tombstonesMap, item.id, item)) return;
          if (tombstonesMap && tombstonesMap[item.id] && getItemTimestampMs(item) > tombstonesMap[item.id]) {
            delete tombstonesMap[item.id];
          }
          const deletedInCloud = lastSnapshotIdsSet && lastSnapshotIdsSet.has(item.id) && !cldIds.has(item.id);
          if (!deletedInCloud) {
            map.set(item.id, JSON.parse(JSON.stringify(item)));
            if (!cldIds.has(item.id)) keptLocalOnly++;
          }
        });

        cld.forEach(item => {
          if (!item || !item.id) return;
          if (tombstonesMap && isDeletedByTombstone(tombstonesMap, item.id, item)) return;
          if (tombstonesMap && tombstonesMap[item.id] && getItemTimestampMs(item) > tombstonesMap[item.id]) {
            delete tombstonesMap[item.id];
          }
          const deletedInLocal = lastSnapshotIdsSet && lastSnapshotIdsSet.has(item.id) && !locIds.has(item.id);
          if (deletedInLocal) return;
          if (!map.has(item.id)) {
            map.set(item.id, JSON.parse(JSON.stringify(item)));
            autoAddedFromCloud++;
          }
        });

        return { items: Array.from(map.values()), autoAddedFromCloud, keptLocalOnly };
      }

      function indexTreeNodesById(nodes, outMap = new Map()) {
        if (!Array.isArray(nodes)) return outMap;
        nodes.forEach(n => {
          if (n && n.id) outMap.set(n.id, n);
          if (n && Array.isArray(n.children)) indexTreeNodesById(n.children, outMap);
        });
        return outMap;
      }

      function resolveThreeWayField(localVal, cloudVal, baseVal, eqFn = syncDeepEqual) {
        if (eqFn(localVal, cloudVal)) return { status: 'same', value: localVal };
        if (baseVal !== undefined) {
          const locChg = !eqFn(localVal, baseVal);
          const cldChg = !eqFn(cloudVal, baseVal);
          if (!locChg && cldChg) return { status: 'cloud', value: cloudVal };
          if (locChg && !cldChg) return { status: 'local', value: localVal };
          return { status: 'conflict' };
        }
        return { status: 'no_base' };
      }

      function mergeTreeNodesRecursive(localNodes, cloudNodes, lastSnapshotIdsSet, ctx, baseNodesMap = null, tombstonesMap = null) {
        const loc = Array.isArray(localNodes) ? localNodes : [];
        const cld = Array.isArray(cloudNodes) ? cloudNodes : [];
        const locIds = new Set(loc.map(x => x && x.id).filter(Boolean));
        const cldIds = new Set(cld.map(x => x && x.id).filter(Boolean));
        const cldMap = new Map(cld.filter(x => x && x.id).map(x => [x.id, x]));
        const out = [];

        loc.forEach(lNode => {
          if (!lNode || !lNode.id) return;
          if (tombstonesMap && isDeletedByTombstone(tombstonesMap, lNode.id, lNode)) return;
          if (tombstonesMap && tombstonesMap[lNode.id] && getItemTimestampMs(lNode) > tombstonesMap[lNode.id]) {
            delete tombstonesMap[lNode.id];
          }
          const presentInCloudTree = ctx.allCloudIds ? ctx.allCloudIds.has(lNode.id) : cldIds.has(lNode.id);
          const deletedInCloud = lastSnapshotIdsSet && lastSnapshotIdsSet.has(lNode.id) && !presentInCloudTree;
          if (deletedInCloud) return;

          const cNode = cldMap.get(lNode.id);
          if (!cNode) {
            out.push(JSON.parse(JSON.stringify(lNode)));
            ctx.localContributedCount++;
            return;
          }

          const mergedNode = JSON.parse(JSON.stringify(lNode));
          const bNode = baseNodesMap ? baseNodesMap.get(lNode.id) : null;

          // Fusionar subnotas recursivamente
          if (Array.isArray(lNode.children) || Array.isArray(cNode.children)) {
            mergedNode.children = mergeTreeNodesRecursive(lNode.children, cNode.children, lastSnapshotIdsSet, ctx, baseNodesMap, tombstonesMap);
          }

          // Auto-rellenar campos vacíos en uno de los extremos o resolver en 3 vías (incluye asignatura y periodo archivado)
          ['date', 'time', 'note', 'subject', 'archivedTermId', 'archivedTermLabel'].forEach(field => {
            const lv = lNode[field] || '';
            const cv = cNode[field] || '';
            const bv = bNode ? (bNode[field] || '') : undefined;
            const tw = resolveThreeWayField(lv, cv, bv, (a, b) => a === b);
            if (tw.status === 'cloud') {
              mergedNode[field] = field === 'archivedTermId' ? (cv || null) : cv;
              ctx.autoFilledCount++;
            } else if (tw.status === 'local') {
              ctx.localContributedCount++;
            } else if (tw.status === 'no_base') {
              if (!lv && cv) {
                mergedNode[field] = field === 'archivedTermId' ? (cv || null) : cv;
                ctx.autoFilledCount++;
              } else if (lv && !cv) {
                ctx.localContributedCount++;
              }
            }
          });

          const lDone = !!(lNode.done || lNode.status === 'done');
          const cDone = !!(cNode.done || cNode.status === 'done');
          const lTitle = (lNode.title || '').trim();
          const cTitle = (cNode.title || '').trim();
          const lDate = lNode.date || '';
          const cDate = cNode.date || '';

          const lCore = { done: lDone, title: lTitle, date: lDate };
          const cCore = { done: cDone, title: cTitle, date: cDate };
          const bCore = bNode
            ? { done: !!(bNode.done || bNode.status === 'done'), title: (bNode.title || '').trim(), date: bNode.date || '' }
            : undefined;

          const coreTw = resolveThreeWayField(lCore, cCore, bCore, syncDeepEqual);
          if (coreTw.status === 'cloud') {
            mergedNode.title = cNode.title;
            mergedNode.done = cNode.done;
            mergedNode.status = cNode.status;
            mergedNode.date = cNode.date;
            ctx.autoFilledCount++;
          } else if (coreTw.status === 'local') {
            ctx.localContributedCount++;
          } else if (coreTw.status === 'conflict' || (coreTw.status === 'no_base' && (lDone !== cDone || (lTitle && cTitle && lTitle !== cTitle) || (lDate && cDate && lDate !== cDate)))) {
            const catLabel = ctx.cat ? (ctx.cat.charAt(0).toUpperCase() + ctx.cat.slice(1)) : 'Lista';
            const fmtNode = (n) => `${n.title || 'Sin título'}${(n.done || n.status === 'done') ? ' [Hecha]' : ' [Pend.]'}${n.date ? ' (' + n.date + ')' : ''}`;
            ctx.collisions.push({
              id: `list_${ctx.cat}_${lNode.id}`,
              groupLabel: `${catLabel} · Tareas`,
              concept: lTitle || cTitle || 'Tarea',
              fieldType: 'listNode',
              cat: ctx.cat,
              nodeId: lNode.id,
              localText: fmtNode(lNode),
              cloudText: fmtNode(cNode),
              localPayload: { title: lNode.title, done: lNode.done, status: lNode.status, date: lNode.date, time: lNode.time, note: lNode.note },
              cloudPayload: { title: cNode.title, done: cNode.done, status: cNode.status, date: cNode.date, time: cNode.time, note: cNode.note }
            });
          }

          out.push(mergedNode);
        });

        cld.forEach(cNode => {
          if (!cNode || !cNode.id) return;
          if (tombstonesMap && isDeletedByTombstone(tombstonesMap, cNode.id, cNode)) return;
          if (tombstonesMap && tombstonesMap[cNode.id] && getItemTimestampMs(cNode) > tombstonesMap[cNode.id]) {
            delete tombstonesMap[cNode.id];
          }
          if (locIds.has(cNode.id)) return;
          if (ctx.allLocalIds && ctx.allLocalIds.has(cNode.id)) return;
          const deletedInLocal = lastSnapshotIdsSet && lastSnapshotIdsSet.has(cNode.id) && !(ctx.allLocalIds ? ctx.allLocalIds.has(cNode.id) : locIds.has(cNode.id));
          if (deletedInLocal) return;
          out.push(JSON.parse(JSON.stringify(cNode)));
          ctx.autoFilledCount++;
        });

        return out;
      }

      function updateTreeNodeById(nodes, nodeId, payload) {
        if (!Array.isArray(nodes)) return false;
        for (let i = 0; i < nodes.length; i++) {
          if (nodes[i] && nodes[i].id === nodeId) {
            Object.assign(nodes[i], JSON.parse(JSON.stringify(payload)));
            return true;
          }
          if (nodes[i] && Array.isArray(nodes[i].children) && updateTreeNodeById(nodes[i].children, nodeId, payload)) {
            return true;
          }
        }
        return false;
      }

      function mergeStatesByField(localRaw, cloudRaw, lastSnapshot = null, opts = {}) {
        const todayIso = getTodayLocalIso(opts && opts.refDate ? opts.refDate : null);
        const localRawIsVirgin = isVirginLocalState(localRaw);
        const cloudRawIsVirgin = isVirginLocalState(cloudRaw);

        // Si el dispositivo local es virgen (recién inicializado sin ediciones de usuario) y la nube tiene estado real,
        // adopta el estado remoto íntegramente sin mezclar plantilla base ni sobrescribir goalsTemplate/subjectRules/fijos.
        if (localRawIsVirgin && !cloudRawIsVirgin) {
          const adopted = sanitizeState(JSON.parse(JSON.stringify(cloudRaw || {})), opts);
          if (localRaw && localRaw.deviceId) adopted.deviceId = localRaw.deviceId;
          adopted.isVirginLocalState = false;
          if (!Number(adopted.lastUserEditAt)) {
            adopted.lastUserEditAt = Number(cloudRaw?.lastUserEditAt) || Number(cloudRaw?.updatedAt) || Date.now();
          }
          return {
            mergedState: adopted,
            collisions: [],
            autoFilledCount: 1,
            localContributedCount: 0,
            adoptedCloudAsVirgin: true
          };
        }

        const localSt = sanitizeState(JSON.parse(JSON.stringify(localRaw || {})), opts);
        const cloudSt = sanitizeState(JSON.parse(JSON.stringify(cloudRaw || {})), opts);
        const merged = JSON.parse(JSON.stringify(localSt));
        merged.deletedIds = mergeTombstones(localSt.deletedIds, cloudSt.deletedIds);
        const collisions = [];
        let autoFilledCount = 0;
        let localContributedCount = 0;

        const snap = lastSnapshot || getLastSyncSnapshot();
        const baseSt = (snap && snap.baseState) ? sanitizeState(JSON.parse(JSON.stringify(snap.baseState)), opts) : null;
        const snapExpSet = snap && Array.isArray(snap.expIds) ? new Set(snap.expIds) : null;
        const snapListSet = snap && Array.isArray(snap.listIds) ? new Set(snap.listIds) : null;
        const snapHabSet = snap && Array.isArray(snap.habIds) ? new Set(snap.habIds) : null;
        const snapGoalSet = snap && Array.isArray(snap.goalIds) ? new Set(snap.goalIds) : null;
        const snapFixedSet = snap && Array.isArray(snap.fixedIds) ? new Set(snap.fixedIds) : null;
        const snapPlannedSet = snap && Array.isArray(snap.plannedIds) ? new Set(snap.plannedIds) : null;
        const snapFixedHistSet = snap && Array.isArray(snap.fixedHistIds) ? new Set(snap.fixedHistIds) : null;
        const snapPiggySet = snap && Array.isArray(snap.piggyIds) ? new Set(snap.piggyIds) : null;

        const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

        // 1. Hábitos personalizados (definiciones)
        const habMerge = mergeByIdCollection(localSt.customHabits, cloudSt.customHabits, snapHabSet);
        merged.customHabits = habMerge.items;
        autoFilledCount += habMerge.autoAddedFromCloud;
        localContributedCount += habMerge.keptLocalOnly;

        const habitMetaMap = new Map();
        merged.customHabits.forEach(h => { if (h && h.id) habitMetaMap.set(h.id, h); });

        // 2. Listas (fusión recursiva en 3 vías por ID en nodos raíz y subnotas con tombstones)
        const treeCtx = { collisions, autoFilledCount: 0, localContributedCount: 0, cat: '', allLocalIds: null, allCloudIds: null };
        ['entregas', 'notas', 'compras', 'objetivos'].forEach(cat => {
          treeCtx.cat = cat;
          treeCtx.allLocalIds = new Set(indexTreeNodesById(localSt.lists?.[cat]).keys());
          treeCtx.allCloudIds = new Set(indexTreeNodesById(cloudSt.lists?.[cat]).keys());
          const baseCatMap = (baseSt && baseSt.lists && Array.isArray(baseSt.lists[cat]))
            ? indexTreeNodesById(baseSt.lists[cat])
            : null;
          merged.lists[cat] = mergeTreeNodesRecursive(localSt.lists?.[cat], cloudSt.lists?.[cat], snapListSet, treeCtx, baseCatMap, merged.deletedIds.lists);
        });
        autoFilledCount += treeCtx.autoFilledCount;
        localContributedCount += treeCtx.localContributedCount;

        // 2b. Asignaturas (subjectRules) y horario (scheduleTemplate) respetando tombstones
        const subjTombstones = merged.deletedIds.subjectRules || {};
        const mergedSubjectRules = {};
        const deletedSubjectsSet = new Set();
        const allSubjectKeys = new Set([
          ...Object.keys(localSt.subjectRules || {}),
          ...Object.keys(cloudSt.subjectRules || {})
        ]);
        allSubjectKeys.forEach(sub => {
          const cleanSub = String(sub || '').trim();
          if (!cleanSub) return;
          const lRule = localSt.subjectRules ? localSt.subjectRules[sub] : undefined;
          const cRule = cloudSt.subjectRules ? cloudSt.subjectRules[sub] : undefined;
          const delTs = Number(subjTombstones[cleanSub]) || 0;
          if (delTs > 0) {
            const lTs = getItemTimestampMs(lRule);
            const cTs = getItemTimestampMs(cRule);
            if (lTs > delTs || cTs > delTs) {
              delete subjTombstones[cleanSub];
              const winner = cTs > lTs ? cRule : lRule;
              mergedSubjectRules[cleanSub] = JSON.parse(JSON.stringify(winner));
              if (cTs > lTs) autoFilledCount++;
              else localContributedCount++;
            } else {
              deletedSubjectsSet.add(cleanSub);
            }
            return;
          }
          if (lRule && !cRule) {
            mergedSubjectRules[cleanSub] = JSON.parse(JSON.stringify(lRule));
            localContributedCount++;
          } else if (!lRule && cRule) {
            mergedSubjectRules[cleanSub] = JSON.parse(JSON.stringify(cRule));
            autoFilledCount++;
          } else if (lRule && cRule) {
            mergedSubjectRules[cleanSub] = JSON.parse(JSON.stringify(lRule));
          }
        });
        merged.subjectRules = mergedSubjectRules;
        if (!Array.isArray(merged.scheduleTemplate) || merged.scheduleTemplate.length !== 7) {
          merged.scheduleTemplate = [[], [], [], [], [], [], []];
        }
        if (deletedSubjectsSet.size > 0) {
          merged.scheduleTemplate = merged.scheduleTemplate.map(day =>
            Array.isArray(day) ? day.filter(c => !c || !deletedSubjectsSet.has(String(c.subject || '').trim())) : []
          );
        }
        if (Array.isArray(cloudSt.scheduleTemplate) && cloudSt.scheduleTemplate.length === 7) {
          cloudSt.scheduleTemplate.forEach((cDay, dIdx) => {
            if (!Array.isArray(cDay)) return;
            if (!Array.isArray(merged.scheduleTemplate[dIdx])) merged.scheduleTemplate[dIdx] = [];
            cDay.forEach(cls => {
              if (!cls || !cls.subject) return;
              const cSub = String(cls.subject).trim();
              if (deletedSubjectsSet.has(cSub) || isDeletedByTombstone(subjTombstones, cSub, cls)) return;
              const exists = merged.scheduleTemplate[dIdx].some(
                x => x && ((cls.id && x.id === cls.id) || (x.subject === cls.subject && (x.type || 'T') === (cls.type || 'T') && (x.time || '') === (cls.time || '')))
              );
              if (!exists && merged.subjectRules[cSub]) {
                merged.scheduleTemplate[dIdx].push(JSON.parse(JSON.stringify(cls)));
                autoFilledCount++;
              }
            });
          });
        }

        // 3. Metas de ahorro, recibos fijos, gastos previstos y hucha (con tombstones)
        const gMerge = mergeByIdCollection(localSt.savingsGoals, cloudSt.savingsGoals, snapGoalSet);
        merged.savingsGoals = gMerge.items;
        autoFilledCount += gMerge.autoAddedFromCloud;
        localContributedCount += gMerge.keptLocalOnly;

        const fMerge = mergeByIdCollection(localSt.monthlyFixedItems, cloudSt.monthlyFixedItems, snapFixedSet, merged.deletedIds.monthlyFixedItems);
        merged.monthlyFixedItems = fMerge.items;
        autoFilledCount += fMerge.autoAddedFromCloud;
        localContributedCount += fMerge.keptLocalOnly;

        const plMerge = mergeByIdCollection(localSt.plannedExpenses, cloudSt.plannedExpenses, snapPlannedSet, merged.deletedIds.plannedExpenses);
        merged.plannedExpenses = plMerge.items;
        autoFilledCount += plMerge.autoAddedFromCloud;
        localContributedCount += plMerge.keptLocalOnly;

        const fhMerge = mergeByIdCollection(localSt.fixedChargeHistory, cloudSt.fixedChargeHistory, snapFixedHistSet);
        merged.fixedChargeHistory = fhMerge.items;
        autoFilledCount += fhMerge.autoAddedFromCloud;
        localContributedCount += fhMerge.keptLocalOnly;

        const pMerge = mergeByIdCollection(localSt.piggyBank?.history, cloudSt.piggyBank?.history, snapPiggySet);
        merged.piggyBank.history = pMerge.items;
        autoFilledCount += pMerge.autoAddedFromCloud;
        localContributedCount += pMerge.keptLocalOnly;
        const lHistSum = (localSt.piggyBank?.history || []).reduce((s, e) => s + (Number(e?.amount) || 0), 0);
        const mHistSum = (pMerge.items || []).reduce((s, e) => s + (Number(e?.amount) || 0), 0);
        const localPiggyOffset = (Number(localSt.piggyBank?.balance) || 0) - lHistSum;
        if (pMerge.autoAddedFromCloud > 0 || pMerge.keptLocalOnly > 0) {
          merged.piggyBank.balance = Number((localPiggyOffset + mHistSum).toFixed(2));
        } else if ((Number(localSt.piggyBank?.balance) || 0) === 0 && (Number(cloudSt.piggyBank?.balance) || 0) > 0) {
          merged.piggyBank.balance = Number(cloudSt.piggyBank.balance);
          autoFilledCount++;
        }

        // 4. Semanas (fusión día a día y campo a campo con 3-way base)
        const toWeekMap = (wks) => {
          const m = new Map();
          if (!wks) return m;
          const arr = Array.isArray(wks) ? wks : Object.values(wks);
          arr.forEach(w => {
            if (w && w.weekNum !== undefined) m.set(Number(w.weekNum), w);
          });
          return m;
        };

        // Resolver startDate y currentWeek antes de fusionar semanas para filtrar semanas fantasma futuras
        merged.currentWeek = Math.max(Number(localSt.currentWeek) || 1, Number(cloudSt.currentWeek) || 1);
        const locStart = (typeof localSt.startDate === 'string' && parseLocalIsoDate(localSt.startDate)) ? localSt.startDate.trim().slice(0, 10) : null;
        const cldStart = (typeof cloudSt.startDate === 'string' && parseLocalIsoDate(cloudSt.startDate)) ? cloudSt.startDate.trim().slice(0, 10) : null;
        const baseStart = (baseSt && typeof baseSt.startDate === 'string' && parseLocalIsoDate(baseSt.startDate)) ? baseSt.startDate.trim().slice(0, 10) : null;
        if (locStart && cldStart && locStart !== cldStart) {
          const twStart = resolveThreeWayField(locStart, cldStart, baseStart, (a, b) => a === b);
          if (twStart.status === 'cloud') {
            merged.startDate = cldStart;
            autoFilledCount++;
          } else if (twStart.status === 'local') {
            merged.startDate = locStart;
            localContributedCount++;
          } else {
            merged.startDate = cldStart < locStart ? cldStart : locStart;
            autoFilledCount++;
          }
        } else if (!locStart && cldStart) {
          merged.startDate = cldStart;
          autoFilledCount++;
        } else if (locStart) {
          merged.startDate = locStart;
        }
        if (merged.startDate && merged.startDate > todayIso) merged.startDate = todayIso;

        const lWeeksMap = toWeekMap(localSt.weeks);
        const cWeeksMap = toWeekMap(cloudSt.weeks);
        const bWeeksMap = baseSt ? toWeekMap(baseSt.weeks) : null;
        const allWeekNums = Array.from(new Set([...lWeeksMap.keys(), ...cWeeksMap.keys()])).sort((a, b) => a - b);
        const mergedWeeksObj = {};

        allWeekNums.forEach(wNum => {
          // Rechazar semanas fantasma futuras (> currentWeek y cuyo lunes supera hoy real)
          if (wNum > merged.currentWeek && getWeekMondayIso(wNum, merged) > todayIso) {
            return;
          }
          const lw = lWeeksMap.get(wNum);
          const cw = cWeeksMap.get(wNum);
          const bw = bWeeksMap ? bWeeksMap.get(wNum) : null;

          if (!lw && cw) {
            const cwCopy = JSON.parse(JSON.stringify(cw));
            if (Array.isArray(cwCopy.expenses)) {
              cwCopy.expenses = cwCopy.expenses.filter(e => {
                if (!e || !e.id) return false;
                if (isDeletedByTombstone(merged.deletedIds.expenses, e.id, e)) return false;
                const expIso = extractHistoricalExpenseIsoDate(e);
                return !(expIso && expIso > todayIso);
              });
            }
            mergedWeeksObj[wNum] = cwCopy;
            autoFilledCount++;
            return;
          }
          if (lw && !cw) {
            const lwCopy = JSON.parse(JSON.stringify(lw));
            if (Array.isArray(lwCopy.expenses)) {
              lwCopy.expenses = lwCopy.expenses.filter(e => {
                if (!e || !e.id) return false;
                if (isDeletedByTombstone(merged.deletedIds.expenses, e.id, e)) return false;
                const expIso = extractHistoricalExpenseIsoDate(e);
                return !(expIso && expIso > todayIso);
              });
            }
            mergedWeeksObj[wNum] = lwCopy;
            localContributedCount++;
            return;
          }

          const mw = JSON.parse(JSON.stringify(lw));
          const weekLabel = `Semana #${wNum}`;
          const lDays = Array.isArray(lw.days) ? lw.days : [];
          const cDays = Array.isArray(cw.days) ? cw.days : [];
          const bDays = bw && Array.isArray(bw.days) ? bw.days : [];

          for (let dIdx = 0; dIdx < 7; dIdx++) {
            const ld = lDays[dIdx] || {};
            const cd = cDays[dIdx] || {};
            const bd = bDays[dIdx] || null;
            const md = mw.days[dIdx] || {};
            const dayName = DAY_NAMES[dIdx] || `Día ${dIdx + 1}`;
            const groupLabel = `${dayName} (${weekLabel})`;

            // A) Calorías / Nutrición
            const lKcal = Number(ld.nutritionKcal) || 0;
            const cKcal = Number(cd.nutritionKcal) || 0;
            const bKcal = bd ? (Number(bd.nutritionKcal) || 0) : undefined;
            const kcalTw = resolveThreeWayField(lKcal, cKcal, bKcal, (a, b) => a === b);
            if (kcalTw.status === 'cloud') {
              md.nutritionKcal = cKcal;
              md.nutrition = cd.nutrition || md.nutrition;
              md.nutritionScore = cd.nutritionScore !== undefined ? cd.nutritionScore : md.nutritionScore;
              autoFilledCount++;
            } else if (kcalTw.status === 'local') {
              localContributedCount++;
            } else if (kcalTw.status === 'conflict' || (kcalTw.status === 'no_base' && lKcal !== cKcal)) {
              if (lKcal === 0 && cKcal > 0) {
                md.nutritionKcal = cKcal;
                md.nutrition = cd.nutrition || md.nutrition;
                md.nutritionScore = cd.nutritionScore !== undefined ? cd.nutritionScore : md.nutritionScore;
                autoFilledCount++;
              } else if (cKcal === 0 && lKcal > 0) {
                localContributedCount++;
              } else if (lKcal !== cKcal) {
                collisions.push({
                  id: `w${wNum}_d${dIdx}_kcal`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: 'Calorías',
                  fieldType: 'nutritionKcal',
                  localText: `${lKcal} kcal`,
                  cloudText: `${cKcal} kcal`,
                  localPayload: { nutritionKcal: ld.nutritionKcal, nutrition: ld.nutrition, nutritionScore: ld.nutritionScore },
                  cloudPayload: { nutritionKcal: cd.nutritionKcal, nutrition: cd.nutrition, nutritionScore: cd.nutritionScore }
                });
              }
            } else if (lKcal === 0 && cKcal === 0) {
              const lNut = ld.nutrition || 'pending';
              const cNut = cd.nutrition || 'pending';
              const bNut = bd ? (bd.nutrition || 'pending') : undefined;
              const nutTw = resolveThreeWayField(lNut, cNut, bNut, (a, b) => a === b);
              if (nutTw.status === 'cloud') {
                md.nutrition = cNut;
                md.nutritionScore = cd.nutritionScore;
                autoFilledCount++;
              } else if (nutTw.status === 'local') {
                localContributedCount++;
              } else if (nutTw.status === 'conflict' || (nutTw.status === 'no_base' && lNut !== cNut)) {
                if (lNut === 'pending' && cNut !== 'pending') {
                  md.nutrition = cNut;
                  md.nutritionScore = cd.nutritionScore;
                  autoFilledCount++;
                } else if (cNut === 'pending' && lNut !== 'pending') {
                  localContributedCount++;
                } else if (lNut !== cNut) {
                  collisions.push({
                    id: `w${wNum}_d${dIdx}_nutstatus`,
                    weekNum: wNum,
                    dayIdx: dIdx,
                    groupLabel,
                    concept: 'Estado Nutrición',
                    fieldType: 'nutritionStatus',
                    localText: lNut === 'success' ? 'Cumplido' : 'No cumplido',
                    cloudText: cNut === 'success' ? 'Cumplido' : 'No cumplido',
                    localPayload: { nutrition: lNut, nutritionScore: ld.nutritionScore },
                    cloudPayload: { nutrition: cNut, nutritionScore: cd.nutritionScore }
                  });
                }
              }
            }

            // B) Proteína (g)
            const lProt = Number(ld.nutritionProt) || 0;
            const cProt = Number(cd.nutritionProt) || 0;
            const bProt = bd ? (Number(bd.nutritionProt) || 0) : undefined;
            const protTw = resolveThreeWayField(lProt, cProt, bProt, (a, b) => a === b);
            if (protTw.status === 'cloud') {
              md.nutritionProt = cProt;
              autoFilledCount++;
            } else if (protTw.status === 'local') {
              localContributedCount++;
            } else if (protTw.status === 'conflict' || (protTw.status === 'no_base' && lProt !== cProt)) {
              if (lProt === 0 && cProt > 0) {
                md.nutritionProt = cProt;
                autoFilledCount++;
              } else if (cProt === 0 && lProt > 0) {
                localContributedCount++;
              } else if (lProt !== cProt) {
                collisions.push({
                  id: `w${wNum}_d${dIdx}_prot`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: 'Proteína',
                  fieldType: 'nutritionProt',
                  localText: `${lProt} g`,
                  cloudText: `${cProt} g`,
                  localPayload: ld.nutritionProt,
                  cloudPayload: cd.nutritionProt
                });
              }
            }

            // C) Gimnasio
            const lGymSess = Number(ld.gym?.sessions) || 0;
            const cGymSess = Number(cd.gym?.sessions) || 0;
            const bGymVal = bd ? (bd.gym || { sessions: 0 }) : undefined;
            const gymTw = resolveThreeWayField(ld.gym, cd.gym, bGymVal, syncDeepEqual);
            if (gymTw.status === 'cloud') {
              md.gym = JSON.parse(JSON.stringify(cd.gym));
              autoFilledCount++;
            } else if (gymTw.status === 'local') {
              localContributedCount++;
            } else if (gymTw.status === 'conflict' || gymTw.status === 'no_base') {
              if (lGymSess === 0 && cGymSess > 0) {
                md.gym = JSON.parse(JSON.stringify(cd.gym));
                autoFilledCount++;
              } else if (cGymSess === 0 && lGymSess > 0) {
                localContributedCount++;
              } else if (!syncDeepEqual(ld.gym, cd.gym) && (gymTw.status === 'conflict' || (lGymSess > 0 && cGymSess > 0))) {
                const lType = ld.gym?.s1?.custom || ld.gym?.s1?.type || 'Sesión';
                const cType = cd.gym?.s1?.custom || cd.gym?.s1?.type || 'Sesión';
                collisions.push({
                  id: `w${wNum}_d${dIdx}_gym`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: 'Gimnasio',
                  fieldType: 'gym',
                  localText: `${lType} (${lGymSess} ses.)`,
                  cloudText: `${cType} (${cGymSess} ses.)`,
                  localPayload: JSON.parse(JSON.stringify(ld.gym)),
                  cloudPayload: JSON.parse(JSON.stringify(cd.gym))
                });
              }
            }

            // D) Running
            const lRunSess = Number(ld.run?.sessions) || 0;
            const cRunSess = Number(cd.run?.sessions) || 0;
            const lRunKm = Number(ld.run?.km) || 0;
            const cRunKm = Number(cd.run?.km) || 0;
            const lRunActive = lRunSess > 0 || lRunKm > 0;
            const cRunActive = cRunSess > 0 || cRunKm > 0;
            const bRunVal = bd ? (bd.run || { sessions: 0, km: 0 }) : undefined;
            const runTw = resolveThreeWayField(ld.run, cd.run, bRunVal, syncDeepEqual);
            if (runTw.status === 'cloud') {
              md.run = JSON.parse(JSON.stringify(cd.run));
              autoFilledCount++;
            } else if (runTw.status === 'local') {
              localContributedCount++;
            } else if (runTw.status === 'conflict' || runTw.status === 'no_base') {
              if (!lRunActive && cRunActive) {
                md.run = JSON.parse(JSON.stringify(cd.run));
                autoFilledCount++;
              } else if (lRunActive && !cRunActive) {
                localContributedCount++;
              } else if (!syncDeepEqual(ld.run, cd.run) && (runTw.status === 'conflict' || (lRunActive && cRunActive))) {
                const lEff = ld.run?.s1?.effortType && RUNNING_EFFORT_MAP[ld.run.s1.effortType] ? RUNNING_EFFORT_MAP[ld.run.s1.effortType].shortLabel : (ld.run?.s1?.type || '');
                const cEff = cd.run?.s1?.effortType && RUNNING_EFFORT_MAP[cd.run.s1.effortType] ? RUNNING_EFFORT_MAP[cd.run.s1.effortType].shortLabel : (cd.run?.s1?.type || '');
                const lRType = lEff ? ` (${lEff})` : '';
                const cRType = cEff ? ` (${cEff})` : '';
                collisions.push({
                  id: `w${wNum}_d${dIdx}_run`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: 'Running',
                  fieldType: 'run',
                  localText: `${lRunKm} km${lRType}`,
                  cloudText: `${cRunKm} km${cRType}`,
                  localPayload: JSON.parse(JSON.stringify(ld.run)),
                  cloudPayload: JSON.parse(JSON.stringify(cd.run))
                });
              }
            }

            // E) Estudio
            const lStudy = Number(lw.studyRealHours?.[dIdx]) || 0;
            const cStudy = Number(cw.studyRealHours?.[dIdx]) || 0;
            const bStudy = bw ? (Number(bw.studyRealHours?.[dIdx]) || 0) : undefined;
            const studyTw = resolveThreeWayField(lStudy, cStudy, bStudy, (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 0.01);
            if (studyTw.status === 'cloud') {
              if (!Array.isArray(mw.studyRealHours)) mw.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
              mw.studyRealHours[dIdx] = cStudy;
              autoFilledCount++;
            } else if (studyTw.status === 'local') {
              localContributedCount++;
            } else if (studyTw.status === 'conflict' || (studyTw.status === 'no_base' && Math.abs(lStudy - cStudy) > 0.01)) {
              if (lStudy === 0 && cStudy > 0) {
                if (!Array.isArray(mw.studyRealHours)) mw.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
                mw.studyRealHours[dIdx] = cStudy;
                autoFilledCount++;
              } else if (cStudy === 0 && lStudy > 0) {
                localContributedCount++;
              } else if (Math.abs(lStudy - cStudy) > 0.01) {
                collisions.push({
                  id: `w${wNum}_d${dIdx}_study`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: 'Estudio',
                  fieldType: 'studyRealHours',
                  localText: formatSyncHoursHuman(lStudy),
                  cloudText: formatSyncHoursHuman(cStudy),
                  localPayload: lStudy,
                  cloudPayload: cStudy
                });
              }
            }

            // F) Asistencia a clases (day.attendance)
            const lAtt = Array.isArray(ld.attendance) ? ld.attendance : [];
            const cAtt = Array.isArray(cd.attendance) ? cd.attendance : [];
            const bAtt = bd && Array.isArray(bd.attendance) ? bd.attendance : [];
            if (lAtt.length === 0 && cAtt.length > 0) {
              md.attendance = JSON.parse(JSON.stringify(cAtt));
              autoFilledCount++;
            } else if (lAtt.length > 0 && cAtt.length > 0) {
              const attLabel = (st) => st === 'present' ? 'Asistida' : (st === 'absent' ? 'Falta' : (st === 'holiday' ? 'Festivo' : 'Pendiente'));
              md.attendance = lAtt.map((lc, cIdx) => {
                const cc = cAtt[cIdx];
                if (!cc) return JSON.parse(JSON.stringify(lc));
                const bc = bAtt[cIdx];
                const lSt = lc.status || 'pending';
                const cSt = cc.status || 'pending';
                const bSt = bc ? (bc.status || 'pending') : undefined;
                const attTw = resolveThreeWayField(lSt, cSt, bSt, (a, b) => a === b);
                if (attTw.status === 'cloud') {
                  autoFilledCount++;
                  return JSON.parse(JSON.stringify(cc));
                }
                if (attTw.status === 'local') {
                  localContributedCount++;
                  return JSON.parse(JSON.stringify(lc));
                }
                if (attTw.status === 'no_base') {
                  if (lSt === 'pending' && cSt !== 'pending') {
                    autoFilledCount++;
                    return JSON.parse(JSON.stringify(cc));
                  }
                  if (cSt === 'pending' && lSt !== 'pending') {
                    localContributedCount++;
                    return JSON.parse(JSON.stringify(lc));
                  }
                }
                if (lSt !== cSt && (lc.subject || '') === (cc.subject || '')) {
                  collisions.push({
                    id: `w${wNum}_d${dIdx}_att_${cIdx}`,
                    weekNum: wNum,
                    dayIdx: dIdx,
                    classIndex: cIdx,
                    groupLabel,
                    concept: `Clase: ${lc.subject || 'Asignatura'}`,
                    fieldType: 'attendance',
                    localText: attLabel(lSt),
                    cloudText: attLabel(cSt),
                    localPayload: lSt,
                    cloudPayload: cSt
                  });
                }
                return JSON.parse(JSON.stringify(lc));
              });
            }

            // G) Hábitos personalizados
            const allHabitIds = new Set([
              ...Object.keys(lw.customHabitsData || {}),
              ...Object.keys(cw.customHabitsData || {})
            ]);
            allHabitIds.forEach(hId => {
              const lVal = (lw.customHabitsData && Array.isArray(lw.customHabitsData[hId])) ? lw.customHabitsData[hId][dIdx] : null;
              const cVal = (cw.customHabitsData && Array.isArray(cw.customHabitsData[hId])) ? cw.customHabitsData[hId][dIdx] : null;
              if (syncDeepEqual(lVal, cVal)) return;

              const bVal = (bw && bw.customHabitsData && Array.isArray(bw.customHabitsData[hId])) ? bw.customHabitsData[hId][dIdx] : (bw ? null : undefined);
              const habTw = resolveThreeWayField(lVal, cVal, bVal, syncDeepEqual);
              if (habTw.status === 'cloud') {
                if (!mw.customHabitsData) mw.customHabitsData = {};
                if (!Array.isArray(mw.customHabitsData[hId])) mw.customHabitsData[hId] = [null, null, null, null, null, null, null];
                mw.customHabitsData[hId][dIdx] = JSON.parse(JSON.stringify(cVal));
                autoFilledCount++;
                return;
              }
              if (habTw.status === 'local') {
                localContributedCount++;
                return;
              }

              const lEmpty = isHabitFieldEmpty(lVal);
              const cEmpty = isHabitFieldEmpty(cVal);
              if (habTw.status === 'no_base' && lEmpty && !cEmpty) {
                if (!mw.customHabitsData) mw.customHabitsData = {};
                if (!Array.isArray(mw.customHabitsData[hId])) mw.customHabitsData[hId] = [null, null, null, null, null, null, null];
                mw.customHabitsData[hId][dIdx] = JSON.parse(JSON.stringify(cVal));
                autoFilledCount++;
              } else if (habTw.status === 'no_base' && !lEmpty && cEmpty) {
                localContributedCount++;
              } else if (habTw.status === 'conflict' || (!lEmpty && !cEmpty)) {
                const hDef = habitMetaMap.get(hId) || { id: hId, name: 'Hábito' };
                collisions.push({
                  id: `w${wNum}_d${dIdx}_hab_${hId}`,
                  weekNum: wNum,
                  dayIdx: dIdx,
                  groupLabel,
                  concept: hDef.name || 'Hábito',
                  fieldType: 'customHabit',
                  habitId: hId,
                  localText: formatHabitValueHuman(hDef, lVal),
                  cloudText: formatHabitValueHuman(hDef, cVal),
                  localPayload: JSON.parse(JSON.stringify(lVal)),
                  cloudPayload: JSON.parse(JSON.stringify(cVal))
                });
              }
            });

            mw.days[dIdx] = md;
          }

          // G) Gastos de la semana por ID
          const lExps = Array.isArray(lw.expenses) ? lw.expenses : [];
          const cExps = Array.isArray(cw.expenses) ? cw.expenses : [];
          const bExps = bw && Array.isArray(bw.expenses) ? bw.expenses : [];
          const lExpMap = new Map(lExps.filter(e => e && e.id).map(e => [e.id, e]));
          const cExpMap = new Map(cExps.filter(e => e && e.id).map(e => [e.id, e]));
          const bExpMap = new Map(bExps.filter(e => e && e.id).map(e => [e.id, e]));
          const allExpIds = new Set([...lExpMap.keys(), ...cExpMap.keys()]);
          const mergedExps = [];

          const sameExpenseObj = (ea, eb) => Math.abs((Number(ea?.amount) || 0) - (Number(eb?.amount) || 0)) < 0.01 &&
            (ea?.concept || '') === (eb?.concept || '') &&
            (stripCategoryEmoji(ea?.category) || '') === (stripCategoryEmoji(eb?.category) || '') &&
            Boolean(ea?.excludeFromWeeklyLimit) === Boolean(eb?.excludeFromWeeklyLimit) &&
            Number(ea?.dayIndex) === Number(eb?.dayIndex);

          allExpIds.forEach(expId => {
            const le = lExpMap.get(expId);
            const ce = cExpMap.get(expId);
            const be = bExpMap.get(expId);
            const expTombstones = merged.deletedIds.expenses || {};
            const leValid = le && !isDeletedByTombstone(expTombstones, expId, le) && !(extractHistoricalExpenseIsoDate(le) && extractHistoricalExpenseIsoDate(le) > todayIso);
            const ceValid = ce && !isDeletedByTombstone(expTombstones, expId, ce) && !(extractHistoricalExpenseIsoDate(ce) && extractHistoricalExpenseIsoDate(ce) > todayIso);
            if (!leValid && !ceValid) return;
            if (expTombstones[expId]) {
              const bestTs = Math.max(leValid ? getItemTimestampMs(le) : 0, ceValid ? getItemTimestampMs(ce) : 0);
              if (bestTs > expTombstones[expId]) delete expTombstones[expId];
            }

            if (leValid && !ceValid) {
              const deletedInCloud = snapExpSet && snapExpSet.has(expId);
              if (!deletedInCloud) {
                mergedExps.push(JSON.parse(JSON.stringify(le)));
                localContributedCount++;
              }
            } else if (!leValid && ceValid) {
              const deletedInLocal = snapExpSet && snapExpSet.has(expId);
              if (!deletedInLocal) {
                mergedExps.push(JSON.parse(JSON.stringify(ce)));
                autoFilledCount++;
              }
            } else if (leValid && ceValid) {
              const expTw = resolveThreeWayField(le, ce, be, sameExpenseObj);
              if (expTw.status === 'cloud') {
                mergedExps.push(JSON.parse(JSON.stringify(ce)));
                autoFilledCount++;
              } else if (expTw.status === 'local') {
                mergedExps.push(JSON.parse(JSON.stringify(le)));
                localContributedCount++;
              } else {
                mergedExps.push(JSON.parse(JSON.stringify(le)));
                if (!sameExpenseObj(le, ce)) {
                  const dName = DAY_NAMES[Number(le.dayIndex)] || 'Gasto';
                  collisions.push({
                    id: `w${wNum}_exp_${expId}`,
                    weekNum: wNum,
                    dayIdx: Number(le.dayIndex) || 0,
                    groupLabel: `${dName} (${weekLabel})`,
                    concept: `Gasto: ${le.concept || ce.concept || 'Movimiento'}`,
                    fieldType: 'expense',
                    expenseId: expId,
                    localText: `${(Number(le.amount) || 0).toFixed(2)} € (${le.concept || ''})`,
                    cloudText: `${(Number(ce.amount) || 0).toFixed(2)} € (${ce.concept || ''})`,
                    localPayload: JSON.parse(JSON.stringify(le)),
                    cloudPayload: JSON.parse(JSON.stringify(ce))
                  });
                }
              }
            }
          });
          mw.expenses = mergedExps;

          // H) Horas por asignatura
          if (cw.studyBySubject && typeof cw.studyBySubject === 'object') {
            if (!mw.studyBySubject) mw.studyBySubject = {};
            Object.keys(cw.studyBySubject).forEach(sub => {
              const lv = Number(mw.studyBySubject[sub]) || 0;
              const cv = Number(cw.studyBySubject[sub]) || 0;
              if (lv === 0 && cv > 0) {
                mw.studyBySubject[sub] = cv;
                autoFilledCount++;
              }
            });
          }

          // Preservar estado cerrado si cualquiera de las dos se cerró sin colisión
          if (!lw.isClosed && cw.isClosed) {
            mw.isClosed = true;
            mw.closedAt = cw.closedAt;
            autoFilledCount++;
          }

          mergedWeeksObj[wNum] = mw;
        });

        merged.weeks = mergedWeeksObj;

        // 5. Sincronizar biblioteca de Vistas / Perfiles sin sobrescribir la vista activa local
        if (cloudSt.views && cloudSt.views.items) {
          if (!merged.views) merged.views = { activeViewId: localSt.views?.activeViewId || 'base', items: {} };
          Object.keys(cloudSt.views.items).forEach(vId => {
            if (!merged.views.items[vId]) {
              merged.views.items[vId] = JSON.parse(JSON.stringify(cloudSt.views.items[vId]));
            }
          });
        }
        if (cloudSt.deviceProfiles) {
          merged.deviceProfiles = Object.assign({}, cloudSt.deviceProfiles, merged.deviceProfiles || {});
        }

        // 6. Estructuras v5 (Biometría, Focus Sessions, Ingresos mensuales, Topes y Catálogo)
        if (!merged.biometrics || typeof merged.biometrics !== 'object') {
          merged.biometrics = { targetWeightKg: null, dailyWaterGoalL: 2.5, dailySleepGoalH: 8.0, logs: {} };
        }
        if (!merged.biometrics.logs || typeof merged.biometrics.logs !== 'object') merged.biometrics.logs = {};
        const cloudBioLogs = (cloudSt.biometrics && cloudSt.biometrics.logs && typeof cloudSt.biometrics.logs === 'object') ? cloudSt.biometrics.logs : {};
        const baseBioLogs = (baseSt && baseSt.biometrics && baseSt.biometrics.logs && typeof baseSt.biometrics.logs === 'object') ? baseSt.biometrics.logs : {};
        const allBioDateKeys = new Set([
          ...Object.keys(merged.biometrics.logs),
          ...Object.keys(cloudBioLogs)
        ]);
        const eqBioNum = (a, b) => {
          const an = (a === null || a === undefined || a === '') ? null : Number(a);
          const bn = (b === null || b === undefined || b === '') ? null : Number(b);
          if (an === null && bn === null) return true;
          if (an === null || bn === null) return false;
          return Math.abs(an - bn) <= 0.005;
        };
        const bioTombstones = merged.deletedIds.biometricsLogs || {};
        allBioDateKeys.forEach(dk => {
          const parsedDk = parseLocalIsoDate(dk);
          if (!parsedDk || parsedDk.ymd > todayIso) {
            delete merged.biometrics.logs[dk];
            return;
          }
          let cLog = cloudBioLogs[dk] || null;
          let lLog = merged.biometrics.logs[dk] || null;
          const bLog = baseBioLogs[dk] || null;
          const delTs = Number(bioTombstones[dk]) || 0;
          if (delTs > 0) {
            const lTs = Number(lLog?.updatedAt) || 0;
            const cTs = Number(cLog?.updatedAt) || 0;
            if (lLog && lTs <= delTs) {
              delete merged.biometrics.logs[dk];
              lLog = null;
            }
            if (cLog && cTs <= delTs) {
              cLog = null;
            }
            if ((lLog && lTs > delTs) || (cLog && cTs > delTs)) {
              delete bioTombstones[dk];
            } else if (!lLog && !cLog) {
              return;
            }
          }
          if (!lLog && cLog) {
            merged.biometrics.logs[dk] = JSON.parse(JSON.stringify(cLog));
            autoFilledCount++;
          } else if (lLog && !cLog) {
            const hasLocalVal = ['weightKg', 'sleepHours', 'sleepQuality', 'waterL', 'energy'].some(f => lLog[f] !== null && lLog[f] !== undefined);
            if (hasLocalVal) localContributedCount++;
          } else if (lLog && cLog) {
            const fields = ['weightKg', 'sleepHours', 'sleepQuality', 'waterL', 'energy'];
            fields.forEach(f => {
              const lVal = (lLog[f] === undefined) ? null : lLog[f];
              const cVal = (cLog[f] === undefined) ? null : cLog[f];
              const bVal = bLog ? ((bLog[f] === undefined) ? null : bLog[f]) : undefined;
              const tw = resolveThreeWayField(lVal, cVal, bVal, eqBioNum);
              if (tw.status === 'cloud') {
                lLog[f] = cVal;
                autoFilledCount++;
              } else if (tw.status === 'local') {
                localContributedCount++;
              } else if (tw.status === 'conflict' || (tw.status === 'no_base' && !eqBioNum(lVal, cVal))) {
                const lNum = (lVal === null || lVal === '') ? null : Number(lVal);
                const cNum = (cVal === null || cVal === '') ? null : Number(cVal);
                if (f === 'waterL') {
                  const lEff = Number.isFinite(lNum) ? lNum : 0;
                  const cEff = Number.isFinite(cNum) ? cNum : 0;
                  if (cEff > lEff + 0.005) {
                    lLog.waterL = cEff;
                    autoFilledCount++;
                  } else if (lEff > cEff + 0.005) {
                    lLog.waterL = lEff;
                    localContributedCount++;
                  }
                } else if (lNum === null && cNum !== null) {
                  lLog[f] = cVal;
                  autoFilledCount++;
                } else if (cNum === null && lNum !== null) {
                  localContributedCount++;
                } else {
                  const lTs = Number(lLog.updatedAt) || 0;
                  const cTs = Number(cLog.updatedAt) || 0;
                  if (cTs > lTs) {
                    lLog[f] = cVal;
                    autoFilledCount++;
                  } else {
                    localContributedCount++;
                  }
                }
              }
            });
            if (!lLog.note && cLog.note) { lLog.note = cLog.note; autoFilledCount++; }
            if ((Number(cLog.updatedAt) || 0) > (Number(lLog.updatedAt) || 0)) {
              lLog.updatedAt = cLog.updatedAt;
            }
          }
        });
        if (merged.biometrics.targetWeightKg === null && cloudSt.biometrics?.targetWeightKg !== null && cloudSt.biometrics?.targetWeightKg !== undefined) {
          merged.biometrics.targetWeightKg = cloudSt.biometrics.targetWeightKg;
          autoFilledCount++;
        }

        const focusSeen = new Set((merged.focusSessions || []).map(fs => fs && fs.id).filter(Boolean));
        if (Array.isArray(cloudSt.focusSessions)) {
          cloudSt.focusSessions.forEach(fs => {
            if (!fs || !fs.id || focusSeen.has(fs.id)) return;
            const fsDate = parseLocalIsoDate(fs.dateStr);
            if (fsDate && fsDate.ymd > todayIso) return;
            focusSeen.add(fs.id);
            merged.focusSessions.push(JSON.parse(JSON.stringify(fs)));
            autoFilledCount++;
          });
          merged.focusSessions.sort((a, b) => (Number(b.endedAt) || 0) - (Number(a.endedAt) || 0));
          if (merged.focusSessions.length > 500) merged.focusSessions = merged.focusSessions.slice(0, 500);
        }

        const incExtraTombstones = merged.deletedIds.monthlyIncomesExtras || {};
        const todayMonthKeyMerge = todayIso.slice(0, 7);
        if (!merged.monthlyIncomes || typeof merged.monthlyIncomes !== 'object') merged.monthlyIncomes = {};
        const allIncomeMonths = new Set([
          ...Object.keys(merged.monthlyIncomes),
          ...Object.keys((cloudSt.monthlyIncomes && typeof cloudSt.monthlyIncomes === 'object') ? cloudSt.monthlyIncomes : {})
        ]);
        allIncomeMonths.forEach(mk => {
          const lInc = merged.monthlyIncomes[mk];
          const cInc = (cloudSt.monthlyIncomes && cloudSt.monthlyIncomes[mk]) ? cloudSt.monthlyIncomes[mk] : null;
          const filterValidExtras = (arr) => (Array.isArray(arr) ? arr : []).filter(ex => {
            if (!ex || typeof ex !== 'object') return false;
            const pd = parseLocalIsoDate(ex.date);
            if (pd && pd.ymd > todayIso) return false;
            if (!pd && /^\d{4}-\d{2}$/.test(mk) && mk > todayMonthKeyMerge) return false;
            return true;
          });
          if (!lInc && cInc) {
            const cCopy = JSON.parse(JSON.stringify(cInc));
            cCopy.extras = mergeByIdCollection([], filterValidExtras(cCopy.extras), null, incExtraTombstones).items;
            merged.monthlyIncomes[mk] = cCopy;
            autoFilledCount++;
          } else if (lInc && !cInc) {
            lInc.extras = mergeByIdCollection(filterValidExtras(lInc.extras), [], null, incExtraTombstones).items;
          } else if (lInc && cInc) {
            const exMerge = mergeByIdCollection(filterValidExtras(lInc.extras), filterValidExtras(cInc.extras), null, incExtraTombstones);
            lInc.extras = exMerge.items;
            autoFilledCount += exMerge.autoAddedFromCloud;
            localContributedCount += exMerge.keptLocalOnly;
            if ((lInc.base === undefined || lInc.base === null) && cInc.base !== undefined && cInc.base !== null) {
              lInc.base = cInc.base;
              autoFilledCount++;
            }
          }
        });
        if (cloudSt.categoryBudgets && typeof cloudSt.categoryBudgets === 'object') {
          if (!merged.categoryBudgets) merged.categoryBudgets = {};
          Object.keys(cloudSt.categoryBudgets).forEach(ck => {
            if (merged.categoryBudgets[ck] === undefined && cloudSt.categoryBudgets[ck] !== undefined) {
              merged.categoryBudgets[ck] = cloudSt.categoryBudgets[ck];
              autoFilledCount++;
            }
          });
        }
        const delCatSet = new Set([
          ...(Array.isArray(merged.deletedWorkoutCatalogIds) ? merged.deletedWorkoutCatalogIds : []),
          ...(Array.isArray(cloudSt.deletedWorkoutCatalogIds) ? cloudSt.deletedWorkoutCatalogIds : [])
        ]);
        merged.deletedWorkoutCatalogIds = Array.from(delCatSet);
        if (Array.isArray(cloudSt.workoutCatalog) && cloudSt.workoutCatalog.length > 0) {
          const wCatMerge = mergeByIdCollection(merged.workoutCatalog, cloudSt.workoutCatalog, null);
          const localCatById = new Map((merged.workoutCatalog || []).map(c => [c.id, c]));
          const cloudCatById = new Map((cloudSt.workoutCatalog || []).map(c => [c.id, c]));
          merged.workoutCatalog = wCatMerge.items
            .filter(item => item && !delCatSet.has(item.id))
            .map(item => {
              const loc = localCatById.get(item.id);
              const cld = cloudCatById.get(item.id);
              const mergedItem = Object.assign({}, item);
              if (loc && cld) {
                mergedItem.prWeightKg = Math.max(Number(loc.prWeightKg) || 0, Number(cld.prWeightKg) || 0);
                mergedItem.pr1RM = Math.max(Number(loc.pr1RM) || 0, Number(cld.pr1RM) || 0);
                const cldLastPerf = (typeof cld.lastPerformedAt === 'string' && parseLocalIsoDate(cld.lastPerformedAt) && cld.lastPerformedAt <= todayIso)
                  ? cld.lastPerformedAt
                  : '';
                const locLastPerf = (typeof loc.lastPerformedAt === 'string' && parseLocalIsoDate(loc.lastPerformedAt) && loc.lastPerformedAt <= todayIso)
                  ? loc.lastPerformedAt
                  : '';
                if (cldLastPerf > locLastPerf) {
                  mergedItem.lastWeightKg = Number(cld.lastWeightKg) || 0;
                  mergedItem.lastReps = Number(cld.lastReps) || 0;
                  mergedItem.lastSets = Number(cld.lastSets) || 0;
                  mergedItem.lastRpe = cld.lastRpe ?? null;
                  mergedItem.lastPerformedAt = cldLastPerf;
                } else {
                  mergedItem.lastPerformedAt = locLastPerf || null;
                }
              }
              return normalizeWorkoutCatalogItem(mergedItem);
            }).filter(Boolean);
          autoFilledCount += wCatMerge.autoAddedFromCloud;
        } else {
          merged.workoutCatalog = (merged.workoutCatalog || []).filter(item => item && !delCatSet.has(item.id));
        }
        merged.workoutCatalog = mergeDefaultWorkoutCatalog(merged.workoutCatalog, merged.deletedWorkoutCatalogIds);
        const delTplSet = new Set([
          ...(Array.isArray(merged.deletedWorkoutTemplateIds) ? merged.deletedWorkoutTemplateIds : []),
          ...(Array.isArray(cloudSt.deletedWorkoutTemplateIds) ? cloudSt.deletedWorkoutTemplateIds : [])
        ]);
        merged.deletedWorkoutTemplateIds = Array.from(delTplSet);
        if (Array.isArray(cloudSt.workoutTemplates) && cloudSt.workoutTemplates.length > 0) {
          const wTplMerge = mergeByIdCollection(merged.workoutTemplates, cloudSt.workoutTemplates, null);
          merged.workoutTemplates = wTplMerge.items
            .filter(item => item && !delTplSet.has(item.id))
            .map(normalizeWorkoutTemplateItem)
            .filter(Boolean);
          autoFilledCount += wTplMerge.autoAddedFromCloud;
        } else {
          merged.workoutTemplates = (merged.workoutTemplates || []).filter(item => item && !delTplSet.has(item.id));
        }
        const delRunTplSet = new Set([
          ...(Array.isArray(merged.deletedRunningTemplateIds) ? merged.deletedRunningTemplateIds : []),
          ...(Array.isArray(cloudSt.deletedRunningTemplateIds) ? cloudSt.deletedRunningTemplateIds : [])
        ]);
        merged.deletedRunningTemplateIds = Array.from(delRunTplSet);
        if (Array.isArray(cloudSt.runningTemplates) && cloudSt.runningTemplates.length > 0) {
          const rTplMerge = mergeByIdCollection(merged.runningTemplates, cloudSt.runningTemplates, null);
          merged.runningTemplates = rTplMerge.items
            .filter(item => item && !delRunTplSet.has(item.id))
            .map(normalizeRunningTemplateItem)
            .filter(Boolean);
          autoFilledCount += rTplMerge.autoAddedFromCloud;
        }
        if (cloudSt.aiBridge && typeof cloudSt.aiBridge === 'object') {
          if (!merged.aiBridge || typeof merged.aiBridge !== 'object') {
            merged.aiBridge = { autoImportInbox: false, processedInboxHashes: [] };
          }
          const locHashes = Array.isArray(merged.aiBridge.processedInboxHashes) ? merged.aiBridge.processedInboxHashes : [];
          const cldHashes = Array.isArray(cloudSt.aiBridge.processedInboxHashes) ? cloudSt.aiBridge.processedInboxHashes : [];
          merged.aiBridge.processedInboxHashes = Array.from(new Set([...locHashes, ...cldHashes].map(String).filter(Boolean))).slice(-200);
        }
        // Fusión de categorías personalizadas de finanzas (preserva categorías creadas por el usuario en ambos dispositivos)
        if (cloudSt.financeSettings && Array.isArray(cloudSt.financeSettings.customCategories) && cloudSt.financeSettings.customCategories.length > 0) {
          if (!merged.financeSettings || typeof merged.financeSettings !== 'object') merged.financeSettings = {};
          const locCats = Array.isArray(merged.financeSettings.customCategories) ? merged.financeSettings.customCategories : [];
          const seenCatNames = new Set(locCats.map(c => stripCategoryEmoji(c && c.name).toLowerCase()).filter(Boolean));
          const seenCatIds = new Set(locCats.map(c => c && c.id).filter(Boolean));
          cloudSt.financeSettings.customCategories.forEach(c => {
            if (!c || typeof c !== 'object') return;
            const cleanN = stripCategoryEmoji(c.name);
            if (!cleanN) return;
            const keyN = cleanN.toLowerCase();
            if (!seenCatNames.has(keyN) && (!c.id || !seenCatIds.has(c.id))) {
              seenCatNames.add(keyN);
              if (c.id) seenCatIds.add(c.id);
              locCats.push(JSON.parse(JSON.stringify(c)));
              autoFilledCount++;
            }
          });
          merged.financeSettings.customCategories = locCats;
        }
        // Fusión de cuatrimestres archivados y estado de periodo académico
        if (Array.isArray(cloudSt.archivedTerms) && cloudSt.archivedTerms.length > 0) {
          const termsMerge = mergeByIdCollection(merged.archivedTerms || [], cloudSt.archivedTerms, null);
          merged.archivedTerms = termsMerge.items.sort((a, b) => (Number(a.archivedAt) || 0) - (Number(b.archivedAt) || 0));
          autoFilledCount += termsMerge.autoAddedFromCloud;
        }
        const locTermStart = Math.max(1, parseInt(merged.academicTermStartWeek, 10) || 1);
        const cldTermStart = Math.max(1, parseInt(cloudSt.academicTermStartWeek, 10) || 1);
        if (cldTermStart > locTermStart) {
          merged.academicTermStartWeek = cldTermStart;
          if (cloudSt.academicTermStartDate) merged.academicTermStartDate = cloudSt.academicTermStartDate;
          autoFilledCount++;
        } else {
          merged.academicTermStartWeek = locTermStart;
          if (!merged.academicTermStartDate && cloudSt.academicTermStartDate) {
            merged.academicTermStartDate = cloudSt.academicTermStartDate;
            autoFilledCount++;
          }
        }
        if (cloudSt.academicMode === 'no_classes' || cloudSt.academicMode === 'classes') {
          const bMode = baseSt ? baseSt.academicMode : undefined;
          const twMode = resolveThreeWayField(merged.academicMode || 'classes', cloudSt.academicMode, bMode, (a, b) => a === b);
          if (twMode.status === 'cloud') {
            merged.academicMode = cloudSt.academicMode;
            if (merged.enabledModules) merged.enabledModules.academic = (cloudSt.academicMode === 'classes');
            autoFilledCount++;
          }
        } else {
          merged.runningTemplates = (merged.runningTemplates || []).filter(item => item && !delRunTplSet.has(item.id));
        }
        if (merged.workoutCatalog.length > 0 || cloudSt.workoutCatalogSeeded) {
          merged.workoutCatalogSeeded = true;
        }
        merged.lastUserEditAt = Math.max(Number(localSt.lastUserEditAt) || 0, Number(cloudSt.lastUserEditAt) || 0);
        merged.isVirginLocalState = Boolean(localSt.isVirginLocalState && cloudSt.isVirginLocalState && !hasUserData(merged));

        return {
          mergedState: merged,
          collisions,
          autoFilledCount,
          localContributedCount
        };
      }

      function applyMergeDecisions(mergeResult, choicesMap = {}) {
        if (!mergeResult || !mergeResult.mergedState) return null;
        const resultState = JSON.parse(JSON.stringify(mergeResult.mergedState));
        const weeksMap = resultState.weeks || {};

        (mergeResult.collisions || []).forEach(col => {
          const choice = choicesMap[col.id] || 'local';
          if (choice !== 'cloud') return; // 'local' ya está puesto en mergedState

          const wk = weeksMap[col.weekNum] || weeksMap[String(col.weekNum)];
          if (!wk) return;

          if (col.fieldType === 'nutritionKcal' && wk.days && wk.days[col.dayIdx]) {
            wk.days[col.dayIdx].nutritionKcal = col.cloudPayload.nutritionKcal;
            wk.days[col.dayIdx].nutrition = col.cloudPayload.nutrition;
            wk.days[col.dayIdx].nutritionScore = col.cloudPayload.nutritionScore;
          } else if (col.fieldType === 'nutritionStatus' && wk.days && wk.days[col.dayIdx]) {
            wk.days[col.dayIdx].nutrition = col.cloudPayload.nutrition;
            wk.days[col.dayIdx].nutritionScore = col.cloudPayload.nutritionScore;
          } else if (col.fieldType === 'nutritionProt' && wk.days && wk.days[col.dayIdx]) {
            wk.days[col.dayIdx].nutritionProt = col.cloudPayload;
          } else if (col.fieldType === 'gym' && wk.days && wk.days[col.dayIdx]) {
            wk.days[col.dayIdx].gym = JSON.parse(JSON.stringify(col.cloudPayload));
          } else if (col.fieldType === 'run' && wk.days && wk.days[col.dayIdx]) {
            wk.days[col.dayIdx].run = JSON.parse(JSON.stringify(col.cloudPayload));
          } else if (col.fieldType === 'studyRealHours') {
            if (!Array.isArray(wk.studyRealHours)) wk.studyRealHours = [0, 0, 0, 0, 0, 0, 0];
            wk.studyRealHours[col.dayIdx] = col.cloudPayload;
          } else if (col.fieldType === 'customHabit') {
            if (!wk.customHabitsData) wk.customHabitsData = {};
            if (!Array.isArray(wk.customHabitsData[col.habitId])) wk.customHabitsData[col.habitId] = [null, null, null, null, null, null, null];
            wk.customHabitsData[col.habitId][col.dayIdx] = JSON.parse(JSON.stringify(col.cloudPayload));
          } else if (col.fieldType === 'attendance' && wk.days && wk.days[col.dayIdx] && Array.isArray(wk.days[col.dayIdx].attendance) && wk.days[col.dayIdx].attendance[col.classIndex]) {
            wk.days[col.dayIdx].attendance[col.classIndex].status = col.cloudPayload;
          } else if (col.fieldType === 'listNode' && resultState.lists && resultState.lists[col.cat]) {
            updateTreeNodeById(resultState.lists[col.cat], col.nodeId, col.cloudPayload);
          } else if (col.fieldType === 'expense' && Array.isArray(wk.expenses)) {
            const idx = wk.expenses.findIndex(e => e && e.id === col.expenseId);
            if (idx !== -1) wk.expenses[idx] = JSON.parse(JSON.stringify(col.cloudPayload));
          }
        });

        return sanitizeState(resultState);
      }

      // ========================================================
      // ========================================================
      // MOTOR DE PERSISTENCIA MAESTRO INDEXEDDB (Conexión Singleton)
      // ========================================================

      function createPrunedLocalStorageSnapshot(fullState) {
        if (!fullState || !fullState.weeks) return fullState;
        const weekKeys = Object.keys(fullState.weeks).sort((a, b) => Number(a) - Number(b));
        const keepKeys = new Set();
        if (fullState.currentWeek) keepKeys.add(fullState.currentWeek);
        if (fullState.viewingWeek) keepKeys.add(fullState.viewingWeek);
        weekKeys.slice(-4).forEach(k => keepKeys.add(k));

        const prunedWeeks = {};
        keepKeys.forEach(k => {
          if (fullState.weeks[k]) prunedWeeks[k] = fullState.weeks[k];
        });

        return Object.assign({}, fullState, { weeks: prunedWeeks });
      }

      function cleanupLegacyHeavyLocalStorage() {
        if (typeof localStorage === 'undefined') return;
        const legacyKeys = [
          STORAGE_KEY,
          'centro_control_pre_sync_backup',
          'gdrive_last_synced_snapshot',
          'CC_LOCAL_DEVICE_LAYOUT_DESKTOP',
          'CC_LOCAL_DEVICE_LAYOUT_MOBILE'
        ];
        legacyKeys.forEach(k => {
          try { localStorage.removeItem(k); } catch (_) {}
        });
      }

      function loadState() {
        const bootPrefs = loadBootPreferences();
        try {
          if (typeof window !== 'undefined' && 'indexedDB' in window) {
            // Arranque inmediato con preferencias ligeras; el estado completo se carga desde IndexedDB en loadStateAsync()
            state = sanitizeState(bootPrefs ? { theme: bootPrefs.theme, themePalette: bootPrefs.themePalette, activeTab: bootPrefs.activeTab } : {});
          } else {
            const raw = (typeof localStorage !== 'undefined') ? localStorage.getItem(STORAGE_KEY) : null;
            state = sanitizeState(raw ? JSON.parse(raw) : (bootPrefs ? { theme: bootPrefs.theme, themePalette: bootPrefs.themePalette } : {}));
          }
        } catch (e) {
          state = sanitizeState({});
        }
        checkAndResumePomo();
      }

      async function loadStateAsync() {
        const bootPrefs = loadBootPreferences();
        if (typeof window === 'undefined' || !('indexedDB' in window)) {
          loadState();
          return state;
        }
        try {
          const [idbState, idbSyncSnap] = await Promise.all([
            idbGet('root_state'),
            idbGet('gdrive_last_synced_snapshot')
          ]);
          if (idbSyncSnap && typeof idbSyncSnap === 'object') {
            _lastSyncSnapshotCache = idbSyncSnap;
          }

          if (idbState && typeof idbState === 'object') {
            state = sanitizeState(idbState);
            saveBootPreferences(state);
            cleanupLegacyHeavyLocalStorage();
          } else {
            // Migración transparente desde localStorage v2.9.x hacia IndexedDB maestro
            let legacyRaw = null;
            try { legacyRaw = (typeof localStorage !== 'undefined') ? localStorage.getItem(STORAGE_KEY) : null; } catch (_) {}
            if (legacyRaw) {
              state = sanitizeState(JSON.parse(legacyRaw));
              await idbSet('root_state', state);
              saveBootPreferences(state);
              cleanupLegacyHeavyLocalStorage();
            } else {
              let recoveredMirror = null;
              if (window.PlatformBridge && typeof window.PlatformBridge.isNative === 'function' && window.PlatformBridge.isNative()) {
                try {
                  recoveredMirror = await window.PlatformBridge.readMirrorBackup();
                } catch (_) {}
              }
              if (recoveredMirror && typeof recoveredMirror === 'object') {
                state = sanitizeState(recoveredMirror);
                await idbSet('root_state', state);
                saveBootPreferences(state);
                window.__ccRecoveredFromMirror = true;
              } else {
                state = sanitizeState(bootPrefs ? { theme: bootPrefs.theme, themePalette: bootPrefs.themePalette, activeTab: bootPrefs.activeTab } : {});
                await idbSet('root_state', state);
                saveBootPreferences(state);
              }
            }
          }
        } catch (_) {
          loadState();
        }
        checkAndResumePomo();
        return state;
      }
      window.loadStateAsync = loadStateAsync;

      function saveUiOnly() {
        try {
          idbSet('root_state', state);
          saveBootPreferences(state);
        } catch (_) {}
      }
      window.openCCDatabase = openCCDatabase;
      window.idbGet = idbGet;
      window.idbSet = idbSet;
      window.idbDelete = idbDelete;
      window.saveBootPreferences = saveBootPreferences;
      window.loadBootPreferences = loadBootPreferences;
      window.saveUiOnly = saveUiOnly;
      window.applyCloudDownload = applyCloudDownload;
      window.syncGdriveCloud = syncGdriveCloud;
      window.flushPendingGdriveSync = flushPendingGdriveSync;
      window.handleAppFocusPull = handleAppFocusPull;
      window.ensureGdriveToken = ensureGdriveToken;
      window.hydrateNativeGoogleSession = hydrateNativeGoogleSession;
      window.getAndroidOAuthClientId = getAndroidOAuthClientId;
      window.getLocalDeviceId = getLocalDeviceId;
      window.getPendingCloudConflictJson = () => pendingCloudConflictJson;
      window.getPendingCloudMergeResult = () => pendingCloudMergeResult;
      window.clearPendingCloudConflictJson = () => { pendingCloudConflictJson = null; pendingCloudMergeResult = null; };
      window.mergeStatesByField = mergeStatesByField;
      window.migrateState = migrateState;
      window.APP_VERSION = APP_VERSION;
      window.toLocalIsoDate = toLocalIsoDate;
      window.getTodayLocalIso = getTodayLocalIso;
      window.parseLocalIsoDate = parseLocalIsoDate;
      window.isFutureHistoricalIsoDate = isFutureHistoricalIsoDate;
      window.extractHistoricalExpenseIsoDate = extractHistoricalExpenseIsoDate;
      window.addDaysToIsoDate = addDaysToIsoDate;
      window.getMondayIsoOf = getMondayIsoOf;
      window.getWeekMondayIso = getWeekMondayIso;
      window.getWeekDayIsoCanonical = getWeekDayIsoCanonical;
      window.DEMO_SEED_DATA = DEMO_SEED_DATA;
      window.TOMBSTONE_COLLECTIONS = TOMBSTONE_COLLECTIONS;
      window.ensureDeletedIdsStructure = ensureDeletedIdsStructure;
      window.recordTombstone = recordTombstone;
      window.clearTombstone = clearTombstone;
      window.isDeletedByTombstone = isDeletedByTombstone;
      window.mergeTombstones = mergeTombstones;
      window.hasUserData = hasUserData;
      window.isVirginLocalState = isVirginLocalState;
      window.promoteOrCreateNextWeek = promoteOrCreateNextWeek;
      window.CURRENT_SCHEMA_VERSION = CURRENT_SCHEMA_VERSION;
      window.applyMergeDecisions = applyMergeDecisions;
      window.saveLastSyncSnapshot = saveLastSyncSnapshot;
      window.ALL_MUSCLE_GROUPS = ALL_MUSCLE_GROUPS;
      window.createEmptyWeek = createEmptyWeek;
      window.sanitizeState = sanitizeState;
      window.normalizeWorkoutCatalogItem = normalizeWorkoutCatalogItem;
      window.normalizeWorkoutTemplateItem = normalizeWorkoutTemplateItem;
      window.normalizeRunningTemplateItem = normalizeRunningTemplateItem;
      window.DEFAULT_FINANCE_CATEGORIES = DEFAULT_FINANCE_CATEGORIES;
      window.DEFAULT_WORKOUT_CATEGORIES = DEFAULT_WORKOUT_CATEGORIES;
      window.DEFAULT_WORKOUT_CATALOG = DEFAULT_WORKOUT_CATALOG;
      window.mergeDefaultWorkoutCatalog = mergeDefaultWorkoutCatalog;
      window.normalizeWorkoutNameKey = normalizeWorkoutNameKey;
      window.RUNNING_EFFORT_TYPES = RUNNING_EFFORT_TYPES;
      window.RUNNING_EFFORT_MAP = RUNNING_EFFORT_MAP;
      window.RUNNING_PRESETS = RUNNING_PRESETS;
      window.createDefaultRunBlockForEffort = createDefaultRunBlockForEffort;
      window.normalizeRunBlock = normalizeRunBlock;
      window.normalizeRunIntervals = normalizeRunIntervals;
      window.normalizeRunSession = normalizeRunSession;
      window.stripCategoryEmoji = stripCategoryEmoji;
      window.inferIconIdForCategory = inferIconIdForCategory;
      window.resolveCategoryMeta = resolveCategoryMeta;
      window.renderCategoryIcon = renderCategoryIcon;
      window.resetGdriveSyncLock = () => {
        isGdriveSyncing = false;
        isDriveRequestActive = false;
      };

      let _widgetSnapshotDebounceTimer = null;
      function resolveDateKeyToWeekAndDay(dateKey, targetState, refDate) {
        const st = targetState || (typeof state !== 'undefined' ? state : {});
        const now = refDate instanceof Date ? refDate : new Date();
        const fallbackWeekNum = Number(st.currentWeek) || 1;
        const fallbackDayIdx = (now.getDay() + 6) % 7;

        if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey.trim())) {
          return { weekNum: fallbackWeekNum, dayIdx: fallbackDayIdx };
        }
        const [ty, tm, td] = dateKey.trim().split('-').map(Number);

        const hasExplicitStart = typeof st.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.startDate);
        let base;
        if (hasExplicitStart) {
          const [by, bm, bd] = st.startDate.split('-').map(Number);
          base = new Date(by, bm - 1, bd);
        } else {
          base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }
        const mondayOffset = (base.getDay() + 6) % 7;
        const firstMonday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - mondayOffset);

        const targetUtcMs = Date.UTC(ty, tm - 1, td);
        const firstMondayUtcMs = Date.UTC(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate());
        const diffDays = Math.round((targetUtcMs - firstMondayUtcMs) / 86400000);
        if (!Number.isFinite(diffDays) || diffDays < 0) {
          return hasExplicitStart ? { weekNum: null, dayIdx: -1 } : { weekNum: fallbackWeekNum, dayIdx: fallbackDayIdx };
        }
        const weekNum = Math.floor(diffDays / 7) + 1;
        const dayIdx = ((diffDays % 7) + 7) % 7;
        if (st.weeks && st.weeks[weekNum]) {
          return { weekNum, dayIdx };
        }
        return hasExplicitStart ? { weekNum: null, dayIdx: -1 } : { weekNum: fallbackWeekNum, dayIdx };
      }

      const _appliedWidgetWaterOps = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

      function applyPendingWidgetActionsToState(actions, targetState, refDate) {
        const st = targetState || (typeof state !== 'undefined' ? state : null);
        if (!st || !Array.isArray(actions) || actions.length === 0) {
          return { processed: 0, applied: 0, touchedWeeks: [] };
        }

        const ordered = actions
          .filter(a => a && typeof a === 'object')
          .slice()
          .sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));

        let applied = 0;
        const touchedWeeksSet = new Set();

        const findAndToggleTaskInNodes = (nodes, targetId, desiredDone) => {
          if (!Array.isArray(nodes)) return false;
          for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            if (!node || typeof node !== 'object') continue;
            if (String(node.id) === targetId) {
              const curDone = node.done === true || node.status === 'done';
              if (curDone !== desiredDone) {
                node.done = desiredDone;
                node.status = desiredDone ? 'done' : 'pending';
                return 'changed';
              }
              return 'already';
            }
            if (Array.isArray(node.children)) {
              const childRes = findAndToggleTaskInNodes(node.children, targetId, desiredDone);
              if (childRes) return childRes;
            }
          }
          return false;
        };

        ordered.forEach((act) => {
          if (act.type === 'add_water_250') {
            const baseDate = refDate instanceof Date ? refDate : new Date();
            const fallbackDateKey = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;
            const dateKey = String(act.dateKey || fallbackDateKey).slice(0, 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || dateKey > fallbackDateKey) return;
            const resolvedWaterDay = resolveDateKeyToWeekAndDay(dateKey, st, baseDate);
            if (resolvedWaterDay && resolvedWaterDay.weekNum !== null) {
              touchedWeeksSet.add(resolvedWaterDay.weekNum);
            }
            if (!st.biometrics || typeof st.biometrics !== 'object') {
              st.biometrics = { targetWeightKg: null, dailyWaterGoalL: 2.5, dailySleepGoalH: 8.0, logs: {} };
            }
            if (!st.biometrics.logs || typeof st.biometrics.logs !== 'object') {
              st.biometrics.logs = {};
            }
            if (!st.biometrics.logs[dateKey] || typeof st.biometrics.logs[dateKey] !== 'object') {
              st.biometrics.logs[dateKey] = { date: dateKey, weightKg: null, sleepHours: null, sleepQuality: null, waterL: 0, energy: null, note: '', updatedAt: 0 };
            }
            const log = st.biometrics.logs[dateKey];
            const curL = Number(log.waterL) || 0;
            const targetWaterMl = Number(act.targetWaterMl);
            const actTs = Number(act.ts) || 0;
            const opKey = `add_water_250:${dateKey}:${actTs}:${Number(act.deltaMl) || 250}:${Number.isFinite(targetWaterMl) ? targetWaterMl : ''}`;
            let seen = null;
            if (_appliedWidgetWaterOps) {
              seen = _appliedWidgetWaterOps.get(st);
              if (!seen) {
                seen = new Set();
                _appliedWidgetWaterOps.set(st, seen);
              }
              if (seen.has(opKey)) return;
            }
            const deltaL = Math.max(0.05, (Number(act.deltaMl) || 250) / 1000);
            let nextL = curL;
            if (Number.isFinite(targetWaterMl) && targetWaterMl > 0) {
              const targetL = Math.max(0, Math.min(10, Number((targetWaterMl / 1000).toFixed(2))));
              if (targetL > curL + 0.001) {
                nextL = targetL;
              } else if (actTs > 0 && actTs > (Number(log.updatedAt) || 0)) {
                nextL = Math.max(0, Math.min(10, Number((curL + deltaL).toFixed(2))));
              }
            } else {
              nextL = Math.max(0, Math.min(10, Number((curL + deltaL).toFixed(2))));
            }
            if (seen) seen.add(opKey);
            if (nextL > curL + 0.001) {
              const stamp = Math.max(Number(log.updatedAt) || 0, actTs || Date.now());
              log.waterL = nextL;
              log.updatedAt = stamp;
              // Solo reflejar agua en wkTodayKey si NO es una fecha futura (> hoy real)
              if (dateKey === fallbackDateKey && typeof getWeekDayIsoDate === 'function') {
                const curWkNum = Number(st.currentWeek) || 1;
                const todayDIdx = (baseDate.getDay() + 6) % 7;
                const wkTodayKey = getWeekDayIsoDate(curWkNum, todayDIdx, st);
                if (wkTodayKey && wkTodayKey !== dateKey && wkTodayKey <= fallbackDateKey && /^\d{4}-\d{2}-\d{2}$/.test(wkTodayKey)) {
                  if (!st.biometrics.logs[wkTodayKey] || typeof st.biometrics.logs[wkTodayKey] !== 'object') {
                    st.biometrics.logs[wkTodayKey] = { date: wkTodayKey, weightKg: null, sleepHours: null, sleepQuality: null, waterL: 0, energy: null, note: '', updatedAt: 0 };
                  }
                  st.biometrics.logs[wkTodayKey].waterL = nextL;
                  st.biometrics.logs[wkTodayKey].updatedAt = stamp;
                }
              }
              applied += 1;
            }
            return;
          }

          if (act.type === 'toggle_task' && act.taskId) {
            if (!st.lists || typeof st.lists !== 'object') return;
            const targetId = String(act.taskId);
            const desiredDone = Boolean(act.value);
            const cat = act.listCat ? String(act.listCat) : '';
            const cats = cat && Array.isArray(st.lists[cat]) ? [cat] : ['entregas', 'objetivos', 'notas', 'compras'];
            for (let c = 0; c < cats.length; c++) {
              const res = findAndToggleTaskInNodes(st.lists[cats[c]], targetId, desiredDone);
              if (res === 'changed') {
                applied += 1;
                break;
              } else if (res === 'already') {
                break;
              }
            }
            return;
          }

          if (act.type !== 'toggle_habit' || !act.habitId) return;
          const habitId = String(act.habitId);
          const habit = Array.isArray(st.customHabits)
            ? st.customHabits.find(h => h && String(h.id) === habitId)
            : null;
          if (!habit) return;
          if (habit.type && habit.type !== 'binary_check') return;

          const { weekNum, dayIdx } = resolveDateKeyToWeekAndDay(act.dateKey, st, refDate);
          if (weekNum === null || dayIdx < 0 || dayIdx > 6) return;
          const wk = st.weeks && st.weeks[weekNum];
          if (!wk || wk.isClosed) return;

          if (!wk.customHabitsData || typeof wk.customHabitsData !== 'object') {
            wk.customHabitsData = {};
          }
          if (!Array.isArray(wk.customHabitsData[habitId])) {
            wk.customHabitsData[habitId] = [null, null, null, null, null, null, null];
          }

          const rawDailySlot = (habit.dailySlots && Array.isArray(habit.dailySlots)) ? habit.dailySlots[dayIdx] : undefined;
          const hasExplicitDailySlot = rawDailySlot !== undefined && rawDailySlot !== null && rawDailySlot !== '';
          const slotLabelsCount = Array.isArray(habit.slotLabels)
            ? habit.slotLabels.filter(l => String(l || '').trim() !== '').length
            : 0;
          const cur = wk.customHabitsData[habitId][dayIdx];
          const curArrLen = Array.isArray(cur) ? cur.length : 0;
          const daySlots = hasExplicitDailySlot
            ? Number(rawDailySlot)
            : Math.max(Number(habit.slotsCount) || Number(habit.blocksPerDay) || 1, slotLabelsCount, curArrLen, 1);
          const slotsCount = Math.max(1, daySlots);
          const desiredVal = Boolean(act.value);

          if (slotsCount <= 1) {
            const curBool = (cur === true || cur === 1 || cur === 'true' || (Array.isArray(cur) && Boolean(cur[0])));
            if (curBool !== desiredVal) {
              wk.customHabitsData[habitId][dayIdx] = desiredVal ? true : null;
              applied += 1;
              touchedWeeksSet.add(weekNum);
            }
          } else {
            let slotsArr;
            if (Array.isArray(cur)) {
              slotsArr = cur.slice();
            } else if (cur === true || cur === 1 || cur === 'true') {
              slotsArr = Array(slotsCount).fill(true);
            } else {
              slotsArr = Array(slotsCount).fill(false);
            }
            while (slotsArr.length < slotsCount) slotsArr.push(false);
            const sIdx = Math.max(0, Math.min(slotsCount - 1, Number(act.slotIdx) || 0));
            if (Boolean(slotsArr[sIdx]) !== desiredVal) {
              slotsArr[sIdx] = desiredVal;
              wk.customHabitsData[habitId][dayIdx] = slotsArr;
              applied += 1;
              touchedWeeksSet.add(weekNum);
            }
          }
        });

        return {
          processed: ordered.length,
          applied,
          touchedWeeks: Array.from(touchedWeeksSet)
        };
      }

      function publishNativeWidgetSnapshotNow() {
        if (typeof window === 'undefined' || !window.PlatformBridge) return Promise.resolve(false);
        if (_widgetSnapshotDebounceTimer) {
          clearTimeout(_widgetSnapshotDebounceTimer);
          _widgetSnapshotDebounceTimer = null;
        }
        try {
          const fallbackWk = (typeof getActiveWeek === 'function') ? getActiveWeek() : {};
          const now = new Date();
          const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
          const resolvedToday = resolveDateKeyToWeekAndDay(todayKey, state, now);
          const todayWkNum = (resolvedToday && resolvedToday.weekNum !== null && state?.weeks?.[resolvedToday.weekNum])
            ? resolvedToday.weekNum
            : state?.currentWeek;
          const currentWk = (state && state.weeks && state.weeks[todayWkNum]) ? state.weeks[todayWkNum] : ((state && state.weeks && state.weeks[state.currentWeek]) ? state.weeks[state.currentWeek] : fallbackWk);
          const metricsObj = (typeof calculateWeekMetrics === 'function') ? calculateWeekMetrics(currentWk) : {};
          const finObj = (typeof computeFinancialSummary === 'function') ? computeFinancialSummary(state, currentWk) : {};
          const palObj = (typeof ACCENT_PALETTES !== 'undefined' && state?.themePalette) ? ACCENT_PALETTES[state.themePalette] : null;
          if (typeof window.PlatformBridge.buildWidgetSnapshot === 'function' && typeof window.PlatformBridge.publishWidgetSnapshot === 'function') {
            const snapshot = window.PlatformBridge.buildWidgetSnapshot(state, metricsObj, finObj, palObj, now);
            window.PlatformBridge.publishWidgetSnapshot(snapshot);
          }
          if (typeof window.PlatformBridge.buildNativeWidgetSnapshot === 'function' && typeof window.PlatformBridge.syncNativeWidgetSnapshot === 'function') {
            const nativeSnap = window.PlatformBridge.buildNativeWidgetSnapshot(state, metricsObj, finObj, palObj, now);
            return Promise.resolve(window.PlatformBridge.syncNativeWidgetSnapshot(nativeSnap));
          }
        } catch (_) {}
        return Promise.resolve(false);
      }

      function scheduleWidgetSnapshotPublish() {
        if (typeof window === 'undefined' || !window.PlatformBridge) return;
        if (_widgetSnapshotDebounceTimer) clearTimeout(_widgetSnapshotDebounceTimer);
        _widgetSnapshotDebounceTimer = setTimeout(() => {
          _widgetSnapshotDebounceTimer = null;
          publishNativeWidgetSnapshotNow();
        }, 250);
      }
      if (typeof window !== 'undefined') {
        window.publishNativeWidgetSnapshotNow = publishNativeWidgetSnapshotNow;
        window.scheduleWidgetSnapshotPublish = scheduleWidgetSnapshotPublish;
        window.resolveDateKeyToWeekAndDay = resolveDateKeyToWeekAndDay;
        window.applyPendingWidgetActionsToState = applyPendingWidgetActionsToState;
      }

      function saveState(skipDiskSync = false) {
        try {
          const nowTs = Date.now();
          state.updatedAt = nowTs;
          state.lastUserEditAt = nowTs;
          state.isVirginLocalState = false;
          lastLocalEditAt = nowTs;
          
          // 1. Guardar estado completo en IndexedDB (Almacén Maestro Singleton)
          idbSet('root_state', state);

          // 2. Guardar únicamente preferencias ligeras de arranque inmediato en localStorage (tema y paleta)
          saveBootPreferences(state);

          // 3. Marca persistente de sincronización pendiente en nube / offline
          const isOfflineNow = (typeof navigator !== 'undefined' && 'onLine' in navigator && !navigator.onLine);
          try {
            if (isOfflineNow) {
              localStorage.setItem('cc_pending_offline_sync', 'true');
              localStorage.setItem('cc_pending_cloud_sync', '1');
            } else if (gdriveUserEmail) {
              localStorage.setItem('cc_pending_cloud_sync', '1');
            }
          } catch (_) {}
          updateHeaderPendingSyncBadge();

          if (!skipDiskSync) {
            syncDiskFile();
          }
          scheduleGdriveAutoSync();
          scheduleWidgetSnapshotPublish();
          if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.writeMirrorBackup === 'function') {
            window.PlatformBridge.writeMirrorBackup(state, false);
          }
        } catch (_) {}
      }

      async function syncDiskFile() {
        if (!fileHandle) return;
        try {
          // Verificar permiso primero si el navegador lo soporta; si no está concedido ('prompt' o 'denied'), no intentar createWritable()
          if (fileHandle.queryPermission) {
            const currentPerm = await fileHandle.queryPermission({ mode: 'readwrite' });
            if (currentPerm !== 'granted') {
              updateAutoSaveUI(false, true);
              return;
            }
          }
          const writable = await fileHandle.createWritable();
          await writable.write(JSON.stringify(state, null, 2));
          await writable.close();
          updateAutoSaveUI(true);
        } catch (err) {
          if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
            updateAutoSaveUI(false, true);
          }
        }
      }

      // Escucha unificada de foco para sincronización bidireccional silenciosa entre dispositivos (cooldown 8s, sin bloquear si hay cambios pendientes)
      let lastFocusPullTime = 0;
      async function handleAppFocusPull(options = {}) {
        const force = Boolean(options && options.force);
        const now = Date.now();
        const hasPending = typeof hasLocalPendingSync === 'function' && hasLocalPendingSync();
        if (!force && !hasPending && (now - lastFocusPullTime < 8000)) return;
        lastFocusPullTime = now;
        try {
          if (typeof window !== 'undefined' && window.app && typeof window.app.checkDesktopUpdatesIfDue === 'function') {
            window.app.checkDesktopUpdatesIfDue().catch(() => {});
          }
        } catch (_) {}
        try {
          if (typeof window !== 'undefined' && window.PlatformBridge && typeof window.PlatformBridge.isNative === 'function' && window.PlatformBridge.isNative() && window.app && typeof window.app.syncNativeWidgetBridgeState === 'function') {
            await window.app.syncNativeWidgetBridgeState();
          }
        } catch (_) {}
        if (typeof canAutoSyncGdrive === 'function' && canAutoSyncGdrive()) {
          if (gdriveDebounceTimer) {
            clearTimeout(gdriveDebounceTimer);
            gdriveDebounceTimer = null;
          }
          const syncRes = await syncGdriveCloud(true, false, false, true, hasPending || force);
          if (typeof window !== 'undefined' && window.app && typeof window.app.checkAiInboxIfDue === 'function') {
            window.app.checkAiInboxIfDue({ silent: true }).catch(() => {});
          }
          return syncRes;
        } else if (gdriveUserEmail) {
          updateGdriveUI();
        }
      }
      window.addEventListener('focus', () => { handleAppFocusPull(); });
      window.addEventListener('pagehide', () => {
        flushPendingGdriveSync();
      });

      // Escucha de reconexión para sincronización offline automática con Google Drive
      if (typeof window !== 'undefined') {
        window.addEventListener('offline', () => {
          updateHeaderPendingSyncBadge();
        });
        window.addEventListener('online', () => {
          updateHeaderPendingSyncBadge();
          const hasPending = localStorage.getItem('cc_pending_offline_sync') === 'true' || localStorage.getItem('cc_pending_cloud_sync') === '1';
          if (hasPending || gdriveUserEmail) {
            if (typeof syncGdriveCloud === 'function' && typeof canAutoSyncGdrive === 'function' && canAutoSyncGdrive()) {
              syncGdriveCloud(true, false, false, true).then(res => {
                if (res && res.success) {
                  localStorage.removeItem('cc_pending_offline_sync');
                  localStorage.removeItem('cc_pending_cloud_sync');
                  updateHeaderPendingSyncBadge();
                  if (typeof window.renderSystemToast === 'function') {
                    window.renderSystemToast('Conexión recuperada: sincronizado con Google Drive.', 'success', 2500);
                  }
                }
              }).catch(() => {});
            }
          }
        });
      }
