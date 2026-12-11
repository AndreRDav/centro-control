// CENTRO DE CONTROL - FINANCE MODULE
'use strict';

      function renderQuickExpensesUI() {
        const w = getActiveWeek();
        const chipsEl = document.getElementById('quickExpenseChips');
        if (chipsEl) {
          chipsEl.innerHTML = (state.dictionary.frequentConcepts || []).map(c => `
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg subpanel-bg border text-xs">
              <button onclick="app.fillQuickConcept('${c}')" class="font-medium">${c}</button>
              <button onclick="app.removeFrequentConcept('${c}')" class="text-slate-400 hover:text-theme-negative font-bold ml-1">✕</button>
            </span>
          `).join('');
        }

        const catSelect = document.getElementById('quickCategory');
        if (catSelect) {
          catSelect.innerHTML = (state.financeSettings.customCategories || []).map(c => {
            const cleanN = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : c.name;
            return `<option value="${escapeHtml(cleanN)}">${escapeHtml(cleanN)}</option>`;
          }).join('');
        }

        const daySelect = document.getElementById('quickDaySelect');
        if (daySelect) {
          const todayIdx = (new Date().getDay() + 6) % 7;
          daySelect.innerHTML = DAYS.map((d, i) => `<option value="${i}" ${i === todayIdx ? 'selected' : ''}>${d}</option>`).join('');
        }

        const recentBox = document.getElementById('quickRecentExpenses');
        if (recentBox) {
          const recentExpenses = [...w.expenses].reverse().slice(0, 5);
          if (recentExpenses.length === 0) {
            recentBox.innerHTML = `<span class="text-[11px] text-stone-400 dark:text-slate-500 italic block py-2 text-center">Sin movimientos registrados esta semana.</span>`;
          } else {
            recentBox.innerHTML = recentExpenses.map(e => {
              const cleanCategory = (typeof stripCategoryEmoji === 'function') ? (stripCategoryEmoji(e.category) || 'Otros') : (e.category || 'Otros');
              const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(cleanCategory, 'w-3.5 h-3.5 text-theme-main shrink-0') : '';
              return `
                <div data-expense-id="${e.id}" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="hairline-row flex items-center justify-between text-xs py-1.5 px-1 hover:bg-stone-200/40 dark:hover:bg-slate-800/40 rounded-lg transition cursor-pointer">
                  <div class="flex items-center gap-2 truncate min-w-0">
                    <span class="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border border-stone-300 dark:border-slate-700 shrink-0">${DAYS[e.dayIndex] || 'LUN'}</span>
                    ${catSvg}
                    <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(e.concept)}</span>
                    ${cleanCategory ? `<span class="text-[10px] text-stone-500 dark:text-slate-400 truncate hidden sm:inline">• ${escapeHtml(cleanCategory)}</span>` : ''}
                    ${e.excludeFromWeeklyLimit ? `<button type="button" onclick="event.stopPropagation(); app.toggleExpenseWeeklyExclusion('${e.id}')" class="px-1.5 py-0.2 rounded font-mono text-[9px] font-bold bg-theme-accent-soft text-theme-accent border border-theme-accent/30 shrink-0 cursor-pointer" title="Puntual: fuera del límite semanal (clic para incluir)">Fuera límite</button>` : ''}
                  </div>
                  <div class="flex items-center gap-2 shrink-0 ml-2">
                    <span class="font-mono font-extrabold ${e.excludeFromWeeklyLimit ? 'text-stone-600 dark:text-slate-300' : 'text-theme-accent'}">${Number(e.amount).toFixed(2)} €</span>
                    <div class="hairline-actions flex items-center gap-1">
                      <button onclick="app.openEditExpenseModal('${e.id}')" class="p-1 rounded text-stone-400 hover:text-theme-main transition" title="Editar gasto">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button onclick="app.deleteExpense('${e.id}')" class="p-1 rounded text-stone-400 hover:text-theme-negative transition" title="Eliminar gasto">✕</button>
                      <button type="button" onclick="app.openExpenseActionsMenu(event, '${e.id}')" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('');
          }
        }
        renderDockExpenseUI();
      }

      function findLearnedCategoryForConcept(concept) {
        if (!concept || !concept.trim()) return null;
        const norm = concept.trim().toLowerCase();
        const counts = {};
        Object.values(state.weeks || {}).forEach(w => {
          (w?.expenses || []).forEach(e => {
            const cNorm = (e.concept || '').trim().toLowerCase();
            if (cNorm === norm && e.category) {
              const cat = e.category.trim();
              counts[cat] = (counts[cat] || 0) + 1;
            }
          });
        });

        // Si no hay coincidencia exacta, buscar si algún gasto previo contiene la palabra o viceversa
        if (Object.keys(counts).length === 0) {
          Object.values(state.weeks || {}).forEach(w => {
            (w?.expenses || []).forEach(e => {
              const cNorm = (e.concept || '').trim().toLowerCase();
              if (cNorm && e.category && (cNorm.includes(norm) || norm.includes(cNorm))) {
                const cat = e.category.trim();
                counts[cat] = (counts[cat] || 0) + 1;
              }
            });
          });
        }

        let bestCat = null;
        let maxCount = 0;
        for (const [cat, cnt] of Object.entries(counts)) {
          if (cnt > maxCount) {
            maxCount = cnt;
            bestCat = cat;
          }
        }
        return bestCat;
      }

      function applyLearnedCategoryToSelect(selectEl, learnedCat) {
        if (!selectEl || !learnedCat) return false;
        const learnedClean = learnedCat.replace(/^[^\s]+\s*/, '').trim().toLowerCase();
        const learnedFull = learnedCat.trim().toLowerCase();

        for (let i = 0; i < selectEl.options.length; i++) {
          const opt = selectEl.options[i];
          const optVal = opt.value.trim().toLowerCase();
          const optText = opt.textContent.trim().toLowerCase();
          const optClean = optVal.replace(/^[^\s]+\s*/, '').trim();

          if (optVal === learnedFull || optText === learnedFull || optClean === learnedClean || optVal.includes(learnedClean) || learnedClean.includes(optClean)) {
            selectEl.selectedIndex = i;
            return true;
          }
        }
        return false;
      }

      function getMatchingExpenseConcepts(query = '') {
        const allConceptsMap = new Map();
        (state.dictionary?.frequentConcepts || []).forEach(c => {
          if (c && c.trim()) {
            const trimmed = c.trim();
            const key = trimmed.toLowerCase();
            if (!allConceptsMap.has(key)) allConceptsMap.set(key, { concept: trimmed, category: null });
          }
        });
        Object.values(state.weeks || {}).forEach(w => {
          (w?.expenses || []).forEach(e => {
            if (e.concept && e.concept.trim()) {
              const trimmed = e.concept.trim();
              const key = trimmed.toLowerCase();
              const cat = e.category || null;
              if (!allConceptsMap.has(key)) {
                allConceptsMap.set(key, { concept: trimmed, category: cat });
              } else if (cat && !allConceptsMap.get(key).category) {
                allConceptsMap.get(key).category = cat;
              }
            }
          });
        });
        const allConcepts = Array.from(allConceptsMap.values());
        const q = (query || '').trim().toLowerCase();
        return q ? allConcepts.filter(item => item.concept.toLowerCase().includes(q)) : allConcepts.slice(0, 10);
      }

      function renderDockExpenseDaySummary(dayIdxOverride) {
        const listEl = document.getElementById('dockExpenseDaySummaryList');
        const totalEl = document.getElementById('dockExpenseDayTotalBadge');
        const titleEl = document.getElementById('dockExpenseDaySummaryTitle');
        const daySel = document.getElementById('dockExpenseDay');
        const dIdx = (typeof dayIdxOverride === 'number' && !isNaN(dayIdxOverride))
          ? dayIdxOverride
          : (daySel && daySel.value !== '' ? parseInt(daySel.value, 10) : ((state.ui && typeof state.ui.lastExpenseDayIdx === 'number') ? state.ui.lastExpenseDayIdx : (new Date().getDay() + 6) % 7));

        const w = getActiveWeek();
        const dayExps = (w && Array.isArray(w.expenses) ? w.expenses : []).filter(e => Number(e.dayIndex) === dIdx);
        const dayTotal = dayExps.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

        if (titleEl) titleEl.textContent = `Gastos del ${DAYS[dIdx] || 'día'} (${dayExps.length})`;
        if (totalEl) totalEl.textContent = `${dayTotal.toFixed(2).replace('.', ',')} €`;
        if (!listEl) return;

        if (dayExps.length === 0) {
          listEl.innerHTML = `<div class="text-[10.5px] text-stone-400 dark:text-slate-500 italic py-1">Sin gastos aún en ${DAYS[dIdx] || 'este día'}.</div>`;
          return;
        }
        listEl.innerHTML = dayExps.slice().reverse().map(e => {
          const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(e.category) : String(e.category || '').replace(/^[^\s]+\s*/, '');
          return `
            <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg panel-bg border border-theme/20 text-[10.5px]">
              <div class="min-w-0">
                <div class="flex items-center gap-1 min-w-0">
                  <span class="font-semibold text-stone-800 dark:text-slate-200 truncate block">${escapeHtml(e.concept || 'Gasto')}</span>
                  ${e.excludeFromWeeklyLimit ? '<span class="px-1 py-0.2 rounded font-mono text-[8.5px] font-bold bg-theme-accent-soft text-theme-accent shrink-0">Puntual</span>' : ''}
                </div>
                <span class="text-[9.5px] text-stone-500 dark:text-slate-400 truncate block">${escapeHtml(cleanCat || 'Otros')}</span>
              </div>
              <span class="font-mono font-bold text-stone-900 dark:text-white shrink-0">${Number(e.amount).toFixed(2)} €</span>
            </div>
          `;
        }).join('');
      }

      function renderDockExpenseUI(filterQuery = '') {
        const catSelect = document.getElementById('dockExpenseCategory');
        if (catSelect) {
          catSelect.innerHTML = (state.financeSettings.customCategories || []).map(c => {
            const cleanN = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : c.name;
            return `<option value="${escapeHtml(cleanN)}">${escapeHtml(cleanN)}</option>`;
          }).join('');
          if (typeof app !== 'undefined' && typeof app.syncCategoryDefaultExclusion === 'function') {
            app.syncCategoryDefaultExclusion('dockExpenseCategory', 'dockExpenseExcludeWeekly');
          }
        }
        const daySelect = document.getElementById('dockExpenseDay');
        const defaultDayIdx = (state.ui && typeof state.ui.lastExpenseDayIdx === 'number' && state.ui.lastExpenseDayIdx >= 0 && state.ui.lastExpenseDayIdx <= 6)
          ? state.ui.lastExpenseDayIdx
          : ((new Date().getDay() + 6) % 7);
        if (daySelect) {
          daySelect.innerHTML = DAYS.map((d, i) => `<option value="${i}" ${i === defaultDayIdx ? 'selected' : ''}>${d}</option>`).join('');
        }
        const chipsBox = document.getElementById('dockExpenseChips');
        if (chipsBox) {
          const filtered = getMatchingExpenseConcepts(filterQuery);
          const q = (filterQuery || '').trim();

          if (filtered.length === 0) {
            chipsBox.innerHTML = q ? `<span class="text-[10px] text-stone-400 dark:text-slate-500 italic py-0.5">Sin coincidencias previas (se creará "${escapeHtml(filterQuery)}")</span>` : '';
          } else {
            chipsBox.innerHTML = filtered.slice(0, 8).map(item => {
              const c = item.concept;
              const catLabel = item.category ? `<span class="opacity-60 text-[9px] ml-1">(${escapeHtml(item.category.replace(/^[^\s]+\s*/, ''))})</span>` : '';
              return `
                <button type="button" onclick="app.fillDockExpenseConcept('${escapeHtml(c)}')" class="inline-flex items-center px-2 py-0.5 rounded-md subpanel-bg border text-[11px] hover:border-theme-main font-medium transition active:scale-95 text-stone-700 dark:text-slate-300">
                  <span>${escapeHtml(c)}</span>${catLabel}
                </button>
              `;
            }).join('');
          }
        }
        renderDockExpenseDaySummary(defaultDayIdx);
      }

      function updateBulkToolbar() {
        const bar = document.getElementById('bulkActionsToolbar');
        const badge = document.getElementById('bulkSelectedCountBadge');
        const btnToggle = document.getElementById('btnToggleSelectModeText');
        
        if (badge) badge.textContent = selectedListItemIds.size;
        if (btnToggle) {
          btnToggle.textContent = (selectionModeActive || selectedListItemIds.size > 0) ? `Selección (${selectedListItemIds.size})` : 'Seleccionar';
        }
        if (bar) {
          if (selectedListItemIds.size > 0 || selectionModeActive) {
            bar.classList.remove('hidden');
          } else {
            bar.classList.add('hidden');
          }
        }
      }

      // MOTOR DE AUTOMATIZACIÓN DE GASTOS FIJOS POR PERIODICIDAD Y DÍA DEL MES
      function isFixedDueInMonth(item, year, month1To12) {
        if (!item) return false;
        const freq = item.frequency || 'monthly';
        if (freq === 'monthly') return true;
        const step = freq === 'bimonthly' ? 2 : (freq === 'quarterly' ? 3 : (freq === 'annual' ? 12 : 1));
        const startM = Math.max(1, Math.min(12, parseInt(item.startMonth, 10) || 1));
        const absNow = year * 12 + (month1To12 - 1);
        const absRef = year * 12 + (startM - 1);
        const diff = ((absNow - absRef) % step + step) % step;
        return diff === 0;
      }

      function getNextFixedDueMonthLabel(item, year, month1To12) {
        const shortMonths = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        for (let offset = 1; offset <= 12; offset++) {
          const totalM = (month1To12 - 1) + offset;
          const y = year + Math.floor(totalM / 12);
          const m = (totalM % 12) + 1;
          if (isFixedDueInMonth(item, y, m)) return shortMonths[m - 1];
        }
        return shortMonths[month1To12 - 1];
      }

      function processMonthlyFixedCycle(st, nowDate = new Date()) {
        const result = { resetApplied: false, autoChargedCount: 0, autoChargedNames: [], autoChargedTotal: 0 };
        if (!st || !Array.isArray(st.monthlyFixedItems)) return result;

        const year = nowDate.getFullYear();
        const month = nowDate.getMonth() + 1;
        const day = nowDate.getDate();
        const curMonthStr = `${year}-${String(month).padStart(2, '0')}`;

        if (!Array.isArray(st.fixedChargeHistory)) st.fixedChargeHistory = [];
        if (st.lastFixedResetMonth && st.lastFixedResetMonth !== curMonthStr) {
          st.monthlyFixedItems.forEach(item => {
            if (item) item.paid = false;
          });
          st.lastFixedResetMonth = curMonthStr;
          result.resetApplied = true;
        } else if (!st.lastFixedResetMonth) {
          st.lastFixedResetMonth = curMonthStr;
        }

        st.monthlyFixedItems.forEach(item => {
          if (!item || item.paused) return;
          if (!isFixedDueInMonth(item, year, month)) return;
          const dueDay = Math.max(1, Math.min(31, parseInt(item.dueDay, 10) || 1));
          const alreadyChargedThisMonth = item.lastChargedMonth === curMonthStr ||
            st.fixedChargeHistory.some(h => h && h.fixedId === item.id && h.month === curMonthStr);

          if (item.autoCharge && !alreadyChargedThisMonth && dueDay <= day) {
            item.paid = true;
            item.lastChargedMonth = curMonthStr;
            const amt = Number(item.amount) || 0;
            st.fixedChargeHistory.push({
              id: `fchg_${curMonthStr}_${item.id}`,
              fixedId: item.id,
              name: item.name || 'Gasto fijo',
              amount: Number(amt.toFixed(2)),
              month: curMonthStr,
              chargedAt: nowDate.toISOString(),
              mode: 'auto',
              category: (typeof stripCategoryEmoji === 'function' ? stripCategoryEmoji(item.category) : item.category) || 'Otros'
            });
            result.autoChargedCount++;
            result.autoChargedNames.push(item.name || 'Gasto fijo');
            result.autoChargedTotal = Number((result.autoChargedTotal + amt).toFixed(2));
          }
        });

        return result;
      }

      function resolveExpenseDate(exp, wk, st) {
        const wNum = Number(wk && wk.weekNum) || 1;
        const dIdx = Math.max(0, Math.min(6, parseInt(exp && exp.dayIndex, 10) || 0));
        if (typeof getWeekDateRange === 'function') {
          const range = getWeekDateRange(wNum, st);
          if (range && range.start instanceof Date && !isNaN(range.start.getTime())) {
            const d = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() + dIdx);
            d.setHours(12, 0, 0, 0);
            return d;
          }
        }
        if (exp && exp.timestamp) {
          const td = new Date(exp.timestamp);
          if (!isNaN(td.getTime())) return td;
        }
        return new Date();
      }

      function computePeriodFinanceBreakdown(st, horizon = 'week', offset = 0, refDate = new Date()) {
        const refState = st || (typeof state !== 'undefined' ? state : {});
        const now = refDate instanceof Date ? new Date(refDate.getTime()) : new Date();
        now.setHours(12, 0, 0, 0);
        const h = ['today', 'week', 'month', 'year'].includes(horizon) ? horizon : 'week';
        const off = parseInt(offset, 10) || 0;
        const shortMonths = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const normCat = (raw) => {
          const clean = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(raw) : String(raw || '').trim();
          return clean || 'Otros';
        };

        const actW = (refState && refState.weeks && refState.weeks[refState.viewingWeek || refState.currentWeek || 1])
          || (typeof getActiveWeek === 'function' && typeof state !== 'undefined' && state ? getActiveWeek() : null);
        let start, end, prevStart, prevEnd, label, sublabel, periodBudgetLimit = 60, targetWeekNum = null;
        if (h === 'today') {
          start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off, 0, 0, 0, 0);
          end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999);
          prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1, 0, 0, 0, 0);
          prevEnd = new Date(prevStart.getFullYear(), prevStart.getMonth(), prevStart.getDate(), 23, 59, 59, 999);
          label = off === 0 ? `Hoy · ${start.getDate()} ${shortMonths[start.getMonth()]}` : `${start.getDate()} ${shortMonths[start.getMonth()]} ${start.getFullYear()}`;
          sublabel = 'Control diario: ritmo frente a tu media semanal recomendada';
          periodBudgetLimit = (Number(actW && actW.budgetLimit) || Number(refState.financeSettings && refState.financeSettings.manualBudget) || 60) / 7;
        } else if (h === 'week') {
          const baseWk = Number(refState.viewingWeek || refState.currentWeek || 1);
          targetWeekNum = Math.max(1, baseWk + off);
          const wkObj = (refState.weeks && refState.weeks[targetWeekNum]) || null;
          const rng = (typeof getWeekDateRange === 'function') ? getWeekDateRange(targetWeekNum, refState) : null;
          start = rng && rng.start ? new Date(rng.start.getTime()) : new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
          end = rng && rng.end ? new Date(rng.end.getTime()) : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
          const prevRng = targetWeekNum > 1 && typeof getWeekDateRange === 'function' ? getWeekDateRange(targetWeekNum - 1, refState) : null;
          prevStart = prevRng && prevRng.start ? new Date(prevRng.start.getTime()) : new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
          prevEnd = prevRng && prevRng.end ? new Date(prevRng.end.getTime()) : new Date(prevStart.getFullYear(), prevStart.getMonth(), prevStart.getDate() + 6, 23, 59, 59, 999);
          label = `Sem. #${targetWeekNum}${rng && rng.label ? ' · ' + rng.label.split(' ')[0] + ' ' + rng.label.split(' ')[1] : ''}`;
          sublabel = 'Gasto diario de Lunes a Domingo por categorías y comparativa semanal';
          periodBudgetLimit = Number(wkObj && wkObj.budgetLimit) || Number(refState.financeSettings && refState.financeSettings.manualBudget) || 60;
        } else if (h === 'month') {
          const baseM = new Date(now.getFullYear(), now.getMonth() + off, 1);
          start = new Date(baseM.getFullYear(), baseM.getMonth(), 1, 0, 0, 0, 0);
          end = new Date(baseM.getFullYear(), baseM.getMonth() + 1, 0, 23, 59, 59, 999);
          prevStart = new Date(baseM.getFullYear(), baseM.getMonth() - 1, 1, 0, 0, 0, 0);
          prevEnd = new Date(baseM.getFullYear(), baseM.getMonth(), 0, 23, 59, 59, 999);
          label = `${shortMonths[start.getMonth()]} ${start.getFullYear()}`;
          sublabel = 'Desglose semanal del mes separando generales, puntuales, fijos y ahorro neto';
          periodBudgetLimit = (Number(actW && actW.budgetLimit) || Number(refState.financeSettings && refState.financeSettings.manualBudget) || 60) * 4.333;
        } else {
          const yr = now.getFullYear() + off;
          start = new Date(yr, 0, 1, 0, 0, 0, 0);
          end = new Date(yr, 11, 31, 23, 59, 59, 999);
          prevStart = new Date(yr - 1, 0, 1, 0, 0, 0, 0);
          prevEnd = new Date(yr - 1, 11, 31, 23, 59, 59, 999);
          label = `Año ${yr}`;
          sublabel = 'Evolución anual mes a mes (enero a diciembre) con totales acumulados';
          periodBudgetLimit = (Number(actW && actW.budgetLimit) || Number(refState.financeSettings && refState.financeSettings.manualBudget) || 60) * 52;
        }

        const collectRange = (rStart, rEnd, wkOverrideNum = null) => {
          let regular = 0;
          let punctual = 0;
          const items = [];
          const catMap = {};
          Object.values(refState.weeks || {}).forEach(wk => {
            if (!wk || !Array.isArray(wk.expenses)) return;
            if (wkOverrideNum !== null && Number(wk.weekNum) !== wkOverrideNum) return;
            wk.expenses.forEach(exp => {
              if (!exp) return;
              const dObj = resolveExpenseDate(exp, wk, refState);
              if (wkOverrideNum === null && (dObj < rStart || dObj > rEnd)) return;
              const amt = Number(exp.amount) || 0;
              const isExcl = Boolean(exp.excludeFromWeeklyLimit);
              if (isExcl) punctual += amt;
              else regular += amt;
              const cat = normCat(exp.category);
              if (!catMap[cat]) catMap[cat] = { cat, regular: 0, punctual: 0, sum: 0, count: 0 };
              catMap[cat].sum += amt;
              catMap[cat].count++;
              if (isExcl) catMap[cat].punctual += amt;
              else catMap[cat].regular += amt;
              items.push({ ...exp, category: cat, dateObj: dObj, weekNum: wk.weekNum });
            });
          });

          // Recibos fijos cargados en el rango de meses [rStart..rEnd] (sin duplicar historial + estado actual)
          const monthKeys = [];
          const mCur = new Date(rStart.getFullYear(), rStart.getMonth(), 1);
          const mLimit = new Date(rEnd.getFullYear(), rEnd.getMonth(), 1);
          while (mCur <= mLimit) {
            monthKeys.push(`${mCur.getFullYear()}-${String(mCur.getMonth() + 1).padStart(2, '0')}`);
            mCur.setMonth(mCur.getMonth() + 1);
          }

          let fixed = 0;
          const fixedByMonth = {};
          const countedFixedKeys = new Set();
          (refState.fixedChargeHistory || []).forEach(fc => {
            if (!fc || !fc.month || !monthKeys.includes(fc.month)) return;
            const amt = Number(fc.amount) || 0;
            fixed += amt;
            fixedByMonth[fc.month] = (fixedByMonth[fc.month] || 0) + amt;
            if (fc.fixedId) countedFixedKeys.add(`${fc.month}_${fc.fixedId}`);
          });

          const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          if (monthKeys.includes(curMonthKey) && h !== 'today') {
            (refState.monthlyFixedItems || []).forEach(it => {
              if (!it || it.paused || !it.paid) return;
              if (!isFixedDueInMonth(it, now.getFullYear(), now.getMonth() + 1)) return;
              const k = `${curMonthKey}_${it.id}`;
              if (countedFixedKeys.has(k)) return;
              const amt = Number(it.amount) || 0;
              fixed += amt;
              fixedByMonth[curMonthKey] = (fixedByMonth[curMonthKey] || 0) + amt;
              countedFixedKeys.add(k);
            });
          } else if (h === 'today') {
            fixed = 0; // En vista de día, los recibos fijos del mes no distorsionan el ritmo diario
          }

          let netSavings = 0;
          ((refState.piggyBank && refState.piggyBank.history) || []).forEach(tr => {
            if (!tr || !tr.date) return;
            const td = new Date(tr.date);
            if (td < rStart || td > rEnd) return;
            if (tr.type === 'transfer_to_goal' || tr.type === 'transfer_from_goal') return;
            const delta = tr.type === 'goal_direct' ? (Number(tr.goalDelta) || 0) : (Number(tr.amount) || 0);
            netSavings += delta;
          });

          const categories = Object.values(catMap).sort((a, b) => b.sum - a.sum);
          return {
            regular: Number(regular.toFixed(2)),
            punctual: Number(punctual.toFixed(2)),
            fixed: Number(fixed.toFixed(2)),
            variableTotal: Number((regular + punctual).toFixed(2)),
            totalSpend: Number((regular + punctual + fixed).toFixed(2)),
            netSavings: Number(netSavings.toFixed(2)),
            fixedByMonth,
            categories,
            items
          };
        };

        const totals = collectRange(start, end, h === 'week' ? targetWeekNum : null);
        const prevTotals = collectRange(prevStart, prevEnd, h === 'week' && targetWeekNum > 1 ? (targetWeekNum - 1) : null);

        let deltaVariablePct = null;
        if (prevTotals.variableTotal > 0) {
          deltaVariablePct = Number((((totals.variableTotal - prevTotals.variableTotal) / prevTotals.variableTotal) * 100).toFixed(1));
        }

        // Buckets específicos para gráfica SVG de Mes / Año / Hoy
        const buckets = [];
        if (h === 'month') {
          const daysInMonth = end.getDate();
          const curMonthStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
          const fixedMonthTotal = totals.fixedByMonth[curMonthStr] || 0;
          const totalWeeks = Math.ceil(daysInMonth / 7);
          for (let wIdx = 0; wIdx < totalWeeks; wIdx++) {
            const dFrom = wIdx * 7 + 1;
            const dTo = Math.min(daysInMonth, (wIdx + 1) * 7);
            const bItems = totals.items.filter(it => it.dateObj.getDate() >= dFrom && it.dateObj.getDate() <= dTo);
            const reg = bItems.filter(it => !it.excludeFromWeeklyLimit).reduce((a, b) => a + (Number(b.amount) || 0), 0);
            const punc = bItems.filter(it => it.excludeFromWeeklyLimit).reduce((a, b) => a + (Number(b.amount) || 0), 0);
            const fx = wIdx === 0 ? fixedMonthTotal : 0;
            buckets.push({
              label: `Sem ${wIdx + 1}`,
              rangeLabel: `${dFrom}-${dTo} ${shortMonths[start.getMonth()]}`,
              regular: Number(reg.toFixed(2)),
              punctual: Number(punc.toFixed(2)),
              fixed: Number(fx.toFixed(2)),
              total: Number((reg + punc + fx).toFixed(2)),
              items: bItems
            });
          }
        } else if (h === 'year') {
          const yr = start.getFullYear();
          for (let mIdx = 0; mIdx < 12; mIdx++) {
            const mKey = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
            const bItems = totals.items.filter(it => it.dateObj.getFullYear() === yr && it.dateObj.getMonth() === mIdx);
            const reg = bItems.filter(it => !it.excludeFromWeeklyLimit).reduce((a, b) => a + (Number(b.amount) || 0), 0);
            const punc = bItems.filter(it => it.excludeFromWeeklyLimit).reduce((a, b) => a + (Number(b.amount) || 0), 0);
            const fx = Number((totals.fixedByMonth[mKey] || 0).toFixed(2));
            buckets.push({
              label: shortMonths[mIdx],
              monthKey: mKey,
              regular: Number(reg.toFixed(2)),
              punctual: Number(punc.toFixed(2)),
              fixed: fx,
              total: Number((reg + punc + fx).toFixed(2)),
              items: bItems
            });
          }
        } else if (h === 'today') {
          totals.categories.forEach(c => {
            buckets.push({
              label: c.cat,
              regular: Number(c.regular.toFixed(2)),
              punctual: Number(c.punctual.toFixed(2)),
              fixed: 0,
              total: Number(c.sum.toFixed(2))
            });
          });
        }

        return {
          horizon: h,
          offset: off,
          targetWeekNum,
          label,
          sublabel,
          start,
          end,
          periodBudgetLimit: Number(periodBudgetLimit.toFixed(2)),
          totals,
          prevTotals,
          deltaVariablePct,
          buckets
        };
      }

      function renderBudgetConfigVisuals(w, s) {
        if (!s) s = state.financeSettings || {};
        const finManBtn = document.getElementById('finModeManualBtn');
        const finAutoBtn = document.getElementById('finModeAutoBtn');
        const manBudInp = document.getElementById('tab3ManualBudgetInput');
        const quickChips = document.getElementById('tab3ManualQuickChips');
        const autoHintEl = document.getElementById('tab3AutoFormulaHint');
        const modeTagEl = document.getElementById('tab3WeeklyModeTag');

        const breakdown = (typeof getAutoWeeklyBudgetBreakdown === 'function')
          ? getAutoWeeklyBudgetBreakdown(state)
          : { monthlyIncome: Number(s.monthlyIncome) || 0, fixedEquivalent: 0, monthlySavingsGoal: Number(s.monthlySavingsGoal) || 0, netMonth: 0, deficit: 0, weeklyAutoCap: Number(s.manualBudget) || 60 };

        const isAuto = s.mode === 'auto';
        if (finManBtn) finManBtn.className = !isAuto ? 'px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs cursor-pointer transition' : 'px-2.5 py-1 rounded-lg font-bold text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white cursor-pointer transition';
        if (finAutoBtn) finAutoBtn.className = isAuto ? 'px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs cursor-pointer transition' : 'px-2.5 py-1 rounded-lg font-bold text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white cursor-pointer transition';

        if (manBudInp) {
          manBudInp.readOnly = isAuto;
          manBudInp.value = isAuto ? breakdown.weeklyAutoCap.toFixed(2) : (Number(s.manualBudget) || 60);
          manBudInp.classList.toggle('opacity-80', isAuto);
          manBudInp.classList.toggle('cursor-not-allowed', isAuto);
        }
        if (modeTagEl) {
          modeTagEl.textContent = isAuto ? 'Auto' : 'Manual';
          modeTagEl.className = isAuto
            ? 'px-1.5 py-0.2 rounded font-mono text-[8.5px] font-bold bg-theme-positive-soft text-theme-positive'
            : 'px-1.5 py-0.2 rounded font-mono text-[8.5px] font-bold bg-theme-soft text-theme-main';
        }
        if (quickChips) quickChips.classList.toggle('hidden', isAuto);
        if (autoHintEl) {
          if (isAuto) {
            autoHintEl.classList.remove('hidden');
            autoHintEl.innerHTML = `<div>(${breakdown.monthlyIncome.toFixed(0)}€ − ${breakdown.fixedEquivalent.toFixed(0)}€ fijos − ${breakdown.monthlySavingsGoal.toFixed(0)}€ ah.) ÷ 4,33</div><button type="button" onclick="app.setFinanceMode('manual')" class="underline text-[9px] text-stone-500 dark:text-slate-400 hover:text-theme-main cursor-pointer mt-0.5">Cambiar a tope manual</button>`;
          } else {
            autoHintEl.classList.add('hidden');
          }
        }

        const effectiveWeekly = isAuto ? breakdown.weeklyAutoCap : (Number(s.manualBudget) || 60);
        const monthlyWeeklyBudget = Number((effectiveWeekly * 4.333).toFixed(2));
        const inc = breakdown.monthlyIncome;
        const fixedEq = breakdown.fixedEquivalent;
        const savGoal = breakdown.monthlySavingsGoal;
        let freeMargin = Number((inc - fixedEq - savGoal - monthlyWeeklyBudget).toFixed(2));
        if (Math.abs(freeMargin) < 0.5) freeMargin = 0;

        const headlineEl = document.getElementById('tab3AllocHeadline');
        const fixedBar = document.getElementById('tab3AllocFixedBar');
        const savBar = document.getElementById('tab3AllocSavingsBar');
        const weekBar = document.getElementById('tab3AllocWeeklyBar');
        const marginBar = document.getElementById('tab3AllocMarginBar');
        const legendEl = document.getElementById('tab3AllocLegend');

        if (headlineEl) {
          if (inc <= 0) {
            headlineEl.textContent = 'Configura tus ingresos para ver el reparto';
            headlineEl.className = 'font-mono text-[10px] text-stone-500 dark:text-slate-400';
          } else if (freeMargin >= 0) {
            headlineEl.textContent = `Margen libre: +${freeMargin.toFixed(0)} €/mes`;
            headlineEl.className = 'font-mono font-bold text-theme-positive';
          } else {
            headlineEl.textContent = `Ajuste: ${freeMargin.toFixed(0)} €/mes (supera ingresos)`;
            headlineEl.className = 'font-mono font-bold text-theme-negative';
          }
        }

        const denom = Math.max(inc, fixedEq + savGoal + monthlyWeeklyBudget, 1);
        const pctF = Math.min(100, (fixedEq / denom) * 100);
        const pctS = Math.min(100 - pctF, (savGoal / denom) * 100);
        const pctW = Math.min(100 - pctF - pctS, (monthlyWeeklyBudget / denom) * 100);
        const pctM = Math.max(0, 100 - pctF - pctS - pctW);

        if (fixedBar) fixedBar.style.width = `${pctF.toFixed(1)}%`;
        if (savBar) savBar.style.width = `${pctS.toFixed(1)}%`;
        if (weekBar) weekBar.style.width = `${pctW.toFixed(1)}%`;
        if (marginBar) marginBar.style.width = `${pctM.toFixed(1)}%`;

        if (legendEl) {
          legendEl.innerHTML = `
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-theme-main shrink-0"></span>Fijos: <strong>${fixedEq.toFixed(0)}€</strong></span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-theme-positive shrink-0"></span>Ahorro: <strong>${savGoal.toFixed(0)}€</strong></span>
            <span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-theme-accent shrink-0"></span>Ocio 4,3sem: <strong>${monthlyWeeklyBudget.toFixed(0)}€</strong></span>
            ${freeMargin > 0 ? `<span class="inline-flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-stone-400 dark:bg-slate-500 shrink-0"></span>Libre: <strong>${freeMargin.toFixed(0)}€</strong></span>` : ''}
          `;
        }

        const antPreviewEl = document.getElementById('tab3AntCountPreview');
        if (antPreviewEl) {
          const antTh = Number(s.antThreshold) || 5.0;
          const regularExps = ((w && w.expenses) || []).filter(e => e && !e.excludeFromWeeklyLimit);
          const matchingAnt = regularExps.filter(e => Number(e.amount) <= antTh).length;
          antPreviewEl.textContent = `Detecta ${matchingAnt} de ${regularExps.length} compras esta semana`;
        }
      }

      // OLA 2B: INGRESOS POR MES (INDEPENDIENTES DEL HISTÓRICO), TOPES POR CATEGORÍA Y AUDITORÍA ANUAL DE FIJOS
      function getMonthIncomeBreakdown(st, monthKey) {
        const now = new Date();
        const mk = (typeof monthKey === 'string' && /^\d{4}-\d{2}$/.test(monthKey))
          ? monthKey
          : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const s = (st && st.financeSettings) || {};
        const fallbackBase = Number(s.monthlyIncome) || 0;
        const entry = (st && st.monthlyIncomes && typeof st.monthlyIncomes === 'object') ? st.monthlyIncomes[mk] : null;
        const hasCustomBase = Boolean(entry && entry.base !== undefined && entry.base !== null && entry.base !== '');
        const base = hasCustomBase ? (Number(entry.base) || 0) : fallbackBase;
        const extras = (entry && Array.isArray(entry.extras))
          ? entry.extras.filter(x => x && Number.isFinite(Number(x.amount)))
          : [];
        const extrasTotal = Number(extras.reduce((acc, x) => acc + (Number(x.amount) || 0), 0).toFixed(2));
        const total = Number((base + extrasTotal).toFixed(2));
        return {
          monthKey: mk,
          base: Number(base.toFixed(2)),
          extras,
          extrasTotal,
          total,
          isCustomMonth: Boolean(hasCustomBase || extras.length > 0)
        };
      }

      function computeCategoryBudgetsPace(st, monthKey, refDate = new Date()) {
        const now = refDate instanceof Date ? refDate : new Date();
        const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const mk = (typeof monthKey === 'string' && /^\d{4}-\d{2}$/.test(monthKey)) ? monthKey : curMonthKey;
        const [yr, mo] = mk.split('-').map(Number);
        const daysInMonth = new Date(yr, mo, 0).getDate();
        let dayOfMonth = daysInMonth;
        let monthElapsedPct = 100;
        if (mk === curMonthKey) {
          dayOfMonth = Math.max(1, Math.min(daysInMonth, now.getDate()));
          monthElapsedPct = Math.round((dayOfMonth / daysInMonth) * 100);
        } else if (mk > curMonthKey) {
          dayOfMonth = 0;
          monthElapsedPct = 0;
        }

        const normalizeCat = (c) => {
          const clean = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c) : String(c || '').trim();
          return (clean || 'Otros').trim();
        };

        const spentByCat = {};
        const weeksObj = (st && st.weeks) || {};
        Object.values(weeksObj).forEach(wk => {
          if (!wk || !Array.isArray(wk.expenses)) return;
          wk.expenses.forEach(e => {
            if (!e) return;
            const ed = resolveExpenseDate(e, wk, st);
            const eMk = `${ed.getFullYear()}-${String(ed.getMonth() + 1).padStart(2, '0')}`;
            if (eMk !== mk) return;
            const catName = normalizeCat(e.category);
            spentByCat[catName] = Number(((spentByCat[catName] || 0) + (Number(e.amount) || 0)).toFixed(2));
          });
        });

        const rawBudgets = (st && st.categoryBudgets && typeof st.categoryBudgets === 'object') ? st.categoryBudgets : {};
        const normalizedBudgets = {};
        Object.entries(rawBudgets).forEach(([k, v]) => {
          const num = Number(v);
          if (Number.isFinite(num) && num > 0) {
            normalizedBudgets[normalizeCat(k)] = Number(num.toFixed(2));
          }
        });

        const catSet = new Set([...Object.keys(normalizedBudgets), ...Object.keys(spentByCat)]);
        const items = [];
        let totalLimit = 0;
        let totalSpent = 0;
        let overLimitCount = 0;

        catSet.forEach(catName => {
          const limit = normalizedBudgets[catName] || 0;
          const spent = spentByCat[catName] || 0;
          if (limit <= 0 && spent <= 0) return;
          if (limit > 0) totalLimit += limit;
          totalSpent += spent;
          const spentPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
          const paceDelta = limit > 0 ? (spentPct - monthElapsedPct) : 0;
          let status = 'positive';
          if (limit > 0) {
            if (spent > limit || spentPct >= 100) {
              status = 'negative';
              overLimitCount++;
            } else if (spentPct >= 80 || paceDelta > 15) {
              status = 'warning';
            }
          }
          const projectedMonthEnd = (mk === curMonthKey && dayOfMonth > 0)
            ? Number(((spent / dayOfMonth) * daysInMonth).toFixed(2))
            : spent;
          items.push({
            category: catName,
            limit,
            spent,
            remaining: limit > 0 ? Number((limit - spent).toFixed(2)) : null,
            spentPct,
            paceDelta,
            status,
            projectedMonthEnd
          });
        });

        items.sort((a, b) => {
          if ((b.limit > 0 ? 1 : 0) !== (a.limit > 0 ? 1 : 0)) return (b.limit > 0 ? 1 : 0) - (a.limit > 0 ? 1 : 0);
          return b.spentPct - a.spentPct || b.spent - a.spent;
        });

        return {
          monthKey: mk,
          monthElapsedPct,
          daysInMonth,
          dayOfMonth,
          items,
          totalLimit: Number(totalLimit.toFixed(2)),
          totalSpent: Number(totalSpent.toFixed(2)),
          overLimitCount
        };
      }

      function computeFixedAnnualAudit(st, refDate = new Date()) {
        const now = refDate instanceof Date ? refDate : new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const curYear = now.getFullYear();
        const curMonth1 = now.getMonth() + 1;
        const multMap = { monthly: 12, bimonthly: 6, quarterly: 4, annual: 1 };
        const fixedList = (st && Array.isArray(st.monthlyFixedItems)) ? st.monthlyFixedItems : [];

        let annualTotal = 0;
        let pausedCount = 0;
        let pausedAnnualSavings = 0;
        const items = [];
        const upcomingRenewals = [];

        fixedList.forEach(it => {
          if (!it) return;
          const amt = Number(it.amount) || 0;
          const freq = it.frequency || 'monthly';
          const mult = multMap[freq] || 12;
          const annualCost = Number((amt * mult).toFixed(2));
          if (it.paused) {
            pausedCount++;
            pausedAnnualSavings += annualCost;
            return;
          }
          annualTotal += annualCost;
          items.push({
            id: it.id,
            name: it.name || 'Fijo',
            category: it.category || 'Fijos',
            amount: amt,
            frequency: freq,
            dueDay: Number(it.dueDay) || 1,
            annualCost,
            monthlyEq: Number((annualCost / 12).toFixed(2)),
            paid: Boolean(it.paid)
          });

          // Buscar próximo vencimiento en los próximos 14 días (mes actual y siguiente)
          const dueDay = Math.max(1, Math.min(31, Number(it.dueDay) || 1));
          for (let offsetM = 0; offsetM <= 1; offsetM++) {
            const probeDate = new Date(curYear, now.getMonth() + offsetM, 1);
            const pY = probeDate.getFullYear();
            const pM1 = probeDate.getMonth() + 1;
            if (!isFixedDueInMonth(it, pY, pM1)) continue;
            if (offsetM === 0 && it.paid) continue;
            const maxDay = new Date(pY, pM1, 0).getDate();
            const dueDate = new Date(pY, pM1 - 1, Math.min(dueDay, maxDay));
            const diffDays = Math.round((dueDate.getTime() - todayMidnight.getTime()) / 86400000);
            if (diffDays >= 0 && diffDays <= 14) {
              upcomingRenewals.push({
                id: it.id,
                name: it.name || 'Fijo',
                amount: amt,
                frequency: freq,
                dueDateStr: `${pY}-${String(pM1).padStart(2, '0')}-${String(Math.min(dueDay, maxDay)).padStart(2, '0')}`,
                daysUntil: diffDays
              });
              break;
            }
          }
        });

        items.sort((a, b) => b.annualCost - a.annualCost);
        upcomingRenewals.sort((a, b) => a.daysUntil - b.daysUntil || b.amount - a.amount);

        return {
          annualTotal: Number(annualTotal.toFixed(2)),
          monthlyEquivalent: Number((annualTotal / 12).toFixed(2)),
          activeCount: items.length,
          pausedCount,
          pausedAnnualSavings: Number(pausedAnnualSavings.toFixed(2)),
          items,
          upcomingRenewals
        };
      }

      // CÁLCULO CONTABLE REAL UNIFICADO (Disponible Real, Saldo Proyectado, Fijos Cargados/Pendientes, Hucha Libre Real)
      function computeFinancialSummary(st, activeWeek, refDate = new Date()) {
        const s = (st && st.financeSettings) || {};
        const now = refDate instanceof Date ? refDate : new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth();
        const curMonth1 = curMonth + 1;
        const curMonthStr = `${curYear}-${String(curMonth1).padStart(2, '0')}`;

        const freePiggy = Number(st && st.piggyBank && st.piggyBank.balance) || 0;
        const goalsTotal = ((st && st.savingsGoals) || []).reduce((acc, g) => acc + (Number(g && g.saved) || 0), 0);
        const totalSavings = Number((freePiggy + goalsTotal).toFixed(2));

        const history = (st && st.piggyBank && Array.isArray(st.piggyBank.history)) ? st.piggyBank.history : [];
        let monthDeposits = 0;
        let monthWithdrawals = 0;
        history.forEach(h => {
          if (!h || !h.date) return;
          const d = new Date(h.date);
          if (d.getFullYear() !== curYear || d.getMonth() !== curMonth) return;
          if (h.type === 'transfer_to_goal' || h.type === 'transfer_from_goal') return;
          const netVal = (h.type === 'goal_direct') ? (Number(h.goalDelta) || 0) : (Number(h.amount) || 0);
          if (netVal >= 0) monthDeposits += netVal;
          else monthWithdrawals += Math.abs(netVal);
        });
        const monthNetSavings = Number((monthDeposits - monthWithdrawals).toFixed(2));

        // Gastos Fijos del mes (diferenciando cargados vs pendientes y respetando pausados y periodicidad)
        const fixedItems = (st && Array.isArray(st.monthlyFixedItems)) ? st.monthlyFixedItems : [];
        let fixedChargedThisMonth = 0;
        let fixedPendingThisMonth = 0;
        let fixedPausedCount = 0;
        let fixedPendingCount = 0;
        fixedItems.forEach(it => {
          if (!it) return;
          if (it.paused) {
            fixedPausedCount++;
            return;
          }
          if (!isFixedDueInMonth(it, curYear, curMonth1)) return;
          const amt = Number(it.amount) || 0;
          if (it.paid) fixedChargedThisMonth += amt;
          else {
            fixedPendingThisMonth += amt;
            fixedPendingCount++;
          }
        });
        fixedChargedThisMonth = Number(fixedChargedThisMonth.toFixed(2));
        fixedPendingThisMonth = Number(fixedPendingThisMonth.toFixed(2));
        const fixedTotal = Number((fixedChargedThisMonth + fixedPendingThisMonth).toFixed(2));

        // Gastos Futuros previstos (sin mezclar con gastos ya ejecutados)
        const plannedList = (st && Array.isArray(st.plannedExpenses)) ? st.plannedExpenses : [];
        let plannedAvailableThisMonth = 0;
        let plannedPiggyTotal = 0;
        let plannedGoalsTotal = 0;
        let plannedAllUpcomingTotal = 0;
        let plannedActiveCount = 0;
        plannedList.forEach(p => {
          if (!p || (p.status && p.status !== 'planned')) return;
          const amt = Number(p.amount) || 0;
          if (amt <= 0) return;
          plannedActiveCount++;
          plannedAllUpcomingTotal += amt;
          const src = p.source || 'available';
          if (src === 'piggy') {
            plannedPiggyTotal += amt;
          } else if (src === 'goal') {
            plannedGoalsTotal += amt;
          } else {
            // Disponible del mes: resta de Saldo Proyectado si cae en el mes actual (o sin fecha definida)
            const pMonth = p.dueDate ? String(p.dueDate).slice(0, 7) : curMonthStr;
            if (pMonth <= curMonthStr) {
              plannedAvailableThisMonth += amt;
            }
          }
        });
        plannedAvailableThisMonth = Number(plannedAvailableThisMonth.toFixed(2));
        plannedPiggyTotal = Number(plannedPiggyTotal.toFixed(2));
        plannedGoalsTotal = Number(plannedGoalsTotal.toFixed(2));
        plannedAllUpcomingTotal = Number(plannedAllUpcomingTotal.toFixed(2));

        let monthExpenses = 0;
        const weeksObj = (st && st.weeks) || {};
        Object.values(weeksObj).forEach(wk => {
          if (!wk || !Array.isArray(wk.expenses)) return;
          wk.expenses.forEach(e => {
            if (!e) return;
            const ed = resolveExpenseDate(e, wk, st);
            if (ed.getFullYear() === curYear && ed.getMonth() === curMonth) {
              monthExpenses += Number(e.amount) || 0;
            }
          });
        });
        monthExpenses = Number(monthExpenses.toFixed(2));

        const incomeBreakdown = getMonthIncomeBreakdown(st, curMonthStr);
        const monthlyIncome = incomeBreakdown.total;
        const monthAvailable = monthlyIncome > 0
          ? Number((monthlyIncome - fixedTotal - monthExpenses - Math.max(0, monthNetSavings)).toFixed(2))
          : null;
        const monthProjectedAvailable = monthAvailable !== null
          ? Number((monthAvailable - plannedAvailableThisMonth).toFixed(2))
          : null;
        const freePiggyUncommitted = Number((freePiggy - plannedPiggyTotal).toFixed(2));

        return {
          monthKey: curMonthStr,
          monthlyIncome,
          monthlyIncomeBase: incomeBreakdown.base,
          monthlyIncomeExtras: incomeBreakdown.extrasTotal,
          monthlyIncomeExtrasList: incomeBreakdown.extras,
          monthlyIncomeIsCustom: incomeBreakdown.isCustomMonth,
          freePiggy: Number(freePiggy.toFixed(2)),
          freePiggyUncommitted,
          goalsTotal: Number(goalsTotal.toFixed(2)),
          totalSavings,
          monthDeposits: Number(monthDeposits.toFixed(2)),
          monthWithdrawals: Number(monthWithdrawals.toFixed(2)),
          monthNetSavings,
          fixedChargedThisMonth,
          fixedPendingThisMonth,
          fixedPausedCount,
          fixedPendingCount,
          fixedTotal,
          plannedAvailableThisMonth,
          plannedPiggyTotal,
          plannedGoalsTotal,
          plannedAllUpcomingTotal,
          plannedActiveCount,
          monthExpenses,
          monthlyIncome,
          monthAvailable,
          monthProjectedAvailable
        };
      }

      // RENDER PESTAÑA 3: FINANZAS PRO
      function renderTab3() {
        const w = getActiveWeek();
        const s = state.financeSettings;
        if (w && s && Number(w.weekNum) === Number(state.currentWeek)) {
          const prevWk = state.weeks && state.weeks[Number(w.weekNum) - 1];
          const carryAmt = (w.carriedOverAmount !== undefined && w.carriedOverAmount !== null)
            ? (Number(w.carriedOverAmount) || 0)
            : (Number(prevWk?.surplusDistribution?.carryNext) || 0);
          const baseLimit = s.mode === 'auto' && typeof calculateAutoWeeklyBudget === 'function'
            ? calculateAutoWeeklyBudget()
            : (Number(s.manualBudget) || 60);
          const expectedLimit = Number((baseLimit + carryAmt).toFixed(2));
          if (Math.abs((Number(w.budgetLimit) || 0) - expectedLimit) > 0.01) {
            w.budgetLimit = expectedLimit;
          }
        }

        const monIncInp = document.getElementById('tab3MonthlyIncome');
        const curMonthIncomeBase = getMonthIncomeBreakdown(state).base;
        if (monIncInp && document.activeElement !== monIncInp) monIncInp.value = curMonthIncomeBase;
        const monSavInp = document.getElementById('tab3MonthlySavings');
        if (monSavInp && document.activeElement !== monSavInp) monSavInp.value = s.monthlySavingsGoal;
        const antThInp = document.getElementById('tab3AntThreshold');
        if (antThInp && document.activeElement !== antThInp) antThInp.value = s.antThreshold;
        const manBudInp = document.getElementById('tab3ManualBudgetInput');
        if (manBudInp && document.activeElement !== manBudInp) manBudInp.value = s.manualBudget;
        renderBudgetConfigVisuals(w, s);

        // Resumen Contable Real: Disponible del mes, Hucha Libre, Patrimonio Total y Ahorro Neto
        const finSum = computeFinancialSummary(state, w);
        const piggyBal = finSum.freePiggy;
        const piggyBalDisplay = document.getElementById('tab3PiggyBalanceDisplay');
        if (piggyBalDisplay) piggyBalDisplay.textContent = `${piggyBal.toFixed(2)} €`;

        const availEl = document.getElementById('tab3FinAvailableDisplay');
        const availFormEl = document.getElementById('tab3FinAvailableFormula');
        const projBadgeEl = document.getElementById('tab3FinProjectedBadge');
        if (availEl) {
          if (finSum.monthAvailable === null) {
            availEl.textContent = 'Sin ingreso';
            availEl.className = 'text-base font-extrabold font-mono text-stone-400 dark:text-slate-500';
            if (availFormEl) availFormEl.textContent = 'Configura tus ingresos mensuales abajo';
            if (projBadgeEl) projBadgeEl.classList.add('hidden');
          } else {
            availEl.textContent = `${finSum.monthAvailable.toFixed(2)} €`;
            availEl.className = `text-xl font-extrabold font-mono ${finSum.monthAvailable >= 0 ? 'text-stone-900 dark:text-white' : 'text-theme-negative'}`;
            if (availFormEl) availFormEl.textContent = `${finSum.monthlyIncome.toFixed(0)}€ − ${finSum.fixedTotal.toFixed(0)}€ fijos (${finSum.fixedChargedThisMonth.toFixed(0)}€ carg.) − ${finSum.monthExpenses.toFixed(0)}€ var − ${Math.max(0, finSum.monthNetSavings).toFixed(0)}€ ah.`;
            if (projBadgeEl) {
              if (finSum.plannedAvailableThisMonth > 0 && finSum.monthProjectedAvailable !== null) {
                projBadgeEl.classList.remove('hidden');
                projBadgeEl.textContent = `Proyectado tras futuros: ${finSum.monthProjectedAvailable.toFixed(2)} €`;
                projBadgeEl.className = `inline-block mt-0.5 px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold ${finSum.monthProjectedAvailable >= 0 ? 'bg-theme-soft text-theme-main' : 'bg-theme-negative-soft text-theme-negative'}`;
              } else {
                projBadgeEl.classList.add('hidden');
              }
            }
          }
        }
        const piggySubEl = document.getElementById('tab3PiggyFreeSubnote');
        if (piggySubEl) {
          if (finSum.plannedPiggyTotal > 0) {
            piggySubEl.textContent = `Comprometido en futuros: ${finSum.plannedPiggyTotal.toFixed(2)} € · Libre real: ${finSum.freePiggyUncommitted.toFixed(2)} €`;
            piggySubEl.className = `text-[9.5px] font-mono block truncate ${finSum.freePiggyUncommitted >= 0 ? 'text-theme-warning' : 'text-theme-negative'}`;
          } else {
            piggySubEl.textContent = 'Dinero ahorrado sin asignar a metas';
            piggySubEl.className = 'text-[9.5px] text-stone-500 dark:text-slate-400 block truncate';
          }
        }
        const totalSavEl = document.getElementById('tab3TotalSavingsDisplay');
        if (totalSavEl) totalSavEl.textContent = `${finSum.totalSavings.toFixed(2)} €`;
        const goalsTotEl = document.getElementById('tab3GoalsTotalDisplay');
        if (goalsTotEl) goalsTotEl.textContent = `${finSum.freePiggy.toFixed(2)} € Hucha + ${finSum.goalsTotal.toFixed(2)} € Metas`;

        const savingsGoal = Number(s.monthlySavingsGoal) || 100;
        const goalPct = savingsGoal > 0 ? Math.max(0, Math.min(100, Math.round((finSum.monthNetSavings / savingsGoal) * 100))) : 0;
        const goalPctEl = document.getElementById('tab3PiggyGoalPct');
        const progBarEl = document.getElementById('tab3PiggyProgressBar');
        const monthSavingsEl = document.getElementById('tab3PiggyMonthSavings');
        const goalTargetEl = document.getElementById('tab3PiggyGoalTarget');
        const histCountEl = document.getElementById('tab3PiggyHistoryCount');
        const sparkContainer = document.getElementById('tab3PiggySparkline');

        if (goalPctEl) goalPctEl.textContent = `${goalPct}%`;
        if (progBarEl) progBarEl.style.width = `${goalPct}%`;
        if (monthSavingsEl) {
          const sign = finSum.monthNetSavings > 0 ? '+' : '';
          monthSavingsEl.textContent = `${sign}${finSum.monthNetSavings.toFixed(2)} € netos (+${finSum.monthDeposits.toFixed(0)}€ / −${finSum.monthWithdrawals.toFixed(0)}€)`;
        }
        if (goalTargetEl) goalTargetEl.textContent = `Meta: ${savingsGoal.toFixed(2)} €`;

        const historyCount = (state.piggyBank.history || []).length;
        if (histCountEl) histCountEl.textContent = `${historyCount} movimientos`;

        // Historial trazable unificado (últimos 8 movimientos)
        const ledgerEl = document.getElementById('tab3PiggyLedgerList');
        if (ledgerEl) {
          if (historyCount === 0) {
            ledgerEl.innerHTML = `<span class="text-[11px] text-stone-400 dark:text-slate-500 italic block py-1">Aún no hay movimientos en la hucha ni en tus metas.</span>`;
          } else {
            const typeMeta = {
              deposit: { label: 'Ingreso', cls: 'bg-theme-positive-soft text-theme-positive' },
              withdraw: { label: 'Retiro', cls: 'bg-theme-negative-soft text-theme-negative' },
              transfer_to_goal: { label: 'Hucha → Meta', cls: 'bg-theme-soft text-theme-main' },
              transfer_from_goal: { label: 'Meta → Hucha', cls: 'bg-theme-soft text-theme-main' },
              goal_direct: { label: 'Meta directo', cls: 'bg-theme-positive-soft text-theme-positive' }
            };
            ledgerEl.innerHTML = [...state.piggyBank.history].reverse().slice(0, 8).map(h => {
              const tKey = h.type || ((Number(h.amount) || 0) >= 0 ? 'deposit' : 'withdraw');
              const tm = typeMeta[tKey] || typeMeta.deposit;
              const displayAmt = (tKey === 'goal_direct') ? (Number(h.goalDelta) || 0) : (tKey === 'transfer_to_goal' ? Math.abs(Number(h.amount) || 0) : (Number(h.amount) || 0));
              const dStr = h.date ? new Date(h.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : '';
              const signStr = (tKey === 'transfer_to_goal' || tKey === 'transfer_from_goal') ? '' : (displayAmt >= 0 ? '+' : '');
              return `
                <div class="hairline-row flex items-center justify-between gap-2 py-1.5 px-1 text-[11px]">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold shrink-0 ${tm.cls}">${tm.label}</span>
                    <span class="truncate font-semibold text-stone-800 dark:text-slate-200">${escapeHtml(h.note || 'Movimiento')}</span>
                    <span class="text-[9.5px] font-mono text-stone-400 shrink-0">${dStr}</span>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <span class="font-mono font-bold ${displayAmt < 0 ? 'text-theme-negative' : 'text-theme-positive'}">${signStr}${displayAmt.toFixed(2)} €</span>
                    <button type="button" onclick="app.deletePiggyHistoryEntry('${escapeHtml(h.id)}')" class="text-stone-400 hover:text-theme-negative text-[10px] px-1 cursor-pointer" title="Eliminar y revertir movimiento">✕</button>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        if (sparkContainer) {
          if (historyCount === 0) {
            sparkContainer.innerHTML = `<span class="text-[10px] text-slate-500 italic">Sin transacciones registradas</span>`;
          } else {
            const recentHist = state.piggyBank.history.slice(-12);
            let running = piggyBal - recentHist.reduce((acc, h) => acc + h.amount, 0);
            const points = [];
            recentHist.forEach(h => {
              running += h.amount;
              points.push(running);
            });
            if (points.length === 1) points.unshift(points[0]);
            const minP = Math.min(...points);
            const maxP = Math.max(...points);
            const range = maxP - minP || 1;
            const svgW = 260;
            const svgH = 36;
            const pad = 4;
            const coords = points.map((val, idx) => {
              const x = pad + (idx / (points.length - 1)) * (svgW - pad * 2);
              const y = svgH - pad - ((val - minP) / range) * (svgH - pad * 2);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            });
            const pathD = `M ${coords.join(' L ')}`;
            const fillD = `M ${coords[0].split(',')[0]},${svgH} L ${coords.join(' L ')} L ${coords[coords.length - 1].split(',')[0]},${svgH} Z`;

            sparkContainer.innerHTML = `
              <svg class="w-full h-full overflow-visible" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="piggyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--theme-700)" stop-opacity="0.35"/>
                    <stop offset="100%" stop-color="var(--theme-700)" stop-opacity="0.0"/>
                  </linearGradient>
                </defs>
                <path d="${fillD}" fill="url(#piggyGrad)"></path>
                <path d="${pathD}" fill="none" stroke="var(--theme-700)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
              </svg>
            `;
          }
        }

        // Gastos Fijos Automáticos + Previsión de Gastos Futuros
        const nowF = new Date();
        const fYear = nowF.getFullYear();
        const fMonth1 = nowF.getMonth() + 1;
        const fDay = nowF.getDate();
        const freqLabel = { monthly: 'Mensual', bimonthly: 'Bimestral', quarterly: 'Trimestral', annual: 'Anual' };

        const fixedContainer = document.getElementById('tab3FixedItemsList');
        if (fixedContainer) {
          if (state.monthlyFixedItems.length === 0) {
            fixedContainer.innerHTML = `<div class="py-4 text-center space-y-2"><span class="text-stone-400 dark:text-slate-500 text-xs block italic">Sin recibos fijos configurados.</span><button type="button" onclick="app.openAddFixedItemModal()" class="px-3 py-1 rounded-xl bg-theme-soft border border-theme text-theme-main font-bold text-[11px] cursor-pointer">+ Añadir primer fijo</button></div>`;
          } else {
            fixedContainer.innerHTML = state.monthlyFixedItems.map((item) => {
              const dueThisMonth = isFixedDueInMonth(item, fYear, fMonth1);
              const dueDay = Math.max(1, Math.min(31, parseInt(item.dueDay, 10) || 1));
              let statusBadge = '';
              if (item.paused) {
                statusBadge = `<span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold bg-stone-200 dark:bg-slate-800 text-stone-500 dark:text-slate-400">Pausado</span>`;
              } else if (!dueThisMonth) {
                statusBadge = `<span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold subpanel-bg border border-theme/20 text-stone-500 dark:text-slate-400">Próx: ${getNextFixedDueMonthLabel(item, fYear, fMonth1)}</span>`;
              } else if (item.paid) {
                statusBadge = `<span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold bg-theme-soft border border-theme text-theme-main">Cargado</span>`;
              } else if (dueDay <= fDay) {
                statusBadge = `<span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-extrabold bg-theme-accent-soft border border-theme-accent/50 text-theme-accent">Pendiente</span>`;
              } else {
                statusBadge = `<span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold bg-theme-soft text-theme-main">Día ${dueDay}</span>`;
              }
              return `
                <div class="hairline-row flex items-center justify-between gap-2 text-xs py-2 px-1 ${item.paused ? 'opacity-60' : ''}" oncontextmenu="app.toggleFixedPaid('${escapeHtml(item.id)}'); return false;">
                  <div class="flex items-center gap-2 min-w-0">
                    <button type="button" onclick="app.toggleFixedPaid('${escapeHtml(item.id)}')" class="w-4 h-4 rounded flex items-center justify-center transition-all shrink-0 cursor-pointer ${item.paid ? 'bg-theme-main text-white' : 'border border-stone-300 dark:border-slate-700 hover:border-theme-main text-transparent'}" title="${item.paid ? 'Cargado este mes (clic para desmarcar)' : 'Confirmar cobro ahora'}">
                      <svg class="w-3 h-3 stroke-current" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    </button>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="font-bold text-stone-900 dark:text-white truncate ${item.paid ? 'line-through opacity-65' : ''}">${escapeHtml(item.name)}</span>
                        ${item.autoCharge ? '<span class="px-1 py-0.2 rounded font-mono text-[8.5px] font-bold bg-theme-soft text-theme-main shrink-0" title="Se carga automáticamente al llegar su día">AUTO</span>' : ''}
                      </div>
                      <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400">Día ${dueDay} · ${freqLabel[item.frequency || 'monthly'] || 'Mensual'}</span>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    ${statusBadge}
                    <span class="font-mono font-extrabold text-theme-main">${Number(item.amount).toFixed(2)} €</span>
                    <div class="hairline-actions flex items-center gap-0.5">
                      <button type="button" onclick="app.toggleFixedPaused('${escapeHtml(item.id)}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-warning transition cursor-pointer text-[10px] font-mono" title="${item.paused ? 'Reanudar recibo' : 'Pausar recibo'}">${item.paused ? '▶' : '⏸'}</button>
                      <button type="button" onclick="app.openAddFixedItemModal('${escapeHtml(item.id)}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-main transition cursor-pointer text-[10px]" title="Editar recibo">✎</button>
                      <button type="button" onclick="app.deleteFixedItem('${escapeHtml(item.id)}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-negative transition cursor-pointer text-[10px]" title="Eliminar recibo">✕</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('');
          }
        }

        const fixedTabCountEl = document.getElementById('tab3FixedTabCount');
        if (fixedTabCountEl) fixedTabCountEl.textContent = `${finSum.fixedPendingCount} pend.`;
        const fixedBreakdownEl = document.getElementById('tab3FixedBreakdownText');
        if (fixedBreakdownEl) fixedBreakdownEl.textContent = `Cargados: ${finSum.fixedChargedThisMonth.toFixed(2)} € · Pendientes: ${finSum.fixedPendingThisMonth.toFixed(2)} €`;
        const fixedTotalDisplay = document.getElementById('tab3FixedTotalDisplay');
        if (fixedTotalDisplay) fixedTotalDisplay.textContent = `${finSum.fixedTotal.toFixed(2)} €`;

        // Previsión de Gastos Futuros
        const plannedActive = (state.plannedExpenses || []).filter(p => p && (!p.status || p.status === 'planned'))
          .sort((a, b) => String(a.dueDate || '9999-99-99').localeCompare(String(b.dueDate || '9999-99-99')));
        const plannedContainer = document.getElementById('tab3PlannedItemsList');
        const todayIso = nowF.toISOString().split('T')[0];
        if (plannedContainer) {
          if (plannedActive.length === 0) {
            plannedContainer.innerHTML = `<div class="py-4 text-center space-y-2"><span class="text-stone-400 dark:text-slate-500 text-xs block italic">Sin gastos futuros planificados.</span><button type="button" onclick="app.openAddPlannedExpenseModal()" class="px-3 py-1 rounded-xl bg-theme-soft border border-theme text-theme-main font-bold text-[11px] cursor-pointer">+ Planificar gasto futuro</button></div>`;
          } else {
            plannedContainer.innerHTML = plannedActive.map(p => {
              let srcLabel = 'Disponible';
              if (p.source === 'piggy') srcLabel = 'Hucha Libre';
              else if (p.source === 'goal') {
                const gObj = (state.savingsGoals || []).find(g => g.id === p.goalId);
                srcLabel = gObj ? `Meta: ${gObj.title}` : 'Meta';
              }
              let dateBadge = 'Sin fecha';
              let dateCls = 'subpanel-bg text-stone-500 dark:text-slate-400';
              if (p.dueDate) {
                const diffD = Math.round((new Date(p.dueDate + 'T00:00:00') - new Date(todayIso + 'T00:00:00')) / 86400000);
                if (diffD < 0) { dateBadge = `Vencido ${Math.abs(diffD)}d`; dateCls = 'bg-theme-negative-soft text-theme-negative'; }
                else if (diffD === 0) { dateBadge = 'Hoy'; dateCls = 'bg-theme-accent-soft text-theme-accent'; }
                else if (diffD <= 7) { dateBadge = `En ${diffD}d`; dateCls = 'bg-theme-accent-soft text-theme-accent'; }
                else { dateBadge = p.dueDate.slice(5).split('-').reverse().join('/'); dateCls = 'bg-theme-soft text-theme-main'; }
              }
              return `
                <div class="hairline-row flex items-center justify-between gap-2 text-xs py-2 px-1">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                      <span class="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold shrink-0 ${dateCls}">${dateBadge}</span>
                      <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(p.title)}</span>
                    </div>
                    <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400">${escapeHtml(srcLabel)}${p.note ? ' · ' + escapeHtml(p.note) : ''}</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <span class="font-mono font-extrabold text-theme-accent">${Number(p.amount).toFixed(2)} €</span>
                    <button type="button" onclick="app.executePlannedExpense('${escapeHtml(p.id)}')" class="px-2 py-0.5 rounded-lg bg-theme-soft border border-theme/40 text-theme-main font-bold text-[10px] hover:opacity-90 cursor-pointer" title="Ejecutar pago real ahora">✓ Pagar</button>
                    <button type="button" onclick="app.openAddPlannedExpenseModal('${escapeHtml(p.id)}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-main text-[10px] cursor-pointer" title="Editar previsión">✎</button>
                    <button type="button" onclick="app.deletePlannedExpense('${escapeHtml(p.id)}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-negative text-[10px] cursor-pointer" title="Cancelar previsión">✕</button>
                  </div>
                </div>
              `;
            }).join('');
          }
        }
        const plannedTabCountEl = document.getElementById('tab3PlannedTabCount');
        if (plannedTabCountEl) plannedTabCountEl.textContent = `${finSum.plannedAllUpcomingTotal.toFixed(2)} €`;
        const plannedBreakEl = document.getElementById('tab3PlannedBreakdownText');
        if (plannedBreakEl) plannedBreakEl.textContent = `Este mes: ${finSum.plannedAvailableThisMonth.toFixed(2)} € · Hucha: ${finSum.plannedPiggyTotal.toFixed(2)} €`;
        const plannedTotEl = document.getElementById('tab3PlannedTotalDisplay');
        if (plannedTotEl) plannedTotEl.textContent = `${finSum.plannedAllUpcomingTotal.toFixed(2)} €`;

        // Gastos Semanales (Diferenciando los incluidos en el límite semanal vs puntuales/extraordinarios)
        const weekExps = Array.isArray(w.expenses) ? w.expenses : [];
        const spentInLimit = Number(weekExps.filter(e => e && !e.excludeFromWeeklyLimit).reduce((acc, it) => acc + (Number(it.amount) || 0), 0).toFixed(2));
        const spentExcluded = Number(weekExps.filter(e => e && e.excludeFromWeeklyLimit).reduce((acc, it) => acc + (Number(it.amount) || 0), 0).toFixed(2));
        const totalSpend = Number((spentInLimit + spentExcluded).toFixed(2));
        const weekTotalSpend = document.getElementById('tab3WeekTotalSpend');
        if (weekTotalSpend) {
          const exclPart = spentExcluded > 0 ? ` · Puntuales fuera de límite: ${spentExcluded.toFixed(2)} €` : '';
          weekTotalSpend.textContent = `En límite semanal: ${spentInLimit.toFixed(2)} € de ${Number(w.budgetLimit).toFixed(2)} €${exclPart}`;
        }
        const weekExclNoteEl = document.getElementById('tab3WeekExclusionSubnote');
        if (weekExclNoteEl) {
          weekExclNoteEl.textContent = spentExcluded > 0
            ? `Total real gastado: ${totalSpend.toFixed(2)} € (los puntuales no consumen tope semanal pero sí restan del Disponible del mes).`
            : 'Marca un gasto como puntual si no quieres que consuma tu límite semanal de ocio/café (sí resta del Disponible del mes).';
        }

        const expContainer = document.getElementById('tab3ExpensesTableContainer');
        if (expContainer) {
          const _prevExpScroll = expContainer.scrollTop;
          if (w.expenses.length === 0) {
            expContainer.innerHTML = `<div class="py-5 px-3 text-center space-y-2"><span class="text-stone-400 dark:text-slate-500 block text-xs italic">No hay gastos registrados en esta semana.</span><button type="button" onclick="const el=document.getElementById('tab3InlineAmount'); if(el){el.focus();} else {app.toggleDockExpense(true);}" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme text-theme-main text-[11px] font-bold hover:opacity-90 transition cursor-pointer">+ Registrar primer gasto</button></div>`;
          } else {
            expContainer.innerHTML = [...w.expenses].reverse().map(e => {
              const cleanCat = (typeof stripCategoryEmoji === 'function') ? (stripCategoryEmoji(e.category) || 'Otros') : (e.category || 'Otros');
              const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(cleanCat, 'w-3.5 h-3.5 text-theme-main shrink-0') : '';
              const isExcl = Boolean(e.excludeFromWeeklyLimit);
              return `
                <div data-expense-id="${e.id}" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="hairline-row flex flex-nowrap items-start sm:items-center justify-between gap-2 text-xs py-2 px-1 cursor-pointer">
                  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 flex-1">
                    <div class="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
                      <span class="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-theme-main border border-stone-300 dark:border-slate-700 shrink-0">${DAYS[e.dayIndex] || 'LUN'}</span>
                      ${catSvg}
                      <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(e.concept)}</span>
                      <span class="text-[10px] text-stone-500 dark:text-slate-400 truncate hidden sm:inline">${escapeHtml(cleanCat)}</span>
                    </div>
                    ${isExcl ? `<div class="basis-full sm:basis-auto flex items-center pl-11 sm:pl-0"><button type="button" onclick="event.stopPropagation(); app.toggleExpenseWeeklyExclusion('${e.id}')" class="px-1.5 py-0.2 rounded font-mono text-[9px] font-bold bg-theme-accent-soft text-theme-accent border border-theme-accent/30 shrink-0 cursor-pointer" title="Excluido del límite semanal (clic para volver a incluir)">Puntual · fuera límite</button></div>` : ''}
                  </div>
                  <div class="flex items-center gap-2 shrink-0 ml-auto">
                    <span class="font-mono font-extrabold ${isExcl ? 'text-stone-700 dark:text-slate-200' : 'text-theme-main'}">${Number(e.amount).toFixed(2)} €</span>
                    <div class="hairline-actions flex items-center gap-1">
                      <button type="button" onclick="event.stopPropagation(); app.toggleExpenseWeeklyExclusion('${e.id}')" class="px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold subpanel-bg border ${isExcl ? 'border-theme-accent/50 text-theme-accent' : 'border-stone-300/70 dark:border-slate-700/70 text-stone-700 dark:text-slate-300 hover:text-theme-main'} transition cursor-pointer" title="${isExcl ? 'Incluir en el límite semanal' : 'Excluir del límite semanal (puntual)'}">${isExcl ? 'Incluir' : 'Puntual'}</button>
                      <button onclick="app.openEditExpenseModal('${e.id}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-main transition" title="Editar gasto">
                        <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button onclick="app.deleteExpense('${e.id}')" class="p-1 rounded text-stone-600 dark:text-slate-300 hover:text-theme-negative transition" title="Eliminar gasto">✕</button>
                      <button type="button" onclick="app.openExpenseActionsMenu(event, '${e.id}')" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/70 dark:border-slate-700/70 hover:border-theme-main text-stone-700 dark:text-slate-200 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('');
          }
          expContainer.scrollTop = _prevExpScroll;
        }

        // Formulario inline categorías, selector de día y sugerencias frecuentes en Pestaña 3
        const inlineCat = document.getElementById('tab3InlineCategory');
        if (inlineCat) {
          inlineCat.innerHTML = (state.financeSettings.customCategories || []).map(c => {
            const cleanN = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : c.name;
            return `<option value="${escapeHtml(cleanN)}">${escapeHtml(cleanN)}</option>`;
          }).join('');
          if (typeof app !== 'undefined' && typeof app.syncCategoryDefaultExclusion === 'function') {
            app.syncCategoryDefaultExclusion('tab3InlineCategory', 'tab3InlineExcludeWeekly');
          }
        }
        const inlineDay = document.getElementById('tab3InlineDaySelect');
        if (inlineDay) {
          const defDayIdx = (state.ui && typeof state.ui.lastExpenseDayIdx === 'number' && state.ui.lastExpenseDayIdx >= 0 && state.ui.lastExpenseDayIdx <= 6)
            ? state.ui.lastExpenseDayIdx
            : ((new Date().getDay() + 6) % 7);
          inlineDay.innerHTML = DAYS.map((d, i) => `<option value="${i}" ${i === defDayIdx ? 'selected' : ''}>${d}</option>`).join('');
        }

        if (typeof app.renderTab3ConceptChips === 'function') {
          app.renderTab3ConceptChips(document.getElementById('tab3InlineConcept')?.value || '');
        }

        // Gráfica de Distribución y Explorador Financiero Temporal (Hoy / Semana / Mes / Año)
        if (typeof renderFinanceTimeExplorer === 'function') {
          renderFinanceTimeExplorer(w, totalSpend);
        } else if (typeof renderDailyExpenseChart === 'function') {
          renderDailyExpenseChart(w, totalSpend);
        }

        // Análisis Interactivo de Finanzas por Categoría y Concepto
        if (typeof app !== 'undefined' && typeof app.renderFinanceAnalysisPanel === 'function') {
          app.renderFinanceAnalysisPanel();
        }

        // Analítica Gastos Hormiga por Categoría y Concepto (solo sobre gastos regulares en límite semanal)
        const antTh = Number(s.antThreshold) || 5.0;
        const regularExps = weekExps.filter(e => e && !e.excludeFromWeeklyLimit);
        const antExpenses = regularExps.filter(e => Number(e.amount) <= antTh);
        const antSum = antExpenses.reduce((a, b) => a + Number(b.amount), 0);
        const antBadge = document.getElementById('tab3AntPercentageBadge');
        if (antBadge) antBadge.textContent = `${antSum.toFixed(2)} € (${spentInLimit > 0 ? ((antSum/spentInLimit)*100).toFixed(1) : 0}% del gasto)`;

        const antCards = document.getElementById('tab3AntSummaryCards');
        if (antCards) {
          antCards.innerHTML = `
            <div class="p-3 rounded-xl subpanel-bg border">
              <span class="text-stone-500 dark:text-slate-400 text-[11px]">Micro-pagos Hormiga:</span>
              <div class="text-xl font-extrabold font-mono text-stone-900 dark:text-white">${antExpenses.length} <span class="text-xs text-stone-500 dark:text-slate-400 font-normal">de ${regularExps.length} compras</span></div>
              <div class="text-[10px] text-theme-main font-semibold">${((antExpenses.length / (regularExps.length || 1)) * 100).toFixed(0)}% del volumen en límite</div>
            </div>
            <div class="p-3 rounded-xl subpanel-bg border">
              <span class="text-stone-500 dark:text-slate-400 text-[11px]">Impacto Económico:</span>
              <div class="text-xl font-extrabold text-theme-accent font-mono">${antSum.toFixed(2)} €</div>
              <div class="text-[10px] text-stone-500 dark:text-slate-400">${((antSum / (w.budgetLimit || 1)) * 100).toFixed(1)}% del tope semanal</div>
            </div>
            <div class="col-span-2 sm:col-span-1 p-3 rounded-xl subpanel-bg border">
              <span class="text-stone-500 dark:text-slate-400 text-[11px]">Ticket Promedio Hormiga:</span>
              <div class="text-xl font-extrabold text-theme-main font-mono">${antExpenses.length > 0 ? (antSum / antExpenses.length).toFixed(2) : '0.00'} €</div>
              <div class="text-[10px] text-stone-500 dark:text-slate-400">Media por micro-compra</div>
            </div>
          `;
        }

        // 1. Fuga de Dinero por Categoría
        const catMap = {};
        antExpenses.forEach(e => {
          const cat = (typeof stripCategoryEmoji === 'function' ? stripCategoryEmoji(e.category) : e.category) || 'Otros';
          if (!catMap[cat]) catMap[cat] = { count: 0, sum: 0 };
          catMap[cat].count++;
          catMap[cat].sum += Number(e.amount);
        });

        const sortedCats = Object.entries(catMap).sort((a, b) => b[1].sum - a[1].sum);
        const antCategoryEl = document.getElementById('tab3AntCategoryBreakdown');
        if (antCategoryEl) {
          antCategoryEl.innerHTML = sortedCats.length === 0 ? `<span class="text-stone-500 dark:text-slate-400 text-xs">Sin micro-gastos registrados.</span>` : sortedCats.map(([cat, info]) => {
            const pct = antSum > 0 ? (info.sum / antSum) * 100 : 0;
            const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(cat, 'w-3.5 h-3.5 text-theme-main shrink-0') : '';
            return `
              <div class="p-2 rounded-xl subpanel-bg border space-y-1">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-bold text-stone-900 dark:text-white flex items-center gap-1.5 min-w-0 truncate">${catSvg}<span class="truncate">${escapeHtml(cat)}</span></span>
                  <span class="font-mono font-extrabold text-theme-accent shrink-0">${info.sum.toFixed(2)} € (${pct.toFixed(0)}%)</span>
                </div>
                <div class="h-2 w-full bg-stone-200 dark:bg-slate-900 rounded-full overflow-hidden border border-stone-300 dark:border-slate-800">
                  <div style="width: ${pct}%" class="h-full bg-theme-accent rounded-full"></div>
                </div>
              </div>
            `;
          }).join('');
        }

        // 2. Ranking de Conceptos con Insignia de Categoría (Líneas Editoriales Hairline con botón ↗)
        const conceptRanking = {};
        antExpenses.forEach(e => {
          const key = (e.concept || '').trim().toLowerCase();
          if (!conceptRanking[key]) conceptRanking[key] = { label: e.concept, category: e.category, count: 0, sum: 0 };
          conceptRanking[key].count++;
          conceptRanking[key].sum += Number(e.amount);
        });

        const sortedRanking = Object.values(conceptRanking).sort((a, b) => b.sum - a.sum);
        const antRankingEl = document.getElementById('tab3AntRanking');
        if (antRankingEl) {
          antRankingEl.innerHTML = sortedRanking.length === 0 ? `<span class="text-stone-400 dark:text-slate-500 text-xs py-2 block italic">No hay micro-gastos registrados.</span>` : sortedRanking.map((item, idx) => {
            const cleanCat = (typeof stripCategoryEmoji === 'function') ? (stripCategoryEmoji(item.category) || 'Otros') : (item.category || 'Otros');
            const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(cleanCat, 'w-3.5 h-3.5 text-theme-main shrink-0') : '';
            return `
              <div class="hairline-row flex items-center justify-between gap-2 text-xs py-2 px-1">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="catalog-idx w-5 shrink-0">${String(idx + 1).padStart(2, '0')}</span>
                  ${catSvg}
                  <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(item.label)}</span>
                  <span class="px-1.5 py-0.2 rounded font-mono text-[9px] bg-stone-200 dark:bg-slate-800 text-theme-main dark:text-theme-main font-bold border border-stone-300 dark:border-slate-700 shrink-0">x${item.count}</span>
                </div>
                <div class="flex items-center gap-2.5 shrink-0 ml-2">
                  <span class="font-mono font-bold text-theme-negative dark:text-theme-negative">${item.sum.toFixed(2)} €</span>
                  <button type="button" onclick="app.fillTab3Concept('${item.label.replace(/'/g, "\\'")}')" class="w-6 h-6 rounded-full subpanel-bg border border-stone-300 dark:border-slate-700 hover:border-theme text-stone-600 dark:text-slate-300 hover:text-theme-main flex items-center justify-center font-bold text-xs transition cursor-pointer" title="Registrar otro gasto de este concepto">↗</button>
                </div>
              </div>
            `;
          }).join('');
        }

        // Metas de Ahorro Individuales
        renderSavingsGoals();
      }

      function renderSavingsGoals() {
        const container = document.getElementById('tab3SavingsGoalsGrid');
        if (!container) return;
        const goals = state.savingsGoals || [];

        if (goals.length === 0) {
          container.innerHTML = `
            <div class="col-span-full py-8 text-center border-2 border-dashed border-stone-200 dark:border-slate-800 rounded-2xl">
              <div class="vector-seal bg-theme-main text-white w-10 h-10 mx-auto mb-2.5 shadow-sm">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>
              </div>
              <p class="font-serif font-bold text-sm text-stone-800 dark:text-slate-200">No tienes metas de ahorro activas</p>
              <p class="text-xs text-stone-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-4">Crea una meta para tu próximo viaje, compra tecnológica, fondo de emergencia o capricho personal.</p>
              <button type="button" onclick="app.openAddSavingsGoalModal()" class="px-3.5 py-1.5 rounded-xl bg-theme-main text-white font-semibold text-xs shadow-md border border-theme inline-flex items-center gap-1.5 active:translate-y-0.5 transition">
                <span>+</span> Crear Primera Meta
              </button>
            </div>
          `;
          return;
        }

        container.innerHTML = goals.map(g => {
          const target = Number(g.target) || 0;
          const saved = Number(g.saved) || 0;
          const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
          const isCompleted = target > 0 && saved >= target;
          const remaining = Math.max(0, target - saved);

          const goalIconSvg = isCompleted
            ? `<div class="vector-seal bg-theme-accent text-white w-6 h-6 shadow-xs shrink-0"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg></div>`
            : `<div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg></div>`;

          return `
            <div class="p-3.5 rounded-2xl subpanel-bg border border-stone-200 dark:border-slate-800 flex flex-col justify-between gap-3 shadow-xs relative overflow-hidden transition hover:border-theme/60">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    ${goalIconSvg}
                    <h3 class="font-bold text-sm text-stone-900 dark:text-white truncate" title="${g.title}">${g.title}</h3>
                  </div>
                  <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono mt-0.5 block">
                    ${isCompleted ? '¡Meta conseguida!' : `Faltan ${remaining.toFixed(2)} €`}
                  </span>
                </div>
                <button type="button" onclick="app.deleteSavingsGoal('${g.id}')" class="p-1 rounded text-stone-400 hover:text-theme-negative transition text-xs" title="Eliminar meta">✕</button>
              </div>

              <div class="space-y-1.5">
                <div class="flex items-baseline justify-between text-xs font-mono">
                  <span class="font-extrabold text-theme-main text-sm">${saved.toFixed(2)} €</span>
                  <span class="text-stone-500 dark:text-slate-400 font-semibold text-[11px]">/ ${target.toFixed(2)} € (${pct}%)</span>
                </div>
                <div class="w-full h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden border border-stone-300 dark:border-slate-700">
                  <div class="h-full bg-theme-main transition-all duration-300 rounded-full" style="width: ${pct}%"></div>
                </div>
              </div>

              <div class="flex items-center gap-2 pt-1 border-t border-stone-200/60 dark:border-slate-800/80">
                <button type="button" onclick="app.openContributeSavingsGoalModal('${g.id}')" class="flex-1 py-1.5 rounded-xl bg-theme-main hover:opacity-95 text-white font-semibold text-xs flex items-center justify-center gap-1 shadow-xs border border-theme active:translate-y-0.5 transition">
                  <span>±</span> Aportar / Retirar
                </button>
              </div>
            </div>
          `;
        }).join('');
      }


if (typeof window !== 'undefined') {
  window.isFixedDueInMonth = isFixedDueInMonth;
  window.getNextFixedDueMonthLabel = getNextFixedDueMonthLabel;
  window.processMonthlyFixedCycle = processMonthlyFixedCycle;
  window.getMonthIncomeBreakdown = getMonthIncomeBreakdown;
  window.computeCategoryBudgetsPace = computeCategoryBudgetsPace;
  window.computeFixedAnnualAudit = computeFixedAnnualAudit;
  window.computeFinancialSummary = computeFinancialSummary;
  window.resolveExpenseDate = resolveExpenseDate;
  window.computePeriodFinanceBreakdown = computePeriodFinanceBreakdown;
  window.renderBudgetConfigVisuals = renderBudgetConfigVisuals;
  window.FinanceModule = { isFixedDueInMonth, getNextFixedDueMonthLabel, processMonthlyFixedCycle, getMonthIncomeBreakdown, computeCategoryBudgetsPace, computeFixedAnnualAudit, computeFinancialSummary, resolveExpenseDate, computePeriodFinanceBreakdown, renderBudgetConfigVisuals, renderQuickExpensesUI, findLearnedCategoryForConcept, applyLearnedCategoryToSelect, getMatchingExpenseConcepts, renderDockExpenseDaySummary, renderDockExpenseUI, updateBulkToolbar, renderTab3, renderSavingsGoals };
}
