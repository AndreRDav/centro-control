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
          catSelect.innerHTML = (state.financeSettings.customCategories || []).map(c => `<option value="${c.emoji} ${c.name}">${c.emoji} ${c.name}</option>`).join('');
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
              const emoji = (e.category || '📦').split(' ')[0] || '📦';
              const cleanCategory = (e.category || '').replace(/^[^\s]+\s*/, '');
              return `
                <div data-expense-id="${e.id}" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="hairline-row flex items-center justify-between text-xs py-1.5 px-1 hover:bg-stone-200/40 dark:hover:bg-slate-800/40 rounded-lg transition cursor-pointer">
                  <div class="flex items-center gap-2 truncate min-w-0">
                    <span class="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-slate-300 border border-stone-300 dark:border-slate-700 shrink-0">${DAYS[e.dayIndex] || 'LUN'}</span>
                    <span class="emoji-sticker text-[11px] shrink-0">${emoji}</span>
                    <span class="font-bold text-stone-900 dark:text-white truncate">${escapeHtml(e.concept)}</span>
                    ${cleanCategory ? `<span class="text-[10px] text-stone-400 dark:text-slate-500 truncate hidden sm:inline">• ${cleanCategory}</span>` : ''}
                  </div>
                  <div class="flex items-center gap-2.5 shrink-0 ml-2">
                    <span class="font-mono font-extrabold text-theme-accent">${Number(e.amount).toFixed(2)} €</span>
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
        listEl.innerHTML = dayExps.slice().reverse().map(e => `
          <div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg panel-bg border border-theme/20 text-[10.5px]">
            <div class="min-w-0">
              <span class="font-semibold text-stone-800 dark:text-slate-200 truncate block">${escapeHtml(e.concept || 'Gasto')}</span>
              <span class="text-[9.5px] text-stone-400 truncate block">${escapeHtml(String(e.category || '').replace(/^[^\s]+\s*/, ''))}</span>
            </div>
            <span class="font-mono font-bold text-stone-900 dark:text-white shrink-0">${Number(e.amount).toFixed(2)} €</span>
          </div>
        `).join('');
      }

      function renderDockExpenseUI(filterQuery = '') {
        const catSelect = document.getElementById('dockExpenseCategory');
        if (catSelect) {
          catSelect.innerHTML = (state.financeSettings.customCategories || []).map(c => `<option value="${c.emoji} ${c.name}">${c.emoji} ${c.name}</option>`).join('');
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

      // CÁLCULO CONTABLE REAL UNIFICADO (Disponible del mes, Hucha Libre, Metas y Ahorro Neto)
      function computeFinancialSummary(st, activeWeek) {
        const s = (st && st.financeSettings) || {};
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth();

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
          // Las transferencias internas Hucha <-> Meta no alteran el ahorro neto mensual
          if (h.type === 'transfer_to_goal' || h.type === 'transfer_from_goal') return;
          const netVal = (h.type === 'goal_direct') ? (Number(h.goalDelta) || 0) : (Number(h.amount) || 0);
          if (netVal >= 0) monthDeposits += netVal;
          else monthWithdrawals += Math.abs(netVal);
        });
        const monthNetSavings = Number((monthDeposits - monthWithdrawals).toFixed(2));

        const fixedItems = (st && Array.isArray(st.monthlyFixedItems)) ? st.monthlyFixedItems : [];
        const fixedTotal = Number(fixedItems.reduce((acc, it) => acc + (Number(it && it.amount) || 0), 0).toFixed(2));

        let monthExpenses = 0;
        const weeksObj = (st && st.weeks) || {};
        Object.values(weeksObj).forEach(wk => {
          if (!wk || !Array.isArray(wk.expenses)) return;
          wk.expenses.forEach(e => {
            if (!e) return;
            if (e.timestamp) {
              const ed = new Date(e.timestamp);
              if (ed.getFullYear() === curYear && ed.getMonth() === curMonth) {
                monthExpenses += Number(e.amount) || 0;
              }
            } else if (activeWeek && wk.weekNum === activeWeek.weekNum) {
              monthExpenses += Number(e.amount) || 0;
            }
          });
        });
        monthExpenses = Number(monthExpenses.toFixed(2));

        const monthlyIncome = Number(s.monthlyIncome) || 0;
        const monthAvailable = monthlyIncome > 0
          ? Number((monthlyIncome - fixedTotal - monthExpenses - Math.max(0, monthNetSavings)).toFixed(2))
          : null;

        return {
          freePiggy: Number(freePiggy.toFixed(2)),
          goalsTotal: Number(goalsTotal.toFixed(2)),
          totalSavings,
          monthDeposits: Number(monthDeposits.toFixed(2)),
          monthWithdrawals: Number(monthWithdrawals.toFixed(2)),
          monthNetSavings,
          fixedTotal,
          monthExpenses,
          monthlyIncome,
          monthAvailable
        };
      }

      // RENDER PESTAÑA 3: FINANZAS PRO
      function renderTab3() {
        const w = getActiveWeek();
        const s = state.financeSettings;

        const finManBtn = document.getElementById('finModeManualBtn');
        if (finManBtn) finManBtn.className = s.mode === 'manual' ? 'px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs' : 'px-2.5 py-1 rounded-lg font-bold text-slate-400 hover:text-white transition';
        const finAutoBtn = document.getElementById('finModeAutoBtn');
        if (finAutoBtn) finAutoBtn.className = s.mode === 'auto' ? 'px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs' : 'px-2.5 py-1 rounded-lg font-bold text-slate-400 hover:text-white transition';

        const manBudInp = document.getElementById('tab3ManualBudgetInput');
        if (manBudInp) manBudInp.value = s.manualBudget;
        const monIncInp = document.getElementById('tab3MonthlyIncome');
        if (monIncInp) monIncInp.value = s.monthlyIncome;
        const monSavInp = document.getElementById('tab3MonthlySavings');
        if (monSavInp) monSavInp.value = s.monthlySavingsGoal;
        const antThInp = document.getElementById('tab3AntThreshold');
        if (antThInp) antThInp.value = s.antThreshold;

        // Resumen Contable Real: Disponible del mes, Hucha Libre, Patrimonio Total y Ahorro Neto
        const finSum = computeFinancialSummary(state, w);
        const piggyBal = finSum.freePiggy;
        const piggyBalDisplay = document.getElementById('tab3PiggyBalanceDisplay');
        if (piggyBalDisplay) piggyBalDisplay.textContent = `${piggyBal.toFixed(2)} €`;

        const availEl = document.getElementById('tab3FinAvailableDisplay');
        const availFormEl = document.getElementById('tab3FinAvailableFormula');
        if (availEl) {
          if (finSum.monthAvailable === null) {
            availEl.textContent = 'Sin ingreso';
            availEl.className = 'text-base font-extrabold font-mono text-stone-400 dark:text-slate-500';
            if (availFormEl) availFormEl.textContent = 'Configura tus ingresos mensuales abajo';
          } else {
            availEl.textContent = `${finSum.monthAvailable.toFixed(2)} €`;
            availEl.className = `text-xl font-extrabold font-mono ${finSum.monthAvailable >= 0 ? 'text-stone-900 dark:text-white' : 'text-theme-negative'}`;
            if (availFormEl) availFormEl.textContent = `${finSum.monthlyIncome.toFixed(0)}€ − ${finSum.fixedTotal.toFixed(0)}€ fijos − ${finSum.monthExpenses.toFixed(0)}€ gastos − ${Math.max(0, finSum.monthNetSavings).toFixed(0)}€ ahorro`;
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

        // Gastos Fijos Mensuales (Líneas Editoriales Hairline)
        const fixedContainer = document.getElementById('tab3FixedItemsList');
        if (state.monthlyFixedItems.length === 0) {
          fixedContainer.innerHTML = `<span class="text-stone-400 dark:text-slate-500 text-xs py-3 block text-center italic">Sin recibos fijos mensuales.</span>`;
        } else {
          fixedContainer.innerHTML = state.monthlyFixedItems.map((item, idx) => `
            <div class="hairline-row flex items-center justify-between text-xs py-2 px-1 cursor-pointer" oncontextmenu="app.toggleFixedPaid('${item.id}'); return false;">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="catalog-idx w-5">${String(idx + 1).padStart(2, '0')}</span>
                <button onclick="app.toggleFixedPaid('${item.id}')" class="w-4 h-4 rounded flex items-center justify-center transition-all ${item.paid ? 'bg-theme-main text-white' : 'border border-stone-300 dark:border-slate-700 hover:border-theme-main text-transparent'}" title="${item.paid ? 'Marcado como pagado' : 'Pendiente de pago'}">
                  <svg class="w-3 h-3 stroke-current" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </button>
                <span class="font-bold text-slate-100 dark:text-white truncate ${item.paid ? 'line-through opacity-60' : ''}">${item.name}</span>
              </div>
              <div class="flex items-center gap-3 shrink-0">
                <span class="font-mono font-extrabold text-theme-main dark:text-theme-main">${Number(item.amount).toFixed(2)} €</span>
                <div class="hairline-actions flex items-center gap-1">
                  <button onclick="app.deleteFixedItem('${item.id}')" class="p-1 rounded text-stone-400 hover:text-theme-negative transition" title="Eliminar recibo">✕</button>
                </div>
              </div>
            </div>
          `).join('');
        }

        const fixedTotal = state.monthlyFixedItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        const fixedTotalDisplay = document.getElementById('tab3FixedTotalDisplay');
        if (fixedTotalDisplay) fixedTotalDisplay.textContent = `${fixedTotal.toFixed(2)} €`;

        // Gastos Semanales (Líneas Editoriales Hairline)
        const totalSpend = (w.expenses || []).reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        const weekTotalSpend = document.getElementById('tab3WeekTotalSpend');
        if (weekTotalSpend) weekTotalSpend.textContent = `Total Gastado: ${totalSpend.toFixed(2)} € de ${Number(w.budgetLimit).toFixed(2)} €`;

        const expContainer = document.getElementById('tab3ExpensesTableContainer');
        if (expContainer) {
          const _prevExpScroll = expContainer.scrollTop;
          if (w.expenses.length === 0) {
            expContainer.innerHTML = `<div class="py-5 px-3 text-center space-y-2"><span class="text-stone-400 dark:text-slate-500 block text-xs italic">No hay gastos registrados en esta semana.</span><button type="button" onclick="const el=document.getElementById('tab3InlineAmount'); if(el){el.focus();} else {app.toggleDockExpense(true);}" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme text-theme-main text-[11px] font-bold hover:opacity-90 transition cursor-pointer">+ Registrar primer gasto</button></div>`;
          } else {
            expContainer.innerHTML = [...w.expenses].reverse().map(e => {
              const emoji = (e.category || '📦').split(' ')[0] || '📦';
              return `
                <div data-expense-id="${e.id}" oncontextmenu="app.openExpenseActionsMenu(event, '${e.id}'); return false;" class="hairline-row flex items-center justify-between text-xs py-2 px-1 cursor-pointer">
                  <div class="flex items-center gap-2 truncate">
                    <span class="px-1.5 py-0.5 rounded font-mono font-bold text-[10px] bg-stone-200 dark:bg-slate-800 text-stone-700 dark:text-theme-main border border-stone-300 dark:border-slate-700 shrink-0">${DAYS[e.dayIndex] || 'LUN'}</span>
                    <span class="emoji-sticker text-[11px] shrink-0">${emoji}</span>
                    <span class="font-bold text-slate-100 dark:text-white truncate">${escapeHtml(e.concept)}</span>
                    <span class="text-[10px] text-stone-400 dark:text-slate-400 truncate hidden sm:inline">${escapeHtml((e.category || '').replace(/^[^\s]+\s*/, ''))}</span>
                  </div>
                  <div class="flex items-center gap-2.5 shrink-0">
                    <span class="font-mono font-extrabold text-theme-positive dark:text-theme-positive">${Number(e.amount).toFixed(2)} €</span>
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
          expContainer.scrollTop = _prevExpScroll;
        }

        // Formulario inline categorías, selector de día y sugerencias frecuentes en Pestaña 3
        const inlineCat = document.getElementById('tab3InlineCategory');
        if (inlineCat) {
          inlineCat.innerHTML = (state.financeSettings.customCategories || []).map(c => `<option value="${c.emoji} ${c.name}">${c.emoji} ${c.name}</option>`).join('');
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

        // Gráfica de Distribución de Gastos Diarios por Categoría (Lunes a Domingo)
        if (typeof renderDailyExpenseChart === 'function') {
          renderDailyExpenseChart(w, totalSpend);
        }

        // Analítica Gastos Hormiga por Categoría y Concepto
        const antTh = Number(s.antThreshold) || 5.0;
        const antExpenses = (w.expenses || []).filter(e => Number(e.amount) <= antTh);
        const antSum = antExpenses.reduce((a, b) => a + Number(b.amount), 0);
        const antBadge = document.getElementById('tab3AntPercentageBadge');
        if (antBadge) antBadge.textContent = `${antSum.toFixed(2)} € (${totalSpend > 0 ? ((antSum/totalSpend)*100).toFixed(1) : 0}% del gasto)`;

        const antCards = document.getElementById('tab3AntSummaryCards');
        if (antCards) {
          antCards.innerHTML = `
            <div class="p-3 rounded-xl subpanel-bg border">
              <span class="text-stone-500 dark:text-slate-400 text-[11px]">Micro-pagos Hormiga:</span>
              <div class="text-xl font-extrabold font-mono text-stone-900 dark:text-white">${antExpenses.length} <span class="text-xs text-stone-500 dark:text-slate-400 font-normal">de ${(w.expenses || []).length} compras</span></div>
              <div class="text-[10px] text-theme-main font-semibold">${((antExpenses.length / ((w.expenses && w.expenses.length) || 1)) * 100).toFixed(0)}% del volumen total</div>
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
          const cat = e.category || 'Otros';
          if (!catMap[cat]) catMap[cat] = { count: 0, sum: 0 };
          catMap[cat].count++;
          catMap[cat].sum += Number(e.amount);
        });

        const sortedCats = Object.entries(catMap).sort((a, b) => b[1].sum - a[1].sum);
        const antCategoryEl = document.getElementById('tab3AntCategoryBreakdown');
        if (antCategoryEl) {
          antCategoryEl.innerHTML = sortedCats.length === 0 ? `<span class="text-slate-400 text-xs">Sin micro-gastos registrados.</span>` : sortedCats.map(([cat, info]) => {
            const pct = antSum > 0 ? (info.sum / antSum) * 100 : 0;
            return `
              <div class="p-2 rounded-xl subpanel-bg border space-y-1">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-bold text-stone-900 dark:text-white">${cat}</span>
                  <span class="font-mono font-extrabold text-theme-accent">${info.sum.toFixed(2)} € (${pct.toFixed(0)}%)</span>
                </div>
                <div class="h-2 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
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
            const emoji = (item.category || '📦').split(' ')[0] || '📦';
            return `
              <div class="hairline-row flex items-center justify-between text-xs py-2 px-1 cursor-pointer" oncontextmenu="app.toggleFixedPaid('${item.id}'); return false;">
                <div class="flex items-center gap-2.5 truncate">
                  <span class="catalog-idx w-5">${String(idx + 1).padStart(2, '0')}</span>
                  <span class="emoji-sticker text-[11px] shrink-0">${emoji}</span>
                  <span class="font-bold text-slate-100 dark:text-white truncate">${escapeHtml(item.label)}</span>
                  <span class="px-1.5 py-0.2 rounded font-mono text-[9px] bg-stone-200 dark:bg-slate-800 text-theme-main dark:text-theme-main font-bold border border-stone-300 dark:border-slate-700 shrink-0">x${item.count}</span>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                  <span class="font-mono font-bold text-theme-negative dark:text-theme-negative">${item.sum.toFixed(2)} €</span>
                  <button type="button" onclick="app.fillTab3Concept('${item.label.replace(/'/g, "\\'")}')" class="w-6 h-6 rounded-full subpanel-bg border border-stone-300 dark:border-slate-700 hover:border-theme text-stone-400 hover:text-theme-main flex items-center justify-center font-bold text-xs transition" title="Registrar otro gasto de este concepto">↗</button>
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
  window.computeFinancialSummary = computeFinancialSummary;
  window.FinanceModule = { computeFinancialSummary, renderQuickExpensesUI, findLearnedCategoryForConcept, applyLearnedCategoryToSelect, getMatchingExpenseConcepts, renderDockExpenseDaySummary, renderDockExpenseUI, updateBulkToolbar, renderTab3, renderSavingsGoals };
}
