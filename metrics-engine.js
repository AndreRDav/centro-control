// CENTRO DE CONTROL - METRICS & CALCULATIONS ENGINE
'use strict';

      function getActiveWeek() {
        return state.weeks[state.viewingWeek] || state.weeks[state.currentWeek];
      }

      function getWeekEnabledModules(w = getActiveWeek()) {
        const fallback = state?.enabledModules || { gym: true, run: true, study: true, academic: true, nutri: true, budget: true };
        if (w && w.enabledModules && typeof w.enabledModules === 'object') {
          return Object.assign({}, fallback, w.enabledModules);
        }
        return Object.assign({}, fallback);
      }

      function getAutoWeeklyBudgetBreakdown(refState) {
        const st = refState || (typeof state !== 'undefined' ? state : {});
        const s = (st && st.financeSettings) || {};
        const fixedList = Array.isArray(st && st.monthlyFixedItems) ? st.monthlyFixedItems : [];
        let fixedEquivalent = 0;
        let fixedActiveCount = 0;
        let fixedPausedCount = 0;
        const divMap = { monthly: 1, bimonthly: 2, quarterly: 3, annual: 12 };
        fixedList.forEach(it => {
          if (!it) return;
          if (it.paused) {
            fixedPausedCount++;
            return;
          }
          fixedActiveCount++;
          const div = divMap[it.frequency || 'monthly'] || 1;
          fixedEquivalent += (Number(it.amount) || 0) / div;
        });
        fixedEquivalent = Number(fixedEquivalent.toFixed(2));
        const monthlyIncome = Number(s.monthlyIncome) || 0;
        const monthlySavingsGoal = Number(s.monthlySavingsGoal) || 0;
        const netMonth = Number(Math.max(0, monthlyIncome - fixedEquivalent - monthlySavingsGoal).toFixed(2));
        const deficit = Number(Math.max(0, (fixedEquivalent + monthlySavingsGoal) - monthlyIncome).toFixed(2));
        const weeklyAutoCap = monthlyIncome > 0 ? parseFloat((netMonth / 4.333).toFixed(2)) : (Number(s.manualBudget) || 60);
        return {
          monthlyIncome,
          fixedEquivalent,
          fixedActiveCount,
          fixedPausedCount,
          monthlySavingsGoal,
          netMonth,
          deficit,
          weeklyAutoCap
        };
      }

      function calculateAutoWeeklyBudget(refState) {
        return getAutoWeeklyBudgetBreakdown(refState).weeklyAutoCap;
      }

      // Evaluador seguro de operaciones matemáticas para inputs de importe (ej: 15.6-2.3, 10+5*2)
      function parseNumericExpression(raw) {
        if (raw === undefined || raw === null) return NaN;
        const clean = String(raw).replace(/,/g, '.').trim();
        if (!clean) return NaN;
        if (/^[0-9+\-*/.()\s]+$/.test(clean)) {
          try {
            const res = Function('"use strict"; return (' + clean + ')')();
            if (typeof res === 'number' && !isNaN(res) && isFinite(res)) {
              return parseFloat(res.toFixed(2));
            }
          } catch (_) {}
        }
        const direct = parseFloat(clean);
        return isNaN(direct) ? NaN : parseFloat(direct.toFixed(2));
      }

      // HELPERS DE FECHAS REALES
      function getWeekDateRange(weekNum, refState) {
        const st = refState || (typeof state !== 'undefined' ? state : {});
        let base;
        let baseDateStr = st.startDate;
        if (typeof baseDateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)) {
          const [by, bm, bd] = baseDateStr.split('-').map(Number);
          base = new Date(by, bm - 1, bd);
        } else {
          const n = new Date();
          base = new Date(n.getFullYear(), n.getMonth(), n.getDate());
        }
        // Ajustar al lunes de la semana 1
        const dayOffset = (base.getDay() + 6) % 7;
        const firstMonday = new Date(base.getFullYear(), base.getMonth(), base.getDate() - dayOffset);
        firstMonday.setHours(0, 0, 0, 0);
        
        // Sumar semanas
        const targetMonday = new Date(firstMonday.getFullYear(), firstMonday.getMonth(), firstMonday.getDate() + (weekNum - 1) * 7);
        targetMonday.setHours(0, 0, 0, 0);
        const targetSunday = new Date(targetMonday.getFullYear(), targetMonday.getMonth(), targetMonday.getDate() + 6);
        targetSunday.setHours(23, 59, 59, 999);

        const formatShort = (d) => `${d.getDate()} ${d.toLocaleString('es-ES', { month: 'short' })}`;
        return {
          start: targetMonday,
          end: targetSunday,
          label: `${formatShort(targetMonday)} – ${formatShort(targetSunday)} ${targetSunday.getFullYear()}`,
          daysDates: Array.from({ length: 7 }, (_, i) => new Date(targetMonday.getFullYear(), targetMonday.getMonth(), targetMonday.getDate() + i).getDate())
        };
      }

      function isWeekOverdue(weekNum = state.currentWeek) {
        const range = getWeekDateRange(weekNum);
        if (!range || !range.end) return false;
        const now = new Date();
        return now.getTime() > range.end.getTime();
      }

      function getHabitDayCompletionRatio(h, val, dIdx) {
        if (!h || val === null || val === undefined || val === '') return 0;
        if (h.type === 'binary_check') {
          const daySlots = (h.dailySlots && Array.isArray(h.dailySlots) && dIdx !== undefined && h.dailySlots[dIdx] !== undefined)
            ? Number(h.dailySlots[dIdx])
            : (Number(h.slotsCount) || 1);
          if (daySlots <= 0) return 0;
          if (daySlots === 1) {
            return (val === true || val === 1 || val === 'true' || (Array.isArray(val) && !!val[0])) ? 1 : 0;
          }
          if (Array.isArray(val)) {
            const done = val.slice(0, daySlots).filter(Boolean).length;
            const rule = h.completionRule || 'proportional';
            if (rule === 'all_required') {
              return done >= daySlots ? 1.0 : 0.0;
            } else if (rule === 'at_least_one') {
              return done >= 1 ? 1.0 : 0.0;
            } else {
              return done / daySlots;
            }
          }
          if (val === true || val === 1 || val === 'true') return 1;
          return 0;
        }
        if (h.type === 'min_daily') {
          const num = Number(val);
          if (isNaN(num)) return 0;
          return num >= (Number(h.targetDaily) || 1) ? 1 : Math.max(0, num / (Number(h.targetDaily) || 1));
        }
        if (h.type === 'min_accum') {
          const num = Number(val);
          return (!isNaN(num) && num > 0) ? 1 : 0;
        }
        if (h.type === 'target_range') {
          const num = Number(val);
          if (isNaN(num)) return 0;
          const c = Number(h.targetCenter) || 0;
          const mg = Number(h.targetMargin) || 0;
          return (num >= (c - mg) && num <= (c + mg)) ? 1 : 0;
        }
        if (h.type === 'max_limit') {
          const num = Number(val);
          if (isNaN(num)) return 0;
          return num <= (Number(h.targetDaily) || 1) ? 1 : 0;
        }
        return Number(val) > 0 ? 1 : 0;
      }

      function isCustomHabitDoneOnDay(h, val, dIdx) {
        if (val === null || val === undefined || val === '') return false;
        if (h.type === 'binary_check') {
          return getHabitDayCompletionRatio(h, val, dIdx) >= (h.completionRule === 'all_required' ? 1.0 : 0.001);
        }
        const num = Number(val);
        if (isNaN(num)) return false;
        if (h.type === 'min_daily') return num >= (Number(h.targetDaily) || 1);
        if (h.type === 'min_accum') return num > 0;
        if (h.type === 'target_range') {
          const c = Number(h.targetCenter) || 0;
          const mg = Number(h.targetMargin) || 0;
          return num >= (c - mg) && num <= (c + mg);
        }
        return num > 0;
      }

      // MOTOR DE CÁLCULO DE MÉTRICAS (ADAPTABLE / MODULAR)
      function calculateWeekMetrics(w) {
        if (!w) return { score: 0, gymPct: 0, runPct: 0, studyPct: 0, attPct: 0, nutriPct: 0, finPct: 0, spent: 0, spentInLimit: 0, spentExcluded: 0, spentTotal: 0, budget: 60, customHabitsPct: {}, totalActiveBlocks: 6, blocksMetCount: 0 };
        const g = w.goals;
        const enabled = getWeekEnabledModules(w);

        // 1. Gym (Soporte para 1, 2 o +2 sesiones por día)
        const gymReal = w.days.reduce((acc, d) => acc + (d.gym.sessions || 0), 0);
        const gymGoal = Math.max(1, g.gymSessions || 4);
        const gymPct = (gymReal / gymGoal) * 100;

        // 2. Running (Suma de s1, s2, s3... km)
        const runKmReal = w.days.reduce((acc, d) => {
          if (d.run.sessions <= 0) return acc;
          let dayKm = 0;
          if (d.run.sessions === 1) {
            dayKm = Number(d.run.s1?.km) || Number(d.run.km) || 0;
          } else {
            for (let sIdx = 1; sIdx <= d.run.sessions; sIdx++) {
              const sess = d.run[`s${sIdx}`];
              dayKm += Number(sess?.km) || 0;
            }
          }
          return acc + dayKm;
        }, 0);
        const runKmGoal = Math.max(1, g.runKm || 15);
        const runPct = (runKmReal / runKmGoal) * 100;

        // 3. Estudio
        const studyReal = w.studyRealHours.reduce((acc, h) => acc + (Number(h) || 0), 0);
        const studyGoal = Math.max(1, (w.studyHoursPlan || []).reduce((a, b) => a + Number(b), 0) || 15);
        const studyPct = (studyReal / studyGoal) * 100;

        // 4. Asistencia
        let attPresent = 0, attTotal = 0;
        w.days.forEach(d => {
          (d.attendance || []).forEach(c => {
            if (c.status !== 'holiday') {
              attTotal++;
              if (c.status === 'present') attPresent++;
            }
          });
        });
        const attPct = attTotal > 0 ? (attPresent / attTotal) * 100 : 100;

        // 5. Nutrición
        let nutriPoints = 0;
        w.days.forEach(d => {
          if (d.nutritionScore !== undefined && d.nutritionScore !== null) {
            nutriPoints += Number(d.nutritionScore) || 0;
          } else if (d.nutrition === 'success') {
            nutriPoints += 1;
          }
        });
        const nutriSuccess = Math.round(nutriPoints * 10) / 10;
        const nutriGoal = Math.max(1, g.nutri?.minDays || 6);
        const nutriPct = (nutriSuccess / nutriGoal) * 100;

        // 6. Finanzas (el tope semanal y el Score evalúan solo gastos regulares; los puntuales excluidos mantienen trazabilidad real)
        const allWeekExpenses = Array.isArray(w.expenses) ? w.expenses : [];
        const spentInLimit = Number(allWeekExpenses.filter(e => e && !e.excludeFromWeeklyLimit).reduce((acc, e) => acc + (Number(e.amount) || 0), 0).toFixed(2));
        const spentExcluded = Number(allWeekExpenses.filter(e => e && e.excludeFromWeeklyLimit).reduce((acc, e) => acc + (Number(e.amount) || 0), 0).toFixed(2));
        const spentTotal = Number((spentInLimit + spentExcluded).toFixed(2));
        const spent = spentInLimit;
        const budget = Number(w.budgetLimit) || 60;
        let finPct = 100;
        if (budget > 0) {
          if (spent <= budget) {
            finPct = 100 + ((budget - spent) / budget) * 20; // Hasta 120% si ahorras
          } else {
            finPct = Math.max(0, 100 - ((spent - budget) / budget) * 100);
          }
        }

        // --- EVALUACIÓN DE HÁBITOS PERSONALIZADOS ACTIVOS ---
        const activeHabits = (state?.customHabits || []).filter(h => h.active !== false);
        const customHabitsPct = {};
        const customHabitsStats = {};
        const wHabitsData = w.customHabitsData || {};

        activeHabits.forEach(h => {
          if (h.isReminderOnly) return; // Hábitos configurados como solo recordatorio se omiten del Score y de las métricas
          const rawDays = wHabitsData[h.id] || [null, null, null, null, null, null, null];
          if (h.type === 'max_limit') {
            // Tipo A: Límite Máximo ("Menos es mejor"). Meta diaria y semanal
            const sum = rawDays.reduce((acc, v) => acc + (v !== null && !isNaN(v) ? Number(v) : 0), 0);
            const targetW = Number(h.targetWeekly) || (Number(h.targetDaily) * 7) || 7;
            const daysUnderLimit = rawDays.filter(v => v !== null && Number(v) <= (Number(h.targetDaily) || 1)).length;
            const pct = sum <= targetW ? 100 : Math.max(0, Math.round(100 - ((sum - targetW) / targetW) * 100));
            customHabitsPct[h.id] = pct;
            customHabitsStats[h.id] = { sum, target: targetW, isMet: sum <= targetW, daysUnderLimit, unit: h.unit || '' };
          } else if (h.type === 'min_accum') {
            // Tipo B: Meta Mínima Acumulativa ("Más es mejor")
            const sum = rawDays.reduce((acc, v) => acc + (v !== null && !isNaN(v) ? Number(v) : 0), 0);
            const targetW = Math.max(0.1, Number(h.targetWeekly) || 10);
            const pct = (sum / targetW) * 100;
            customHabitsPct[h.id] = pct;
            customHabitsStats[h.id] = { sum, target: targetW, isMet: pct >= 100, unit: h.unit || '' };
          } else if (h.type === 'binary_check') {
            // Tipo C: Check Diario (Sí/No) o Multi-bloques
            const count = rawDays.reduce((acc, v, idx) => acc + getHabitDayCompletionRatio(h, v, idx), 0);
            const targetDays = Math.max(1, Number(h.targetWeeklyDays) || 7);
            const pct = (count / targetDays) * 100;
            customHabitsPct[h.id] = pct;
            const formattedCount = Number.isInteger(count) ? count : parseFloat(count.toFixed(1));
            customHabitsStats[h.id] = { count: formattedCount, targetDays, isMet: pct >= 100 };
          } else if (h.type === 'target_range') {
            // Tipo D: Diana Óptima (Rango: target ± margin)
            const center = Number(h.targetCenter) || 0;
            const margin = Number(h.targetMargin) || 0;
            const minAllowed = center - margin;
            const maxAllowed = center + margin;
            const validDays = rawDays.filter(v => v !== null && !isNaN(v) && Number(v) >= minAllowed && Number(v) <= maxAllowed).length;
            const targetDays = Math.max(1, Number(h.targetWeeklyDays) || 6);
            const pct = (validDays / targetDays) * 100;
            customHabitsPct[h.id] = pct;
            customHabitsStats[h.id] = { validDays, targetDays, isMet: pct >= 100, center, margin, unit: h.unit || '' };
          }
        });

        // Recálculo dinámico modular del Score (0-100) y de Bloques en Meta
        const evaluatedScores = [];
        let blocksMetCount = 0;

        if (enabled.gym) {
          evaluatedScores.push(Math.min(100, gymPct));
          if (gymPct >= 100) blocksMetCount++;
        }
        if (enabled.run) {
          evaluatedScores.push(Math.min(100, runPct));
          if (runPct >= 100) blocksMetCount++;
        }
        if (enabled.study) {
          evaluatedScores.push(Math.min(100, studyPct));
          if (studyPct >= 100) blocksMetCount++;
        }
        if (enabled.academic) {
          const reqAtt = w.goals.academic?.attMinPercent || 85;
          evaluatedScores.push(Math.min(100, attPct));
          if (attPct >= reqAtt) blocksMetCount++;
        }
        if (enabled.nutri) {
          evaluatedScores.push(Math.min(100, nutriPct));
          if (nutriPct >= 100) blocksMetCount++;
        }
        if (enabled.budget) {
          evaluatedScores.push(Math.min(100, finPct));
          if (finPct >= 100) blocksMetCount++;
        }

        activeHabits.forEach(h => {
          const p = customHabitsPct[h.id] || 0;
          evaluatedScores.push(Math.min(100, p));
          if (p >= 100) blocksMetCount++;
        });

        const totalActiveBlocks = evaluatedScores.length;
        const score = totalActiveBlocks > 0
          ? Math.round(evaluatedScores.reduce((a, b) => a + b, 0) / totalActiveBlocks)
          : 100;

        return {
          score,
          totalActiveBlocks,
          blocksMetCount,
          gymReal, gymGoal, gymPct,
          runKmReal, runKmGoal, runPct,
          studyReal, studyGoal, studyPct,
          attPresent, attTotal, attPct,
          nutriSuccess, nutriGoal, nutriPct,
          spent, spentInLimit, spentExcluded, spentTotal, budget, finPct,
          customHabitsPct,
          customHabitsStats
        };
      }

      function calculateStreaks(currentWkNum) {
        const streaks = { gym: 0, run: 0, study: 0, att: 0, nutri: 0, fin: 0 };
        for (let w = currentWkNum - 1; w >= 1; w--) {
          const wk = state.weeks[w];
          if (!wk) break;
          const m = calculateWeekMetrics(wk);
          if (streaks.gym === (currentWkNum - 1 - w) && m.gymPct >= 100) streaks.gym++;
          if (streaks.run === (currentWkNum - 1 - w) && m.runPct >= 100) streaks.run++;
          if (streaks.study === (currentWkNum - 1 - w) && m.studyPct >= 100) streaks.study++;
          if (streaks.att === (currentWkNum - 1 - w) && m.attPct >= (wk.goals.academic?.attMinPercent || 85)) streaks.att++;
          if (streaks.nutri === (currentWkNum - 1 - w) && m.nutriPct >= 100) streaks.nutri++;
          if (streaks.fin === (currentWkNum - 1 - w) && m.finPct >= 100) streaks.fin++;
        }
        return streaks;
      }

      function evalNutritionStatus(kcal, targetKcal, phase, customMargin) {
        const p = (phase || 'volumen').toLowerCase();
        const numKcal = (kcal != null && kcal !== '') ? Number(kcal) : null;
        const target = Number(targetKcal) || 2800;
        const margin = Number(customMargin) || 150;

        if (numKcal === null || isNaN(numKcal) || numKcal <= 0) {
          return {
            status: 'pending',
            score: 0,
            label: 'Sin registrar',
            badgeClass: 'subpanel-bg border text-slate-400',
            diff: 0
          };
        }

        const diff = Math.round(numKcal - target);
        const signDiff = diff > 0 ? `+${diff}` : `${diff}`;

        if (p === 'volumen') {
          // EN VOLUMEN:
          // Si te quedas corto (diff < -margin): vale cero (fail), no construyes músculo.
          if (diff < -margin) {
            return {
              status: 'fail',
              score: 0,
              label: `Por debajo (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          }
          // En objetivo (dentro del margen de superávit):
          if (diff <= margin) {
            return {
              status: 'success',
              score: 1.0,
              label: `En objetivo (${signDiff} kcal)`,
              badgeClass: 'bg-theme-soft text-theme-main border border-theme font-bold',
              diff
            };
          }
          // Si te pasas del superávit objetivo: vale 1 (o 0.8 si es muy alto), pero avisa que estás fuera del objetivo:
          if (diff <= margin * 2.5) {
            return {
              status: 'success',
              score: 1.0,
              label: `Superávit alto (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          } else {
            return {
              status: 'success',
              score: 0.8,
              label: `Exceso calórico (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          }
        } else if (p === 'definicion') {
          // EN DEFINICIÓN:
          // Si te pasas por arriba (diff > margin): rompes el déficit, vale cero (fail).
          if (diff > margin) {
            return {
              status: 'fail',
              score: 0,
              label: `Supera el límite (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          }
          // En objetivo (dentro del déficit fijado):
          if (diff >= -margin) {
            return {
              status: 'success',
              score: 1.0,
              label: `En objetivo (${signDiff} kcal)`,
              badgeClass: 'bg-theme-soft text-theme-main border border-theme font-bold',
              diff
            };
          }
          // Si el déficit es más profundo (comes menos): sigue siendo déficit válido (vale 1 o 0.8 si es extremo), avisa:
          if (diff >= -margin * 2.5) {
            return {
              status: 'success',
              score: 1.0,
              label: `Déficit alto (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          } else {
            return {
              status: 'success',
              score: 0.8,
              label: `Déficit agresivo (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          }
        } else {
          // MANTENIMIENTO:
          if (Math.abs(diff) <= margin) {
            return {
              status: 'success',
              score: 1.0,
              label: `En objetivo (${signDiff} kcal)`,
              badgeClass: 'bg-theme-soft text-theme-main border border-theme font-bold',
              diff
            };
          } else if (Math.abs(diff) <= margin * 2) {
            return {
              status: 'success',
              score: 0.8,
              label: diff > 0 ? `Ligero exceso (${signDiff} kcal)` : `Ligero déficit (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          } else {
            return {
              status: 'fail',
              score: 0,
              label: diff > 0 ? `Te has pasado (${signDiff} kcal)` : `Te quedas corto (${signDiff} kcal)`,
              badgeClass: 'bg-theme-accent-soft text-theme-accent border border-theme-accent font-bold',
              diff
            };
          }
        }
      }

      function getScoreColor(pct) {
        const palKey = ACCENT_PALETTES[state?.themePalette || 'blue_red'] ? state.themePalette : 'blue_red';
        const pal = ACCENT_PALETTES[palKey] || ACCENT_PALETTES.blue_red;
        const isDark = (typeof state !== 'undefined' && state?.theme) ? (state.theme === 'dark') : document.documentElement.classList.contains('dark');
        const colors = isDark ? pal.dark : pal.light;
        if (pct >= 120) return colors.accent;
        if (pct >= 100) return colors.theme700;
        return colors.theme500;
      }

      function renderProgressCell(pct, realStr, streakSem) {
        const streakPart = (streakSem !== null && streakSem !== undefined && Number(streakSem) > 0) ? ` • ${streakSem}s` : '';
        if (pct >= 120) {
          return `
            <div class="inline-flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 rounded-xl bg-theme-accent-soft border border-theme-accent/60 shadow-2xs text-center w-full mx-auto">
              <span class="text-[7.5px] font-black tracking-wider uppercase px-1.5 py-0.2 rounded-sm bg-theme-accent text-white leading-tight flex items-center justify-center gap-0.5">
                <svg class="w-2.5 h-2.5 fill-current" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                <span>RÉCORD</span>
              </span>
              <span class="font-black font-mono text-[12px] text-theme-accent leading-tight">${realStr}</span>
              <div class="text-[8px] text-theme-accent font-mono font-bold opacity-90 leading-tight">${Math.round(pct)}%${streakPart}</div>
            </div>
          `;
        }
        if (pct >= 100) {
          return `
            <div class="inline-flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 rounded-xl bg-theme-soft border border-theme shadow-2xs text-center w-full mx-auto">
              <span class="text-[7.5px] font-black tracking-wider uppercase px-1.5 py-0.2 rounded-sm bg-theme-main text-white leading-tight flex items-center justify-center gap-0.5">
                <svg class="w-2.5 h-2.5 fill-none stroke-current stroke-3" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                <span>META</span>
              </span>
              <span class="font-black font-mono text-[12px] text-theme-main leading-tight">${realStr}</span>
              <div class="text-[8px] text-theme-main font-mono font-bold opacity-90 leading-tight">${Math.round(pct)}%${streakPart}</div>
            </div>
          `;
        }
        return `
          <div class="text-center space-y-0.5 py-0.5">
            <div class="font-extrabold font-mono text-[11.5px] text-theme-main leading-tight">${realStr}</div>
            <div class="text-[8.5px] text-stone-500 dark:text-slate-400 font-mono font-medium leading-tight">${Math.round(pct)}%${streakPart}</div>
          </div>
        `;
      }

      // Formateo de horas a h y min (ej: 3.5h -> 3h 30m, 0.5h -> 30m, 3.0h -> 3h)
      function formatHoursToHMin(hrs, showZeroAsMin = false) {
        const val = Number(hrs) || 0;
        const totalMinutes = Math.round(val * 60);
        if (totalMinutes === 0) return showZeroAsMin ? '0m' : '0h';
        const h = Math.floor(totalMinutes / 60);
        const m = totalMinutes % 60;
        if (h > 0 && m > 0) return `${h}h ${m}m`;
        if (h > 0) return `${h}h`;
        return `${m}m`;
      }

if (typeof window !== 'undefined') {
  window.getAutoWeeklyBudgetBreakdown = getAutoWeeklyBudgetBreakdown;
  window.MetricsEngine = { getActiveWeek, getWeekEnabledModules, getAutoWeeklyBudgetBreakdown, calculateAutoWeeklyBudget, parseNumericExpression, getWeekDateRange, isWeekOverdue, getHabitDayCompletionRatio, isCustomHabitDoneOnDay, calculateWeekMetrics, calculateStreaks, evalNutritionStatus, getScoreColor, renderProgressCell, formatHoursToHMin };
}
