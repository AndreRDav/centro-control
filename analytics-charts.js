// CENTRO DE CONTROL - ANALYTICS & SVG CHARTS
'use strict';

      // TOOLTIP INTERACTIVO UNIFICADO PARA GRÁFICOS SVG (Fase 1B + Ciclo de vida global Fase 2)
      const ChartTooltip = (() => {
        let el = null;
        let _globalListenersBound = false;
        function ensureEl() {
          if (typeof document === 'undefined') return null;
          if (!el || !el.isConnected) {
            el = document.getElementById('ccChartTooltip');
            if (!el) {
              el = document.createElement('div');
              el.id = 'ccChartTooltip';
              el.setAttribute('role', 'tooltip');
              el.className = 'cc-chart-tooltip hidden';
              document.body.appendChild(el);
            }
          }
          return el;
        }
        function hide() {
          const box = ensureEl();
          if (box) box.classList.add('hidden');
        }
        function bindGlobalDismiss() {
          if (_globalListenersBound || typeof window === 'undefined' || typeof document === 'undefined') return;
          _globalListenersBound = true;
          window.addEventListener('scroll', hide, { passive: true, capture: true });
          window.addEventListener('blur', hide);
          document.addEventListener('keydown', (e) => { if (e && e.key === 'Escape') hide(); }, true);
          document.addEventListener('pointerdown', (e) => {
            if (!e || !e.target) { hide(); return; }
            if (typeof e.target.closest === 'function' && !e.target.closest('.muscle-part, [data-chart-tooltip]')) {
              hide();
            }
          }, true);
        }
        bindGlobalDismiss();
        return {
          show(ev, html) {
            bindGlobalDismiss();
            const box = ensureEl();
            if (!box) return;
            box.innerHTML = html;
            box.classList.remove('hidden');
            const pad = 12;
            const cx = (ev && typeof ev.clientX === 'number') ? ev.clientX : (ev && ev.target ? ev.target.getBoundingClientRect().left + 10 : 120);
            const cy = (ev && typeof ev.clientY === 'number') ? ev.clientY : (ev && ev.target ? ev.target.getBoundingClientRect().top : 120);
            const rect = box.getBoundingClientRect();
            const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, cx + pad));
            const top = Math.max(8, (cy - rect.height - pad < 8) ? (cy + pad + 8) : (cy - rect.height - pad));
            box.style.left = left + 'px';
            box.style.top = top + 'px';
          },
          hide
        };
      })();

      function getMuscleDisplayName(mId) {
        if (typeof ALL_MUSCLE_GROUPS !== 'undefined' && Array.isArray(ALL_MUSCLE_GROUPS)) {
          const found = ALL_MUSCLE_GROUPS.find(m => m && m.id === mId);
          if (found && found.label) return found.label;
        }
        const fallback = {
          chest: 'Pectoral / Pecho', delts: 'Hombros / Deltoides', biceps: 'Bíceps', triceps: 'Tríceps',
          forearms: 'Antebrazos', abs: 'Abdomen / Core', obliques: 'Oblicuos / Serratos', lats: 'Dorsal / Espalda Alta',
          traps: 'Trapecio', lower_back: 'Lumbar / Espalda Baja', glutes: 'Glúteos', quads: 'Cuádriceps',
          hams: 'Isquiotibiales', calves: 'Gemelos / Sóleo'
        };
        return fallback[mId] || String(mId || '');
      }

      function selectEvolutionWeek(weekNum) {
        ChartTooltip.hide();
        if (typeof app !== 'undefined' && typeof app.jumpToWeek === 'function') {
          app.jumpToWeek(weekNum);
        } else if (typeof state !== 'undefined' && state.weeks && state.weeks[weekNum]) {
          state.viewingWeek = weekNum;
          if (typeof renderAll === 'function') renderAll();
        }
      }

      function renderSvgRing(pct, real, goal) {
        const radius = 18;
        const circ = 2 * Math.PI * radius;
        const clampedPct = Math.min(150, Math.max(0, pct));
        const offset = circ - (Math.min(100, clampedPct) / 100) * circ;
        const color = getScoreColor(pct);

        return `
          <svg class="w-11 h-11 -rotate-90 transform" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="${radius}" fill="none" stroke="${state.theme === 'dark' ? '#1e293b' : '#e2d9cd'}" stroke-width="3.5" />
            <circle cx="22" cy="22" r="${radius}" fill="none" stroke="${color}" stroke-width="3.5" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" stroke-linecap="round" class="transition-all duration-500" />
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span class="text-[10px] font-black font-mono" style="color: ${color}">${Math.round(pct)}%</span>
          </div>
        `;
      }

      function renderSvgTrack(currentKm, goalKm) {
        const numKm = Number(currentKm) || 0;
        const targetKm = Number(goalKm) || 15;
        const pct = targetKm > 0 ? Math.min(100, Math.max(0, (numKm / targetKm) * 100)) : 0;
        const color = getScoreColor(pct);

        return `
          <svg viewBox="0 0 240 70" class="w-full max-w-sm h-14">
            <!-- Pista inactiva base -->
            <rect x="15" y="10" width="210" height="50" rx="25" fill="none" stroke="${state.theme === 'dark' ? '#1e293b' : '#ded5c7'}" stroke-width="8" />
            <!-- Progreso recorrido en la pista (solo si hay km registrados) -->
            ${pct > 0 ? `
              <rect x="15" y="10" width="210" height="50" rx="25" fill="none" stroke="${color}" stroke-width="8"
                pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - pct}"
                stroke-linecap="round" class="transition-all duration-700" />
            ` : ''}
            <text x="120" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="currentColor" font-family="JetBrains Mono">${numKm.toFixed(1)} / ${targetKm.toFixed(1)} km</text>
          </svg>
        `;
      }

      function renderRunningPhysiologyPanel(profile) {
        const p = (profile && typeof profile === 'object') ? profile : {
          totalKm: 0, totalSessions: 0, activeEfforts: [], aerobicKm: 0, aerobicPct: 0,
          qualityKm: 0, qualityPct: 0, avgRpe: null, trainingLoad: 0
        };
        const activeEfforts = Array.isArray(p.activeEfforts) ? p.activeEfforts : [];
        const esc = (typeof escapeHtml === 'function') ? escapeHtml : (s => String(s || ''));

        const barHtml = activeEfforts.length === 0
          ? `<div class="w-full h-3.5 rounded-full panel-bg border border-dashed border-theme/40 flex items-center justify-center"><span class="text-[9px] font-mono text-stone-400 dark:text-slate-500">Sin volumen registrado en este tramo</span></div>`
          : `<div class="w-full h-3.5 rounded-full overflow-hidden flex border border-stone-300/60 dark:border-slate-700/70 panel-bg">
              ${activeEfforts.map(eff => {
                const wPct = Math.max(4, Number(eff.pct) || 0);
                const tip = `<strong>${esc(eff.label)}</strong><br>${eff.km} km (${eff.pct}%) · ${eff.sessions} ${eff.sessions === 1 ? 'sesión' : 'sesiones'}`;
                return `<div class="run-effort-bar-seg h-full transition-all duration-500 cursor-pointer first:rounded-l-full last:rounded-r-full border-r border-black/15 last:border-r-0" data-effort="${esc(eff.key)}" style="width: ${wPct}%" onmouseenter="window.AnalyticsCharts.showTooltip(event, '${tip.replace(/'/g, "\\'")}')" onmouseleave="window.AnalyticsCharts.hideTooltip()"></div>`;
              }).join('')}
            </div>`;

        const legendHtml = activeEfforts.length === 0
          ? ''
          : `<div class="flex flex-wrap gap-1.5 pt-1">
              ${activeEfforts.map(eff => `
                <span class="run-effort-badge inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-mono font-bold" data-effort="${esc(eff.key)}">
                  <span class="run-effort-dot w-2 h-2 rounded-full shrink-0" data-effort="${esc(eff.key)}"></span>
                  <span>${esc(eff.shortLabel)}: ${eff.km}k (${eff.pct}% · ${eff.sessions}s)</span>
                </span>
              `).join('')}
            </div>`;

        const rpeMainTxt = p.avgRpe !== null && p.avgRpe !== undefined ? `RPE ${p.avgRpe}` : 'Sin RPE';
        const loadSubTxt = p.trainingLoad > 0 ? `${p.trainingLoad} u. (km×RPE)` : (p.totalSessions > 0 ? 'Sin datos de RPE' : '—');

        return `
          <div class="space-y-2.5 w-full">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between text-[10px] font-mono font-bold text-stone-500 dark:text-slate-400">
                <span>DISTRIBUCIÓN POR INTENSIDAD</span>
                <span class="text-theme-main">${p.totalKm} km · ${p.totalSessions} ${p.totalSessions === 1 ? 'sesión' : 'sesiones'}</span>
              </div>
              ${barHtml}
              ${legendHtml}
            </div>

            <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
              <div class="p-2 rounded-xl panel-bg border border-theme/30 space-y-0.5 min-w-0">
                <span class="text-[9.5px] font-mono font-bold uppercase text-stone-500 dark:text-slate-400 block truncate">Base Aeróbica</span>
                <span class="font-mono font-black text-sm sm:text-base text-theme-positive block leading-tight">${p.aerobicPct}%</span>
                <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400 block truncate">${p.aerobicKm} km</span>
              </div>
              <div class="p-2 rounded-xl panel-bg border border-theme/30 space-y-0.5 min-w-0">
                <span class="text-[9.5px] font-mono font-bold uppercase text-stone-500 dark:text-slate-400 block truncate">Calidad / VO2</span>
                <span class="font-mono font-black text-sm sm:text-base text-theme-accent block leading-tight">${p.qualityPct}%</span>
                <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400 block truncate">${p.qualityKm} km</span>
              </div>
              <div class="p-2 rounded-xl panel-bg border border-theme/30 space-y-0.5 min-w-0">
                <span class="text-[9.5px] font-mono font-bold uppercase text-stone-500 dark:text-slate-400 block truncate">Carga Percibida</span>
                <span class="font-mono font-black text-sm sm:text-base text-theme-main block leading-tight truncate">${rpeMainTxt}</span>
                <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400 block truncate">${loadSubTxt}</span>
              </div>
            </div>
          </div>
        `;
      }

      function renderTriSystemRadar(seriesCount, rodajeCount, tiradaCount, totalKm) {
        const vScore = Math.min(100, seriesCount * 45); // VO2 Max
        const aScore = Math.min(100, (rodajeCount * 30) + (totalKm * 2)); // Aeróbica
        const rScore = Math.min(100, (tiradaCount * 50) + (totalKm * 2.5)); // Fondo / Resistencia

        const cx = 150, cy = 76, r = 44;
        const rad = (deg) => (deg - 90) * (Math.PI / 180);

        const m1x = cx + r * Math.cos(rad(0));
        const m1y = cy + r * Math.sin(rad(0));
        const m2x = cx + r * Math.cos(rad(120));
        const m2y = cy + r * Math.sin(rad(120));
        const m3x = cx + r * Math.cos(rad(240));
        const m3y = cy + r * Math.sin(rad(240));

        const p1x = cx + (r * (vScore / 100)) * Math.cos(rad(0));
        const p1y = cy + (r * (vScore / 100)) * Math.sin(rad(0));
        const p2x = cx + (r * (aScore / 100)) * Math.cos(rad(120));
        const p2y = cy + (r * (aScore / 100)) * Math.sin(rad(120));
        const p3x = cx + (r * (rScore / 100)) * Math.cos(rad(240));
        const p3y = cy + (r * (rScore / 100)) * Math.sin(rad(240));

        return `
          <svg viewBox="0 0 300 160" class="w-full max-w-[300px] overflow-visible">
            <polygon points="${m1x},${m1y} ${m2x},${m2y} ${m3x},${m3y}" fill="none" stroke="${state.theme === 'dark' ? '#334155' : '#c8beaf'}" stroke-width="1.5" stroke-dasharray="2 2" />
            <line x1="${cx}" y1="${cy}" x2="${m1x}" y2="${m1y}" stroke="${state.theme === 'dark' ? '#1e293b' : '#ded5c7'}" />
            <line x1="${cx}" y1="${cy}" x2="${m2x}" y2="${m2y}" stroke="${state.theme === 'dark' ? '#1e293b' : '#ded5c7'}" />
            <line x1="${cx}" y1="${cy}" x2="${m3x}" y2="${m3y}" stroke="${state.theme === 'dark' ? '#1e293b' : '#ded5c7'}" />

            <polygon points="${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}" fill="var(--theme-100)" stroke="var(--theme-700)" stroke-width="2.5" />
            <g class="cc-radar-vertex cursor-pointer" tabindex="0" role="button" aria-label="VO2 Max ${Math.round(vScore)} por ciento"
              onmouseenter="window.AnalyticsCharts.showTooltip(event, '<strong>VO2 Max · ${Math.round(vScore)}%</strong><br><span class=\\'opacity-80\\'>Series registradas: ${seriesCount}</span>')"
              onmouseleave="window.AnalyticsCharts.hideTooltip()"
              onclick="if(typeof app!=='undefined'&&app.showToast)app.showToast('VO2 Max: ${Math.round(vScore)}% (${seriesCount} sesiones de series)', 'info')">
              <circle cx="${p1x}" cy="${p1y}" r="8" fill="transparent" />
              <circle cx="${p1x}" cy="${p1y}" r="4" fill="var(--theme-accent)" />
            </g>
            <g class="cc-radar-vertex cursor-pointer" tabindex="0" role="button" aria-label="Aeróbico ${Math.round(aScore)} por ciento"
              onmouseenter="window.AnalyticsCharts.showTooltip(event, '<strong>Aeróbico · ${Math.round(aScore)}%</strong><br><span class=\\'opacity-80\\'>Rodajes: ${rodajeCount} · ${Number(totalKm || 0).toFixed(1)} km</span>')"
              onmouseleave="window.AnalyticsCharts.hideTooltip()"
              onclick="if(typeof app!=='undefined'&&app.showToast)app.showToast('Aeróbico: ${Math.round(aScore)}% (${rodajeCount} rodajes · ${Number(totalKm || 0).toFixed(1)} km)', 'info')">
              <circle cx="${p2x}" cy="${p2y}" r="8" fill="transparent" />
              <circle cx="${p2x}" cy="${p2y}" r="4" fill="var(--theme-700)" />
            </g>
            <g class="cc-radar-vertex cursor-pointer" tabindex="0" role="button" aria-label="Fondo ${Math.round(rScore)} por ciento"
              onmouseenter="window.AnalyticsCharts.showTooltip(event, '<strong>Fondo / Resistencia · ${Math.round(rScore)}%</strong><br><span class=\\'opacity-80\\'>Tiradas largas: ${tiradaCount}</span>')"
              onmouseleave="window.AnalyticsCharts.hideTooltip()"
              onclick="if(typeof app!=='undefined'&&app.showToast)app.showToast('Fondo: ${Math.round(rScore)}% (${tiradaCount} tiradas largas)', 'info')">
              <circle cx="${p3x}" cy="${p3y}" r="8" fill="transparent" />
              <circle cx="${p3x}" cy="${p3y}" r="4" fill="var(--theme-500)" />
            </g>

            <text x="${m1x}" y="${m1y - 6}" text-anchor="middle" font-size="9" font-weight="800" fill="var(--theme-accent)">VO2 Max (${Math.round(vScore)}%)</text>
            <text x="${m2x}" y="${m2y + 13}" text-anchor="middle" font-size="9" font-weight="800" fill="var(--theme-700)">Aeróbico (${Math.round(aScore)}%)</text>
            <text x="${m3x}" y="${m3y + 13}" text-anchor="middle" font-size="9" font-weight="800" fill="var(--theme-500)">Fondo (${Math.round(rScore)}%)</text>
          </svg>
        `;
      }

      // OLA 2B: PONDERACIÓN SUAVE POR RPE (0.75x - 1.25x, 1.0x si no se indica), RITMO RUNNING Y 1RM EPLEY
      function getRpeLoadFactor(rpe) {
        if (rpe === null || rpe === undefined || rpe === '') return 1.0;
        const n = Number(rpe);
        if (!Number.isFinite(n) || n <= 0) return 1.0;
        const clamped = Math.max(5, Math.min(10, n));
        return Number((0.75 + ((clamped - 5) / 5) * 0.5).toFixed(2));
      }

      function formatRunningPace(km, durationMin) {
        const dKm = Number(km) || 0;
        const dMin = Number(durationMin) || 0;
        if (dKm <= 0 || dMin <= 0) return '—';
        const totalSecPerKm = Math.round((dMin * 60) / dKm);
        const mins = Math.floor(totalSecPerKm / 60);
        const secs = totalSecPerKm % 60;
        return `${mins}:${String(secs).padStart(2, '0')} min/km`;
      }

      function computeExerciseEpley1RM(weightKg, reps) {
        const w = Number(weightKg) || 0;
        const r = Number(reps) || 0;
        if (w <= 0 || r <= 0) return 0;
        if (r === 1) return Number(w.toFixed(1));
        return Number((w * (1 + r / 30)).toFixed(1));
      }

      // MAPA MUSCULAR ANATÓMICO ULTRA-DETALLADO (Frontal y Posterior) CON INSPECTOR ACTIVO
      function getMuscleStimulusHits() {
        const scope = state.labScope || state.ui?.labScope || 'week';
        const allSorted = Object.values(state.weeks || {}).filter(Boolean).sort((a, b) => a.weekNum - b.weekNum);
        // En alcance histórico, tomar ventana rodante de 4 semanas para calcular la media semanal (mesociclo)
        const weeksToScan = scope === 'week' ? [getActiveWeek()] : (allSorted.length > 0 ? allSorted.slice(-4) : [getActiveWeek()]);
        const weeksCount = Math.max(1, weeksToScan.length);
        const hits = {
          chest: 0, delts: 0, biceps: 0, triceps: 0, forearms: 0,
          abs: 0, obliques: 0, lats: 0, traps: 0, lower_back: 0,
          glutes: 0, quads: 0, hams: 0, calves: 0
        };

        const logs = {
          chest: [], delts: [], biceps: [], triceps: [], forearms: [],
          abs: [], obliques: [], lats: [], traps: [], lower_back: [],
          glutes: [], quads: [], hams: [], calves: []
        };

        weeksToScan.forEach(w => {
          if (!w) return;
          w.days.forEach((d, dIdx) => {
            const addGymType = (sessionObj, sessionLabel) => {
              if (!sessionObj) return;
              const t = sessionObj.type || '';
              const customText = (sessionObj.custom || '').trim();
              const type = t.toLowerCase();
              const rpeFactor = getRpeLoadFactor(sessionObj.rpe);
              const rpeSuffix = (sessionObj.rpe !== undefined && sessionObj.rpe !== null && sessionObj.rpe !== '') ? ` [RPE ${sessionObj.rpe} · ${rpeFactor}×]` : '';
              const logEntry = (mId, amt, name) => {
                const weighted = Number((amt * rpeFactor).toFixed(2));
                hits[mId] = Number((hits[mId] + weighted).toFixed(2));
                logs[mId].push(`${DAY_FULL[dIdx]}: Gimnasio (${name}${rpeSuffix}) ➔ +${weighted}`);
              };

              // OLA 2B: Si la sesión tiene ejercicios detallados con músculos asignados (Principales 1.0x / Secundarios 0.5x), priorizarlos
              if (Array.isArray(sessionObj.exercises) && sessionObj.exercises.length > 0) {
                const catalog = (typeof state !== 'undefined' && Array.isArray(state.workoutCatalog)) ? state.workoutCatalog : [];
                const muscleWeightMap = {};
                const muscleExercisesMap = {};
                sessionObj.exercises.forEach(ex => {
                  if (!ex) return;
                  const catMatch = ex.name ? catalog.find(c => c && c.name && c.name.toLowerCase() === String(ex.name).toLowerCase()) : null;
                  let primList = Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
                    ? ex.primaryMuscles
                    : (Array.isArray(ex.muscles) && ex.muscles.length > 0 ? ex.muscles : []);
                  let secList = Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length > 0 ? ex.secondaryMuscles : [];
                  if (primList.length === 0 && secList.length === 0 && catMatch) {
                    primList = Array.isArray(catMatch.primaryMuscles) && catMatch.primaryMuscles.length > 0
                      ? catMatch.primaryMuscles
                      : (Array.isArray(catMatch.muscles) ? catMatch.muscles : []);
                    secList = Array.isArray(catMatch.secondaryMuscles) ? catMatch.secondaryMuscles : [];
                  }
                  const registerHit = (mId, weight) => {
                    if (hits[mId] === undefined) return;
                    muscleWeightMap[mId] = Math.max(muscleWeightMap[mId] || 0, weight);
                    if (!muscleExercisesMap[mId]) muscleExercisesMap[mId] = [];
                    if (ex.name && !muscleExercisesMap[mId].includes(ex.name)) muscleExercisesMap[mId].push(ex.name);
                  };
                  primList.forEach(mId => registerHit(mId, 1.0));
                  secList.forEach(mId => registerHit(mId, 0.5));
                });
                const targetedMuscles = Object.keys(muscleWeightMap);
                if (targetedMuscles.length > 0) {
                  targetedMuscles.forEach(mId => {
                    const weight = muscleWeightMap[mId];
                    const roleTag = weight < 1 ? ' · Sec.' : '';
                    const exLabel = (muscleExercisesMap[mId].slice(0, 2).join(', ') || 'Ejercicios') + roleTag;
                    logEntry(mId, weight, exLabel);
                  });
                  return;
                }
              }

              if (type.includes('pierna')) { logEntry('quads', 1, 'Pierna'); logEntry('hams', 1, 'Pierna'); logEntry('glutes', 1, 'Pierna'); logEntry('calves', 1, 'Pierna'); }
              else if (type.includes('empuje')) { logEntry('chest', 1, 'Empuje'); logEntry('delts', 1, 'Empuje'); logEntry('triceps', 1, 'Empuje'); }
              else if (type.includes('tirón')) { logEntry('lats', 1, 'Tirón'); logEntry('traps', 1, 'Tirón'); logEntry('biceps', 1, 'Tirón'); logEntry('forearms', 0.5, 'Tirón'); }
              else if (type.includes('torso')) { logEntry('chest', 1, 'Torso'); logEntry('lats', 1, 'Torso'); logEntry('delts', 1, 'Torso'); logEntry('biceps', 0.5, 'Torso'); logEntry('triceps', 0.5, 'Torso'); }
              else if (type.includes('fullbody')) { Object.keys(hits).forEach(k => logEntry(k, 1, 'Fullbody')); }
              else if (type.includes('core') || type.includes('movilidad')) { logEntry('abs', 1, 'Core'); logEntry('obliques', 1, 'Core'); logEntry('lower_back', 0.5, 'Core'); }
              else if (type.includes('personalizado') || type.includes('otro') || (sessionObj.muscles && sessionObj.muscles.length > 0) || customText) {
                const assigned = (Array.isArray(sessionObj.muscles) && sessionObj.muscles.length > 0)
                  ? sessionObj.muscles
                  : ((customText && state.customWorkoutMuscles[customText.toLowerCase()])
                    || (state.customWorkoutMuscles[type] || []));
                const workoutName = customText || 'Personalizado';
                assigned.forEach(mId => { if (hits[mId] !== undefined) logEntry(mId, 1, workoutName); });
              }
            };

            const gymSessionsCount = Math.max(0, Number(d.gym?.sessions) || 0);
            for (let sIdx = 1; sIdx <= gymSessionsCount; sIdx++) {
              addGymType(d.gym[`s${sIdx}`], `${sIdx}ª Sesión`);
            }

            if (d.run.sessions > 0) {
              const runRpe = (d.run.s1 && d.run.s1.rpe !== undefined && d.run.s1.rpe !== null) ? d.run.s1.rpe : d.run.rpe;
              const runFactor = getRpeLoadFactor(runRpe);
              const runSuffix = (runRpe !== undefined && runRpe !== null && runRpe !== '') ? ` · RPE ${runRpe}` : '';
              const cVal = Number((0.8 * runFactor).toFixed(2));
              const qVal = Number((0.5 * runFactor).toFixed(2));
              hits.calves = Number((hits.calves + cVal).toFixed(2)); logs.calves.push(`${DAY_FULL[dIdx]}: Running (${d.run.km || 0}k${runSuffix}) ➔ +${cVal}`);
              hits.quads = Number((hits.quads + qVal).toFixed(2)); logs.quads.push(`${DAY_FULL[dIdx]}: Running (${d.run.km || 0}k${runSuffix}) ➔ +${qVal}`);
              hits.hams = Number((hits.hams + qVal).toFixed(2)); logs.hams.push(`${DAY_FULL[dIdx]}: Running (${d.run.km || 0}k${runSuffix}) ➔ +${qVal}`);
            }

            // Escaneo de hábitos personalizados con estímulo muscular vinculado
            (state.customHabits || []).forEach(h => {
              if (!h || !Array.isArray(h.linkedMuscles) || h.linkedMuscles.length === 0) return;
              const dayVals = w.customHabitsData?.[h.id] || [];
              const ratio = getHabitDayCompletionRatio(h, dayVals[dIdx], dIdx);
              if (ratio > 0) {
                h.linkedMuscles.forEach(mId => {
                  if (hits[mId] !== undefined) {
                    hits[mId] += ratio;
                    const rTxt = ratio === 1 ? '+1' : `+${ratio.toFixed(1)}`;
                    logs[mId].push(`${DAY_FULL[dIdx]}: Hábito "${h.name}" ➔ ${rTxt}`);
                  }
                });
              }
            });
          });
        });

        // En alcance histórico, promediar semanalmente entre las semanas de la ventana rodante para evitar sobreestimulación
        if (scope !== 'week') {
          Object.keys(hits).forEach(mId => {
            hits[mId] = Number((hits[mId] / weeksCount).toFixed(1));
            logs[mId].unshift(`Frecuencia media: ${hits[mId]} ses/sem (en las últimas ${weeksCount} semanas)`);
          });
        }

        // Sumar ajustes manuales del usuario
        Object.entries(state.manualMuscleStimulus || {}).forEach(([mId, val]) => {
          if (hits[mId] !== undefined) {
            hits[mId] = Math.max(0, hits[mId] + val);
            if (val !== 0) logs[mId].push(`Ajuste manual del usuario: ${val > 0 ? `+${val}` : val}`);
          }
        });

        return { hits, logs };
      }

      function renderSvgAnatomy(options = {}) {
        const mode = options && options.mode === 'picker' ? 'picker' : 'heatmap';
        const isPicker = mode === 'picker';
        const primarySet = new Set(Array.isArray(options.primaryMuscles) ? options.primaryMuscles : []);
        const secondarySet = new Set(Array.isArray(options.secondaryMuscles) ? options.secondaryMuscles : []);
        const onClickExpr = typeof options.onClickExpr === 'string' ? options.onClickExpr : "app.inspectMuscle('__MUSCLE__')";
        const { hits } = isPicker ? { hits: {} } : getMuscleStimulusHits();

        // Colores del Mapa Muscular conectados dinámicamente a la Paleta Activa
        const inactiveFill = state.theme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : '#D6CFC2';
        const getColor = (mId) => {
          if (isPicker) {
            if (primarySet.has(mId)) return 'var(--theme-main)';
            if (secondarySet.has(mId)) return 'var(--theme-500)';
            return inactiveFill;
          }
          const val = hits[mId] || 0;
          if (val >= 3) return 'var(--theme-accent)'; // 3+ sesiones: Acento de contraste
          if (val >= 2) return 'var(--theme-700)';    // 2 sesiones: Tono profundo dominante
          if (val >= 1) return 'var(--theme-500)';    // 1 sesión: Tono medio
          return inactiveFill; // Inactivo: Contraste optimizado
        };

        const strokeColor = state.theme === 'dark' ? 'rgba(255, 255, 255, 0.28)' : '#6B6358';
        const bodyOutlineColor = state.theme === 'dark' ? '#334155' : '#A89E90';
        const bodyBackdropFill = state.theme === 'dark' ? 'rgba(30, 41, 59, 0.4)' : 'rgba(214, 204, 190, 0.45)';
        const headFill = state.theme === 'dark' ? '#334155' : '#B8ACA0';
        const sel = !isPicker ? state.ui?.selectedMuscle : null;
        const pAttr = (mId) => {
          const dispName = getMuscleDisplayName(mId);
          const safeDisp = dispName.replace(/'/g, "\\'");
          const clickCall = onClickExpr.replace(/__MUSCLE__/g, mId);
          if (isPicker) {
            const isPrim = primarySet.has(mId);
            const isSec = !isPrim && secondarySet.has(mId);
            const stateTxt = isPrim ? 'Principal (1.0×)' : (isSec ? 'Secundario (0.5×)' : 'Sin asignar');
            const opacityAttr = isSec ? 'fill-opacity="0.52"' : '';
            return `data-muscle="${mId}" tabindex="0" role="button" aria-label="${dispName}: ${stateTxt}" onclick="window.AnalyticsCharts.hideTooltip(); ${clickCall}" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.AnalyticsCharts.hideTooltip();${clickCall}}" onmouseenter="window.AnalyticsCharts.showTooltip(event, '<strong>${safeDisp}</strong> · ${stateTxt}')" onmouseleave="window.AnalyticsCharts.hideTooltip()" class="muscle-part cursor-pointer transition-opacity" fill="${getColor(mId)}" ${opacityAttr} stroke="${strokeColor}" stroke-width="${isPrim ? '1.6' : '1.15'}"`;
          }
          const hitVal = Number(hits[mId] || 0);
          const hitTxt = Number.isInteger(hitVal) ? hitVal : hitVal.toFixed(1);
          return `data-muscle="${mId}" tabindex="0" role="button" aria-label="${dispName}: ${hitTxt} estímulos" onclick="window.AnalyticsCharts.hideTooltip(); app.inspectMuscle('${mId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.AnalyticsCharts.hideTooltip();app.inspectMuscle('${mId}')}" onmouseenter="app.hoverMuscle('${mId}'); window.AnalyticsCharts.showTooltip(event, '<strong>${safeDisp}</strong> · ${hitTxt} estímulos')" onmouseleave="app.hoverMuscle(null); window.AnalyticsCharts.hideTooltip()" class="muscle-part ${sel === mId ? 'muscle-selected' : ''}" fill="${getColor(mId)}" stroke="${strokeColor}" stroke-width="1.2"`;
        };

        const cardPad = isPicker ? 'p-2 rounded-xl' : 'p-3 rounded-xl';
        const svgMaxH = isPicker ? 'max-h-48' : 'max-h-72';

        // Siluetas Anatómicas con auténtico OFFSET uniforme y armónico (~3.5px de margen continuo que sigue fielmente el perímetro muscular)
        const bodySilhouetteFront = `<path d="M60 4 C48 4 48 14 50 22 C49 25 43 31 38 33 C31 34 26 40 26 48 C25 56 27 62 25 70 C23 78 20 87 22 98 C24 107 27 109 30 109 C32 107 34 97 36 86 C37 77 39 67 40 60 C41 54 44 50 47 52 C46 60 45 72 47 84 C44 88 38 97 38 112 C38 126 39 140 40 154 C40 166 38 178 39 196 C40 206 44 209 48 209 C52 209 54 204 54 194 C55 178 57 150 58 138 C58 120 59 104 60 95 C61 104 62 120 62 138 C63 150 65 178 66 194 C66 204 68 209 72 209 C76 209 80 206 81 196 C82 178 80 166 80 154 C81 140 82 126 82 112 C82 97 76 88 73 84 C75 72 74 60 73 52 C76 50 79 54 80 60 C81 67 83 77 84 86 C86 97 88 107 90 109 C93 109 96 107 98 98 C100 87 97 78 95 70 C93 62 95 56 94 48 C94 40 89 34 82 33 C77 31 71 25 70 22 C72 14 72 4 60 4 Z" fill="${bodyBackdropFill}" stroke="${bodyOutlineColor}" stroke-width="1.2" stroke-dasharray="3 2" />`;

        const bodySilhouetteBack = `<path d="M60 4 C48 4 48 14 50 22 C49 25 43 31 38 33 C31 34 26 40 26 48 C25 56 27 62 25 70 C23 78 20 87 22 98 C24 107 27 109 30 109 C32 107 34 97 36 86 C37 77 39 67 40 60 C41 54 44 50 47 52 C46 60 45 72 47 84 C44 88 38 97 38 112 C38 126 39 140 40 154 C40 166 38 178 39 196 C40 206 44 209 48 209 C52 209 54 204 54 194 C55 178 57 150 58 138 C58 120 59 104 60 95 C61 104 62 120 62 138 C63 150 65 178 66 194 C66 204 68 209 72 209 C76 209 80 206 81 196 C82 178 80 166 80 154 C81 140 82 126 82 112 C82 97 76 88 73 84 C75 72 74 60 73 52 C76 50 79 54 80 60 C81 67 83 77 84 86 C86 97 88 107 90 109 C93 109 96 107 98 98 C100 87 97 78 95 70 C93 62 95 56 94 48 C94 40 89 34 82 33 C77 31 71 25 70 22 C72 14 72 4 60 4 Z" fill="${bodyBackdropFill}" stroke="${bodyOutlineColor}" stroke-width="1.2" stroke-dasharray="3 2" />`;

        // Silueta Frontal Anatómica
        const frontSvg = `
          <div class="${cardPad} bg-stone-50/90 dark:bg-slate-900/90 border border-stone-300 dark:border-slate-800 shadow-sm space-y-1.5 text-center">
            <div class="flex items-center justify-between border-b border-stone-200/90 dark:border-slate-800/80 pb-1 gap-1">
              <span class="text-[10px] uppercase font-bold text-stone-600 dark:text-slate-300 font-mono tracking-wider whitespace-nowrap">Frontal</span>
              <span class="text-[9px] font-mono text-stone-400 dark:text-slate-500 font-bold whitespace-nowrap">ANT-01</span>
            </div>
            <svg viewBox="0 0 120 250" class="w-full ${svgMaxH} mx-auto" onmouseleave="window.AnalyticsCharts.hideTooltip()">
              ${bodySilhouetteFront}
              <ellipse cx="60" cy="18" rx="10" ry="12" fill="${headFill}" stroke="${strokeColor}" stroke-width="1.2" />
              <!-- Trapecios Frontales / Cuello Esculpido -->
              <path ${pAttr('traps')} d="M54 26 C57 26 63 26 66 26 C69 31 73 34 75 37 L45 37 C47 34 51 31 54 26 Z" />
              <!-- Hombros / Deltoides Anatómicos Ajustados al Torso y Clavícula -->
              <path ${pAttr('delts')} d="M45 37 C39 37 34 42 32 48 C31 53 33 57 36 59 C38 55 41 49 43 43 C44 40 45 38 45 37 Z" />
              <path ${pAttr('delts')} d="M75 37 C81 37 86 42 88 48 C89 53 87 57 84 59 C82 55 79 49 77 43 C76 40 75 38 75 37 Z" />
              <!-- Pectorales (Naturalmente contenidos en el torso) -->
              <path ${pAttr('chest')} d="M45 39 L58 39 L57 56 C51 56 46 54 44 48 C43.5 44 44 41 45 39 Z" />
              <path ${pAttr('chest')} d="M75 39 L62 39 L63 56 C69 56 74 54 76 48 C76.5 44 76 41 75 39 Z" />
              <!-- Bíceps -->
              <path ${pAttr('biceps')} d="M31 56 C28 62 27 70 30 76 C33 76 35 70 36 62 Z" />
              <path ${pAttr('biceps')} d="M89 56 C92 62 93 70 90 76 C87 76 85 70 84 62 Z" />
              <!-- Antebrazos -->
              <path ${pAttr('forearms')} d="M29 78 C25 86 24 97 27 106 C29 106 32 98 33 88 Z" />
              <path ${pAttr('forearms')} d="M91 78 C95 86 96 97 93 106 C91 106 88 98 87 88 Z" />
              <!-- Abdomen -->
              <path ${pAttr('abs')} d="M50 58 L58 58 L58 66 L50 66 Z M62 58 L70 58 L70 66 L62 66 Z" />
              <path ${pAttr('abs')} d="M50 68 L58 68 L58 77 L50 77 Z M62 68 L70 68 L70 77 L62 77 Z" />
              <path ${pAttr('abs')} d="M51 79 L69 79 L65 92 L55 92 Z" />
              <!-- Oblicuos -->
              <path ${pAttr('obliques')} d="M43 56 C45 66 45 78 48 88 L44 86 C40 76 40 65 43 56 Z" />
              <path ${pAttr('obliques')} d="M77 56 C75 66 75 78 72 88 L76 86 C80 76 80 65 77 56 Z" />
              <!-- Cuádriceps y Arco Entrepierna Anatómico -->
              <path ${pAttr('quads')} d="M44 95 C40 108 39 125 43 140 C48 140 50 130 50 115 C50 102 48 96 44 95 Z" />
              <path ${pAttr('quads')} d="M51 97 C53 108 53 124 50 138 C55 138 56 122 55 106 C55 101 53 97 51 97 Z" />
              <path ${pAttr('quads')} d="M76 95 C80 108 81 125 77 140 C72 140 70 130 70 115 C70 102 72 96 76 95 Z" />
              <path ${pAttr('quads')} d="M69 97 C67 108 67 124 70 138 C65 138 64 122 65 106 C65 101 67 97 69 97 Z" />
              <!-- Gemelos / Tibial -->
              <path ${pAttr('calves')} d="M43 150 C40 162 41 180 44 195 C47 195 49 182 48 165 Z" />
              <path ${pAttr('calves')} d="M77 150 C80 162 79 180 76 195 C73 195 71 182 72 165 Z" />
            </svg>
          </div>
        `;

        // Silueta Posterior Anatómica
        const backSvg = `
          <div class="${cardPad} bg-stone-50/90 dark:bg-slate-900/90 border border-stone-300 dark:border-slate-800 shadow-sm space-y-1.5 text-center">
            <div class="flex items-center justify-between border-b border-stone-200/90 dark:border-slate-800/80 pb-1">
              <span class="text-[10px] uppercase font-bold text-stone-600 dark:text-slate-300 font-mono tracking-wider whitespace-nowrap">Posterior</span>
              <span class="text-[9px] font-mono text-stone-400 dark:text-slate-500 font-bold whitespace-nowrap">POST-02</span>
            </div>
            <svg viewBox="0 0 120 250" class="w-full ${svgMaxH} mx-auto" onmouseleave="window.AnalyticsCharts.hideTooltip()">
              ${bodySilhouetteBack}
              <ellipse cx="60" cy="18" rx="10" ry="12" fill="${headFill}" stroke="${strokeColor}" stroke-width="1.2" />
              <!-- Trapecio Cervical y Diamante Suave (Inserción C7 a T12) -->
              <path ${pAttr('traps')} d="M54 26 C57 26 63 26 66 26 C69 30 72 34 74 38 L60 54 L46 38 C48 34 51 30 54 26 Z" />
              <!-- Deltoides Posterior Anatómico Ajustado a Escápula y Trapecio -->
              <path ${pAttr('delts')} d="M46 38 C39 38 34 43 32 48 C31 53 34 57 37 57 C39 53 42 47 45 41 C45.5 39.5 45.8 38.5 46 38 Z" />
              <path ${pAttr('delts')} d="M74 38 C81 38 86 43 88 48 C89 53 86 57 83 57 C81 53 78 47 75 41 C74.5 39.5 74.2 38.5 74 38 Z" />
              <!-- Tríceps -->
              <path ${pAttr('triceps')} d="M30 55 C27 63 26 72 29 78 C32 78 34 72 35 63 Z" />
              <path ${pAttr('triceps')} d="M90 55 C93 63 94 72 91 78 C88 78 86 72 85 63 Z" />
              <!-- Antebrazos (Extensores de muñeca posteriores) -->
              <path ${pAttr('forearms')} d="M29 78 C25 86 24 97 27 106 C29 106 32 98 33 88 Z" />
              <path ${pAttr('forearms')} d="M91 78 C95 86 96 97 93 106 C91 106 88 98 87 88 Z" />
              <!-- Dorsal Ancho Orgánico en V (Fluye desde inserción escapular axilar L60 54) -->
              <path ${pAttr('lats')} d="M45 42 L60 54 L57 74 C50 72 46 66 44 54 C43.5 49 44.2 45 45 42 Z" />
              <path ${pAttr('lats')} d="M75 42 L60 54 L63 74 C70 72 74 66 76 54 C76.5 49 75.8 45 75 42 Z" />
              <!-- Lumbar -->
              <path ${pAttr('lower_back')} d="M50 75 L70 75 L67 88 L53 88 Z" />
              <!-- Glúteos y Curvatura de Pierna Superior -->
              <path ${pAttr('glutes')} d="M43 90 C43 103 48 112 58 112 L59 90 Z" />
              <path ${pAttr('glutes')} d="M77 90 C77 103 72 112 62 112 L61 90 Z" />
              <!-- Isquiotibiales con Arco Interior Fluido -->
              <path ${pAttr('hams')} d="M43 115 C41 127 41 140 45 148 C49 148 53 135 54 120 C54 116 53 115 52 115 Z" />
              <path ${pAttr('hams')} d="M77 115 C79 127 79 140 75 148 C71 148 67 135 66 120 C66 116 67 115 68 115 Z" />
              <!-- Gemelos Posteriores -->
              <path ${pAttr('calves')} d="M42 152 C39 164 41 178 45 190 C49 190 51 175 49 160 Z" />
              <path ${pAttr('calves')} d="M78 152 C81 164 79 178 75 190 C71 190 69 175 71 160 Z" />
            </svg>
          </div>
        `;

        return frontSvg + backSvg;
      }

      function renderEvolutionLineChart(metric) {
        const weeks = Object.values(state.weeks).sort((a, b) => a.weekNum - b.weekNum);
        if (weeks.length === 0) return `<span class="text-xs text-slate-400">Sin datos históricos.</span>`;

        let isHabitMetric = false;
        let customHabitObj = null;

        if (metric.startsWith('habit_')) {
          isHabitMetric = true;
          const hId = metric.replace('habit_', '');
          customHabitObj = (state.customHabits || []).find(h => h.id === hId);
        }

        // Extracción de meta histórica propia e inmutable para cada semana
        function getWeekTarget(w) {
          if (!w) return 100;
          if (isHabitMetric && customHabitObj) {
            const hSnap = (w.customHabitsGoals && w.customHabitsGoals[customHabitObj.id]) || customHabitObj;
            if (customHabitObj.type === 'max_limit') return Number(hSnap.targetDaily) || 1;
            if (customHabitObj.type === 'min_accum') return Number(hSnap.targetWeekly) || 10;
            if (customHabitObj.type === 'binary_check') return Number(hSnap.targetWeeklyDays) || 7;
            if (customHabitObj.type === 'target_range') return Number(hSnap.targetCenter) || 8;
          } else if (metric === 'score') {
            return (w.goals && w.goals.scoreTarget) || 85;
          } else if (metric === 'study') {
            return (w.studyHoursPlan || []).reduce((a, b) => a + Number(b), 0) || (w.goals && w.goals.studyHours) || 15;
          } else if (metric === 'gym') {
            return (w.goals && Number(w.goals.gymSessions)) || 4;
          } else if (metric === 'km') {
            return (w.goals && w.goals.runKm) || 15;
          } else if (metric === 'spend') {
            return Number(w.budgetLimit) || 60;
          } else if (metric === 'prot') {
            return (w.goals && w.goals.nutri && Number(w.goals.nutri.prot)) || 150;
          }
          return 85;
        }

        const weekTargets = weeks.map(w => getWeekTarget(w));

        const dataPoints = weeks.map(w => {
          const m = calculateWeekMetrics(w);
          if (isHabitMetric && customHabitObj) {
            const hId = customHabitObj.id;
            const hData = (w.customHabitsData && w.customHabitsData[hId]) || [];
            if (customHabitObj.type === 'max_limit') {
              const nums = hData.filter(v => v !== null && !isNaN(v)).map(Number);
              return nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
            } else if (customHabitObj.type === 'min_accum') {
              return hData.reduce((acc, v) => acc + (Number(v) || 0), 0);
            } else if (customHabitObj.type === 'binary_check') {
              return hData.reduce((acc, v, idx) => acc + (typeof getHabitDayCompletionRatio === 'function' ? getHabitDayCompletionRatio(customHabitObj, v, idx) : (v ? 1 : 0)), 0);
            } else if (customHabitObj.type === 'target_range') {
              const c = Number(customHabitObj.targetCenter) || 0;
              const mg = Number(customHabitObj.targetMargin) || 0;
              return hData.filter(v => v !== null && !isNaN(v) && Number(v) >= (c - mg) && Number(v) <= (c + mg)).length;
            }
          }
          if (metric === 'score') return m.score;
          if (metric === 'study') return m.studyReal;
          if (metric === 'gym') return Number(m.gymReal) || 0;
          if (metric === 'km') return m.runKmReal;
          if (metric === 'spend') return m.spent;
          if (metric === 'prot') {
            const protNums = (w.days || []).filter(d => d && d.nutritionProt != null && Number(d.nutritionProt) > 0).map(d => Number(d.nutritionProt));
            return protNums.length > 0 ? Math.round(protNums.reduce((a, b) => a + b, 0) / protNums.length) : 0;
          }
          return m.score;
        });

        const width = 600, height = 150, pad = 25;
        const maxVal = Math.max(...dataPoints, ...weekTargets, metric === 'score' ? 100 : 5);
        const minVal = 0;

        const isSingleWeek = dataPoints.length === 1;
        const points = dataPoints.map((val, idx) => {
          const wTarget = weekTargets[idx];
          // Evaluar si cumple meta según tipo de métrica respecto a la meta inmutable de esa semana
          let isMet = false;
          if (metric === 'spend') {
            isMet = val <= wTarget; // En gasto, menos o igual es éxito
          } else if (isHabitMetric && customHabitObj && customHabitObj.type === 'max_limit') {
            isMet = val <= wTarget; // En límites de tiempo/pantalla, menos o igual es éxito
          } else {
            isMet = val >= wTarget; // En estudio, km, score y metas acumulativas, llegar o superar es éxito
          }

          return {
            x: isSingleWeek ? (width / 2) : pad + (idx / Math.max(1, dataPoints.length - 1)) * (width - pad * 2),
            y: height - pad - ((val - minVal) / (maxVal - minVal || 1)) * (height - pad * 2),
            val,
            isMet,
            wTarget,
            label: `S${weeks[idx].weekNum}`
          };
        });

        const isDark = (typeof state !== 'undefined' && state?.theme) ? (state.theme === 'dark') : document.documentElement.classList.contains('dark');
        const palKey = ACCENT_PALETTES[state?.themePalette || 'blue_red'] ? state.themePalette : 'blue_red';
        const pal = ACCENT_PALETTES[palKey] || ACCENT_PALETTES.blue_red;
        const colors = isDark ? pal.dark : pal.light;

        const textColor = isDark ? '#F1F5F9' : '#1C1917';
        const textMuted = isDark ? '#94A3B8' : '#78716C';
        const baseGridColor = isDark ? 'rgba(148, 163, 184, 0.2)' : 'rgba(120, 113, 108, 0.25)';
        const successPointColor = colors.theme700 || 'var(--theme-700)';
        const failPointColor = colors.accent || 'var(--theme-accent)';
        const targetLineColor = 'var(--theme-warning)';

        // Trazado escalonado (stepped line) para la meta independiente de cada semana
        let targetPathD = '';
        const allTargetsEqual = weekTargets.every(t => t === weekTargets[0]);
        const getTargetY = (t) => height - pad - ((t - minVal) / (maxVal - minVal || 1)) * (height - pad * 2);
        if (isSingleWeek || allTargetsEqual) {
          const tY = getTargetY(weekTargets[0]);
          targetPathD = `M ${pad} ${tY} L ${width - pad} ${tY}`;
        } else {
          const firstTY = getTargetY(weekTargets[0]);
          targetPathD = `M ${pad} ${firstTY} L ${points[0].x} ${firstTY}`;
          for (let i = 0; i < points.length - 1; i++) {
            const curTY = getTargetY(weekTargets[i]);
            const nextTY = getTargetY(weekTargets[i + 1]);
            const midX = (points[i].x + points[i + 1].x) / 2;
            targetPathD += ` L ${midX} ${curTY} L ${midX} ${nextTY} L ${points[i + 1].x} ${nextTY}`;
          }
          const lastTY = getTargetY(weekTargets[weekTargets.length - 1]);
          targetPathD += ` L ${width - pad} ${lastTY}`;
        }
        const curTarget = weekTargets[weekTargets.length - 1];
        const lastTargetY = getTargetY(curTarget);
        const isIntMetric = metric === 'score' || metric === 'gym' || metric === 'prot';
        const fmtEvolVal = (v) => metric === 'study' && typeof formatHoursToHMin === 'function'
          ? formatHoursToHMin(v)
          : v.toFixed(isIntMetric ? 0 : 1);
        const metaLabelText = allTargetsEqual
          ? `Meta: ${fmtEvolVal(curTarget)}`
          : `Meta act.: ${fmtEvolVal(curTarget)}`;

        // Trazado de segmentos coloreados: cada tramo hacia un punto refleja el estado de la semana destino
        let segmentsHtml = '';
        if (!isSingleWeek) {
          for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];
            // Si la semana de llegada no cumplió meta, la línea hacia ella se dibuja en color de aviso (rojo/acento)
            const segColor = p2.isMet ? successPointColor : failPointColor;
            const isDashed = !p2.isMet;
            segmentsHtml += `
              <line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${segColor}" stroke-width="3" stroke-linecap="round" ${isDashed ? 'stroke-dasharray="6 3"' : ''} />
            `;
          }
        }

        return `
          <svg viewBox="0 0 ${width} ${height}" class="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
            <!-- Guías horizontales de fondo -->
            <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="${baseGridColor}" stroke-width="1.2" />
            <line x1="${pad}" y1="${pad}" x2="${width - pad}" y2="${pad}" stroke="${baseGridColor}" stroke-width="1" stroke-dasharray="2 4" opacity="0.4" />
            
            <!-- Línea de Meta (Target) escalonada punteada de referencia -->
            <path d="${targetPathD}" stroke="${targetLineColor}" stroke-width="1.5" stroke-dasharray="4 4" fill="none" opacity="0.85" />
            <text x="${width - pad}" y="${Math.max(12, lastTargetY - 4)}" text-anchor="end" font-size="9" font-weight="700" fill="${targetLineColor}" font-family="JetBrains Mono, monospace">${metaLabelText}</text>

            <!-- Trazos de línea continua o de aviso según meta -->
            ${segmentsHtml}

            ${points.map((p, idx) => {
              const ptFill = p.isMet ? successPointColor : failPointColor;
              const ptStroke = p.isMet ? (isDark ? '#0F172A' : '#FFFFFF') : 'var(--color-panel)';
              const valColor = p.isMet ? textColor : failPointColor;
              const wkNum = weeks[idx].weekNum;
              const statusTxt = p.isMet ? 'Meta cumplida' : 'Por debajo de meta';
              const tipHtml = `<strong>${p.label}</strong> · ${fmtEvolVal(p.val)}<br><span class='opacity-80'>Meta: ${fmtEvolVal(p.wTarget)} · ${statusTxt}</span><br><span class='text-[9px] opacity-65'>Clic para ir a ${p.label}</span>`;
              return `
                <g class="cc-chart-point cursor-pointer transition-transform" tabindex="0" role="button" aria-label="${p.label}: ${fmtEvolVal(p.val)} (${statusTxt})"
                  onmouseenter="window.AnalyticsCharts.showTooltip(event, &quot;${tipHtml.replace(/"/g, '&quot;')}&quot;)"
                  onmouseleave="window.AnalyticsCharts.hideTooltip()"
                  onclick="window.AnalyticsCharts.selectEvolutionWeek(${wkNum})"
                  onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();window.AnalyticsCharts.selectEvolutionWeek(${wkNum})}">
                  <circle cx="${p.x}" cy="${p.y}" r="14" fill="transparent" />
                  ${!p.isMet ? `<circle cx="${p.x}" cy="${p.y}" r="9" fill="${failPointColor}" opacity="0.22" class="animate-pulse" />` : ''}
                  <circle cx="${p.x}" cy="${p.y}" r="${isSingleWeek ? 6.5 : 5.5}" fill="${ptFill}" stroke="${ptStroke}" stroke-width="2" />
                  <text x="${p.x}" y="${p.y - (isSingleWeek ? 12 : 9)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${valColor}" font-family="JetBrains Mono, monospace">${fmtEvolVal(p.val)}</text>
                  <text x="${p.x}" y="${height - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="${textMuted}" font-family="JetBrains Mono, monospace">${p.label}</text>
                </g>
              `;
            }).join('')}
          </svg>
        `;
      }


      function getCategoryColor(cat) {
        const palKey = ACCENT_PALETTES[state?.themePalette || 'blue_red'] ? state.themePalette : 'blue_red';
        const pal = ACCENT_PALETTES[palKey] || ACCENT_PALETTES.blue_red;
        const isDark = (typeof state !== 'undefined' && state?.theme) ? (state.theme === 'dark') : document.documentElement.classList.contains('dark');
        const colors = isDark ? pal.dark : pal.light;

        // Alternancia de contraste alto: primario profundo, acento vivo, primario suave/medio, acento oscuro, neutro
        const palette = [
          colors.theme700,
          colors.accent,
          colors.theme500,
          colors.accentHover,
          colors.theme900
        ];
        if (!cat) return palette[0];
        let hash = 0;
        for (let i = 0; i < cat.length; i++) {
          hash = cat.charCodeAt(i) + ((hash << 5) - hash);
        }
        return palette[Math.abs(hash) % palette.length];
      }

      // RENDER GRÁFICA DE GASTOS DIARIOS POR CATEGORÍA
      function renderDailyExpenseChart(w, totalSpend) {
        if (!w) w = getActiveWeek();
        const normCat = (raw) => {
          const clean = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(raw) : String(raw || '').trim();
          return clean || 'Otros';
        };
        const allWeekExps = Array.isArray(w.expenses) ? w.expenses : [];
        const spentInLimit = allWeekExps.filter(e => e && !e.excludeFromWeeklyLimit).reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        const spentExcluded = allWeekExps.filter(e => e && e.excludeFromWeeklyLimit).reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        if (totalSpend === undefined) {
          totalSpend = spentInLimit + spentExcluded;
        }
        const dateRange = getWeekDateRange(w.weekNum);
        const todayIdx = (new Date().getDay() + 6) % 7;
        
        // Datos por día (0 = LUN ... 6 = DOM)
        const daysData = [0, 1, 2, 3, 4, 5, 6].map(dIdx => {
          const dayExpenses = allWeekExps.filter(e => Number(e.dayIndex) === dIdx);
          const dayTotal = dayExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
          
          const catMap = {};
          dayExpenses.forEach(e => {
            const cat = normCat(e.category);
            if (!catMap[cat]) catMap[cat] = { cat, sum: 0, count: 0, items: [] };
            catMap[cat].sum += Number(e.amount);
            catMap[cat].count++;
            catMap[cat].items.push(e);
          });
          const catSegments = Object.values(catMap).sort((a, b) => b.sum - a.sum);

          return {
            dIdx,
            name: DAYS[dIdx],
            fullName: DAY_FULL[dIdx],
            dateNum: dateRange.daysDates ? dateRange.daysDates[dIdx] : null,
            dayTotal,
            expenses: dayExpenses,
            catSegments
          };
        });

        // Insignias Pico, Media y Tope Semanal adaptadas a la paleta activa
        const peakDay = [...daysData].sort((a, b) => b.dayTotal - a.dayTotal)[0];
        const peakEl = document.getElementById('tab3DailyPeakBadge');
        if (peakEl) {
          peakEl.textContent = peakDay && peakDay.dayTotal > 0 ? `Pico: ${peakDay.name} (${peakDay.dayTotal.toFixed(2)}€)` : `Pico: 0.00€`;
          peakEl.className = 'px-2.5 py-1 rounded-xl bg-theme-accent-soft border border-theme-accent text-theme-accent font-mono font-bold text-[11px]';
        }
        const avgEl = document.getElementById('tab3DailyAvgBadge');
        if (avgEl) {
          avgEl.textContent = `Media: ${(totalSpend / 7).toFixed(2)}€/d`;
          avgEl.className = 'px-2.5 py-1 rounded-xl bg-theme-soft border border-theme text-theme-main font-mono font-bold text-[11px]';
        }
        const budgetEl = document.getElementById('tab3DailyBudgetBadge');
        if (budgetEl) {
          const wTop = Number(w.budgetLimit) || 60;
          const pct = Math.round((spentInLimit / wTop) * 100);
          const exclNote = spentExcluded > 0 ? ` (+${spentExcluded.toFixed(2)}€ punt.)` : '';
          budgetEl.textContent = `Tope: ${spentInLimit.toFixed(2)} / ${wTop}€ (${pct}%)${exclNote}`;
          if (pct >= 80) {
            budgetEl.className = 'px-2.5 py-1 rounded-xl bg-theme-accent-soft border border-theme-accent font-mono font-bold text-theme-accent text-[11px]';
          } else {
            budgetEl.className = 'px-2.5 py-1 rounded-xl bg-theme-soft border border-theme font-mono font-bold text-theme-main text-[11px]';
          }
        }

        // Leyenda de Categorías de toda la semana
        const weekCatMap = {};
        allWeekExps.forEach(e => {
          const cat = normCat(e.category);
          if (!weekCatMap[cat]) weekCatMap[cat] = { cat, sum: 0, count: 0 };
          weekCatMap[cat].sum += Number(e.amount);
          weekCatMap[cat].count++;
        });
        const sortedWeekCats = Object.values(weekCatMap).sort((a, b) => b.sum - a.sum);
        const legendContainer = document.getElementById('tab3DailyCategoryLegend');
        if (legendContainer) {
          if (sortedWeekCats.length === 0) {
            legendContainer.innerHTML = `<span class="text-stone-400 dark:text-slate-500 text-xs italic">No hay gastos registrados en esta semana todavía.</span>`;
          } else {
            legendContainer.innerHTML = sortedWeekCats.map(c => {
              const color = getCategoryColor(c.cat);
              const pct = totalSpend > 0 ? (c.sum / totalSpend) * 100 : 0;
              const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(c.cat, 'w-3 h-3 text-theme-main') : '';
              return `
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 shadow-sm text-xs">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style="background-color: ${color}"></span>
                  ${catSvg}
                  <span class="font-bold text-stone-800 dark:text-slate-100">${escapeHtml(c.cat)}</span>
                  <span class="font-mono font-extrabold text-theme-accent ml-1">${c.sum.toFixed(2)} €</span>
                  <span class="text-[10px] text-stone-500 dark:text-slate-400">(${pct.toFixed(0)}%)</span>
                </div>
              `;
            }).join('');
          }
        }

        // Gráfico SVG de Barras Apiladas con Acabado Fintech
        const maxSpend = Math.max(...daysData.map(d => d.dayTotal), 10);
        let selectedIdx = state.ui.selectedExpenseChartDayIndex;
        if (selectedIdx === undefined || selectedIdx === null || selectedIdx < 0 || selectedIdx > 6) {
          selectedIdx = todayIdx;
          state.ui.selectedExpenseChartDayIndex = selectedIdx;
        }

        const svgW = 700;
        const svgH = 225;
        const chartTop = 36;
        const baseline = 175;
        const chartH = baseline - chartTop; // 139

        let svgHtml = `<svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-auto select-none" xmlns="http://www.w3.org/2000/svg">`;
        svgHtml += `<defs>`;
        // Clip paths individuales con esquinas redondeadas pill rx="8"
        daysData.forEach((d, i) => {
          const totalBarH = Math.max(10, (d.dayTotal / maxSpend) * chartH);
          const barW = 50;
          const xCenter = 62 + i * 94;
          const xBar = xCenter - (barW / 2);
          const barY = baseline - totalBarH;
          svgHtml += `
            <clipPath id="chart-bar-clip-${i}">
              <rect x="${xBar}" y="${barY}" width="${barW}" height="${totalBarH}" rx="8" />
            </clipPath>
          `;
        });
        svgHtml += `</defs>`;

        // Líneas guía horizontales elegantes
        [0.25, 0.5, 0.75, 1.0].forEach(ratio => {
          const y = baseline - (ratio * chartH);
          const val = (ratio * maxSpend).toFixed(0);
          svgHtml += `
            <line x1="28" y1="${y}" x2="${svgW - 15}" y2="${y}" stroke="currentColor" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.12" />
            <text x="25" y="${y + 3}" text-anchor="end" font-size="9" font-family="monospace" fill="currentColor" opacity="0.45">${val}€</text>
          `;
        });
        svgHtml += `<line x1="28" y1="${baseline}" x2="${svgW - 15}" y2="${baseline}" stroke="currentColor" stroke-width="1.2" opacity="0.25" />`;

        // Columnas por día
        const barW = 50;
        daysData.forEach((d, i) => {
          const xCenter = 62 + i * 94;
          const xBar = xCenter - (barW / 2);
          const isSelected = (i === selectedIdx);
          const isToday = (i === todayIdx);

          // Fondo de selección activa
          if (isSelected) {
            svgHtml += `
              <rect x="${xCenter - 43}" y="10" width="86" height="206" rx="14" fill="var(--theme-100)" stroke="var(--theme-700)" stroke-width="1.6" />
            `;
          }

          // Pista trasera de la columna (Track Background estilo Fintech)
          svgHtml += `
            <rect x="${xBar}" y="${chartTop}" width="${barW}" height="${chartH}" rx="10" fill="currentColor" opacity="0.05" />
          `;

          // Borde distintivo para HOY
          if (isToday && !isSelected) {
            svgHtml += `
              <rect x="${xBar - 3}" y="${chartTop - 3}" width="${barW + 6}" height="${chartH + 6}" rx="12" fill="none" stroke="var(--theme-accent)" stroke-width="1.2" stroke-dasharray="3 2" opacity="0.75" />
            `;
          }

          // Etiqueta superior de importe total del día
          const totalFill = d.dayTotal > 0 ? (isSelected ? 'var(--theme-700)' : 'currentColor') : 'currentColor';
          const totalOpacity = d.dayTotal > 0 ? (isSelected ? '1' : '0.85') : '0.35';
          svgHtml += `
            <text x="${xCenter}" y="26" text-anchor="middle" font-size="11" font-weight="bold" font-family="monospace" fill="${totalFill}" opacity="${totalOpacity}">
              ${d.dayTotal > 0 ? d.dayTotal.toFixed(2) + '€' : '0€'}
            </text>
          `;

          // Barra apilada con esquinas pill redondeadas o indicador sutil de día sin gastos
          if (d.dayTotal === 0) {
            svgHtml += `
              <circle cx="${xCenter}" cy="${baseline - 10}" r="3.5" fill="currentColor" opacity="0.2" />
            `;
          } else {
            const totalBarH = Math.max(10, (d.dayTotal / maxSpend) * chartH);
            let currentY = baseline;
            const barStroke = state.theme === 'dark' ? '#0F172A' : '#FBF9F5';
            svgHtml += `<g clip-path="url(#chart-bar-clip-${i})">`;
            d.catSegments.forEach((seg) => {
              const segH = Math.max(2, (seg.sum / d.dayTotal) * totalBarH);
              const segY = currentY - segH;
              currentY = segY;
              const color = getCategoryColor(seg.cat);
              svgHtml += `
                <rect x="${xBar}" y="${segY}" width="${barW}" height="${segH}" fill="${color}" stroke="${barStroke}" stroke-width="1.5" opacity="${isSelected ? '1' : '0.94'}" class="transition-all hover:opacity-100 cursor-pointer">
                  <title>${d.fullName}: ${seg.cat} - ${seg.sum.toFixed(2)}€ (${((seg.sum/d.dayTotal)*100).toFixed(0)}%)</title>
                </rect>
              `;
            });
            svgHtml += `</g>`;
          }

          // Etiquetas de día en la base
          const dayNameColor = isSelected ? 'var(--theme-700)' : (isToday ? 'var(--theme-accent)' : 'currentColor');
          const dayNameWeight = (isSelected || isToday) ? 'bold' : 'normal';
          const dayNameOpacity = (isSelected || isToday) ? '1' : '0.65';
          const dateStr = d.dateNum ? ` ${d.dateNum}` : '';
          svgHtml += `
            <text x="${xCenter}" y="196" text-anchor="middle" font-size="11" font-weight="${dayNameWeight}" fill="${dayNameColor}" opacity="${dayNameOpacity}">
              ${d.name}${dateStr}
            </text>
          `;

          if (isToday) {
            svgHtml += `
              <g>
                <circle cx="${xCenter}" cy="208" r="3" fill="var(--theme-accent)" />
                <circle cx="${xCenter}" cy="208" r="5" fill="none" stroke="var(--theme-accent)" stroke-width="0.8" opacity="0.6" />
              </g>
            `;
          }

          // Zona interactiva de clic para la columna completa
          const dayTip = `<strong>${escapeHtml(d.fullName)}${dateStr}</strong> · ${d.dayTotal.toFixed(2)} €<br><span class='opacity-80'>${d.expenses.length} movimiento(s) · Clic para ver desglose</span>`;
          svgHtml += `
            <rect x="${xCenter - 43}" y="10" width="86" height="206" rx="14" fill="transparent" class="cc-chart-bar cursor-pointer"
              onmouseenter="window.AnalyticsCharts.showTooltip(event, &quot;${dayTip.replace(/"/g, '&quot;')}&quot;)"
              onmouseleave="window.AnalyticsCharts.hideTooltip()"
              onclick="app.selectExpenseChartDay(${i})">
            </rect>
          `;
        });

        svgHtml += `</svg>`;

        const chartContainer = document.getElementById('tab3DailyChartSvgContainer');
        if (chartContainer) {
          chartContainer.innerHTML = svgHtml;
        }

        // Render Inspector / Detalle del Día
        const detailContainer = document.getElementById('tab3DailyDayDetailBox');
        if (detailContainer) {
          const selectedDay = daysData[selectedIdx] || daysData[0];
          const isSelectedToday = (selectedDay.dIdx === todayIdx);
          const dateDisplay = selectedDay.dateNum ? `(${selectedDay.dateNum})` : '';

          let detailHtml = `
            <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <div class="flex items-center gap-2">
                <span class="text-sm font-extrabold flex items-center gap-1.5">
                  <svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span>${selectedDay.fullName} ${dateDisplay}</span>
                </span>
                ${isSelectedToday ? '<span class="px-2 py-0.5 rounded-full bg-theme-accent-soft border border-theme-accent text-theme-accent font-bold text-[10px]">HOY</span>' : ''}
              </div>
              <div class="flex items-center gap-2">
                <span class="text-xs text-stone-500 dark:text-slate-400">Total Día:</span>
                <span class="font-mono font-extrabold text-sm ${selectedDay.dayTotal > 0 ? 'text-theme-accent' : 'text-theme-main'}">${selectedDay.dayTotal.toFixed(2)} €</span>
              </div>
            </div>
          `;

          if (selectedDay.expenses.length === 0) {
            detailHtml += `
              <div class="py-3 text-center text-stone-500 dark:text-slate-400 font-medium text-xs flex items-center justify-center gap-2">
                <svg class="w-3.5 h-3.5 text-theme-positive" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Sin gastos registrados este día. (0.00 €)</span>
              </div>
            `;
          } else {
            detailHtml += `
              <div class="space-y-1.5 pt-1">
                <span class="font-bold text-[11px] block text-stone-700 dark:text-slate-300">Gasto por Categorías en ${selectedDay.fullName}:</span>
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  ${selectedDay.catSegments.map(seg => {
                    const color = getCategoryColor(seg.cat);
                    const pct = (seg.sum / selectedDay.dayTotal) * 100;
                    return `
                      <div class="p-2 rounded-xl subpanel-bg border space-y-1 shadow-sm">
                        <div class="flex items-center justify-between text-[11px]">
                          <div class="flex items-center gap-1.5 truncate">
                            <span class="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style="background-color: ${color}"></span>
                            <span class="font-bold truncate text-stone-800 dark:text-slate-200">${escapeHtml(seg.cat)}</span>
                          </div>
                          <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono">${pct.toFixed(0)}%</span>
                        </div>
                        <div class="text-xs font-mono font-extrabold" style="color: ${color}">${seg.sum.toFixed(2)} €</div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>

              <!-- Listado de compras individuales de este día -->
              <div class="pt-2 border-t space-y-1.5">
                <span class="font-bold text-[11px] block text-stone-700 dark:text-slate-300">Compras registradas (${selectedDay.expenses.length}):</span>
                <div class="space-y-1 max-h-44 overflow-y-auto pr-1">
                  ${selectedDay.expenses.map(e => {
                    const cleanCat = normCat(e.category);
                    const color = getCategoryColor(cleanCat);
                    return `
                      <div class="p-2 rounded-xl subpanel-bg border flex items-center justify-between gap-2 text-xs hover:border-theme transition">
                        <div class="flex items-center gap-2 min-w-0 truncate">
                          <span class="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style="background-color: ${color}"></span>
                          <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(e.concept)}</span>
                          <span class="text-[10px] text-stone-500 dark:text-slate-400 truncate">(${escapeHtml(cleanCat)})</span>
                          ${e.excludeFromWeeklyLimit ? '<span class="px-1.5 py-0.2 rounded font-mono text-[9px] font-bold bg-theme-accent-soft text-theme-accent shrink-0">Fuera límite</span>' : ''}
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                          <span class="font-mono font-extrabold text-theme-main">${Number(e.amount).toFixed(2)} €</span>
                          <button onclick="app.openEditExpenseModal('${e.id}')" class="text-stone-600 dark:text-slate-300 hover:text-theme-main p-1 transition" title="Editar gasto">
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button onclick="app.deleteExpense('${e.id}')" class="text-stone-600 dark:text-slate-300 hover:text-theme-negative font-bold px-1" title="Eliminar gasto">✕</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }

          detailContainer.innerHTML = detailHtml;
        }
      }

      // EXPLORADOR FINANCIERO MULTI-HORIZONTE (Hoy / Semana / Mes / Año)
      function renderFinanceTimeExplorer(w, totalSpend) {
        const horizon = (state.ui && ['today', 'week', 'month', 'year'].includes(state.ui.financeHorizon)) ? state.ui.financeHorizon : 'week';
        const offset = (state.ui && typeof state.ui.financePeriodOffset === 'number') ? state.ui.financePeriodOffset : 0;

        document.querySelectorAll('.tab3-horizon-btn').forEach(btn => {
          const isAct = btn.getAttribute('data-horizon') === horizon;
          btn.className = isAct
            ? 'tab3-horizon-btn px-2.5 py-1 rounded-lg bg-theme-main text-white shadow-xs transition cursor-pointer'
            : 'tab3-horizon-btn px-2.5 py-1 rounded-lg text-stone-600 dark:text-slate-300 hover:bg-theme-soft transition cursor-pointer';
        });

        if (typeof computePeriodFinanceBreakdown !== 'function') {
          return renderDailyExpenseChart(w, totalSpend);
        }

        const summary = computePeriodFinanceBreakdown(state, horizon, offset);
        const periodLabelEl = document.getElementById('tab3PeriodLabelDisplay');
        if (periodLabelEl) periodLabelEl.textContent = summary.label;
        const subtitleEl = document.getElementById('tab3HorizonSubtitle');
        if (subtitleEl) subtitleEl.textContent = summary.sublabel;

        const deltaEl = document.getElementById('tab3PeriodDeltaBadge');
        if (deltaEl) {
          if (summary.deltaVariablePct === null) {
            deltaEl.textContent = 'Sin periodo previo';
            deltaEl.className = 'px-2.5 py-1 rounded-xl subpanel-bg border font-mono text-[10.5px] font-bold text-stone-500 dark:text-slate-400';
          } else {
            const sign = summary.deltaVariablePct > 0 ? '+' : '';
            const isUp = summary.deltaVariablePct > 0;
            deltaEl.textContent = `${sign}${summary.deltaVariablePct}% vs anterior`;
            deltaEl.className = `px-2.5 py-1 rounded-xl border font-mono text-[10.5px] font-bold ${isUp ? 'bg-theme-warning-soft border-theme-warning/40 text-theme-warning' : 'bg-theme-positive-soft border-theme-positive/40 text-theme-positive'}`;
          }
        }

        const cardsEl = document.getElementById('tab3PeriodSummaryCards');
        if (cardsEl) {
          const t = summary.totals;
          const savCls = t.netSavings >= 0 ? 'text-theme-positive' : 'text-theme-negative';
          const fixedTitle = horizon === 'today' ? 'Ritmo/Día Rec.' : 'Fijos Cargados';
          const fixedVal = horizon === 'today' ? summary.periodBudgetLimit : t.fixed;
          cardsEl.innerHTML = `
            <div class="p-2 rounded-xl subpanel-bg border">
              <span class="text-[9.5px] uppercase font-bold text-stone-500 dark:text-slate-400 block">Generales</span>
              <div class="font-mono font-extrabold text-sm text-theme-main">${t.regular.toFixed(2)} €</div>
            </div>
            <div class="p-2 rounded-xl subpanel-bg border">
              <span class="text-[9.5px] uppercase font-bold text-stone-500 dark:text-slate-400 block">Puntuales</span>
              <div class="font-mono font-extrabold text-sm text-theme-accent">${t.punctual.toFixed(2)} €</div>
            </div>
            <div class="p-2 rounded-xl subpanel-bg border">
              <span class="text-[9.5px] uppercase font-bold text-stone-500 dark:text-slate-400 block">${fixedTitle}</span>
              <div class="font-mono font-extrabold text-sm text-stone-800 dark:text-slate-200">${fixedVal.toFixed(2)} €</div>
            </div>
            <div class="p-2 rounded-xl subpanel-bg border">
              <span class="text-[9.5px] uppercase font-bold text-stone-500 dark:text-slate-400 block">Ahorro Neto</span>
              <div class="font-mono font-extrabold text-sm ${savCls}">${t.netSavings >= 0 ? '+' : ''}${t.netSavings.toFixed(2)} €</div>
            </div>
          `;
        }

        const chartSvgBox = document.getElementById('tab3DailyChartSvgContainer');
        const seriesLegendBox = document.getElementById('tab3HorizonSeriesLegend');
        if (chartSvgBox) {
          chartSvgBox.className = (horizon === 'week' || horizon === 'year') ? 'min-w-[440px] sm:min-w-0 w-full' : 'w-full';
        }
        if (seriesLegendBox) {
          seriesLegendBox.classList.toggle('hidden', horizon === 'today' || horizon === 'week');
          seriesLegendBox.classList.toggle('flex', horizon === 'month' || horizon === 'year');
        }

        if (horizon === 'week') {
          const wkObj = (state.weeks && summary.targetWeekNum && state.weeks[summary.targetWeekNum]) ? state.weeks[summary.targetWeekNum] : (w || getActiveWeek());
          renderDailyExpenseChart(wkObj);
          return;
        }

        // Render badges y leyenda para Hoy / Mes / Año
        const peakEl = document.getElementById('tab3DailyPeakBadge');
        const avgEl = document.getElementById('tab3DailyAvgBadge');
        const budgetEl = document.getElementById('tab3DailyBudgetBadge');
        const legendEl = document.getElementById('tab3DailyCategoryLegend');
        const chartEl = document.getElementById('tab3DailyChartSvgContainer');
        const detailEl = document.getElementById('tab3DailyDayDetailBox');

        if (legendEl) {
          if (summary.totals.categories.length === 0) {
            legendEl.innerHTML = `<span class="text-stone-500 dark:text-slate-400 text-xs italic">Sin gastos variables registrados en este periodo.</span>`;
          } else {
            const totalVar = summary.totals.variableTotal || 1;
            legendEl.innerHTML = summary.totals.categories.slice(0, 8).map(c => {
              const color = getCategoryColor(c.cat);
              const pct = ((c.sum / totalVar) * 100).toFixed(0);
              const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(c.cat, 'w-3 h-3 text-theme-main') : '';
              return `
                <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 shadow-xs text-xs">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${color}"></span>
                  ${catSvg}
                  <span class="font-bold text-stone-800 dark:text-slate-100">${escapeHtml(c.cat)}</span>
                  <span class="font-mono font-extrabold text-theme-accent ml-1">${c.sum.toFixed(2)} €</span>
                  <span class="text-[10px] text-stone-500 dark:text-slate-400">(${pct}%)</span>
                </div>
              `;
            }).join('');
          }
        }

        if (horizon === 'today') {
          const paceTarget = summary.periodBudgetLimit || 10;
          const todayReg = summary.totals.regular;
          const pctPace = paceTarget > 0 ? Math.min(200, Math.round((todayReg / paceTarget) * 100)) : 0;
          if (peakEl) {
            const topCat = summary.totals.categories[0];
            peakEl.textContent = topCat ? `Top: ${topCat.cat} (${topCat.sum.toFixed(2)}€)` : 'Top: 0.00€';
          }
          if (avgEl) avgEl.textContent = `Gasto hoy: ${summary.totals.variableTotal.toFixed(2)}€`;
          if (budgetEl) budgetEl.textContent = `Ritmo diario: ${todayReg.toFixed(2)} / ${paceTarget.toFixed(2)}€ (${pctPace}%)`;

          if (chartEl) {
            const barW = Math.min(100, pctPace);
            const barCol = pctPace > 100 ? 'var(--theme-accent)' : 'var(--theme-700)';
            chartEl.innerHTML = `
              <div class="p-3 rounded-xl subpanel-bg border space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-stone-800 dark:text-slate-200">Ritmo de gasto general hoy frente a tu objetivo diario (${paceTarget.toFixed(2)} €/día)</span>
                  <span class="font-mono font-extrabold" style="color:${barCol}">${todayReg.toFixed(2)} € (${pctPace}%)</span>
                </div>
                <div class="h-3 w-full rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden border border-stone-300/60 dark:border-slate-700/60">
                  <div style="width:${barW}%; background-color:${barCol}" class="h-full rounded-full transition-all duration-300"></div>
                </div>
                <div class="text-[10.5px] text-stone-500 dark:text-slate-400 flex flex-wrap justify-between gap-2">
                  <span>Puntuales de hoy (fuera límite): <strong class="font-mono text-theme-accent">${summary.totals.punctual.toFixed(2)} €</strong></span>
                  <button type="button" onclick="app.toggleDockExpense(true)" class="text-theme-main font-bold hover:underline cursor-pointer">+ Añadir gasto rápido</button>
                </div>
              </div>
            `;
          }
        } else {
          // Gráfica SVG multi-barra apilada para Mes o Año (Generales + Puntuales + Fijos)
          const bks = summary.buckets || [];
          const peakBk = [...bks].sort((a, b) => b.total - a.total)[0];
          const nonZeroCount = bks.filter(b => b.total > 0).length || 1;
          if (peakEl) peakEl.textContent = peakBk && peakBk.total > 0 ? `Pico: ${peakBk.label} (${peakBk.total.toFixed(0)}€)` : 'Pico: 0€';
          if (avgEl) avgEl.textContent = horizon === 'year'
            ? `Media/mes: ${(summary.totals.totalSpend / nonZeroCount).toFixed(0)}€`
            : `Media/sem: ${(summary.totals.totalSpend / Math.max(1, bks.length)).toFixed(0)}€`;
          if (budgetEl) budgetEl.textContent = `Total: ${summary.totals.totalSpend.toFixed(2)}€`;

          if (chartEl) {
            const svgW = 700;
            const svgH = 220;
            const topY = 30;
            const baseLineY = 180;
            const chartH = baseLineY - topY;
            const maxVal = Math.max(...bks.map(b => b.total), 20);
            const colStep = (svgW - 56) / Math.max(1, bks.length);
            const barW = Math.min(46, Math.max(20, colStep * 0.56));

            let svg = `<svg viewBox="0 0 ${svgW} ${svgH}" class="w-full h-auto select-none" xmlns="http://www.w3.org/2000/svg">`;
            [0.25, 0.5, 0.75, 1].forEach(r => {
              const y = baseLineY - r * chartH;
              svg += `<line x1="36" y1="${y}" x2="${svgW - 14}" y2="${y}" stroke="currentColor" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.14"/>`;
              svg += `<text x="32" y="${y + 3}" text-anchor="end" font-size="9" font-family="monospace" fill="currentColor" opacity="0.5">${(maxVal * r).toFixed(0)}€</text>`;
            });
            svg += `<line x1="36" y1="${baseLineY}" x2="${svgW - 14}" y2="${baseLineY}" stroke="currentColor" stroke-width="1.2" opacity="0.25"/>`;

            bks.forEach((bk, idx) => {
              const cx = 42 + colStep * idx + colStep / 2;
              const x = cx - barW / 2;
              const isSelectedBucket = state.ui && state.ui.selectedFinanceBucket === bk.label;
              const tipHtml = `<strong>${escapeHtml(bk.label)}</strong> · ${bk.total.toFixed(2)} €<br><span class='opacity-80'>Gen: ${bk.regular.toFixed(2)}€ · Punt: ${bk.punctual.toFixed(2)}€ · Fijos: ${bk.fixed.toFixed(2)}€</span>`;
              svg += `<g class="cc-chart-bar cursor-pointer" tabindex="0" role="button" aria-label="${escapeHtml(bk.label)}: ${bk.total.toFixed(2)} euros"
                onmouseenter="window.AnalyticsCharts.showTooltip(event, &quot;${tipHtml.replace(/"/g, '&quot;')}&quot;)"
                onmouseleave="window.AnalyticsCharts.hideTooltip()"
                onclick="window.AnalyticsCharts.toggleFinanceBucketFilter('${escapeHtml(bk.label).replace(/'/g, "\\'")}')">`;
              svg += `<rect x="${x}" y="${topY}" width="${barW}" height="${chartH}" rx="7" fill="${isSelectedBucket ? 'var(--theme-100)' : 'currentColor'}" opacity="${isSelectedBucket ? '0.65' : '0.05'}" stroke="${isSelectedBucket ? 'var(--theme-700)' : 'none'}" stroke-width="1.5"/>`;
              if (bk.total > 0) {
                const totalH = Math.max(8, (bk.total / maxVal) * chartH);
                let curY = baseLineY;
                const segs = [
                  { val: bk.regular, col: 'var(--theme-700)', lbl: 'Generales' },
                  { val: bk.punctual, col: 'var(--theme-accent)', lbl: 'Puntuales' },
                  { val: bk.fixed, col: 'var(--theme-500)', lbl: 'Fijos' }
                ];
                segs.forEach(sg => {
                  if (sg.val <= 0) return;
                  const sh = Math.max(2, (sg.val / bk.total) * totalH);
                  curY -= sh;
                  svg += `<rect x="${x}" y="${curY}" width="${barW}" height="${sh}" rx="2" fill="${sg.col}"/>`;
                });
                svg += `<text x="${cx}" y="${Math.max(14, curY - 5)}" text-anchor="middle" font-size="9.5" font-weight="bold" font-family="monospace" fill="currentColor">${bk.total.toFixed(0)}€</text>`;
              }
              svg += `<text x="${cx}" y="198" text-anchor="middle" font-size="10" font-weight="bold" font-family="monospace" fill="currentColor" opacity="${isSelectedBucket ? '1' : '0.78'}">${escapeHtml(bk.label)}</text>`;
              svg += `</g>`;
            });
            svg += `</svg>`;
            chartEl.innerHTML = svg;
            if (seriesLegendBox) {
              seriesLegendBox.innerHTML = `
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-theme-main shrink-0"></span>Generales</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-theme-accent shrink-0"></span>Puntuales</span>
                <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm shrink-0" style="background-color: var(--theme-500)"></span>Fijos cargados</span>
              `;
            }
          }
        }

        if (detailEl) {
          const items = [...(summary.totals.items || [])].sort((a, b) => b.dateObj - a.dateObj).slice(0, 12);
          detailEl.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
              <span class="font-bold text-stone-800 dark:text-slate-100">Movimientos en ${escapeHtml(summary.label)} (${summary.totals.items.length})</span>
              <span class="font-mono text-[11px] font-bold text-theme-main">Total periodo: ${summary.totals.totalSpend.toFixed(2)} €</span>
            </div>
            ${items.length === 0
              ? `<div class="py-3 text-center text-stone-500 dark:text-slate-400 text-xs italic">Sin movimientos registrados en este periodo.</div>`
              : `<div class="space-y-1 max-h-44 overflow-y-auto pr-1 pt-1">
                  ${items.map(e => `
                    <div class="p-2 rounded-xl panel-bg border flex items-center justify-between gap-2 text-xs">
                      <div class="flex items-center gap-2 min-w-0 truncate">
                        <span class="font-mono text-[10px] text-stone-500 dark:text-slate-400 shrink-0">${e.dateObj.getDate()}/${e.dateObj.getMonth() + 1}</span>
                        <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(e.concept || e.category)}</span>
                        ${e.excludeFromWeeklyLimit ? '<span class="px-1.5 py-0.2 rounded font-mono text-[8.5px] font-bold bg-theme-accent-soft text-theme-accent shrink-0">Puntual</span>' : ''}
                      </div>
                      <span class="font-mono font-extrabold text-theme-main shrink-0">${Number(e.amount).toFixed(2)} €</span>
                    </div>
                  `).join('')}
                </div>`
            }
          `;
        }
      }


      function toggleFinanceBucketFilter(label) {
        ChartTooltip.hide();
        if (!state.ui) state.ui = {};
        state.ui.selectedFinanceBucket = (state.ui.selectedFinanceBucket === label) ? null : label;
        renderFinanceTimeExplorer(getActiveWeek());
      }

if (typeof window !== 'undefined') {
  window.getRpeLoadFactor = getRpeLoadFactor;
  window.formatRunningPace = formatRunningPace;
  window.computeExerciseEpley1RM = computeExerciseEpley1RM;
  window.getMuscleDisplayName = getMuscleDisplayName;
  window.renderRunningPhysiologyPanel = renderRunningPhysiologyPanel;
  window.AnalyticsCharts = {
    renderSvgRing, renderSvgTrack, renderTriSystemRadar, renderRunningPhysiologyPanel, getMuscleStimulusHits,
    getRpeLoadFactor, formatRunningPace, computeExerciseEpley1RM, getMuscleDisplayName,
    renderSvgAnatomy, renderEvolutionLineChart, getCategoryColor,
    renderDailyExpenseChart, renderFinanceTimeExplorer,
    showTooltip: (ev, html) => ChartTooltip.show(ev, html),
    hideTooltip: () => ChartTooltip.hide(),
    selectEvolutionWeek,
    toggleFinanceBucketFilter
  };
}
