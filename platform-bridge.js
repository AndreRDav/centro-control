// CENTRO DE CONTROL - PLATFORM BRIDGE (PWA Web / Capacitor 7 Android & iOS Ready)
// Abstracción agnóstica de plataforma: ciclo de vida, StatusBar, háptica, exportación/espejo,
// alarmas exactas Pomodoro, recordatorio de cierre, OAuth 2.0 PKCE, deep links y widget_snapshot.json.
'use strict';

(function (globalScope) {
  const POMO_NOTIF_ID = 9101;
  const DAILY_REVIEW_NOTIF_ID = 9102;
  const POMO_IMMEDIATE_NOTIF_ID = 9103;
  const POMO_CHANNEL_ID = 'pomodoro_alarm';
  const DAILY_REVIEW_CHANNEL_ID = 'daily_review';
  const MIRROR_FILENAME = 'centro_control_mirror.json';
  const MIRROR_PREF_SAVED_AT = 'cc_mirror_saved_at';
  const WIDGET_SNAPSHOT_PREF_KEY = 'cc_widget_snapshot_json';
  const WIDGET_SNAPSHOT_MAX_BYTES = 8192;
  const SECURE_PREFIX = 'cc_sec_';
  const MIRROR_THROTTLE_MS = 5 * 60 * 1000;
  const DEFAULT_ANDROID_OAUTH_CLIENT_ID = '476175954573-5u8sott6sk1uqu6sra55qnnr823vuijd.apps.googleusercontent.com';
  const DEFAULT_ANDROID_OAUTH_REVERSED_SCHEME = 'com.googleusercontent.apps.476175954573-5u8sott6sk1uqu6sra55qnnr823vuijd';
  const DEFAULT_ANDROID_OAUTH_REDIRECT_URI = `${DEFAULT_ANDROID_OAUTH_REVERSED_SCHEME}:/oauth2redirect`;
  const DEFAULT_TAURI_OAUTH_PORT = 42813;
  const DEFAULT_TAURI_OAUTH_REDIRECT_URI = `http://127.0.0.1:${DEFAULT_TAURI_OAUTH_PORT}/oauth2redirect`;

  let _lifecycleHandlers = null;
  let _listenersBound = false;
  let _channelsReady = false;
  let _lastMirrorWriteAt = 0;
  let _mirrorWriteInFlight = false;
  let _pendingOAuthResolve = null;
  let _pendingOAuthState = null;
  let _refreshInFlightPromise = null;
  let _desktopDailyReviewTimer = null;

  function getEffectiveAndroidOAuthClientId(overrideClientId) {
    const clean = String(overrideClientId || '').trim();
    return clean || DEFAULT_ANDROID_OAUTH_CLIENT_ID;
  }

  function getPlugins() {
    if (typeof window !== 'undefined' && window.__CAP_PLUGINS__) {
      return window.__CAP_PLUGINS__;
    }
    return null;
  }

  function isNative() {
    const p = getPlugins();
    if (p && p.Capacitor && typeof p.Capacitor.isNativePlatform === 'function') {
      try {
        return Boolean(p.Capacitor.isNativePlatform());
      } catch (_) {}
    }
    if (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') {
      try {
        return Boolean(window.Capacitor.isNativePlatform());
      } catch (_) {}
    }
    return false;
  }

  function isTauriDesktop() {
    return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
  }

  function getTauriApi() {
    if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__) return null;
    if (window.__TAURI_API__) return window.__TAURI_API__;
    if (window.__TAURI__) {
      return {
        invoke: window.__TAURI__.core && window.__TAURI__.core.invoke,
        listen: window.__TAURI__.event && window.__TAURI__.event.listen,
        getCurrentWindow: window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow
      };
    }
    return null;
  }

  function getPlatform() {
    const p = getPlugins();
    if (p && p.Capacitor && typeof p.Capacitor.getPlatform === 'function') {
      try {
        const capPlat = p.Capacitor.getPlatform();
        if (capPlat && capPlat !== 'web') return capPlat;
      } catch (_) {}
    }
    if (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.getPlatform === 'function') {
      try {
        const winCapPlat = window.Capacitor.getPlatform();
        if (winCapPlat && winCapPlat !== 'web') return winCapPlat;
      } catch (_) {}
    }
    if (isTauriDesktop()) return 'tauri';
    return 'web';
  }

  // ========================================================
  // HELPERS PUROS: PKCE S256, OAUTH REDIRECT & DEEP LINKS
  // ========================================================
  function base64UrlEncode(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let binary = '';
    for (let i = 0; i < arr.length; i++) {
      binary += String.fromCharCode(arr[i]);
    }
    let b64 = '';
    if (typeof btoa === 'function') {
      b64 = btoa(binary);
    } else if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(arr).toString('base64');
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function getRandomBytes(byteLen) {
    const buf = new Uint8Array(byteLen);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(buf);
      return buf;
    }
    if (typeof require === 'function') {
      try {
        const nodeCrypto = require('crypto');
        const rnd = nodeCrypto.randomBytes(byteLen);
        buf.set(rnd);
        return buf;
      } catch (_) {}
    }
    for (let i = 0; i < byteLen; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
    return buf;
  }

  function generateCodeVerifier(length = 64) {
    const safeLen = Math.max(43, Math.min(128, Number(length) || 64));
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    const bytes = getRandomBytes(safeLen);
    let out = '';
    for (let i = 0; i < safeLen; i++) {
      out += charset[bytes[i] % charset.length];
    }
    return out;
  }

  async function generateCodeChallengeS256(verifier) {
    const text = String(verifier || '');
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text) : Uint8Array.from(text, c => c.charCodeAt(0));
      const digest = await crypto.subtle.digest('SHA-256', enc);
      return base64UrlEncode(new Uint8Array(digest));
    }
    if (typeof require === 'function') {
      const nodeCrypto = require('crypto');
      const digest = nodeCrypto.createHash('sha256').update(text, 'utf8').digest();
      return base64UrlEncode(new Uint8Array(digest));
    }
    throw new Error('SHA-256 no disponible en este entorno');
  }

  async function generatePkcePair() {
    const verifier = generateCodeVerifier(64);
    const challenge = await generateCodeChallengeS256(verifier);
    return { verifier, challenge, method: 'S256' };
  }

  function deriveGoogleReversedClientId(clientId) {
    const raw = String(clientId || '').trim();
    if (!raw) return '';
    const suffix = '.apps.googleusercontent.com';
    let prefix = '';
    if (raw.endsWith(suffix)) {
      prefix = raw.slice(0, -suffix.length).trim();
    } else if (/^[a-zA-Z0-9_-]+$/.test(raw)) {
      prefix = raw;
    } else {
      return '';
    }
    if (!prefix || !/^[a-zA-Z0-9._-]+$/.test(prefix)) return '';
    return `com.googleusercontent.apps.${prefix}`;
  }

  function buildGoogleRedirectUri(clientId) {
    const reversed = deriveGoogleReversedClientId(clientId);
    if (!reversed) return '';
    return `${reversed}:/oauth2redirect`;
  }

  function buildGooglePkceAuthUrl({ clientId, scope, codeChallenge, stateToken, loginHint, forceSelectAccount }) {
    const cleanClientId = String(clientId || '').trim();
    const redirectUri = buildGoogleRedirectUri(cleanClientId);
    if (!cleanClientId || !redirectUri) {
      throw new Error('Client ID Android OAuth inválido');
    }
    const params = new URLSearchParams({
      client_id: cleanClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: scope || 'https://www.googleapis.com/auth/drive.file',
      code_challenge: String(codeChallenge || ''),
      code_challenge_method: 'S256',
      access_type: 'offline',
      prompt: forceSelectAccount ? 'select_account consent' : 'consent'
    });
    if (stateToken) params.set('state', String(stateToken));
    if (loginHint && !forceSelectAccount) params.set('login_hint', String(loginHint));
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  function parseOAuthCallbackUrl(urlStr) {
    const raw = String(urlStr || '').trim();
    if (!raw) return { isOAuthCallback: false };
    try {
      const qIdx = raw.indexOf('?');
      const hashIdx = raw.indexOf('#');
      const queryPart = qIdx >= 0
        ? raw.slice(qIdx + 1, hashIdx > qIdx ? hashIdx : undefined)
        : (hashIdx >= 0 ? raw.slice(hashIdx + 1) : '');
      const params = new URLSearchParams(queryPart);
      const code = params.get('code');
      const error = params.get('error');
      const errorDescription = params.get('error_description');
      const state = params.get('state');
      const looksLikeGoogleRedirect = raw.includes(':/oauth2redirect') || raw.startsWith('com.googleusercontent.apps.');
      const isOAuthCallback = Boolean(looksLikeGoogleRedirect && (code || error));
      return {
        isOAuthCallback,
        code: code || null,
        state: state || null,
        error: error || null,
        errorDescription: errorDescription || null
      };
    } catch (_) {
      return { isOAuthCallback: false };
    }
  }

  function parseDeepLink(urlStr) {
    const raw = String(urlStr || '').trim();
    if (!raw || !raw.toLowerCase().startsWith('centrocontrol://')) return null;
    try {
      const afterScheme = raw.slice('centrocontrol://'.length);
      const qIdx = afterScheme.indexOf('?');
      const hostAndPath = (qIdx >= 0 ? afterScheme.slice(0, qIdx) : afterScheme).replace(/\/+$/, '');
      if (hostAndPath !== 'action') return null;
      const queryStr = qIdx >= 0 ? afterScheme.slice(qIdx + 1) : '';
      const params = new URLSearchParams(queryStr);
      const type = String(params.get('type') || '').trim();
      const allowedTypes = ['open_zen', 'daily_review', 'quick_expense', 'toggle_habit'];
      if (!allowedTypes.includes(type)) return null;
      const id = params.get('id');
      if (type === 'toggle_habit' && (!id || !String(id).trim())) return null;
      return {
        type,
        id: id ? String(id).trim() : null
      };
    } catch (_) {
      return null;
    }
  }

  // ========================================================
  // CONSTRUCTOR Y PUBLICADOR DE widget_snapshot.json (< 8 KB)
  // ========================================================
  function truncateStr(val, maxLen) {
    const s = String(val || '').replace(/\s+/g, ' ').trim();
    if (s.length <= maxLen) return s;
    return s.slice(0, Math.max(1, maxLen - 1)) + '…';
  }

  function utf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.byteLength(str, 'utf8');
    }
    return unescape(encodeURIComponent(str)).length;
  }

  function buildWidgetSnapshot(stateObj, metricsObj, finSummaryObj, paletteColors) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const m = metricsObj && typeof metricsObj === 'object' ? metricsObj : {};
    const f = finSummaryObj && typeof finSummaryObj === 'object' ? finSummaryObj : {};
    const mode = st.theme === 'light' ? 'light' : 'dark';
    const pal = paletteColors && typeof paletteColors === 'object' ? paletteColors : {};
    const modePal = (pal[mode] && typeof pal[mode] === 'object') ? pal[mode] : pal;

    const themeBlock = {
      mode,
      paletteId: String(st.themePalette || 'blue_red'),
      bg: modePal.bg || (mode === 'light' ? '#F3EDE2' : '#070B14'),
      panel: modePal.panel || (mode === 'light' ? '#FFFFFF' : '#0F172A'),
      main: modePal.theme700 || modePal.theme500 || '#1D4ED8',
      accent: modePal.accent || '#D93829',
      positive: modePal.positive || '#059669',
      negative: modePal.negative || '#DC2626',
      text: mode === 'light' ? '#1C1917' : '#F8FAFC',
      muted: mode === 'light' ? '#57534E' : '#94A3B8'
    };

    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const todayIdx = (new Date().getDay() + 6) % 7;
    const weeks = st.weeks && typeof st.weeks === 'object' ? st.weeks : {};
    const curWeekNum = Number(st.currentWeek) || 1;
    const activeWeek = weeks[curWeekNum] || {};
    const dayData = (Array.isArray(activeWeek.days) && activeWeek.days[todayIdx]) ? activeWeek.days[todayIdx] : {};
    const weekCustomHabits = (activeWeek.customHabitsData && typeof activeWeek.customHabitsData === 'object') ? activeWeek.customHabitsData : {};
    const dayCustomLogs = (dayData.customHabits && typeof dayData.customHabits === 'object') ? dayData.customHabits : {};
    const habits = Array.isArray(st.customHabits) ? st.customHabits : [];

    let habitsDone = 0;
    let habitsTotal = 0;
    const pendingItems = [];
    const fallbackItems = [];

    habits.forEach((h) => {
      if (!h || !h.id || h.archived) return;
      const weekArr = Array.isArray(weekCustomHabits[h.id]) ? weekCustomHabits[h.id] : null;
      const val = weekArr ? weekArr[todayIdx] : dayCustomLogs[h.id];
      const daySlots = (h.dailySlots && Array.isArray(h.dailySlots) && h.dailySlots[todayIdx] !== undefined)
        ? Number(h.dailySlots[todayIdx])
        : (Number(h.slotsCount) || Number(h.blocksPerDay) || 1);
      const slotsCount = Math.max(1, daySlots);
      let isDone = false;
      if (Array.isArray(val)) {
        const doneSlots = val.filter(Boolean).length;
        isDone = doneSlots >= slotsCount;
      } else if (typeof val === 'number') {
        isDone = val >= (Number(h.dailyTarget) || 1);
      } else {
        isDone = Boolean(val);
      }
      if (!h.habitIsReminderOnly) {
        habitsTotal += 1;
        if (isDone) habitsDone += 1;
      }
      const itemObj = {
        id: String(h.id),
        title: truncateStr(h.name || h.title || 'Hábito', 36),
        done: isDone,
        action: `centrocontrol://action?type=toggle_habit&id=${encodeURIComponent(String(h.id))}`
      };
      if (!isDone) pendingItems.push(itemObj);
      else fallbackItems.push(itemObj);
    });

    const nextItems = pendingItems.concat(fallbackItems).slice(0, 3);
    const pct = habitsTotal > 0 ? Math.min(100, Math.round((habitsDone / habitsTotal) * 100)) : 0;

    const pomo = st.pomo && typeof st.pomo === 'object' ? st.pomo : {};
    const weeklyBudget = Number(m.budget) || Number(activeWeek.budgetLimit) || Number(activeWeek?.budget?.weekly) || 0;
    const weeklySpent = Number(m.spent) || 0;
    const weeklyRemaining = Number((weeklyBudget - weeklySpent).toFixed(2));
    const monthlyAvailable = Number((Number(f.monthAvailable) || 0).toFixed(2));

    const snapshot = {
      v: 1,
      updatedAt: Date.now(),
      theme: themeBlock,
      today: {
        dayLabel: dayNames[todayIdx] || 'Hoy',
        habitsDone,
        habitsTotal,
        pct,
        nextItems
      },
      pomodoro: {
        isRunning: Boolean(pomo.isRunning),
        phase: pomo.phase === 'rest' ? 'rest' : 'work',
        targetEndTime: pomo.isRunning && pomo.targetEndTime ? Number(pomo.targetEndTime) : null,
        timeLeftSec: Math.max(0, Math.round(Number(pomo.timeLeft) || 0)),
        subject: truncateStr(pomo.selectedSubject || 'Estudio General', 36)
      },
      pulse: {
        weekNum: curWeekNum,
        score: Math.max(0, Math.min(100, Math.round(Number(m.score) || 0))),
        weeklyRemaining,
        monthlyAvailable,
        currency: '€'
      }
    };

    // Garantizar contrato estricto < 8192 bytes UTF-8
    let json = JSON.stringify(snapshot);
    if (utf8ByteLength(json) >= WIDGET_SNAPSHOT_MAX_BYTES) {
      snapshot.today.nextItems = snapshot.today.nextItems.map(it => ({
        id: truncateStr(it.id, 24),
        title: truncateStr(it.title, 20),
        done: it.done,
        action: `centrocontrol://action?type=toggle_habit&id=${encodeURIComponent(truncateStr(it.id, 24))}`
      })).slice(0, 3);
      snapshot.pomodoro.subject = truncateStr(snapshot.pomodoro.subject, 20);
      json = JSON.stringify(snapshot);
      if (utf8ByteLength(json) >= WIDGET_SNAPSHOT_MAX_BYTES) {
        snapshot.today.nextItems = snapshot.today.nextItems.slice(0, 1);
      }
    }
    return snapshot;
  }

  function formatHoursClean(hoursVal) {
    const num = Number(hoursVal) || 0;
    if (num <= 0) return '0m';
    const totalMin = Math.round(num * 60);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  function toLocalIsoDate(dateObj) {
    const dt = dateObj instanceof Date ? dateObj : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  let _cachedLazyWidgetBridge = null;

  function getWidgetBridgePlugin() {
    if (!isNative()) return null;
    const p = getPlugins();
    if (p && p.WidgetBridge) return p.WidgetBridge;
    if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.WidgetBridge) {
      return window.Capacitor.Plugins.WidgetBridge;
    }
    if (_cachedLazyWidgetBridge) return _cachedLazyWidgetBridge;
    if (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.registerPlugin === 'function') {
      try {
        _cachedLazyWidgetBridge = window.Capacitor.registerPlugin('WidgetBridge');
        return _cachedLazyWidgetBridge;
      } catch (_) {}
    }
    return null;
  }

  function waitForNativeBridgeReady(timeoutMs = 1500) {
    if (typeof window === 'undefined') return Promise.resolve(false);
    const hasCapRuntime = Boolean(
      (window.__CAP_PLUGINS__ && window.__CAP_PLUGINS__.Capacitor) ||
      window.Capacitor
    );
    if (!hasCapRuntime) return Promise.resolve(false);
    if (!isNative()) return Promise.resolve(false);
    if (getWidgetBridgePlugin()) return Promise.resolve(true);

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('cc:cap-plugins-ready', onReady);
        resolve(Boolean(getWidgetBridgePlugin()));
      };
      const onReady = () => done();
      const timer = setTimeout(done, Math.max(100, Number(timeoutMs) || 1500));
      window.addEventListener('cc:cap-plugins-ready', onReady, { once: true });
    });
  }

  function buildNativeWidgetSnapshot(stateObj, metricsObj, finSummaryObj, paletteColors, refDate) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const m = metricsObj && typeof metricsObj === 'object' ? metricsObj : {};
    const now = refDate instanceof Date ? refDate : new Date();
    const mode = st.theme === 'light' ? 'light' : 'dark';
    const pal = paletteColors && typeof paletteColors === 'object' ? paletteColors : {};
    const modePal = (pal[mode] && typeof pal[mode] === 'object') ? pal[mode] : pal;

    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const monthShort = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const dateKey = toLocalIsoDate(now);
    const fallbackTodayIdx = (now.getDay() + 6) % 7;

    const weeks = st.weeks && typeof st.weeks === 'object' ? st.weeks : {};
    let curWeekNum = Number(st.currentWeek) || 1;
    let todayIdx = fallbackTodayIdx;
    if (globalScope && typeof globalScope.resolveDateKeyToWeekAndDay === 'function') {
      try {
        const resolvedToday = globalScope.resolveDateKeyToWeekAndDay(dateKey, st, now);
        if (resolvedToday && resolvedToday.weekNum !== null && weeks[resolvedToday.weekNum] && resolvedToday.dayIdx >= 0 && resolvedToday.dayIdx <= 6) {
          curWeekNum = Number(resolvedToday.weekNum);
          todayIdx = resolvedToday.dayIdx;
        }
      } catch (_) {}
    }
    const dayLabel = dayNames[todayIdx] || 'Hoy';
    const dateLabel = `${now.getDate()} ${monthShort[now.getMonth()] || ''}`.trim();
    const activeWeek = weeks[curWeekNum] || {};
    const dayData = (Array.isArray(activeWeek.days) && activeWeek.days[todayIdx]) ? activeWeek.days[todayIdx] : {};
    const weekCustomHabits = (activeWeek.customHabitsData && typeof activeWeek.customHabitsData === 'object') ? activeWeek.customHabitsData : {};
    const dayCustomLogs = (dayData.customHabits && typeof dayData.customHabits === 'object') ? dayData.customHabits : {};
    const rawHabits = Array.isArray(st.customHabits) ? st.customHabits : [];

    const habitsOut = [];
    let completedCount = 0;
    let totalCount = 0;

    rawHabits.forEach((h) => {
      if (!h || !h.id || h.archived || h.active === false) return;
      const habitType = h.type || 'binary_check';
      const rawDailySlot = (h.dailySlots && Array.isArray(h.dailySlots)) ? h.dailySlots[todayIdx] : undefined;
      const hasExplicitDailySlot = rawDailySlot !== undefined && rawDailySlot !== null && rawDailySlot !== '';
      const isScheduledToday = hasExplicitDailySlot
        ? (Number(rawDailySlot) > 0)
        : (Array.isArray(h.activeDays) ? h.activeDays.includes(todayIdx) : true);
      if (habitType === 'binary_check' && !isScheduledToday) return;

      const isReminderOnly = Boolean(h.isReminderOnly || h.habitIsReminderOnly);
      const weekArr = Array.isArray(weekCustomHabits[h.id]) ? weekCustomHabits[h.id] : null;
      const val = weekArr ? weekArr[todayIdx] : dayCustomLogs[h.id];
      const slotLabels = Array.isArray(h.slotLabels) ? h.slotLabels : [];
      const slotLabelsCount = slotLabels.filter(l => String(l || '').trim() !== '').length;
      const valArrLen = Array.isArray(val) ? val.length : 0;
      const daySlots = hasExplicitDailySlot
        ? Number(rawDailySlot)
        : Math.max(Number(h.slotsCount) || Number(h.blocksPerDay) || 1, slotLabelsCount, valArrLen, 1);
      const slotsCount = habitType === 'binary_check' ? Math.max(1, daySlots) : 1;

      let done = false;
      const slotsOut = [];

      if (habitType === 'binary_check' && slotsCount > 1) {
        let doneSlots = 0;
        for (let sIdx = 0; sIdx < slotsCount; sIdx++) {
          const sDone = Array.isArray(val) ? Boolean(val[sIdx]) : (sIdx === 0 && (val === true || val === 1 || val === 'true'));
          if (sDone) doneSlots += 1;
          const lbl = truncateStr(slotLabels[sIdx] || '', 16);
          slotsOut.push({ idx: sIdx, label: lbl, done: sDone });
          if (!isReminderOnly) {
            totalCount += 1;
            if (sDone) completedCount += 1;
          }
        }
        const rule = h.completionRule || 'proportional';
        done = rule === 'at_least_one' ? (doneSlots >= 1) : (doneSlots >= slotsCount);
      } else {
        if (Array.isArray(val)) {
          done = Boolean(val[0]);
        } else if (typeof val === 'number') {
          if (habitType === 'target_range') {
            const c = Number(h.targetCenter) || 0;
            const margin = Number(h.targetMargin) || 0;
            done = val >= (c - margin) && val <= (c + margin);
          } else if (habitType === 'max_limit') {
            done = val <= (Number(h.targetDaily) || 1);
          } else {
            done = val >= (Number(h.dailyTarget) || Number(h.targetDaily) || 1);
          }
        } else {
          done = val === true || val === 'true';
        }
        if (!isReminderOnly) {
          totalCount += 1;
          if (done) completedCount += 1;
        }
      }

      habitsOut.push({
        id: String(h.id),
        name: truncateStr(h.name || h.title || 'Hábito', 32),
        type: habitType,
        done,
        isReminderOnly,
        slotsCount,
        slotLabel: truncateStr((slotLabels[0] || h.fixedHour || ''), 16),
        completionRule: String(h.completionRule || 'proportional'),
        slots: slotsOut
      });
    });

    const pct = totalCount > 0 ? Math.min(100, Math.round((completedCount / totalCount) * 100)) : 0;

    // Resumen rápido de Estudio (cero decimales) y Running
    const studyDoneToday = Array.isArray(activeWeek.studyRealHours) ? (Number(activeWeek.studyRealHours[todayIdx]) || 0) : 0;
    const studyPlanToday = Array.isArray(activeWeek.studyHoursPlan) ? (Number(activeWeek.studyHoursPlan[todayIdx]) || 0) : 0;
    const studySummary = studyPlanToday > 0
      ? `${formatHoursClean(studyDoneToday)} / ${formatHoursClean(studyPlanToday)}`
      : formatHoursClean(studyDoneToday);

    let todayRunKm = 0;
    if (dayData && dayData.run && typeof dayData.run === 'object') {
      const sessCount = Number(dayData.run.sessions) || 0;
      const effectiveKmFn = (globalScope && typeof globalScope.getRunSessionEffectiveKm === 'function')
        ? globalScope.getRunSessionEffectiveKm
        : null;
      if (sessCount > 0) {
        for (let s = 1; s <= sessCount; s++) {
          const sObj = dayData.run[`s${s}`];
          const computedKm = effectiveKmFn && sObj ? Number(effectiveKmFn(sObj)) : NaN;
          const sKm = (Number.isFinite(computedKm) && computedKm > 0)
            ? computedKm
            : (sObj && sObj.km !== undefined && sObj.km !== '' ? Number(sObj.km) : (s === 1 ? Number(dayData.run.km) : 0));
          if (Number.isFinite(sKm) && sKm > 0) todayRunKm += sKm;
        }
      } else if (Number(dayData.run.km) > 0) {
        todayRunKm = Number(dayData.run.km);
      }
    }
    const weekRunKm = Number(m.runKmReal) || 0;
    const runSummary = todayRunKm > 0
      ? `${todayRunKm.toFixed(1)} km`
      : (weekRunKm > 0 ? `Sem ${weekRunKm.toFixed(1)} km` : '0 km');

    const rawTemplates = Array.isArray(st.workoutTemplates) ? st.workoutTemplates : [];
    const workoutTemplates = rawTemplates
      .filter(t => t && t.id)
      .slice(0, 3)
      .map(t => ({
        id: String(t.id),
        name: truncateStr(t.name || 'Rutina', 26)
      }));

    const pomo = st.pomo && typeof st.pomo === 'object' ? st.pomo : {};

    // Racha actual (máxima entre rachas de semana o días consecutivos con hábito cumplido)
    let streak = 0;
    if (globalScope && typeof globalScope.calculateStreaks === 'function') {
      try {
        const stObj = globalScope.calculateStreaks(curWeekNum) || {};
        streak = Math.max(0, ...Object.values(stObj).map(v => Number(v) || 0));
      } catch (_) {}
    }
    if (streak === 0 && Array.isArray(habitsOut) && habitsOut.length > 0) {
      for (let dScan = todayIdx; dScan >= 0; dScan--) {
        let dayHit = false;
        for (let hi = 0; hi < rawHabits.length; hi++) {
          const h = rawHabits[hi];
          if (!h || !h.id || h.archived || h.active === false) continue;
          const wkArr = Array.isArray(weekCustomHabits[h.id]) ? weekCustomHabits[h.id] : null;
          const vScan = wkArr ? wkArr[dScan] : activeWeek.days?.[dScan]?.customHabits?.[h.id];
          if (Array.isArray(vScan) ? vScan.some(Boolean) : (typeof vScan === 'number' ? vScan > 0 : Boolean(vScan))) {
            dayHit = true;
            break;
          }
        }
        if (dayHit) streak += 1;
        else break;
      }
    }

    // Resumen deportivo compacto para barra 4x1 y micro-chips
    const gymGoal = Math.max(0, Number(activeWeek.goals?.gymSessions) || 0);
    const gymReal = Number(m.gymReal) || (Array.isArray(activeWeek.days)
      ? activeWeek.days.reduce((sum, dy) => sum + (Number(dy?.gym?.sessions) || 0), 0)
      : 0);
    const gymWeekSummary = gymGoal > 0 ? `${gymReal}/${gymGoal}` : `${gymReal} ses`;
    const runShortVal = todayRunKm > 0 ? todayRunKm : weekRunKm;
    const runShortStr = `${Number(runShortVal.toFixed(1))}k`;
    let sportSummary = 'Sin entreno';
    if (gymReal > 0 || gymGoal > 0) {
      sportSummary = runShortVal > 0 ? `Gym ${gymWeekSummary} · ${runShortStr}` : `Gym ${gymWeekSummary}`;
    } else if (runShortVal > 0) {
      sportSummary = `Run ${runShortStr}`;
    }

    // Presupuesto semanal restante y gasto de hoy
    const weeklyBudget = Number(m.budget) || Number(activeWeek.budgetLimit) || Number(activeWeek.budget?.weekly) || Number(activeWeek.goals?.fin?.budget) || 0;
    const weeklySpent = Number(m.spent) || 0;
    const budgetRemaining = Number((weeklyBudget - weeklySpent).toFixed(2));
    const fmtEuroShort = (val) => {
      const n = Number(val) || 0;
      const absR = Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, '');
      return `${absR}€`;
    };
    const budgetRemainingLabel = fmtEuroShort(budgetRemaining);
    const todaySpentRaw = (Array.isArray(activeWeek.expenses) ? activeWeek.expenses : []).reduce((acc, e) => {
      if (!e || e.isInternalTransfer) return acc;
      const matchesDay = e.date ? (String(e.date) === dateKey) : (Number(e.dayIndex ?? e.dayIdx) === todayIdx);
      return matchesDay ? acc + (Number(e.amount) || 0) : acc;
    }, 0);
    const todaySpent = Number(todaySpentRaw.toFixed(2));
    const todaySpentLabel = fmtEuroShort(todaySpent);

    // Agua diaria y calorías (reconciliando día real del dispositivo y día de la semana activa si startDate tuviera desfase)
    const bioLogs = st.biometrics && st.biometrics.logs && typeof st.biometrics.logs === 'object' ? st.biometrics.logs : {};
    const weekTodayIso = (globalScope && typeof globalScope.getWeekDayIsoDate === 'function')
      ? globalScope.getWeekDayIsoDate(curWeekNum, todayIdx, st)
      : dateKey;
    const bioReal = bioLogs[dateKey] && typeof bioLogs[dateKey] === 'object' ? bioLogs[dateKey] : null;
    const bioWeek = (weekTodayIso && weekTodayIso !== dateKey && bioLogs[weekTodayIso] && typeof bioLogs[weekTodayIso] === 'object')
      ? bioLogs[weekTodayIso]
      : null;
    let bioToday = bioReal || bioWeek || {};
    if (bioReal && bioWeek) {
      const realTs = Number(bioReal.updatedAt) || 0;
      const weekTs = Number(bioWeek.updatedAt) || 0;
      const realW = (bioReal.waterL !== null && bioReal.waterL !== undefined) ? Number(bioReal.waterL) : -1;
      const weekW = (bioWeek.waterL !== null && bioWeek.waterL !== undefined) ? Number(bioWeek.waterL) : -1;
      if (weekTs > realTs && weekW >= 0) bioToday = bioWeek;
      else if (realTs > weekTs && realW >= 0) bioToday = bioReal;
      else if (weekW > realW) bioToday = bioWeek;
      else bioToday = bioReal;
    }
    const waterL = Math.max(0, Number(bioToday.waterL) || 0);
    const waterGoalL = Math.max(0.5, Number(st.biometrics?.dailyWaterGoalL) || 2.5);
    const waterMl = Math.round(waterL * 1000);
    const waterGoalMl = Math.round(waterGoalL * 1000);
    const fmtWaterNum = (ml) => {
      const l = (Number(ml) || 0) / 1000;
      return Number.isInteger(l) ? String(l) : l.toFixed(2).replace(/0$/, '').replace(/\.$/, '');
    };
    const waterLabel = `${fmtWaterNum(waterMl)}/${fmtWaterNum(waterGoalMl)}L`;
    const kcalToday = Math.max(0, Math.round(Number(dayData.nutritionKcal) || 0));
    const kcalGoal = Math.max(0, Math.round(Number(activeWeek.goals?.nutri?.kcal) || 0));
    const focusTodaySummary = studyDoneToday > 0 ? formatHoursClean(studyDoneToday) : '';

    // Etiqueta limpia de Pomodoro (sin decimales)
    let pomodoroTimeLabel = '25m';
    if (pomo.isRunning && Number(pomo.targetEndTime) > now.getTime()) {
      const remMin = Math.max(1, Math.ceil((Number(pomo.targetEndTime) - now.getTime()) / 60000));
      pomodoroTimeLabel = formatHoursClean(remMin / 60);
    } else {
      const leftSec = Number(pomo.timeLeft) > 0 ? Number(pomo.timeLeft) : 1500;
      pomodoroTimeLabel = formatHoursClean(leftSec / 3600);
    }

    // Agenda del día (clases + tareas con fecha de hoy + vencimientos de hoy)
    const parseHHMM = (rawStr) => {
      const mTime = String(rawStr || '').match(/(\d{1,2}):(\d{2})/);
      if (!mTime) return null;
      const hh = parseInt(mTime[1], 10);
      const mm = parseInt(mTime[2], 10);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
      return hh * 60 + mm;
    };
    const fmtHHMM = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
    const agendaRows = [];

    const todayClasses = (Array.isArray(st.scheduleTemplate) && Array.isArray(st.scheduleTemplate[todayIdx]))
      ? st.scheduleTemplate[todayIdx]
      : [];
    const attArr = Array.isArray(dayData.attendance) ? dayData.attendance : [];
    todayClasses.forEach((cls, idx) => {
      if (!cls) return;
      const parts = String(cls.time || '').split(/[-–]/);
      const sMin = parseHHMM(parts[0]);
      const eMin = parseHHMM(parts[1]);
      const startMin = sMin !== null ? sMin : (9 * 60 + idx * 60);
      const tLabel = sMin !== null
        ? (eMin !== null ? `${fmtHHMM(sMin)}–${fmtHHMM(eMin)}` : fmtHHMM(sMin))
        : 'Clase';
      const att = attArr[idx];
      const isDone = Boolean(att && att.status === 'attended');
      agendaRows.push({
        id: `cls_${String(cls.id || idx)}`,
        kind: 'class',
        timeLabel: tLabel,
        title: truncateStr(cls.subject || 'Clase', 32),
        done: isDone,
        sortMin: startMin
      });
    });

    const listsObj = st.lists && typeof st.lists === 'object' ? st.lists : {};
    const scanTaskList = (nodes, cat) => {
      if (!Array.isArray(nodes)) return;
      nodes.forEach((node) => {
        if (!node || node.archived) return;
        if (String(node.date || '') === dateKey) {
          const sMin = parseHHMM(node.time || '');
          const isDone = node.done === true || node.status === 'done';
          agendaRows.push({
            id: `task_${cat}_${String(node.id)}`,
            kind: 'task',
            listCat: cat,
            taskId: String(node.id),
            timeLabel: sMin !== null ? fmtHHMM(sMin) : 'Hoy',
            title: truncateStr(node.title || 'Tarea', 32),
            done: isDone,
            sortMin: sMin !== null ? sMin : 1440
          });
        }
        if (Array.isArray(node.children)) scanTaskList(node.children, cat);
      });
    };
    ['entregas', 'objetivos', 'notas', 'compras'].forEach(cat => scanTaskList(listsObj[cat], cat));

    const todayDateNum = now.getDate();
    const curMonthNum = now.getMonth() + 1;
    const curMonthStr = dateKey.slice(0, 7);
    const fixedItems = Array.isArray(st.monthlyFixedItems) ? st.monthlyFixedItems : [];
    fixedItems.forEach((fx) => {
      if (!fx || fx.paused || fx.paid) return;
      if (Number(fx.dueDay) === todayDateNum && fx.lastChargedMonth !== curMonthStr) {
        const freq = fx.frequency || 'monthly';
        const sm = Number(fx.startMonth) || curMonthNum;
        const diffM = (curMonthNum - sm + 12) % 12;
        const dueNow = freq === 'monthly' || (freq === 'bimonthly' && diffM % 2 === 0) || (freq === 'quarterly' && diffM % 3 === 0) || (freq === 'annual' && diffM === 0);
        if (dueNow) {
          agendaRows.push({
            id: `fix_${String(fx.id || fx.name || 'pago')}`,
            kind: 'payment',
            timeLabel: 'Pago',
            title: truncateStr(`${fx.name || 'Fijo'} (${fmtEuroShort(fx.amount)})`, 32),
            done: false,
            sortMin: 1500
          });
        }
      }
    });
    const plannedList = Array.isArray(st.plannedExpenses) ? st.plannedExpenses : [];
    plannedList.forEach((p) => {
      if (p && p.status === 'planned' && String(p.date || '') === dateKey) {
        agendaRows.push({
          id: `plan_${String(p.id || 'gasto')}`,
          kind: 'payment',
          timeLabel: 'Pago',
          title: truncateStr(`${p.concept || 'Previsto'} (${fmtEuroShort(p.amount)})`, 32),
          done: false,
          sortMin: 1510
        });
      }
    });

    agendaRows.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return (a.sortMin || 0) - (b.sortMin || 0);
    });
    const todayAgenda = agendaRows.slice(0, 8).map((row) => {
      const clean = {
        id: row.id,
        kind: row.kind,
        timeLabel: row.timeLabel,
        title: row.title,
        done: row.done
      };
      if (row.listCat) clean.listCat = row.listCat;
      if (row.taskId) clean.taskId = row.taskId;
      return clean;
    });

    const outSnapshot = {
      v: 3,
      updatedAt: Date.now(),
      dateKey,
      dayLabel,
      dateLabel,
      weekNum: curWeekNum,
      dayIdx: todayIdx,
      score: Math.max(0, Math.min(100, Math.round(Number(m.score) || 0))),
      completedCount,
      totalCount,
      pct,
      streak,
      studySummary,
      runSummary,
      gymWeekSummary,
      sportSummary,
      weeklyBudget,
      budgetRemaining,
      budgetRemainingLabel,
      todaySpent,
      todaySpentLabel,
      waterMl,
      waterGoalMl,
      waterLabel,
      kcalToday,
      kcalGoal,
      focusTodaySummary,
      pomodoroRunning: Boolean(pomo.isRunning),
      pomodoroSubject: truncateStr(pomo.selectedSubject || 'Estudio General', 28),
      pomodoroTimeLabel,
      habits: habitsOut.slice(0, 24),
      todayAgenda,
      workoutTemplates,
      theme: {
        mode,
        paletteId: String(st.themePalette || 'blue_red'),
        bg: modePal.bg || '#070B14',
        panel: modePal.panel || '#0F172A',
        main: modePal.theme700 || modePal.theme500 || '#06B6D4',
        accent: modePal.accent || '#F43F5E',
        positive: modePal.positive || '#10B981'
      }
    };

    // Garantizar contrato < 8192 bytes UTF-8 para SharedPreferences/Intent
    while (utf8ByteLength(JSON.stringify(outSnapshot)) >= WIDGET_SNAPSHOT_MAX_BYTES) {
      if (outSnapshot.todayAgenda.length > 3) {
        outSnapshot.todayAgenda.pop();
      } else if (outSnapshot.habits.length > 8) {
        outSnapshot.habits.pop();
      } else {
        break;
      }
    }
    return outSnapshot;
  }

  async function syncNativeWidgetSnapshot(snapshotOrJson) {
    if (!isNative()) return false;
    const plugin = getWidgetBridgePlugin();
    if (!plugin || typeof plugin.syncSnapshot !== 'function') return false;
    try {
      const snapshotJson = typeof snapshotOrJson === 'string'
        ? snapshotOrJson
        : JSON.stringify(snapshotOrJson || {});
      if (!snapshotJson || snapshotJson === '{}') return false;
      const res = await plugin.syncSnapshot({ snapshotJson });
      return Boolean(res && res.ok !== false);
    } catch (_) {
      return false;
    }
  }

  async function drainPendingWidgetActions() {
    if (!isNative()) return [];
    const plugin = getWidgetBridgePlugin();
    if (!plugin || typeof plugin.drainPendingActions !== 'function') return [];
    try {
      const res = await plugin.drainPendingActions();
      if (res && Array.isArray(res.actions)) return res.actions;
      if (res && typeof res.actionsJson === 'string' && res.actionsJson.trim()) {
        const parsed = JSON.parse(res.actionsJson);
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch (_) {
      return [];
    }
  }

  async function consumeWidgetLaunchIntent() {
    if (!isNative()) return null;
    const plugin = getWidgetBridgePlugin();
    if (!plugin || typeof plugin.consumeLaunchIntent !== 'function') return null;
    try {
      const res = await plugin.consumeLaunchIntent();
      const route = res && typeof res.route === 'string' ? res.route.trim() : '';
      return route || null;
    } catch (_) {
      return null;
    }
  }

  async function publishWidgetSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return false;
    const json = JSON.stringify(snapshot);
    if (utf8ByteLength(json) >= WIDGET_SNAPSHOT_MAX_BYTES) return false;

    const p = getPlugins();
    try {
      if (p && p.Preferences) {
        await p.Preferences.set({ key: WIDGET_SNAPSHOT_PREF_KEY, value: json });
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(WIDGET_SNAPSHOT_PREF_KEY, json);
      }
    } catch (_) {}

    // En Ola 3B notificará al plugin nativo Android para refrescar SharedPreferences + AppWidgetProvider
    try {
      const nativeBridge = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins)
        ? window.Capacitor.Plugins.CentroControlNative
        : null;
      if (nativeBridge && typeof nativeBridge.updateWidgetSnapshot === 'function') {
        await nativeBridge.updateWidgetSnapshot({ json });
      }
    } catch (_) {}
    return true;
  }

  // ========================================================
  // ALMACENAMIENTO SEGURO PARA TOKENS OAUTH PKCE
  // ========================================================
  function getNativePluginSafe() {
    if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CentroControlNative) {
      return window.Capacitor.Plugins.CentroControlNative;
    }
    return null;
  }

  async function setSecureItem(key, value) {
    const cleanKey = String(key || '').trim();
    if (!cleanKey) return false;
    const strVal = value == null ? '' : String(value);
    const nativePlugin = getNativePluginSafe();
    if (nativePlugin && typeof nativePlugin.setSecureItem === 'function') {
      try {
        await nativePlugin.setSecureItem({ key: cleanKey, value: strVal });
        return true;
      } catch (_) {}
    }
    const p = getPlugins();
    if (p && p.Preferences) {
      try {
        await p.Preferences.set({ key: SECURE_PREFIX + cleanKey, value: strVal });
        return true;
      } catch (_) {}
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(SECURE_PREFIX + cleanKey, strVal);
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function getSecureItem(key) {
    const cleanKey = String(key || '').trim();
    if (!cleanKey) return null;
    const nativePlugin = getNativePluginSafe();
    if (nativePlugin && typeof nativePlugin.getSecureItem === 'function') {
      try {
        const res = await nativePlugin.getSecureItem({ key: cleanKey });
        if (res && res.value !== undefined && res.value !== null && res.value !== '') return res.value;
      } catch (_) {}
    }
    const p = getPlugins();
    if (p && p.Preferences) {
      try {
        const res = await p.Preferences.get({ key: SECURE_PREFIX + cleanKey });
        return res && res.value ? res.value : null;
      } catch (_) {}
    }
    if (typeof localStorage !== 'undefined') {
      try {
        return localStorage.getItem(SECURE_PREFIX + cleanKey);
      } catch (_) {}
    }
    return null;
  }

  async function removeSecureItem(key) {
    const cleanKey = String(key || '').trim();
    if (!cleanKey) return;
    const nativePlugin = getNativePluginSafe();
    if (nativePlugin && typeof nativePlugin.removeSecureItem === 'function') {
      try { await nativePlugin.removeSecureItem({ key: cleanKey }); } catch (_) {}
    }
    const p = getPlugins();
    if (p && p.Preferences) {
      try { await p.Preferences.remove({ key: SECURE_PREFIX + cleanKey }); } catch (_) {}
    }
    if (typeof localStorage !== 'undefined') {
      try { localStorage.removeItem(SECURE_PREFIX + cleanKey); } catch (_) {}
    }
  }

  // ========================================================
  // MOTOR NATIVO OAUTH 2.0 PKCE (CHROME CUSTOM TABS)
  // ========================================================
  async function exchangeCodeForTokens({ clientId, code, codeVerifier, redirectUri }) {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri
    });
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data.error_description || data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async function startNativeGooglePkceAuth({ clientId, scope, forceSelectAccount, loginHint } = {}) {
    const p = getPlugins();
    if (!p || !p.Browser) {
      throw new Error('Browser nativo de Capacitor no disponible');
    }
    bindNativeListeners();
    const cleanClientId = getEffectiveAndroidOAuthClientId(clientId);
    const redirectUri = buildGoogleRedirectUri(cleanClientId);
    if (!cleanClientId || !redirectUri) {
      throw new Error('Configura primero un Client ID OAuth Android válido');
    }

    if (_pendingOAuthResolve) {
      try {
        _pendingOAuthResolve({ error: 'cancelled', errorDescription: 'Nueva solicitud OAuth iniciada' });
      } catch (_) {}
      _pendingOAuthResolve = null;
      _pendingOAuthState = null;
    }

    const { verifier, challenge } = await generatePkcePair();
    const stateToken = base64UrlEncode(getRandomBytes(16));
    const authUrl = buildGooglePkceAuthUrl({
      clientId: cleanClientId,
      scope,
      codeChallenge: challenge,
      stateToken,
      loginHint,
      forceSelectAccount
    });

    const callbackPromise = new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        if (_pendingOAuthResolve) {
          _pendingOAuthResolve = null;
          _pendingOAuthState = null;
          reject(new Error('Tiempo de espera agotado en autenticación Google'));
        }
      }, 180000);

      _pendingOAuthState = stateToken;
      _pendingOAuthResolve = (parsed) => {
        clearTimeout(timeoutId);
        _pendingOAuthResolve = null;
        _pendingOAuthState = null;
        if (parsed.error) {
          reject(new Error(parsed.errorDescription || parsed.error));
          return;
        }
        if (!parsed.code) {
          reject(new Error('Google no devolvió código de autorización'));
          return;
        }
        if (parsed.state && parsed.state !== stateToken) {
          reject(new Error('Estado OAuth no coincide'));
          return;
        }
        resolve(parsed.code);
      };
    });

    let browserFinishedListener = null;
    try {
      browserFinishedListener = await p.Browser.addListener('browserFinished', () => {
        setTimeout(() => {
          if (_pendingOAuthResolve) {
            const fn = _pendingOAuthResolve;
            _pendingOAuthResolve = null;
            _pendingOAuthState = null;
            fn({ error: 'cancelled', errorDescription: 'Inicio de sesión cancelado por el usuario' });
          }
        }, 1200);
      });
    } catch (_) {}

    try {
      await p.Browser.open({ url: authUrl, presentationStyle: 'popover' });
      const code = await callbackPromise;
      try { await p.Browser.close(); } catch (_) {}

      const tokenData = await exchangeCodeForTokens({
        clientId: cleanClientId,
        code,
        codeVerifier: verifier,
        redirectUri
      });

      const expiresIn = parseInt(tokenData.expires_in, 10) || 3599;
      const expiryMs = Date.now() + Math.max(60, expiresIn - 120) * 1000;
      await setSecureItem('gdrive_access_token', tokenData.access_token);
      await setSecureItem('gdrive_token_expiry', String(expiryMs));
      if (tokenData.refresh_token) {
        await setSecureItem('gdrive_refresh_token', tokenData.refresh_token);
      }
      return {
        accessToken: tokenData.access_token,
        expiresIn,
        expiryMs,
        hasRefreshToken: Boolean(tokenData.refresh_token)
      };
    } finally {
      if (browserFinishedListener && typeof browserFinishedListener.remove === 'function') {
        try { await browserFinishedListener.remove(); } catch (_) {}
      }
    }
  }

  async function refreshNativeGoogleToken({ clientId } = {}) {
    if (_refreshInFlightPromise) {
      return _refreshInFlightPromise;
    }
    const cleanClientId = getEffectiveAndroidOAuthClientId(clientId);
    if (!cleanClientId) return null;

    _refreshInFlightPromise = (async () => {
      const refreshToken = await getSecureItem('gdrive_refresh_token');
      if (!refreshToken) return null;

      try {
        const body = new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: cleanClientId,
          refresh_token: refreshToken
        });
        const res = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString()
        });
        const data = await res.json();
        if (!res.ok || data.error || !data.access_token) {
          if (data && data.error === 'invalid_grant') {
            await removeSecureItem('gdrive_refresh_token');
          }
          return null;
        }
        const expiresIn = parseInt(data.expires_in, 10) || 3599;
        const expiryMs = Date.now() + Math.max(60, expiresIn - 120) * 1000;
        await setSecureItem('gdrive_access_token', data.access_token);
        await setSecureItem('gdrive_token_expiry', String(expiryMs));
        if (data.refresh_token) {
          await setSecureItem('gdrive_refresh_token', data.refresh_token);
        }
        return {
          accessToken: data.access_token,
          expiresIn,
          expiryMs
        };
      } catch (_) {
        return null;
      }
    })();

    try {
      return await _refreshInFlightPromise;
    } finally {
      _refreshInFlightPromise = null;
    }
  }

  async function restoreNativeGoogleSession() {
    const [accessToken, expiryRaw, refreshToken, userEmail] = await Promise.all([
      getSecureItem('gdrive_access_token'),
      getSecureItem('gdrive_token_expiry'),
      getSecureItem('gdrive_refresh_token'),
      getSecureItem('gdrive_user_email')
    ]);
    const expiryMs = parseInt(expiryRaw, 10) || 0;
    return {
      accessToken: accessToken || null,
      expiryMs,
      hasRefreshToken: Boolean(refreshToken),
      userEmail: userEmail || null
    };
  }

  async function clearNativeGoogleSession() {
    await removeSecureItem('gdrive_access_token');
    await removeSecureItem('gdrive_token_expiry');
    await removeSecureItem('gdrive_refresh_token');
    await removeSecureItem('gdrive_user_email');
  }

  // ========================================================
  // STATUS BAR & HÁPTICA NATIVA
  // ========================================================
  async function syncStatusBar(themeMode, bgHex) {
    if (!isNative()) return false;
    const p = getPlugins();
    if (!p || !p.StatusBar) return false;
    try {
      const isLight = themeMode === 'light';
      if (p.Style) {
        await p.StatusBar.setStyle({ style: isLight ? p.Style.Light : p.Style.Dark });
      }
      const fallbackBg = isLight ? '#F3EDE2' : '#070B14';
      const color = (typeof bgHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(bgHex)) ? bgHex : fallbackBg;
      await p.StatusBar.setBackgroundColor({ color });
      return true;
    } catch (_) {
      return false;
    }
  }

  function haptic(type = 'light') {
    const p = getPlugins();
    if (isNative() && p && p.Haptics) {
      try {
        if (type === 'success' && p.NotificationType) {
          p.Haptics.notification({ type: p.NotificationType.Success });
          return true;
        }
        if (type === 'warning' && p.NotificationType) {
          p.Haptics.notification({ type: p.NotificationType.Warning });
          return true;
        }
        if (type === 'error' && p.NotificationType) {
          p.Haptics.notification({ type: p.NotificationType.Error });
          return true;
        }
        if (p.ImpactStyle) {
          const style = type === 'medium'
            ? p.ImpactStyle.Medium
            : (type === 'heavy' ? p.ImpactStyle.Heavy : p.ImpactStyle.Light);
          p.Haptics.impact({ style });
          return true;
        }
      } catch (_) {}
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        if (type === 'light') navigator.vibrate(10);
        else if (type === 'medium') navigator.vibrate(20);
        else if (type === 'success') navigator.vibrate([15, 40, 20]);
        else if (type === 'warning' || type === 'error') navigator.vibrate([25, 50, 25]);
        return true;
      } catch (_) {}
    }
    return false;
  }

  // ========================================================
  // EXPORTACIÓN NATIVA (SHARE) Y ESPEJO PRIVADO EN DATA
  // ========================================================
  async function exportTextFile({ filename, content, mimeType = 'application/json', title = 'Centro de Control' }) {
    const safeName = String(filename || 'export.txt').replace(/[\\/:*?"<>|]/g, '_');
    const textContent = String(content == null ? '' : content);
    const p = getPlugins();

    if (isNative() && p && p.Filesystem && p.Share && p.Directory && p.Encoding) {
      try {
        await p.Filesystem.writeFile({
          path: safeName,
          data: textContent,
          directory: p.Directory.Cache,
          encoding: p.Encoding.UTF8
        });
        const uriRes = await p.Filesystem.getUri({
          path: safeName,
          directory: p.Directory.Cache
        });
        await p.Share.share({
          title: title || safeName,
          text: safeName,
          url: uriRes.uri,
          dialogTitle: title || 'Compartir archivo'
        });
        return { ok: true, mode: 'native_share', uri: uriRes.uri };
      } catch (err) {
        return { ok: false, mode: 'native_share', error: err ? err.message : 'Error compartiendo archivo' };
      }
    }

    // Fallback Web estándar (PWA / Navegador)
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([textContent], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { ok: true, mode: 'web_blob' };
    }
    return { ok: false, mode: 'unsupported' };
  }

  async function writeMirrorBackup(stateObj, force = false) {
    if (!isNative() || !stateObj || typeof stateObj !== 'object') return false;
    const now = Date.now();
    if (!force && (now - _lastMirrorWriteAt < MIRROR_THROTTLE_MS)) return false;
    if (_mirrorWriteInFlight) return false;
    const p = getPlugins();
    if (!p || !p.Filesystem || !p.Directory || !p.Encoding) return false;

    _mirrorWriteInFlight = true;
    try {
      const payload = JSON.stringify({
        mirrorVersion: 1,
        savedAt: now,
        state: stateObj
      });
      await p.Filesystem.writeFile({
        path: MIRROR_FILENAME,
        data: payload,
        directory: p.Directory.Data,
        encoding: p.Encoding.UTF8
      });
      _lastMirrorWriteAt = now;
      if (p.Preferences) {
        await p.Preferences.set({ key: MIRROR_PREF_SAVED_AT, value: String(now) });
      }
      return true;
    } catch (_) {
      return false;
    } finally {
      _mirrorWriteInFlight = false;
    }
  }

  async function readMirrorBackup() {
    if (!isNative()) return null;
    const p = getPlugins();
    if (!p || !p.Filesystem || !p.Directory || !p.Encoding) return null;
    try {
      const res = await p.Filesystem.readFile({
        path: MIRROR_FILENAME,
        directory: p.Directory.Data,
        encoding: p.Encoding.UTF8
      });
      if (!res || !res.data) return null;
      const parsed = JSON.parse(res.data);
      if (parsed && parsed.state && typeof parsed.state === 'object') {
        return parsed.state;
      }
      if (parsed && typeof parsed === 'object' && parsed.weeks) {
        return parsed;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  async function getMirrorStatus() {
    const p = getPlugins();
    if (!isNative() || !p || !p.Preferences) {
      return { hasMirror: false, savedAt: null };
    }
    try {
      const res = await p.Preferences.get({ key: MIRROR_PREF_SAVED_AT });
      const ts = res && res.value ? parseInt(res.value, 10) : 0;
      return {
        hasMirror: Boolean(ts && !isNaN(ts)),
        savedAt: ts || null
      };
    } catch (_) {
      return { hasMirror: false, savedAt: null };
    }
  }

  // ========================================================
  // NOTIFICACIONES LOCALES EXACTAS (POMODORO + CIERRE DIARIO)
  // ========================================================
  async function ensureNotificationChannels() {
    if (_channelsReady || !isNative()) return;
    const p = getPlugins();
    if (!p || !p.LocalNotifications || typeof p.LocalNotifications.createChannel !== 'function') return;
    try {
      await p.LocalNotifications.createChannel({
        id: POMO_CHANNEL_ID,
        name: 'Alarmas de Pomodoro',
        description: 'Avisos puntuales al finalizar bloques de enfoque y descanso',
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true
      });
      await p.LocalNotifications.createChannel({
        id: DAILY_REVIEW_CHANNEL_ID,
        name: 'Recordatorio de Cierre Diario',
        description: 'Recordatorio opcional configurado por el usuario',
        importance: 4,
        visibility: 1,
        vibration: true
      });
      _channelsReady = true;
    } catch (_) {}
  }

  async function ensureNotificationPermission() {
    const p = getPlugins();
    if (isNative() && p && p.LocalNotifications) {
      try {
        const cur = await p.LocalNotifications.checkPermissions();
        if (cur && cur.display === 'granted') return 'granted';
        const req = await p.LocalNotifications.requestPermissions();
        return (req && req.display) || 'denied';
      } catch (_) {
        return 'denied';
      }
    }
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') return 'granted';
      try {
        return await Notification.requestPermission();
      } catch (_) {
        return 'denied';
      }
    }
    return 'denied';
  }

  async function cancelPomodoroAlarm() {
    const p = getPlugins();
    if (!isNative() || !p || !p.LocalNotifications) return false;
    try {
      await p.LocalNotifications.cancel({ notifications: [{ id: POMO_NOTIF_ID }] });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function schedulePomodoroAlarm({ targetEndTime, phase, subject }) {
    const p = getPlugins();
    if (!isNative() || !p || !p.LocalNotifications) return false;
    const ts = Number(targetEndTime) || 0;
    if (ts <= Date.now() + 1500) {
      await cancelPomodoroAlarm();
      return false;
    }

    try {
      const perm = await ensureNotificationPermission();
      if (perm !== 'granted') return false;
      await ensureNotificationChannels();
      await p.LocalNotifications.cancel({ notifications: [{ id: POMO_NOTIF_ID }] });

      const isWork = phase !== 'rest';
      const cleanSubject = truncateStr(subject || 'Estudio General', 32);
      const title = isWork ? 'Bloque de enfoque completado' : 'Descanso terminado';
      const body = isWork
        ? `Has completado tu sesión de ${cleanSubject}. Toca para registrar o descansar.`
        : 'Hora de volver al bloque de trabajo profundo.';

      const notifObj = {
        id: POMO_NOTIF_ID,
        title,
        body,
        channelId: POMO_CHANNEL_ID,
        smallIcon: 'ic_stat_centrocontrol',
        iconColor: '#1D4ED8',
        schedule: { at: new Date(ts), allowWhileIdle: true },
        extra: { deepLink: 'centrocontrol://action?type=open_zen' }
      };

      try {
        await p.LocalNotifications.schedule({ notifications: [notifObj] });
      } catch (_) {
        // Degradación limpia si el usuario revocó alarmas exactas en Android 12+
        notifObj.schedule = { at: new Date(ts), allowWhileIdle: false };
        await p.LocalNotifications.schedule({ notifications: [notifObj] });
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function showImmediatePomodoroNotification({ phase, subject }) {
    const isWork = phase !== 'rest';
    const cleanSubject = truncateStr(subject || 'Estudio General', 32);
    const title = isWork ? 'Bloque de enfoque completado' : 'Descanso terminado';
    const body = isWork
      ? `Has completado tu sesión de ${cleanSubject}. Toca para registrar o descansar.`
      : 'Hora de volver al bloque de trabajo profundo.';

    const p = getPlugins();
    if (isNative() && p && p.LocalNotifications) {
      try {
        const perm = await ensureNotificationPermission();
        if (perm !== 'granted') return false;
        await ensureNotificationChannels();

        await p.LocalNotifications.schedule({
          notifications: [{
            id: POMO_IMMEDIATE_NOTIF_ID,
            title,
            body,
            channelId: POMO_CHANNEL_ID,
            smallIcon: 'ic_stat_centrocontrol',
            iconColor: '#1D4ED8',
            schedule: { at: new Date(Date.now() + 150) },
            extra: { deepLink: 'centrocontrol://action?type=open_zen' }
          }]
        });
        return true;
      } catch (_) {
        return false;
      }
    }

    if (isTauriDesktop()) {
      return sendDesktopNotification({ title, body });
    }
    return false;
  }

  async function syncDailyReviewReminder({ enabled, timeStr = '21:30' }) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '21:30').trim());
    const hour = match ? Math.max(0, Math.min(23, parseInt(match[1], 10))) : 21;
    const minute = match ? Math.max(0, Math.min(59, parseInt(match[2], 10))) : 30;

    const p = getPlugins();
    if (isNative() && p && p.LocalNotifications) {
      try {
        await p.LocalNotifications.cancel({ notifications: [{ id: DAILY_REVIEW_NOTIF_ID }] });
        if (!enabled) return true;

        const perm = await ensureNotificationPermission();
        if (perm !== 'granted') return false;
        await ensureNotificationChannels();

        await p.LocalNotifications.schedule({
          notifications: [{
            id: DAILY_REVIEW_NOTIF_ID,
            title: 'Cierre del Día',
            body: 'Revisa tus hábitos, nutrición y gastos de hoy en 1 minuto.',
            channelId: DAILY_REVIEW_CHANNEL_ID,
            smallIcon: 'ic_stat_centrocontrol',
            iconColor: '#1D4ED8',
            schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
            extra: { deepLink: 'centrocontrol://action?type=daily_review' }
          }]
        });
        return true;
      } catch (_) {
        return false;
      }
    }

    if (isTauriDesktop()) {
      if (_desktopDailyReviewTimer) {
        clearTimeout(_desktopDailyReviewTimer);
        _desktopDailyReviewTimer = null;
      }
      if (!enabled) return true;

      const scheduleNext = () => {
        const now = new Date();
        const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
        if (next.getTime() <= now.getTime() + 1000) {
          next.setDate(next.getDate() + 1);
        }
        const delayMs = Math.max(1000, next.getTime() - now.getTime());
        _desktopDailyReviewTimer = setTimeout(() => {
          sendDesktopNotification({
            title: 'Cierre del Día',
            body: 'Revisa tus hábitos, nutrición y gastos de hoy en 1 minuto.'
          }).catch(() => {});
          scheduleNext();
        }, delayMs);
      };
      scheduleNext();
      return true;
    }

    return false;
  }

  // ========================================================
  // CICLO DE VIDA NATIVO Y ENRUTADOR DE EVENTOS
  // ========================================================
  function handleIncomingUrl(url) {
    if (!url) return;
    const oauth = parseOAuthCallbackUrl(url);
    if (oauth.isOAuthCallback && _pendingOAuthResolve) {
      _pendingOAuthResolve(oauth);
      return;
    }
    const dl = parseDeepLink(url);
    if (dl && _lifecycleHandlers && typeof _lifecycleHandlers.onDeepLink === 'function') {
      _lifecycleHandlers.onDeepLink(url, dl);
    }
  }

  function bindNativeListeners() {
    if (_listenersBound) return;
    const p = getPlugins();
    if (!p || !isNative()) return;
    _listenersBound = true;

    if (p.App) {
      p.App.addListener('appStateChange', (ev) => {
        if (!_lifecycleHandlers) return;
        if (ev && ev.isActive) {
          if (typeof _lifecycleHandlers.onResume === 'function') _lifecycleHandlers.onResume();
        } else {
          if (typeof _lifecycleHandlers.onPause === 'function') _lifecycleHandlers.onPause();
        }
      }).catch(() => {});

      p.App.addListener('backButton', (ev) => {
        if (_lifecycleHandlers && typeof _lifecycleHandlers.onBackButton === 'function') {
          _lifecycleHandlers.onBackButton(Boolean(ev && ev.canGoBack));
        }
      }).catch(() => {});

      p.App.addListener('appUrlOpen', (ev) => {
        if (ev && ev.url) handleIncomingUrl(ev.url);
      }).catch(() => {});

      if (typeof p.App.getLaunchUrl === 'function') {
        p.App.getLaunchUrl().then((res) => {
          if (res && res.url) handleIncomingUrl(res.url);
        }).catch(() => {});
      }
    }

    if (p.LocalNotifications) {
      ensureNotificationChannels();
      p.LocalNotifications.addListener('localNotificationActionPerformed', (ev) => {
        const dl = ev && ev.notification && ev.notification.extra && ev.notification.extra.deepLink;
        if (dl) handleIncomingUrl(dl);
      }).catch(() => {});
    }

    const widgetPlugin = getWidgetBridgePlugin();
    if (widgetPlugin && typeof widgetPlugin.addListener === 'function') {
      try {
        widgetPlugin.addListener('widgetLaunchIntent', () => {
          if (_lifecycleHandlers && typeof _lifecycleHandlers.onWidgetLaunchIntent === 'function') {
            _lifecycleHandlers.onWidgetLaunchIntent();
          }
        }).catch(() => {});
      } catch (_) {}
    }
  }

  function initLifecycle(handlers) {
    _lifecycleHandlers = handlers || {};
    bindNativeListeners();
    if (typeof window !== 'undefined') {
      window.addEventListener('cc:cap-plugins-ready', () => {
        bindNativeListeners();
      }, { once: true });
    }
  }

  async function exitApp() {
    const p = getPlugins();
    if (isNative() && p && p.App && typeof p.App.exitApp === 'function') {
      try {
        await p.App.exitApp();
      } catch (_) {}
    }
  }

  // ========================================================
  // PUENTE ESCRITORIO NATIVO TAURI V2 (WINDOWS DESKTOP)
  // ========================================================
  const _desktopQuickActionCallbacks = new Set();
  let _desktopQuickActionListenerBound = false;

  async function focusDesktopWindow() {
    if (!isTauriDesktop()) return false;
    const api = getTauriApi();
    try {
      if (api && typeof api.invoke === 'function') {
        await api.invoke('focus_desktop_window');
        return true;
      }
      if (api && typeof api.getCurrentWindow === 'function') {
        const win = api.getCurrentWindow();
        if (win) {
          if (typeof win.unminimize === 'function') await win.unminimize();
          if (typeof win.show === 'function') await win.show();
          if (typeof win.setFocus === 'function') await win.setFocus();
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  async function hideDesktopWindow() {
    if (!isTauriDesktop()) return false;
    const api = getTauriApi();
    try {
      if (api && typeof api.invoke === 'function') {
        await api.invoke('hide_desktop_window');
        return true;
      }
      if (api && typeof api.getCurrentWindow === 'function') {
        const win = api.getCurrentWindow();
        if (win && typeof win.hide === 'function') {
          await win.hide();
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  async function openExternalUrl(url) {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl) return false;
    if (!/^(https?:\/\/|mailto:)/i.test(cleanUrl)) return false;

    if (isTauriDesktop()) {
      const api = getTauriApi();
      if (api && typeof api.invoke === 'function') {
        try {
          await api.invoke('open_external_url', { url: cleanUrl });
          return true;
        } catch (_) {}
      }
    }

    const p = getPlugins();
    if (isNative() && p && p.Browser && typeof p.Browser.open === 'function' && /^https?:\/\//i.test(cleanUrl)) {
      try {
        await p.Browser.open({ url: cleanUrl });
        return true;
      } catch (_) {}
    }

    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      try {
        window.open(cleanUrl, '_blank', 'noopener,noreferrer');
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function consumeDesktopQuickAction() {
    if (!isTauriDesktop()) return null;
    const api = getTauriApi();
    if (!api || typeof api.invoke !== 'function') return null;
    try {
      const action = await api.invoke('consume_desktop_quick_action');
      return typeof action === 'string' && action.trim() ? action.trim() : null;
    } catch (_) {
      return null;
    }
  }

  function _emitDesktopQuickActionToSubscribers(rawAction) {
    const action = typeof rawAction === 'string'
      ? rawAction.trim()
      : (rawAction && typeof rawAction.action === 'string' ? rawAction.action.trim() : '');
    if (!action) return;
    _desktopQuickActionCallbacks.forEach((cb) => {
      try { cb(action); } catch (_) {}
    });
  }

  function _bindTauriQuickActionChannel() {
    if (_desktopQuickActionListenerBound || !isTauriDesktop()) return;
    const api = getTauriApi();
    if (!api) return;
    _desktopQuickActionListenerBound = true;

    if (typeof api.listen === 'function') {
      Promise.resolve(api.listen('desktop://quick-action', (ev) => {
        consumeDesktopQuickAction().catch(() => null);
        _emitDesktopQuickActionToSubscribers(ev && ev.payload);
      })).catch(() => {
        _desktopQuickActionListenerBound = false;
      });
    }

    consumeDesktopQuickAction().then((pendingAction) => {
      if (pendingAction) {
        _emitDesktopQuickActionToSubscribers(pendingAction);
      }
    }).catch(() => {});
  }

  function onDesktopQuickAction(callback) {
    if (typeof callback !== 'function' || !isTauriDesktop()) {
      return function unsubscribeNoop() {};
    }
    _desktopQuickActionCallbacks.add(callback);
    _bindTauriQuickActionChannel();
    if (!_desktopQuickActionListenerBound && typeof window !== 'undefined') {
      window.addEventListener('cc:tauri-ready', () => {
        _bindTauriQuickActionChannel();
      }, { once: true });
    }
    return function unsubscribeDesktopQuickAction() {
      _desktopQuickActionCallbacks.delete(callback);
    };
  }

  function buildDesktopGoogleOAuthUrlTemplate({
    clientId,
    scope = 'https://www.googleapis.com/auth/drive.file',
    stateToken,
    loginHint,
    forceSelectAccount
  } = {}) {
    const cleanClientId = String(clientId || '').trim();
    if (!cleanClientId) {
      throw new Error('Client ID OAuth de escritorio no válido');
    }
    const params = new URLSearchParams({
      client_id: cleanClientId,
      response_type: 'token',
      scope: scope || 'https://www.googleapis.com/auth/drive.file',
      include_granted_scopes: 'true',
      prompt: forceSelectAccount ? 'select_account' : 'consent'
    });
    if (stateToken) params.set('state', String(stateToken));
    if (loginHint && !forceSelectAccount) params.set('login_hint', String(loginHint));
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}&redirect_uri={REDIRECT_URI}`;
  }

  async function startTauriGoogleOAuth({
    clientId,
    scope = 'https://www.googleapis.com/auth/drive.file',
    forceSelectAccount = false,
    loginHint = null,
    preferredPort = DEFAULT_TAURI_OAUTH_PORT
  } = {}) {
    if (!isTauriDesktop()) {
      throw new Error('OAuth loopback solo disponible en escritorio Tauri');
    }
    const api = getTauriApi();
    if (!api || typeof api.invoke !== 'function') {
      throw new Error('API IPC de Tauri no disponible');
    }

    const stateToken = base64UrlEncode(getRandomBytes(16));
    const authUrlTemplate = buildDesktopGoogleOAuthUrlTemplate({
      clientId,
      scope,
      stateToken,
      loginHint,
      forceSelectAccount
    });

    const result = await api.invoke('start_google_oauth_loopback', {
      authUrlTemplate,
      preferredPort
    });

    if (!result || typeof result !== 'object') {
      throw new Error('Respuesta vacía desde servidor loopback OAuth');
    }
    if (result.error) {
      throw new Error(result.errorDescription || result.error);
    }
    if (result.state && result.state !== stateToken) {
      throw new Error('Estado OAuth no coincide');
    }
    if (!result.accessToken) {
      throw new Error('Google no devolvió token de acceso');
    }

    const expiresIn = parseInt(result.expiresIn, 10) || 3599;
    const expiryMs = Date.now() + Math.max(60, expiresIn - 120) * 1000;
    await setSecureItem('gdrive_access_token', result.accessToken);
    await setSecureItem('gdrive_token_expiry', String(expiryMs));

    return {
      accessToken: result.accessToken,
      expiresIn,
      expiryMs,
      redirectUri: result.redirectUri || DEFAULT_TAURI_OAUTH_REDIRECT_URI
    };
  }

  async function sendDesktopNotification({ title = 'Centro de Control', body = '' } = {}) {
    if (!isTauriDesktop()) return false;
    const api = getTauriApi();
    if (!api || typeof api.invoke !== 'function') return false;
    try {
      await api.invoke('send_desktop_notification', {
        title: String(title || 'Centro de Control').trim() || 'Centro de Control',
        body: String(body || '').trim()
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function checkDesktopUpdate() {
    if (!isTauriDesktop()) {
      return { available: false, supported: false, version: null, currentVersion: null };
    }
    const api = getTauriApi();
    if (!api || typeof api.invoke !== 'function') {
      return { available: false, supported: false, version: null, currentVersion: null };
    }
    try {
      const info = await api.invoke('check_desktop_update');
      if (!info || typeof info !== 'object') {
        return { available: false, supported: true, version: null, currentVersion: null };
      }
      return {
        available: Boolean(info.available),
        supported: true,
        version: info.version || null,
        currentVersion: info.currentVersion || null,
        body: info.body || null,
        date: info.date || null
      };
    } catch (err) {
      return {
        available: false,
        supported: true,
        version: null,
        currentVersion: null,
        error: err && err.message ? err.message : 'No se pudo comprobar actualización'
      };
    }
  }

  async function installDesktopUpdate() {
    if (!isTauriDesktop()) return false;
    const api = getTauriApi();
    if (!api || typeof api.invoke !== 'function') return false;
    const res = await api.invoke('install_desktop_update');
    return Boolean(res);
  }

  const PlatformBridge = {
    POMO_NOTIF_ID,
    DAILY_REVIEW_NOTIF_ID,
    WIDGET_SNAPSHOT_MAX_BYTES,
    isNative,
    isTauriDesktop,
    getPlatform,
    waitForNativeBridgeReady,
    initLifecycle,
    exitApp,
    focusDesktopWindow,
    hideDesktopWindow,
    openExternalUrl,
    consumeDesktopQuickAction,
    onDesktopQuickAction,
    DEFAULT_TAURI_OAUTH_PORT,
    DEFAULT_TAURI_OAUTH_REDIRECT_URI,
    buildDesktopGoogleOAuthUrlTemplate,
    startTauriGoogleOAuth,
    sendDesktopNotification,
    checkDesktopUpdate,
    installDesktopUpdate,
    syncStatusBar,
    haptic,
    exportTextFile,
    writeMirrorBackup,
    readMirrorBackup,
    getMirrorStatus,
    ensureNotificationPermission,
    schedulePomodoroAlarm,
    showImmediatePomodoroNotification,
    cancelPomodoroAlarm,
    syncDailyReviewReminder,
    DEFAULT_ANDROID_OAUTH_CLIENT_ID,
    DEFAULT_ANDROID_OAUTH_REVERSED_SCHEME,
    DEFAULT_ANDROID_OAUTH_REDIRECT_URI,
    getEffectiveAndroidOAuthClientId,
    base64UrlEncode,
    generateCodeVerifier,
    generateCodeChallengeS256,
    generatePkcePair,
    deriveGoogleReversedClientId,
    buildGoogleRedirectUri,
    buildGooglePkceAuthUrl,
    parseOAuthCallbackUrl,
    startNativeGooglePkceAuth,
    refreshNativeGoogleToken,
    restoreNativeGoogleSession,
    clearNativeGoogleSession,
    setSecureItem,
    getSecureItem,
    removeSecureItem,
    parseDeepLink,
    buildWidgetSnapshot,
    publishWidgetSnapshot,
    buildNativeWidgetSnapshot,
    syncNativeWidgetSnapshot,
    drainPendingWidgetActions,
    consumeWidgetLaunchIntent
  };

  if (typeof window !== 'undefined') {
    window.PlatformBridge = PlatformBridge;
  }
  if (typeof globalScope !== 'undefined') {
    globalScope.PlatformBridge = PlatformBridge;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlatformBridge;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
