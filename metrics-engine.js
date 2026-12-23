// CENTRO DE CONTROL - METRICS & CALCULATIONS ENGINE
'use strict';

      function getActiveWeek() {
        return state.weeks[state.viewingWeek] || state.weeks[state.currentWeek];
      }

      function getWeekEnabledModules(w = getActiveWeek()) {
        const fallback = Object.assign({ gym: true, run: true, study: true, academic: true, nutri: true, biometrics: true, budget: true }, state?.enabledModules || {});
        const res = (w && w.enabledModules && typeof w.enabledModules === 'object')
          ? Object.assign({}, fallback, w.enabledModules)
          : Object.assign({}, fallback);
        if (typeof state !== 'undefined' && state && state.academicMode === 'no_classes' && !(w && w.isClosed)) {
          res.academic = false;
        }
        return res;
      }

      function isAcademicClassesActive(w = getActiveWeek(), refState = null) {
        const st = refState || (typeof state !== 'undefined' ? state : null);
        const fallback = Object.assign({ gym: true, run: true, study: true, academic: true, nutri: true, biometrics: true, budget: true }, (st && st.enabledModules) || {});
        const eff = (w && w.enabledModules && typeof w.enabledModules === 'object')
          ? Object.assign({}, fallback, w.enabledModules)
          : Object.assign({}, fallback);
        if (st && st.academicMode === 'no_classes' && !(w && w.isClosed)) return false;
        return eff.academic !== false;
      }

      function getAutoWeeklyBudgetBreakdown(refState, monthKey) {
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
        const now = new Date();
        const mk = (typeof monthKey === 'string' && /^\d{4}-\d{2}$/.test(monthKey))
          ? monthKey
          : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const mEntry = (st && st.monthlyIncomes && typeof st.monthlyIncomes === 'object') ? st.monthlyIncomes[mk] : null;
        const baseIncome = (mEntry && mEntry.base !== undefined && mEntry.base !== null && mEntry.base !== '')
          ? (Number(mEntry.base) || 0)
          : (Number(s.monthlyIncome) || 0);
        const extrasTotal = (mEntry && Array.isArray(mEntry.extras))
          ? mEntry.extras.reduce((acc, x) => acc + (Number(x && x.amount) || 0), 0)
          : 0;
        const monthlyIncome = Number((baseIncome + extrasTotal).toFixed(2));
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

      // HELPERS DE FECHAS REALES (FUENTE ÚNICA LOCAL SIN DERIVA UTC/DST)
      function _calcIsoAddDays(isoStr, daysDelta) {
        if (typeof addDaysToIsoDate === 'function') return addDaysToIsoDate(isoStr, daysDelta);
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoStr || '').trim());
        if (!m) return toLocalYMD(new Date());
        const u = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + (Number(daysDelta) || 0)));
        return `${u.getUTCFullYear()}-${String(u.getUTCMonth() + 1).padStart(2, '0')}-${String(u.getUTCDate()).padStart(2, '0')}`;
      }

      function _calcWeekMondayIso(weekNum, refState) {
        if (typeof getWeekMondayIso === 'function') return getWeekMondayIso(weekNum, refState);
        const st = refState || (typeof state !== 'undefined' ? state : {});
        const baseDateStr = (st && typeof st.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(st.startDate.trim()))
          ? st.startDate.trim()
          : toLocalYMD(new Date());
        const [by, bm, bd] = baseDateStr.split('-').map(Number);
        const base = new Date(by, bm - 1, bd, 0, 0, 0, 0);
        const dayOffset = (base.getDay() + 6) % 7;
        const firstMondayIso = _calcIsoAddDays(baseDateStr, -dayOffset);
        const wk = Math.max(1, parseInt(weekNum, 10) || 1);
        return _calcIsoAddDays(firstMondayIso, (wk - 1) * 7);
      }

      function getWeekDateRange(weekNum, refState) {
        const st = refState || (typeof state !== 'undefined' ? state : {});
        const mondayIso = _calcWeekMondayIso(weekNum, st);
        const sundayIso = _calcIsoAddDays(mondayIso, 6);
        const [my, mm, md] = mondayIso.split('-').map(Number);
        const [sy, sm, sd] = sundayIso.split('-').map(Number);
        const targetMonday = new Date(my, mm - 1, md, 0, 0, 0, 0);
        const targetSunday = new Date(sy, sm - 1, sd, 23, 59, 59, 999);

        const formatShort = (d) => `${d.getDate()} ${d.toLocaleString('es-ES', { month: 'short' })}`;
        const daysDates = Array.from({ length: 7 }, (_, i) => Number(_calcIsoAddDays(mondayIso, i).slice(8, 10)));
        return {
          start: targetMonday,
          end: targetSunday,
          startIso: mondayIso,
          endIso: sundayIso,
          label: `${formatShort(targetMonday)} – ${formatShort(targetSunday)} ${targetSunday.getFullYear()}`,
          daysDates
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

        // 2. Running (Suma de s1, s2, s3... km, soportando series calculadas)
        const runKmReal = w.days.reduce((acc, d) => {
          if (!d.run || d.run.sessions <= 0) return acc;
          let dayKm = 0;
          if (d.run.sessions === 1) {
            dayKm = getRunSessionEffectiveKm(d.run.s1) || Number(d.run.km) || 0;
          } else {
            for (let sIdx = 1; sIdx <= d.run.sessions; sIdx++) {
              const sess = d.run[`s${sIdx}`];
              dayKm += getRunSessionEffectiveKm(sess);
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

        // 4. Asistencia (excluida del Score en Modo sin clases o semanas con 0 clases para evitar 100% artificial)
        const academicActive = isAcademicClassesActive(w);
        let attPresent = 0, attTotal = 0;
        if (academicActive) {
          (w.days || []).forEach(d => {
            (d.attendance || []).forEach(c => {
              if (c.status !== 'holiday') {
                attTotal++;
                if (c.status === 'present') attPresent++;
              }
            });
          });
        }
        const attEvaluated = academicActive && attTotal > 0;
        const attPct = attTotal > 0 ? (attPresent / attTotal) * 100 : (academicActive ? 100 : 0);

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
        if (attEvaluated) {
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
          if (h.isReminderOnly) return;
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
          attPresent, attTotal, attPct, attEvaluated, academicActive,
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
          if (streaks.att === (currentWkNum - 1 - w) && m.attEvaluated && m.attPct >= (wk.goals.academic?.attMinPercent || 85)) streaks.att++;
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
        const streakPart = (streakSem !== null && streakSem !== undefined && Number(streakSem) > 0) ? ` · ${streakSem}s` : '';
        if (pct >= 120) {
          return `
            <div class="matrix-progress-cell text-center px-1 py-0.5 rounded-lg bg-theme-accent-soft border border-theme-accent/60 max-w-full" title="Récord (${Math.round(pct)}%)">
              <div class="font-black font-mono text-[10.5px] text-theme-accent leading-tight truncate flex items-center justify-center gap-0.5">
                <svg class="matrix-progress-icon w-2.5 h-2.5 fill-current shrink-0" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                <span class="matrix-progress-val truncate">${realStr}</span>
              </div>
              <div class="matrix-progress-sub text-[8px] text-theme-accent font-mono font-bold leading-tight truncate">${Math.round(pct)}%${streakPart}</div>
            </div>
          `;
        }
        if (pct >= 100) {
          return `
            <div class="matrix-progress-cell text-center px-1 py-0.5 rounded-lg bg-theme-soft border border-theme max-w-full" title="Meta alcanzada (${Math.round(pct)}%)">
              <div class="font-black font-mono text-[10.5px] text-theme-main leading-tight truncate flex items-center justify-center gap-0.5">
                <svg class="matrix-progress-icon w-2.5 h-2.5 fill-none stroke-current stroke-3 shrink-0" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
                <span class="matrix-progress-val truncate">${realStr}</span>
              </div>
              <div class="matrix-progress-sub text-[8px] text-theme-main font-mono font-bold leading-tight truncate">${Math.round(pct)}%${streakPart}</div>
            </div>
          `;
        }
        return `
          <div class="matrix-progress-cell text-center px-1 py-0.5 max-w-full">
            <div class="matrix-progress-val font-extrabold font-mono text-[10.5px] text-theme-main leading-tight truncate">${realStr}</div>
            <div class="matrix-progress-sub text-[8px] text-stone-500 dark:text-slate-400 font-mono font-medium leading-tight truncate">${Math.round(pct)}%${streakPart}</div>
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

      // Formateo unificado hh:mm para inputs de tiempo/duración (ej: 7.5 -> "7:30", 1.25 -> "1:15", 0.5 -> "0:30")
      function formatHoursToHHMM(hoursVal, options = {}) {
        if (hoursVal === null || hoursVal === undefined || hoursVal === '') return '';
        const num = Number(hoursVal);
        if (!Number.isFinite(num) || num < 0) return '';
        const totalMinutes = Math.round(num * 60);
        if (totalMinutes === 0 && options && options.emptyIfZero) return '';
        const hh = Math.floor(totalMinutes / 60);
        const mm = totalMinutes % 60;
        const hhStr = (options && options.padHours) ? String(hh).padStart(2, '0') : String(hh);
        return `${hhStr}:${String(mm).padStart(2, '0')}`;
      }

      // Parseo flexible de entradas de tiempo a horas decimales (acepta "7:30", "01:45", ":30", "7.5", "7,5", "90m", "1h 30m", expresiones)
      function parseTimeInputToHours(rawVal) {
        if (rawVal === null || rawVal === undefined) return null;
        if (typeof rawVal === 'number') {
          if (!Number.isFinite(rawVal) || rawVal < 0) return null;
          return Number(rawVal.toFixed(4));
        }
        const str = String(rawVal).trim().toLowerCase().replace(/,/g, '.');
        if (!str) return null;

        // 1. Formato hh:mm / h:mm / :mm / hh:
        const colonMatch = /^(\d{1,3})?:(\d{1,2})?$/.exec(str);
        if (colonMatch) {
          if (colonMatch[1] === undefined && colonMatch[2] === undefined) return null;
          const hh = colonMatch[1] !== undefined && colonMatch[1] !== '' ? parseInt(colonMatch[1], 10) : 0;
          const mm = colonMatch[2] !== undefined && colonMatch[2] !== '' ? parseInt(colonMatch[2], 10) : 0;
          if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || mm < 0) return null;
          return Number((hh + (mm / 60)).toFixed(4));
        }

        // 2. Formato humano "Xh Ym" o "Xh"
        const hmMatch = /^(\d+(?:\.\d+)?)\s*h(?:r|rs|s|ora|oras)?(?:\s*(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutos)?)?$/.exec(str);
        if (hmMatch) {
          const hh = parseFloat(hmMatch[1]);
          const mm = hmMatch[2] !== undefined ? parseFloat(hmMatch[2]) : 0;
          if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || mm < 0) return null;
          return Number((hh + (mm / 60)).toFixed(4));
        }

        // 3. Formato en minutos "90m" / "45min"
        const minMatch = /^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutos)$/.exec(str);
        if (minMatch) {
          const mm = parseFloat(minMatch[1]);
          if (!Number.isFinite(mm) || mm < 0) return null;
          return Number((mm / 60).toFixed(4));
        }

        // 4. Fallback decimal / expresión aritmética (retrocompatibilidad "7.5", "1.25", "1.5+0.5")
        const exprVal = parseNumericExpression(str);
        if (Number.isFinite(exprVal) && exprVal >= 0) {
          return Number(exprVal.toFixed(4));
        }
        return null;
      }

      // Detecta si un hábito personalizado mide horas/tiempo (para inputs hh:mm)
      function isTimeUnitHabit(habit) {
        if (!habit || typeof habit !== 'object') return false;
        const rawUnit = String(habit.unit || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (['h', 'hr', 'hrs', 'hs', 'hora', 'horas', 'hh:mm'].includes(rawUnit)) return true;
        if (!rawUnit && habit.type === 'max_limit') return true;
        return false;
      }

      function toLocalYMD(d = new Date()) {
        const dt = d instanceof Date ? d : new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      }

      // --------------------------------------------------------
      // OLA 2A: PULSO BIOMÉTRICO (REGISTRO Y CONTROL OBJETIVO)
      // --------------------------------------------------------
      function evalSleepRangeStatus(hours) {
        if (hours === null || hours === undefined || hours === '') {
          return { status: 'pending', label: 'Sin registro', tone: 'neutral' };
        }
        const h = Number(hours);
        if (!Number.isFinite(h) || h < 0) {
          return { status: 'pending', label: 'Sin registro', tone: 'neutral' };
        }
        if (h >= 7.0 && h <= 9.0) {
          return { status: 'optimal', label: 'En rango (7–9h)', tone: 'positive' };
        }
        if ((h >= 6.0 && h < 7.0) || (h > 9.0 && h <= 10.0)) {
          return { status: 'borderline', label: h < 7.0 ? 'Algo corto (6–7h)' : 'Algo largo (9–10h)', tone: 'warning' };
        }
        return { status: 'out_of_range', label: h < 6.0 ? 'Déficit (<6h)' : 'Exceso (>10h)', tone: 'negative' };
      }

      function getWeekDayIsoDate(weekNum, dIdx = 0, refState = null) {
        if (typeof getWeekDayIsoCanonical === 'function') {
          return getWeekDayIsoCanonical(weekNum, dIdx, refState);
        }
        const mondayIso = _calcWeekMondayIso(weekNum, refState);
        return _calcIsoAddDays(mondayIso, Number(dIdx) || 0);
      }

      function computeBiometricsSummary(st = state, refDate = new Date()) {
        const bio = (st && st.biometrics) ? st.biometrics : { targetWeightKg: null, dailyWaterGoalL: 2.5, dailySleepGoalH: 8.0, logs: {} };
        const logs = (bio.logs && typeof bio.logs === 'object') ? bio.logs : {};
        const refDt = (typeof refDate === 'string') ? new Date(refDate + 'T12:00:00') : refDate;
        const todayStr = toLocalYMD(refDt);
        const realTodayStr = toLocalYMD(new Date());
        // Evitar que fechas futuras huérfanas (ej. 2027-*) contaminen peso actual o medias 7d/14d
        const maxValidIso = (refDate instanceof Date) ? todayStr : (todayStr > realTodayStr ? realTodayStr : todayStr);
        const todayLog = (todayStr <= maxValidIso && logs[todayStr])
          ? logs[todayStr]
          : { date: todayStr, weightKg: null, sleepHours: null, sleepQuality: null, waterL: null, energy: null, note: '' };
        const isValidWeight = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) > 0;

        // Serie últimos 14 días (orden cronológico ascendente, estrictamente <= maxValidIso)
        const seriesEndDt = (maxValidIso !== todayStr) ? new Date(maxValidIso + 'T12:00:00') : refDt;
        const series14d = [];
        for (let i = 13; i >= 0; i--) {
          const d = new Date(seriesEndDt);
          d.setDate(d.getDate() - i);
          const ds = toLocalYMD(d);
          const l = logs[ds] || null;
          series14d.push({
            dateStr: ds,
            weightKg: l && isValidWeight(l.weightKg) ? Number(l.weightKg) : null,
            sleepHours: l && l.sleepHours !== null && l.sleepHours !== undefined ? Number(l.sleepHours) : null,
            sleepQuality: l && l.sleepQuality !== null && l.sleepQuality !== undefined ? Number(l.sleepQuality) : null,
            waterL: l && l.waterL !== null && l.waterL !== undefined ? Number(l.waterL) : null,
            energy: l && l.energy !== null && l.energy !== undefined ? Number(l.energy) : null
          });
        }

        const last7Weights = series14d.slice(7).map(x => x.weightKg).filter(v => v !== null);
        const prev7Weights = series14d.slice(0, 7).map(x => x.weightKg).filter(v => v !== null);
        const validWeightKeys = Object.keys(logs)
          .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= maxValidIso && isValidWeight(logs[k]?.weightKg))
          .sort();
        const latestWeightKg = (todayStr <= maxValidIso && isValidWeight(todayLog.weightKg))
          ? Number(todayLog.weightKg)
          : (validWeightKeys.length > 0 ? Number(logs[validWeightKeys[validWeightKeys.length - 1]].weightKg) : null);
        // Solo emitir media 7d si existen al menos 2 pesajes válidos en los últimos 7 días
        const avg7dWeight = last7Weights.length >= 2
          ? Number((last7Weights.reduce((a, b) => a + b, 0) / last7Weights.length).toFixed(2))
          : null;
        const prev7dWeight = prev7Weights.length >= 2
          ? Number((prev7Weights.reduce((a, b) => a + b, 0) / prev7Weights.length).toFixed(2))
          : (prev7Weights.length === 1 ? prev7Weights[0] : null);
        const weightDeltaKg = (avg7dWeight !== null && prev7dWeight !== null)
          ? Number((avg7dWeight - prev7dWeight).toFixed(2))
          : (last7Weights.length >= 2 ? Number((last7Weights[last7Weights.length - 1] - last7Weights[0]).toFixed(2)) : null);

        // Cruce tendencia semanal de peso vs fase calórica
        const nutriPhase = (st && st.goalsTemplate && st.goalsTemplate.nutri && st.goalsTemplate.nutri.phase) || 'mantenimiento';
        let phaseLabel = 'Mantenimiento';
        if (nutriPhase === 'volumen') phaseLabel = 'Volumen';
        else if (nutriPhase === 'definicion') phaseLabel = 'Definición';

        let weightSynergyText = 'Registra peso para cruzar con tu fase';
        let weightSynergyTone = 'neutral';
        if (weightDeltaKg !== null) {
          const sign = weightDeltaKg > 0 ? '+' : '';
          const deltaTxt = `${sign}${weightDeltaKg.toFixed(2)} kg`;
          if (nutriPhase === 'volumen') {
            if (weightDeltaKg >= 0.05 && weightDeltaKg <= 0.6) {
              weightSynergyText = `${deltaTxt} · Alineado con Volumen`;
              weightSynergyTone = 'positive';
            } else if (weightDeltaKg > 0.6) {
              weightSynergyText = `${deltaTxt} · Superávit rápido en Volumen`;
              weightSynergyTone = 'warning';
            } else if (weightDeltaKg < -0.1) {
              weightSynergyText = `${deltaTxt} · Déficit en fase de Volumen`;
              weightSynergyTone = 'warning';
            } else {
              weightSynergyText = `${deltaTxt} · Peso estable en Volumen`;
              weightSynergyTone = 'neutral';
            }
          } else if (nutriPhase === 'definicion') {
            if (weightDeltaKg <= -0.1 && weightDeltaKg >= -0.8) {
              weightSynergyText = `${deltaTxt} · Alineado con Definición`;
              weightSynergyTone = 'positive';
            } else if (weightDeltaKg < -0.8) {
              weightSynergyText = `${deltaTxt} · Déficit agresivo`;
              weightSynergyTone = 'warning';
            } else if (weightDeltaKg > 0.15) {
              weightSynergyText = `${deltaTxt} · Superávit en Definición`;
              weightSynergyTone = 'warning';
            } else {
              weightSynergyText = `${deltaTxt} · Meseta en Definición`;
              weightSynergyTone = 'neutral';
            }
          } else {
            if (Math.abs(weightDeltaKg) <= 0.25) {
              weightSynergyText = `${deltaTxt} · Estable en Mantenimiento`;
              weightSynergyTone = 'positive';
            } else {
              weightSynergyText = `${deltaTxt} · Variación en Mantenimiento`;
              weightSynergyTone = 'warning';
            }
          }
        }

        // Sueño últimos 7 días con registro + evaluación no lineal (7–9 h saludable)
        const sleepGoal = Number(bio.dailySleepGoalH) || 8.0;
        const last7SleepEntries = series14d.slice(7).filter(x => x.sleepHours !== null);
        const last7QualityEntries = series14d.slice(7).filter(x => x.sleepQuality !== null);
        const avgSleep7d = last7SleepEntries.length > 0
          ? Number((last7SleepEntries.reduce((a, b) => a + b.sleepHours, 0) / last7SleepEntries.length).toFixed(2))
          : null;
        const avgQuality7d = last7QualityEntries.length > 0
          ? Number((last7QualityEntries.reduce((a, b) => a + b.sleepQuality, 0) / last7QualityEntries.length).toFixed(1))
          : null;

        const sleepEval = evalSleepRangeStatus(todayLog.sleepHours);
        const avgSleep7dEval = evalSleepRangeStatus(avgSleep7d);

        return {
          todayStr,
          todayLog,
          targetWeightKg: bio.targetWeightKg ?? null,
          dailyWaterGoalL: Number(bio.dailyWaterGoalL) || 2.5,
          dailySleepGoalH: sleepGoal,
          latestWeightKg,
          avg7dWeight,
          prev7dWeight,
          weightDaysCount7d: last7Weights.length,
          weightDaysCountPrev7d: prev7Weights.length,
          weightDeltaKg,
          nutriPhase,
          phaseLabel,
          weightSynergyText,
          weightSynergyTone,
          sleepEval,
          avgSleep7d,
          avgQuality7d,
          sleepDaysCount7d: last7SleepEntries.length,
          avgSleep7dEval,
          series14d
        };
      }

      // --------------------------------------------------------
      // OLA 2A: AGENDA CRONOLÓGICA DE HOY (FUENTE ÚNICA DE VERDAD)
      // --------------------------------------------------------
      function parseHourMinuteToMin(str) {
        if (!str || typeof str !== 'string') return null;
        const m = str.match(/(\d{1,2})[:.](\d{2})/);
        if (!m) return null;
        const hh = parseInt(m[1], 10);
        const mm = parseInt(m[2], 10);
        if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
        return hh * 60 + mm;
      }

      function formatMinToHHMM(mins) {
        const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
        return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
      }

      function isHabitScheduledOnDay(h, dayIdx) {
        if (!h || h.active === false || h.archived === true) return false;
        const dIdx = Number(dayIdx);
        if (Array.isArray(h.dailySlots)) {
          return Number(h.dailySlots[dIdx]) > 0;
        }
        if (Array.isArray(h.activeDays)) {
          return h.activeDays.includes(dIdx);
        }
        return true;
      }

      function buildTodayTimeline(st = state, refDate = new Date()) {
        const todayStr = toLocalYMD(refDate);
        const todayIdx = (refDate.getDay() + 6) % 7;
        const todayDateNum = refDate.getDate();
        const currentMonthNum = refDate.getMonth() + 1;
        const currentMonthStr = todayStr.slice(0, 7);
        const nowMin = refDate.getHours() * 60 + refDate.getMinutes();

        const wk = st && st.weeks && (st.weeks[st.currentWeek] || Object.values(st.weeks)[0]);
        const timedItems = [];
        const allDayItems = [];

        // 1. Clases del horario (scheduleTemplate[todayIdx]), omitidas en Modo sin clases
        const academicEnabled = !(st && (st.academicMode === 'no_classes' || (st.enabledModules && st.enabledModules.academic === false)));
        const todayClasses = (academicEnabled && st && Array.isArray(st.scheduleTemplate) && Array.isArray(st.scheduleTemplate[todayIdx]))
          ? st.scheduleTemplate[todayIdx]
          : [];
        const attArr = (wk && Array.isArray(wk.days) && wk.days[todayIdx] && Array.isArray(wk.days[todayIdx].attendance))
          ? wk.days[todayIdx].attendance
          : [];
        todayClasses.forEach((cls, idx) => {
          if (!cls) return;
          const parts = String(cls.time || '').split(/[-–]/);
          const startMin = parseHourMinuteToMin(parts[0] || '') ?? (9 * 60 + idx * 60);
          const endMin = parseHourMinuteToMin(parts[1] || '') ?? (startMin + 60);
          const att = attArr[idx];
          const status = att && att.status ? att.status : 'pending';
          timedItems.push({
            id: `cls_${cls.id || idx}`,
            kind: 'class',
            title: cls.subject || 'Clase',
            subtitle: cls.type === 'P' ? 'Práctica' : 'Teoría',
            timeLabel: `${formatMinToHHMM(startMin)}–${formatMinToHHMM(endMin)}`,
            startMin,
            endMin: Math.max(startMin + 15, endMin),
            done: status === 'attended' || status === 'present',
            status
          });
        });

        // 2. Hábitos con hora (filtrados estrictamente por días activos / dailySlots del día actual)
        const habits = (st && Array.isArray(st.customHabits)) ? st.customHabits : [];
        habits.forEach(h => {
          if (!isHabitScheduledOnDay(h, todayIdx)) return;
          const dayVal = wk && wk.customHabitsData && Array.isArray(wk.customHabitsData[h.id])
            ? wk.customHabitsData[h.id][todayIdx]
            : null;
          if (h.fixedHour) {
            const startMin = parseHourMinuteToMin(h.fixedHour);
            if (startMin !== null) {
              const isDone = Array.isArray(dayVal) ? dayVal.every(Boolean) : Boolean(dayVal);
              timedItems.push({
                id: `hab_${h.id}`,
                kind: 'habit',
                habitId: h.id,
                title: h.name || 'Hábito',
                subtitle: h.isReminderOnly ? 'Recordatorio' : 'Hábito programado',
                timeLabel: formatMinToHHMM(startMin),
                startMin,
                endMin: startMin + 30,
                done: isDone,
                status: isDone ? 'done' : 'pending'
              });
            }
          } else if (Array.isArray(h.slotLabels)) {
            const slotsToday = Array.isArray(h.dailySlots) ? Math.max(0, Number(h.dailySlots[todayIdx]) || 0) : h.slotLabels.length;
            h.slotLabels.slice(0, slotsToday).forEach((lbl, sIdx) => {
              const startMin = parseHourMinuteToMin(lbl);
              if (startMin !== null) {
                const isDone = Array.isArray(dayVal) ? Boolean(dayVal[sIdx]) : Boolean(dayVal);
                timedItems.push({
                  id: `hab_${h.id}_${sIdx}`,
                  kind: 'habit',
                  habitId: h.id,
                  slotIdx: sIdx,
                  title: `${h.name || 'Hábito'} (${lbl})`,
                  subtitle: 'Bloque diario',
                  timeLabel: formatMinToHHMM(startMin),
                  startMin,
                  endMin: startMin + 25,
                  done: isDone,
                  status: isDone ? 'done' : 'pending'
                });
              }
            });
          }
        });

        // 3. Hitos y Tareas con fecha de hoy (o vencidas no completadas) desde state.lists
        const listsObj = (st && st.lists) ? st.lists : {};
        const scanListNodes = (nodes, cat) => {
          if (!Array.isArray(nodes)) return;
          nodes.forEach(node => {
            if (!node || node.archived) return;
            const isDone = node.done === true || node.status === 'done';
            if (node.date === todayStr && !isDone) {
              const startMin = parseHourMinuteToMin(node.time || '');
              if (startMin !== null) {
                timedItems.push({
                  id: `task_${cat}_${node.id}`,
                  kind: 'task',
                  listCat: cat,
                  taskId: node.id,
                  title: node.title || 'Tarea',
                  subtitle: cat.charAt(0).toUpperCase() + cat.slice(1),
                  timeLabel: formatMinToHHMM(startMin),
                  startMin,
                  endMin: startMin + 30,
                  done: false,
                  status: 'pending'
                });
              } else {
                allDayItems.push({
                  id: `task_${cat}_${node.id}`,
                  kind: 'task',
                  listCat: cat,
                  taskId: node.id,
                  title: node.title || 'Tarea',
                  subtitle: cat.charAt(0).toUpperCase() + cat.slice(1)
                });
              }
            }
            if (Array.isArray(node.children)) scanListNodes(node.children, cat);
          });
        };
        ['entregas', 'objetivos', 'notas', 'compras'].forEach(cat => scanListNodes(listsObj[cat], cat));

        // 4. Vencimientos de pagos hoy (monthlyFixedItems + plannedExpenses)
        const fixedItems = (st && Array.isArray(st.monthlyFixedItems)) ? st.monthlyFixedItems : [];
        fixedItems.forEach(f => {
          if (!f || f.paused) return;
          if (Number(f.dueDay) === todayDateNum && f.lastChargedMonth !== currentMonthStr) {
            const freq = f.frequency || 'monthly';
            const sm = Number(f.startMonth) || currentMonthNum;
            const diffM = (currentMonthNum - sm + 12) % 12;
            const dueThisMonth = freq === 'monthly' || (freq === 'bimonthly' && diffM % 2 === 0) || (freq === 'quarterly' && diffM % 3 === 0) || (freq === 'annual' && diffM === 0);
            if (dueThisMonth && !f.paid) {
              allDayItems.push({
                id: `fix_${f.id}`,
                kind: 'payment',
                title: `${f.name} (${(Number(f.amount) || 0).toFixed(2)} €)`,
                subtitle: 'Vencimiento fijo hoy'
              });
            }
          }
        });
        const planned = (st && Array.isArray(st.plannedExpenses)) ? st.plannedExpenses : [];
        planned.forEach(p => {
          if (p && p.status === 'planned' && p.date === todayStr) {
            allDayItems.push({
              id: `plan_${p.id}`,
              kind: 'payment',
              title: `${p.concept || 'Gasto previsto'} (${(Number(p.amount) || 0).toFixed(2)} €)`,
              subtitle: 'Gasto planificado hoy'
            });
          }
        });

        timedItems.sort((a, b) => a.startMin - b.startMin);

        // Calcular únicamente huecos reales >= 90m entre 08:00 y 22:00 (ocultos por defecto en la UI)
        const MIN_GAP_MIN = 90;
        const freeGaps = [];
        const dayStart = 8 * 60;
        const dayEnd = 22 * 60;
        let cursor = dayStart;
        timedItems.forEach(item => {
          if (item.startMin - cursor >= MIN_GAP_MIN) {
            freeGaps.push({
              id: `gap_${cursor}_${item.startMin}`,
              kind: 'gap',
              startMin: cursor,
              endMin: item.startMin,
              durationMin: item.startMin - cursor,
              timeLabel: `${formatMinToHHMM(cursor)}–${formatMinToHHMM(item.startMin)}`
            });
          }
          if (item.endMin > cursor) cursor = item.endMin;
        });
        if (dayEnd - cursor >= MIN_GAP_MIN) {
          freeGaps.push({
            id: `gap_${cursor}_${dayEnd}`,
            kind: 'gap',
            startMin: cursor,
            endMin: dayEnd,
            durationMin: dayEnd - cursor,
            timeLabel: `${formatMinToHHMM(cursor)}–${formatMinToHHMM(dayEnd)}`
          });
        }

        const timelineRows = [...timedItems.map(it => ({ ...it, isGap: false })), ...freeGaps.map(g => ({ ...g, isGap: true }))]
          .sort((a, b) => a.startMin - b.startMin);

        return {
          dateStr: todayStr,
          nowMin,
          timedItems,
          allDayItems,
          freeGaps,
          timelineRows
        };
      }

      // --------------------------------------------------------
      // OLA 2A: DIARIO DE ENFOQUE Y DEEP WORK (FOCUS SESSIONS)
      // --------------------------------------------------------
      function computeFocusStats(st = state, range = 'today', refDate = new Date()) {
        const allSessions = (st && Array.isArray(st.focusSessions)) ? st.focusSessions : [];
        const todayStr = toLocalYMD(refDate);
        const weekStart = new Date(refDate);
        const dayOffset = (refDate.getDay() + 6) % 7;
        weekStart.setDate(refDate.getDate() - dayOffset);
        weekStart.setHours(0, 0, 0, 0);
        const weekStartMs = weekStart.getTime();

        const filtered = allSessions.filter(s => {
          if (!s) return false;
          if (range === 'today') return s.dateStr === todayStr;
          if (range === 'week') return (Number(s.endedAt) || 0) >= weekStartMs;
          return true;
        });

        const totalSeconds = filtered.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
        const hourlyMinutes = Array(24).fill(0);
        filtered.forEach(s => {
          const hr = Number.isFinite(Number(s.hourOfDay)) ? Number(s.hourOfDay) : new Date(s.startedAt || s.endedAt || Date.now()).getHours();
          if (hr >= 0 && hr <= 23) hourlyMinutes[hr] += Math.round((Number(s.durationSec) || 0) / 60);
        });

        let peakHourStart = null;
        let peakHourMins = 0;
        for (let h = 0; h < 24; h++) {
          if (hourlyMinutes[h] > peakHourMins) {
            peakHourMins = hourlyMinutes[h];
            peakHourStart = h;
          }
        }
        const peakHourRange = peakHourStart !== null
          ? `${String(peakHourStart).padStart(2, '0')}:00–${String((peakHourStart + 1) % 24).padStart(2, '0')}:00`
          : '—';

        // Racha diaria de foco (días consecutivos con >=1 sesión hasta hoy o ayer)
        const activeDates = new Set(allSessions.map(s => s && s.dateStr).filter(Boolean));
        let focusStreakDays = 0;
        const probe = new Date(refDate);
        if (!activeDates.has(toLocalYMD(probe))) {
          probe.setDate(probe.getDate() - 1);
        }
        while (activeDates.has(toLocalYMD(probe))) {
          focusStreakDays++;
          probe.setDate(probe.getDate() - 1);
        }

        return {
          range,
          sessions: filtered,
          sessionCount: filtered.length,
          totalSeconds,
          totalHours: totalSeconds / 3600,
          hourlyMinutes,
          peakHourStart,
          peakHourRange,
          focusStreakDays
        };
      }

      // --------------------------------------------------------
      // OLA 2B: RECÁLCULO EN CASCADA IDEMPOTENTE (REGLA 5.2)
      // --------------------------------------------------------
      function recalculateCascadeFromWeek(startWeekNum = 1, st = state) {
        if (!st || !st.weeks || typeof st.weeks !== 'object') {
          return { weeksProcessed: 0, totalPiggyDelta: 0, currentCarryOver: 0, streaks: {} };
        }
        const startNum = Math.max(1, Number(startWeekNum) || 1);
        const curNum = Number(st.currentWeek) || startNum;
        const weekNums = Object.keys(st.weeks).map(Number).filter(n => !isNaN(n) && n >= startNum && n <= curNum).sort((a, b) => a - b);

        if (!st.piggyBank || typeof st.piggyBank !== 'object') st.piggyBank = { balance: 0, history: [] };
        if (!Array.isArray(st.piggyBank.history)) st.piggyBank.history = [];

        let weeksProcessed = 0;
        let totalPiggyDelta = 0;

        weekNums.forEach(wn => {
          const wk = st.weeks[wn];
          if (!wk) return;
          if (wk.isClosed && wn < curNum) {
            weeksProcessed++;
            const m = calculateWeekMetrics(wk);
            const surplus = Math.max(0, Number((m.budget - m.spent).toFixed(2)));
            const prevDist = wk.surplusDistribution || {};
            const prevPiggy = Number(prevDist.piggy) || 0;
            const prevCarry = Number(prevDist.carryNext) || 0;
            const prevTotal = prevPiggy + prevCarry;
            const piggyRatio = prevTotal > 0 ? Math.max(0, Math.min(1, prevPiggy / prevTotal)) : 0.5;

            const newPiggy = Number((surplus * piggyRatio).toFixed(2));
            const newCarry = Number((surplus - newPiggy).toFixed(2));

            // Localizar entrada de cierre de semana (idempotente, sin tocar ingresos/retiros manuales)
            const noteLegacy = `Sobrante Semana #${wn}`;
            const histIdx = st.piggyBank.history.findIndex(h => h && (
              (h.source === 'close_week' && Number(h.weekNum) === wn) ||
              (!h.source && h.note === noteLegacy)
            ));
            const recordedPiggy = histIdx >= 0 ? (Number(st.piggyBank.history[histIdx].amount) || 0) : 0;
            const deltaPiggy = Number((newPiggy - recordedPiggy).toFixed(2));

            if (deltaPiggy !== 0) {
              st.piggyBank.balance = Number(((Number(st.piggyBank.balance) || 0) + deltaPiggy).toFixed(2));
              totalPiggyDelta = Number((totalPiggyDelta + deltaPiggy).toFixed(2));
            }

            if (newPiggy > 0) {
              if (histIdx >= 0) {
                st.piggyBank.history[histIdx].amount = newPiggy;
                st.piggyBank.history[histIdx].source = 'close_week';
                st.piggyBank.history[histIdx].weekNum = wn;
              } else {
                st.piggyBank.history.push({
                  id: `pig_cw_${wn}`,
                  date: wk.closedAt || new Date().toISOString(),
                  amount: newPiggy,
                  note: noteLegacy,
                  source: 'close_week',
                  weekNum: wn
                });
              }
            } else if (histIdx >= 0) {
              st.piggyBank.history.splice(histIdx, 1);
            }

            wk.surplusDistribution = { piggy: newPiggy, carryNext: newCarry };

            // Propagar arrastre a la semana siguiente sin duplicar el presupuesto base
            const nextWk = st.weeks[wn + 1];
            if (nextWk) {
              const oldCarry = Number(nextWk.carriedOverAmount) || 0;
              const baseBudget = Number(((Number(nextWk.budgetLimit) || 0) - oldCarry).toFixed(2));
              nextWk.carriedOverAmount = newCarry;
              nextWk.budgetLimit = Number(Math.max(0, baseBudget + newCarry).toFixed(2));
            }
          }
        });

        const curWk = st.weeks[curNum];
        const currentCarryOver = curWk ? (Number(curWk.carriedOverAmount) || 0) : 0;
        const streaks = (typeof calculateStreaks === 'function') ? calculateStreaks() : {};

        return {
          weeksProcessed,
          totalPiggyDelta,
          currentCarryOver,
          streaks
        };
      }

      // --------------------------------------------------------
      // OLA 2B: CIERRE EJECUTIVO CRUZADO (SEMANAL | MENSUAL)
      // --------------------------------------------------------
      function computeExecutiveSummary(st = state, scope = 'weekly', refDate = new Date()) {
        const now = refDate instanceof Date ? refDate : new Date();
        const isMonthly = scope === 'monthly';
        const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const weeksObj = (st && st.weeks) || {};
        const allWeeks = Object.values(weeksObj).filter(Boolean).sort((a, b) => a.weekNum - b.weekNum);

        let targetWeeks = [];
        let dateKeys = [];

        if (!isMonthly) {
          const activeWk = weeksObj[st.viewingWeek] || weeksObj[st.currentWeek] || allWeeks[allWeeks.length - 1];
          if (activeWk) {
            targetWeeks = [activeWk];
            for (let i = 0; i < 7; i++) {
              const iso = getWeekDayIsoDate(activeWk.weekNum, i, st);
              if (iso) dateKeys.push(iso);
            }
          }
        } else {
          // Mes actual: incluir todas las semanas que tengan al menos un día en curMonthKey
          allWeeks.forEach(wk => {
            let overlaps = false;
            for (let i = 0; i < 7; i++) {
              const iso = getWeekDayIsoDate(wk.weekNum, i, st);
              if (iso && iso.startsWith(curMonthKey)) {
                overlaps = true;
                dateKeys.push(iso);
              }
            }
            if (overlaps) targetWeeks.push(wk);
          });
          if (targetWeeks.length === 0 && allWeeks.length > 0) {
            targetWeeks = [allWeeks[allWeeks.length - 1]];
          }
        }

        // 1. Estudio y Score
        let studyHours = 0;
        let studyGoalHours = 0;
        let spent = 0;
        let budgetTotal = 0;
        let scoreSum = 0;
        let gymSessions = 0;
        let runKm = 0;

        targetWeeks.forEach(wk => {
          const m = calculateWeekMetrics(wk);
          studyHours += m.studyReal || 0;
          studyGoalHours += m.studyGoal || 0;
          spent += m.spent || 0;
          budgetTotal += m.budget || 0;
          scoreSum += m.score || 0;
          gymSessions += m.gymReal || 0;
          runKm += m.runKmReal || 0;
        });
        const avgScore = targetWeeks.length > 0 ? Math.round(scoreSum / targetWeeks.length) : 0;
        const studyPct = studyGoalHours > 0 ? Math.round((studyHours / studyGoalHours) * 100) : 0;

        // 2. Enfoque Pomodoro
        const allFocus = (st && Array.isArray(st.focusSessions)) ? st.focusSessions : [];
        const dateSet = new Set(dateKeys);
        const scopedFocus = allFocus.filter(s => s && s.dateStr && (isMonthly ? s.dateStr.startsWith(curMonthKey) : dateSet.has(s.dateStr)));
        const focusSeconds = scopedFocus.reduce((acc, s) => acc + (Number(s.durationSec) || 0), 0);
        const focusHours = focusSeconds / 3600;

        // 3. Biometría: Sueño (7-9h) y tendencia de peso
        const bioMap = (st && st.biometrics && typeof st.biometrics === 'object') ? st.biometrics : {};
        const bioKeys = Object.keys(bioMap).filter(k => isMonthly ? k.startsWith(curMonthKey) : dateSet.has(k)).sort();
        const sleepVals = [];
        const weightVals = [];
        bioKeys.forEach(k => {
          const entry = bioMap[k];
          if (!entry) return;
          if (entry.sleepHours !== null && entry.sleepHours !== undefined && entry.sleepHours !== '' && Number(entry.sleepHours) > 0) {
            sleepVals.push(Number(entry.sleepHours));
          }
          if (entry.weightKg !== null && entry.weightKg !== undefined && entry.weightKg !== '' && Number(entry.weightKg) > 0) {
            weightVals.push({ date: k, kg: Number(entry.weightKg) });
          }
        });
        const avgSleepHours = sleepVals.length > 0 ? Number((sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length).toFixed(2)) : null;
        const sleepInRangeDays = sleepVals.filter(h => h >= 7 && h <= 9).length;
        const sleepEval = avgSleepHours !== null ? evalSleepRangeStatus(avgSleepHours) : { status: 'neutral', label: 'Sin datos' };
        const weightStart = weightVals.length > 0 ? weightVals[0].kg : null;
        const weightEnd = weightVals.length > 0 ? weightVals[weightVals.length - 1].kg : null;
        const weightDeltaKg = (weightStart !== null && weightEnd !== null && weightVals.length >= 2)
          ? Number((weightEnd - weightStart).toFixed(2))
          : null;

        // 4. Flujo financiero (mensual usa ingresos del mes; semanal usa tope semanal)
        let incomeOrBudget = budgetTotal;
        if (isMonthly) {
          const mEntry = (st.monthlyIncomes && st.monthlyIncomes[curMonthKey]) || null;
          const baseInc = (mEntry && mEntry.base !== undefined && mEntry.base !== null && mEntry.base !== '')
            ? (Number(mEntry.base) || 0)
            : (Number(st.financeSettings?.monthlyIncome) || 0);
          const extraInc = (mEntry && Array.isArray(mEntry.extras))
            ? mEntry.extras.reduce((acc, x) => acc + (Number(x && x.amount) || 0), 0)
            : 0;
          incomeOrBudget = Number((baseInc + extraInc).toFixed(2)) || budgetTotal;
        }
        const netBalance = Number((incomeOrBudget - spent).toFixed(2));
        const savingsRatePct = incomeOrBudget > 0 ? Math.round((netBalance / incomeOrBudget) * 100) : 0;

        // 5. Diagnóstico cruzado objetivo (máx. 3 puntos)
        const insights = [];
        if (avgSleepHours !== null) {
          const sleepTxt = formatHoursToHMin(avgSleepHours);
          if (avgSleepHours >= 7 && avgSleepHours <= 9) {
            insights.push(`Descanso medio en rango objetivo (${sleepTxt}, ${sleepInRangeDays}/${sleepVals.length} días en 7–9h) sosteniendo ${formatHoursToHMin(studyHours)} de estudio.`);
          } else {
            insights.push(`Descanso medio fuera de rango (${sleepTxt}): conviene estabilizar entre 7h y 9h para proteger el rendimiento.`);
          }
        }
        if (focusHours > 0 && studyHours > 0) {
          const focusShare = Math.min(100, Math.round((focusHours / studyHours) * 100));
          insights.push(`El enfoque Pomodoro (${formatHoursToHMin(focusHours, true)} en ${scopedFocus.length} bloques) representa el ${focusShare}% de tu estudio total.`);
        }
        if (incomeOrBudget > 0) {
          insights.push(netBalance >= 0
            ? `Balance positivo de +${netBalance.toFixed(2)} € (${savingsRatePct}% sobre ${isMonthly ? 'ingresos del mes' : 'tope semanal'}).`
            : `Desviación de ${netBalance.toFixed(2)} € respecto al ${isMonthly ? 'ingreso mensual' : 'tope semanal'}.`);
        }

        return {
          scope: isMonthly ? 'monthly' : 'weekly',
          periodLabel: isMonthly ? curMonthKey : (targetWeeks[0] ? `Semana #${targetWeeks[0].weekNum}` : 'Semana actual'),
          weeksCount: targetWeeks.length,
          avgScore,
          studyHours: Number(studyHours.toFixed(2)),
          studyGoalHours: Number(studyGoalHours.toFixed(2)),
          studyPct,
          focusHours: Number(focusHours.toFixed(2)),
          focusSessionsCount: scopedFocus.length,
          gymSessions,
          runKm: Number(runKm.toFixed(1)),
          avgSleepHours,
          sleepDaysLogged: sleepVals.length,
          sleepInRangeDays,
          sleepStatus: sleepEval.status,
          weightStart,
          weightEnd,
          weightDeltaKg,
          spent: Number(spent.toFixed(2)),
          incomeOrBudget: Number(incomeOrBudget.toFixed(2)),
          netBalance,
          savingsRatePct,
          insights
        };
      }

      // =========================================================================
      // MOTOR DE RUNNING: INTERVALOS/SERIES, ESFUERZOS Y PERFIL FISIOLÓGICO
      // =========================================================================
      const _FALLBACK_RUNNING_EFFORT_TYPES = [
        { key: 'easy', label: 'Suave / Regenerativo', shortLabel: 'Suave', zone: 'aerobic', legacyType: 'Recuperación' },
        { key: 'base', label: 'Aeróbico / Base', shortLabel: 'Base', zone: 'aerobic', legacyType: 'Rodaje' },
        { key: 'long', label: 'Tirada larga', shortLabel: 'Tirada', zone: 'aerobic', legacyType: 'Tirada Larga' },
        { key: 'tempo', label: 'Tempo / Umbral', shortLabel: 'Tempo', zone: 'quality', legacyType: 'Tempo' },
        { key: 'fartlek', label: 'Fartlek / Cambios', shortLabel: 'Fartlek', zone: 'quality', legacyType: 'Fartlek' },
        { key: 'intervals', label: 'Series / Intervalos', shortLabel: 'Series', zone: 'quality', legacyType: 'Series' },
        { key: 'race', label: 'Competición / Cross', shortLabel: 'Competición', zone: 'quality', legacyType: 'Cross' }
      ];

      function parsePaceToSecPerKm(rawPace) {
        if (rawPace === null || rawPace === undefined) return 0;
        const clean = String(rawPace).trim().replace(/,/g, '.').replace(/\s*(min\/km|\/km)$/i, '');
        if (!clean) return 0;
        if (clean.includes(':')) {
          const parts = clean.split(':');
          const mins = parseInt(parts[0], 10);
          const secs = parseInt(parts[1], 10);
          if (!Number.isFinite(mins) || mins < 0 || !Number.isFinite(secs) || secs < 0 || secs >= 60) return 0;
          return mins * 60 + secs;
        }
        const dec = parseFloat(clean);
        if (!Number.isFinite(dec) || dec <= 0) return 0;
        return Math.round(dec * 60);
      }

      function formatSecPerKmPace(totalSec) {
        const s = Math.round(Number(totalSec) || 0);
        if (s <= 0 || !Number.isFinite(s)) return '—';
        const mins = Math.floor(s / 60);
        const secs = s % 60;
        return `${mins}:${String(secs).padStart(2, '0')} min/km`;
      }

      function calculateRunIntervalsMetrics(intervals) {
        if (!intervals || typeof intervals !== 'object' || !intervals.enabled) {
          return { enabled: false, workKm: 0, totalKm: 0, estimatedDurationMin: 0, avgPaceStr: '—', workDurationMin: 0, blockCount: 0 };
        }
        const warmupKm = Math.max(0, Number(intervals.warmupKm) || 0);
        const cooldownKm = Math.max(0, Number(intervals.cooldownKm) || 0);
        const blocks = (Array.isArray(intervals.blocks) && intervals.blocks.length > 0)
          ? intervals.blocks
          : [{
              kind: 'intervals',
              reps: intervals.reps,
              mode: intervals.mode,
              distanceM: intervals.distanceM,
              repTimeSec: intervals.repTimeSec,
              targetPace: intervals.targetPace,
              restSec: intervals.restSec
            }];

        let sumWorkKm = 0;
        let sumWorkMin = 0;
        let sumRestMin = 0;
        let weightedPaceAcc = 0;
        let weightedPaceDiv = 0;

        blocks.forEach((b) => {
          if (!b || typeof b !== 'object') return;
          const kind = (b.kind === 'steady' || b.kind === 'fartlek' || b.kind === 'intervals') ? b.kind : 'intervals';
          const reps = kind === 'steady'
            ? Math.max(1, Math.min(20, parseInt(b.reps, 10) || 1))
            : Math.max(1, Math.min(50, parseInt(b.reps, 10) || 1));
          const fastIsTime = (b.fastUnit === 'time') || (b.fastUnit !== 'm' && b.mode === 'time');
          const mode = fastIsTime ? 'time' : 'distance';
          const distanceM = Math.max(0, Number(b.distanceM) || 0);
          const repTimeSec = Math.max(0, Number(b.repTimeSec) || 0);
          const paceSec = parsePaceToSecPerKm(b.targetPace);
          const restSec = Math.max(0, Number(b.restSec) || 0);

          let bKm = 0;
          let bMin = 0;
          if (mode === 'time') {
            bMin = (reps * repTimeSec) / 60;
            bKm = paceSec > 0 ? (reps * repTimeSec) / paceSec : 0;
          } else {
            bKm = (reps * distanceM) / 1000;
            if (paceSec > 0) bMin = (bKm * paceSec) / 60;
            else if (repTimeSec > 0) bMin = (reps * repTimeSec) / 60;
          }

          if (kind === 'fartlek') {
            const recIsDist = (b.recoveryUnit === 'm') || (b.recoveryUnit !== 'time' && b.recoveryMode === 'distance');
            const recMode = recIsDist ? 'distance' : 'time';
            const recDistM = Math.max(0, Number(b.recoveryDistanceM) || 0);
            const recTimeSec = Math.max(0, Number(b.recoveryTimeSec) || 0);
            const recPaceSec = parsePaceToSecPerKm(b.recoveryPace) || (paceSec > 0 ? paceSec + 75 : 345);
            let recKm = 0;
            let recMin = 0;
            if (recMode === 'distance' && recDistM > 0) {
              recKm = (reps * recDistM) / 1000;
              recMin = (recKm * recPaceSec) / 60;
            } else if (recTimeSec > 0) {
              recMin = (reps * recTimeSec) / 60;
              recKm = recPaceSec > 0 ? (reps * recTimeSec) / recPaceSec : 0;
            }
            bKm += recKm;
            bMin += recMin;
          } else if (kind === 'intervals' && reps > 1 && restSec > 0) {
            sumRestMin += ((reps - 1) * restSec) / 60;
          } else if (kind === 'steady' && reps > 1 && restSec > 0) {
            sumRestMin += ((reps - 1) * restSec) / 60;
          }

          sumWorkKm += bKm;
          sumWorkMin += bMin;
          if (paceSec > 0 && (bKm > 0 || bMin > 0)) {
            const wFactor = Math.max(0.1, bMin || bKm);
            weightedPaceAcc += paceSec * wFactor;
            weightedPaceDiv += wFactor;
          }
        });

        const baseFastPace = weightedPaceDiv > 0 ? Math.round(weightedPaceAcc / weightedPaceDiv) : 0;
        const totalKm = Number((warmupKm + sumWorkKm + cooldownKm).toFixed(2));
        const easyPaceSec = baseFastPace > 0 ? (baseFastPace + 60) : 345;
        const warmCoolMin = ((warmupKm + cooldownKm) * easyPaceSec) / 60;
        const estimatedDurationMin = Number((sumWorkMin + warmCoolMin + sumRestMin).toFixed(1));
        const avgPaceSec = (totalKm > 0 && estimatedDurationMin > 0) ? Math.round((estimatedDurationMin * 60) / totalKm) : 0;

        return {
          enabled: true,
          blockCount: blocks.length,
          reps: blocks[0] ? (parseInt(blocks[0].reps, 10) || 1) : 1,
          mode: blocks[0] && blocks[0].mode === 'time' ? 'time' : 'distance',
          workKm: Number(sumWorkKm.toFixed(2)),
          workDurationMin: Number(sumWorkMin.toFixed(1)),
          totalKm,
          estimatedDurationMin,
          avgPaceStr: formatSecPerKmPace(avgPaceSec)
        };
      }

      function formatRunBlockPart(mode, distanceM, repTimeSec) {
        if (mode === 'time') {
          const sec = Math.max(0, Math.round(Number(repTimeSec) || 0));
          if (sec >= 60 && sec % 60 === 0) return `${sec / 60}'`;
          if (sec >= 60) return `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"`;
          return `${sec}"`;
        }
        const dist = Math.max(0, Math.round(Number(distanceM) || 0));
        return (dist >= 1000 && dist % 100 === 0)
          ? `${dist % 1000 === 0 ? dist / 1000 : (dist / 1000).toFixed(1)}km`
          : `${dist}m`;
      }

      function formatRunIntervalsSummary(intervals) {
        if (!intervals || typeof intervals !== 'object' || !intervals.enabled) return '';
        const blocks = (Array.isArray(intervals.blocks) && intervals.blocks.length > 0)
          ? intervals.blocks
          : [{
              kind: 'intervals',
              reps: intervals.reps,
              mode: intervals.mode,
              distanceM: intervals.distanceM,
              repTimeSec: intervals.repTimeSec,
              restSec: intervals.restSec
            }];

        const parts = blocks.map((b) => {
          if (!b || typeof b !== 'object') return '';
          const kind = (b.kind === 'steady' || b.kind === 'fartlek' || b.kind === 'intervals') ? b.kind : 'intervals';
          const reps = Math.max(1, parseInt(b.reps, 10) || 1);
          const fastIsTime = (b.fastUnit === 'time') || (b.fastUnit !== 'm' && b.mode === 'time');
          const repPart = formatRunBlockPart(fastIsTime ? 'time' : 'distance', b.distanceM, b.repTimeSec);
          if (kind === 'steady') {
            return reps > 1 ? `${reps}×${repPart}` : `${repPart}`;
          }
          if (kind === 'fartlek') {
            const recIsDist = (b.recoveryUnit === 'm') || (b.recoveryUnit !== 'time' && b.recoveryMode === 'distance');
            const recPart = formatRunBlockPart(recIsDist ? 'distance' : 'time', b.recoveryDistanceM, b.recoveryTimeSec);
            return `${reps}×(${repPart}+${recPart})`;
          }
          const rest = Math.max(0, Math.round(Number(b.restSec) || 0));
          const restPart = (blocks.length === 1 && rest > 0)
            ? (rest >= 60 && rest % 60 === 0 ? ` · rec ${rest / 60}'` : ` · rec ${rest}"`)
            : '';
          return `${reps}×${repPart}${restPart}`;
        }).filter(Boolean);

        return parts.join(' + ');
      }

      function resolveRunEffortType(sess) {
        const defs = (typeof RUNNING_EFFORT_TYPES !== 'undefined' && Array.isArray(RUNNING_EFFORT_TYPES))
          ? RUNNING_EFFORT_TYPES
          : _FALLBACK_RUNNING_EFFORT_TYPES;
        const validKeys = new Set(defs.map(d => d.key));
        if (sess && typeof sess === 'object' && sess.effortType) {
          const clean = String(sess.effortType).trim().toLowerCase();
          if (validKeys.has(clean)) return clean;
        }
        // Regla explícita de retrocompatibilidad: carreras antiguas sin effortType cuentan como 'base'
        return 'base';
      }

      function getRunSessionEffectiveKm(sess) {
        if (!sess || typeof sess !== 'object') return 0;
        const directKm = Number(sess.km) || 0;
        if (directKm > 0) return directKm;
        if (sess.intervals && sess.intervals.enabled) {
          return calculateRunIntervalsMetrics(sess.intervals).totalKm || 0;
        }
        return 0;
      }

      function computeRunningPhysiologyProfile(weeksToScan = [], opts = {}) {
        const defs = (typeof RUNNING_EFFORT_TYPES !== 'undefined' && Array.isArray(RUNNING_EFFORT_TYPES))
          ? RUNNING_EFFORT_TYPES
          : _FALLBACK_RUNNING_EFFORT_TYPES;
        const mapByKey = {};
        const byEffort = defs.map(d => {
          const entry = {
            key: d.key,
            label: d.label,
            shortLabel: d.shortLabel,
            zone: d.zone,
            km: 0,
            sessions: 0,
            pct: 0
          };
          mapByKey[d.key] = entry;
          return entry;
        });

        const weeksArr = (Array.isArray(weeksToScan) ? weeksToScan : [weeksToScan]).filter(Boolean);
        const weeksCount = Math.max(1, weeksArr.length);
        let totalKmRaw = 0;
        let totalSessions = 0;
        let rpeSum = 0;
        let rpeSessionsCount = 0;
        let trainingLoadRaw = 0;

        const addRunEntry = (effortKey, kmVal, rpeVal) => {
          const bucket = mapByKey[effortKey] || mapByKey.base;
          const km = Math.max(0, Number(kmVal) || 0);
          bucket.km = Number((bucket.km + km).toFixed(2));
          bucket.sessions += 1;
          totalKmRaw += km;
          totalSessions += 1;
          const rNum = Number(rpeVal);
          if (rpeVal !== null && rpeVal !== undefined && rpeVal !== '' && Number.isFinite(rNum) && rNum >= 1 && rNum <= 10) {
            rpeSum += rNum;
            rpeSessionsCount += 1;
            trainingLoadRaw += km * rNum;
          }
        };

        weeksArr.forEach(w => {
          if (!w || !Array.isArray(w.days)) return;
          w.days.forEach(d => {
            if (!d) return;
            if (d.run && (Number(d.run.sessions) > 0 || Number(d.run.km) > 0)) {
              const sessCount = Math.max(1, Number(d.run.sessions) || 0);
              let recordedDayKm = 0;
              for (let sIdx = 1; sIdx <= sessCount; sIdx++) {
                const sess = d.run[`s${sIdx}`];
                if (!sess) continue;
                let sKm = getRunSessionEffectiveKm(sess);
                if (sIdx === 1 && sessCount === 1 && sKm <= 0 && (Number(d.run.km) || 0) > 0) {
                  sKm = Number(d.run.km) || 0;
                }
                if (sKm <= 0 && Number(d.run.sessions) <= 0) continue;
                recordedDayKm += sKm;
                addRunEntry(resolveRunEffortType(sess), sKm, sess.rpe);
              }
              if (recordedDayKm <= 0 && (Number(d.run.km) || 0) > 0 && sessCount === 1 && !d.run.s1) {
                addRunEntry('base', Number(d.run.km) || 0, null);
              }
            }

            if (d.gym && Number(d.gym.sessions) > 0) {
              for (let sIdx = 1; sIdx <= d.gym.sessions; sIdx++) {
                const gSess = d.gym[`s${sIdx}`];
                if (!gSess || !gSess.cardio || !gSess.cardio.enabled) continue;
                const cKm = Number(gSess.cardio.km) || 0;
                if (cKm <= 0) continue;
                const cType = gSess.cardio.type === 'series' ? 'intervals' : (gSess.cardio.type === 'tirada' ? 'long' : 'base');
                addRunEntry(cType, cKm, gSess.rpe);
              }
            }
          });
        });

        const totalKm = Number(totalKmRaw.toFixed(1));
        const pctDenominator = totalKmRaw > 0 ? totalKmRaw : totalSessions;

        let aerobicKmRaw = 0;
        let aerobicSessions = 0;
        let qualityKmRaw = 0;
        let qualitySessions = 0;

        byEffort.forEach(item => {
          const itemWeight = totalKmRaw > 0 ? item.km : item.sessions;
          item.pct = pctDenominator > 0 ? Math.round((itemWeight / pctDenominator) * 100) : 0;
          item.km = Number(item.km.toFixed(1));
          if (item.zone === 'aerobic') {
            aerobicKmRaw += item.km;
            aerobicSessions += item.sessions;
          } else {
            qualityKmRaw += item.km;
            qualitySessions += item.sessions;
          }
        });

        const aerobicKm = Number(aerobicKmRaw.toFixed(1));
        const qualityKm = Number(qualityKmRaw.toFixed(1));
        const aerobicWeight = totalKmRaw > 0 ? aerobicKmRaw : aerobicSessions;
        const qualityWeight = totalKmRaw > 0 ? qualityKmRaw : qualitySessions;
        const aerobicPct = pctDenominator > 0 ? Math.round((aerobicWeight / pctDenominator) * 100) : 0;
        const qualityPct = pctDenominator > 0 ? Math.max(0, 100 - aerobicPct) : 0;

        const avgRpe = rpeSessionsCount > 0 ? Number((rpeSum / rpeSessionsCount).toFixed(1)) : null;
        const trainingLoad = Math.round(trainingLoadRaw);

        let balanceLabel = 'Sin sesiones registradas';
        let balanceText = 'Registra carreras con tipo de esfuerzo y RPE para medir tu reparto aeróbico / calidad.';
        let balanceTone = 'muted';

        if (totalSessions > 0) {
          if (aerobicPct >= 70 && qualityPct >= 10 && qualityPct <= 30) {
            balanceLabel = `Distribución polarizada óptima (${aerobicPct}/${qualityPct})`;
            balanceText = 'Modelo 80/20 equilibrado: buena base aeróbica sosteniendo los estímulos de umbral y VO2.';
            balanceTone = 'positive';
          } else if (qualityPct > 35) {
            balanceLabel = `Alta densidad de calidad (${qualityPct}%)`;
            balanceText = 'Gran carga anaeróbica y de umbral. Añade rodajes suaves (easy) para asimilar mejor.';
            balanceTone = 'accent';
          } else if (qualityPct === 0) {
            balanceLabel = '100% construcción aeróbica';
            balanceText = 'Base continua sin sesiones de calidad en este tramo. Ideal en fase de volumen o recuperación.';
            balanceTone = 'main';
          } else {
            balanceLabel = `Reparto equilibrado (${aerobicPct}/${qualityPct})`;
            balanceText = `${aerobicKm} km aeróbicos y ${qualityKm} km de calidad en ${totalSessions} ${totalSessions === 1 ? 'sesión' : 'sesiones'}.`;
            balanceTone = 'main';
          }
        }

        return {
          scope: opts.scope === 'historic' ? 'historic' : 'week',
          weeksCount,
          totalKm,
          weeklyAvgKm: Number((totalKmRaw / weeksCount).toFixed(1)),
          totalSessions,
          byEffort,
          activeEfforts: byEffort.filter(e => e.km > 0 || e.sessions > 0),
          aerobicKm,
          aerobicSessions,
          aerobicPct,
          qualityKm,
          qualitySessions,
          qualityPct,
          avgRpe,
          rpeSessionsCount,
          trainingLoad,
          balanceLabel,
          balanceText,
          balanceTone
        };
      }

      // ========================================================
      // ANÁLISIS DE FINANZAS POR CATEGORÍA Y CONCEPTO (FUNCIONES PURAS)
      // ========================================================
      function normalizeFinanceText(raw) {
        return String(raw || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')
          .trim();
      }

      function _cleanFinanceCategoryLabel(raw, fallback = 'Otros') {
        const cleaned = (typeof stripCategoryEmoji === 'function')
          ? stripCategoryEmoji(raw)
          : String(raw || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
        return String(cleaned || '').trim() || fallback;
      }

      function _parseFinanceTxDate(tx) {
        if (!tx || typeof tx !== 'object') return null;
        if (tx.dateObj instanceof Date && !isNaN(tx.dateObj.getTime())) {
          return new Date(tx.dateObj.getFullYear(), tx.dateObj.getMonth(), tx.dateObj.getDate(), 12, 0, 0, 0);
        }
        const raw = tx.date || tx.chargedAt || tx.timestamp;
        if (raw instanceof Date && !isNaN(raw.getTime())) {
          return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate(), 12, 0, 0, 0);
        }
        if (typeof raw === 'string') {
          const ymd = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (ymd) {
            return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
          }
          const d = new Date(raw);
          if (!isNaN(d.getTime())) {
            return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
          }
        } else if (typeof raw === 'number' && Number.isFinite(raw)) {
          const d = new Date(raw);
          if (!isNaN(d.getTime())) {
            return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
          }
        }
        return null;
      }

      function collectFinanceTransactions(st, refDate = new Date()) {
        const refState = st || (typeof state !== 'undefined' ? state : {});
        const now = refDate instanceof Date ? new Date(refDate.getTime()) : new Date();
        const curYear = now.getFullYear();
        const curMonth1 = now.getMonth() + 1;
        const curMonthKey = `${curYear}-${String(curMonth1).padStart(2, '0')}`;
        const list = [];

        // 1. Gastos variables por semana (state.weeks[*].expenses)
        const weeksObj = (refState && refState.weeks && typeof refState.weeks === 'object') ? refState.weeks : {};
        Object.values(weeksObj).forEach((wk) => {
          if (!wk || !Array.isArray(wk.expenses)) return;
          const wkNum = Number(wk.weekNum) || 1;
          wk.expenses.forEach((exp, idx) => {
            if (!exp) return;
            const amt = Math.abs(Number(exp.amount) || 0);
            if (!(amt > 0)) return;
            let dObj = null;
            if (typeof resolveExpenseDate === 'function') {
              dObj = resolveExpenseDate(exp, wk, refState);
            } else {
              const rng = getWeekDateRange(wkNum, refState);
              const dIdx = Math.max(0, Math.min(6, parseInt(exp.dayIndex, 10) || 0));
              if (rng && rng.start instanceof Date) {
                dObj = new Date(rng.start.getFullYear(), rng.start.getMonth(), rng.start.getDate() + dIdx, 12, 0, 0, 0);
              } else {
                dObj = _parseFinanceTxDate(exp) || new Date(curYear, curMonth1 - 1, now.getDate(), 12, 0, 0, 0);
              }
            }
            const cat = _cleanFinanceCategoryLabel(exp.category, 'Otros');
            const concept = String(exp.concept || exp.description || cat).trim() || cat;
            list.push({
              id: String(exp.id || `wexp_${wkNum}_${idx}`),
              rawId: exp.id ? String(exp.id) : '',
              sourceIdx: idx,
              date: toLocalYMD(dObj),
              dateObj: dObj,
              amount: Number(amt.toFixed(2)),
              type: 'expense',
              category: cat,
              concept,
              source: 'week_expense',
              weekNum: wkNum,
              dayIndex: parseInt(exp.dayIndex, 10) || 0,
              excludeFromWeeklyLimit: Boolean(exp.excludeFromWeeklyLimit)
            });
          });
        });

        // 2. Recibos fijos cargados (fixedChargeHistory + monthlyFixedItems pagados del mes actual sin duplicar)
        const seenFixedKeys = new Set();
        (Array.isArray(refState.fixedChargeHistory) ? refState.fixedChargeHistory : []).forEach((fc, idx) => {
          if (!fc) return;
          const amt = Math.abs(Number(fc.amount) || 0);
          if (!(amt > 0)) return;
          const mk = typeof fc.month === 'string' && /^\d{4}-\d{2}$/.test(fc.month) ? fc.month : curMonthKey;
          if (fc.fixedId) seenFixedKeys.add(`${mk}_${fc.fixedId}`);
          let dObj = _parseFinanceTxDate({ date: fc.chargedAt });
          if (!dObj) {
            const [y, m] = mk.split('-').map(Number);
            dObj = new Date(y, (m || 1) - 1, 1, 12, 0, 0, 0);
          }
          const cat = _cleanFinanceCategoryLabel(fc.category, 'Fijos');
          const concept = String(fc.name || fc.concept || 'Recibo fijo').trim() || 'Recibo fijo';
          list.push({
            id: String(fc.id || `fchg_${mk}_${idx}`),
            rawId: fc.id ? String(fc.id) : '',
            fixedId: fc.fixedId ? String(fc.fixedId) : '',
            monthKey: mk,
            sourceKind: 'history',
            sourceIdx: idx,
            date: toLocalYMD(dObj),
            dateObj: dObj,
            amount: Number(amt.toFixed(2)),
            type: 'expense',
            category: cat,
            concept,
            source: 'fixed',
            weekNum: null,
            dayIndex: (dObj.getDay() + 6) % 7,
            excludeFromWeeklyLimit: true
          });
        });

        (Array.isArray(refState.monthlyFixedItems) ? refState.monthlyFixedItems : []).forEach((it) => {
          if (!it || it.paused || !it.paid) return;
          const dueOk = (typeof isFixedDueInMonth === 'function')
            ? isFixedDueInMonth(it, curYear, curMonth1)
            : true;
          if (!dueOk) return;
          const key = `${curMonthKey}_${it.id}`;
          if (seenFixedKeys.has(key)) return;
          const amt = Math.abs(Number(it.amount) || 0);
          if (!(amt > 0)) return;
          seenFixedKeys.add(key);
          const dueDay = Math.max(1, Math.min(28, parseInt(it.dueDay, 10) || 1));
          const dObj = new Date(curYear, curMonth1 - 1, dueDay, 12, 0, 0, 0);
          const cat = _cleanFinanceCategoryLabel(it.category, 'Fijos');
          const concept = String(it.name || 'Recibo fijo').trim() || 'Recibo fijo';
          list.push({
            id: `fitem_${curMonthKey}_${it.id}`,
            rawId: String(it.id),
            fixedId: String(it.id),
            monthKey: curMonthKey,
            sourceKind: 'item',
            date: toLocalYMD(dObj),
            dateObj: dObj,
            amount: Number(amt.toFixed(2)),
            type: 'expense',
            category: cat,
            concept,
            source: 'fixed',
            weekNum: null,
            dayIndex: (dObj.getDay() + 6) % 7,
            excludeFromWeeklyLimit: true
          });
        });

        // 3. Ingresos mensuales (base + extras en state.monthlyIncomes y fallback del mes actual)
        const monthlyIncomes = (refState && refState.monthlyIncomes && typeof refState.monthlyIncomes === 'object')
          ? refState.monthlyIncomes
          : {};
        const fallbackBase = Number(refState && refState.financeSettings && refState.financeSettings.monthlyIncome) || 0;
        const incomeMonthKeys = new Set(Object.keys(monthlyIncomes).filter(k => /^\d{4}-\d{2}$/.test(k)));
        if (fallbackBase > 0) incomeMonthKeys.add(curMonthKey);

        incomeMonthKeys.forEach((mk) => {
          const entry = monthlyIncomes[mk];
          const [y, m] = mk.split('-').map(Number);
          const hasCustomBase = Boolean(entry && entry.base !== undefined && entry.base !== null && entry.base !== '');
          const baseAmt = hasCustomBase ? (Number(entry.base) || 0) : (mk === curMonthKey ? fallbackBase : 0);
          if (baseAmt > 0) {
            const dObj = new Date(y, m - 1, 1, 12, 0, 0, 0);
            list.push({
              id: `inc_base_${mk}`,
              monthKey: mk,
              date: toLocalYMD(dObj),
              dateObj: dObj,
              amount: Number(baseAmt.toFixed(2)),
              type: 'income',
              category: 'Ingresos',
              concept: 'Ingreso base mensual',
              source: 'income_base',
              weekNum: null,
              dayIndex: (dObj.getDay() + 6) % 7,
              excludeFromWeeklyLimit: false
            });
          }
          const extras = (entry && Array.isArray(entry.extras)) ? entry.extras : [];
          extras.forEach((ex, idx) => {
            if (!ex) return;
            const amt = Math.abs(Number(ex.amount) || 0);
            if (!(amt > 0)) return;
            const dObj = _parseFinanceTxDate({ date: ex.date }) || new Date(y, m - 1, 1, 12, 0, 0, 0);
            const concept = String(ex.concept || ex.title || 'Ingreso extra').trim() || 'Ingreso extra';
            const cat = _cleanFinanceCategoryLabel(ex.category, 'Ingresos Extra');
            list.push({
              id: String(ex.id || `inc_ext_${mk}_${idx}`),
              rawId: ex.id ? String(ex.id) : '',
              monthKey: mk,
              sourceIdx: idx,
              date: toLocalYMD(dObj),
              dateObj: dObj,
              amount: Number(amt.toFixed(2)),
              type: 'income',
              category: cat,
              concept,
              source: 'income_extra',
              weekNum: null,
              dayIndex: (dObj.getDay() + 6) % 7,
              excludeFromWeeklyLimit: false
            });
          });
        });

        list.sort((a, b) => (b.dateObj ? b.dateObj.getTime() : 0) - (a.dateObj ? a.dateObj.getTime() : 0));
        return list;
      }

      function filterFinanceTransactions(transactions, opts = {}) {
        const list = Array.isArray(transactions) ? transactions : [];
        const cfg = (opts && typeof opts === 'object') ? opts : {};
        const period = ['week', 'month', 'year', 'last30', 'all'].includes(cfg.period) ? cfg.period : 'all';
        const type = ['expense', 'income', 'all'].includes(cfg.type) ? cfg.type : 'all';
        const normCategory = cfg.category && cfg.category !== 'all' ? normalizeFinanceText(cfg.category) : '';
        const normExactConcept = cfg.exactConceptKey ? normalizeFinanceText(cfg.exactConceptKey) : '';
        const normConceptQuery = cfg.conceptQuery ? normalizeFinanceText(cfg.conceptQuery) : '';
        const onlyAnt = Boolean(cfg.onlyAnt);
        const antThreshold = Number(cfg.antThreshold) > 0 ? Number(cfg.antThreshold) : 5.0;
        const refNow = cfg.refDate instanceof Date ? new Date(cfg.refDate.getTime()) : new Date();
        const periodOffset = parseInt(cfg.periodOffset, 10) || 0;
        const activeWeekNum = cfg.activeWeekNum !== undefined && cfg.activeWeekNum !== null ? Number(cfg.activeWeekNum) : null;

        let rangeStart = null;
        let rangeEnd = null;
        if (period === 'week') {
          if (cfg.weekRange && cfg.weekRange.start instanceof Date && cfg.weekRange.end instanceof Date) {
            rangeStart = new Date(cfg.weekRange.start.getFullYear(), cfg.weekRange.start.getMonth(), cfg.weekRange.start.getDate(), 0, 0, 0, 0);
            rangeEnd = new Date(cfg.weekRange.end.getFullYear(), cfg.weekRange.end.getMonth(), cfg.weekRange.end.getDate(), 23, 59, 59, 999);
          } else {
            const off = (refNow.getDay() + 6) % 7;
            rangeStart = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() - off + (periodOffset * 7), 0, 0, 0, 0);
            rangeEnd = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate() + 6, 23, 59, 59, 999);
          }
        } else if (period === 'month') {
          const tm = typeof cfg.targetMonth === 'string' ? cfg.targetMonth.trim().match(/^(\d{4})-(\d{2})$/) : null;
          if (tm) {
            const y = Number(tm[1]);
            const m0 = Number(tm[2]) - 1;
            rangeStart = new Date(y, m0, 1, 0, 0, 0, 0);
            rangeEnd = new Date(y, m0 + 1, 0, 23, 59, 59, 999);
          } else {
            const baseM = new Date(refNow.getFullYear(), refNow.getMonth() + periodOffset, 1);
            rangeStart = new Date(baseM.getFullYear(), baseM.getMonth(), 1, 0, 0, 0, 0);
            rangeEnd = new Date(baseM.getFullYear(), baseM.getMonth() + 1, 0, 23, 59, 59, 999);
          }
        } else if (period === 'year') {
          const parsedYr = Number(cfg.targetYear);
          const yr = (Number.isFinite(parsedYr) && parsedYr >= 1970) ? Math.floor(parsedYr) : (refNow.getFullYear() + periodOffset);
          rangeStart = new Date(yr, 0, 1, 0, 0, 0, 0);
          rangeEnd = new Date(yr, 11, 31, 23, 59, 59, 999);
        } else if (period === 'last30') {
          rangeEnd = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate(), 23, 59, 59, 999);
          rangeStart = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate() - 29, 0, 0, 0, 0);
        }

        return list.filter((tx) => {
          if (!tx || typeof tx !== 'object') return false;
          const txType = tx.type === 'income' ? 'income' : 'expense';
          if (type !== 'all' && txType !== type) return false;
          if (onlyAnt) {
            if (txType !== 'expense') return false;
            if (tx.excludeFromWeeklyLimit) return false;
            const amt = Math.abs(Number(tx.amount) || 0);
            if (!(amt > 0) || amt > antThreshold) return false;
          }

          if (period !== 'all') {
            if (period === 'week' && activeWeekNum !== null && tx.weekNum !== null && tx.weekNum !== undefined) {
              if (Number(tx.weekNum) !== activeWeekNum) return false;
            } else {
              const dObj = _parseFinanceTxDate(tx);
              if (!dObj) return false;
              if (rangeStart && dObj < rangeStart) return false;
              if (rangeEnd && dObj > rangeEnd) return false;
            }
          }

          if (normCategory) {
            const txCatNorm = normalizeFinanceText(_cleanFinanceCategoryLabel(tx.category, txType === 'income' ? 'Ingresos' : 'Otros'));
            if (txCatNorm !== normCategory) return false;
          }

          const rawConcept = tx.concept !== undefined ? tx.concept : (tx.description || '');
          const txConceptNorm = normalizeFinanceText(rawConcept);
          if (normExactConcept) {
            if (txConceptNorm !== normExactConcept) return false;
          } else if (normConceptQuery) {
            if (!txConceptNorm.includes(normConceptQuery)) return false;
          }

          return true;
        });
      }

      function analyzeFinancesByCategory(transactions) {
        const list = Array.isArray(transactions) ? transactions : [];
        const groups = new Map();
        let grandTotal = 0;

        list.forEach((tx) => {
          if (!tx || typeof tx !== 'object') return;
          const amt = Math.abs(Number(tx.amount) || 0);
          if (!(amt > 0)) return;
          const fallbackCat = tx.type === 'income' ? 'Ingresos' : 'Otros';
          const label = _cleanFinanceCategoryLabel(tx.category, fallbackCat);
          const key = normalizeFinanceText(label) || 'otros';
          grandTotal += amt;
          if (!groups.has(key)) {
            groups.set(key, { key, labels: new Map(), total: 0, count: 0 });
          }
          const g = groups.get(key);
          g.total += amt;
          g.count += 1;
          g.labels.set(label, (g.labels.get(label) || 0) + 1);
        });

        const rows = [];
        groups.forEach((g) => {
          let bestLabel = 'Otros';
          let bestFreq = -1;
          g.labels.forEach((freq, lbl) => {
            if (freq > bestFreq || (freq === bestFreq && lbl.length > bestLabel.length)) {
              bestFreq = freq;
              bestLabel = lbl;
            }
          });
          const total = Number(g.total.toFixed(2));
          const avg = Number((g.total / g.count).toFixed(2));
          const pct = grandTotal > 0 ? Number(((g.total / grandTotal) * 100).toFixed(1)) : 0;
          rows.push({
            category: bestLabel,
            total,
            count: g.count,
            avg,
            pct
          });
        });

        rows.sort((a, b) => b.total - a.total || b.count - a.count || a.category.localeCompare(b.category, 'es'));
        return rows;
      }

      function analyzeFinancesByConcept(transactions) {
        const list = Array.isArray(transactions) ? transactions : [];
        const groups = new Map();
        let grandTotal = 0;

        list.forEach((tx) => {
          if (!tx || typeof tx !== 'object') return;
          const amt = Math.abs(Number(tx.amount) || 0);
          if (!(amt > 0)) return;
          const rawLabel = String(tx.concept !== undefined ? tx.concept : (tx.description || '')).replace(/\s+/g, ' ').trim();
          const displayCandidate = rawLabel || 'Sin concepto';
          const key = normalizeFinanceText(displayCandidate) || 'sin concepto';
          const fallbackCat = tx.type === 'income' ? 'Ingresos' : 'Otros';
          const catLabel = _cleanFinanceCategoryLabel(tx.category, fallbackCat);

          grandTotal += amt;
          if (!groups.has(key)) {
            groups.set(key, { key, labels: new Map(), catTotals: new Map(), total: 0, count: 0 });
          }
          const g = groups.get(key);
          g.total += amt;
          g.count += 1;
          g.labels.set(displayCandidate, (g.labels.get(displayCandidate) || 0) + 1);
          g.catTotals.set(catLabel, (g.catTotals.get(catLabel) || 0) + amt);
        });

        const scoreLabelLegibility = (lbl) => {
          let score = 0;
          if (/^[A-ZÁÉÍÓÚÑ]/.test(lbl)) score += 2;
          if (/[áéíóúñÁÉÍÓÚÑ]/.test(lbl)) score += 1;
          if (lbl !== lbl.toUpperCase()) score += 1;
          return score;
        };

        const rows = [];
        groups.forEach((g) => {
          let bestLabel = g.key;
          let bestFreq = -1;
          let bestLeg = -1;
          g.labels.forEach((freq, lbl) => {
            const leg = scoreLabelLegibility(lbl);
            if (freq > bestFreq || (freq === bestFreq && leg > bestLeg)) {
              bestFreq = freq;
              bestLeg = leg;
              bestLabel = lbl;
            }
          });
          const categories = Array.from(g.catTotals.entries())
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
            .map(([catName]) => catName);
          const total = Number(g.total.toFixed(2));
          const avg = Number((g.total / g.count).toFixed(2));
          const pct = grandTotal > 0 ? Number(((g.total / grandTotal) * 100).toFixed(1)) : 0;
          rows.push({
            key: g.key,
            label: bestLabel,
            total,
            count: g.count,
            avg,
            pct,
            categories
          });
        });

        rows.sort((a, b) => b.total - a.total || b.count - a.count || a.label.localeCompare(b.label, 'es'));
        return rows;
      }

      function buildArchivedTermSummary(refState = null, options = {}) {
        const st = refState || (typeof state !== 'undefined' ? state : {});
        const curWeekNum = Math.max(1, parseInt(st.currentWeek, 10) || 1);
        const startWeek = Math.max(1, parseInt(options.startWeek ?? st.academicTermStartWeek, 10) || 1);
        const endWeek = Math.max(startWeek, parseInt(options.endWeek, 10) || curWeekNum);

        const subjectMap = new Map();
        const ensureSub = (name) => {
          const clean = String(name || '').trim();
          if (!clean) return null;
          if (!subjectMap.has(clean)) {
            subjectMap.set(clean, { name: clean, studyHours: 0, attPresent: 0, attTotal: 0, attAbsent: 0, attendancePct: null });
          }
          return subjectMap.get(clean);
        };

        if (st.subjectRules && typeof st.subjectRules === 'object') {
          Object.keys(st.subjectRules).forEach(s => ensureSub(s));
        }
        if (Array.isArray(st.scheduleTemplate)) {
          st.scheduleTemplate.forEach(day => {
            if (Array.isArray(day)) day.forEach(c => { if (c && c.subject) ensureSub(c.subject); });
          });
        }

        let attPresent = 0;
        let attTotal = 0;
        let totalStudyHours = 0;

        Object.values(st.weeks || {}).forEach(wk => {
          if (!wk) return;
          const wn = parseInt(wk.weekNum, 10) || 1;
          if (wn < startWeek || wn > endWeek) return;
          if (wk.studyBySubject && typeof wk.studyBySubject === 'object') {
            Object.entries(wk.studyBySubject).forEach(([subName, hrs]) => {
              const h = Number(hrs) || 0;
              if (h <= 0) return;
              totalStudyHours += h;
              if (subName !== 'Estudio General') {
                const entry = ensureSub(subName);
                if (entry) entry.studyHours += h;
              }
            });
          } else if (Array.isArray(wk.studyRealHours)) {
            totalStudyHours += wk.studyRealHours.reduce((a, b) => a + (Number(b) || 0), 0);
          }

          (wk.days || []).forEach(d => {
            (d && d.attendance || []).forEach(c => {
              if (!c || !c.subject) return;
              const entry = ensureSub(c.subject);
              if (c.status === 'present' || c.status === 'absent') {
                attTotal++;
                if (entry) entry.attTotal++;
                if (c.status === 'present') {
                  attPresent++;
                  if (entry) entry.attPresent++;
                } else if (entry) {
                  entry.attAbsent++;
                }
              }
            });
          });
        });

        const subjects = Array.from(subjectMap.values()).map(s => ({
          name: s.name,
          studyHours: Number(s.studyHours.toFixed(2)),
          attPresent: s.attPresent,
          attTotal: s.attTotal,
          attAbsent: s.attAbsent,
          attendancePct: s.attTotal > 0 ? Number(((s.attPresent / s.attTotal) * 100).toFixed(1)) : null
        })).sort((a, b) => (b.studyHours - a.studyHours) || (b.attTotal - a.attTotal) || a.name.localeCompare(b.name, 'es'));

        const nowDate = new Date();
        const pad2 = n => String(n).padStart(2, '0');
        const todayIso = `${nowDate.getFullYear()}-${pad2(nowDate.getMonth() + 1)}-${pad2(nowDate.getDate())}`;
        let startDate = st.academicTermStartDate || null;
        if (!startDate && typeof getWeekDayIsoDate === 'function') {
          try { startDate = getWeekDayIsoDate(startWeek, 0, st); } catch (_) {}
        }
        const endDate = (typeof options.endDate === 'string' && options.endDate.trim()) ? options.endDate.trim() : todayIso;
        const termIdx = (Array.isArray(st.archivedTerms) ? st.archivedTerms.length : 0) + 1;
        const name = String(options.name || `Cuatrimestre ${termIdx} · ${nowDate.getFullYear()}`).trim() || `Cuatrimestre ${termIdx}`;

        return {
          id: options.id || `term_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name,
          archivedAt: Number(options.archivedAt) || Date.now(),
          startWeek,
          endWeek,
          startDate,
          endDate,
          attPresent,
          attTotal,
          attendancePct: attTotal > 0 ? Number(((attPresent / attTotal) * 100).toFixed(1)) : null,
          totalStudyHours: Number(totalStudyHours.toFixed(2)),
          subjects,
          scheduleSnapshot: (Array.isArray(st.scheduleTemplate) && st.scheduleTemplate.length === 7)
            ? JSON.parse(JSON.stringify(st.scheduleTemplate))
            : null,
          subjectRulesSnapshot: (st.subjectRules && typeof st.subjectRules === 'object')
            ? JSON.parse(JSON.stringify(st.subjectRules))
            : null
        };
      }

      // ========================================================
      // ASOCIACIÓN DE NOTAS Y ENTREGAS CON ASIGNATURAS Y CUATRIMESTRES
      // ========================================================
      function normalizeSubjectTag(raw) {
        if (typeof raw !== 'string') return '';
        const cleaned = raw.trim().replace(/\s+/g, ' ');
        if (!cleaned) return '';
        const low = normalizeFinanceText(cleaned);
        if (low === 'general' || low === 'sin asignatura' || low === 'estudio general') return '';
        return cleaned;
      }

      function getActiveSubjectsList(st) {
        const ref = st || (typeof state !== 'undefined' ? state : null);
        const set = new Set();
        if (ref && ref.subjectRules && typeof ref.subjectRules === 'object') {
          Object.keys(ref.subjectRules).forEach(k => {
            const clean = normalizeSubjectTag(k);
            if (clean) set.add(clean);
          });
        }
        if (ref && Array.isArray(ref.scheduleTemplate)) {
          ref.scheduleTemplate.forEach(day => {
            if (!Array.isArray(day)) return;
            day.forEach(cls => {
              const clean = normalizeSubjectTag(cls && cls.subject);
              if (clean) set.add(clean);
            });
          });
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
      }

      function getListNoteSubjectStatus(node, st) {
        const ref = st || (typeof state !== 'undefined' ? state : null);
        const subject = normalizeSubjectTag(node && node.subject);
        if (!subject) {
          return { subject: '', normKey: '', isArchived: false, termId: null, termLabel: '' };
        }
        const normKey = normalizeFinanceText(subject);
        const activeList = getActiveSubjectsList(ref);
        const activeKeys = new Set(activeList.map(s => normalizeFinanceText(s)));
        const isInActive = activeKeys.has(normKey);

        let termId = (node && typeof node.archivedTermId === 'string' && node.archivedTermId.trim())
          ? node.archivedTermId.trim()
          : null;
        let termLabel = (node && typeof node.archivedTermLabel === 'string') ? node.archivedTermLabel.trim() : '';

        if (isInActive && !termId) {
          return { subject, normKey, isArchived: false, termId: null, termLabel: '' };
        }

        const archivedTerms = (ref && Array.isArray(ref.archivedTerms)) ? ref.archivedTerms : [];
        let matchedTerm = null;
        if (termId) {
          matchedTerm = archivedTerms.find(t => t && String(t.id) === termId) || null;
        }
        if (!matchedTerm && !isInActive) {
          for (let i = archivedTerms.length - 1; i >= 0; i--) {
            const t = archivedTerms[i];
            if (!t || !Array.isArray(t.subjects)) continue;
            const hasSub = t.subjects.some(sub => {
              const nm = typeof sub === 'string' ? sub : (sub && (sub.name || sub.subject));
              return normalizeFinanceText(nm || '') === normKey;
            });
            if (hasSub) {
              matchedTerm = t;
              break;
            }
          }
        }
        if (matchedTerm) {
          if (!termId) termId = matchedTerm.id || null;
          if (!termLabel) termLabel = matchedTerm.name || '';
        }

        const isArchived = Boolean(termId || (!isInActive && (matchedTerm || !isAcademicClassesActive(ref))));
        return { subject, normKey, isArchived, termId, termLabel };
      }

      function filterListNodesBySubject(nodes, subjectFilter, st) {
        const list = Array.isArray(nodes) ? nodes : [];
        const filterVal = (typeof subjectFilter === 'string' && subjectFilter.trim()) ? subjectFilter.trim() : '__all__';
        const ref = st || (typeof state !== 'undefined' ? state : null);

        const matchesSelf = (node) => {
          const info = getListNoteSubjectStatus(node, ref);
          if (filterVal === '__all__') {
            return !info.isArchived;
          }
          if (filterVal === '__general__') {
            return !info.subject;
          }
          if (filterVal === '__archived__') {
            return info.isArchived;
          }
          const targetNorm = normalizeFinanceText(filterVal);
          return Boolean(info.normKey && info.normKey === targetNorm);
        };

        const matchesTree = (node) => {
          if (!node) return false;
          if (matchesSelf(node)) return true;
          if (Array.isArray(node.children) && node.children.length > 0) {
            return node.children.some(ch => matchesTree(ch));
          }
          return false;
        };

        return list.filter(n => matchesTree(n));
      }

      function countListItemsForSubject(st, subjectName, cats = ['notas', 'entregas']) {
        const ref = st || (typeof state !== 'undefined' ? state : null);
        const targetNorm = normalizeFinanceText(normalizeSubjectTag(subjectName));
        if (!targetNorm || !ref || !ref.lists) return { total: 0, notas: 0, entregas: 0 };
        const res = { total: 0, notas: 0, entregas: 0 };
        const scan = (arr, catKey) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(n => {
            if (!n) return;
            const nNorm = normalizeFinanceText(normalizeSubjectTag(n.subject));
            if (nNorm === targetNorm) {
              res.total++;
              if (catKey === 'notas') res.notas++;
              if (catKey === 'entregas') res.entregas++;
            }
            if (Array.isArray(n.children) && n.children.length > 0) {
              scan(n.children, catKey);
            }
          });
        };
        (Array.isArray(cats) ? cats : ['notas', 'entregas']).forEach(catKey => {
          scan(ref.lists[catKey], catKey);
        });
        return res;
      }

      function tagListItemsForArchivedTerm(st, subjectNames, termId, termLabel) {
        const ref = st || (typeof state !== 'undefined' ? state : null);
        if (!ref || !ref.lists || !termId) return 0;
        const normSet = new Set((Array.isArray(subjectNames) ? subjectNames : []).map(s => normalizeFinanceText(normalizeSubjectTag(s))).filter(Boolean));
        if (normSet.size === 0) return 0;
        let tagged = 0;
        const walk = (arr) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(n => {
            if (!n) return;
            const nNorm = normalizeFinanceText(normalizeSubjectTag(n.subject));
            if (nNorm && normSet.has(nNorm) && !n.archivedTermId) {
              n.archivedTermId = String(termId);
              n.archivedTermLabel = String(termLabel || '');
              tagged++;
            }
            if (Array.isArray(n.children) && n.children.length > 0) walk(n.children);
          });
        };
        ['notas', 'entregas'].forEach(catKey => walk(ref.lists[catKey]));
        return tagged;
      }

      function untagListItemsForReactivatedTerm(st, termId, restoredSubjectNames = []) {
        const ref = st || (typeof state !== 'undefined' ? state : null);
        if (!ref || !ref.lists) return 0;
        const normSet = new Set((Array.isArray(restoredSubjectNames) ? restoredSubjectNames : []).map(s => normalizeFinanceText(normalizeSubjectTag(s))).filter(Boolean));
        let restored = 0;
        const walk = (arr) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(n => {
            if (!n) return;
            const nNorm = normalizeFinanceText(normalizeSubjectTag(n.subject));
            const matchesTerm = Boolean(termId && n.archivedTermId && String(n.archivedTermId) === String(termId));
            const matchesSubject = Boolean(nNorm && normSet.has(nNorm));
            if (matchesTerm || matchesSubject) {
              if (n.archivedTermId || n.archivedTermLabel) {
                n.archivedTermId = null;
                n.archivedTermLabel = '';
                restored++;
              }
            }
            if (Array.isArray(n.children) && n.children.length > 0) walk(n.children);
          });
        };
        ['notas', 'entregas'].forEach(catKey => walk(ref.lists[catKey]));
        return restored;
      }

      function assignSubjectToListNode(node, subjectName, st, opts = {}) {
        if (!node || typeof node !== 'object') return 0;
        const ref = st || (typeof state !== 'undefined' ? state : null);
        const cascadeChildren = opts.cascadeChildren !== false;
        const cleanSub = normalizeSubjectTag(subjectName);
        const targetNorm = normalizeFinanceText(cleanSub);

        const activeSubs = getActiveSubjectsList(ref);
        const isNextActive = Boolean(targetNorm && activeSubs.some(s => normalizeFinanceText(s) === targetNorm));

        let matchedArchId = null;
        let matchedArchLabel = '';
        if (cleanSub && !isNextActive && ref && Array.isArray(ref.archivedTerms)) {
          for (let i = 0; i < ref.archivedTerms.length; i++) {
            const t = ref.archivedTerms[i];
            if (!t || !Array.isArray(t.subjects)) continue;
            if (t.subjects.some(s => normalizeFinanceText(typeof s === 'string' ? s : s?.name) === targetNorm)) {
              matchedArchId = t.id ? String(t.id) : null;
              matchedArchLabel = String(t.name || t.label || '').trim();
              break;
            }
          }
        }

        let updatedCount = 0;
        const applyTo = (item) => {
          if (!item || typeof item !== 'object') return;
          const prevSub = normalizeSubjectTag(item.subject);
          const prevNorm = normalizeFinanceText(prevSub);
          item.subject = cleanSub;
          if (!cleanSub || isNextActive) {
            item.archivedTermId = null;
            item.archivedTermLabel = '';
          } else if (matchedArchId) {
            item.archivedTermId = matchedArchId;
            item.archivedTermLabel = matchedArchLabel;
          } else if (prevNorm !== targetNorm) {
            item.archivedTermId = null;
            item.archivedTermLabel = '';
          }
          updatedCount++;
          if (cascadeChildren && Array.isArray(item.children) && item.children.length > 0) {
            item.children.forEach(ch => applyTo(ch));
          }
        };

        applyTo(node);
        return updatedCount;
      }

      function explodeListFolderNode(listArray, nodeId) {
        if (!Array.isArray(listArray) || !nodeId) {
          return { exploded: false, reason: 'not_found', parentNode: null, promotedCount: 0 };
        }
        const targetId = String(nodeId);
        const locate = (arr) => {
          for (let i = 0; i < arr.length; i++) {
            const n = arr[i];
            if (!n) continue;
            if (String(n.id) === targetId) return { arr, index: i, node: n };
            if (Array.isArray(n.children) && n.children.length > 0) {
              const nested = locate(n.children);
              if (nested) return nested;
            }
          }
          return null;
        };

        const found = locate(listArray);
        if (!found) {
          return { exploded: false, reason: 'not_found', parentNode: null, promotedCount: 0 };
        }
        const parentNode = found.node;
        const children = Array.isArray(parentNode.children) ? parentNode.children : [];
        if (children.length === 0) {
          return { exploded: false, reason: 'no_children', parentNode, promotedCount: 0 };
        }

        const parentSub = normalizeSubjectTag(parentNode.subject);
        const promoted = children.map(ch => {
          if (ch && typeof ch === 'object') {
            if (!normalizeSubjectTag(ch.subject) && parentSub) {
              ch.subject = parentSub;
              if (parentNode.archivedTermId && !ch.archivedTermId) {
                ch.archivedTermId = parentNode.archivedTermId;
                ch.archivedTermLabel = parentNode.archivedTermLabel || '';
              }
            }
          }
          return ch;
        });

        found.arr.splice(found.index, 1, ...promoted);
        return { exploded: true, reason: 'ok', parentNode, promotedCount: promoted.length };
      }

if (typeof window !== 'undefined') {
  window.isAcademicClassesActive = isAcademicClassesActive;
  window.buildArchivedTermSummary = buildArchivedTermSummary;
  window.formatHoursToHMin = formatHoursToHMin;
  window.formatHoursToHHMM = formatHoursToHHMM;
  window.parseTimeInputToHours = parseTimeInputToHours;
  window.isTimeUnitHabit = isTimeUnitHabit;
  window.getAutoWeeklyBudgetBreakdown = getAutoWeeklyBudgetBreakdown;
  window.recalculateCascadeFromWeek = recalculateCascadeFromWeek;
  window.computeExecutiveSummary = computeExecutiveSummary;
  window.parsePaceToSecPerKm = parsePaceToSecPerKm;
  window.formatSecPerKmPace = formatSecPerKmPace;
  window.calculateRunIntervalsMetrics = calculateRunIntervalsMetrics;
  window.formatRunIntervalsSummary = formatRunIntervalsSummary;
  window.resolveRunEffortType = resolveRunEffortType;
  window.getRunSessionEffectiveKm = getRunSessionEffectiveKm;
  window.computeRunningPhysiologyProfile = computeRunningPhysiologyProfile;
  window.normalizeFinanceText = normalizeFinanceText;
  window.collectFinanceTransactions = collectFinanceTransactions;
  window.filterFinanceTransactions = filterFinanceTransactions;
  window.analyzeFinancesByCategory = analyzeFinancesByCategory;
  window.analyzeFinancesByConcept = analyzeFinancesByConcept;
  window.isHabitScheduledOnDay = isHabitScheduledOnDay;
  window.normalizeSubjectTag = normalizeSubjectTag;
  window.getActiveSubjectsList = getActiveSubjectsList;
  window.getListNoteSubjectStatus = getListNoteSubjectStatus;
  window.filterListNodesBySubject = filterListNodesBySubject;
  window.countListItemsForSubject = countListItemsForSubject;
  window.tagListItemsForArchivedTerm = tagListItemsForArchivedTerm;
  window.untagListItemsForReactivatedTerm = untagListItemsForReactivatedTerm;
  window.assignSubjectToListNode = assignSubjectToListNode;
  window.explodeListFolderNode = explodeListFolderNode;
  window.MetricsEngine = { getActiveWeek, getWeekEnabledModules, isAcademicClassesActive, buildArchivedTermSummary, isHabitScheduledOnDay, getAutoWeeklyBudgetBreakdown, calculateAutoWeeklyBudget, parseNumericExpression, getWeekDateRange, isWeekOverdue, getHabitDayCompletionRatio, isCustomHabitDoneOnDay, calculateWeekMetrics, calculateStreaks, evalNutritionStatus, evalSleepRangeStatus, getWeekDayIsoDate, getScoreColor, renderProgressCell, formatHoursToHMin, formatHoursToHHMM, parseTimeInputToHours, isTimeUnitHabit, computeBiometricsSummary, buildTodayTimeline, computeFocusStats, recalculateCascadeFromWeek, computeExecutiveSummary, parsePaceToSecPerKm, formatSecPerKmPace, calculateRunIntervalsMetrics, formatRunIntervalsSummary, resolveRunEffortType, getRunSessionEffectiveKm, computeRunningPhysiologyProfile, normalizeFinanceText, collectFinanceTransactions, filterFinanceTransactions, analyzeFinancesByCategory, analyzeFinancesByConcept, normalizeSubjectTag, getActiveSubjectsList, getListNoteSubjectStatus, filterListNodesBySubject, countListItemsForSubject, tagListItemsForArchivedTerm, untagListItemsForReactivatedTerm, assignSubjectToListNode, explodeListFolderNode };
}
