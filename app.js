// CENTRO DE CONTROL - APP CORE CONTROLLER
// UI Renderers, Tab Handlers, Modals & Business Logic
'use strict';

      // RENDERIZADO GENERAL Y KPIS
      function renderHeaderAndKPIs() {
        const w = getActiveWeek();
        const m = calculateWeekMetrics(w);
        const todayDayIndex = (new Date().getDay() + 6) % 7;
        const dateRange = getWeekDateRange(w.weekNum);

        // Tema y Paleta Bicolor Adaptativa Total
        const html = document.documentElement;
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        const themeIconEl = document.getElementById('themeToggleIcon');
        const quickThemeIconEl = document.getElementById('headerQuickThemeIcon');
        const sunSvg = '<svg class="w-3.5 h-3.5 text-theme-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
        const moonSvg = '<svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
        if (state.theme === 'light') {
          html.classList.remove('dark');
          if (themeIconEl) themeIconEl.innerHTML = sunSvg;
          if (quickThemeIconEl) quickThemeIconEl.innerHTML = sunSvg;
          document.getElementById('themeToggleText').textContent = 'Modo Claro';
          if (metaTheme) metaTheme.content = '#f5f0e8';
        } else {
          html.classList.add('dark');
          if (themeIconEl) themeIconEl.innerHTML = moonSvg;
          if (quickThemeIconEl) quickThemeIconEl.innerHTML = moonSvg;
          document.getElementById('themeToggleText').textContent = 'Modo Oscuro';
          if (metaTheme) metaTheme.content = '#080d1a';
        }
        applyAccentPalette(state.themePalette || 'blue_red');
        if (typeof app !== 'undefined' && typeof app.renderOnboardingChecklistAndBanners === 'function') {
          app.renderOnboardingChecklistAndBanners();
        }

        // Header Semanas y Fechas
        document.getElementById('headerWeekBadge').textContent = `Semana #${w.weekNum}`;
        document.getElementById('headerDateRangeBadge').textContent = dateRange.label;

        // Candado Solo Lectura / Edición
        const isPastWeek = state.viewingWeek !== state.currentWeek;
        const lockBtn = document.getElementById('readOnlyLockBtn');
        const lockIcon = document.getElementById('lockIcon');
        const lockText = document.getElementById('lockText');
        const banner = document.getElementById('historicalBanner');

        if (isPastWeek && state.isReadOnlyLocked) {
          if (lockIcon) lockIcon.innerHTML = '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
          lockText.textContent = 'Solo Lectura';
          lockBtn.className = 'px-2 py-0.5 rounded text-[10px] font-bold border border-theme-accent bg-theme-accent-soft text-theme-accent transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0';
          banner.classList.add('hidden');
          document.getElementById('tab1').classList.add('readonly-locked');
        } else if (isPastWeek && !state.isReadOnlyLocked) {
          if (lockIcon) lockIcon.innerHTML = '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';
          lockText.textContent = 'Modo Edición';
          lockBtn.className = 'px-2 py-0.5 rounded text-[10px] font-bold border border-theme bg-theme-soft text-theme-main transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0';
          banner.classList.remove('hidden');
          document.getElementById('tab1').classList.remove('readonly-locked');
        } else {
          // Semana actual siempre editable
          if (lockIcon) lockIcon.innerHTML = '<svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
          lockText.textContent = 'Activa';
          lockBtn.className = 'px-2 py-0.5 rounded text-[10px] font-bold border border-theme bg-theme-soft text-theme-main transition flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0';
          banner.classList.add('hidden');
          document.getElementById('tab1').classList.remove('readonly-locked');
        }

        // Banner Permanente de Cierre de Semana Vencida (Con comprobación de cierre por sesión y preferencias)
        const pendingCloseBanner = document.getElementById('pendingWeekCloseBanner');
        const overdue = isWeekOverdue(state.currentWeek);
        const pPref = state.uiPreferences || {};
        const allowSysBanners = (pPref.showSystemBanners !== false);
        if (pendingCloseBanner) {
          if (overdue && (!state.weeks[state.currentWeek] || !state.weeks[state.currentWeek].isClosed) && allowSysBanners && !app.isBannerDismissed('pendingWeekCloseBanner')) {
            pendingCloseBanner.classList.remove('hidden');
            const pendingText = document.getElementById('pendingWeekCloseBannerText');
            if (pendingText) {
              pendingText.textContent = `La Semana #${state.currentWeek} (${dateRange.label}) ya ha finalizado.`;
            }
          } else {
            pendingCloseBanner.classList.add('hidden');
          }
        }

        // Widget de Próximo Hito Académico y Personal (Alta Visibilidad en Hero Banner y Cabecera)
        renderMilestoneWidget();

        // Sincronizar estado del acordeón de KPIs (Exclusión mutua entre resumen y detalle)
        const kpiBody = document.getElementById('kpisCollapsibleBody');
        const kpiSlimGrid = document.getElementById('kpisSlimGrid');
        const kpiTitleBox = document.getElementById('kpisSlimTitleBox');
        const kpiTxt = document.getElementById('kpisSlimStatusText');
        const kpiArr = document.getElementById('kpisSlimArrow');
        if (kpiBody && state.uiPreferences && state.uiPreferences.kpisCollapsed !== undefined) {
          if (state.uiPreferences.kpisCollapsed) {
            kpiBody.classList.add('hidden');
            if (kpiSlimGrid) kpiSlimGrid.classList.remove('hidden');
            if (kpiTitleBox) kpiTitleBox.className = 'flex items-center sm:flex-col sm:items-start justify-between sm:justify-center gap-1 sm:gap-1.5 shrink-0 sm:w-44 md:w-48 pr-2 sm:border-r border-theme/20 pb-1 sm:pb-0';
            if (kpiTxt) kpiTxt.textContent = 'Ver Desglose';
            if (kpiArr) kpiArr.textContent = '▼';
          } else {
            kpiBody.classList.remove('hidden');
            if (kpiSlimGrid) kpiSlimGrid.classList.add('hidden');
            if (kpiTitleBox) kpiTitleBox.className = 'w-full flex items-center justify-between border-b border-theme/20 pb-2';
            if (kpiTxt) kpiTxt.textContent = 'Plegar';
            if (kpiArr) kpiArr.textContent = '▲';
          }
        }

        // KPI 1 Dinámico (Módulos Base Activos + Hábitos Personalizados de la Semana en Visualización)
        const enabled = getWeekEnabledModules(w);
        const activeHabits = (state?.customHabits || []).filter(h => h.active !== false);

        document.getElementById('kpi1BlocksCount').textContent = `${m.blocksMetCount} / ${m.totalActiveBlocks}`;
        const kpi1Card = document.getElementById('kpiCard1');
        if (m.totalActiveBlocks > 0 && m.blocksMetCount === m.totalActiveBlocks) kpi1Card.classList.add('gold-glow');
        else kpi1Card.classList.remove('gold-glow');

        const batteryData = [];
        if (enabled.gym) batteryData.push({ id: 'gym', name: 'Gimnasio', icon: 'dumbbell', pct: m.gymPct });
        if (enabled.run) batteryData.push({ id: 'run', name: 'Running', icon: 'run', pct: m.runPct });
        if (enabled.study) batteryData.push({ id: 'study', name: 'Estudio', icon: 'book', pct: m.studyPct });
        if (enabled.academic) batteryData.push({ id: 'academic', name: 'Clases', icon: 'graduation-cap', pct: m.attPct });
        if (enabled.nutri) batteryData.push({ id: 'nutri', name: 'Nutrición', icon: 'apple', pct: m.nutriPct });
        if (enabled.budget) batteryData.push({ id: 'budget', name: 'Presupuesto', icon: 'wallet', pct: m.finPct });
        activeHabits.forEach(h => {
          batteryData.push({
            id: h.id,
            name: h.name,
            icon: h.iconId || h.icon || h.emoji || 'star',
            pct: m.customHabitsPct[h.id] || 0
          });
        });

        // Contenedor adaptable: 1 fila si son <= 6, o rejilla de 2 filas compactas (máx 6 por fila) si hay más
        const totalBats = batteryData.length;
        const useGrid = totalBats > 6;
        const batContainer = document.getElementById('kpi1Batteries');
        if (batContainer) {
          if (useGrid) {
            batContainer.className = 'grid grid-cols-6 gap-x-1 gap-y-1 pt-1 items-end w-full';
          } else {
            batContainer.className = 'flex flex-nowrap gap-1 pt-1 items-end h-8 sm:h-9 overflow-hidden w-full';
          }

          batContainer.innerHTML = batteryData.map(b => {
            const color = getScoreColor(b.pct);
            const height = Math.min(100, Math.max(12, b.pct));
            return `
              <div class="flex-1 min-w-[16px] max-w-[42px] flex flex-col items-center gap-0.5 justify-end" title="${escapeHtml(b.name)}: ${Math.round(b.pct)}%">
                <div class="w-full subpanel-bg rounded ${useGrid ? 'h-4 sm:h-5' : 'h-5 sm:h-6'} overflow-hidden flex flex-col justify-end p-0.5 border">
                  <div style="height:${height}%; background-color:${color};" class="w-full rounded-xs transition-all duration-300"></div>
                </div>
                <div class="w-3.5 h-3.5 sm:w-4 sm:h-4 flex items-center justify-center text-stone-500 dark:text-slate-400">
                  ${renderItemIcon(b.icon, 'w-3 h-3 text-stone-600 dark:text-slate-300')}
                </div>
              </div>
            `;
          }).join('');
        }

        // KPI 2
        const studyPlan = (w.studyHoursPlan || []).reduce((a, b) => a + Number(b), 0) || 15;
        document.getElementById('kpi2RingBox').innerHTML = renderSvgRing(m.studyPct, m.studyReal, studyPlan);
        document.getElementById('kpi2Numbers').textContent = `${formatHoursToHMin(m.studyReal)} / ${formatHoursToHMin(studyPlan)}`;

        let planUntilToday = 0, realUntilToday = 0;
        for (let d = 0; d <= todayDayIndex; d++) {
          planUntilToday += Number(w.studyHoursPlan[d] || 0);
          realUntilToday += Number(w.studyRealHours[d] || 0);
        }
        const deltaStudy = realUntilToday - planUntilToday;
        const compEl = document.getElementById('kpi2Compensate');
        if (deltaStudy >= 0) {
          compEl.textContent = `Al día (+${formatHoursToHMin(deltaStudy)})`;
          compEl.className = 'text-[10px] text-theme-main font-bold flex items-center gap-1';
        } else {
          const daysLeft = Math.max(1, 6 - todayDayIndex);
          compEl.textContent = `Faltan +${formatHoursToHMin(Math.abs(deltaStudy) / daysLeft)}/d`;
          compEl.className = 'text-[10px] text-theme-accent font-bold flex items-center gap-1';
        }

        document.getElementById('kpi2MiniBars').innerHTML = w.studyRealHours.map((h, i) => {
          const plan = Number(w.studyHoursPlan[i] || 3);
          const pct = plan > 0 ? (h / plan) * 100 : 0;
          return `
            <div class="w-2 subpanel-bg rounded-xs h-5 flex flex-col justify-end p-0.2 border" title="${DAYS[i]}: ${h}h / ${plan}h">
              <div style="height:${Math.min(100, Math.max(12, pct))}%; background-color:${getScoreColor(pct)};" class="w-full rounded-xs"></div>
            </div>
          `;
        }).join('');

        // KPI 3
        let pCount = 0, hCount = 0, aCount = 0, pendCount = 0;
        w.days.forEach(d => {
          (d.attendance || []).forEach(c => {
            if (c.status === 'present') pCount++;
            else if (c.status === 'holiday') hCount++;
            else if (c.status === 'absent') aCount++;
            else pendCount++;
          });
        });
        const totalSessions = pCount + hCount + aCount + pendCount || 1;
        document.getElementById('kpi3Percent').textContent = `${Math.round(m.attPct)}%`;
        document.getElementById('kpi3Bar').innerHTML = `
          <div style="width:${(pCount/totalSessions)*100}%" class="bg-theme-positive-soft h-full"></div>
          <div style="width:${(hCount/totalSessions)*100}%" class="bg-theme-warning-soft h-full"></div>
          <div style="width:${(aCount/totalSessions)*100}%" class="bg-theme-negative-soft h-full"></div>
          <div style="width:${(pendCount/totalSessions)*100}%" class="bg-slate-700 h-full"></div>
        `;
        document.getElementById('kpi3Counts').innerHTML = `
          <span class="text-theme-positive font-bold flex items-center gap-0.5"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> ${pCount}</span>
          <span class="text-theme-warning font-bold flex items-center gap-0.5"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg> ${hCount}</span>
          <span class="text-theme-negative font-bold flex items-center gap-0.5"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> ${aCount}</span>
          <span class="text-stone-400 dark:text-slate-500 flex items-center gap-0.5"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg> ${pendCount}</span>
        `;

        // KPI 4 & Pacing Diario (evalúa límite semanal sobre gastos regulares; puntuales se muestran aparte)
        document.getElementById('kpi4Numbers').textContent = `${m.spent.toFixed(2)} / ${m.budget.toFixed(2)} €`;
        const spendPct = m.budget > 0 ? (m.spent / m.budget) * 100 : 0;
        const thermo = document.getElementById('kpi4Thermo');
        thermo.style.width = `${Math.min(100, spendPct)}%`;
        if (spendPct > 100) thermo.className = 'h-full bg-theme-negative-soft transition-all duration-300';
        else if (spendPct >= 80) thermo.className = 'h-full bg-theme-warning-soft transition-all duration-300';
        else thermo.className = 'h-full bg-theme-positive-soft transition-all duration-300';

        const avail = Math.max(0, m.budget - m.spent);
        document.getElementById('kpi4Available').textContent = `Disp: ${avail.toFixed(2)} €`;
        document.getElementById('quickSpendAvailable').textContent = `Disp: ${avail.toFixed(2)} €`;

        // Pacing sugerido diario
        const remainingDays = Math.max(1, 7 - todayDayIndex);
        const dailyPacing = (avail / remainingDays).toFixed(1);
        document.getElementById('kpi4PacingDaily').textContent = `Ritmo: ~${dailyPacing}€/d`;

        const projected = (m.spent / (todayDayIndex + 1)) * 7;
        const projEl = document.getElementById('kpi4Projection');
        if (m.spentExcluded > 0) {
          projEl.textContent = `+${m.spentExcluded.toFixed(0)}€ punt. · Proy: ~${projected.toFixed(0)}€`;
          projEl.className = projected > m.budget ? 'text-theme-negative font-medium font-mono' : 'text-theme-main font-medium font-mono';
        } else if (projected > m.budget) {
          projEl.textContent = `Proy: ~${projected.toFixed(0)}€ (Exceso)`;
          projEl.className = 'text-theme-negative font-medium font-mono';
        } else {
          projEl.textContent = `Proy: ~${projected.toFixed(0)}€ (OK)`;
          projEl.className = 'text-theme-main font-medium font-mono';
        }

        // Actualizar mini-tarjetas horizontales en la cabecera plegada de 4 KPIs
        const chipScore = document.getElementById('kpiChipScore');
        const chipStudy = document.getElementById('kpiChipStudy');
        const chipAtt = document.getElementById('kpiChipAttendance');
        const chipExp = document.getElementById('kpiChipExpenses');
        
        const scoreVal = Math.round(m.score || 0);
        if (chipScore) chipScore.textContent = `${scoreVal}/100`;
        const scoreBar = document.getElementById('kpiSlimScoreBar');
        if (scoreBar) {
          scoreBar.style.width = `${Math.min(100, Math.max(0, scoreVal))}%`;
          scoreBar.style.backgroundColor = getScoreColor(scoreVal);
        }

        const studyRealH = m.studyReal || 0;
        const studyGoalH = m.studyGoal || (w.goals && w.goals.studyHours) || 20;
        if (chipStudy) chipStudy.textContent = formatHoursToHMin(studyRealH);
        const studyMeta = document.getElementById('kpiSlimStudyMeta');
        if (studyMeta) studyMeta.textContent = `Meta: ${formatHoursToHMin(studyGoalH)}`;
        const studyBar = document.getElementById('kpiSlimStudyBar');
        if (studyBar) {
          const studyPct = studyGoalH > 0 ? Math.min(100, Math.round((studyRealH / studyGoalH) * 100)) : 0;
          studyBar.style.width = `${studyPct}%`;
        }

        const attPct = Math.round(m.attPct || 0);
        if (chipAtt) chipAtt.textContent = `${attPct}%`;
        const attBar = document.getElementById('kpiSlimAttendanceBar');
        if (attBar) {
          attBar.style.width = `${Math.min(100, Math.max(0, attPct))}%`;
        }
        const attCount = document.getElementById('kpiSlimAttendanceCount');
        if (attCount) {
          const totalClases = (m.classesTotal !== undefined) ? m.classesTotal : (m.classesDone || 0);
          attCount.textContent = `${totalClases} ${totalClases === 1 ? 'clase' : 'clases'}`;
        }

        const spentVal = Number(m.spent) || 0;
        const budgetVal = Number(m.budget) || (w.budget && w.budget.weekly) || 100;
        if (chipExp) chipExp.textContent = `${spentVal.toFixed(2)}€`;
        const expBudget = document.getElementById('kpiSlimExpensesBudget');
        if (expBudget) {
          const rem = Math.max(0, budgetVal - spentVal);
          expBudget.textContent = m.spentExcluded > 0 ? `Restan: ${rem.toFixed(0)}€ (+${m.spentExcluded.toFixed(0)}€ punt.)` : `Restan: ${rem.toFixed(0)}€`;
        }
        const expBar = document.getElementById('kpiSlimExpensesBar');
        if (expBar) {
          const expPct = budgetVal > 0 ? Math.min(100, Math.round((spentVal / budgetVal) * 100)) : 0;
          expBar.style.width = `${expPct}%`;
          expBar.style.backgroundColor = (spentVal > budgetVal) ? 'var(--theme-negative, #ef4444)' : 'var(--theme-accent, #3b82f6)';
        }

        // Actualizar modales de KPI en vivo si alguno está abierto
        if (document.getElementById('modalKpi1Blocks') && !document.getElementById('modalKpi1Blocks').classList.contains('hidden')) renderKpi1BlocksModal();
        if (document.getElementById('modalKpi3Attendance') && !document.getElementById('modalKpi3Attendance').classList.contains('hidden')) renderKpi3AttendanceModal();
        if (document.getElementById('modalKpi4Budget') && !document.getElementById('modalKpi4Budget').classList.contains('hidden')) renderKpi4BudgetModal();
        if (document.getElementById('modalSubjectStudyStats') && !document.getElementById('modalSubjectStudyStats').classList.contains('hidden')) renderSubjectStudyStatsModal();
        const closeWkModal = document.getElementById('closeWeekModal');
        if (closeWkModal && !closeWkModal.classList.contains('hidden')) {
          const curWk = state.weeks[state.currentWeek] || w;
          const curMetrics = calculateWeekMetrics(curWk);
          const surplusVal = Math.max(0, curMetrics.budget - curMetrics.spent);
          const summaryEl = document.getElementById('closeWeekSummary');
          if (summaryEl) {
            summaryEl.innerHTML = `
              <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Score Global:</span><strong class="text-stone-900 dark:text-white font-mono text-sm">${curMetrics.score} / 100</strong></div>
              <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Gimnasio:</span><strong class="text-stone-900 dark:text-white font-mono">${curMetrics.gymReal} / ${curWk.goals.gymSessions} ses. (${Math.round(curMetrics.gymPct)}%)</strong></div>
              <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Running:</span><strong class="text-stone-900 dark:text-white font-mono">${curMetrics.runKmReal.toFixed(1)} / ${curWk.goals.runKm} km (${Math.round(curMetrics.runPct)}%)</strong></div>
              <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Estudio:</span><strong class="text-stone-900 dark:text-white font-mono">${formatHoursToHMin(curMetrics.studyReal)} / ${formatHoursToHMin(curMetrics.studyGoal)} (${Math.round(curMetrics.studyPct)}%)</strong></div>
              <div class="flex justify-between items-center py-1.5 text-stone-700 dark:text-slate-200"><span class="font-bold">Presupuesto Restante:</span><strong class="text-theme-main font-mono text-sm">${surplusVal.toFixed(2)} €</strong></div>
            `;
          }
          const surplusBadge = document.getElementById('closeWeekSurplusBadge');
          if (surplusBadge) surplusBadge.textContent = `${surplusVal.toFixed(2)} €`;
          app.updateSurplusSlider();
          const tabMatrix = document.getElementById('closeWeekTabMatrix');
          if (tabMatrix && !tabMatrix.classList.contains('hidden')) {
            app.renderCloseWeekMatrix();
          }
        }
      }

      function renderDailyHabits() {
        updateHeaderDailyProgress();
        const w = getActiveWeek();
        const m = calculateWeekMetrics(w);
        const streaks = calculateStreaks(w.weekNum);
        const todayIdx = (new Date().getDay() + 6) % 7;
        const isCollapsed = state.ui.weekTableCollapsed !== false;

        const scoreBadge = document.getElementById('dailyScoreBadge');
        if (scoreBadge) scoreBadge.textContent = `Score: ${m.score} / 100`;

        const weekBox = document.getElementById('weekTableContainer');
        const todayBox = document.getElementById('todayFocusContainer');

        // Render Enfoque de Hoy como protagonista permanente
        if (todayBox) {
          todayBox.classList.remove('hidden');
          const activeFocusDay = (state.ui.selectedFocusDay !== undefined && state.ui.selectedFocusDay !== null) ? state.ui.selectedFocusDay : todayIdx;
          try {
            renderTodayFocusCard(activeFocusDay);
          } catch (errFocus) {
            console.error('Error al renderizar tarjeta de enfoque de hoy:', errFocus);
          }
        }

        // Matriz Semanal Completa
        if (weekBox) {
          const isOverdue = isWeekOverdue(w.weekNum) && !w.isClosed;
          try {
            renderFullWeekTable(isOverdue ? -1 : todayIdx, m, streaks);
          } catch (errTable) {
            console.error('Error al renderizar matriz semanal:', errTable);
          }
        }

        if (window.app && typeof app.syncHabitsCompoundLayout === 'function') {
          app.syncHabitsCompoundLayout();
        }
        if (window.app && typeof app.rebalanceTab1Layout === 'function') {
          app.rebalanceTab1Layout();
        }
      }

      // CÁLCULO DE RACHA DE DÍAS CONSECUTIVOS DE UN HÁBITO
      function getCustomHabitConsecutiveStreak(hId) {
        const w = getActiveWeek();
        if (!w) return 0;
        const h = (state.customHabits || []).find(x => x.id === hId);
        if (!h) return 0;
        const todayIdx = (new Date().getDay() + 6) % 7;
        let streak = 0;
        const hData = w.customHabitsData?.[hId] || [];
        for (let i = todayIdx; i >= 0; i--) {
          if (isCustomHabitDoneOnDay(h, hData[i], i)) {
            streak++;
          } else {
            if (i === todayIdx) continue;
            break;
          }
        }
        return streak;
      }

      // CALIBRADOR DINÁMICO DE DENSIDAD DE HOY (TIER 1, TIER 2, TIER 3)
      function updateTodayDensityTier() {
        const container = document.getElementById('todayFocusContainer');
        const content = document.getElementById('todayFocusContent');
        if (!container || !content) return;

        if (container.classList.contains('card-mode-compact')) {
          container.setAttribute('data-density', 'tier-3');
          return;
        }

        const grid = content.querySelector('.adaptive-internal-grid');
        if (!grid) return;

        const cards = grid.children.length;
        if (cards === 0) return;

        const computedStyle = window.getComputedStyle(grid);
        const templateCols = computedStyle.gridTemplateColumns;
        const colsCount = Math.max(1, templateCols ? templateCols.split(' ').filter(Boolean).length : 3);
        const rowsNeeded = Math.max(1, Math.ceil(cards / colsCount));
        const availableW = grid.clientWidth || content.clientWidth || container.clientWidth || 600;
        const cardW = availableW / colsCount;
        const availableH = content.clientHeight || 280;
        const rowHeight = availableH / rowsNeeded;

        const hasExtra = container.classList.contains('card-has-extra-height');
        const isManualCompact = container.getAttribute('data-manual-compact') === 'true';

        let tier = 'tier-2';
        if (hasExtra && rowHeight >= 145 && cardW >= 250) {
          tier = 'tier-1';
        } else if (isManualCompact && rowHeight < 76) {
          tier = 'tier-3';
        }
        container.setAttribute('data-density', tier);
      }

      function renderTodayFocusCard(dIdx) {
        if (dIdx === undefined || dIdx === null || dIdx < 0 || dIdx > 6) {
          dIdx = (new Date().getDay() + 6) % 7;
        }
        const w = getActiveWeek();
        if (!w || !w.days || !w.days[dIdx]) return;
        const m = calculateWeekMetrics(w);
        const day = w.days[dIdx];
        const dateRange = getWeekDateRange(w.weekNum);
        const todayDateStr = dateRange.daysDates ? dateRange.daysDates[dIdx] : '';
        const realTodayIdx = (new Date().getDay() + 6) % 7;
        const overdue = isWeekOverdue(w.weekNum) && !w.isClosed;
        const isActuallyToday = !overdue && (dIdx === realTodayIdx);
        const titleEl = document.getElementById('todayFocusTitle');
        if (titleEl) {
          titleEl.innerHTML = `Enfoque de <em class="italic font-normal text-theme-accent">${DAY_FULL[dIdx]} ${todayDateStr}</em>${overdue ? ' <span class="text-[10px] text-theme-accent font-bold font-mono">(Semana Vencida)</span>' : ''}`;
        }

        // Actualizar estado activo de las pastillas Lun-Dom en móvil
        for (let i = 0; i < 7; i++) {
          const btn = document.getElementById(`mobileDayBtn_${i}`);
          if (btn) {
            if (i === dIdx) {
              btn.className = 'flex-1 py-1 rounded-lg font-bold text-[11px] text-center transition bg-theme-main text-white shadow-xs';
            } else if (!overdue && i === realTodayIdx) {
              btn.className = 'flex-1 py-1 rounded-lg font-bold text-[11px] text-center transition text-theme-accent border border-theme-accent/40 bg-theme-accent-soft';
            } else {
              btn.className = 'flex-1 py-1 rounded-lg font-bold text-[11px] text-center transition text-stone-500 dark:text-slate-400 hover:text-stone-800 dark:hover:text-slate-200';
            }
          }
        }

        // Entregas pendientes de hoy o atrasadas
        const nowDeliveries = new Date();
        const todayIso = `${nowDeliveries.getFullYear()}-${String(nowDeliveries.getMonth() + 1).padStart(2, '0')}-${String(nowDeliveries.getDate()).padStart(2, '0')}`;
        const currentTimeStr = `${String(nowDeliveries.getHours()).padStart(2, '0')}:${String(nowDeliveries.getMinutes()).padStart(2, '0')}`;
        const urgentDeliveries = [];
        function scanUrgentDeliveries(nodes, parentDone = false) {
          if (!Array.isArray(nodes)) return;
          nodes.forEach(item => {
            if (!item) return;
            const isDone = parentDone || item.done === true || item.status === 'done' || item.status === 'completed';
            if (!item.isContainer && !isDone && item.date) {
              const isPastDate = item.date < todayIso;
              const isTodayOverdue = item.date === todayIso && item.time && item.time < currentTimeStr;
              const isTodayPending = item.date === todayIso;
              if (isPastDate || isTodayOverdue || isTodayPending) {
                urgentDeliveries.push(item);
              }
            }
            if (Array.isArray(item.children)) {
              scanUrgentDeliveries(item.children, isDone);
            }
          });
        }
        scanUrgentDeliveries(state.lists?.entregas || []);

        const container = document.getElementById('todayFocusContent');
        if (!container) return;
        const emptySpanClass = 'col-span-full';

        // La alerta de entregas atrasadas ya vive compacta en la cabecera (#overdueMilestonesAlertBanner)
        let urgentHtml = '';

        const studyDone = Number(w.studyRealHours[dIdx] || 0);
        const studyPlan = Number(w.studyHoursPlan[dIdx] || 0);
        const studyPct = studyPlan > 0 ? Math.min(100, Math.round((studyDone / studyPlan) * 100)) : (studyDone > 0 ? 100 : 0);
        const nutriEval = evalNutritionStatus(day.nutritionKcal, w.goals.nutri?.kcal, w.goals.nutri?.phase);
        const enabled = getWeekEnabledModules(w);
        const activeHabits = (state.customHabits || []).filter(h => h.active !== false);
        const habitsData = w.customHabitsData || {};
        
        // Barra de progreso destacada de Hoy
        const activeHabitsList = (state.customHabits || []).filter(h => h.active !== false);
        let todayTotalTasks = 0;
        let todayDoneTasks = 0;

        if (enabled.gym) {
          todayTotalTasks += 1;
          if (day.gym && day.gym.sessions > 0) todayDoneTasks += 1;
        }
        if (enabled.run) {
          todayTotalTasks += 1;
          if (day.run && day.run.km > 0) todayDoneTasks += 1;
        }
        if (enabled.study) {
          const sPlan = Number((w.studyHoursPlan && w.studyHoursPlan[dIdx]) || 0);
          const sReal = Number((w.studyRealHours && w.studyRealHours[dIdx]) || 0);
          if (sPlan > 0) {
            todayTotalTasks += 1;
            if (sReal >= sPlan) todayDoneTasks += 1;
          }
        }
        if (enabled.nutri) {
          const nEval = evalNutritionStatus(day.nutritionKcal, w.goals?.nutri?.kcal, w.goals?.nutri?.phase, w.goals?.nutri?.margin);
          if (nEval) {
            todayTotalTasks += 1;
            if (nEval.status === 'success' || nEval.score >= 0.8) todayDoneTasks += 1;
          }
        }

        activeHabitsList.forEach(h => {
          if (h.isReminderOnly) return;
          const daySlotsCount = (h.dailySlots && Array.isArray(h.dailySlots)) ? (Number(h.dailySlots[dIdx]) || 0) : (Number(h.slotsCount) || 1);
          const activeDaysArr = Array.isArray(h.activeDays) ? h.activeDays : [0, 1, 2, 3, 4, 5, 6];
          if (h.type === 'binary_check' && !h.dailySlots && !activeDaysArr.includes(dIdx)) return;
          if (h.type === 'binary_check' && h.dailySlots && daySlotsCount === 0) return;

          const val = (habitsData[h.id] || [])[dIdx];
          if (h.type === 'binary_check' && daySlotsCount > 1) {
            todayTotalTasks += daySlotsCount;
            if (Array.isArray(val)) {
              todayDoneTasks += val.filter(Boolean).length;
            } else if (val) {
              todayDoneTasks += daySlotsCount;
            }
          } else if (h.type === 'binary_check') {
            todayTotalTasks += 1;
            if (val === true || val === 1 || val === 'true') todayDoneTasks += 1;
          } else if (h.type === 'max_limit') {
            todayTotalTasks += 1;
            if (val !== null && val !== undefined && Number(val) <= Number(h.targetDaily)) todayDoneTasks += 1;
          } else if (h.type === 'min_accum') {
            todayTotalTasks += 1;
            if (val !== null && val !== undefined && Number(val) >= (Number(h.targetDaily) || 1)) todayDoneTasks += 1;
          } else if (h.type === 'target_range') {
            todayTotalTasks += 1;
            const c = Number(h.targetCenter) || 0, mg = Number(h.targetMargin) || 0;
            if (val !== null && val !== undefined && Number(val) >= (c - mg) && Number(val) <= (c + mg)) todayDoneTasks += 1;
          }
        });

        const todayProgressPct = todayTotalTasks > 0 ? Math.round((todayDoneTasks / todayTotalTasks) * 100) : 0;

        const prominentProgressBarHtml = `
          <div class="p-3.5 rounded-2xl subpanel-bg border border-theme shadow-sm space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="vector-seal bg-theme-main text-white w-7 h-7 shadow-xs shrink-0 flex items-center justify-center font-bold text-xs">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <div class="min-w-0">
                  <span class="font-bold text-xs text-stone-900 dark:text-white block truncate">Progreso de Objetivos y Hábitos de Hoy</span>
                  <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono">${todayDoneTasks} de ${todayTotalTasks} completados</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="text-xs font-mono font-black text-theme-main px-2 py-0.5 rounded-lg bg-theme-soft border border-theme">${todayProgressPct}%</span>
                ${todayProgressPct === 100 && todayTotalTasks > 0 ? '<span class="inline-flex items-center justify-center text-theme-main animate-bounce" title="¡Día completado al 100%!"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>' : ''}
              </div>
            </div>
            <div class="w-full h-2.5 sm:h-3 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
              <div class="h-full bg-theme-main rounded-full transition-all duration-500" style="width: ${todayProgressPct}%"></div>
            </div>
          </div>
        `;

        let gymCardHtml = '';
        if (enabled.gym) {
          const gymTypeStr = (day.gym.s1?.type || '').toLowerCase();
          let gymMusclesStr = 'Cuerpo Completo';
          if (gymTypeStr.includes('pierna')) gymMusclesStr = 'Cuádriceps • Isquios • Glúteos';
          else if (gymTypeStr.includes('empuje')) gymMusclesStr = 'Pectoral • Deltoides • Tríceps';
          else if (gymTypeStr.includes('tirón')) gymMusclesStr = 'Espalda • Dorsal • Bíceps';
          else if (gymTypeStr.includes('torso')) gymMusclesStr = 'Pecho • Espalda • Hombros';
          else if (gymTypeStr.includes('fullbody')) gymMusclesStr = 'Cuerpo Completo';
          else if (gymTypeStr.includes('core')) gymMusclesStr = 'Abdomen • Oblicuos • Lumbar';
          else if (day.gym.s1?.custom) gymMusclesStr = day.gym.s1.custom;

          gymCardHtml = `
            <!-- Gimnasio -->
            <div class="today-habit-card p-3 rounded-xl subpanel-bg border space-y-2 flex flex-col justify-between h-full shadow-2xs">
              <!-- Tier 3: Micro-Botón (Pastilla Horizontal) -->
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer" onclick="app.cycleGymSessionCount(${dIdx})">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0 flex items-center justify-center">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12"/></svg>
                  </div>
                  <span class="font-bold text-xs truncate">Gimnasio</span>
                  <span class="text-[10px] font-mono font-bold text-theme-main truncate">${day.gym.sessions > 0 ? (day.gym.s1?.type || 'Sesión') : 'Sin reg.'}</span>
                </div>
                <button type="button" onclick="event.stopPropagation(); app.cycleGymSessionCount(${dIdx})" class="px-2.5 py-1 rounded-lg ${day.gym.sessions > 0 ? 'bg-theme-main text-white font-bold' : 'subpanel-bg border text-stone-500'} text-xs shrink-0 transition active:scale-95">
                  ${day.gym.sessions === 0 ? '+ Registrar' : (day.gym.sessions === 1 ? '1 Sesión' : `${day.gym.sessions} Ses.`)}
                </button>
              </div>

              <!-- Header Estándar / Rico -->
              <div class="today-card-header flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12"/></svg>
                  </div>
                  <div>
                    <span class="font-bold block text-xs">Sesión de Gimnasio</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400">Meta: ${w.goals.gymSessions} ses/sem</span>
                  </div>
                </div>
              </div>

              <!-- Tier 1: Micro-detalles musculares del día -->
              <div class="today-tier-1-details hidden flex-wrap items-center justify-between gap-1 py-1 border-t border-theme/20 text-[9.5px]">
                <span class="px-1.5 py-0.5 rounded-md bg-theme-soft border border-theme text-theme-main font-semibold truncate max-w-[170px]" title="${gymMusclesStr}">
                  ${gymMusclesStr}
                </span>
                <span class="font-mono ${day.gym.sessions > 0 ? 'text-theme-positive' : 'text-stone-400'} font-bold">
                  ${day.gym.sessions > 0 ? '✓ Realizado' : 'Pendiente'}
                </span>
              </div>

              <!-- Tier 2: Controles Estándar -->
              <div class="today-tier-2-body space-y-1.5 flex-1 flex flex-col justify-center">
                ${day.gym.sessions >= 1 ? `
                  <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-200 dark:border-slate-700/40">
                    <select onchange="app.handleGymTypeSelection(${dIdx}, 1, this.value)" class="input-bg border rounded-lg px-2 py-1 text-xs outline-none">
                      ${GYM_TYPES.map(t => `<option value="${t}" ${(day.gym.s1?.type || '') === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                    ${(day.gym.s1?.type === 'Personalizado...' || day.gym.s1?.type === 'Otro...') ? `
                      <button onclick="app.openCustomMuscleModal(${dIdx}, 1, 'gym')" class="px-2 py-0.5 rounded bg-theme-soft text-theme-main border border-theme text-[10px] font-semibold" title="Configurar">${day.gym.s1.custom || 'Configurar'}${day.gym.s1.cardio?.enabled ? ' (+Cardio)' : ''}</button>
                    ` : ''}
                  </div>
                ` : '<div class="text-[10.5px] text-stone-400 italic py-0.5 compact-hide">Sin entrenamiento registrado hoy</div>'}
                ${(() => {
                  if (day.gym.sessions < 2) return '';
                  let extraHtml = '';
                  for (let sIdx = 2; sIdx <= day.gym.sessions; sIdx++) {
                    const sObj = day.gym[`s${sIdx}`] || {};
                    extraHtml += `
                      <div class="flex flex-wrap items-center gap-1.5 pt-1">
                        <span class="text-[10px] font-bold text-theme-accent">${sIdx}ª:</span>
                        <select onchange="app.handleGymTypeSelection(${dIdx}, ${sIdx}, this.value)" class="input-bg border rounded-lg px-2 py-1 text-xs text-theme-accent outline-none">
                          ${GYM_TYPES.map(t => `<option value="${t}" ${(sObj.type || '') === t ? 'selected' : ''}>${sIdx}ª: ${t}</option>`).join('')}
                        </select>
                        ${(sObj.type === 'Personalizado...' || sObj.type === 'Otro...') ? `
                          <button onclick="app.openCustomMuscleModal(${dIdx}, ${sIdx}, 'gym')" class="px-2 py-0.5 rounded bg-theme-accent-soft text-theme-accent border border-theme-accent text-[10px] font-semibold" title="Configurar">${sObj.custom || 'Configurar'}${sObj.cardio?.enabled ? ' (+Cardio)' : ''}</button>
                        ` : ''}
                      </div>
                    `;
                  }
                  return extraHtml;
                })()}
              </div>

              <!-- Footer Estándar / Rico -->
              <div class="today-card-footer mt-auto pt-2 flex items-center justify-end gap-1.5 border-t border-stone-200/50 dark:border-slate-800/50">
                <button onclick="app.cycleGymSessionCount(${dIdx})" class="px-3 py-1.5 rounded-lg ${day.gym.sessions > 0 ? 'bg-theme-main text-white font-bold border border-theme shadow-sm' : 'subpanel-bg border text-stone-600 dark:text-slate-400 font-semibold'} text-xs active:translate-y-0.5 transition">
                  ${day.gym.sessions === 0 ? '+ Registrar' : (day.gym.sessions === 1 ? '1 Sesión' : `${day.gym.sessions} Sesiones`)}
                </button>
                ${day.gym.sessions >= 2 ? `
                  <button onclick="app.addExtraGymSession(${dIdx})" class="px-2 py-1.5 rounded-lg subpanel-bg border border-theme-accent text-theme-accent font-bold text-xs hover:bg-theme-accent-soft active:translate-y-0.5 transition" title="Añadir otra sesión">+</button>
                ` : ''}
              </div>
            </div>
          `;
        }

        let runCardHtml = '';
        if (enabled.run) {
          const runTypeStr = (day.run.s1?.type || '').toLowerCase();
          let runFocusLabel = 'Base Aeróbica';
          if (runTypeStr.includes('series') || runTypeStr.includes('cross')) runFocusLabel = 'VO2 Max / Series';
          else if (runTypeStr.includes('tirada')) runFocusLabel = 'Fondo / Tirada';
          else if (runTypeStr.includes('recuperación')) runFocusLabel = 'Recup. Activa';
          else if (day.run.s1?.custom) runFocusLabel = day.run.s1.custom;

          runCardHtml = `
            <!-- Running -->
            <div class="today-habit-card p-3 rounded-xl subpanel-bg border space-y-2 flex flex-col justify-between h-full shadow-2xs">
              <!-- Tier 3: Micro-Botón (Pastilla Horizontal) -->
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer" onclick="app.cycleRunSessionCount(${dIdx})">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0 flex items-center justify-center">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>
                  </div>
                  <span class="font-bold text-xs truncate">Running</span>
                  <span class="text-[10px] font-mono font-bold text-theme-main truncate">${day.run.km ? day.run.km + ' km' : (day.run.sessions > 0 ? 'Activo' : '0 km')}</span>
                </div>
                <button type="button" onclick="event.stopPropagation(); app.cycleRunSessionCount(${dIdx})" class="px-2.5 py-1 rounded-lg ${day.run.sessions > 0 ? 'bg-theme-main text-white font-bold' : 'subpanel-bg border text-stone-500'} text-xs shrink-0 transition active:scale-95">
                  ${day.run.sessions === 0 ? '+ Registrar' : (day.run.sessions === 1 ? '1 Sesión' : `${day.run.sessions} Ses.`)}
                </button>
              </div>

              <!-- Header Estándar / Rico -->
              <div class="today-card-header flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>
                  </div>
                  <div>
                    <span class="font-bold block text-xs">Running / Cardio</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400">Meta: ${w.goals.runKm} km/sem</span>
                  </div>
                </div>
              </div>

              <!-- Tier 1: Micro-detalles de sesión y acumulado semanal -->
              <div class="today-tier-1-details hidden flex-wrap items-center justify-between gap-1 py-1 border-t border-theme/20 text-[9.5px]">
                <span class="px-1.5 py-0.5 rounded-md bg-theme-soft border border-theme text-theme-main font-semibold truncate max-w-[150px]" title="${runFocusLabel}">
                  ${runFocusLabel}
                </span>
                <span class="font-mono text-stone-500 dark:text-slate-400 font-bold">
                  Sem: ${m.runKmReal} / ${w.goals.runKm} km
                </span>
              </div>

              <!-- Tier 2: Controles Estándar -->
              <div class="today-tier-2-body space-y-1.5 flex-1 flex flex-col justify-center">
                ${day.run.sessions >= 1 ? `
                  <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-stone-200 dark:border-slate-700/40">
                    <input type="number" step="0.5" placeholder="Km 1" value="${day.run.s1?.km !== undefined ? day.run.s1.km : (day.run.km || '')}" oninput="app.setRunSessionKm(${dIdx}, 1, this.value)" onchange="app.setRunSessionKm(${dIdx}, 1, this.value)" class="w-16 input-bg border rounded-lg px-2 py-1 text-center font-mono font-bold text-theme-main text-xs" title="Km 1ª sesión" autocomplete="off" />
                    <select onchange="app.setRunType(${dIdx}, 1, this.value)" class="input-bg border rounded-lg px-2 py-1 text-xs outline-none">
                      ${RUN_TYPES.map(t => `<option value="${t}" ${(day.run.s1?.type || '') === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                    ${(day.run.s1?.type === 'Personalizado...' || day.run.s1?.type === 'Otro...') ? `
                      <button onclick="app.openCustomRunModal(${dIdx}, 1)" class="px-2 py-0.5 rounded bg-theme-soft text-theme-main border border-theme text-[10px] font-semibold" title="Configurar">${day.run.s1.custom || 'Configurar'}</button>
                    ` : ''}
                  </div>
                ` : '<div class="text-[10.5px] text-stone-400 italic py-0.5 compact-hide">Sin carrera registrada hoy</div>'}
                ${(() => {
                  if (day.run.sessions < 2) return '';
                  let extraRun = '';
                  let totalDayKm = Number(day.run.s1?.km) || 0;
                  for (let sIdx = 2; sIdx <= day.run.sessions; sIdx++) {
                    const sObj = day.run[`s${sIdx}`] || {};
                    totalDayKm += Number(sObj.km) || 0;
                    extraRun += `
                      <div class="flex flex-wrap items-center gap-1.5 pt-1">
                        <span class="text-[10px] font-bold text-theme-accent">${sIdx}ª:</span>
                        <input type="number" step="0.5" placeholder="Km ${sIdx}" value="${sObj.km !== undefined ? sObj.km : ''}" oninput="app.setRunSessionKm(${dIdx}, ${sIdx}, this.value)" onchange="app.setRunSessionKm(${dIdx}, ${sIdx}, this.value)" class="w-16 input-bg border rounded-lg px-2 py-1 text-center font-mono font-bold text-theme-accent text-xs" title="Km ${sIdx}ª sesión" autocomplete="off" />
                        <select onchange="app.setRunType(${dIdx}, ${sIdx}, this.value)" class="input-bg border rounded-lg px-2 py-1 text-xs text-theme-accent outline-none">
                          ${RUN_TYPES.map(t => `<option value="${t}" ${(sObj.type || '') === t ? 'selected' : ''}>${sIdx}ª: ${t}</option>`).join('')}
                        </select>
                        ${(sObj.type === 'Personalizado...' || sObj.type === 'Otro...') ? `
                          <button onclick="app.openCustomRunModal(${dIdx}, ${sIdx})" class="px-2 py-0.5 rounded bg-theme-accent-soft text-theme-accent border border-theme-accent text-[10px] font-semibold" title="Configurar">${sObj.custom || 'Configurar'}</button>
                        ` : ''}
                      </div>
                    `;
                  }
                  extraRun += `<div class="text-[10px] font-mono font-bold text-theme-main pt-0.5">Total hoy: ${totalDayKm.toFixed(1)} km</div>`;
                  return extraRun;
                })()}
              </div>

              <!-- Footer Estándar / Rico -->
              <div class="today-card-footer mt-auto pt-2 flex items-center justify-end gap-1.5 border-t border-stone-200/50 dark:border-slate-800/50">
                <button onclick="app.cycleRunSessionCount(${dIdx})" class="px-3 py-1.5 rounded-lg ${day.run.sessions > 0 ? 'bg-theme-main text-white font-bold border border-theme shadow-sm' : 'subpanel-bg border text-stone-600 dark:text-slate-400 font-semibold'} text-xs active:translate-y-0.5 transition">
                  ${day.run.sessions === 0 ? '+ Registrar' : (day.run.sessions === 1 ? '1 Sesión' : `${day.run.sessions} Sesiones`)}
                </button>
                ${day.run.sessions >= 2 ? `
                  <button onclick="app.addExtraRunSession(${dIdx})" class="px-2 py-1.5 rounded-lg subpanel-bg border border-theme-accent text-theme-accent font-bold text-xs hover:bg-theme-accent-soft active:translate-y-0.5 transition" title="Añadir otra sesión">+</button>
                ` : ''}
              </div>
            </div>
          `;
        }

        let nutriCardHtml = '';
        if (enabled.nutri) {
          const targetKcal = Number(w.goals.nutri?.kcal) || 2800;
          const targetProt = Number(w.goals.nutri?.prot) || 0;
          const dayKcal = Number(day.nutritionKcal) || 0;
          const dayProt = (day.nutritionProt !== null && day.nutritionProt !== undefined && day.nutritionProt !== '') ? Number(day.nutritionProt) : null;
          const kcalDiff = dayKcal > 0 ? Math.round(dayKcal - targetKcal) : 0;
          const protDays = (w.days || []).filter(d => d && d.nutritionProt != null && Number(d.nutritionProt) > 0);
          const avgProtWeek = protDays.length > 0 ? Math.round(protDays.reduce((s, d) => s + Number(d.nutritionProt), 0) / protDays.length) : 0;

          nutriCardHtml = `
            <!-- Nutrición y Calorías -->
            <div class="today-habit-card p-2.5 rounded-xl subpanel-bg border space-y-1.5 flex flex-col justify-between h-full shadow-2xs">
              <!-- Tier 3: Micro-Botón (Pastilla Horizontal) -->
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer" onclick="app.cycleNutrition(${dIdx})">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0 flex items-center justify-center">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 17 4.5s-.5 1.5-1.6 7.2A7 7 0 0 1 11 20z"></path></svg>
                  </div>
                  <span class="font-bold text-xs truncate">Nutrición</span>
                  <span id="todayKcalTier3_${dIdx}" class="text-[10px] font-mono font-bold text-theme-main truncate">${day.nutritionKcal ? day.nutritionKcal + ' kcal' : 'Kcal'}${dayProt != null ? ' · ' + dayProt + 'g P' : ''}</span>
                </div>
                <button type="button" onclick="event.stopPropagation(); app.cycleNutrition(${dIdx})" class="px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0 ${day.nutrition === 'success' ? 'bg-theme-main text-white border-theme-main' : (day.nutrition === 'fail' ? 'bg-theme-accent text-white border-theme-accent' : 'subpanel-bg text-stone-500')}">
                  ${day.nutrition === 'success' ? 'Cumplido' : (day.nutrition === 'fail' ? 'Fallo' : 'Pendiente')}
                </button>
              </div>

              <!-- Header Estándar / Rico -->
              <div class="today-card-header flex items-center justify-between gap-2 min-w-0">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 17 4.5s-.5 1.5-1.6 7.2A7 7 0 0 1 11 20z"></path></svg>
                  </div>
                  <div class="min-w-0">
                    <span class="font-bold block text-xs truncate">Nutrición y Calorías</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400 capitalize block truncate">Fase <strong>${w.goals.nutri?.phase || 'volumen'}</strong>${avgProtWeek > 0 ? ` · Med: <strong class="font-mono">${avgProtWeek}g</strong>` : ''}</span>
                  </div>
                </div>
                <span id="todayNutriDiffText_${dIdx}" class="text-[10px] font-mono ${dayKcal === 0 ? 'text-stone-400' : (Math.abs(kcalDiff) <= (Number(w.goals.nutri?.margin) || 150) ? 'text-theme-positive' : 'text-theme-negative')} font-bold shrink-0">
                  ${dayKcal > 0 ? (kcalDiff > 0 ? `+${kcalDiff}` : kcalDiff) + ' kcal' : ''}
                </span>
              </div>

              <!-- Tier 2: Controles Estándar + Ajuste Rápido + Proteína Opcional -->
              <div class="today-tier-2-body space-y-1 flex-1 pt-0.5 min-w-0">
                <div class="nutri-inputs-row grid grid-cols-12 gap-1.5 items-center min-w-0">
                  <div class="relative flex items-center col-span-7 min-w-0" title="Introduce calorías (Ej: 1800+450)">
                    <input id="todayKcalInput_${dIdx}" type="text" inputmode="decimal" placeholder="${targetKcal}" value="${day.nutritionKcal != null ? day.nutritionKcal : ''}" oninput="app.onKcalTyping(${dIdx}, this.value, this)" onchange="app.commitDayKcal(${dIdx}, this.value, this)" onkeydown="if(event.key==='Enter'){event.preventDefault(); this.blur();}" class="w-full min-w-0 input-bg border rounded-lg px-1.5 py-1 text-[11px] font-mono font-bold outline-none focus:border-theme-main pr-7" autocomplete="off" />
                    <span class="absolute right-1.5 text-[9px] text-stone-400 font-bold pointer-events-none">kcal</span>
                  </div>
                  <div class="relative flex items-center col-span-5 min-w-0" title="Proteína diaria opcional (g)">
                    <input id="todayProtInput_${dIdx}" type="text" inputmode="decimal" placeholder="${targetProt > 0 ? targetProt : 'Prot'}" value="${dayProt != null ? dayProt : ''}" oninput="app.onProtTyping(${dIdx}, this.value)" onchange="app.commitDayProt(${dIdx}, this.value, this)" onkeydown="if(event.key==='Enter'){event.preventDefault(); this.blur();}" class="w-full min-w-0 input-bg border rounded-lg px-1.5 py-1 text-[11px] font-mono font-bold outline-none focus:border-theme-main pr-4" autocomplete="off" />
                    <span class="absolute right-1.5 text-[9px] text-stone-400 font-mono pointer-events-none">g</span>
                  </div>
                </div>
                <div class="nutri-actions-row flex flex-wrap items-center justify-between gap-1 min-w-0">
                  <div class="nutri-quick-btns flex items-center gap-1 shrink-0">
                    <button type="button" onclick="app.adjustDayKcal(${dIdx}, 250)" class="px-1.5 py-0.5 rounded-md panel-bg border border-theme/30 hover:border-theme-main text-[9.5px] font-mono font-bold text-theme-main cursor-pointer">+250</button>
                    <button type="button" onclick="app.adjustDayKcal(${dIdx}, 500)" class="px-1.5 py-0.5 rounded-md panel-bg border border-theme/30 hover:border-theme-main text-[9.5px] font-mono font-bold text-theme-main cursor-pointer">+500</button>
                    <button type="button" onclick="app.adjustDayKcal(${dIdx}, -100)" class="px-1.5 py-0.5 rounded-md panel-bg border hover:border-theme-accent text-[9.5px] font-mono font-bold text-stone-500 hover:text-theme-accent cursor-pointer">-100</button>
                  </div>
                  <span id="todayNutriEvalBadge_${dIdx}" class="nutri-eval-badge px-1.5 py-0.5 rounded-lg border text-[9.5px] font-bold ${nutriEval.badgeClass} truncate max-w-full">
                    ${nutriEval.label}
                  </span>
                </div>
              </div>

              <!-- Footer Estándar / Rico -->
              <div class="today-card-footer mt-auto pt-1.5 flex items-center justify-between border-t border-stone-200/50 dark:border-slate-800/50 text-[10px] text-stone-400">
                <span class="truncate">Meta: <strong class="font-mono text-theme-main">${targetKcal}</strong>${targetProt > 0 ? ` · <strong class="font-mono text-stone-600 dark:text-slate-300">${targetProt}g</strong>` : ''}</span>
                <button id="todayNutriStatusBtn_${dIdx}" onclick="app.cycleNutrition(${dIdx})" class="px-2 py-0.5 rounded-lg border font-bold text-[10.5px] ${day.nutrition === 'success' ? 'bg-theme-main text-white border-theme-main' : (day.nutrition === 'fail' ? 'bg-theme-accent text-white border-theme-accent' : 'subpanel-bg text-stone-500 dark:text-slate-400')} active:translate-y-0.5 transition flex items-center justify-center gap-1 cursor-pointer shrink-0" title="Alternar estado manual">
                  ${day.nutrition === 'success' ? '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> <span>Cumplido</span>' : (day.nutrition === 'fail' ? '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> <span>No cumplido</span>' : '<span class="w-3 h-3 rounded border border-stone-400 dark:border-slate-500 inline-block"></span> <span>Pendiente</span>')}
                </button>
              </div>
            </div>
          `;
        }

        let academicCardHtml = '';
        if (enabled.academic) {
          academicCardHtml = `
            <!-- Asistencia Clases Hoy -->
            <div class="today-habit-card academic-card p-3 rounded-xl subpanel-bg border space-y-2 flex flex-col justify-between h-full shadow-2xs">
              <!-- Tier 3: Micro-Botón (Pastilla Horizontal) -->
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer" onclick="app.switchTab(2)">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0 flex items-center justify-center">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"></path></svg>
                  </div>
                  <span class="font-bold text-xs truncate">Clases</span>
                  <span class="text-[10px] font-mono font-bold text-theme-main truncate">${(day.attendance || []).filter(c => c.status === 'present').length}/${(day.attendance || []).length} asist.</span>
                </div>
                <span class="text-[10px] font-mono font-bold text-theme-main px-2 py-0.5 rounded-md bg-theme-soft border border-theme shrink-0">${Math.round(m.attPct)}%</span>
              </div>

              <!-- Header Estándar / Rico -->
              <div class="today-card-header academic-header-line flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"></path></svg>
                  </div>
                  <span class="font-bold text-xs">Clases para Hoy</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono compact-hide whitespace-nowrap">${(day.attendance || []).length} asignaturas</span>
                  <span class="font-mono font-bold text-theme-main text-[10px] hidden compact-inline whitespace-nowrap">${Math.round(m.attPct)}% global</span>
                </div>
              </div>

              <!-- Tier 1: Micro-detalles de asistencia semanal -->
              <div class="today-tier-1-details hidden flex-wrap items-center justify-between gap-1 py-1 border-t border-theme/20 text-[9.5px]">
                <span class="text-stone-500 dark:text-slate-400">
                  ${(day.attendance || []).filter(c => c.status === 'present').length} asistidas de ${(day.attendance || []).length}
                </span>
                <span class="font-mono text-theme-main font-bold">
                  ${Math.round(m.attPct)}% asistencia semanal
                </span>
              </div>

              <!-- Tier 2: Controles Estándar -->
              <div class="today-tier-2-body academic-classes-grid space-y-1.5 flex-1 flex flex-col justify-center">
                ${(day.attendance || []).length === 0 ? `<div class="py-2 text-stone-400 dark:text-slate-400 text-xs italic text-center compact-hide">— Sin clases programadas para hoy —</div>` : ''}
                ${(day.attendance || []).map((c, cIdx) => {
                  let badge = '<span class="flex items-center gap-1 font-mono text-[10px]"><span class="w-3 h-3 rounded border border-stone-400 dark:border-slate-500 inline-block"></span> Pendiente</span>';
                  let btnBg = 'subpanel-bg border';
                  if (c.status === 'present') { 
                    badge = '<span class="flex items-center gap-1 text-theme-main font-bold text-[10px]"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Asistida</span>'; 
                    btnBg = 'bg-theme-soft border-theme font-bold'; 
                  } else if (c.status === 'absent') { 
                    badge = '<span class="flex items-center gap-1 text-theme-accent font-bold text-[10px]"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> Falta</span>'; 
                    btnBg = 'bg-theme-accent-soft border-theme-accent font-bold'; 
                  } else if (c.status === 'holiday') { 
                    badge = '<span class="flex items-center gap-1 text-theme-main font-bold text-[10px] font-mono"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg> Festivo</span>'; 
                    btnBg = 'bg-theme-soft border-theme font-bold'; 
                  }
                  return `
                    <button onclick="app.cycleAttendance(${dIdx}, ${cIdx})" class="w-full p-2 rounded-xl ${btnBg} flex items-center justify-between text-xs transition active:translate-y-0.5 hover:border-theme">
                      <span class="font-bold truncate">${c.subject} <span class="text-[10px] opacity-75 font-mono">[${c.type || 'T'}]</span></span>
                      <span class="shrink-0">${badge}</span>
                    </button>
                  `;
                }).join('')}
              </div>

              <!-- Footer Estándar / Rico -->
              <div class="today-card-footer academic-footer-line mt-auto pt-2 border-t border-stone-200/50 dark:border-slate-800/50 text-[10px] text-stone-400 flex flex-wrap items-center justify-between gap-1">
                <span class="whitespace-nowrap">Meta: ${w.goals.academic?.attMinPercent || 85}%</span>
                <span class="font-mono font-bold text-theme-main whitespace-nowrap">${Math.round(m.attPct)}% global</span>
              </div>
            </div>
          `;
        }

        let studyCardHtml = '';
        if (enabled.study) {
          const subs = Object.entries(w.studyBySubject || {}).filter(([k, v]) => Number(v) > 0);
          const totalWeeklyStudy = w.studyRealHours.reduce((acc, h) => acc + (Number(h) || 0), 0);
          studyCardHtml = `
            <!-- Horas de Estudio de Hoy -->
            <div class="today-habit-card p-3 rounded-xl subpanel-bg border space-y-2 flex flex-col justify-between h-full shadow-2xs">
              <!-- Tier 3: Micro-Botón (Pastilla Horizontal) -->
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer">
                <div class="flex items-center gap-2 min-w-0" onclick="app.addStudyToDay(${dIdx}, 0.5)">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0 flex items-center justify-center">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
                  </div>
                  <span class="font-bold text-xs truncate">Estudio</span>
                  <span class="text-[10px] font-mono font-bold text-theme-main truncate">${formatHoursToHMin(studyDone)}</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="app.addStudyToDay(${dIdx}, 0.5)" class="px-2 py-0.5 rounded subpanel-bg border text-[10px] font-bold hover:border-theme">+30m</button>
                  <button type="button" onclick="app.toggleZen(true)" class="px-2 py-0.5 rounded bg-theme-accent text-white text-[10px] font-bold">▶</button>
                </div>
              </div>

              <!-- Header Estándar / Rico -->
              <div class="today-card-header flex items-center justify-between gap-1.5">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="vector-seal bg-theme-main text-white w-6 h-6 shadow-xs shrink-0">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>
                  </div>
                  <div class="min-w-0">
                    <span class="font-bold block text-xs truncate">Estudio de Hoy</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400 block truncate">Plan: ${formatHoursToHMin(studyPlan)} · Semanal: ${formatHoursToHMin(totalWeeklyStudy)}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  <span class="text-xs font-extrabold font-mono text-theme-main whitespace-nowrap">${formatHoursToHMin(studyDone)}</span>
                  <span class="text-[9.5px] font-mono font-bold text-stone-400 whitespace-nowrap">(${studyPct}%)</span>
                </div>
              </div>

              <!-- Tier 2: Controles Estándar -->
              <div class="today-tier-2-body space-y-1.5 flex-1 flex flex-col justify-center min-w-0">
                <div class="h-1.5 w-full rounded-full bg-stone-300 dark:bg-slate-950 overflow-hidden border">
                  <div class="h-full bg-theme-main transition-all duration-300" style="width: ${studyPct}%"></div>
                </div>
                ${subs.length > 0 ? `
                  <div class="flex flex-wrap gap-1 py-0.5">
                    ${subs.slice(0, 3).map(([subName, hrs]) => `
                      <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium bg-stone-100 dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
                        <span class="truncate max-w-[75px] font-semibold text-stone-700 dark:text-slate-300">${escapeHtml(subName)}</span>
                        <span class="font-mono font-bold text-theme-main">${formatHoursToHMin(hrs)}</span>
                      </span>
                    `).join('')}
                    ${subs.length > 3 ? `<span class="text-[9px] text-stone-400 self-center">+${subs.length - 3}</span>` : ''}
                  </div>
                ` : '<div class="text-[10.5px] text-stone-400 italic py-0.5 compact-hide">Sin asignaturas registradas hoy</div>'}
              </div>

              <!-- Footer Estándar / Rico -->
              <div class="today-card-footer mt-auto pt-2 flex items-center justify-between gap-1.5 text-xs border-t border-stone-200/50 dark:border-slate-800/50">
                <button onclick="app.addStudyToDay(${dIdx}, 0.5)" class="flex-1 py-1 rounded-lg subpanel-bg border hover:border-theme font-semibold text-[11px] active:translate-y-0.5 transition">+30m</button>
                <button onclick="app.addStudyToDay(${dIdx}, 1.0)" class="flex-1 py-1 rounded-lg subpanel-bg border hover:border-theme font-semibold text-[11px] active:translate-y-0.5 transition">+1h</button>
                <button onclick="app.toggleZen(true)" class="flex-1 py-1 rounded-lg bg-theme-accent hover:bg-theme-accent text-white font-bold text-[11px] flex items-center justify-center gap-1 border border-theme-accent shadow-xs active:translate-y-0.5 transition"><span>▶</span> Pomo</button>
              </div>
            </div>
          `;
        }

        // Generar tarjetas para hábitos personalizados activos (separando métricos y recordatorios)
        const metricCustomCards = [];
        const reminderCustomCards = [];

        activeHabits.forEach(h => {
          // Si el hábito es de tipo check diario y hoy no está programado, no mostrarlo en la lista activa de hoy
          const isScheduledToday = (h.dailySlots && Array.isArray(h.dailySlots))
            ? (Number(h.dailySlots[dIdx]) > 0)
            : (Array.isArray(h.activeDays) ? h.activeDays.includes(dIdx) : true);

          if (h.type === 'binary_check' && !isScheduledToday) {
            return;
          }

          const dayVal = (habitsData[h.id] || [])[dIdx];
          const habitStreak = getCustomHabitConsecutiveStreak(h.id);
          let bodyHtml = '';

          if (h.type === 'max_limit') {
            const curVal = dayVal !== null && dayVal !== undefined ? Number(dayVal) : null;
            const maxDaily = Number(h.targetDaily) || 1;
            const isExceeded = curVal !== null && curVal > maxDaily;
            const badgeClass = curVal === null ? 'subpanel-bg text-stone-500' : (isExceeded ? 'bg-theme-accent-soft text-theme-accent border-theme-accent' : 'bg-theme-soft text-theme-main border-theme');
            const badgeLabel = curVal === null ? 'Sin registrar' : (isExceeded ? `Excedido (+${(curVal - maxDaily).toFixed(1)})` : 'Bajo límite (OK)');

            bodyHtml = `
              <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-1 min-w-0">
                  <input type="number" step="0.1" placeholder="0" value="${curVal !== null ? curVal : ''}" oninput="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-14 sm:w-16 min-w-0 shrink-0 input-bg border rounded-lg px-1.5 py-1 text-center font-mono font-bold text-xs" />
                  <span class="text-[10px] font-semibold text-stone-500 truncate">${h.unit || 'h'} (máx ${maxDaily})</span>
                </div>
                <button type="button" onclick="app.setHabitDayValue(${dIdx}, '${h.id}', ${curVal === null ? 0 : 'null'})" class="px-2 py-0.5 rounded-lg border text-[10px] font-bold truncate max-w-full shrink-0 cursor-pointer active:scale-95 transition ${badgeClass}" title="Clic para alternar registro">${badgeLabel}</button>
              </div>
            `;
          } else if (h.type === 'min_accum') {
            const curVal = dayVal !== null && dayVal !== undefined ? Number(dayVal) : 0;
            bodyHtml = `
              <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-1 min-w-0">
                  <input type="number" step="0.5" placeholder="0" value="${curVal || ''}" oninput="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-14 sm:w-16 min-w-0 shrink-0 input-bg border rounded-lg px-1.5 py-1 text-center font-mono font-bold text-xs text-theme-main" />
                  <span class="text-[10px] font-semibold text-stone-500 truncate">${h.unit || ''} hoy</span>
                </div>
                <div class="flex gap-1 shrink-0">
                  <button onclick="app.setHabitDayValue(${dIdx}, '${h.id}', ${(curVal + 1)})" class="px-2 py-1 rounded subpanel-bg border text-[10px] font-bold hover:border-theme">+1</button>
                  <button onclick="app.setHabitDayValue(${dIdx}, '${h.id}', ${(curVal + 5)})" class="px-2 py-1 rounded subpanel-bg border text-[10px] font-bold hover:border-theme">+5</button>
                </div>
              </div>
            `;
          } else if (h.type === 'binary_check') {
            const daySlots = (h.dailySlots && Array.isArray(h.dailySlots) && h.dailySlots[dIdx] !== undefined)
              ? Number(h.dailySlots[dIdx])
              : (Number(h.slotsCount) || 1);

            const now = new Date();
            const currentHourStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
            const isRealToday = isActuallyToday;

            if (daySlots <= 1) {
              const isChecked = (dayVal === true || dayVal === 1 || dayVal === 'true' || (Array.isArray(dayVal) && dayVal[0]));
              const slotHour = (h.slotLabels && h.slotLabels[0]) || h.fixedHour || '';
              const isLate = (isRealToday && slotHour && currentHourStr > slotHour && !isChecked);
              const isRem = !!h.isReminderOnly;
              const chkBtnClass = isRem
                ? (isChecked ? 'bg-theme-accent text-white border-theme-accent shadow-xs' : 'bg-white/90 dark:bg-slate-900 border-2 border-theme-accent/60 text-theme-accent font-bold hover:bg-theme-accent-soft')
                : (isChecked ? 'bg-theme-main text-white border-theme-main shadow-xs' : (isLate ? 'border-theme-warning bg-theme-warning-soft text-theme-warning ring-2 ring-theme-warning dark:text-theme-warning' : 'bg-white/90 dark:bg-slate-800 border-stone-300 dark:border-slate-600 text-stone-700 dark:text-stone-200 hover:border-theme-main shadow-2xs'));

              bodyHtml = `
                <div class="pt-1 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 text-[10px] font-mono ${isLate ? 'text-theme-warning font-bold' : (isRem ? 'text-theme-accent font-semibold' : 'text-stone-400')}">
                    ${slotHour ? `<span class="flex items-center gap-1">${isLate ? '<svg class="w-2.5 h-2.5 text-theme-warning shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Atrasado (' + slotHour + ')' : '<svg class="w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ' + slotHour}</span>` : '<span>Estado:</span>'}
                  </div>
                  <button onclick="app.toggleCustomHabitCheck('${h.id}', ${dIdx}, 0)" class="px-3 py-1.5 rounded-lg border-2 text-xs font-bold transition flex items-center gap-2 cursor-pointer ${chkBtnClass}">
                    ${isChecked ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> <span>Cumplido</span>' : (isLate ? '<span class="text-[11px] font-black leading-none">!</span> <span>Pendiente</span>' : '<span class="w-3.5 h-3.5 rounded-xs border-2 border-stone-400 dark:border-slate-500 inline-block shrink-0"></span> <span>Pendiente</span>')}
                  </button>
                </div>
              `;
            } else {
              const isRem = !!h.isReminderOnly;
              const doneSlots = Array.isArray(dayVal) ? dayVal.slice(0, daySlots).filter(Boolean).length : ((dayVal === true || dayVal === 1) ? 1 : 0);
              bodyHtml = `
                <div class="pt-1.5 space-y-1.5">
                  <div class="text-[10px] font-bold ${isRem ? 'text-theme-accent' : 'text-stone-500'} uppercase tracking-wider">Bloques de hoy (${doneSlots}/${daySlots}):</div>
                  <div class="grid gap-1.5 w-full pt-0.5" style="grid-template-columns: repeat(auto-fit, minmax(85px, 1fr));">
                    ${Array.from({length: daySlots}).map((_, sIdx) => {
                      const isSlotChk = Array.isArray(dayVal) ? !!dayVal[sIdx] : (sIdx === 0 && (dayVal === true || dayVal === 1));
                      const slotHour = (h.slotLabels && h.slotLabels[sIdx]) || '';
                      const isSlotLate = (isRealToday && slotHour && currentHourStr > slotHour && !isSlotChk);
                      const slotBtnClass = isRem
                        ? (isSlotChk ? 'bg-theme-accent text-white border-theme-accent shadow-xs' : 'bg-white/90 dark:bg-slate-900 border-2 border-theme-accent/60 text-theme-accent font-bold hover:bg-theme-accent-soft')
                        : (isSlotChk ? 'bg-theme-main text-white border-theme-main shadow-xs' : (isSlotLate ? 'border-theme-warning bg-theme-warning-soft text-theme-warning ring-1.5 ring-theme-warning dark:text-theme-warning' : 'bg-white/90 dark:bg-slate-800 border-stone-300 dark:border-slate-600 text-stone-700 dark:text-stone-200 hover:border-theme-main shadow-2xs'));
                      return `
                        <button type="button" onclick="app.toggleCustomHabitCheck('${h.id}', ${dIdx}, ${sIdx})" class="w-full py-1.5 px-2.5 rounded-lg border-2 text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${slotBtnClass}">
                          ${isSlotChk ? '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : '<span class="w-3 h-3 rounded-xs border-2 border-stone-400 dark:border-slate-500 inline-block shrink-0"></span>'}
                          <span class="truncate flex items-center gap-1">${slotHour ? '<svg class="w-2.5 h-2.5 shrink-0 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ' + slotHour : `Bloque ${sIdx + 1}`}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }
          } else if (h.type === 'target_range') {
            const curVal = dayVal !== null && dayVal !== undefined ? Number(dayVal) : null;
            const c = Number(h.targetCenter) || 0;
            const margin = Number(h.targetMargin) || 0;
            const inRange = curVal !== null && curVal >= (c - margin) && curVal <= (c + margin);
            const badgeClass = curVal === null ? 'subpanel-bg text-stone-500 hover:border-theme' : (inRange ? 'bg-theme-soft text-theme-main border-theme' : 'bg-theme-accent-soft text-theme-accent border-theme-accent');
            const badgeLabel = curVal === null ? 'Sin registrar' : (inRange ? 'En Rango (Diana)' : (curVal > (c + margin) ? 'Por encima' : 'Por debajo'));

            bodyHtml = `
              <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-1 min-w-0">
                  <input type="number" step="0.5" placeholder="0" value="${curVal !== null ? curVal : ''}" oninput="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-14 sm:w-16 min-w-0 shrink-0 input-bg border rounded-lg px-1.5 py-1 text-center font-mono font-bold text-xs" />
                  <span class="text-[10px] font-semibold text-stone-500 truncate">Diana: ${c} ± ${margin} ${h.unit || ''}</span>
                </div>
                <button type="button" onclick="app.setHabitDayValue(${dIdx}, '${h.id}', ${curVal === null ? c : 'null'})" class="px-2 py-0.5 rounded-lg border text-[10px] font-bold truncate max-w-full shrink-0 cursor-pointer active:scale-95 transition ${badgeClass}" title="Clic para registrar o alternar diana">${badgeLabel}</button>
              </div>
            `;
          }

          const isReminder = !!h.isReminderOnly;
          const isChecked = (dayVal === true || dayVal === 1 || dayVal === 'true' || (Array.isArray(dayVal) && dayVal[0]));
          const curVal = dayVal !== null && dayVal !== undefined ? Number(dayVal) : null;

          const cardClass = isReminder
            ? 'today-habit-card p-3 rounded-xl bg-theme-accent-soft border-2 border-theme-accent/60 space-y-2 flex flex-col justify-between h-full shadow-xs'
            : 'today-habit-card p-3 rounded-xl subpanel-bg border border-theme space-y-2 flex flex-col justify-between h-full shadow-2xs';

          const iconSealClass = isReminder
            ? 'w-6 h-6 rounded-lg bg-theme-accent text-white flex items-center justify-center shrink-0 shadow-xs'
            : 'w-6 h-6 rounded-lg subpanel-bg border border-theme text-theme-main flex items-center justify-center shrink-0 shadow-2xs';

          const iconColor = isReminder ? 'text-white' : 'text-theme-main';

          const badgeHtml = isReminder
            ? '<span class="px-1.5 py-0.5 rounded text-[8px] font-bold bg-theme-accent text-white font-mono shrink-0 uppercase tracking-wider">Recordatorio</span>'
            : '<span class="text-[8.5px] font-mono text-stone-400 font-bold uppercase shrink-0">Hábito</span>';

          const footerStatus = isReminder
            ? '<span class="font-mono font-bold text-theme-accent">Rutina</span>'
            : `<span class="font-mono font-bold text-theme-main">${Math.round(m.customHabitsPct?.[h.id] || 0)}%</span>`;

          // Tier 3: Micro-Botón (Pastilla Horizontal)
          let tier3PillHtml = '';
          if (h.type === 'binary_check') {
            tier3PillHtml = `
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer" onclick="app.toggleCustomHabitCheck('${h.id}', ${dIdx}, 0)">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="${iconSealClass}">
                    ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', `w-3.5 h-3.5 ${iconColor}`)}
                  </span>
                  <span class="font-bold text-xs truncate text-stone-900 dark:text-white">${escapeHtml(h.name)}</span>
                </div>
                <button type="button" class="px-2.5 py-1 rounded-lg border-2 text-xs font-bold transition flex items-center gap-1 shrink-0 ${isChecked ? (isReminder ? 'bg-theme-accent text-white border-theme-accent' : 'bg-theme-main text-white border-theme-main') : 'subpanel-bg border-stone-300 dark:border-slate-600 text-stone-600 dark:text-slate-300'}">
                  ${isChecked ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : '<span class="w-3 h-3 rounded-xs border-2 border-stone-400 dark:border-slate-500 inline-block"></span>'}
                  <span>${isChecked ? 'OK' : 'Pend.'}</span>
                </button>
              </div>
            `;
          } else {
            tier3PillHtml = `
              <div class="today-tier-3-pill hidden items-center justify-between w-full h-full gap-2 cursor-pointer">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="${iconSealClass}">
                    ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', `w-3.5 h-3.5 ${iconColor}`)}
                  </span>
                  <span class="font-bold text-xs truncate text-stone-900 dark:text-white">${escapeHtml(h.name)}</span>
                  <span class="text-[10px] font-mono font-bold text-theme-main truncate">${curVal !== null ? curVal + (h.unit || '') : '0' + (h.unit || '')}</span>
                </div>
                <button type="button" onclick="app.setHabitDayValue(${dIdx}, '${h.id}', ${curVal === null ? (h.type === 'max_limit' ? 0 : 1) : 'null'})" class="px-2 py-0.5 rounded border text-[10px] font-bold ${curVal !== null ? 'bg-theme-soft text-theme-main border-theme' : 'subpanel-bg text-stone-500'} shrink-0">
                  ${curVal !== null ? 'OK' : '+ Reg.'}
                </button>
              </div>
            `;
          }

          // Tier 1: Micro-detalles enriquecidos de racha y consistencia
          const tier1DetailsHtml = `
            <div class="today-tier-1-details hidden flex-wrap items-center justify-between gap-1 py-1 border-t border-theme/20 text-[9.5px]">
              <span class="px-1.5 py-0.5 rounded-md inline-flex items-center gap-1 ${habitStreak > 0 ? 'bg-theme-warning-soft border border-theme-warning text-theme-warning' : 'bg-theme-soft border border-theme text-stone-500'} font-bold font-mono">
                <svg class="w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
                <span>${habitStreak > 0 ? `${habitStreak}d racha` : 'Racha: 0d'}</span>
              </span>
              <span class="font-mono text-stone-500 dark:text-slate-400">
                Semana: ${Math.round(m.customHabitsPct?.[h.id] || 0)}%
              </span>
            </div>
          `;

          const cardHtml = `
            <div class="${cardClass}" oncontextmenu="app.openCustomHabitActionsMenu(event, '${h.id}'); return false;">
              ${tier3PillHtml}
              <div class="today-card-header flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <span class="${iconSealClass}">
                    ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', `w-3.5 h-3.5 ${iconColor}`)}
                  </span>
                  <span class="font-bold text-xs truncate text-stone-900 dark:text-white">${escapeHtml(h.name)}</span>
                </div>
                ${badgeHtml}
              </div>
              ${tier1DetailsHtml}
              <div class="today-tier-2-body flex-1 flex flex-col justify-center py-0.5">
                ${bodyHtml}
              </div>
              <div class="today-card-footer mt-auto pt-2 border-t border-stone-200/50 dark:border-slate-800/50 text-[10px] text-stone-400 flex items-center justify-between">
                <span>Meta: ${h.type === 'max_limit' ? `≤${h.targetDaily}${h.unit || 'h'}` : (h.type === 'min_accum' ? `≥${h.targetWeekly}${h.unit || ''}` : (h.type === 'binary_check' ? `${h.targetWeeklyDays}d` : `~${h.targetCenter}`))}</span>
                ${footerStatus}
              </div>
            </div>
          `;

          if (isReminder) {
            reminderCustomCards.push(cardHtml);
          } else {
            metricCustomCards.push(cardHtml);
          }
        });

        const todayContainerEl = document.getElementById('todayFocusContainer');

        // Agrupar tarjetas en cuadrícula Bento Box adaptativa
        const todayMetricCards = [];
        if (gymCardHtml) todayMetricCards.push(gymCardHtml);
        if (runCardHtml) todayMetricCards.push(runCardHtml);
        if (academicCardHtml) todayMetricCards.push(academicCardHtml);
        if (studyCardHtml) todayMetricCards.push(studyCardHtml);
        if (nutriCardHtml) todayMetricCards.push(nutriCardHtml);
        metricCustomCards.forEach(c => todayMetricCards.push(c));

        // Integrar SIEMPRE los recordatorios directamente en la cuadrícula bento adaptativa
        // rellenando de inmediato los huecos vacíos y suprimiendo la sección separada y el hairline
        reminderCustomCards.forEach(c => todayMetricCards.push(c));

        const gridCardsHtml = todayMetricCards.map((cHtml) => {
          return `<div class="h-full flex flex-col">${cHtml}</div>`;
        }).join('');

        const progressSlot = document.getElementById('todayProgressBarSlot');
        if (progressSlot) {
          progressSlot.innerHTML = prominentProgressBarHtml;
        }

        container.innerHTML = `
          ${urgentHtml}
          ${!progressSlot ? prominentProgressBarHtml : ''}

          <!-- CUADRÍCULA UNIFORME DE HÁBITOS Y RECORDATORIOS DE HOY (ADAPTATIVA SEGÚN ANCHO) -->
          <div class="adaptive-internal-grid" data-card-count="${todayMetricCards.length}">
            ${gridCardsHtml || `<div class="${emptySpanClass} p-4 rounded-xl subpanel-bg border text-center text-xs text-stone-400 italic">Sin módulos ni hábitos activos para hoy</div>`}
          </div>
        `;

        // Calibrar densidad útil de forma síncrona inmediatamente tras renderizar
        updateTodayDensityTier();
      }

      function renderFullWeekTable(todayDayIndex, m, streaks, headerId = 'dailyTableHeader', tbodyId = 'dailyTableBody') {
        const w = getActiveWeek();
        if (!w || !w.days) return;
        if (!m) m = calculateWeekMetrics(w);
        if (!streaks) streaks = calculateStreaks(w.weekNum);
        const dateRange = getWeekDateRange(w.weekNum);
        const enabled = getWeekEnabledModules(w);
        const activeHabits = (state.customHabits || []).filter(h => h.active !== false);
        const habitsData = w.customHabitsData || {};

        const getShortTypeName = (t) => {
          if (!t) return '';
          if (t === 'Core/Movilidad') return 'Core';
          if (t === 'Tirada Larga') return 'Larga';
          if (t === 'Series / Pista') return 'Series';
          if (t === 'Recuperación') return 'Recup.';
          if (t === 'Rodaje Suave') return 'Suave';
          if (t === 'Fullbody') return 'Full';
          if (t === 'Hipertrofia') return 'Hiper';
          if (t === '⚙️ Otro...') return 'Otro';
          if (typeof t === 'string' && t.startsWith('Personalizado')) return 'Custom';
          return t;
        };

        const theHeader = document.getElementById(headerId);
        if (theHeader) {
          theHeader.innerHTML = `
            <th class="py-1 px-1 text-left w-[15%] min-w-[76px] text-stone-500 dark:text-slate-400 text-[9px] uppercase font-bold tracking-wider sticky left-0 top-0 z-30 panel-bg">Hábito</th>
            ${DAYS.map((d, i) => {
              const isToday = i === todayDayIndex;
              const isPast = i < todayDayIndex;
              const thClass = isToday ? 'today-header font-bold w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
              return `
                <th class="py-1 px-0.5 text-center sticky top-0 z-20 panel-bg ${thClass}">
                  <div class="text-[9.5px] font-bold leading-tight">${d}</div>
                  <div class="text-[8px] text-stone-400 dark:text-slate-400 font-mono">${dateRange.daysDates[i]}</div>
                  ${isToday ? `<span class="inline-block text-[7px] bg-theme-accent text-white font-black px-1 rounded-full tracking-wider mt-0.5 shadow-2xs">HOY</span>` : ''}
                </th>
              `;
            }).join('')}
            <th class="py-1 px-1 text-center w-[11%] min-w-[48px] text-stone-500 dark:text-slate-400 text-[9px] uppercase font-bold tracking-wider sticky top-0 z-20 panel-bg">Progreso</th>
          `;
        }

        const tbody = document.getElementById(tbodyId);
        if (!tbody) return;
        tbody.innerHTML = '';

        // 1. Gym
        let gymHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12"/></svg></div><span class="text-[11px] truncate">Gym</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">${w.goals.gymSessions}s</div></td>`;
        w.days.forEach((day, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          const s = day.gym.sessions;

          gymHtml += `
            <td class="py-1.5 px-0.5 ${colClass} align-middle">
              <div class="space-y-0.5">
                <div class="flex items-center gap-0.5">
                  <button onclick="app.cycleGymSessionCount(${dIdx})" class="flex-1 py-0.5 rounded text-[9px] font-bold ${s > 0 ? 'bg-theme-main text-white' : 'subpanel-bg border text-stone-500 dark:text-slate-400'}">
                    ${s === 0 ? '0' : (s === 1 ? '1ª' : `${s}ª`)}
                  </button>
                  ${s >= 2 ? `
                    <button onclick="app.addExtraGymSession(${dIdx})" class="px-1 py-0.5 rounded text-[9px] font-bold subpanel-bg border border-theme-accent text-theme-accent hover:bg-theme-accent-soft" title="Añadir otra sesión">+</button>
                  ` : ''}
                </div>
                ${s >= 1 ? `
                  <select onchange="app.handleGymTypeSelection(${dIdx}, 1, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-[8.5px] outline-none truncate" title="${day.gym.s1?.type || ''}">
                    ${GYM_TYPES.map(t => `<option value="${t}" ${(day.gym.s1?.type || '') === t ? 'selected' : ''}>${getShortTypeName(t)}</option>`).join('')}
                  </select>
                  ${(day.gym.s1?.type === 'Personalizado...' || (day.gym.s1?.type && day.gym.s1.type.toLowerCase().startsWith('personalizado')) || (day.gym.s1?.type && day.gym.s1.type.toLowerCase().includes('otro'))) ? `
                    <button onclick="app.openCustomMuscleModal(${dIdx}, 1, 'gym')" class="w-full py-0.5 px-1 rounded bg-theme-soft text-theme-main border border-theme text-[8px] font-bold truncate block" title="Configurar entreno personalizado">${day.gym.s1.custom || 'Configurar'}</button>
                  ` : ''}
                ` : ''}
                ${s >= 2 ? `
                  <select onchange="app.handleGymTypeSelection(${dIdx}, 2, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-[8.5px] text-theme-warning dark:text-theme-warning outline-none truncate" title="${day.gym.s2?.type || ''}">
                    ${GYM_TYPES.map(t => `<option value="${t}" ${(day.gym.s2?.type || '') === t ? 'selected' : ''}>2ª: ${getShortTypeName(t)}</option>`).join('')}
                  </select>
                  ${(day.gym.s2?.type === 'Personalizado...' || (day.gym.s2?.type && day.gym.s2.type.toLowerCase().startsWith('personalizado')) || (day.gym.s2?.type && day.gym.s2.type.toLowerCase().includes('otro'))) ? `
                    <button onclick="app.openCustomMuscleModal(${dIdx}, 2, 'gym')" class="w-full py-0.5 px-1 rounded bg-theme-accent-soft text-theme-accent border border-theme-accent text-[8px] font-bold truncate block" title="Configurar entreno personalizado">${day.gym.s2.custom || 'Configurar'}</button>
                  ` : ''}
                ` : ''}
              </div>
            </td>
          `;
        });
        gymHtml += `
          <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.gymPct, `${m.gymReal}/${w.goals.gymSessions}s`, streaks.gym)}
          </td>
        `;

        // 2. Running
        let runHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg></div><span class="text-[11px] truncate">Run</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">${w.goals.runKm}k</div></td>`;
        w.days.forEach((day, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          const s = day.run.sessions;
          const km1 = Number(day.run.s1?.km) || 0;
          const km2 = Number(day.run.s2?.km) || 0;
          const dayKmTotal = s >= 2 ? (km1 + km2) : (km1 || Number(day.run.km) || 0);

          runHtml += `
            <td class="py-1.5 px-0.5 ${colClass} align-middle">
              <div class="space-y-0.5">
                <div class="flex items-center gap-0.5">
                  <button onclick="app.cycleRunSessionCount(${dIdx})" class="flex-1 py-0.5 rounded text-[9px] font-bold ${s > 0 ? 'bg-theme-main text-white' : 'subpanel-bg border text-stone-500 dark:text-slate-400'}">
                    ${s === 0 ? '0' : (s === 1 ? '1ª' : `${s}ª`)}
                  </button>
                  ${s >= 2 ? `
                    <button onclick="app.addExtraRunSession(${dIdx})" class="px-1 py-0.5 rounded text-[9px] font-bold subpanel-bg border border-theme-accent text-theme-accent hover:bg-theme-accent-soft" title="Añadir otra sesión">+</button>
                  ` : ''}
                </div>
                ${s >= 1 ? `
                  <div class="space-y-0.5">
                    <input type="number" step="0.5" placeholder="Km" value="${day.run.s1?.km !== undefined ? day.run.s1.km : (day.run.km || '')}" onchange="app.setRunSessionKm(${dIdx}, 1, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center text-[9px] font-mono text-theme-positive dark:text-theme-positive font-bold" title="Km 1ª sesión" />
                    <select onchange="app.setRunType(${dIdx}, 1, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-[8.5px] outline-none truncate" title="${day.run.s1?.type || ''}">
                      ${RUN_TYPES.map(t => `<option value="${t}" ${(day.run.s1?.type || '') === t ? 'selected' : ''}>${getShortTypeName(t)}</option>`).join('')}
                    </select>
                    ${(day.run.s1?.type === 'Personalizado...' || (day.run.s1?.type && day.run.s1.type.toLowerCase().startsWith('personalizado')) || (day.run.s1?.type && day.run.s1.type.toLowerCase().includes('otro'))) ? `
                      <button onclick="app.openCustomRunModal(${dIdx}, 1)" class="w-full py-0.5 px-1 rounded bg-theme-soft text-theme-main border border-theme text-[8px] font-bold truncate block" title="Configurar running personalizado">${day.run.s1.custom || 'Configurar'}</button>
                    ` : ''}
                  </div>
                ` : ''}
                ${s >= 2 ? `
                  <div class="space-y-0.5 pt-0.5 border-t border-stone-200 dark:border-slate-700/60">
                    <div class="text-[7.5px] font-bold text-theme-warning dark:text-theme-warning text-center">2ª Sesión:</div>
                    <input type="number" step="0.5" placeholder="Km 2ª" value="${day.run.s2?.km !== undefined ? day.run.s2.km : ''}" onchange="app.setRunSessionKm(${dIdx}, 2, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center text-[9px] font-mono text-theme-warning dark:text-theme-warning font-bold" title="Km 2ª sesión" />
                    <select onchange="app.setRunType(${dIdx}, 2, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-[8.5px] text-theme-warning dark:text-theme-warning outline-none truncate" title="${day.run.s2?.type || ''}">
                      ${RUN_TYPES.map(t => `<option value="${t}" ${(day.run.s2?.type || '') === t ? 'selected' : ''}>2ª: ${getShortTypeName(t)}</option>`).join('')}
                    </select>
                    ${(day.run.s2?.type === 'Personalizado...' || (day.run.s2?.type && day.run.s2.type.toLowerCase().startsWith('personalizado')) || (day.run.s2?.type && day.run.s2.type.toLowerCase().includes('otro'))) ? `
                      <button onclick="app.openCustomRunModal(${dIdx}, 2)" class="w-full py-0.5 px-1 rounded bg-theme-accent-soft text-theme-accent border border-theme-accent text-[8px] font-bold truncate block" title="Configurar running personalizado">${day.run.s2.custom || 'Configurar'}</button>
                    ` : ''}
                    <div class="text-[8.5px] font-mono font-bold text-theme-main dark:text-theme-main text-center">∑ ${dayKmTotal.toFixed(1)}k</div>
                  </div>
                ` : ''}
              </div>
            </td>
          `;
        });
        runHtml += `
          <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.runPct, `${m.runKmReal.toFixed(1)}k`, streaks.run)}
          </td>
        `;

        // 3. Estudio
        let studyHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg></div><span class="text-[11px] truncate">Estudio</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">Plan/Real</div></td>`;
        w.days.forEach((day, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          studyHtml += `
            <td class="py-1.5 px-0.5 ${colClass} align-middle">
              <div class="space-y-0.5">
                <span class="text-[8.5px] text-stone-500 dark:text-slate-400 block">${Number(w.studyHoursPlan[dIdx]||0).toFixed(1)}h</span>
                <input type="number" step="0.5" value="${Number(w.studyRealHours[dIdx])||''}" placeholder="0.0" onchange="app.setDailyStudyReal(${dIdx}, this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center font-mono font-bold text-[9px]" />
                <div class="flex justify-center gap-0.5">
                  <button onclick="app.addStudyToDay(${dIdx}, 0.5)" class="flex-1 py-0.5 rounded subpanel-bg text-[7.5px] font-bold hover:border-theme transition">+0.5</button>
                  <button onclick="app.addStudyToDay(${dIdx}, 1)" class="flex-1 py-0.5 rounded subpanel-bg text-[7.5px] font-bold hover:border-theme transition">+1h</button>
                </div>
              </div>
            </td>
          `;
        });
        studyHtml += `
          <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.studyPct, `${formatHoursToHMin(m.studyReal)}`, streaks.study)}
          </td>
        `;

        // 4. Asistencia
        let attHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"></path></svg></div><span class="text-[11px] truncate">Clases</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">${w.goals.academic?.attMinPercent || 85}%</div></td>`;
        w.days.forEach((day, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          const classes = day.attendance || [];
          attHtml += `
            <td class="py-1.5 px-0.5 ${colClass} align-middle">
              <div class="space-y-0.5">
                ${classes.length === 0 ? `<span class="text-[8.5px] text-slate-400 block py-0.5">—</span>` : ''}
                ${classes.map((c, cIdx) => {
                  let badge = '<span class="w-2 h-2 rounded-xs border border-stone-400 dark:border-slate-500 inline-block"></span>';
                  let btnBg = 'subpanel-bg border';
                  if (c.status === 'present') { 
                     badge = '<svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>'; 
                     btnBg = 'bg-theme-soft border-theme text-theme-main font-bold'; 
                  } else if (c.status === 'absent') { 
                     badge = '<svg class="w-2.5 h-2.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'; 
                     btnBg = 'bg-theme-accent-soft border-theme-accent text-theme-accent font-bold'; 
                  } else if (c.status === 'holiday') { 
                     badge = '<svg class="w-2.5 h-2.5 text-theme-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>'; 
                     btnBg = 'bg-theme-warning-soft border-theme-warning text-theme-warning font-bold'; 
                  }
                  return `
                    <button onclick="app.cycleAttendance(${dIdx}, ${cIdx})" class="w-full text-left p-0.5 rounded border text-[8px] flex items-center justify-between gap-0.5 ${btnBg} truncate transition active:translate-y-0.5 hover:border-theme" title="${c.subject}">
                      <span class="truncate">${c.subject}</span>
                      <span class="shrink-0 flex items-center justify-center">${badge}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </td>
          `;
        });
        attHtml += `
          <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.attPct, `${Math.round(m.attPct)}%`, streaks.att)}
          </td>
        `;

        // 5. Nutrición
        const curNutriMargin = w.goals.nutri?.margin || 150;
        let nutriHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 17 4.5s-.5 1.5-1.6 7.2A7 7 0 0 1 11 20z"></path></svg></div><span class="text-[11px] truncate">Nutri</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">${w.goals.nutri?.minDays || 6}d</div></td>`;
        w.days.forEach((day, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          const ev = evalNutritionStatus(day.nutritionKcal, w.goals.nutri?.kcal, w.goals.nutri?.phase, curNutriMargin);
          let btnClass = ev.badgeClass;
          let badgeIcon = '<span class="w-2 h-2 rounded-xs border border-stone-400 dark:border-slate-500 inline-block"></span>';
          let diffText = ev.status === 'pending' ? '—' : (ev.diff > 0 ? `+${ev.diff}` : `${ev.diff}`);

          if (day.nutrition === 'success') {
            btnClass = 'bg-theme-main/15 text-theme-main border-theme-main/40 dark:bg-theme-main/25';
            badgeIcon = '<svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
            if (diffText === '—') diffText = 'OK';
          } else if (day.nutrition === 'fail') {
            btnClass = 'bg-theme-accent/15 text-theme-accent border-theme-accent/40 dark:bg-theme-accent/25';
            badgeIcon = '<svg class="w-2.5 h-2.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
            if (diffText === '—') diffText = 'X';
          } else if (ev.status !== 'pending') {
            badgeIcon = ev.score >= 0.8 
              ? '<svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' 
              : '<svg class="w-2.5 h-2.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
          }

          nutriHtml += `
            <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
              <div class="space-y-0.5">
                <input id="weekKcalInput_${dIdx}" type="text" inputmode="decimal" placeholder="Kcal" value="${day.nutritionKcal != null ? day.nutritionKcal : ''}" oninput="app.onKcalTyping(${dIdx}, this.value, this)" onchange="app.commitDayKcal(${dIdx}, this.value, this)" onkeydown="if(event.key==='Enter'){event.preventDefault(); this.blur();}" class="w-full input-bg border rounded px-0.5 py-0.5 text-center font-mono font-bold text-[9px] outline-none focus:border-theme-main" title="Kcal (admite sumas ej: 1800+450)" autocomplete="off" />
                <button id="weekNutriStatusBtn_${dIdx}" type="button" onclick="app.cycleNutrition(${dIdx})" class="w-full py-0.5 rounded border text-[8px] flex items-center justify-center gap-1 ${btnClass}" title="${ev.label} (Clic para alternar estado)">
                  <span class="flex items-center justify-center">${badgeIcon}</span>
                  <span class="font-mono text-[7.5px] font-bold">${diffText}</span>
                </button>
              </div>
            </td>
          `;
        });
        const validNutriDays = w.days.filter(d => (d.nutritionScore !== undefined ? d.nutritionScore >= 0.8 : d.nutrition === 'success')).length;
        nutriHtml += `
          <td id="weekNutriSummaryCell" class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.nutriPct, `${validNutriDays}/${w.goals.nutri?.minDays || 6}d`, streaks.nutri)}
          </td>
        `;

        // 6. Gasto Día
        let spendHtml = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px]"><div class="flex items-center gap-1.5"><div class="vector-seal bg-theme-main text-white w-4 h-4 shadow-xs shrink-0"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line></svg></div><span class="text-[11px] truncate">Gasto</span></div><div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate">Suma €</div></td>`;
        w.days.forEach((_, dIdx) => {
          const isToday = dIdx === todayDayIndex;
          const isPast = dIdx < todayDayIndex;
          const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
          const daySpend = w.expenses.filter(e => Number(e.dayIndex) === dIdx).reduce((a, b) => a + Number(b.amount), 0);
          spendHtml += `<td class="py-1.5 px-0.5 ${colClass} align-middle font-mono font-bold text-[10px]">${daySpend > 0 ? `${daySpend.toFixed(1)}€` : '—'}</td>`;
        });
        spendHtml += `
          <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
            ${renderProgressCell(m.finPct, `${m.spent.toFixed(1)}€`, streaks.fin)}
          </td>
        `;

        let rowsHtml = '';
        if (enabled.gym) rowsHtml += `<tr>${gymHtml}</tr>`;
        if (enabled.run) rowsHtml += `<tr>${runHtml}</tr>`;
        if (enabled.study) rowsHtml += `<tr>${studyHtml}</tr>`;
        if (enabled.academic) rowsHtml += `<tr>${attHtml}</tr>`;
        if (enabled.nutri) rowsHtml += `<tr>${nutriHtml}</tr>`;
        if (enabled.budget) rowsHtml += `<tr>${spendHtml}</tr>`;

        const metricHabits = activeHabits.filter(h => !h.isReminderOnly);
        const reminderHabits = activeHabits.filter(h => !!h.isReminderOnly);

        function buildHabitRowHtml(h) {
          const isReminder = !!h.isReminderOnly;
          const borderLClass = isReminder ? 'border-l-3 border-l-amber-500 pl-1.5' : 'border-l-3 border-l-theme-main pl-1.5';
          const iconColorClass = isReminder ? 'text-theme-warning' : 'text-theme-main';

          let hRow = `<td class="py-2 px-1 text-left font-bold sticky left-0 z-20 panel-bg w-[15%] min-w-[76px] ${borderLClass}">
            <div class="flex items-center gap-1.5">
              <span class="w-4 h-4 rounded subpanel-bg flex items-center justify-center ${iconColorClass} shrink-0">
                ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', `w-3 h-3 ${iconColorClass}`)}
              </span>
              <span class="text-[11px] truncate">${escapeHtml(h.name)}</span>
            </div>
            <div class="text-[8.5px] text-stone-400 dark:text-slate-400 font-normal pl-5 truncate flex items-center gap-1">
              <span>${h.type === 'max_limit' ? `≤${h.targetDaily}${h.unit || 'h'}` : (h.type === 'min_accum' ? `≥${h.targetWeekly}${h.unit || ''}` : (h.type === 'binary_check' ? `${h.targetWeeklyDays}d` : `~${h.targetCenter}`))}</span>
              ${isReminder ? '<span class="text-[7.5px] text-theme-warning font-mono font-bold">(rec)</span>' : ''}
            </div>
          </td>`;

          const rawDays = habitsData[h.id] || [null, null, null, null, null, null, null];
          w.days.forEach((_, dIdx) => {
            const isToday = dIdx === todayDayIndex;
            const isPast = dIdx < todayDayIndex;
            const colClass = isToday ? 'today-col w-[10%] min-w-[34px]' : (isPast ? 'past-col w-[10%] min-w-[34px]' : 'w-[10%] min-w-[34px]');
            const val = rawDays[dIdx];

            if (h.type === 'max_limit') {
              const cur = val !== null && val !== undefined ? Number(val) : '';
              const isOver = cur !== '' && Number(cur) > Number(h.targetDaily);
              hRow += `
                <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                  <input type="number" step="0.1" placeholder="—" value="${cur}" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center font-mono font-bold text-[9px] ${isOver ? 'text-theme-accent border-theme-accent' : ''}" />
                </td>
              `;
            } else if (h.type === 'min_accum') {
              const cur = val !== null && val !== undefined ? Number(val) : '';
              hRow += `
                <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                  <input type="number" step="0.5" placeholder="—" value="${cur}" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center font-mono font-bold text-[9px]" />
                </td>
              `;
            } else if (h.type === 'binary_check') {
              const isScheduledDay = (h.dailySlots && Array.isArray(h.dailySlots))
                ? (Number(h.dailySlots[dIdx]) > 0)
                : (Array.isArray(h.activeDays) ? h.activeDays.includes(dIdx) : true);

              if (!isScheduledDay) {
                hRow += `
                  <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                    <span class="text-stone-400 dark:text-slate-500 font-mono text-xs font-semibold select-none">—</span>
                  </td>
                `;
              } else {
                const daySlots = (h.dailySlots && Array.isArray(h.dailySlots) && h.dailySlots[dIdx] !== undefined)
                  ? Number(h.dailySlots[dIdx])
                  : (Number(h.slotsCount) || 1);

                const now = new Date();
                const currentHourStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
                const isRealToday = isToday && !isWeekOverdue(w.weekNum);

                if (daySlots <= 1) {
                  const isChk = (val === true || val === 1 || val === 'true' || (Array.isArray(val) && val[0]));
                  const slotHour = (h.slotLabels && h.slotLabels[0]) || h.fixedHour || '';
                  const isLate = (isRealToday && slotHour && currentHourStr > slotHour && !isChk);

                  hRow += `
                    <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                      <div class="flex flex-col items-center justify-center">
                        <button type="button" onclick="app.toggleCustomHabitCheck('${h.id}', ${dIdx}, 0)" class="w-6 h-6 min-w-[24px] min-h-[24px] max-w-[24px] max-h-[24px] mx-auto rounded-md border-2 flex items-center justify-center shrink-0 aspect-square transition active:scale-90 cursor-pointer ${isChk ? 'bg-theme-main text-white border-theme-main shadow-xs' : (isLate ? 'border-theme-warning bg-theme-warning-soft text-theme-warning ring-2 ring-theme-warning dark:text-theme-warning' : 'bg-white/90 dark:bg-slate-800 border-stone-400 dark:border-slate-500 text-stone-400 hover:border-theme-main hover:bg-stone-50 dark:hover:bg-slate-700 shadow-2xs')}" title="${slotHour ? 'Hora: ' + slotHour + (isLate ? ' (Atrasado)' : '') : (isChk ? 'Completado' : 'Pendiente')}">
                          ${isChk ? '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : (isLate ? '<span class="text-[11px] font-black leading-none">!</span>' : '')}
                        </button>
                        ${slotHour ? `<span class="text-[7.5px] font-mono text-stone-400 dark:text-slate-400 leading-none block mt-0.5 whitespace-nowrap">${slotHour}</span>` : ''}
                      </div>
                    </td>
                  `;
                } else {
                  const slotBtnSize = daySlots > 2 
                    ? 'w-[18px] h-[18px] min-w-[18px] min-h-[18px] max-w-[18px] max-h-[18px] rounded-xs' 
                    : 'w-[20px] h-[20px] min-w-[20px] min-h-[20px] max-w-[20px] max-h-[20px] rounded';

                  hRow += `
                    <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                      <div class="flex flex-col xl:flex-row flex-wrap items-center justify-center gap-1 py-0.5">
                        ${Array.from({length: daySlots}).map((_, sIdx) => {
                          const isSlotChk = Array.isArray(val) ? !!val[sIdx] : (sIdx === 0 && (val === true || val === 1));
                          const slotHour = (h.slotLabels && h.slotLabels[sIdx]) || '';
                          const isSlotLate = (isRealToday && slotHour && currentHourStr > slotHour && !isSlotChk);
                          return `
                            <div class="flex flex-col items-center">
                              <button type="button" onclick="app.toggleCustomHabitCheck('${h.id}', ${dIdx}, ${sIdx})" class="${slotBtnSize} border-2 flex items-center justify-center shrink-0 aspect-square transition active:scale-90 cursor-pointer ${isSlotChk ? 'bg-theme-main text-white border-theme-main shadow-xs' : (isSlotLate ? 'border-theme-warning bg-theme-warning-soft text-theme-warning ring-1.5 ring-theme-warning dark:text-theme-warning' : 'bg-white/90 dark:bg-slate-800 border-stone-400 dark:border-slate-500 text-stone-400 hover:border-theme-main hover:bg-stone-50 dark:hover:bg-slate-700 shadow-2xs')}" title="${slotHour ? 'Hora: ' + slotHour + (isSlotLate ? ' (Atrasado)' : '') : 'Bloque ' + (sIdx+1)}">
                                ${isSlotChk ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : (isSlotLate ? '<span class="text-[9px] font-black leading-none">!</span>' : '')}
                              </button>
                              ${slotHour ? `<span class="text-[7.5px] font-mono text-stone-400 dark:text-slate-400 leading-none block mt-0.5 whitespace-nowrap">${slotHour}</span>` : ''}
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </td>
                  `;
                }
              }
            } else if (h.type === 'target_range') {
              const cur = val !== null && val !== undefined ? Number(val) : '';
              const inRange = cur !== '' && Math.abs(Number(cur) - Number(h.targetCenter)) <= Number(h.targetMargin);
              hRow += `
                <td class="py-1.5 px-0.5 ${colClass} align-middle text-center">
                  <input type="number" step="0.5" placeholder="—" value="${cur}" onchange="app.setHabitDayValue(${dIdx}, '${h.id}', this.value)" class="w-full input-bg border rounded px-0.5 py-0.5 text-center font-mono font-bold text-[9px] ${cur !== '' ? (inRange ? 'text-theme-main border-theme' : 'text-theme-accent border-theme-accent') : ''}" />
                </td>
              `;
            }
          });

          // Celda de progreso semanal
          const hPct = m.customHabitsPct ? (m.customHabitsPct[h.id] || 0) : 0;
          let summaryLabel = `${Math.round(hPct)}%`;
          if (h.type === 'max_limit') {
            const sum = rawDays.reduce((acc, v) => acc + (v !== null && !isNaN(v) ? Number(v) : 0), 0);
            summaryLabel = `${sum.toFixed(1)}/${h.targetWeekly}${h.unit || 'h'}`;
          } else if (h.type === 'min_accum') {
            const sum = rawDays.reduce((acc, v) => acc + (v !== null && !isNaN(v) ? Number(v) : 0), 0);
            summaryLabel = `${sum.toFixed(1)}/${h.targetWeekly}${h.unit || ''}`;
          } else if (h.type === 'binary_check') {
            const count = rawDays.reduce((acc, v, idx) => acc + getHabitDayCompletionRatio(h, v, idx), 0);
            const formattedCount = Number.isInteger(count) ? count : count.toFixed(1);
            summaryLabel = `${formattedCount}/${h.targetWeeklyDays}d`;
          } else if (h.type === 'target_range') {
            const c = Number(h.targetCenter) || 0, mg = Number(h.targetMargin) || 0;
            const cnt = rawDays.filter(v => v !== null && !isNaN(v) && Number(v) >= (c - mg) && Number(v) <= (c + mg)).length;
            summaryLabel = `${cnt}/${h.targetWeeklyDays}d`;
          }

          if (isReminder) {
            hRow += `
              <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
                <div class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-stone-200/60 dark:bg-slate-800/80 text-stone-600 dark:text-stone-300 border border-stone-300/80 dark:border-slate-700">
                  <span>${summaryLabel}</span>
                </div>
                <div class="text-[7.5px] text-theme-warning font-bold uppercase tracking-wider mt-0.5">Recordatorio</div>
              </td>
            `;
          } else {
            hRow += `
              <td class="py-2 px-1 text-center align-middle w-[11%] min-w-[48px]">
                ${renderProgressCell(hPct, summaryLabel, null)}
              </td>
            `;
          }

          return `<tr class="${isReminder ? 'bg-theme-warning-soft/[0.02] hover:bg-theme-warning-soft/[0.04]' : 'bg-theme-main/[0.02] hover:bg-theme-main/[0.05]'} transition-colors">${hRow}</tr>`;
        }

        // 1. Hábitos métricos: juntos directamente con los módulos base sin cabecera separadora
        metricHabits.forEach(h => {
          rowsHtml += buildHabitRowHtml(h);
        });

        // 2. Solo los recordatorios (que no aportan a estadísticas) se separan con su propia fila divisoria
        if (reminderHabits.length > 0) {
          rowsHtml += `
            <tr class="border-t-2 border-dashed border-stone-300 dark:border-slate-700/80 bg-stone-100/60 dark:bg-slate-800/50">
              <td colspan="9" class="py-1.5 px-2.5 text-left font-bold text-[9px] tracking-wider text-theme-warning uppercase">
                <div class="flex items-center gap-1.5">
                  <span class="w-1.5 h-1.5 rounded-full bg-theme-warning-soft"></span>
                  <span>Recordatorios & Tareas Rutinarias (Sin impacto en Score)</span>
                </div>
              </td>
            </tr>
          `;
          reminderHabits.forEach(h => {
            rowsHtml += buildHabitRowHtml(h);
          });
        }

        tbody.innerHTML = rowsHtml || `<tr><td colspan="9" class="py-4 text-center text-xs text-stone-400 italic">No hay módulos ni hábitos activos. Activa alguno en Metas y Horario.</td></tr>`;
      }


      function normalizeSearchText(str) {
        return String(str || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim();
      }
      window.normalizeSearchText = normalizeSearchText;

      function isListNodeDone(node) {
        return Boolean(node && (node.done === true || node.status === 'done' || node.status === 'completed'));
      }

      function getNodeObjectPath(nodes, targetId, currentPath = []) {
        if (!Array.isArray(nodes) || !targetId) return null;
        for (const node of nodes) {
          if (!node) continue;
          const nextPath = [...currentPath, { id: node.id, title: node.title || 'Sin título', node }];
          if (node.id === targetId) return nextPath;
          if (Array.isArray(node.children) && node.children.length > 0) {
            const found = getNodeObjectPath(node.children, targetId, nextPath);
            if (found) return found;
          }
        }
        return null;
      }
      window.getNodeObjectPath = getNodeObjectPath;

      function nodeHasPendingWork(node) {
        if (!node || node.archived) return false;
        if (!isListNodeDone(node)) return true;
        return Array.isArray(node.children) && node.children.some(nodeHasPendingWork);
      }

      function flattenFocusTaskTree(catFilter = 'all', query = '') {
        const cats = (catFilter && catFilter !== 'all') ? [catFilter] : ['entregas', 'objetivos', 'notas', 'compras'];
        const qNorm = normalizeSearchText(query);
        const results = [];
        const listsObj = (typeof state !== 'undefined' && state && state.lists) ? state.lists : {};

        cats.forEach(cat => {
          const arr = Array.isArray(listsObj[cat]) ? listsObj[cat] : [];
          function walk(nodes, depth, pathTitles, pathIds) {
            nodes.forEach(node => {
              if (!node || node.archived) return;
              const hasPending = nodeHasPendingWork(node);
              if (!hasPending) return;
              const title = node.title || 'Tarea';
              const nextTitles = [...pathTitles, title];
              const nextIds = [...pathIds, node.id];
              const children = Array.isArray(node.children) ? node.children : [];
              const stats = (typeof countTreeStats === 'function')
                ? countTreeStats(children)
                : { total: children.length, done: children.filter(isListNodeDone).length };
              const matches = !qNorm
                || normalizeSearchText(title).includes(qNorm)
                || normalizeSearchText(nextTitles.join(' ')).includes(qNorm);

              if (matches) {
                results.push({
                  cat,
                  id: node.id,
                  title,
                  depth,
                  pathTitles: nextTitles,
                  pathIds: nextIds,
                  isContainer: Boolean(node.isContainer),
                  isDone: isListNodeDone(node),
                  date: node.date || '',
                  time: node.time || '',
                  stats,
                  node
                });
              }
              if (children.length > 0) {
                walk(children, depth + 1, nextTitles, nextIds);
              }
            });
          }
          walk(arr, 0, [], []);
        });
        return results;
      }
      window.flattenFocusTaskTree = flattenFocusTaskTree;

      function renderPomodoroUI() {
        const p = state.pomo;
        const mins = Math.floor(p.timeLeft / 60);
        const secs = p.timeLeft % 60;
        const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        const elClock = document.getElementById('pomoClockDisplay');
        if (elClock && !elClock.querySelector('input')) elClock.textContent = timeStr;
        const zenTimer = document.getElementById('zenTimerDisplay');
        if (zenTimer && !zenTimer.querySelector('input')) zenTimer.textContent = timeStr;

        const effStr = (typeof formatHoursToHMin === 'function')
          ? formatHoursToHMin((p.effectiveSeconds || 0) / 3600, true)
          : `${Math.floor((p.effectiveSeconds || 0) / 60)}m`;
        const elEff = document.getElementById('pomoEffectiveDisplay');
        if (elEff && !elEff.querySelector('input')) elEff.textContent = effStr;
        const zenEff = document.getElementById('zenEffectiveTime');
        if (zenEff && !zenEff.querySelector('input')) zenEff.textContent = effStr;
        const commitBadge = document.getElementById('zenCommitBadge');
        if (commitBadge) {
          if ((p.effectiveSeconds || 0) >= 60) {
            commitBadge.textContent = `+${effStr}`;
            commitBadge.classList.remove('hidden');
          } else {
            commitBadge.classList.add('hidden');
          }
        }

        const phaseText = p.phase === 'work' ? 'ENFOQUE' : 'DESCANSO';
        const elPhase = document.getElementById('pomoPhasePill');
        if (elPhase) elPhase.textContent = phaseText;
        const zenPhase = document.getElementById('zenPhaseLabel');
        if (zenPhase) zenPhase.textContent = `BLOQUE DE ${phaseText}`;

        const playText = p.isRunning ? 'Pausar' : 'Iniciar';
        const elPlay = document.getElementById('pomoMainBtn');
        if (elPlay) elPlay.textContent = playText;
        const zenPlayLabel = document.getElementById('zenPlayBtnLabel');
        if (zenPlayLabel) zenPlayLabel.textContent = `${playText} (Espacio)`;
        const zenPlayIcon = document.getElementById('zenPlayBtnIcon');
        if (zenPlayIcon) {
          zenPlayIcon.innerHTML = p.isRunning
            ? '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
            : '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
        }

        const mobQuickTime = document.getElementById('mobileQuickPomoTime');
        if (mobQuickTime) mobQuickTime.textContent = timeStr;
        const mobQuickDot = document.getElementById('mobileQuickPomoDot');
        if (mobQuickDot) mobQuickDot.classList.toggle('hidden', !p.isRunning);

        const subjects = ['Estudio General', ...Object.keys(state.subjectRules)];
        const subHtml = subjects.map(s => `<option value="${s}" ${s === p.selectedSubject ? 'selected' : ''}>${s}</option>`).join('');
        const elSub = document.getElementById('pomoSubject');
        if (elSub) elSub.innerHTML = subHtml;
        const zenSub = document.getElementById('zenSubjectSelect');
        if (zenSub) zenSub.innerHTML = subHtml;

        // Sincronizar selector del dock con árbol multinivel y actualizar Escenario de Foco (memoizado)
        const dockTaskSel = document.getElementById('dockPomoTaskSelect');
        const allFocusTasks = flattenFocusTaskTree('all', '');
        const curVal = (p.linkedTaskList && p.linkedTaskId) ? `${p.linkedTaskList}:${p.linkedTaskId}` : '';
        if (dockTaskSel) {
          const optHtml = `<option value="">Sin tarea vinculada</option>` + allFocusTasks.map(t => {
            const val = `${t.cat}:${t.id}`;
            const indent = t.depth > 0 ? `${'\u00A0\u00A0'.repeat(Math.min(3, t.depth))}└─ ` : '';
            return `<option value="${escapeHtml(val)}" ${val === curVal ? 'selected' : ''}>${indent}${escapeHtml(t.title)}</option>`;
          }).join('');
          if (dockTaskSel.innerHTML !== optHtml) dockTaskSel.innerHTML = optHtml;
        }
        const activeEntry = allFocusTasks.find(t => `${t.cat}:${t.id}` === curVal);
        const doneBtn = document.getElementById('dockPomoCompleteTaskBtn');
        if (doneBtn) doneBtn.classList.toggle('hidden', !activeEntry);

        if (typeof app !== 'undefined' && typeof app.renderFocusStageTaskPanel === 'function') {
          app.renderFocusStageTaskPanel(false);
        }

        // Resaltar pill de duración unificada activa en Escenario de Foco
        const durBar = document.getElementById('zenUnifiedDurationBar');
        if (durBar) {
          durBar.querySelectorAll('[data-zen-preset], [data-zen-min]').forEach(btn => {
            const bPre = btn.getAttribute('data-zen-preset');
            const bMin = btn.getAttribute('data-zen-min');
            let isAct = false;
            if (bPre === '25-5' && p.preset === '25-5') isAct = true;
            else if (bPre === '50-10' && p.preset === '50-10') isAct = true;
            else if (bMin && p.preset === 'free' && Number(bMin) === Number(p.studyMin)) isAct = true;
            else if (bPre === 'free' && p.preset === 'free' && ![15, 45, 60].includes(Number(p.studyMin))) isAct = true;
            btn.className = isAct
              ? 'px-2.5 py-1 rounded-xl bg-theme-main text-white border border-theme-main font-mono font-bold text-[11px] shadow-xs transition cursor-pointer'
              : 'px-2.5 py-1 rounded-xl subpanel-bg border hover:border-theme-main font-mono font-bold text-[11px] text-stone-700 dark:text-slate-200 transition cursor-pointer';
          });
        }

        // Actualizar Anillo SVG del Escenario de Foco
        const ringEl = document.getElementById('focusStageRingProgress');
        if (ringEl) {
          const totalSecs = Math.max(60, ((p.phase === 'work' ? p.studyMin : p.restMin) || 25) * 60);
          const ratio = Math.max(0, Math.min(1, p.timeLeft / totalSecs));
          const circ = 2 * Math.PI * 120; // 753.98
          ringEl.style.strokeDashoffset = String((circ * (1 - ratio)).toFixed(2));
          ringEl.style.stroke = p.phase === 'work' ? 'var(--theme-main, #2563EB)' : 'var(--theme-accent, #EF4444)';
        }

        const w = getActiveWeek();
        const curSubNum = ((w && w.studyBySubject) ? (Number(w.studyBySubject[p.selectedSubject]) || 0) : 0);
        const curSubHours = formatHoursToHMin(curSubNum);
        const elZenSubName = document.getElementById('zenSubjectName');
        if (elZenSubName) elZenSubName.textContent = p.selectedSubject;
        const elZenSubHours = document.getElementById('zenSubjectHours');
        if (elZenSubHours) elZenSubHours.textContent = curSubHours;
        const elDockSubHours = document.getElementById('dockPomoSubjectHours');
        if (elDockSubHours) elDockSubHours.textContent = curSubHours;

        const zenPreset = document.getElementById('zenPresetSelect');
        if (zenPreset) zenPreset.value = p.preset;
        const dockPreset = document.getElementById('dockPomoPreset');
        if (dockPreset) dockPreset.value = p.preset;

        const freeInputs = document.getElementById('zenFreeInputs');
        if (freeInputs) {
          if (p.preset === 'free') {
            freeInputs.classList.remove('hidden');
            const studyInput = document.getElementById('zenFreeStudyMin');
            if (studyInput && document.activeElement !== studyInput) studyInput.value = p.studyMin;
            const restInput = document.getElementById('zenFreeRestMin');
            if (restInput && document.activeElement !== restInput) restInput.value = p.restMin;
          } else {
            freeInputs.classList.add('hidden');
          }
        }

        const dockFree = document.getElementById('dockPomoFreeInputs');
        if (dockFree) {
          if (p.preset === 'free') {
            dockFree.classList.remove('hidden');
            const dStudy = document.getElementById('dockFreeStudyMin');
            if (dStudy && document.activeElement !== dStudy) dStudy.value = p.studyMin;
            const dRest = document.getElementById('dockFreeRestMin');
            if (dRest && document.activeElement !== dRest) dRest.value = p.restMin;
          } else {
            dockFree.classList.add('hidden');
          }
        }

        // Sincronización con Dock Flotante Pomodoro
        const dockDisplay = document.getElementById('dockPomoDisplay');
        if (dockDisplay) {
          if (!dockDisplay.querySelector('input')) {
            dockDisplay.textContent = timeStr;
          }
          const dockEff = document.getElementById('dockPomoEffective');
          if (dockEff && !dockEff.querySelector('input')) {
            dockEff.textContent = effStr;
          }
          const dockPhase = document.getElementById('dockPomoPhaseBadge');
          if (dockPhase) dockPhase.textContent = phaseText;
          const dockPlayBtn = document.getElementById('dockPomoPlayBtn');
          if (dockPlayBtn) {
            dockPlayBtn.innerHTML = p.isRunning
              ? '<svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> <span id="dockPomoPlayBtnLabel">Pausar</span>'
              : '<svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg> <span id="dockPomoPlayBtnLabel">Iniciar</span>';
          }
          const pillTime = document.getElementById('dockPomoPillTime');
          if (pillTime) pillTime.textContent = timeStr;
          const pillSub = document.getElementById('dockPomoPillSubject');
          if (pillSub) pillSub.textContent = (p.selectedSubject || '').replace('Estudio ', '');

          const dockPing = document.getElementById('dockPomoLivePing');
          const dockDot = document.getElementById('dockPomoLiveDot');
          const dockPill = document.getElementById('dockPomoPill');
          if (p.isRunning) {
            if (dockPing) dockPing.classList.remove('hidden');
            if (dockDot) dockDot.className = 'relative inline-flex rounded-full h-2 w-2 bg-theme-positive-soft';
            if (dockPill) dockPill.classList.add('pomo-pulse');
          } else {
            if (dockPing) dockPing.classList.add('hidden');
            if (dockDot) dockDot.className = 'relative inline-flex rounded-full h-2 w-2 bg-slate-400';
            if (dockPill) dockPill.classList.remove('pomo-pulse');
          }

          const dockSub = document.getElementById('dockPomoSubject');
          if (dockSub && dockSub.innerHTML !== subHtml) {
            dockSub.innerHTML = subHtml;
            dockSub.value = p.selectedSubject;
          }
        }

        if (p.isRunning) document.title = `${timeStr} • ${p.selectedSubject}`;
        else document.title = `Centro de Control Personal`;
      }

      // RENDERIZADO POLIMÓRFICO ADAPTATIVO DEL HORARIO SEMANAL
      function renderScheduleGrid() {
        const container = document.getElementById('scheduleDaysGrid');
        if (!container) return;
        const card = document.getElementById('tab2ScheduleSection');
        const inSidebar = !!(card && card.closest('#sidebarWidgetsContainer'));
        const inDock = !!(card && card.closest('#dockRightSidebar'));
        const cols = card ? parseInt(card.getAttribute('data-cols') || '12', 10) : 12;
        const isNarrow = inSidebar || inDock || (cols <= 6) || (window.innerWidth < 1024);

        if (isNarrow) {
          container.className = 'flex flex-col gap-2.5 w-full text-xs';
          let selDay = (typeof state.ui?.selectedScheduleDay === 'number')
            ? state.ui.selectedScheduleDay
            : ((new Date().getDay() + 6) % 7);
          if (selDay < 0 || selDay > 6) selDay = 0;

          const shortDays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
          const dayClasses = (state.scheduleTemplate && state.scheduleTemplate[selDay]) || [];

          let pillsHtml = `
            <div class="flex items-center justify-between gap-1 p-1 rounded-xl subpanel-bg border border-theme/30 mb-1 w-full">
              ${shortDays.map((sd, dIdx) => {
                const isAct = (dIdx === selDay);
                const count = ((state.scheduleTemplate && state.scheduleTemplate[dIdx]) || []).length;
                return `
                  <button type="button" onclick="app.selectScheduleDay(${dIdx})" class="flex-1 py-1 rounded-lg text-center font-bold text-[11px] transition cursor-pointer relative ${isAct ? 'bg-theme-main text-white shadow-xs' : 'text-stone-600 dark:text-slate-300 hover:text-theme-main hover:bg-theme-soft/50'}" title="${DAY_FULL[dIdx]} (${count} clases)">
                    <span>${sd}</span>
                    ${count > 0 ? `<span class="w-1.5 h-1.5 rounded-full absolute bottom-0.5 left-1/2 -translate-x-1/2 ${isAct ? 'bg-white' : 'bg-theme-main'}"></span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `;

          let contentHtml = `
            <div class="p-2.5 rounded-xl subpanel-bg border border-theme/40 space-y-2.5 w-full">
              <div class="flex items-center justify-between border-b border-theme/30 pb-1.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="font-extrabold text-sm text-theme-main font-serif truncate">${DAY_FULL[selDay]}</span>
                  <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono shrink-0">(${dayClasses.length} ${dayClasses.length === 1 ? 'clase' : 'clases'})</span>
                </div>
                <button type="button" onclick="app.openAddClassScheduleModal(${selDay})" class="px-2.5 py-1 rounded-lg bg-theme-main hover:opacity-90 text-white font-bold text-xs border border-theme shadow-xs active:translate-y-0.5 transition flex items-center gap-1 cursor-pointer shrink-0">
                  <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  <span>Clase</span>
                </button>
              </div>

              <div class="space-y-1.5 min-h-[90px]">
                ${dayClasses.length === 0 ? `<div class="text-stone-500 dark:text-slate-400 text-xs py-6 text-center italic">— Sin clases asignadas para el ${DAY_FULL[selDay]} —</div>` : ''}
                ${dayClasses.map((c, cIdx) => `
                  <div data-class-id="${selDay}_${cIdx}" oncontextmenu="app.openClassActionsMenu(event, ${selDay}, ${cIdx}); return false;" class="p-2 rounded-xl panel-bg border border-theme/30 text-xs space-y-1 min-w-0 transition hover:border-theme/70 shadow-2xs">
                    <div class="flex items-center justify-between gap-1.5 min-w-0">
                      <div class="min-w-0 flex-1 cursor-pointer hover:text-theme-main transition-colors flex items-center gap-1.5" onclick="app.openEditClassScheduleModal(${selDay}, ${cIdx})" title="Editar clase: ${escapeHtml(c.subject)}">
                        <span class="font-bold text-stone-900 dark:text-white truncate flex-1 min-w-0">${escapeHtml(c.subject)}</span>
                        <span class="text-[9.5px] px-1.5 py-0.5 rounded font-mono font-bold shrink-0 ${c.type === 'P' ? 'bg-theme-accent-soft text-theme-accent border border-theme-accent/30' : (c.type === 'G' ? 'bg-theme-accent text-white' : 'bg-theme-soft text-theme-main border border-theme')}">[${c.type || 'T'}]</span>
                      </div>
                      <div class="flex items-center gap-0.5 shrink-0">
                        <button type="button" onclick="app.openEditClassScheduleModal(${selDay}, ${cIdx})" class="text-stone-400 hover:text-theme-main p-1 transition" title="Editar clase">
                          <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </button>
                        <button type="button" onclick="app.deleteClassFromSchedule(${selDay}, ${cIdx})" class="text-stone-400 hover:text-theme-accent font-bold p-1 text-xs transition" title="Eliminar clase">✕</button>
                        <button type="button" onclick="app.openClassActionsMenu(event, ${selDay}, ${cIdx})" oncontextmenu="app.openClassActionsMenu(event, ${selDay}, ${cIdx}); return false;" class="text-stone-400 hover:text-stone-900 dark:hover:text-white p-1 font-bold text-xs" title="Más opciones">•••</button>
                      </div>
                    </div>
                    ${c.time ? `
                      <div class="flex items-center gap-1 text-[10px] text-stone-500 dark:text-slate-400 font-mono">
                        <svg class="w-3 h-3 shrink-0 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        <span class="truncate">${escapeHtml(c.time)}</span>
                      </div>
                    ` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          `;

          container.innerHTML = pillsHtml + contentHtml;
        } else {
          // Modo Amplio: cuadrícula de 7 columnas
          container.className = 'grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 text-xs';
          container.innerHTML = DAYS.map((d, dIdx) => {
            const classes = (state.scheduleTemplate && state.scheduleTemplate[dIdx]) || [];
            return `
              <div class="p-2.5 rounded-xl subpanel-bg border space-y-2 ${dIdx === 6 ? 'col-span-2 sm:col-span-1' : ''}">
                <div class="flex justify-between items-center border-b pb-1">
                  <span class="font-extrabold text-theme-main">${d}</span>
                  <button onclick="app.openAddClassScheduleModal(${dIdx})" class="px-2 py-0.5 rounded-lg bg-theme-main hover:opacity-90 text-white font-bold text-[10px] border border-theme/60 active:translate-y-0.5 transition">+ Clase</button>
                </div>
                <div class="space-y-1.5 min-h-[90px]">
                  ${classes.length === 0 ? `<div class="text-slate-500 text-[10px] py-4 text-center">— Libre —</div>` : ''}
                  ${classes.map((c, cIdx) => `
                    <div data-class-id="${dIdx}_${cIdx}" onclick="app.openEditClassScheduleModal(${dIdx}, ${cIdx})" oncontextmenu="app.openClassActionsMenu(event, ${dIdx}, ${cIdx}); return false;" class="p-1.5 rounded-lg panel-bg border text-[11px] space-y-1 min-w-0 cursor-pointer group hover:border-theme/70 transition shadow-2xs">
                      <div class="flex items-center justify-between gap-1 min-w-0">
                        <div class="min-w-0 flex-1 flex items-center gap-1">
                          <span class="font-bold text-stone-900 dark:text-white line-clamp-1 flex-1 min-w-0" title="${escapeHtml(c.subject)}">${escapeHtml(c.subject)}</span>
                          <span class="text-[9px] px-1 py-0.2 rounded font-mono font-bold shrink-0 ${c.type === 'P' ? 'bg-theme-accent-soft text-theme-accent border border-theme-accent/30' : (c.type === 'G' ? 'bg-theme-accent text-white' : 'bg-theme-soft text-theme-main border border-theme')}">[${c.type || 'T'}]</span>
                        </div>
                        <div class="hidden group-hover:flex items-center gap-0.5 shrink-0" onclick="event.stopPropagation()">
                          <button type="button" onclick="app.openEditClassScheduleModal(${dIdx}, ${cIdx})" class="text-slate-400 hover:text-theme-main p-0.5 transition" title="Editar clase">
                            <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                          </button>
                          <button type="button" onclick="app.deleteClassFromSchedule(${dIdx}, ${cIdx})" class="text-slate-400 hover:text-theme-accent font-bold px-0.5 text-xs" title="Eliminar clase">✕</button>
                          <button type="button" onclick="app.openClassActionsMenu(event, ${dIdx}, ${cIdx})" oncontextmenu="app.openClassActionsMenu(event, ${dIdx}, ${cIdx}); return false;" class="text-slate-400 hover:text-stone-900 dark:hover:text-white p-0.5 font-bold text-xs" title="Más opciones">•••</button>
                        </div>
                      </div>
                      ${c.time ? `
                        <div class="flex items-center gap-1 text-[9.5px] text-stone-500 dark:text-slate-400 font-mono">
                          <svg class="w-2.5 h-2.5 shrink-0 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                          <span class="truncate">${escapeHtml(c.time)}</span>
                        </div>
                      ` : ''}
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('');
        }
      }

      // RENDER PESTAÑA 2: METAS Y HORARIO
      function renderTab2() {
        const w = getActiveWeek();
        const g = state.goalsTemplate;
        const enabled = state.enabledModules || { gym: true, run: true, study: true, academic: true, nutri: true, budget: true };

        // Renderizar toggles de módulos nativos + hábitos personalizados
        const togglesContainer = document.getElementById('modularTogglesRow');
        if (togglesContainer) {
          const deleted = state.deletedBaseModules || [];
          const baseModules = [
            { key: 'gym', label: 'Gimnasio', iconId: 'dumbbell', isBase: true },
            { key: 'run', label: 'Running / Cardio', iconId: 'run', isBase: true },
            { key: 'study', label: 'Estudio', iconId: 'book', isBase: true },
            { key: 'academic', label: 'Asistencia Clases', iconId: 'graduation-cap', isBase: true },
            { key: 'nutri', label: 'Nutrición / Kcal', iconId: 'apple', isBase: true },
            { key: 'budget', label: 'Presupuesto Semanal', iconId: 'wallet', isBase: true }
          ].filter(m => !deleted.includes(m.key));

          const customHabitsList = (state.customHabits || []).map(h => ({
            key: h.id,
            label: h.name,
            iconId: h.iconId || h.icon || h.emoji || 'star',
            isBase: false,
            active: h.active !== false
          }));

          const allToggles = [
            ...baseModules.map(m => ({
              ...m,
              active: enabled[m.key] !== false
            })),
            ...customHabitsList
          ];

          togglesContainer.innerHTML = allToggles.map(item => {
            const isAct = item.active;
            const toggleFn = item.isBase ? `app.toggleModule('${item.key}')` : `app.toggleCustomHabit('${item.key}')`;
            const deleteFn = item.isBase ? `app.deleteBaseModule('${item.key}', '${escapeHtml(item.label)}')` : `app.deleteCustomHabit('${item.key}')`;
            const contextFn = item.isBase ? `app.openBaseModuleContextMenu(event, '${item.key}'); return false;` : `app.openCustomHabitActionsMenu(event, '${item.key}'); return false;`;

            return `
              <div class="inline-flex items-center rounded-xl border transition shadow-xs ${isAct ? 'bg-theme-main text-white border-theme' : 'subpanel-bg border-stone-300 dark:border-slate-700 text-stone-400 dark:text-slate-500 opacity-60'}" data-base-module-key="${item.key}" oncontextmenu="${contextFn}">
                <button type="button" onclick="${toggleFn}" data-base-module-key="${item.key}" oncontextmenu="${contextFn}" class="px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 transition active:scale-95" title="${isAct ? 'Clic para pausar · Clic derecho para opciones' : 'Clic para activar · Clic derecho para opciones'}">
                  <span class="w-3.5 h-3.5 flex items-center justify-center shrink-0">${renderItemIcon(item.iconId, 'w-3.5 h-3.5')}</span>
                  <span class="truncate max-w-[180px]">${escapeHtml(item.label)}</span>
                  <span class="w-1.5 h-1.5 rounded-full ${isAct ? 'bg-white' : 'bg-stone-400 dark:bg-slate-600'}"></span>
                </button>
                <button type="button" onclick="${deleteFn}" class="pr-2 pl-1 py-1.5 text-xs opacity-60 hover:opacity-100 hover:text-theme-negative transition" title="Eliminar módulo de la plantilla">
                  ✕
                </button>
              </div>
            `;
          }).join('') + (deleted.length > 0 ? `
            <button type="button" onclick="app.restoreBaseModules()" class="px-2.5 py-1.5 rounded-xl border border-dashed border-theme text-theme-main text-xs font-bold hover:bg-theme-main/10 transition">
              + Restaurar módulos (${deleted.length})
            </button>
          ` : '');
        }

        const gymEl = document.getElementById('goalGymInput');
        if (gymEl) gymEl.value = g.gymSessions || 4;
        const runEl = document.getElementById('goalRunKmInput');
        if (runEl) runEl.value = g.runKm || 15;
        const nutriPhaseEl = document.getElementById('goalNutriPhase');
        if (nutriPhaseEl) nutriPhaseEl.value = g.nutri?.phase || 'volumen';
        const kcalEl = document.getElementById('goalNutriKcal');
        if (kcalEl) kcalEl.value = g.nutri?.kcal || 2800;
        const marginEl = document.getElementById('goalNutriMargin');
        if (marginEl) marginEl.value = g.nutri?.margin || 150;
        const protEl = document.getElementById('goalNutriProt');
        if (protEl) protEl.value = (g.nutri?.prot > 0) ? g.nutri.prot : '';
        const nutriDaysEl = document.getElementById('goalNutriDays');
        if (nutriDaysEl) nutriDaysEl.value = g.nutri?.minDays || 6;
        const attPercentEl = document.getElementById('goalAttPercentInput');
        if (attPercentEl) attPercentEl.value = g.academic?.attMinPercent || 85;

        // Horas estudio inputs
        const studyPlanGrid = document.getElementById('studyPlanInputsGrid');
        if (studyPlanGrid) {
          studyPlanGrid.innerHTML = DAYS.map((d, i) => `
            <div class="space-y-1 text-center">
              <span class="text-[10px] text-slate-400 font-bold">${d}</span>
              <input type="number" step="0.5" value="${(w.studyHoursPlan && w.studyHoursPlan[i]) || 0}" onchange="app.setStudyPlanDay(${i}, this.value)" class="w-full input-bg border rounded-lg py-1 text-center font-mono font-bold text-xs" />
            </div>
          `).join('');
        }

        // Renderizado adaptativo del horario semanal
        renderScheduleGrid();

        // Colchón de Faltas con Semáforo de Riesgo
        const subjects = Object.keys(state.subjectRules || {});
        const container = document.getElementById('subjectRulesCardsGrid');
        if (!container) return;

        if (subjects.length === 0) {
          container.innerHTML = `
            <div class="col-span-full p-6 text-center text-slate-400 subpanel-bg rounded-xl border border-dashed border-slate-700">
              <p class="font-semibold text-sm text-slate-300">No hay asignaturas configuradas en la plantilla.</p>
              <p class="text-xs mt-1">Haz clic en <strong class="text-theme-main">+ Añadir Asignatura</strong> arriba o añade clases al horario semanal.</p>
            </div>
          `;
          return;
        }

        container.innerHTML = subjects.map(sub => {
          const info = calculateSubjectCushion(sub);
          const r = info.rule;

          // Semáforo visual vectorial
          let trafficBadge = '';
          if (info.cushion >= 3) {
            trafficBadge = `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold font-mono text-[10px] bg-theme-soft text-theme-main border border-theme"><span class="w-2 h-2 rounded-full bg-theme-main inline-block shrink-0"></span><span>Seguro (+${info.cushion})</span></span>`;
          } else if (info.cushion >= 1) {
            trafficBadge = `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold font-mono text-[10px] bg-theme-accent-soft text-theme-accent border border-theme-accent"><span class="w-2 h-2 rounded-full bg-theme-accent inline-block shrink-0"></span><span>Precaución (+${info.cushion})</span></span>`;
          } else if (info.cushion === 0) {
            trafficBadge = `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold font-mono text-[10px] bg-theme-accent text-white font-bold"><span class="w-2 h-2 rounded-full bg-white inline-block shrink-0 animate-pulse"></span><span>Al límite (0 faltas)</span></span>`;
          } else {
            trafficBadge = `<span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-bold font-mono text-[10px] bg-theme-accent text-white font-bold animate-pulse"><span class="w-2 h-2 rounded-full bg-white inline-block shrink-0 animate-ping"></span><span>Pérdida Eval. (${info.cushion})</span></span>`;
          }

          const subArg = sub.replace(/'/g, "\\'");
          return `
            <div data-subject-id="${subArg}" oncontextmenu="app.openSubjectActionsMenu(event, '${subArg}'); return false;" class="p-3.5 rounded-xl subpanel-bg border space-y-2.5 cursor-pointer">
              <div class="flex justify-between items-center border-b pb-1.5 gap-1.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="font-extrabold text-sm text-stone-900 dark:text-white truncate" title="${sub}">${sub}</span>
                  <button type="button" onclick="app.openSubjectActionsMenu(event, '${subArg}')" oncontextmenu="app.openSubjectActionsMenu(event, '${subArg}'); return false;" class="w-6 h-6 shrink-0 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                </div>
                ${trafficBadge}
              </div>

              <div class="grid grid-cols-2 gap-2 text-[11px]">
                <div class="space-y-1">
                  <span class="text-stone-500 dark:text-slate-400 block text-[10px]">Total Clases Cuatrimestre:</span>
                  <div class="flex items-center gap-1">
                    <input type="number" min="1" value="${info.realTotalClasses}" onchange="app.setSubjectManualTotalClasses('${sub}', this.value)" class="w-16 input-bg border rounded px-1.5 py-0.5 font-mono font-bold text-stone-900 dark:text-white" title="Modificar total de clases del cuatrimestre" />
                    ${r.manualTotalClasses !== undefined ? `<button onclick="app.resetSubjectManualTotalClasses('${sub}')" class="text-[9px] text-stone-400 hover:text-theme-negative" title="Restablecer a cálculo automático">↺</button>` : ''}
                  </div>
                </div>
                <div class="space-y-1">
                  <span class="text-stone-500 dark:text-slate-400 block text-[10px]">Máx. Faltas Permitidas:</span>
                  <strong class="font-mono text-theme-main text-sm block pt-0.5">${info.maxAllowed}</strong>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 text-[11px] pt-1.5 border-t border-stone-200/60 dark:border-slate-800/80">
                <div class="space-y-1">
                  <span class="text-stone-500 dark:text-slate-400 block text-[10px]">Faltas acumuladas:</span>
                  <div class="flex items-center gap-1">
                    <input type="number" min="0" value="${info.absentTotal}" onchange="app.setSubjectManualAbsentTotal('${sub}', this.value)" class="w-16 input-bg border rounded px-1.5 py-0.5 font-mono font-bold text-theme-accent" title="Modificar faltas acumuladas" />
                    ${r.manualAbsentTotal !== undefined ? `<button onclick="app.resetSubjectManualAbsentTotal('${sub}')" class="text-[9px] text-stone-400 hover:text-theme-negative" title="Restablecer a cómputo de semanas">↺</button>` : ''}
                  </div>
                </div>
                <div class="space-y-1">
                  <span class="text-stone-500 dark:text-slate-400 block text-[10px]">Colchón Disponible:</span>
                  <strong class="font-mono text-lg ${info.cushion <= 0 ? 'text-theme-accent' : 'text-theme-main'} block pt-0.5">${info.cushion}</strong>
                </div>
              </div>

              <div class="flex items-center justify-between gap-1 pt-1 text-[10px]">
                <span class="text-stone-500 dark:text-slate-400">Regla:</span>
                <div class="flex items-center gap-1">
                  <select onchange="app.setSubjectRuleType('${sub}', this.value)" class="input-bg border rounded px-1.5 py-0.5 text-[11px]">
                    <option value="percent" ${r.ruleType === 'percent' ? 'selected' : ''}>% Asistencia</option>
                    <option value="fixed" ${r.ruleType === 'fixed' ? 'selected' : ''}>Faltas Fijas</option>
                  </select>
                  <input type="number" value="${r.ruleType === 'percent' ? r.minPercent : r.fixedMaxFails}" onchange="app.setSubjectRuleValue('${sub}', this.value)" class="w-12 input-bg border rounded px-1 py-0.5 text-center font-bold font-mono text-[11px]" />
                </div>
              </div>
            </div>
          `;
        }).join('');
      }

      function calculateSubjectCushion(subject) {
        const rule = state.subjectRules[subject] || { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
        const termWeeks = state.goalsTemplate.academic?.termWeeks || 15;
        let sessionsPerWeek = 0;
        state.scheduleTemplate.forEach(day => {
          day.forEach(c => { if (c.subject === subject) sessionsPerWeek++; });
        });
        const totalBase = sessionsPerWeek * termWeeks;
        let holidaysTotal = 0, absentTotal = 0;
        Object.values(state.weeks).forEach(wk => {
          wk.days.forEach(d => {
            (d.attendance || []).forEach(c => {
              if (c.subject === subject) {
                if (c.status === 'holiday') holidaysTotal++;
                if (c.status === 'absent') absentTotal++;
              }
            });
          });
        });
        const computedClasses = Math.max(1, totalBase - holidaysTotal);
        const realTotalClasses = rule.manualTotalClasses !== undefined ? Number(rule.manualTotalClasses) : computedClasses;
        const realAbsentTotal = rule.manualAbsentTotal !== undefined ? Number(rule.manualAbsentTotal) : absentTotal;
        let maxAllowed = rule.ruleType === 'fixed' ? (Number(rule.fixedMaxFails) || 3) : Math.floor(realTotalClasses * (1 - ((Number(rule.minPercent) || 85) / 100)));
        return { realTotalClasses, maxAllowed, absentTotal: realAbsentTotal, cushion: maxAllowed - realAbsentTotal, rule };
      }

      function getAllRegisteredSubjects() {
        const set = new Set();
        set.add('Estudio General');
        if (state.subjectRules) {
          Object.keys(state.subjectRules).forEach(s => { if (s) set.add(s); });
        }
        if (Array.isArray(state.scheduleTemplate)) {
          state.scheduleTemplate.forEach(day => {
            if (Array.isArray(day)) {
              day.forEach(c => { if (c && c.subject) set.add(c.subject); });
            }
          });
        }
        const w = getActiveWeek();
        if (w && w.studyBySubject) {
          Object.keys(w.studyBySubject).forEach(s => { if (s) set.add(s); });
        }
        return Array.from(set);
      }

      function renderTab4StudySubjects(isWeek) {
        const grid = document.getElementById('tab4StudySubjectsGrid');
        const badge = document.getElementById('tab4StudyTotalBadge');
        if (!grid) return;

        const subjects = getAllRegisteredSubjects();
        const w = getActiveWeek();
        const allWeeks = Object.values(state.weeks || {});

        let scopeTotal = 0;
        const cardsHtml = subjects.map(sub => {
          const curWeekHrs = (w && w.studyBySubject) ? (Number(w.studyBySubject[sub]) || 0) : 0;
          const curGlobalHrs = allWeeks.reduce((acc, wk) => acc + ((wk && wk.studyBySubject) ? (Number(wk.studyBySubject[sub]) || 0) : 0), 0);
          const displayedHrs = isWeek ? curWeekHrs : curGlobalHrs;
          scopeTotal += displayedHrs;

          const safeSub = escapeHtml(sub);
          const subArg = sub.replace(/'/g, "\\'");

          return `
            <div data-subject-id="${subArg}" oncontextmenu="app.openSubjectActionsMenu(event, '${subArg}'); return false;" class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 space-y-2 text-xs hover:border-theme transition shadow-xs cursor-pointer">
              <div class="flex items-center justify-between gap-1">
                <span class="font-bold text-stone-900 dark:text-white truncate text-xs" title="${safeSub}">${safeSub}</span>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" onclick="app.promptSetSubjectStudyHours('${subArg}')" class="font-mono font-black text-sm text-theme-main dark:text-theme-main hover:underline cursor-pointer" title="Editar cifra exacta manualmente">${formatHoursToHMin(displayedHrs)}</button>
                  <button type="button" onclick="app.openSubjectActionsMenu(event, '${subArg}')" oncontextmenu="app.openSubjectActionsMenu(event, '${subArg}'); return false;" class="w-5 h-5 rounded subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-[10px] transition shadow-xs" title="Más opciones">•••</button>
                </div>
              </div>
              <div class="flex items-center justify-between text-[10px] text-stone-500 dark:text-slate-400">
                <span>Semana: <strong class="text-stone-800 dark:text-slate-200 font-mono">${formatHoursToHMin(curWeekHrs)}</strong></span>
                <span>Histórico: <strong class="text-theme-positive dark:text-theme-positive font-mono">${formatHoursToHMin(curGlobalHrs)}</strong></span>
              </div>
              <div class="flex items-center justify-between gap-1 pt-1.5 border-t border-stone-200/60 dark:border-slate-800/80">
                <div class="flex items-center gap-1">
                  <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', -1.0)" class="px-1.5 py-0.5 rounded subpanel-bg border hover:border-theme-negative text-theme-negative dark:text-theme-negative font-mono font-bold text-[10px] transition" title="Restar 1 hora a esta semana">-1h</button>
                  <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', -0.5)" class="px-1.5 py-0.5 rounded subpanel-bg border hover:border-theme-negative text-theme-negative dark:text-theme-negative font-mono font-bold text-[10px] transition" title="Restar 0.5 horas a esta semana">-0.5h</button>
                </div>
                <button type="button" onclick="app.promptSetSubjectStudyHours('${subArg}')" class="px-1.5 py-0.5 rounded subpanel-bg border hover:border-theme text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white font-mono text-[10px] transition" title="Editar cifra exacta manualmente">
                  <svg class="w-3 h-3 inline-block" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <div class="flex items-center gap-1">
                  <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', 0.5)" class="px-1.5 py-0.5 rounded subpanel-bg border hover:border-theme-positive text-theme-positive dark:text-theme-positive font-mono font-bold text-[10px] transition" title="Sumar 0.5 horas a esta semana">+0.5h</button>
                  <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', 1.0)" class="px-1.5 py-0.5 rounded subpanel-bg border hover:border-theme-positive text-theme-positive dark:text-theme-positive font-mono font-bold text-[10px] transition" title="Sumar 1 hora a esta semana">+1h</button>
                </div>
              </div>
            </div>
          `;
        }).join('');

        grid.innerHTML = cardsHtml;
        if (badge) badge.textContent = formatHoursToHMin(scopeTotal);
      }

      function renderTab4CustomHabits(isWeek) {
        const grid = document.getElementById('tab4CustomHabitsGrid');
        const section = document.getElementById('tab4CustomHabitsSection');
        if (!grid || !section) return;

        const activeHabits = (state.customHabits || []).filter(h => h.active !== false);
        if (activeHabits.length === 0) {
          section.classList.add('hidden');
          return;
        }
        section.classList.remove('hidden');

        const curW = getActiveWeek();
        const curMetrics = calculateWeekMetrics(curW);
        const allWeeks = Object.values(state.weeks || {});

        grid.innerHTML = activeHabits.map(h => {
          const stats = curMetrics.customHabitsStats?.[h.id] || {};
          const curPct = curMetrics.customHabitsPct?.[h.id] || 0;
          const color = getScoreColor(curPct);

          let curDesc = '';
          let histDesc = '';

          if (h.type === 'max_limit') {
            const raw = (curW.customHabitsData?.[h.id] || []).filter(v => v !== null && !isNaN(v)).map(Number);
            const avg = raw.length ? (raw.reduce((a, b) => a + b, 0) / raw.length).toFixed(1) : '0';
            curDesc = `Media sem: ${avg} / máx ${h.targetDaily}${h.unit || 'h'}`;

            // Histórico
            let histSum = 0, histDays = 0;
            allWeeks.forEach(w => {
              const vals = (w.customHabitsData?.[h.id] || []).filter(v => v !== null && !isNaN(v)).map(Number);
              vals.forEach(v => { histSum += v; histDays++; });
            });
            const histAvg = histDays ? (histSum / histDays).toFixed(1) : '0';
            histDesc = `Media histórica: ${histAvg}${h.unit || 'h'}/d`;
          } else if (h.type === 'min_accum') {
            const sum = (curW.customHabitsData?.[h.id] || []).reduce((acc, v) => acc + (Number(v) || 0), 0);
            curDesc = `${sum.toFixed(1)} / ${h.targetWeekly} ${h.unit || ''}`;

            let histSum = 0;
            allWeeks.forEach(w => {
              (w.customHabitsData?.[h.id] || []).forEach(v => { histSum += (Number(v) || 0); });
            });
            histDesc = `Acumulado total: ${histSum.toFixed(1)} ${h.unit || ''}`;
          } else if (h.type === 'binary_check') {
            const rawDays = curW.customHabitsData?.[h.id] || [];
            const daysDone = rawDays.reduce((acc, v, idx) => acc + getHabitDayCompletionRatio(h, v, idx), 0);
            const formattedDaysDone = Number.isInteger(daysDone) ? daysDone : daysDone.toFixed(1);
            curDesc = `${formattedDaysDone} / ${h.targetWeeklyDays || 7} días`;

            let histChecks = 0;
            allWeeks.forEach(w => {
              const wDays = w.customHabitsData?.[h.id] || [];
              histChecks += wDays.reduce((acc, v, idx) => acc + getHabitDayCompletionRatio(h, v, idx), 0);
            });
            const formattedHist = Number.isInteger(histChecks) ? histChecks : histChecks.toFixed(1);
            histDesc = `Días totales cumplidos: ${formattedHist}`;
          } else if (h.type === 'target_range') {
            const c = Number(h.targetCenter) || 0;
            const mg = Number(h.targetMargin) || 0;
            const valid = (curW.customHabitsData?.[h.id] || []).filter(v => v !== null && !isNaN(v) && Number(v) >= (c - mg) && Number(v) <= (c + mg)).length;
            curDesc = `${valid} / ${h.targetWeeklyDays || 6} días en diana (${c} ± ${mg})`;

            let histValid = 0;
            allWeeks.forEach(w => {
              histValid += (w.customHabitsData?.[h.id] || []).filter(v => v !== null && !isNaN(v) && Number(v) >= (c - mg) && Number(v) <= (c + mg)).length;
            });
            histDesc = `Total días en diana: ${histValid}`;
          }

          return `
            <div class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 space-y-2 text-xs hover:border-theme transition shadow-xs flex flex-col justify-between">
              <div class="space-y-1">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-bold text-stone-900 dark:text-white truncate flex items-center gap-1.5" title="${escapeHtml(h.name)}">
                    <span class="w-5 h-5 rounded subpanel-bg flex items-center justify-center text-theme-main shrink-0">
                      ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-3.5 h-3.5 text-theme-main')}
                    </span>
                    <span class="truncate">${escapeHtml(h.name)}</span>
                  </span>
                  <span style="color:${color}" class="font-mono font-black text-xs shrink-0">${Math.round(curPct)}%</span>
                </div>
                <div class="text-[10px] text-stone-500 dark:text-slate-400 font-mono">
                  ${curDesc}
                </div>
              </div>
              <div class="pt-1.5 border-t border-stone-200/60 dark:border-slate-800/80 flex items-center justify-between">
                <span class="text-[9px] text-stone-400 dark:text-slate-400 font-mono truncate">${histDesc}</span>
                <button type="button" onclick="app.setEvolMetric('habit_${h.id}')" class="px-2 py-0.5 rounded subpanel-bg border hover:border-theme text-[9.5px] font-bold text-theme-main transition shrink-0" title="Ver gráfica de evolución">Evolución</button>
              </div>
            </div>
          `;
        }).join('');
      }

      function renderSubjectStudyStatsModal() {
        const container = document.getElementById('modalStudySubjectsList');
        if (!container) return;

        const subjects = getAllRegisteredSubjects();
        const w = getActiveWeek();
        const allWeeks = Object.values(state.weeks || {});

        let weekTotal = 0;
        let globalTotal = 0;

        const cardsHtml = subjects.map(sub => {
          const curWeekHrs = (w && w.studyBySubject) ? (Number(w.studyBySubject[sub]) || 0) : 0;
          const curGlobalHrs = allWeeks.reduce((acc, wk) => acc + ((wk && wk.studyBySubject) ? (Number(wk.studyBySubject[sub]) || 0) : 0), 0);
          weekTotal += curWeekHrs;
          globalTotal += curGlobalHrs;

          const safeSub = escapeHtml(sub);
          const subArg = sub.replace(/'/g, "\\'");

          return `
            <div class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 shadow-xs">
              <div class="min-w-0 flex-1">
                <div class="font-bold text-stone-900 dark:text-white text-xs truncate">${safeSub}</div>
                <div class="flex items-center gap-3 text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">
                  <span>Semana: <strong class="text-theme-main dark:text-theme-main font-mono font-bold">${formatHoursToHMin(curWeekHrs)}</strong></span>
                  <span>Histórico: <strong class="text-theme-main font-mono font-bold">${formatHoursToHMin(curGlobalHrs)}</strong></span>
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', -1.0)" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme-accent text-theme-accent font-mono font-bold text-xs transition" title="Restar 1 hora">-1h</button>
                <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', -0.5)" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme-accent text-theme-accent font-mono font-bold text-xs transition" title="Restar 0.5 horas">-30m</button>
                <div class="flex items-center gap-1 mx-1">
                  <input type="number" step="0.5" min="0" value="${curWeekHrs.toFixed(1)}" onchange="app.setSubjectStudyHours('${subArg}', this.value)" class="w-16 input-bg border rounded-lg py-1 px-1.5 text-center font-mono font-bold text-xs outline-none focus:border-theme" title="Editar directamente horas de esta semana" />
                  <span class="text-stone-400 text-xs">h</span>
                </div>
                <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', 0.5)" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme text-theme-main font-mono font-bold text-xs transition" title="Sumar 0.5 horas">+30m</button>
                <button type="button" onclick="app.adjustSubjectStudyHours('${subArg}', 1.0)" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme text-theme-main font-mono font-bold text-xs transition" title="Sumar 1 hora">+1h</button>
              </div>
            </div>
          `;
        }).join('');

        container.innerHTML = cardsHtml;
        const elW = document.getElementById('modalStudyWeekTotal');
        if (elW) elW.textContent = formatHoursToHMin(weekTotal);
        const elG = document.getElementById('modalStudyGlobalTotal');
        if (elG) elG.textContent = formatHoursToHMin(globalTotal);
      }

      function renderKpi1BlocksModal() {
        const w = getActiveWeek();
        if (!w) return;
        const m = calculateWeekMetrics(w);
        const streaks = calculateStreaks(w.weekNum);
        const g = w.goals || {};

        const gymReal = w.days.reduce((acc, d) => acc + (d.gym.sessions || 0), 0);
        const gymGoal = Math.max(1, g.gymSessions || 4);

        const runKmReal = w.days.reduce((acc, d) => {
          if (d.run.sessions <= 0) return acc;
          const km1 = Number(d.run.s1?.km) || 0;
          const km2 = d.run.sessions > 1 ? (Number(d.run.s2?.km) || 0) : 0;
          const dayKm = (km1 + km2 > 0) ? (km1 + km2) : (Number(d.run.km) || 0);
          return acc + dayKm;
        }, 0);
        const runKmGoal = Math.max(1, g.runKm || 15);

        const studyReal = w.studyRealHours.reduce((acc, h) => acc + (Number(h) || 0), 0);
        const studyPlan = (w.studyHoursPlan || []).reduce((a, b) => a + Number(b), 0) || 15;

        const attPct = Math.round(m.attPct);
        const attTarget = w.goals.academic?.attMinPercent || 85;

        let nutriPoints = 0;
        w.days.forEach(d => {
          if (d.nutritionScore !== undefined && d.nutritionScore !== null) nutriPoints += Number(d.nutritionScore) || 0;
          else if (d.nutrition === 'success') nutriPoints += 1;
        });
        const nutriSuccess = Math.round(nutriPoints * 10) / 10;
        const nutriGoal = Math.max(1, g.nutri?.minDays || 6);

        const budgetLimit = Number(w.budgetLimit) || 60;
        const spent = m.spent;

        const enabled = getWeekEnabledModules(w);
        const activeHabits = (state?.customHabits || []).filter(h => h.active !== false);

        const allPillars = [];
        if (enabled.gym) {
          allPillars.push({
            id: 'gym',
            name: 'Gimnasio',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12"/></svg>',
            current: `${gymReal} ses`,
            target: `${gymGoal} ses`,
            pct: m.gymPct,
            isMet: m.gymPct >= 100,
            actionLabel: 'Ver Registro',
            actionFn: "app.switchTab(1); app.closeModal('modalKpi1Blocks');"
          });
        }
        if (enabled.run) {
          allPillars.push({
            id: 'run',
            name: 'Carrera',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
            current: `${runKmReal.toFixed(1)} km`,
            target: `${runKmGoal.toFixed(1)} km`,
            pct: m.runPct,
            isMet: m.runPct >= 100,
            actionLabel: 'Ver Registro',
            actionFn: "app.switchTab(1); app.closeModal('modalKpi1Blocks');"
          });
        }
        if (enabled.study) {
          allPillars.push({
            id: 'study',
            name: 'Estudio',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
            current: formatHoursToHMin(studyReal),
            target: formatHoursToHMin(studyPlan),
            pct: m.studyPct,
            isMet: m.studyPct >= 100,
            actionLabel: 'Ver Asignaturas',
            actionFn: "app.closeModal('modalKpi1Blocks'); app.openSubjectStudyStatsModal();"
          });
        }
        if (enabled.academic) {
          allPillars.push({
            id: 'att',
            name: 'Asistencia Clases',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"/></svg>',
            current: `${attPct}%`,
            target: `Min ${attTarget}%`,
            pct: m.attPct,
            isMet: m.attPct >= attTarget,
            actionLabel: 'Auditar Asistencia',
            actionFn: "app.closeModal('modalKpi1Blocks'); app.openKpi3AttendanceModal();"
          });
        }
        if (enabled.nutri) {
          allPillars.push({
            id: 'nutri',
            name: 'Nutrición / Dieta',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a9 9 0 0 1 9 9v1H3v-1a9 9 0 0 1 9-9z"/><path d="M3 16h18a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/></svg>',
            current: `${nutriSuccess} d`,
            target: `${nutriGoal} d`,
            pct: m.nutriPct,
            isMet: m.nutriPct >= 100,
            actionLabel: 'Ver Dieta',
            actionFn: "app.switchTab(1); app.closeModal('modalKpi1Blocks');"
          });
        }
        if (enabled.budget) {
          allPillars.push({
            id: 'fin',
            name: 'Tope Financiero',
            iconSvg: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
            current: `${spent.toFixed(2)} €`,
            target: `Tope ${budgetLimit.toFixed(2)} €`,
            pct: m.finPct,
            isMet: m.finPct >= 100,
            actionLabel: 'Ver Finanzas',
            actionFn: "app.closeModal('modalKpi1Blocks'); app.openKpi4BudgetModal();"
          });
        }

        activeHabits.forEach(h => {
          const stats = m.customHabitsStats?.[h.id] || {};
          const p = m.customHabitsPct?.[h.id] || 0;
          let currentStr = '-';
          let targetStr = '-';
          if (h.type === 'max_limit') {
            currentStr = `${stats.sum || 0} ${h.unit || ''}`;
            targetStr = `Máx ${stats.target || h.targetWeekly || 7} ${h.unit || ''}`;
          } else if (h.type === 'min_accum') {
            currentStr = `${stats.sum || 0} ${h.unit || ''}`;
            targetStr = `Min ${stats.target || h.targetWeekly || 10} ${h.unit || ''}`;
          } else if (h.type === 'binary_check') {
            currentStr = `${stats.count || 0} d`;
            targetStr = `Min ${stats.targetDays || h.targetWeeklyDays || 7} d`;
          } else if (h.type === 'target_range') {
            currentStr = `${stats.validDays || 0} d`;
            targetStr = `${h.targetCenter}±${h.targetMargin} (${stats.targetDays || 6}d)`;
          }

          allPillars.push({
            id: h.id,
            name: h.name,
            iconSvg: `<span class="w-6 h-6 rounded flex items-center justify-center text-theme-main shrink-0">${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-4 h-4 text-theme-main')}</span>`,
            current: currentStr,
            target: targetStr,
            pct: p,
            isMet: stats.isMet !== undefined ? stats.isMet : (p >= 100),
            actionLabel: 'Ver Hábito',
            actionFn: "app.switchTab(1); app.closeModal('modalKpi1Blocks');"
          });
        });

        const pillars = allPillars;
        const blocksMet = pillars.filter(p => p.isMet).length;
        const summaryEl = document.getElementById('modalKpi1BlocksSummary');
        if (summaryEl) summaryEl.textContent = `${blocksMet} / ${pillars.length}`;
        const scoreEl = document.getElementById('modalKpi1ScoreSummary');
        if (scoreEl) scoreEl.textContent = `${m.score} / 100`;
        const streakEl = document.getElementById('modalKpi1StreakText') || document.getElementById('modalKpi1StreakSummary');
        if (streakEl) streakEl.textContent = `${streaks.score || 0} sem`;

        const list = document.getElementById('modalKpi1PillarsList');
        if (!list) return;

        list.innerHTML = pillars.map(p => {
          const color = getScoreColor(p.pct);
          const barWidth = Math.min(100, Math.max(0, p.pct));
          const badgeStatus = p.isMet
            ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-theme-positive-soft text-theme-positive dark:text-theme-positive border border-theme-positive"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg><span>Cumplido</span></span>'
            : (p.pct >= 50
              ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-theme-warning-soft text-theme-warning dark:text-theme-warning border border-theme-warning"><span class="w-1.5 h-1.5 rounded-full bg-theme-warning-soft"></span><span>En progreso</span></span>'
              : '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-theme-negative-soft text-theme-negative dark:text-theme-negative border border-theme-negative"><span class="w-1.5 h-1.5 rounded-full bg-theme-negative-soft"></span><span>Pendiente</span></span>');

          return `
            <div class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 space-y-2 hover:border-stone-400 dark:hover:border-slate-700 transition shadow-xs">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <div class="w-7 h-7 rounded-lg bg-theme-soft border border-theme flex items-center justify-center shrink-0">${p.iconSvg}</div>
                  <div>
                    <span class="font-bold text-stone-900 dark:text-white text-xs">${p.name}</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400 block">${p.current} / <strong class="text-stone-700 dark:text-slate-300 font-mono">${p.target}</strong></span>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  ${badgeStatus}
                  <button type="button" onclick="${p.actionFn}" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme text-stone-700 dark:text-slate-200 hover:text-theme-main font-bold text-[10px] transition shrink-0">
                    ${p.actionLabel}
                  </button>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <div class="flex-1 h-2 rounded-full bg-stone-300 dark:bg-slate-950 overflow-hidden border border-stone-300 dark:border-slate-800">
                  <div style="width:${barWidth}%; background-color:${color};" class="h-full rounded-full transition-all duration-300"></div>
                </div>
                <span class="font-mono font-bold text-[10px] text-stone-600 dark:text-slate-400 shrink-0 w-10 text-right">${Math.round(p.pct)}%</span>
              </div>
            </div>
          `;
        }).join('');
      }

      function renderKpi3AttendanceModal() {
        const w = getActiveWeek();
        if (!w) return;
        const m = calculateWeekMetrics(w);

        let pCount = 0, hCount = 0, aCount = 0, pendCount = 0;
        w.days.forEach(d => {
          (d.attendance || []).forEach(c => {
            if (c.status === 'present') pCount++;
            else if (c.status === 'holiday') hCount++;
            else if (c.status === 'absent') aCount++;
            else pendCount++;
          });
        });
        const totalSessions = pCount + hCount + aCount + pendCount || 1;
        const globalPct = Math.round(m.attPct);

        const pctEl = document.getElementById('modalKpi3GlobalPct');
        if (pctEl) pctEl.textContent = `${globalPct}%`;

        const badgeEl = document.getElementById('modalKpi3TargetBadge');
        if (badgeEl) {
          if (globalPct >= 85) {
            badgeEl.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-theme-positive-soft text-theme-positive dark:text-theme-positive border border-theme-positive flex items-center gap-1';
            badgeEl.innerHTML = '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> En objetivo (≥ 85%)';
          } else {
            badgeEl.className = 'text-[10px] px-2 py-0.5 rounded font-bold bg-theme-negative-soft text-theme-negative dark:text-theme-negative border border-theme-negative flex items-center gap-1';
            badgeEl.innerHTML = '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> Bajo mínimo (< 85%)';
          }
        }

        const countsEl = document.getElementById('modalKpi3CountsDetailed');
        if (countsEl) {
          countsEl.innerHTML = `
            <span class="text-theme-positive font-bold flex items-center gap-1" title="Asistidas"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> ${pCount}</span>
            <span class="text-theme-warning font-bold flex items-center gap-1" title="Festivos"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg> ${hCount}</span>
            <span class="text-theme-negative font-bold flex items-center gap-1" title="Faltas"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> ${aCount}</span>
            <span class="text-slate-400 flex items-center gap-1" title="Pendientes"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg> ${pendCount}</span>
          `;
        }

        const barEl = document.getElementById('modalKpi3GlobalBar');
        if (barEl) {
          barEl.innerHTML = `
            <div style="width:${(pCount/totalSessions)*100}%" class="bg-theme-positive-soft h-full"></div>
            <div style="width:${(hCount/totalSessions)*100}%" class="bg-theme-warning-soft h-full"></div>
            <div style="width:${(aCount/totalSessions)*100}%" class="bg-theme-negative-soft h-full"></div>
            <div style="width:${(pendCount/totalSessions)*100}%" class="bg-slate-700 h-full"></div>
          `;
        }

        const subjectsList = document.getElementById('modalKpi3SubjectsList');
        if (!subjectsList) return;

        const subjectsSet = new Set();
        if (state.scheduleTemplate) {
          state.scheduleTemplate.forEach(day => {
            (day || []).forEach(c => { if (c && c.subject) subjectsSet.add(c.subject); });
          });
        }
        if (state.subjectRules) {
          Object.keys(state.subjectRules).forEach(s => { if (s) subjectsSet.add(s); });
        }
        w.days.forEach(d => {
          (d.attendance || []).forEach(c => { if (c && c.subject) subjectsSet.add(c.subject); });
        });

        const subjects = Array.from(subjectsSet).filter(s => s && s !== 'Estudio General');

        if (subjects.length === 0) {
          subjectsList.innerHTML = `
            <div class="p-4 rounded-xl subpanel-bg border text-center text-stone-400 text-xs">
              No hay asignaturas registradas en el horario lectivo. Puedes añadir asignaturas desde el botón inferior.
            </div>
          `;
          return;
        }

        subjectsList.innerHTML = subjects.map(sub => {
          const cushionInfo = calculateSubjectCushion(sub);
          const safeSub = escapeHtml(sub);

          let weekPresent = 0, weekAbsent = 0, weekHoliday = 0;
          w.days.forEach(d => {
            (d.attendance || []).forEach(c => {
              if (c.subject === sub) {
                if (c.status === 'present') weekPresent++;
                else if (c.status === 'absent') weekAbsent++;
                else if (c.status === 'holiday') weekHoliday++;
              }
            });
          });

          const c = cushionInfo.cushion;
          let badgeClass = '';
          let badgeText = '';
          if (c > 2) {
            badgeClass = 'bg-theme-positive-soft text-theme-positive dark:text-theme-positive border-theme-positive';
            badgeText = `${c} faltas de margen`;
          } else if (c > 0) {
            badgeClass = 'bg-theme-warning-soft text-theme-warning dark:text-theme-warning border-theme-warning';
            badgeText = `¡Solo ${c} falta${c > 1 ? 's' : ''}!`;
          } else {
            badgeClass = 'bg-theme-negative-soft text-theme-negative dark:text-theme-negative border-theme-negative';
            badgeText = `Sin margen (${c} restantes)`;
          }

          const ruleDesc = cushionInfo.rule.ruleType === 'fixed'
            ? `Máx. ${cushionInfo.rule.fixedMaxFails} faltas fijas`
            : `Mínimo ${cushionInfo.rule.minPercent}% asistencia`;

          return `
            <div class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 shadow-xs hover:border-orange-500/50 transition">
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="font-bold text-stone-900 dark:text-white text-xs truncate">${safeSub}</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}">${badgeText}</span>
                </div>
                <div class="flex flex-wrap items-center gap-3 text-[10px] text-stone-500 dark:text-slate-400 mt-1 font-mono">
                  <span>Cuatrimestre: <strong>${cushionInfo.absentTotal} / ${cushionInfo.maxAllowed}</strong> faltas</span>
                  <span>Esta semana: <strong class="text-theme-positive">${weekPresent} pres</strong>, <strong class="text-theme-negative">${weekAbsent} faltas</strong></span>
                  <span class="text-stone-400 italic font-sans">(${ruleDesc})</span>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }

      function renderKpi4BudgetModal() {
        const w = getActiveWeek();
        if (!w) return;
        const m = calculateWeekMetrics(w);
        const todayDayIndex = (new Date().getDay() + 6) % 7;

        const budgetLimit = Number(w.budgetLimit) || 60;
        const spent = m.spent;
        const avail = Math.max(0, budgetLimit - spent);
        const spendPct = budgetLimit > 0 ? (spent / budgetLimit) * 100 : 0;

        const remainingDays = Math.max(1, 7 - todayDayIndex);
        const dailyPacing = (avail / remainingDays).toFixed(1);

        const projected = (spent / (todayDayIndex + 1)) * 7;

        const limitEl = document.getElementById('modalKpi4BudgetLimit');
        if (limitEl) limitEl.textContent = `${budgetLimit.toFixed(2)} €`;

        const spentEl = document.getElementById('modalKpi4Spent');
        if (spentEl) spentEl.textContent = `${spent.toFixed(2)} €`;

        const availEl = document.getElementById('modalKpi4Avail');
        if (availEl) {
          availEl.textContent = `${avail.toFixed(2)} €`;
          availEl.className = avail > 0 ? 'text-theme-main font-mono text-base font-extrabold' : 'text-theme-accent font-mono text-base font-extrabold';
        }

        const pacingEl = document.getElementById('modalKpi4Pacing');
        if (pacingEl) pacingEl.textContent = `~${dailyPacing}€/d`;

        const spentPctEl = document.getElementById('modalKpi4SpentPct');
        if (spentPctEl) {
          const exclInfo = m.spentExcluded > 0 ? ` · Puntuales fuera límite: +${m.spentExcluded.toFixed(2)} €` : '';
          spentPctEl.textContent = `Consumo en límite: ${spendPct.toFixed(1)}%${exclInfo}`;
        }

        const projEl = document.getElementById('modalKpi4Projected');
        if (projEl) {
          projEl.textContent = `Proyección fin de semana: ~${projected.toFixed(0)}€ ${projected > budgetLimit ? '(Alerta Exceso)' : '(Dentro de límite)'}`;
          projEl.className = projected > budgetLimit ? 'text-theme-accent font-semibold' : 'text-theme-main font-semibold';
        }

        const thermoBar = document.getElementById('modalKpi4ThermoBar');
        if (thermoBar) {
          thermoBar.style.width = `${Math.min(100, spendPct)}%`;
          if (spendPct > 100) thermoBar.className = 'h-full bg-theme-negative-soft transition-all duration-300';
          else if (spendPct >= 80) thermoBar.className = 'h-full bg-theme-warning-soft transition-all duration-300';
          else thermoBar.className = 'h-full bg-theme-positive-soft transition-all duration-300';
        }

        const catMap = {};
        (w.expenses || []).forEach(e => {
          const cat = e.category || 'Otros';
          const amt = Number(e.amount) || 0;
          catMap[cat] = (catMap[cat] || 0) + amt;
        });

        const catList = document.getElementById('modalKpi4CategoriesList');
        if (!catList) return;

        // Agrupación mensual de gastos históricos de todas las semanas
        const monthNames = [
          'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
          'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];
        const monthlyGroups = {};

        Object.values(state.weeks || {}).forEach(wk => {
          const wkDateRange = getWeekDateRange(wk.weekNum);
          (wk.expenses || []).forEach(e => {
            let itemDate = null;
            if (e.date) {
              itemDate = new Date(e.date + 'T00:00:00');
            } else if (wkDateRange && wkDateRange.start) {
              const dOffset = Number(e.dayIndex) || 0;
              itemDate = new Date(wkDateRange.start.getTime() + dOffset * 86400000);
            }
            const monthKey = itemDate && !isNaN(itemDate.getTime())
              ? `${itemDate.getFullYear()}-${String(itemDate.getMonth() + 1).padStart(2, '0')}`
              : 'Actual';
            const monthLabel = itemDate && !isNaN(itemDate.getTime())
              ? `${monthNames[itemDate.getMonth()]} ${itemDate.getFullYear()}`
              : 'Semana Actual';

            if (!monthlyGroups[monthKey]) {
              monthlyGroups[monthKey] = { label: monthLabel, total: 0, categories: {} };
            }

            const amt = Number(e.amount) || 0;
            const cat = e.category || 'Otros';
            monthlyGroups[monthKey].total += amt;
            monthlyGroups[monthKey].categories[cat] = (monthlyGroups[monthKey].categories[cat] || 0) + amt;
          });
        });

        const sortedMonths = Object.keys(monthlyGroups).sort().reverse();

        if (sortedMonths.length === 0) {
          catList.innerHTML = `
            <div class="p-4 rounded-xl subpanel-bg border text-center text-stone-400 text-xs">
              No hay movimientos de gastos registrados en el historial.
            </div>
          `;
          return;
        }

        catList.innerHTML = sortedMonths.map(mKey => {
          const grp = monthlyGroups[mKey];
          const sortedCats = Object.entries(grp.categories).sort((a, b) => b[1] - a[1]);
          return `
            <div class="p-3 rounded-xl subpanel-bg border border-stone-200/80 dark:border-slate-800/80 space-y-2 shadow-xs">
              <div class="flex items-center justify-between border-b pb-1.5 border-stone-200/60 dark:border-slate-800/80">
                <div class="flex items-center gap-1.5">
                  <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span class="font-bold text-stone-900 dark:text-white text-xs">${grp.label}</span>
                </div>
                <div class="flex items-center gap-1">
                  <span class="text-[10px] text-stone-500 dark:text-slate-400">Total Mes:</span>
                  <strong class="font-mono font-black text-theme-accent text-xs">${grp.total.toFixed(2)} €</strong>
                </div>
              </div>
              <div class="space-y-1.5 pt-0.5">
                ${sortedCats.map(([cat, amt]) => {
                  const pct = grp.total > 0 ? (amt / grp.total) * 100 : 0;
                  const cleanName = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(cat) : cat.replace(/^[^\s]+\s*/, '');
                  const catSvg = (typeof renderCategoryIcon === 'function') ? renderCategoryIcon(cat, 'w-3 h-3 text-theme-main') : '';
                  return `
                    <div class="space-y-0.5">
                      <div class="flex items-center justify-between text-[11px]">
                        <span class="text-stone-700 dark:text-slate-300 truncate flex items-center gap-1.5">
                          ${catSvg}
                          <span>${escapeHtml(cleanName || cat)}</span>
                        </span>
                        <span class="font-mono font-bold text-stone-800 dark:text-slate-200">${amt.toFixed(2)} € <span class="text-[9px] text-stone-400 font-normal">(${pct.toFixed(0)}%)</span></span>
                      </div>
                      <div class="h-1.5 w-full rounded-full bg-stone-300 dark:bg-slate-950 overflow-hidden border border-stone-300 dark:border-slate-800">
                        <div style="width:${pct}%" class="h-full bg-theme-main rounded-full"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        }).join('');
      }

      // RENDER PESTAÑA 4: ESTADÍSTICAS Y LAB
      function renderTab4() {
        const activeScope = state.labScope || state.ui?.labScope || 'week';
        const isWeek = activeScope === 'week';
        const labWeekBtn = document.getElementById('labScopeWeekBtn');
        if (labWeekBtn) {
          labWeekBtn.className = isWeek ? 'px-3 py-1 rounded-lg bg-theme-main text-white font-bold shadow-xs' : 'px-3 py-1 rounded-lg text-slate-400 hover:text-white transition';
        }
        const labHistBtn = document.getElementById('labScopeHistBtn');
        if (labHistBtn) {
          labHistBtn.className = !isWeek ? 'px-3 py-1 rounded-lg bg-theme-main text-white font-bold shadow-xs' : 'px-3 py-1 rounded-lg text-slate-400 hover:text-white transition';
        }

        // Sincronizar todos los selectores de alcance en cabeceras de tarjetas
        document.querySelectorAll('.lab-scope-week-btn').forEach(btn => {
          btn.className = 'lab-scope-week-btn px-2 py-0.5 rounded transition font-mono font-bold text-[10px] ' + (isWeek ? 'bg-theme-main text-white shadow-xs' : 'text-stone-500 hover:text-stone-900 dark:hover:text-white');
        });
        document.querySelectorAll('.lab-scope-hist-btn').forEach(btn => {
          btn.className = 'lab-scope-hist-btn px-2 py-0.5 rounded transition font-mono font-bold text-[10px] ' + (!isWeek ? 'bg-theme-main text-white shadow-xs' : 'text-stone-500 hover:text-stone-900 dark:hover:text-white');
        });

        // Siluetas Anatómicas Detalladas
        const anatomyBox = document.getElementById('anatomySvgContainer');
        if (anatomyBox) {
          anatomyBox.innerHTML = renderSvgAnatomy();
        }

        // Estadísticas y Registro de Estudio por Asignatura
        renderTab4StudySubjects(isWeek);

        // Rendimiento y Analítica de Hábitos Personalizados
        renderTab4CustomHabits(isWeek);

        // Conteo Sistemas Running (En histórico: ventana rodante de 4 semanas con promedio semanal)
        const allSortedWeeks = Object.values(state.weeks || {}).filter(Boolean).sort((a, b) => a.weekNum - b.weekNum);
        const weeksToScan = isWeek ? [getActiveWeek()] : (allSortedWeeks.length > 0 ? allSortedWeeks.slice(-4) : [getActiveWeek()]);
        const weeksCount = Math.max(1, weeksToScan.length);
        let seriesCount = 0, rodajeCount = 0, tiradaCount = 0, totalKm = 0;
        weeksToScan.forEach(w => {
          if (!w) return;
          w.days.forEach((d, dIdx) => {
            if (d.run && d.run.sessions > 0) {
              const checkRun = (sess) => {
                if (!sess) return;
                const type = (sess.type || '').toLowerCase();
                if (type.includes('series') || type.includes('cross')) seriesCount++;
                else if (type.includes('rodaje') || type.includes('recuperación')) rodajeCount++;
                else if (type.includes('tirada')) tiradaCount++;
                else if (type.includes('otro')) {
                  const sys = sess.customSystem || 'series';
                  if (sys === 'series') seriesCount++;
                  else if (sys === 'rodaje') rodajeCount++;
                  else if (sys === 'tirada') tiradaCount++;
                }
              };
              checkRun(d.run.s1);
              if (d.run.sessions >= 2) checkRun(d.run.s2);
              totalKm += Number(d.run.km) || 0;
            }

            // Cardio dentro de sesión de gimnasio
            if (d.gym && d.gym.sessions > 0) {
              const checkGymCardio = (sess) => {
                if (!sess || !sess.cardio || !sess.cardio.enabled) return;
                const sys = sess.cardio.type || 'rodaje';
                if (sys === 'series') seriesCount++;
                else if (sys === 'rodaje') rodajeCount++;
                else if (sys === 'tirada') tiradaCount++;
                if (sess.cardio.km) {
                  totalKm += Number(sess.cardio.km) || 0;
                }
              };
              checkGymCardio(d.gym.s1);
              if (d.gym.sessions >= 2) checkGymCardio(d.gym.s2);
            }

            // Hábitos personalizados vinculados a sistemas fisiológicos de running
            (state.customHabits || []).forEach(h => {
              if (!h || !h.linkedRunSystem || h.linkedRunSystem === 'none') return;
              const dayVals = w.customHabitsData?.[h.id] || [];
              if (isCustomHabitDoneOnDay(h, dayVals[dIdx], dIdx)) {
                if (h.linkedRunSystem === 'series') seriesCount++;
                else if (h.linkedRunSystem === 'rodaje') rodajeCount++;
                else if (h.linkedRunSystem === 'tirada') tiradaCount++;
              }
            });
          });
        });

        // En histórico, promediar semanalmente para reflejar el perfil fisiológico real del mesociclo
        if (!isWeek) {
          seriesCount = Number((seriesCount / weeksCount).toFixed(1));
          rodajeCount = Number((rodajeCount / weeksCount).toFixed(1));
          tiradaCount = Number((tiradaCount / weeksCount).toFixed(1));
          totalKm = Number((totalKm / weeksCount).toFixed(1));
        }

        // Radar Chart Tri-Sistema
        const radarBox = document.getElementById('runningRadarSvgContainer');
        if (radarBox) {
          radarBox.innerHTML = renderTriSystemRadar(seriesCount, rodajeCount, tiradaCount, totalKm);
        }

        // Diagnóstico Fisiológico en vivo
        const diagBox = document.getElementById('runningDiagnosisBox');
        if (diagBox) {
          if (totalKm === 0) {
            diagBox.innerHTML = `<span class="text-slate-400">Sin sesiones de carrera en este periodo.</span>`;
          } else {
            let diagText = 'Balance aeróbico óptimo con base sólida.';
            let diagColor = 'text-theme-main';
            if (seriesCount > rodajeCount && seriesCount > 0) {
              diagText = 'Alta carga anaeróbica (VO2 Max). Se aconseja meter más rodaje suave para regenerar.';
              diagColor = 'text-theme-accent';
            } else if (tiradaCount > 0 && totalKm >= 20) {
              diagText = 'Excelente fondo muscular. Gran adaptación a esfuerzos prolongados.';
              diagColor = 'text-theme-main';
            }
            diagBox.innerHTML = `
              <div class="font-bold ${diagColor} flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5 ${diagColor} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  ${seriesCount > rodajeCount && seriesCount > 0 ? '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>' : '<polyline points="20 6 9 17 4 12"/>'}
                </svg>
                <span>${diagText}</span>
              </div>
              <div class="text-[10px] text-stone-500 dark:text-slate-400 font-mono">${seriesCount} ses. series • ${rodajeCount} rodajes • ${tiradaCount} tiradas largas</div>
            `;
          }
        }

        // Pista de atletismo
        const curWk = getActiveWeek();
        const curMetrics = calculateWeekMetrics(curWk);
        const curKm = curMetrics.runKmReal;
        const goalKm = curWk.goals.runKm || 15;
        const trackBadge = document.getElementById('trackDistanceBadge');
        if (trackBadge) {
          trackBadge.textContent = `${curKm.toFixed(1)} / ${goalKm.toFixed(1)} km`;
        }
        const trackBox = document.getElementById('runningTrackSvgContainer');
        if (trackBox) {
          trackBox.innerHTML = renderSvgTrack(curKm, goalKm);
        }

        // Gráfico de Evolución
        const metric = state.ui.evolMetric || 'score';
        const baseMetrics = ['score', 'study', 'gym', 'km', 'spend', 'prot'];
        baseMetrics.forEach(m => {
          const btn = document.getElementById(`evolMetric${m.charAt(0).toUpperCase() + m.slice(1)}`);
          if (btn) {
            btn.className = m === metric ? 'px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs cursor-pointer' : 'px-2.5 py-1 rounded-lg text-stone-500 dark:text-slate-400 font-bold hover:text-stone-900 dark:hover:text-white transition cursor-pointer';
          }
        });

        // Botones dinámicos de hábitos en el selector de evolución
        const habitsEvolBox = document.getElementById('tab4HabitsEvolButtons');
        if (habitsEvolBox) {
          const activeHabits = (state.customHabits || []).filter(h => h.active !== false);
          habitsEvolBox.innerHTML = activeHabits.map(h => {
            const isSel = metric === `habit_${h.id}`;
            return `<button onclick="app.setEvolMetric('habit_${h.id}')" class="px-2 py-1 rounded-lg font-bold text-xs transition flex items-center gap-1.5 ${isSel ? 'bg-theme-main text-white shadow-xs' : 'text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'}"><span>${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-3 h-3')}</span><span class="truncate max-w-[80px]">${escapeHtml(h.name)}</span></button>`;
          }).join('');
        }

        const evolChartBox = document.getElementById('evolutionChartContainer');
        if (evolChartBox) {
          evolChartBox.innerHTML = renderEvolutionLineChart(metric);
        }

        // Heatmap
        const weeks = Object.values(state.weeks).sort((a, b) => a.weekNum - b.weekNum);
        const heatmapBox = document.getElementById('consistencyHeatmapGrid');
        if (heatmapBox) {
          heatmapBox.innerHTML = `
            <div class="grid grid-cols-${Math.min(12, Math.max(4, weeks.length))} gap-1.5 min-w-[320px]">
              ${weeks.map(wk => {
                const m = calculateWeekMetrics(wk);
                const color = getScoreColor(m.score);
                return `
                  <div class="p-2 rounded-xl subpanel-bg border text-center space-y-1">
                    <span class="text-[10px] font-bold text-slate-400">S${wk.weekNum}</span>
                    <div style="background-color: ${color}" class="w-full h-5 rounded-md flex items-center justify-center font-mono font-black text-[10px] text-white shadow-2xs">${m.score}</div>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }

        // Historial Editable (Líneas Editoriales Hairline con botón ↗)
        const histListBox = document.getElementById('historyWeeksList');
        if (histListBox) {
          histListBox.innerHTML = weeks.map(wk => {
            const m = calculateWeekMetrics(wk);
            return `
              <div class="hairline-row flex items-center justify-between text-xs py-2.5 px-1">
                <div class="flex items-center gap-3">
                  <span class="catalog-idx font-mono font-bold text-xs text-theme-accent">S${String(wk.weekNum).padStart(2, '0')}</span>
                  <div>
                    <span class="font-extrabold text-slate-100 dark:text-white">Semana #${wk.weekNum}</span>
                    <span class="text-[10px] text-stone-400 dark:text-slate-400 ml-2 font-mono">Score: <strong class="text-theme-main">${m.score}/100</strong> • Gasto: ${m.spent.toFixed(1)}€</span>
                  </div>
                </div>
                <button onclick="app.loadWeekForEditing(${wk.weekNum})" class="px-2.5 py-1 rounded-xl subpanel-bg border hover:border-theme font-semibold text-theme-main flex items-center gap-1.5 transition text-xs">
                  <span>Editar</span>
                  <span class="text-xs">↗</span>
                </button>
              </div>
            `;
          }).join('');
        }
      }

      
      function updateHeaderDailyProgress() {
        const w = getActiveWeek();
        if (!w) return;
        const todayIdx = (new Date().getDay() + 6) % 7;
        const day = (w.days && w.days[todayIdx]) || {};
        const enabled = getWeekEnabledModules(w);
        const activeHabits = (state.customHabits || []).filter(h => h.active !== false);
        const habitsData = w.customHabitsData || {};
        
        let totalTasks = 0;
        let doneTasks = 0;

        // 1. Pilares base de hoy (si están habilitados)
        if (enabled.gym) {
          totalTasks += 1;
          if (day.gym && day.gym.sessions > 0) doneTasks += 1;
        }
        if (enabled.run) {
          totalTasks += 1;
          if (day.run && day.run.km > 0) doneTasks += 1;
        }
        if (enabled.study) {
          const sPlan = Number((w.studyHoursPlan && w.studyHoursPlan[todayIdx]) || 0);
          const sReal = Number((w.studyRealHours && w.studyRealHours[todayIdx]) || 0);
          if (sPlan > 0) {
            totalTasks += 1;
            if (sReal >= sPlan) doneTasks += 1;
          }
        }
        if (enabled.nutri) {
          const nEval = evalNutritionStatus(day.nutritionKcal, w.goals?.nutri?.kcal, w.goals?.nutri?.phase);
          if (nEval) {
            totalTasks += 1;
            if (nEval.status === 'ok') doneTasks += 1;
          }
        }

        // 2. Hábitos personalizados de hoy
        activeHabits.forEach(h => {
          if (h.isReminderOnly) return; // Hábitos configurados como solo recordatorio no computan
          const activeDays = Array.isArray(h.activeDays) ? h.activeDays : [0, 1, 2, 3, 4, 5, 6];
          if (h.type === 'binary_check' && !activeDays.includes(todayIdx)) return;
          const val = (habitsData[h.id] || [])[todayIdx];
          const slots = Number(h.slotsCount) || 1;
          if (h.type === 'binary_check' && slots > 1) {
            totalTasks += slots;
            if (Array.isArray(val)) {
              doneTasks += val.filter(Boolean).length;
            } else if (val) {
              doneTasks += slots;
            }
          } else if (h.type === 'binary_check') {
            totalTasks += 1;
            if (val === true || val === 1 || val === 'true') doneTasks += 1;
          } else if (h.type === 'max_limit') {
            totalTasks += 1;
            if (val !== null && val !== undefined && Number(val) <= Number(h.targetDaily)) doneTasks += 1;
          } else if (h.type === 'min_accum') {
            totalTasks += 1;
            if (val !== null && val !== undefined && Number(val) >= (Number(h.targetDaily) || 1)) doneTasks += 1;
          } else if (h.type === 'target_range') {
            totalTasks += 1;
            const c = Number(h.targetCenter) || 0, mg = Number(h.targetMargin) || 0;
            if (val !== null && val !== undefined && Number(val) >= (c - mg) && Number(val) <= (c + mg)) doneTasks += 1;
          }
        });

        const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
        const textEl = document.getElementById('headerDailyProgressText');
        const barEl = document.getElementById('headerDailyProgressBar');
        const pillEl = document.getElementById('headerDailyProgressPill');
        if (pillEl) pillEl.classList.toggle('hidden', totalTasks === 0);
        if (textEl) textEl.textContent = 'Hoy: ' + doneTasks + '/' + totalTasks + ' (' + pct + '%)';
        if (barEl) barEl.style.width = pct + '%';
      }

      function isWidgetMountedInUI(widgetId) {
        const el = document.getElementById(widgetId);
        if (!el) return false;
        const pool = document.getElementById('widgetsPool');
        if (pool && el.parentElement === pool) return false;
        return true;
      }

      let _pendingDomains = new Set();
      let _renderDomainsRaf = null;

      function executeRenderDomains(domainSet, applyLayout = true) {
        const hasAll = domainSet.has('all');
        const want = (d) => hasAll || domainSet.has(d);

        if (want('kpis')) {
          try { renderHeaderAndKPIs(); } catch (e) { console.error('Error in renderHeaderAndKPIs:', e); }
        }
        if (want('pomo')) {
          try { renderPomodoroUI(); } catch (e) { console.error('Error in renderPomodoroUI:', e); }
        }
        if (want('habits')) {
          if (isWidgetMountedInUI('todayFocusContainer')) {
            try { renderDailyHabits(); } catch (e) { console.error('Error in renderDailyHabits:', e); }
          }
        }
        if (want('lists') || want('calendar')) {
          if (want('lists') && isWidgetMountedInUI('interactiveListsPanel')) {
            try { renderListsTree(); } catch (e) { console.error('Error in renderListsTree:', e); }
          } else if (want('calendar') && isWidgetMountedInUI('notesMiniCalendarPanel')) {
            try { renderNotesMiniCalendar(); } catch (e) { console.error('Error in renderNotesMiniCalendar:', e); }
          }
        }
        if (want('finance')) {
          if (isWidgetMountedInUI('tab1RecentExpensesBar')) {
            try { renderQuickExpensesUI(); } catch (e) { console.error('Error in renderQuickExpensesUI:', e); }
          }
          try { renderDockExpenseUI(); } catch (e) { console.error('Error in renderDockExpenseUI:', e); }
          if (
            isWidgetMountedInUI('tab3BudgetConfigCard') ||
            isWidgetMountedInUI('tab3SavingsGoalsCard') ||
            isWidgetMountedInUI('tab3PiggyCard') ||
            isWidgetMountedInUI('tab3FixedExpensesCard') ||
            isWidgetMountedInUI('tab3ExpensesTableCard') ||
            isWidgetMountedInUI('tab3ExpenseChartsSection') ||
            isWidgetMountedInUI('tab3AntExpensesCard')
          ) {
            try { renderTab3(); } catch (e) { console.error('Error in renderTab3:', e); }
          }
        }
        if (want('goals')) {
          if (
            isWidgetMountedInUI('tab2ModularHabitsSection') ||
            isWidgetMountedInUI('tab2ScheduleSection') ||
            isWidgetMountedInUI('tab2AttendanceRulesSection')
          ) {
            try { renderTab2(); } catch (e) { console.error('Error in renderTab2:', e); }
          }
        }
        if (want('analytics')) {
          if (
            isWidgetMountedInUI('tab4StudyAuditSection') ||
            isWidgetMountedInUI('tab4CustomHabitsSection') ||
            isWidgetMountedInUI('tab4AnatomyCard') ||
            isWidgetMountedInUI('tab4RunningRadarCard') ||
            isWidgetMountedInUI('tab4EvolutionSection')
          ) {
            try { renderTab4(); } catch (e) { console.error('Error in renderTab4:', e); }
          }
        }

        // Renderizado reactivo de soporte para widgets anatómicos o de biometría montados
        const anatContainer = document.getElementById('anatomySvgContainer');
        if (anatContainer && isWidgetMountedInUI('tab4AnatomyCard') && (!anatContainer.innerHTML || anatContainer.children.length === 0)) {
          try { anatContainer.innerHTML = renderSvgAnatomy(); } catch (e) {}
        }
        const radarContainer = document.getElementById('runningRadarSvgContainer');
        if (radarContainer && isWidgetMountedInUI('tab4RunningRadarCard') && (!radarContainer.innerHTML || radarContainer.children.length === 0)) {
          try {
            const isWk = state.ui?.labScope === 'week';
            const allSorted = Object.values(state.weeks || {}).filter(Boolean).sort((a, b) => a.weekNum - b.weekNum);
            const weeksScan = isWk ? [getActiveWeek()] : (allSorted.length > 0 ? allSorted.slice(-4) : [getActiveWeek()]);
            const weeksCount = Math.max(1, weeksScan.length);
            let sCount = 0, rCount = 0, tCount = 0, kmTotal = 0;
            weeksScan.forEach(wk => {
              if (!wk) return;
              wk.days.forEach(d => {
                if (d.run && d.run.km > 0) {
                  kmTotal += d.run.km;
                  if (d.run.type === 'series') sCount++;
                  else if (d.run.type === 'rodaje') rCount++;
                  else if (d.run.type === 'tirada') tCount++;
                }
              });
            });
            if (!isWk) {
              sCount = Number((sCount / weeksCount).toFixed(1));
              rCount = Number((rCount / weeksCount).toFixed(1));
              tCount = Number((tCount / weeksCount).toFixed(1));
              kmTotal = Number((kmTotal / weeksCount).toFixed(1));
            }
            radarContainer.innerHTML = renderTriSystemRadar(sCount, rCount, tCount, kmTotal);
          } catch (e) {}
        }

        if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
          try { window.WidgetsRegistry.syncAllClones(); } catch (e) {}
        }
        if (applyLayout && window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
          try { window.GridEngine.applyGridLayout(); } catch (e) {}
        }
      }

      function renderDomains(domains = ['all'], opts = {}) {
        const list = Array.isArray(domains) ? domains : [domains];
        if (opts.immediate) {
          executeRenderDomains(new Set(list), opts.applyLayout !== false);
          return;
        }
        list.forEach(d => _pendingDomains.add(d));
        if (_renderDomainsRaf) return;
        _renderDomainsRaf = requestAnimationFrame(() => {
          _renderDomainsRaf = null;
          const batch = new Set(_pendingDomains);
          _pendingDomains.clear();
          executeRenderDomains(batch, true);
        });
      }

      function renderApp() {
        if (window.WorkspacesManager) {
          try {
            window.WorkspacesManager.ensureWorkspaces();
            window.WorkspacesManager.renderNavBar();
            window.WorkspacesManager.mountActiveWorkspace({ skipGridApply: true });
          } catch (e) { console.error('Error in WorkspacesManager:', e); }
        }
        try {
          if (window.GridEngine && typeof window.GridEngine.renderDockWidgets === 'function') {
            window.GridEngine.renderDockWidgets();
          }
        } catch (e) { console.warn('renderDockWidgets:', e); }

        executeRenderDomains(new Set(['all']), true);
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            try {
              if (window.GridEngine && window.GridEngine.applyGridLayout) {
                window.GridEngine.applyGridLayout();
              }
            } catch (_) {}
          });
        }
      }

      if (typeof window !== 'undefined') {
        window.renderApp = renderApp;
        window.renderDomains = renderDomains;
        window.renderDailyHabits = renderDailyHabits;
        window.renderTab2 = renderTab2;
        window.renderTab3 = renderTab3;
        window.renderTab4 = renderTab4;
      }

      // NOTIFICACIONES TOAST PLANAS Y DIRECTAS (CERO RECURSIÓN)
      function renderSystemToast(message, type = 'info', duration = 3000, options = {}) {
        const container = document.getElementById('toastContainer');
        if (!container) {
          console.log('[Toast ' + type + ']:', message);
          return;
        }
        const typeAlias = { emerald: 'success', indigo: 'info', blue: 'info', amber: 'warning' };
        const normType = typeAlias[type] || type || 'info';
        const icons = {
          info: '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
          success: '<svg class="w-4 h-4 shrink-0 text-theme-positive" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
          warning: '<svg class="w-4 h-4 shrink-0 text-theme-warning" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
          error: '<svg class="w-4 h-4 shrink-0 text-theme-negative" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
        };
        const borderColors = {
          info: 'border-theme bg-theme-soft text-theme-main shadow-xl border',
          success: 'border-theme-positive bg-theme-positive-soft text-theme-positive shadow-xl border',
          warning: 'border-theme-warning bg-theme-warning-soft text-theme-warning shadow-xl border',
          error: 'border-theme-negative bg-theme-negative-soft text-theme-negative shadow-xl border'
        };
        const icon = icons[normType] || icons.info;
        const styleClass = borderColors[normType] || borderColors.info;

        const toast = document.createElement('div');
        toast.className = `toast-card relative overflow-hidden p-3 pb-3.5 rounded-2xl border shadow-2xl backdrop-blur-md flex items-center gap-2.5 text-xs font-semibold transition-all duration-300 pointer-events-auto cursor-pointer transform translate-y-2 opacity-0 ${styleClass}`;
        const hasAction = options && typeof options.onAction === 'function' && options.actionLabel;
        toast.innerHTML = `<span class="shrink-0 flex items-center">${icon}</span><span class="flex-1 leading-snug">${message}</span>${hasAction ? `<button type="button" class="toast-action-btn px-2 py-0.5 rounded-lg bg-theme-main text-white text-[10px] font-bold shrink-0 hover:opacity-90 transition cursor-pointer">${escapeHtml(options.actionLabel)}</button>` : ''}<span class="toast-progress-bar" style="animation-duration: ${Math.max(500, duration)}ms;"></span>`;
        if (hasAction) {
          const actBtn = toast.querySelector('.toast-action-btn');
          if (actBtn) {
            actBtn.onclick = (ev) => {
              ev.stopPropagation();
              try { options.onAction(); } catch (_) {}
              toast.remove();
            };
          }
        }
        let dismissTimer = null;
        let remainingMs = Math.max(500, duration);
        let startTs = Date.now();
        const scheduleDismiss = (ms) => {
          if (dismissTimer) clearTimeout(dismissTimer);
          startTs = Date.now();
          dismissTimer = setTimeout(() => {
            if (toast.parentNode) {
              toast.classList.add('opacity-0', '-translate-y-2');
              setTimeout(() => toast.remove(), 250);
            }
          }, ms);
        };
        toast.onmouseenter = () => {
          if (dismissTimer) {
            clearTimeout(dismissTimer);
            dismissTimer = null;
            remainingMs = Math.max(400, remainingMs - (Date.now() - startTs));
          }
        };
        toast.onmouseleave = () => {
          scheduleDismiss(remainingMs);
        };
        toast.onclick = () => {
          if (dismissTimer) clearTimeout(dismissTimer);
          toast.classList.add('opacity-0', 'translate-y-2');
          setTimeout(() => toast.remove(), 250);
        };

        container.appendChild(toast);
        requestAnimationFrame(() => {
          toast.classList.remove('opacity-0', 'translate-y-2');
        });
        scheduleDismiss(remainingMs);
      }
      window.renderSystemToast = renderSystemToast;
      window.showToast = renderSystemToast;

      // APP ACCIONES Y MÉTODOS PÚBLICOS
      const app = {
        updateTodayDensityTier() {
          if (typeof updateTodayDensityTier === 'function') updateTodayDensityTier();
        },

        enterWidgetMode() {
          // Deprecated
        },

        exitWidgetMode() {
          const c = document.getElementById('miniWidgetContainer');
          if (c) c.remove();
          document.body.classList.remove('mode-mini-widget');
        },

        dismissBanner(bannerId) {
          if (!this.dismissedBannersInMemory) this.dismissedBannersInMemory = new Set();
          this.dismissedBannersInMemory.add(bannerId);
          if (state.ui && state.ui.dismissedBanners) {
            delete state.ui.dismissedBanners[bannerId];
          }
          try {
            sessionStorage.removeItem('dismissedBanner_' + bannerId);
          } catch (e) {}
          const el = document.getElementById(bannerId);
          if (el) el.classList.add('hidden');
          this.showToast('Aviso cerrado. Volverá a mostrarse al recargar si hay tareas pendientes.', 'info', 1600);
        },

        isBannerDismissed(bannerId) {
          return !!(this.dismissedBannersInMemory && this.dismissedBannersInMemory.has(bannerId));
        },

        showToast(message, type = 'info', duration = 3000, options = {}) {
          renderSystemToast(message, type, duration, options);
        },

        showConfirm({ title = '¿Estás seguro?', message = '', confirmText = 'Aceptar', cancelText = 'Cancelar', isDanger = false } = {}) {
          return new Promise((resolve) => {
            customConfirmResolve = resolve;
            const modal = document.getElementById('modalCustomConfirm');
            if (!modal) return resolve(false);

            document.getElementById('customConfirmTitle').textContent = title;
            document.getElementById('customConfirmMessage').textContent = message;

            const okBtn = document.getElementById('customConfirmOkBtn');
            const cancelBtn = document.getElementById('customConfirmCancelBtn');
            const iconBox = document.getElementById('customConfirmIconBox');

            okBtn.textContent = confirmText;
            cancelBtn.textContent = cancelText;

            if (isDanger) {
              okBtn.className = 'px-5 py-2 rounded-xl bg-theme-accent hover:bg-theme-accent font-bold text-white shadow-md border border-theme-accent/60 active:translate-y-0.5 transition';
              iconBox.className = 'w-10 h-10 rounded-xl bg-theme-negative-soft border border-theme-negative text-theme-negative flex items-center justify-center shrink-0';
              iconBox.innerHTML = '<svg class="w-5 h-5 text-theme-negative" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
            } else {
              okBtn.className = 'px-5 py-2 rounded-xl bg-theme-main hover:opacity-90 font-bold text-white shadow-md border border-theme/60 active:translate-y-0.5 transition';
              iconBox.className = 'w-10 h-10 rounded-xl bg-theme-soft border border-theme text-theme-main flex items-center justify-center shrink-0';
              iconBox.innerHTML = '<svg class="w-5 h-5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
            }

            const cleanup = () => {
              okBtn.onclick = null;
              cancelBtn.onclick = null;
              modal.onclick = null;
              modal.classList.add('hidden');
              modal.style.display = '';
              customConfirmResolve = null;
            };

            okBtn.onclick = () => { cleanup(); resolve(true); };
            cancelBtn.onclick = () => { cleanup(); resolve(false); };
            modal.onclick = (e) => { if (e.target === modal) { cleanup(); resolve(false); } };

            modal.classList.remove('hidden');
            modal.style.display = 'flex';
          });
        },

        showPrompt({ title = 'Introducir dato', message = '', defaultValue = '', placeholder = '', confirmText = 'Aceptar', cancelText = 'Cancelar' } = {}) {
          return new Promise((resolve) => {
            customPromptResolve = resolve;
            const modal = document.getElementById('modalCustomPrompt');
            if (!modal) return resolve(null);

            document.getElementById('customPromptTitle').textContent = title;
            document.getElementById('customPromptMessage').textContent = message;
            const input = document.getElementById('customPromptInput');
            input.value = defaultValue || '';
            input.placeholder = placeholder || '';

            const okBtn = document.getElementById('customPromptOkBtn');
            const cancelBtn = document.getElementById('customPromptCancelBtn');

            okBtn.textContent = confirmText;
            cancelBtn.textContent = cancelText;

            const cleanup = () => {
              okBtn.onclick = null;
              cancelBtn.onclick = null;
              input.onkeydown = null;
              modal.onclick = null;
              modal.classList.add('hidden');
              modal.style.display = '';
              customPromptResolve = null;
            };

            const doConfirm = () => {
              const val = input.value;
              cleanup();
              resolve(val);
            };

            const doCancel = () => {
              cleanup();
              resolve(null);
            };

            okBtn.onclick = doConfirm;
            cancelBtn.onclick = doCancel;
            modal.onclick = (e) => { if (e.target === modal) doCancel(); };
            input.onkeydown = (e) => {
              if (e.key === 'Enter') { e.preventDefault(); doConfirm(); }
              else if (e.key === 'Escape') { e.preventDefault(); doCancel(); }
            };

            modal.classList.remove('hidden');
            modal.style.display = 'flex';
            setTimeout(() => { input.focus(); input.select(); }, 50);
          });
        },

        setMilestoneIdx(i) {
          state.ui.milestoneIdx = i;
          renderMilestoneWidget();
          saveState();
        },
        prevMilestone() {
          const all = getAllUpcomingMilestones();
          const urgent = all.filter(m => m.diffDays <= 3);
          const list = urgent.length > 0 ? urgent : all;
          if (list.length > 0) {
            state.ui.milestoneIdx = ((state.ui.milestoneIdx || 0) - 1 + list.length) % list.length;
            renderMilestoneWidget();
            saveState();
          }
        },
        nextMilestone() {
          const all = getAllUpcomingMilestones();
          const urgent = all.filter(m => m.diffDays <= 3);
          const list = urgent.length > 0 ? urgent : all;
          if (list.length > 0) {
            state.ui.milestoneIdx = ((state.ui.milestoneIdx || 0) + 1) % list.length;
            renderMilestoneWidget();
            saveState();
          }
        },
        completeMilestoneDirect(cat, id) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;
          if (found.node.status !== undefined) found.node.status = 'done';
          found.node.done = true;
          setChildrenStatusCascade(found.node, true);
          updateParentsStatusCascade(state.lists[cat] || [], id);

          this.showToast(`¡Hito completado: "${found.node.title}"!`, 'success');
          renderListsTree();
          renderHeaderAndKPIs();
          saveState();
        },
        highlightListItem(id) {
          if (!id) return;
          const cat = state.ui.listTab || 'entregas';
          // 1. Desplegar recursivamente todos los ancestros si el elemento está dentro de carpetas plegadas
          function unfoldAncestors(nodes, targetId) {
            for (const n of nodes) {
              if (n.id === targetId) return true;
              if (Array.isArray(n.children) && n.children.length > 0) {
                if (unfoldAncestors(n.children, targetId)) {
                  n.collapsed = false;
                  return true;
                }
              }
            }
            return false;
          }
          if (unfoldAncestors(state.lists[cat] || [], id)) {
            renderListsTree();
          }

          // 2. Localizar el elemento en el DOM y hacer scroll + destello
          setTimeout(() => {
            const el = document.getElementById(`list-item-${id}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.classList.add('ring-4', 'ring-theme-accent', 'scale-[1.02]');
              setTimeout(() => {
                el.classList.remove('scale-[1.02]');
              }, 400);
              setTimeout(() => {
                el.classList.remove('ring-4', 'ring-theme-accent');
              }, 2200);
            }
          }, 80);
        },
        jumpToMilestone(cat, id) {
          this.switchTab(1);
          this.switchListTab(cat);
          setTimeout(() => {
            this.highlightListItem(id);
          }, 180);
        },
        switchTab(tabNum) {
          if (state && state.activeTab === 2) this.autoSaveGoalSetting();
          state.activeTab = tabNum;
          if (window.WorkspacesManager) {
            const workspaces = window.WorkspacesManager.getWorkspaces();
            if (workspaces[tabNum - 1]) {
              window.WorkspacesManager.switchWorkspace(workspaces[tabNum - 1].id);
              return;
            }
          }
          this.applyUiPreferences();
          this.applyGridLayout('tab' + tabNum);
          if (state.ui && state.ui.isBoardEditMode) {
            const titleEl = document.getElementById('boardEditTitle');
            if (titleEl) titleEl.textContent = 'Modo Edición: Cuadrícula 12×H (Pestaña ' + tabNum + ')';
            this.renderBoardEditHandles('tab' + tabNum);
          }
          for (let i = 1; i <= 4; i++) {
            const sec = document.getElementById(`tab${i}`);
            const btn = document.getElementById(`tabNav${i}`);
            const mobileBtn = document.getElementById(`mobileTabNav${i}`);
            if (i === tabNum) {
              if (sec) sec.classList.remove('hidden');
              if (btn) btn.className = 'px-3 py-1.5 rounded-lg bg-theme-main text-white font-bold whitespace-nowrap shadow-md';
              if (mobileBtn) mobileBtn.className = 'flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition text-theme-main font-bold';
            } else {
              if (sec) sec.classList.add('hidden');
              if (btn) btn.className = 'px-3 py-1.5 rounded-lg text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white font-bold whitespace-nowrap';
              if (mobileBtn) mobileBtn.className = 'flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition text-stone-500 dark:text-slate-400 font-bold';
            }
          }
          // En móviles (<640px), al cambiar de pestaña colapsar KPIs para enfocar directamente el contenido
          if (window.innerWidth < 640 && tabNum !== 1) {
            const kpiBox = document.getElementById('mobileKpisCollapsibleContainer');
            const arr = document.getElementById('toggleMobileKpisArrow');
            if (kpiBox && !kpiBox.classList.contains('hidden')) {
              kpiBox.classList.add('hidden');
              if (arr) arr.textContent = '▼';
            }
          }
          renderApp();
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else saveState(true);
        },


        switchWorkspace(workspaceId) {
          if (window.WorkspacesManager) {
            window.WorkspacesManager.switchWorkspace(workspaceId);
          }
        },

        updateMobileSheetBackdrop() {
          const backdrop = document.getElementById('mobileSheetBackdrop');
          if (!backdrop) return;
          if (window.innerWidth >= 1024) {
            backdrop.classList.add('hidden');
            return;
          }
          const isDrawerOpen = document.getElementById('widgetsDrawer')?.classList.contains('drawer-open') && !document.getElementById('widgetsDrawer')?.classList.contains('hidden');
          const isSidebarOpen = document.getElementById('workspaceSidebar')?.classList.contains('sidebar-open') && !document.getElementById('workspaceSidebar')?.classList.contains('hidden');
          const isDockOpen = document.getElementById('dockRightSidebar') && !document.getElementById('dockRightSidebar')?.classList.contains('hidden');
          const isQuickActionsOpen = document.getElementById('mobileQuickActionsSheet') && !document.getElementById('mobileQuickActionsSheet')?.classList.contains('hidden');
          if (isDrawerOpen || isSidebarOpen || isDockOpen || isQuickActionsOpen) {
            backdrop.classList.remove('hidden');
          } else {
            backdrop.classList.add('hidden');
          }
        },

        toggleMobileQuickActions(forceOpen = null) {
          const sheet = document.getElementById('mobileQuickActionsSheet');
          if (!sheet) return;
          const isCurrentlyOpen = !sheet.classList.contains('hidden');
          const shouldOpen = forceOpen !== null ? forceOpen : !isCurrentlyOpen;

          if (shouldOpen) {
            this.closeMobileSheets();
            const customBox = document.getElementById('mobileQuickDockWidgetsList');
            if (customBox) {
              const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
              const dockIds = (ws && Array.isArray(ws.dockWidgets)) ? ws.dockWidgets : [];
              if (dockIds.length > 0 && window.WidgetsRegistry) {
                customBox.classList.remove('hidden');
                customBox.innerHTML = dockIds.map(id => {
                  const def = window.WidgetsRegistry.getWidgetDef(id) || { name: id };
                  return `<button type="button" onclick="app.toggleMobileQuickActions(false); app.openDockSidebar('${escapeHtml(id)}');" class="px-2.5 py-2 rounded-xl subpanel-bg border border-theme/30 text-[11px] font-bold text-stone-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer">${def.iconSvg || ''}<span>${escapeHtml(def.name || id)}</span></button>`;
                }).join('');
              } else {
                customBox.classList.add('hidden');
                customBox.innerHTML = '';
              }
            }
            if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
            sheet.classList.remove('hidden');
          } else {
            sheet.classList.add('hidden');
          }
          this.updateMobileSheetBackdrop();
        },

        closeMobileSheets() {
          const sheet = document.getElementById('mobileQuickActionsSheet');
          if (sheet) sheet.classList.add('hidden');
          if (this.toggleSidebar) this.toggleSidebar(false);
          if (this.closeDockSidebar) this.closeDockSidebar();
          if (window.GridEngine && window.GridEngine.closeWidgetsDrawer) {
            window.GridEngine.closeWidgetsDrawer();
          }
          const backdrop = document.getElementById('mobileSheetBackdrop');
          if (backdrop) backdrop.classList.add('hidden');
        },

        moveMobileCardOrder(id, delta) {
          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          if (!ws || !ws.grid || !ws.grid[id]) return;
          const grid = ws.grid;
          const cards = Object.keys(grid).map(k => ({ id: k, row: grid[k].row || 1 })).sort((a, b) => a.row - b.row);
          const curIdx = cards.findIndex(c => c.id === id);
          if (curIdx === -1) return;
          const targetIdx = curIdx + delta;
          if (targetIdx < 0 || targetIdx >= cards.length) return;

          const targetId = cards[targetIdx].id;
          const tempRow = grid[id].row;
          grid[id].row = grid[targetId].row;
          grid[targetId].row = tempRow;

          if (grid[id].row === grid[targetId].row) {
            if (delta > 0) {
              grid[id].row += (grid[targetId].rowSpan || 6);
            } else {
              grid[targetId].row += (grid[id].rowSpan || 6);
            }
          }

          if (window.GridEngine) {
            window.GridEngine.compactGrid();
            window.GridEngine.applyGridLayout();
            window.GridEngine.renderBoardEditHandles();
          }
          if (typeof saveState === 'function') saveState();
        },

        startSidebarWidthResize(e) {
          if (!e || window.innerWidth < 1024) return;
          e.preventDefault();
          const startX = e.clientX;
          const curW = Math.max(260, Math.min(480, Number(state.globalSidebar?.width) || 320));
          document.body.style.cursor = 'ew-resize';
          document.body.style.userSelect = 'none';

          const onMove = (ev) => {
            const nextW = Math.max(260, Math.min(480, Math.round(curW + (ev.clientX - startX))));
            document.documentElement.style.setProperty('--sidebar-width', nextW + 'px');
            if (state.globalSidebar) state.globalSidebar.width = nextW;
          };
          const onUp = () => {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (window.GridEngine && window.GridEngine.applyGridLayout) window.GridEngine.applyGridLayout();
            if (typeof saveUiOnly === 'function') saveUiOnly();
            else saveState();
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        },

        resetSidebarWidth() {
          if (state.globalSidebar) state.globalSidebar.width = 320;
          document.documentElement.style.setProperty('--sidebar-width', '320px');
          if (window.GridEngine && window.GridEngine.applyGridLayout) window.GridEngine.applyGridLayout();
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else saveState();
          this.showToast('Ancho del panel lateral restablecido a 320px.', 'info', 1600);
        },

        toggleSidebarBoxCollapse(widgetId) {
          if (!state.globalSidebar) state.globalSidebar = { isOpen: true, width: 320, boxStates: {}, widgets: [] };
          if (!state.globalSidebar.boxStates) state.globalSidebar.boxStates = {};
          const cur = state.globalSidebar.boxStates[widgetId] || { collapsed: false, size: 'auto', heightPx: null };
          cur.collapsed = !cur.collapsed;
          state.globalSidebar.boxStates[widgetId] = cur;
          if (window.WorkspacesManager && window.WorkspacesManager.mountActiveWorkspace) {
            window.WorkspacesManager.mountActiveWorkspace({ skipGridApply: true });
          }
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else saveState();
        },

        setSidebarBoxSize(widgetId, size) {
          if (!state.globalSidebar) state.globalSidebar = { isOpen: true, width: 320, boxStates: {}, widgets: [] };
          if (!state.globalSidebar.boxStates) state.globalSidebar.boxStates = {};
          const cur = state.globalSidebar.boxStates[widgetId] || { collapsed: false, size: 'auto', heightPx: null };
          cur.collapsed = false;
          cur.size = size;
          cur.heightPx = null;
          state.globalSidebar.boxStates[widgetId] = cur;
          if (window.WorkspacesManager && window.WorkspacesManager.mountActiveWorkspace) {
            window.WorkspacesManager.mountActiveWorkspace({ skipGridApply: true });
          }
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else saveState();
        },

        startSidebarBoxVResize(e, widgetId) {
          if (!e) return;
          e.preventDefault();
          const shell = document.querySelector(`.sidebar-box-shell[data-sb-widget="${widgetId}"]`);
          const body = shell ? shell.querySelector('.sidebar-box-body') : null;
          if (!shell || !body) return;
          const startY = e.clientY;
          const startH = body.getBoundingClientRect().height || 260;
          document.body.style.cursor = 'ns-resize';
          document.body.style.userSelect = 'none';

          const onMove = (ev) => {
            const nextH = Math.max(140, Math.min(760, Math.round(startH + (ev.clientY - startY))));
            shell.setAttribute('data-sb-size', 'custom');
            body.style.height = nextH + 'px';
            if (state.globalSidebar) {
              if (!state.globalSidebar.boxStates) state.globalSidebar.boxStates = {};
              state.globalSidebar.boxStates[widgetId] = { collapsed: false, size: 'custom', heightPx: nextH };
            }
          };
          const onUp = () => {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            if (typeof saveUiOnly === 'function') saveUiOnly();
            else saveState();
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        },

        syncPeripheralPanels(openingPanel) {
          const w = window.innerWidth;
          if (w >= 1440) return; // En pantallas amplias (>=1440px) conviven libremente ambos laterales
          if (openingPanel === 'dock') {
            const leftSb = document.getElementById('workspaceSidebar');
            if (leftSb && !leftSb.classList.contains('hidden') && !leftSb.classList.contains('sidebar-collapsed')) {
              this.toggleSidebar(false);
            }
          } else if (openingPanel === 'sidebar') {
            const rightSb = document.getElementById('dockRightSidebar');
            if (rightSb && !rightSb.classList.contains('hidden')) {
              this.closeDockSidebar();
            }
          }
        },

        syncDockActivePills() {
          const dock = document.getElementById('floatingDock');
          if (!dock) return;
          dock.querySelectorAll('button, [data-dock-pill-id]').forEach(btn => {
            btn.classList.remove('dock-pill-active');
          });
          const qtModal = document.getElementById('modalQuickTask');
          if (qtModal && !qtModal.classList.contains('hidden')) {
            document.getElementById('dockQuickTaskPill')?.classList.add('dock-pill-active');
          }
          if (!this.activeDockTool) return;
          if (this.activeDockTool === 'pomo') {
            document.getElementById('dockPomoPill')?.classList.add('dock-pill-active');
          } else if (this.activeDockTool === 'expense') {
            document.getElementById('dockExpensePill')?.classList.add('dock-pill-active');
          } else {
            dock.querySelector(`[data-dock-pill-id="${this.activeDockTool}"]`)?.classList.add('dock-pill-active');
          }
        },

        closeTopOverlay() {
          // 1. Popovers y menús contextuales abiertos
          const openPopover = ['#boardCardMenuPopover', '#viewSwitcherPopover', '#palettePopover', '#headerUtilitiesPopover', '#listActionMenuPopover', '#expenseActionMenuPopover', '#habitActionMenuPopover', '#classActionMenuPopover', '#subjectActionMenuPopover', '#workspaceTabActionMenuPopover', '#baseModuleActionMenuPopover']
            .map(sel => document.querySelector(sel))
            .find(el => el && !el.classList.contains('hidden'));
          if (openPopover) {
            this.closeAllContextMenus();
            this.closePalettePicker();
            this.closeViewSwitcherPopover();
            this.closeHeaderUtilitiesPopover();
            return true;
          }

          // 2. Modal visible más alto en el DOM (solo overlays .fixed de primer nivel)
          const openModals = Array.from(document.querySelectorAll('.fixed[id^="modal"]:not(.hidden), #closeWeekModal:not(.hidden), #backupModal:not(.hidden), #customMuscleModal:not(.hidden), #calendarImportModal:not(.hidden), #zenModal:not(.hidden), #customDatePickerModal:not(.hidden)'));
          if (openModals.length > 0) {
            const topModal = openModals[openModals.length - 1];
            if (topModal.id === 'zenModal') this.toggleZen(false);
            else if (topModal.id === 'modalPiggy') this.closePiggyModal();
            else this.closeModal(topModal.id);
            return true;
          }

          // 3. Hoja rápida móvil y Panel lateral del Dock
          const mobSheet = document.getElementById('mobileQuickActionsSheet');
          if (mobSheet && !mobSheet.classList.contains('hidden')) {
            this.toggleMobileQuickActions(false);
            return true;
          }
          const dockSb = document.getElementById('dockRightSidebar');
          if (dockSb && !dockSb.classList.contains('hidden') && this.closeDockSidebar) {
            this.closeDockSidebar();
            return true;
          }

          // 4. Cajón de módulos o Modo Diseño
          const drawer = document.getElementById('widgetsDrawer');
          if (drawer && !drawer.classList.contains('hidden') && this.closeWidgetsDrawer) {
            this.closeWidgetsDrawer();
            return true;
          }
          if (state.ui && state.ui.isBoardEditMode && this.toggleBoardEdit) {
            this.toggleBoardEdit();
            return true;
          }
          return false;
        },

        toggleSidebar(forceOpen = null) {
          const sidebar = document.getElementById('workspaceSidebar');
          const pullTab = document.getElementById('sidebarPullTab');
          if (!sidebar) return;
          const isCurrentlyOpen = !sidebar.classList.contains('hidden') && !sidebar.classList.contains('collapsed') && !sidebar.classList.contains('sidebar-collapsed');
          const shouldOpen = forceOpen !== null ? forceOpen : !isCurrentlyOpen;

          if (shouldOpen) {
            this.syncPeripheralPanels('sidebar');
            if (window.innerWidth < 1440 && window.GridEngine && typeof window.GridEngine.closeWidgetsDrawer === 'function') {
              window.GridEngine.closeWidgetsDrawer();
            }
            sidebar.classList.remove('hidden', 'collapsed', 'sidebar-collapsed');
            sidebar.classList.add('sidebar-open');
            document.body.classList.add('sidebar-view-open');
            if (pullTab) pullTab.style.display = 'none';
          } else {
            sidebar.classList.remove('sidebar-open');
            sidebar.classList.add('hidden', 'sidebar-collapsed');
            document.body.classList.remove('sidebar-view-open');
            if (pullTab) pullTab.style.display = 'flex';
          }

          if (state && state.globalSidebar) {
            state.globalSidebar.isOpen = shouldOpen;
          }
          this.updateMobileSheetBackdrop();
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
              if (typeof updateTodayDensityTier === 'function') {
                try { updateTodayDensityTier(); } catch (_) {}
              }
              if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
                try { window.GridEngine.applyGridLayout(); } catch (_) {}
              }
            });
          }
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else if (typeof saveState === 'function') saveState();
        },
        toggleMobileKpis() {
          const kpiBox = document.getElementById('mobileKpisCollapsibleContainer');
          const arr = document.getElementById('toggleMobileKpisArrow');
          const txt = document.getElementById('toggleMobileKpisStatusText');
          if (kpiBox) {
            const isHidden = kpiBox.classList.contains('hidden');
            if (isHidden) {
              kpiBox.classList.remove('hidden');
              if (arr) arr.textContent = '▲';
              if (txt) txt.textContent = 'Ocultar';
            } else {
              kpiBox.classList.add('hidden');
              if (arr) arr.textContent = '▼';
              if (txt) txt.textContent = 'Mostrar';
            }
          }
        },

        toggleKpisAccordion() {
          const body = document.getElementById('kpisCollapsibleBody');
          const slimGrid = document.getElementById('kpisSlimGrid');
          const titleBox = document.getElementById('kpisSlimTitleBox');
          const statusText = document.getElementById('kpisSlimStatusText');
          const arrow = document.getElementById('kpisSlimArrow');
          const wrap = document.getElementById('topKpisWrapper');
          if (!body) return;
          const isHidden = body.classList.toggle('hidden');
          if (slimGrid) {
            if (isHidden) slimGrid.classList.remove('hidden');
            else slimGrid.classList.add('hidden');
          }
          if (titleBox) {
            if (isHidden) {
              titleBox.className = 'flex items-center sm:flex-col sm:items-start justify-between sm:justify-center gap-1 sm:gap-1.5 shrink-0 sm:w-44 md:w-48 pr-2 sm:border-r border-theme/20 pb-1 sm:pb-0';
            } else {
              titleBox.className = 'w-full flex items-center justify-between border-b border-theme/20 pb-2';
            }
          }
          if (statusText) statusText.textContent = isHidden ? 'Ver Desglose' : 'Plegar';
          if (arrow) arrow.textContent = isHidden ? '▼' : '▲';
          if (!state.uiPreferences) state.uiPreferences = {};
          state.uiPreferences.kpisCollapsed = isHidden;

          // Si topKpisWrapper está en el grid activo, actualizar su rowSpan en cascada
          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          if (ws && ws.grid && ws.grid['topKpisWrapper']) {
            const cfg = ws.grid['topKpisWrapper'];
            const measureFn = (window.GridEngine && window.GridEngine.measureNaturalRows) ? window.GridEngine.measureNaturalRows.bind(window.GridEngine) : null;
            const newRows = measureFn && wrap ? measureFn(wrap) : (isHidden ? 2 : 5);
            cfg.manualRows = null;
            cfg.rowSpan = Math.max(2, newRows);
            cfg.minRows = cfg.rowSpan;
            if (wrap) {
              wrap.style.gridRow = cfg.row + ' / span ' + cfg.rowSpan;
            }
            if (window.GridEngine) {
              window.GridEngine.compactGrid(null, false);
              window.GridEngine.applyGridLayout();
            }
          }

          if (typeof app.saveUiOnly === 'function') {
            app.saveUiOnly();
          } else if (typeof saveState === 'function') {
            saveState();
          }
          if (typeof this.triggerReflow === 'function') this.triggerReflow();
        },

        toggleTheme() {
          state.theme = state.theme === 'dark' ? 'light' : 'dark';
          const html = document.documentElement;
          if (state.theme === 'dark') {
            html.classList.add('dark');
          } else {
            html.classList.remove('dark');
          }
          const metaTheme = document.querySelector('meta[name="theme-color"]');
          if (metaTheme) metaTheme.content = state.theme === 'dark' ? '#080d1a' : '#f5f0e8';
          applyAccentPalette(state.themePalette || 'blue_red');
          this.renderPaletteOptions();
          renderApp();
          saveState();
        },

        togglePalettePicker(e) {
          if (e) e.stopPropagation();
          const popover = document.getElementById('palettePickerPopover');
          const btn = document.getElementById('palettePickerBtn');
          if (!popover) return;
          const isHidden = popover.classList.contains('hidden');
          if (isHidden) {
            this.renderPaletteOptions();
            popover.style.visibility = 'hidden';
            popover.classList.remove('hidden');

            const popWidth = popover.offsetWidth || 256;
            const popHeight = popover.offsetHeight || 280;

            let top = 60, left = 100;
            if (btn) {
              const rect = btn.getBoundingClientRect();
              left = rect.right - popWidth;
              top = rect.bottom + 8;
              if (top + popHeight > window.innerHeight - 10) {
                top = rect.top - popHeight - 8;
              }
            }

            if (left + popWidth > window.innerWidth - 10) left = window.innerWidth - popWidth - 10;
            if (left < 10) left = 10;
            if (top + popHeight > window.innerHeight - 10) top = window.innerHeight - popHeight - 10;
            if (top < 10) top = 10;

            popover.style.top = `${Math.round(top)}px`;
            popover.style.left = `${Math.round(left)}px`;
            popover.style.visibility = 'visible';
          } else {
            popover.classList.add('hidden');
          }
        },

        closePalettePicker() {
          const popover = document.getElementById('palettePickerPopover');
          if (popover) popover.classList.add('hidden');
        },

        renderPaletteOptions() {
          const grid = document.getElementById('paletteOptionsGrid');
          if (!grid) return;
          const current = state?.themePalette || 'blue_red';
          const isDark = (typeof state !== 'undefined' && state?.theme) ? (state.theme === 'dark') : document.documentElement.classList.contains('dark');

          const highList = Object.values(ACCENT_PALETTES).filter(p => p.category === 'high_contrast');
          const softList = Object.values(ACCENT_PALETTES).filter(p => p.category === 'soft_contrast');

          const renderBtn = (pal) => {
            const isActive = pal.id === current;
            const dot1Color = isDark ? pal.dark.theme700 : pal.light.theme700;
            const dot2Color = isDark ? pal.dark.accent : pal.light.accent;
            return `
              <button type="button" onclick="app.setAccentPalette('${pal.id}')" class="w-full flex items-center justify-between p-1.5 rounded-xl transition cursor-pointer ${isActive ? 'bg-stone-200 dark:bg-slate-800 border border-theme font-bold' : 'subpanel-hover text-stone-700 dark:text-slate-300'}">
                <div class="flex items-center gap-2">
                  <div class="flex items-center -space-x-1 shrink-0">
                    <span class="w-3.5 h-3.5 rounded-full shadow-xs border border-black/15 dark:border-white/15" style="background-color: ${dot1Color}" title="Base"></span>
                    <span class="w-3.5 h-3.5 rounded-full shadow-xs border border-black/15 dark:border-white/15" style="background-color: ${dot2Color}" title="Acento"></span>
                  </div>
                  <span class="text-xs truncate font-medium text-left">${pal.name}</span>
                </div>
                ${isActive ? '<span class="text-xs text-theme-main font-bold">✓</span>' : ''}
              </button>
            `;
          };

          grid.innerHTML = `
            <div class="space-y-1">
              <div class="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-slate-500 px-1 pt-0.5">Alto Contraste</div>
              ${highList.map(renderBtn).join('')}
              <div class="text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-slate-500 px-1 pt-2 border-t border-stone-200 dark:border-slate-800">Contraste Suave / Editorial</div>
              ${softList.map(renderBtn).join('')}
            </div>
          `;
        },

        setAccentPalette(key) {
          if (!ACCENT_PALETTES[key]) return;
          state.themePalette = key;
          applyAccentPalette(key);
          this.renderPaletteOptions();
          this.closePalettePicker();
          renderApp();
          saveState();
          this.showToast(`Paleta aplicada: ${ACCENT_PALETTES[key].name}`, 'success');
        },

        toggleWeekTable() {
          if (state.uiPreferences && state.uiPreferences.showWeekMatrix === false) {
            state.uiPreferences.showWeekMatrix = true;
            state.ui.weekTableCollapsed = false;
          } else {
            state.ui.weekTableCollapsed = !state.ui.weekTableCollapsed;
          }
          this.syncHabitsCompoundLayout();
          renderDailyHabits();
          this.applyUiPreferences();

          const todayBox = document.getElementById('todayFocusContainer');
          if (todayBox && window.GridEngine && typeof window.GridEngine.measureNaturalRows === 'function') {
            const newRows = Math.max(4, window.GridEngine.measureNaturalRows(todayBox));
            const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
            if (ws && ws.grid && ws.grid['todayFocusContainer']) {
              const cfg = ws.grid['todayFocusContainer'];
              cfg.minRows = newRows;
              cfg.rowSpan = newRows;
              cfg.manualRows = null;
            }
            window.GridEngine.compactGrid();
            window.GridEngine.applyGridLayout();
          }

          saveState();
        },

        setHabitsSubView(view) {
          if (!state.ui) state.ui = {};
          state.ui.habitsSubView = view === 'week' ? 'week' : 'today';
          this.syncHabitsCompoundLayout();

          const todayBox = document.getElementById('todayFocusContainer');
          if (todayBox && window.GridEngine && typeof window.GridEngine.measureNaturalRows === 'function') {
            const newRows = Math.max(4, window.GridEngine.measureNaturalRows(todayBox));
            const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
            if (ws && ws.grid && ws.grid['todayFocusContainer']) {
              const cfg = ws.grid['todayFocusContainer'];
              cfg.minRows = newRows;
              cfg.rowSpan = newRows;
              cfg.manualRows = null;
            }
            window.GridEngine.compactGrid();
            window.GridEngine.applyGridLayout();
          }

          saveState();
        },

        syncHabitsCompoundLayout() {
          const todayBox = document.getElementById('todayFocusContainer');
          if (!todayBox) return;
          const toggleBtn = document.getElementById('toggleWeekTableBtn');
          const switcher = document.getElementById('habitsSubViewSwitcher');
          const todayBtn = document.getElementById('habitsSubViewTodayBtn');
          const weekBtn = document.getElementById('habitsSubViewWeekBtn');

          const cols = parseInt(todayBox.getAttribute('data-cols') || '12', 10);
          const boxWidth = todayBox.offsetWidth || 0;
          const isNarrow = (cols <= 8) || (window.innerWidth < 1024) || (boxWidth > 0 && boxWidth < 960);
          const isCollapsed = state.ui.weekTableCollapsed !== false;
          const currentSubView = state.ui.habitsSubView || 'today';
          const rawSplit = (state.ui && state.ui.habitsSplitPercent) || (state.uiPreferences && state.uiPreferences.habitsSplitPercent) || 42;
          const savedSplit = Math.max(32, Math.min(62, Number(rawSplit) || 42));

          if (isNarrow) {
            if (switcher) switcher.classList.remove('hidden');
            if (toggleBtn) toggleBtn.classList.add('hidden');
            todayBox.style.removeProperty('--habits-today-pct');
            todayBox.style.removeProperty('--habits-week-pct');
            if (todayBtn && weekBtn) {
              if (currentSubView === 'week') {
                todayBox.classList.add('subview-week');
                weekBtn.className = 'px-2.5 py-1 rounded-lg bg-theme-main text-white font-bold transition shadow-xs cursor-pointer';
                todayBtn.className = 'px-2.5 py-1 rounded-lg text-stone-600 dark:text-slate-300 hover:text-theme-main font-bold transition cursor-pointer';
              } else {
                todayBox.classList.remove('subview-week');
                todayBtn.className = 'px-2.5 py-1 rounded-lg bg-theme-main text-white font-bold transition shadow-xs cursor-pointer';
                weekBtn.className = 'px-2.5 py-1 rounded-lg text-stone-600 dark:text-slate-300 hover:text-theme-main font-bold transition cursor-pointer';
              }
            }
          } else {
            if (switcher) switcher.classList.add('hidden');
            if (toggleBtn) {
              toggleBtn.classList.remove('hidden');
              toggleBtn.innerHTML = isCollapsed
                ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg> <span class="hidden sm:inline">Ver Matriz</span><span class="sm:hidden">Matriz</span> <span class="text-[9px]">▼</span>'
                : '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg> <span class="hidden sm:inline">Plegar Matriz</span><span class="sm:hidden">Plegar</span> <span class="text-[9px]">▲</span>';
            }
            todayBox.classList.toggle('habits-matrix-collapsed', isCollapsed);
            todayBox.classList.remove('subview-week');
            todayBox.style.setProperty('--habits-today-pct', savedSplit + '%');
            todayBox.style.setProperty('--habits-week-pct', (100 - savedSplit) + '%');
          }

          if (window.GridEngine && typeof window.GridEngine.measureNaturalRows === 'function') {
            const minReq = window.GridEngine.measureNaturalRows(todayBox);
            const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
            if (ws && ws.grid && ws.grid['todayFocusContainer']) {
              const cfg = ws.grid['todayFocusContainer'];
              cfg.minRows = Math.max(12, minReq);
              if (!cfg.manualRows || cfg.manualRows < cfg.minRows) {
                cfg.rowSpan = cfg.minRows;
              }
            }
          }
        },

        startHabitsSplitDrag(e) {
          if (e) {
            e.preventDefault();
            e.stopPropagation();
          }
          const todayBox = document.getElementById('todayFocusContainer');
          const compoundBody = document.getElementById('habitsCompoundBody');
          const splitter = document.getElementById('habitsSplitter');
          if (!todayBox || !compoundBody || !splitter) return;

          splitter.classList.add('is-dragging');
          document.body.style.cursor = 'col-resize';
          document.body.style.userSelect = 'none';

          const rect = compoundBody.getBoundingClientRect();

          const onMove = (moveEvt) => {
            if (moveEvt) {
              moveEvt.preventDefault();
              moveEvt.stopPropagation();
            }
            const currentX = moveEvt.type && moveEvt.type.startsWith('touch') ? moveEvt.touches[0].clientX : moveEvt.clientX;
            const bodyWidth = compoundBody.offsetWidth;
            if (bodyWidth <= 0) return;
            if (bodyWidth < 960) {
              // Menor a 960px: forzar modo pestañas para prevenir cortes
              app.syncHabitsCompoundLayout();
              return;
            }
            const offsetX = currentX - rect.left;
            let pct = Math.round((offsetX / bodyWidth) * 100);

            // Rango ampliado entre 32% (mínimo para Hoy) y 62% (máximo para Hoy)
            pct = Math.max(32, Math.min(62, pct));

            todayBox.style.setProperty('--habits-today-pct', pct + '%');
            todayBox.style.setProperty('--habits-week-pct', (100 - pct) + '%');
            if (!state.ui) state.ui = {};
            state.ui.habitsSplitPercent = pct;
            if (state.uiPreferences) state.uiPreferences.habitsSplitPercent = pct;
          };

          const onEnd = () => {
            splitter.classList.remove('is-dragging');
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onEnd);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onEnd);
            if (typeof app.saveUiOnly === 'function') app.saveUiOnly();
            else saveState();
          };

          window.addEventListener('mousemove', onMove, { passive: false });
          window.addEventListener('mouseup', onEnd, { passive: false });
          window.addEventListener('touchmove', onMove, { passive: false });
          window.addEventListener('touchend', onEnd, { passive: false });
        },

        resetHabitsSplit() {
          const todayBox = document.getElementById('todayFocusContainer');
          if (!todayBox) return;
          const pct = 42;
          todayBox.style.setProperty('--habits-today-pct', pct + '%');
          todayBox.style.setProperty('--habits-week-pct', (100 - pct) + '%');
          if (!state.ui) state.ui = {};
          state.ui.habitsSplitPercent = pct;
          if (state.uiPreferences) state.uiPreferences.habitsSplitPercent = pct;
          if (typeof app.saveUiOnly === 'function') app.saveUiOnly();
          else saveState();
          this.showToast('Proporción restablecida: 42% Hoy / 58% Semana', 'info', 1200);
        },

        setHabitsSplitPreset(pct) {
          const todayBox = document.getElementById('todayFocusContainer');
          if (!todayBox) return;
          pct = Math.max(38, Math.min(52, Number(pct) || 42));
          todayBox.style.setProperty('--habits-today-pct', pct + '%');
          todayBox.style.setProperty('--habits-week-pct', (100 - pct) + '%');
          if (!state.ui) state.ui = {};
          state.ui.habitsSplitPercent = pct;
          if (state.uiPreferences) state.uiPreferences.habitsSplitPercent = pct;
          if (typeof app.saveUiOnly === 'function') app.saveUiOnly();
          else saveState();
          this.showToast(`Proporción de Hábitos: ${pct}% Hoy / ${100 - pct}% Semana`, 'info', 1200);
        },
        setDailyViewMode(mode) {
          state.ui.dailyViewMode = mode;
          state.ui.weekTableCollapsed = (mode === 'today');
          renderDailyHabits();
          saveState();
        },

        navWeek(dir) {
          const totalWeeks = Object.keys(state.weeks).length;
          const target = state.viewingWeek + dir;
          if (target >= 1 && target <= totalWeeks) {
            state.viewingWeek = target;
            // Si navegamos a una semana pasada, activar candado por seguridad
            if (state.viewingWeek !== state.currentWeek) {
              state.isReadOnlyLocked = true;
            } else {
              state.isReadOnlyLocked = false;
            }
            renderApp();
            saveState();
          }
        },

        toggleReadOnlyLock() {
          const isPastWeek = state.viewingWeek !== state.currentWeek;
          if (!isPastWeek) {
            this.showToast('Esta es la semana activa en curso (siempre editable).', 'info');
            return;
          }
          state.isReadOnlyLocked = !state.isReadOnlyLocked;
          renderApp();
          saveState();
          if (state.isReadOnlyLocked) {
            this.showToast('Semana protegida en modo solo lectura.', 'amber');
          } else {
            this.showToast('Modo edición histórica habilitado.', 'emerald');
          }
        },

        ensureEditableWeek() {
          if (state.isReadOnlyLocked) {
            state.isReadOnlyLocked = false;
            if (typeof this.showToast === 'function') {
              this.showToast('Semana desbloqueada automáticamente para edición.', 'info');
            }
          }
        },

        // Gimnasio: botón variable (0 -> 1 -> 2 -> 0) y soporte +2 sesiones
        cycleGymSessionCount(dayIdx) {
          this.ensureEditableWeek();
          pushUndo('Cambiar sesiones de gimnasio');
          playTickSound();
          const day = getActiveWeek().days[dayIdx];
          const cur = day.gym.sessions || 0;
          if (cur >= 2) {
            day.gym.sessions = 0;
          } else {
            day.gym.sessions = cur + 1;
            if (!day.gym[`s${day.gym.sessions}`]) {
              day.gym[`s${day.gym.sessions}`] = { type: 'Pierna', custom: '' };
            }
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        addExtraGymSession(dayIdx) {
          this.ensureEditableWeek();
          pushUndo('Añadir sesión extra de gimnasio');
          playTickSound();
          const day = getActiveWeek().days[dayIdx];
          const next = (day.gym.sessions || 0) + 1;
          day.gym.sessions = next;
          if (!day.gym[`s${next}`]) {
            day.gym[`s${next}`] = { type: 'Pierna', custom: '' };
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        handleGymTypeSelection(dayIdx, sIdx, val) {
          this.ensureEditableWeek();
          pushUndo('Cambiar rutina de gimnasio');
          const gymObj = getActiveWeek().days[dayIdx].gym;
          if (!gymObj[`s${sIdx}`]) gymObj[`s${sIdx}`] = { type: val, custom: '' };
          const session = gymObj[`s${sIdx}`];
          session.type = val;

          if (val === 'Personalizado...' || val === '✏️ Otro...' || val.startsWith('Personalizado')) {
            app.openCustomMuscleModal(dayIdx, sIdx, 'gym');
          } else {
            session.custom = '';
            session.muscles = [];
            if (session.cardio) {
              session.cardio.enabled = false;
              session.cardio.km = 0;
            }
            renderDailyHabits();
            saveState();
          }
        },

        // Running: botón variable (0 -> 1 -> 2 -> 0) + soporte +2 sesiones
        cycleRunSessionCount(dayIdx) {
          this.ensureEditableWeek();
          pushUndo('Cambiar sesiones de running');
          playTickSound();
          const runObj = getActiveWeek().days[dayIdx].run;
          const cur = runObj.sessions || 0;
          if (cur >= 2) {
            runObj.sessions = 0;
            runObj.km = 0.0;
            if (runObj.s1) runObj.s1.km = 0.0;
            if (runObj.s2) runObj.s2.km = 0.0;
          } else {
            runObj.sessions = cur + 1;
            if (!runObj[`s${runObj.sessions}`]) {
              runObj[`s${runObj.sessions}`] = { type: 'Rodaje', km: 0.0, custom: '' };
            }
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        addExtraRunSession(dayIdx) {
          this.ensureEditableWeek();
          pushUndo('Añadir sesión extra de running');
          playTickSound();
          const runObj = getActiveWeek().days[dayIdx].run;
          const next = (runObj.sessions || 0) + 1;
          runObj.sessions = next;
          if (!runObj[`s${next}`]) {
            runObj[`s${next}`] = { type: 'Rodaje', km: 0.0, custom: '' };
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        setRunSessionKm(dayIdx, sessionNum, val) {
          this.ensureEditableWeek();
          pushUndo('Modificar Km de running');
          const day = getActiveWeek().days[dayIdx];
          const kmVal = parseFloat(String(val ?? '').replace(',', '.')) || 0;
          if (!day.run[`s${sessionNum}`]) day.run[`s${sessionNum}`] = { type: 'Rodaje', km: 0, custom: '' };
          day.run[`s${sessionNum}`].km = kmVal;
          if (kmVal > 0 && (day.run.sessions || 0) < sessionNum) {
            day.run.sessions = sessionNum;
          }

          let totalKm = 0;
          const totalSess = Math.max(day.run.sessions || 0, sessionNum);
          for (let i = 1; i <= totalSess; i++) {
            totalKm += Number(day.run[`s${i}`]?.km) || 0;
          }
          day.run.km = parseFloat(totalKm.toFixed(2));
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        setRunType(dayIdx, sIdx, val) {
          this.ensureEditableWeek();
          pushUndo('Cambiar tipo de running');
          const day = getActiveWeek().days[dayIdx];
          const idx = Number(sIdx) || 1;
          if (!day.run[`s${idx}`]) day.run[`s${idx}`] = { type: val || 'Rodaje', km: 0, custom: '' };
          const session = day.run[`s${idx}`];
          session.type = val;
          if ((day.run.sessions || 0) < idx) day.run.sessions = idx;
          if (val === 'Personalizado...' || val === '✏️ Otro...' || String(val).startsWith('Personalizado')) {
            app.openCustomRunModal(dayIdx, idx);
          } else {
            session.custom = '';
            session.customSystem = '';
            renderDailyHabits();
            renderHeaderAndKPIs();
            saveState();
          }
        },

        setRunKm(dayIdx, val) {
          this.ensureEditableWeek();
          pushUndo('Modificar Km de running');
          const kmVal = parseFloat(String(val ?? '').replace(',', '.')) || 0;
          const day = getActiveWeek().days[dayIdx];
          day.run.km = kmVal;
          if (kmVal > 0 && (day.run.sessions || 0) < 1) day.run.sessions = 1;
          if (!day.run.s1) day.run.s1 = { type: 'Rodaje', km: kmVal, custom: '' };
          else day.run.s1.km = kmVal;
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
        },

        openCustomRunModal(dayIdx, sIdx = 1) {
          const safeIdx = Number(sIdx) || 1;
          activeCustomRunContext = { dayIdx, sIdx: safeIdx };
          const w = getActiveWeek();
          const day = w && w.days ? w.days[dayIdx] : null;
          if (day && day.run && !day.run[`s${safeIdx}`]) {
            day.run[`s${safeIdx}`] = { type: 'Personalizado...', km: 0, custom: '' };
          }
          const session = (day && day.run && day.run[`s${safeIdx}`]) ? day.run[`s${safeIdx}`] : {};
          document.getElementById('customRunName').value = session.custom || '';
          const sys = session.customSystem || 'series';
          const r = document.querySelector(`input[name="customRunSystem"][value="${sys}"]`);
          if (r) r.checked = true;
          document.getElementById('modalCustomRun').classList.remove('hidden');
          setTimeout(() => document.getElementById('customRunName').focus(), 50);
        },

        saveCustomRun() {
          const name = document.getElementById('customRunName').value.trim();
          if (!name) return this.showToast('Introduce un nombre para la actividad.', 'error');
          pushUndo('Guardar actividad de running');
          const sys = document.querySelector('input[name="customRunSystem"]:checked')?.value || 'series';
          if (activeCustomRunContext) {
            const { dayIdx, sIdx } = activeCustomRunContext;
            const safeIdx = Number(sIdx) || 1;
            const day = getActiveWeek().days[dayIdx];
            if (day && day.run) {
              if (!day.run[`s${safeIdx}`]) day.run[`s${safeIdx}`] = { type: 'Personalizado...', km: 0, custom: '' };
              const session = day.run[`s${safeIdx}`];
              session.type = 'Personalizado...';
              session.custom = name;
              session.customSystem = sys;
              if ((day.run.sessions || 0) < safeIdx) day.run.sessions = safeIdx;
            }
          }
          app.closeModal('modalCustomRun');
          renderDailyHabits();
          renderHeaderAndKPIs();
          if (state.activeTab === 4) renderTab4();
          saveState();
        },

        // Modal de asignación muscular y cardio en gimnasio
        openCustomMuscleModal(dayIdx, sessionIdx, type) {
          activeCustomModalContext = { dayIdx, sessionIdx, type };
          const session = getActiveWeek().days[dayIdx][type][`s${sessionIdx}`];
          const curCustom = session.custom || '';
          document.getElementById('customWorkoutName').value = curCustom;

          const assigned = (Array.isArray(session.muscles) && session.muscles.length > 0)
            ? session.muscles
            : (curCustom ? (state.customWorkoutMuscles[curCustom.toLowerCase()] || []) : []);
          document.getElementById('muscleCheckboxesGrid').innerHTML = ALL_MUSCLE_GROUPS.map(m => `
            <label class="flex items-center gap-1.5 p-1.5 rounded subpanel-bg border cursor-pointer">
              <input type="checkbox" value="${m.id}" ${assigned.includes(m.id) ? 'checked' : ''} class="accent-theme-main muscle-chk" />
              <span>${m.label}</span>
            </label>
          `).join('');

          // Cargar datos de cardio si los tiene
          const cardio = session.cardio || { enabled: false, type: 'rodaje', km: 0 };
          const hasCardio = !!cardio.enabled;
          document.getElementById('customWorkoutHasCardio').checked = hasCardio;
          document.getElementById('customGymCardioDetails').classList.toggle('hidden', !hasCardio);
          const cardioRadio = document.querySelector(`input[name="customGymCardioType"][value="${cardio.type || 'rodaje'}"]`);
          if (cardioRadio) cardioRadio.checked = true;
          document.getElementById('customGymCardioKm').value = cardio.km || '';

          document.getElementById('customMuscleModal').classList.remove('hidden');
        },

        saveCustomWorkoutMuscles() {
          const name = document.getElementById('customWorkoutName').value.trim();
          if (!name) return this.showToast('Introduce un nombre para el entreno.', 'error');
          pushUndo('Guardar entreno personalizado');

          const checked = Array.from(document.querySelectorAll('.muscle-chk:checked')).map(el => el.value);
          state.customWorkoutMuscles[name.toLowerCase()] = checked;

          const hasCardio = document.getElementById('customWorkoutHasCardio').checked;
          const cardioType = document.querySelector('input[name="customGymCardioType"]:checked')?.value || 'rodaje';
          const cardioKm = parseFloat(document.getElementById('customGymCardioKm').value) || 0;

          if (activeCustomModalContext) {
            const { dayIdx, sessionIdx, type } = activeCustomModalContext;
            const session = getActiveWeek().days[dayIdx][type][`s${sessionIdx}`];
            session.custom = name;
            session.muscles = checked;
            session.cardio = {
              enabled: hasCardio,
              type: cardioType,
              km: cardioKm
            };
          }

          app.closeModal('customMuscleModal');
          renderApp();
          if (document.getElementById('anatomySvgContainer')) {
            document.getElementById('anatomySvgContainer').innerHTML = renderSvgAnatomy();
          }
          if (state.ui.selectedMuscle) {
            app.inspectMuscle(state.ui.selectedMuscle);
          }
          saveState();
        },

        // Resaltado simétrico/bilateral de grupos musculares al pasar el ratón (hover)
        hoverMuscle(mId) {
          const container = document.getElementById('anatomySvgContainer');
          if (!container) return;
          container.querySelectorAll('.muscle-hover').forEach(el => el.classList.remove('muscle-hover'));
          if (mId) {
            container.querySelectorAll(`[data-muscle="${mId}"]`).forEach(el => el.classList.add('muscle-hover'));
          }
        },

        // Inspector Muscular Interactivo con deselección al re-clickear
        inspectMuscle(mId) {
          if (state.ui.selectedMuscle === mId) {
            state.ui.selectedMuscle = null;
            app.closeModal('modalMuscleInspector');
            document.getElementById('anatomySvgContainer').innerHTML = renderSvgAnatomy();
            return;
          }
          state.ui.selectedMuscle = mId;
          const muscleObj = ALL_MUSCLE_GROUPS.find(m => m.id === mId);
          if (!muscleObj) return;

          const { hits, logs } = getMuscleStimulusHits();
          const count = hits[mId] || 0;

          document.getElementById('inspectorMuscleName').textContent = muscleObj.label;
          document.getElementById('inspectorMuscleCount').textContent = `${count.toFixed(1)} estímulos`;
          document.getElementById('inspectorMuscleDesc').textContent = muscleObj.desc;

          let badgeClass = 'bg-stone-200 dark:bg-slate-800 text-stone-600 dark:text-slate-300';
          let badgeText = 'Sin estímulo';
          if (count >= 3) { badgeClass = 'bg-theme-accent-soft text-theme-accent border border-theme-accent'; badgeText = 'Alta Carga'; }
          else if (count >= 2) { badgeClass = 'bg-theme-soft text-theme-main border border-theme'; badgeText = 'Óptimo'; }
          else if (count >= 1) { badgeClass = 'bg-theme-soft text-theme-main border border-theme'; badgeText = 'Estimulado'; }

          const badgeEl = document.getElementById('inspectorMuscleLevelBadge');
          badgeEl.className = `px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${badgeClass}`;
          badgeEl.textContent = badgeText;

          const logItems = logs[mId] || [];
          document.getElementById('inspectorWorkoutsList').innerHTML = logItems.length === 0 ? `<div class="text-slate-400 text-[11px]">— Sin actividad registrada esta semana —</div>` : logItems.map(l => `
            <div class="p-1 rounded subpanel-bg border text-[11px] flex items-center justify-between">
              <span>${l}</span>
            </div>
          `).join('');

          document.getElementById('inspectorSuggestedExercises').textContent = muscleObj.desc;
          document.getElementById('modalMuscleInspector').classList.remove('hidden');

          // Refrescar mapa para resaltar bilateralmente
          document.getElementById('anatomySvgContainer').innerHTML = renderSvgAnatomy();
        },

        adjustMuscleStimulus(delta) {
          const mId = state.ui.selectedMuscle;
          if (!mId) return;
          pushUndo('Ajustar estímulo muscular');
          state.manualMuscleStimulus[mId] = (state.manualMuscleStimulus[mId] || 0) + delta;
          app.inspectMuscle(mId);
          renderApp();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },

        // Estudio
        setDailyStudyReal(dayIdx, val) {
          this.ensureEditableWeek();
          pushUndo('Modificar horas de estudio');
          const w = getActiveWeek();
          if (!w) return;
          const oldDayVal = Number(w.studyRealHours[dayIdx]) || 0;
          const newDayVal = Math.max(0, parseFloat(val) || 0);
          const diff = parseFloat((newDayVal - oldDayVal).toFixed(1));
          w.studyRealHours[dayIdx] = newDayVal;

          if (!w.studyBySubject) w.studyBySubject = {};
          const subjectKeys = Object.keys(w.studyBySubject);
          let targetSub = state.pomo?.subjectId || state.pomo?.selectedSubject;
          if (!targetSub || !w.studyBySubject[targetSub]) {
            targetSub = subjectKeys.length > 0 ? subjectKeys[0] : 'Estudio General';
          }
          const curSubHrs = Number(w.studyBySubject[targetSub]) || 0;
          w.studyBySubject[targetSub] = Math.max(0, parseFloat((curSubHrs + diff).toFixed(1)));

          renderHeaderAndKPIs();
          renderDailyHabits();
          renderPomodoroUI();
          renderTab4();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },
        addStudyToDay(dayIdx, hrs, optionalSubject) {
          this.ensureEditableWeek();
          pushUndo('Añadir horas de estudio');
          playTickSound();
          const w = getActiveWeek();
          if (!w) return;
          const cur = Number(w.studyRealHours[dayIdx]) || 0;
          w.studyRealHours[dayIdx] = parseFloat((cur + hrs).toFixed(1));
          if (!w.studyBySubject) w.studyBySubject = {};
          let sub = optionalSubject || state.pomo?.subjectId || state.pomo?.selectedSubject;
          const subjectKeys = Object.keys(w.studyBySubject);
          if (!sub || (!w.studyBySubject[sub] && subjectKeys.length > 0 && !optionalSubject)) {
            sub = subjectKeys.length > 0 ? subjectKeys[0] : 'Estudio General';
          }
          w.studyBySubject[sub] = Math.max(0, parseFloat(((Number(w.studyBySubject[sub]) || 0) + hrs).toFixed(1)));

          renderHeaderAndKPIs();
          renderDailyHabits();
          renderPomodoroUI();
          renderTab4();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },

        setSubjectStudyHours(sub, val) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          if (!w) return;
          if (!w.studyBySubject) w.studyBySubject = {};

          const oldVal = Number(w.studyBySubject[sub]) || 0;
          const num = Math.max(0, parseFloat(Number(val).toFixed(1)) || 0);
          const diff = parseFloat((num - oldVal).toFixed(1));

          pushUndo(`Ajustar horas de ${sub}`);
          w.studyBySubject[sub] = num;

          // Sincronizar con el día de hoy para mantener la coherencia en el cómputo semanal y KPIs
          const todayIdx = (new Date().getDay() + 6) % 7;
          const curDayReal = Number(w.studyRealHours[todayIdx]) || 0;
          w.studyRealHours[todayIdx] = Math.max(0, parseFloat((curDayReal + diff).toFixed(1)));

          renderHeaderAndKPIs();
          renderDailyHabits();
          renderPomodoroUI();
          renderTab4();
          if (typeof renderTab2 === 'function') renderTab2();
          if (typeof renderSubjectStudyStatsModal === 'function') renderSubjectStudyStatsModal();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
          this.showToast(`Horas de "${sub}": ${formatHoursToHMin(num)}`, 'info');
        },

        adjustSubjectStudyHours(sub, delta) {
          const w = getActiveWeek();
          if (!w) return;
          const cur = (w.studyBySubject && Number(w.studyBySubject[sub])) || 0;
          const target = Math.max(0, parseFloat((cur + delta).toFixed(1)));
          this.setSubjectStudyHours(sub, target);
        },

        async promptSetSubjectStudyHours(sub) {
          const w = getActiveWeek();
          const cur = (w && w.studyBySubject && Number(w.studyBySubject[sub])) || 0;
          const val = await this.showPrompt({
            title: `Ajustar Horas: ${sub}`,
            message: `Introduce las horas totales dedicadas a esta materia en la semana actual:`,
            defaultValue: cur.toFixed(1),
            placeholder: 'Ej: 3.5'
          });
          if (val !== null && val !== undefined) {
            const cleanVal = String(val).replace(',', '.').trim();
            const num = parseFloat(cleanVal);
            if (!isNaN(num) && num >= 0) {
              app.setSubjectStudyHours(sub, num);
            }
          }
        },

        openSubjectStudyStatsModal() {
          renderSubjectStudyStatsModal();
          this.openModal('modalSubjectStudyStats');
        },

        openKpi1BlocksModal() {
          renderKpi1BlocksModal();
          this.openModal('modalKpi1Blocks');
        },

        openKpi3AttendanceModal() {
          renderKpi3AttendanceModal();
          this.openModal('modalKpi3Attendance');
        },

        openKpi4BudgetModal() {
          renderKpi4BudgetModal();
          this.openModal('modalKpi4Budget');
        },

        // Asistencia y Nutrición
        cycleAttendance(dayIdx, classIdx) {
          this.ensureEditableWeek();
          const day = getActiveWeek()?.days?.[dayIdx];
          if (!day || !day.attendance) return;
          const item = day.attendance[classIdx];
          if (!item) return;
          pushUndo('Cambiar asistencia a clase');
          playTickSound();
          const cycle = ['pending', 'present', 'absent', 'holiday'];
          item.status = cycle[(cycle.indexOf(item.status) + 1) % cycle.length];
          renderDailyHabits();
          renderHeaderAndKPIs();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },
        cycleNutrition(dayIdx) {
          this.ensureEditableWeek();
          pushUndo('Cambiar estado de nutrición');
          playTickSound();
          const item = getActiveWeek().days[dayIdx];
          const cycle = ['pending', 'success', 'fail'];
          item.nutrition = cycle[(cycle.indexOf(item.nutrition) + 1) % cycle.length];
          if (item.nutrition === 'success') {
            item.nutritionScore = 1.0;
          } else if (item.nutrition === 'fail') {
            item.nutritionScore = 0;
          } else {
            item.nutritionScore = 0;
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },
        syncNutritionDisplays(dayIdx) {
          const w = getActiveWeek();
          if (!w || !w.days || !w.days[dayIdx]) return;
          const day = w.days[dayIdx];
          const targetKcal = Number(w.goals.nutri?.kcal) || 2800;
          const phase = w.goals.nutri?.phase || 'volumen';
          const margin = Number(w.goals.nutri?.margin) || 150;
          const ev = evalNutritionStatus(day.nutritionKcal, targetKcal, phase, margin);
          const dayKcal = Number(day.nutritionKcal) || 0;
          const dayProt = (day.nutritionProt !== null && day.nutritionProt !== undefined && day.nutritionProt !== '') ? Number(day.nutritionProt) : null;
          const kcalDiff = dayKcal > 0 ? Math.round(dayKcal - targetKcal) : 0;

          const activeEl = document.activeElement;
          const todayInp = document.getElementById(`todayKcalInput_${dayIdx}`);
          if (todayInp && activeEl !== todayInp) {
            todayInp.value = day.nutritionKcal != null ? day.nutritionKcal : '';
          }
          const weekInp = document.getElementById(`weekKcalInput_${dayIdx}`);
          if (weekInp && activeEl !== weekInp) {
            weekInp.value = day.nutritionKcal != null ? day.nutritionKcal : '';
          }

          const tier3El = document.getElementById(`todayKcalTier3_${dayIdx}`);
          if (tier3El) {
            tier3El.textContent = `${day.nutritionKcal ? day.nutritionKcal + ' kcal' : 'Kcal'}${dayProt != null ? ' · ' + dayProt + 'g P' : ''}`;
          }

          const diffEl = document.getElementById(`todayNutriDiffText_${dayIdx}`);
          if (diffEl) {
            diffEl.className = `text-[10px] font-mono ${dayKcal === 0 ? 'text-stone-400' : (Math.abs(kcalDiff) <= margin ? 'text-theme-positive' : 'text-theme-negative')} font-bold`;
            diffEl.textContent = dayKcal > 0 ? `${kcalDiff > 0 ? '+' + kcalDiff : kcalDiff} kcal` : '';
          }

          const badgeEl = document.getElementById(`todayNutriEvalBadge_${dayIdx}`);
          if (badgeEl) {
            badgeEl.className = `px-2 py-0.5 rounded-lg border text-[10px] font-bold ${ev.badgeClass} shrink-0`;
            badgeEl.textContent = ev.label;
          }

          const todayBtn = document.getElementById(`todayNutriStatusBtn_${dayIdx}`);
          if (todayBtn) {
            todayBtn.className = `px-2.5 py-1 rounded-lg border font-bold text-xs ${day.nutrition === 'success' ? 'bg-theme-main text-white border-theme-main' : (day.nutrition === 'fail' ? 'bg-theme-accent text-white border-theme-accent' : 'subpanel-bg text-stone-500 dark:text-slate-400')} active:translate-y-0.5 transition flex items-center justify-center gap-1.5 cursor-pointer`;
            todayBtn.innerHTML = day.nutrition === 'success'
              ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> <span>Cumplido</span>'
              : (day.nutrition === 'fail'
                ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> <span>No cumplido</span>'
                : '<span class="w-3.5 h-3.5 rounded border border-stone-400 dark:border-slate-500 inline-block"></span> <span>Pendiente</span>');
          }

          const weekBtn = document.getElementById(`weekNutriStatusBtn_${dayIdx}`);
          if (weekBtn) {
            let btnClass = ev.badgeClass;
            let badgeIcon = '<span class="w-2 h-2 rounded-xs border border-stone-400 dark:border-slate-500 inline-block"></span>';
            let diffText = ev.status === 'pending' ? '—' : (ev.diff > 0 ? `+${ev.diff}` : `${ev.diff}`);
            if (day.nutrition === 'success') {
              btnClass = 'bg-theme-main/15 text-theme-main border-theme-main/40 dark:bg-theme-main/25';
              badgeIcon = '<svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';
              if (diffText === '—') diffText = 'OK';
            } else if (day.nutrition === 'fail') {
              btnClass = 'bg-theme-accent/15 text-theme-accent border-theme-accent/40 dark:bg-theme-accent/25';
              badgeIcon = '<svg class="w-2.5 h-2.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
              if (diffText === '—') diffText = 'X';
            } else if (ev.status !== 'pending') {
              badgeIcon = ev.score >= 0.8
                ? '<svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>'
                : '<svg class="w-2.5 h-2.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
            }
            weekBtn.className = `w-full py-0.5 rounded border text-[8px] flex items-center justify-center gap-1 ${btnClass}`;
            weekBtn.title = `${ev.label} (Clic para alternar estado)`;
            weekBtn.innerHTML = `<span class="flex items-center justify-center">${badgeIcon}</span><span class="font-mono text-[7.5px] font-bold">${diffText}</span>`;
          }

          const summaryCell = document.getElementById('weekNutriSummaryCell');
          if (summaryCell && typeof calculateWeekMetrics === 'function' && typeof renderProgressCell === 'function') {
            const m = calculateWeekMetrics(w);
            const st = (typeof calculateStreaks === 'function') ? calculateStreaks() : { nutri: 0 };
            const validNutriDays = w.days.filter(d => (d.nutritionScore !== undefined ? d.nutritionScore >= 0.8 : d.nutrition === 'success')).length;
            summaryCell.innerHTML = renderProgressCell(m.nutriPct, `${validNutriDays}/${w.goals.nutri?.minDays || 6}d`, st.nutri);
          }
        },
        _applyNutritionValue(dayIdx, valStr, pushUndoFlag = false) {
          const w = getActiveWeek();
          if (!w || !w.days || !w.days[dayIdx]) return false;
          const trimmed = (valStr != null) ? String(valStr).trim() : '';
          if (trimmed === '') {
            if (pushUndoFlag) pushUndo('Borrar calorías');
            w.days[dayIdx].nutritionKcal = null;
            w.days[dayIdx].nutrition = 'pending';
            w.days[dayIdx].nutritionScore = 0;
            return true;
          }
          const parsed = (typeof parseNumericExpression === 'function') ? parseNumericExpression(trimmed) : parseFloat(trimmed);
          if (isNaN(parsed) || parsed < 0) return false;
          const rounded = Math.max(0, Math.min(20000, Math.round(parsed)));
          if (pushUndoFlag) pushUndo('Modificar calorías');
          const day = w.days[dayIdx];
          day.nutritionKcal = rounded > 0 ? rounded : null;
          if (day.nutritionKcal !== null) {
            const ev = evalNutritionStatus(day.nutritionKcal, w.goals.nutri?.kcal, w.goals.nutri?.phase, w.goals.nutri?.margin);
            day.nutrition = ev.status === 'pending' ? 'pending' : (ev.score >= 0.8 ? 'success' : 'fail');
            day.nutritionScore = ev.score;
          } else {
            day.nutrition = 'pending';
            day.nutritionScore = 0;
          }
          return true;
        },
        onKcalTyping(dayIdx, valStr) {
          this.ensureEditableWeek();
          if (this._applyNutritionValue(dayIdx, valStr, false)) {
            this.syncNutritionDisplays(dayIdx);
            renderHeaderAndKPIs();
            saveState(true);
          }
        },
        commitDayKcal(dayIdx, valStr, sourceEl) {
          this.ensureEditableWeek();
          const ok = this._applyNutritionValue(dayIdx, valStr, true);
          if (ok && sourceEl && getActiveWeek().days[dayIdx].nutritionKcal != null) {
            sourceEl.value = getActiveWeek().days[dayIdx].nutritionKcal;
          }
          this.syncNutritionDisplays(dayIdx);
          renderHeaderAndKPIs();
          const actId = document.activeElement?.id || '';
          const typingNutri = actId.startsWith('todayKcalInput_') || actId.startsWith('weekKcalInput_') || actId.startsWith('todayProtInput_');
          if (!typingNutri && window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },
        adjustDayKcal(dayIdx, delta) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          const cur = Number(w.days[dayIdx]?.nutritionKcal) || 0;
          const next = Math.max(0, Math.round(cur + delta));
          this._applyNutritionValue(dayIdx, String(next), true);
          const todayInp = document.getElementById(`todayKcalInput_${dayIdx}`);
          if (todayInp) todayInp.value = next > 0 ? next : '';
          const weekInp = document.getElementById(`weekKcalInput_${dayIdx}`);
          if (weekInp) weekInp.value = next > 0 ? next : '';
          this.syncNutritionDisplays(dayIdx);
          renderHeaderAndKPIs();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },
        onProtTyping(dayIdx, valStr) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          if (!w || !w.days || !w.days[dayIdx]) return;
          const trimmed = (valStr != null) ? String(valStr).trim() : '';
          if (trimmed === '') {
            w.days[dayIdx].nutritionProt = null;
          } else {
            const parsed = (typeof parseNumericExpression === 'function') ? parseNumericExpression(trimmed) : parseFloat(trimmed);
            if (isNaN(parsed) || parsed < 0) return;
            w.days[dayIdx].nutritionProt = Math.min(600, Math.round(parsed));
          }
          this.syncNutritionDisplays(dayIdx);
          saveState(true);
        },
        commitDayProt(dayIdx, valStr, sourceEl) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          if (!w || !w.days || !w.days[dayIdx]) return;
          const trimmed = (valStr != null) ? String(valStr).trim() : '';
          if (trimmed === '') {
            pushUndo('Borrar proteína');
            w.days[dayIdx].nutritionProt = null;
          } else {
            const parsed = (typeof parseNumericExpression === 'function') ? parseNumericExpression(trimmed) : parseFloat(trimmed);
            if (!isNaN(parsed) && parsed >= 0) {
              pushUndo('Modificar proteína');
              w.days[dayIdx].nutritionProt = Math.min(600, Math.round(parsed));
              if (sourceEl) sourceEl.value = w.days[dayIdx].nutritionProt;
            }
          }
          this.syncNutritionDisplays(dayIdx);
          saveState();
        },
        setDayKcal(dayIdx, val) {
          this.commitDayKcal(dayIdx, val, null);
        },

        // Gasto Rápido
        syncCategoryDefaultExclusion(selectId, checkboxId) {
          const sel = document.getElementById(selectId);
          const chk = document.getElementById(checkboxId);
          if (!sel || !chk) return;
          const meta = (typeof resolveCategoryMeta === 'function') ? resolveCategoryMeta(sel.value) : null;
          chk.checked = Boolean(meta && meta.excludeFromWeeklyByDefault);
        },

        toggleExpenseWeeklyExclusion(id) {
          const w = getActiveWeek();
          if (!w || !Array.isArray(w.expenses)) return;
          const exp = w.expenses.find(e => e && e.id === id);
          if (!exp) return;
          pushUndo('Cambiar exclusión de límite semanal');
          exp.excludeFromWeeklyLimit = !exp.excludeFromWeeklyLimit;
          renderApp();
          saveState();
          this.showToast(
            exp.excludeFromWeeklyLimit
              ? `"${exp.concept}" marcado como puntual (excluido del límite semanal).`
              : `"${exp.concept}" incluido de nuevo en el límite semanal.`,
            'info',
            2600,
            { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() }
          );
        },

        submitQuickExpense() {
          const amt = parseFloat(document.getElementById('quickAmount').value);
          const concept = document.getElementById('quickConcept').value.trim();
          const cat = document.getElementById('quickCategory').value;
          const dayIdx = parseInt(document.getElementById('quickDaySelect').value, 10);
          const exclEl = document.getElementById('quickExcludeWeekly');
          const excludeFromWeeklyLimit = exclEl ? Boolean(exclEl.checked) : Boolean(typeof resolveCategoryMeta === 'function' && resolveCategoryMeta(cat).excludeFromWeeklyByDefault);

          if (isNaN(amt) || amt <= 0 || !concept) return this.showToast('Introduce un importe válido y concepto.', 'error');

          pushUndo('Añadir gasto rápido');
          const newExp = {
            id: 'exp_' + Date.now(),
            dayIndex: dayIdx,
            amount: amt,
            concept: concept,
            category: cat,
            excludeFromWeeklyLimit,
            timestamp: new Date().toISOString()
          };

          getActiveWeek().expenses.push(newExp);
          if (!state.dictionary.frequentConcepts) state.dictionary.frequentConcepts = [];
          if (!state.dictionary.frequentConcepts.some(x => x.toLowerCase() === concept.toLowerCase())) {
            state.dictionary.frequentConcepts.push(concept);
          }

          document.getElementById('quickAmount').value = '';
          document.getElementById('quickConcept').value = '';
          playTone(600, 0.08, 'sine', 0.15);
          renderApp();
          saveState();
        },

        fillQuickConcept(c) {
          document.getElementById('quickConcept').value = c;
          document.getElementById('quickAmount').focus();
        },

        removeFrequentConcept(c) {
          state.dictionary.frequentConcepts = state.dictionary.frequentConcepts.filter(x => x !== c);
          renderQuickExpensesUI();
          saveState();
        },

        fillTab3Concept(c) {
          const conceptInp = document.getElementById('tab3InlineConcept');
          if (conceptInp) conceptInp.value = c;
          app.renderTab3ConceptChips(c);
          const learnedCat = findLearnedCategoryForConcept(c);
          if (learnedCat && applyLearnedCategoryToSelect(document.getElementById('tab3InlineCategory'), learnedCat)) {
            this.syncCategoryDefaultExclusion('tab3InlineCategory', 'tab3InlineExcludeWeekly');
          }
          const amtInp = document.getElementById('tab3InlineAmount');
          if (amtInp) amtInp.focus();
        },

        onTab3ConceptInput(val) {
          app.renderTab3ConceptChips(val);
          if (val && val.trim().length >= 2) {
            const learnedCat = findLearnedCategoryForConcept(val);
            if (learnedCat && applyLearnedCategoryToSelect(document.getElementById('tab3InlineCategory'), learnedCat)) {
              this.syncCategoryDefaultExclusion('tab3InlineCategory', 'tab3InlineExcludeWeekly');
            }
          }
        },

        renderTab3ConceptChips(filterQuery = '') {
          const tab3Chips = document.getElementById('tab3FrequentConceptChips');
          if (!tab3Chips) return;
          const filtered = getMatchingExpenseConcepts(filterQuery);
          const q = (filterQuery || '').trim();
          if (filtered.length === 0) {
            tab3Chips.innerHTML = q ? `<span class="text-[10px] text-stone-400 dark:text-slate-500 italic py-0.5">Sin coincidencias previas (se creará "${escapeHtml(filterQuery)}")</span>` : '';
          } else {
            tab3Chips.innerHTML = filtered.slice(0, 10).map(item => {
              const c = item.concept;
              const cleanCat = item.category ? ((typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(item.category) : item.category.replace(/^[^\s]+\s*/, '')) : '';
              const catLabel = cleanCat ? `<span class="opacity-60 text-[9px] ml-1">(${escapeHtml(cleanCat)})</span>` : '';
              return `
                <button type="button" onclick="app.fillTab3Concept('${escapeHtml(c)}')" class="inline-flex items-center px-2 py-0.5 rounded-lg subpanel-bg border hover:border-theme text-[11px] font-medium text-theme-main transition active:scale-95">
                  <span>${escapeHtml(c)}</span>${catLabel}
                </button>
              `;
            }).join('');
          }
        },

        openEditExpenseModal(id) {
          const w = getActiveWeek();
          const exp = w.expenses.find(e => e.id === id);
          if (!exp) return;
          document.getElementById('editExpenseId').value = exp.id;
          document.getElementById('editExpenseConcept').value = exp.concept || '';
          document.getElementById('editExpenseAmount').value = exp.amount || '';

          const expCleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(exp.category || '') : (exp.category || '');
          const catSelect = document.getElementById('editExpenseCategory');
          catSelect.innerHTML = (state.financeSettings.customCategories || []).map(c => {
            const cleanN = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : c.name;
            const isSel = cleanN.toLowerCase() === expCleanCat.toLowerCase();
            return `<option value="${escapeHtml(cleanN)}" ${isSel ? 'selected' : ''}>${escapeHtml(cleanN)}</option>`;
          }).join('');

          const daySelect = document.getElementById('editExpenseDay');
          daySelect.innerHTML = DAYS.map((d, i) => `
            <option value="${i}" ${i === Number(exp.dayIndex) ? 'selected' : ''}>${d}</option>
          `).join('');

          const exclChk = document.getElementById('editExpenseExcludeWeekly');
          if (exclChk) exclChk.checked = Boolean(exp.excludeFromWeeklyLimit);

          document.getElementById('modalEditExpense').classList.remove('hidden');
        },

        saveEditedExpense() {
          const id = document.getElementById('editExpenseId').value;
          const concept = document.getElementById('editExpenseConcept').value.trim();
          const amt = parseNumericExpression(document.getElementById('editExpenseAmount')?.value);
          const cat = document.getElementById('editExpenseCategory').value;
          const dayIdx = parseInt(document.getElementById('editExpenseDay').value, 10);
          const excludeFromWeeklyLimit = Boolean(document.getElementById('editExpenseExcludeWeekly')?.checked);

          if (!concept || isNaN(amt) || amt <= 0) return this.showToast('Introduce un importe válido y concepto.', 'error');

          pushUndo('Editar gasto');
          const w = getActiveWeek();
          const exp = w.expenses.find(e => e.id === id);
          if (exp) {
            exp.concept = concept;
            exp.amount = amt;
            exp.category = cat;
            exp.dayIndex = dayIdx;
            exp.excludeFromWeeklyLimit = excludeFromWeeklyLimit;
            if (!state.dictionary.frequentConcepts.includes(concept)) state.dictionary.frequentConcepts.push(concept);
          }
          app.closeModal('modalEditExpense');
          renderApp();
          saveState();
        },

        deleteExpense(id) {
          const w = getActiveWeek();
          const idx = w.expenses.findIndex(e => e.id === id);
          if (idx !== -1) {
            pushUndo('Eliminar gasto');
            lastDeletedItem = { type: 'expense', item: w.expenses[idx] };
            w.expenses.splice(idx, 1);
            showUndoToast('Gasto eliminado.');
            renderApp();
            saveState();
          }
        },

        // Métodos del Panel Lateral Derecho del Dock (100% VH - Flujo Natural)
        activeDockTool: null,

        openDockSidebar(mode) {
          const sidebar = document.getElementById('dockRightSidebar');
          const titleEl = document.getElementById('dockRightSidebarTitle');
          const iconEl = document.getElementById('dockRightSidebarIcon');
          const pomoWin = document.getElementById('dockPomoWindow');
          const expWin = document.getElementById('dockExpenseWindow');
          const customBox = document.getElementById('dockRightSidebarCustomContent');
          if (!sidebar) return;

          this.syncPeripheralPanels('dock');
          this.activeDockTool = mode;
          sidebar.classList.remove('hidden');
          document.body.classList.add('dock-sidebar-open');
          this.updateMobileSheetBackdrop();
          this.syncDockActivePills();

          // Ocultar todos los paneles internos por defecto y aparcar widgets de forma segura sin destruir elementos del tablero
          if (pomoWin) pomoWin.classList.add('hidden');
          if (expWin) expWin.classList.add('hidden');
          if (customBox) {
            customBox.classList.add('hidden');
            Array.from(customBox.children).forEach(child => {
              if (child && child.getAttribute('data-is-clone') === 'true') {
                child.remove();
              } else if (child && child.id && window.WidgetsRegistry) {
                const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
                const shouldBeMounted = (ws && ws.grid && ws.grid[child.id]) || (state.globalSidebar && state.globalSidebar.widgets && state.globalSidebar.widgets.includes(child.id));
                if (shouldBeMounted && window.WorkspacesManager) {
                  window.WorkspacesManager.mountActiveWorkspace();
                } else {
                  window.WidgetsRegistry.parkWidget(child.id);
                }
              }
            });
            customBox.innerHTML = '';
          }

          const bodyEl = document.getElementById('dockRightSidebarBody');
          if (bodyEl) {
            bodyEl.classList.add('dock-body-centered');
          }

          if (mode === 'pomo') {
            if (pomoWin) pomoWin.classList.remove('hidden');
            if (titleEl) titleEl.textContent = 'Enfoque Pomodoro';
            if (iconEl) iconEl.innerHTML = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
            const pill = document.getElementById('dockPomoPill');
            if (pill) pill.classList.add('dock-pill-active');
          } else if (mode === 'expense') {
            if (expWin) expWin.classList.remove('hidden');
            if (titleEl) titleEl.textContent = 'Registro de Gasto Rápido';
            if (iconEl) iconEl.innerHTML = `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>`;
            const pill = document.getElementById('dockExpensePill');
            if (pill) pill.classList.add('dock-pill-active');
            renderDockExpenseUI();
            setTimeout(() => {
              const inp = document.getElementById('dockExpenseAmount');
              if (inp) inp.focus();
            }, 60);
          } else {
            // Widget dinámico
            if (customBox) {
              customBox.classList.remove('hidden');
              const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(mode) : { name: mode, iconSvg: '' };
              if (titleEl) titleEl.textContent = def.name || mode;
              if (iconEl) iconEl.innerHTML = def.iconSvg || `<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>`;
              
              if (window.WidgetsRegistry) {
                let mountedEl;
                if (window.WidgetsRegistry.mountWidgetClone) {
                  mountedEl = window.WidgetsRegistry.mountWidgetClone(mode, customBox, 'dock');
                } else {
                  mountedEl = window.WidgetsRegistry.mountWidget(mode, customBox);
                }
                if (mountedEl) {
                  mountedEl.setAttribute('data-cols', '3');
                  mountedEl.classList.add('card-mode-compact');
                  mountedEl.style.gridColumn = '';
                  mountedEl.style.gridRow = '';
                  mountedEl.style.width = '100%';
                  mountedEl.style.height = 'auto';
                  mountedEl.style.maxHeight = 'calc(100vh - 120px)';
                  mountedEl.style.margin = 'auto 0';
                  mountedEl.style.flex = '0 0 auto';
                  if (mode === 'interactiveListsPanel' && typeof renderListsTree === 'function') {
                    renderListsTree();
                  }
                }
              }
            }
            const pill = document.querySelector(`[data-dock-pill-id="${mode}"]`);
            if (pill) pill.classList.add('dock-pill-active');
          }

          if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
            setTimeout(() => {
              window.GridEngine.applyGridLayout();
            }, 50);
          }
        },

        closeDockSidebar() {
          const sidebar = document.getElementById('dockRightSidebar');
          if (sidebar) sidebar.classList.add('hidden');
          this.activeDockTool = null;
          document.body.classList.remove('dock-sidebar-open');
          this.updateMobileSheetBackdrop();
          this.syncDockActivePills();
          const pomoWin = document.getElementById('dockPomoWindow');
          const expWin = document.getElementById('dockExpenseWindow');
          if (pomoWin) pomoWin.classList.add('hidden');
          if (expWin) expWin.classList.add('hidden');
          const customBox = document.getElementById('dockRightSidebarCustomContent');
          if (customBox) {
            customBox.classList.add('hidden');
            Array.from(customBox.children).forEach(child => {
              if (child && child.getAttribute('data-is-clone') === 'true') {
                child.remove();
              } else if (child && child.id && window.WidgetsRegistry) {
                const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
                const shouldBeMounted = (ws && ws.grid && ws.grid[child.id]) || (state.globalSidebar && state.globalSidebar.widgets && state.globalSidebar.widgets.includes(child.id));
                if (shouldBeMounted && window.WorkspacesManager) {
                  window.WorkspacesManager.mountActiveWorkspace();
                } else {
                  window.WidgetsRegistry.parkWidget(child.id);
                }
              }
            });
            customBox.innerHTML = '';
          }
          if (window.WorkspacesManager) {
            window.WorkspacesManager.mountActiveWorkspace();
          }
          if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
            window.GridEngine.applyGridLayout();
          }
          if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
            setTimeout(() => {
              window.GridEngine.applyGridLayout();
            }, 50);
          }
        },

        toggleDockPomo(forceOpen = null) {
          const sidebar = document.getElementById('dockRightSidebar');
          const isVisible = sidebar && !sidebar.classList.contains('hidden');
          if (forceOpen === false || (forceOpen === null && isVisible && this.activeDockTool === 'pomo')) {
            this.closeDockSidebar();
          } else if (forceOpen === true || (forceOpen === null && (!isVisible || this.activeDockTool !== 'pomo'))) {
            this.openDockSidebar('pomo');
          }
        },

        _quickTaskState: {
          cat: 'entregas',
          pinned: false,
          datePreset: 'none',
          manualDate: false,
          manualTime: false
        },

        _formatLocalIsoDate(d) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        },

        toggleDockQuickTask(forceOpen = null) {
          const modal = document.getElementById('modalQuickTask');
          const isVisible = modal && !modal.classList.contains('hidden');
          if (forceOpen === false || (forceOpen === null && isVisible)) {
            this.closeModal('modalQuickTask');
          } else {
            this.openQuickTaskModal();
          }
        },

        openQuickTaskModal() {
          this.closeAllContextMenus?.();
          const defaultCat = (state.ui && ['entregas', 'notas', 'compras', 'objetivos'].includes(state.ui.listTab))
            ? state.ui.listTab
            : 'entregas';
          this._quickTaskState = {
            cat: defaultCat,
            pinned: false,
            datePreset: 'none',
            manualDate: false,
            manualTime: false
          };
          const titleEl = document.getElementById('quickTaskTitleInput');
          const dateEl = document.getElementById('quickTaskDateInput');
          const timeEl = document.getElementById('quickTaskTimeInput');
          const noteEl = document.getElementById('quickTaskNoteInput');
          const hintEl = document.getElementById('quickTaskSmartHint');
          if (titleEl) titleEl.value = '';
          if (dateEl) dateEl.value = '';
          if (timeEl) {
            timeEl.value = '';
            if (!timeEl.dataset.qtBound) {
              timeEl.dataset.qtBound = '1';
              timeEl.addEventListener('input', () => {
                if (this._quickTaskState) this._quickTaskState.manualTime = true;
              });
            }
          }
          if (noteEl) noteEl.value = '';
          if (hintEl) {
            hintEl.textContent = '';
            hintEl.classList.add('hidden');
          }
          this.setQuickTaskCategory(defaultCat);
          this._quickTaskState.manualDate = false;
          this._syncQuickTaskDateChips('none');
          this._syncQuickTaskPinUI();
          this.openModal('modalQuickTask');
          this.syncDockActivePills();
          setTimeout(() => { if (titleEl) titleEl.focus(); }, 50);
        },

        setQuickTaskCategory(cat) {
          if (!this._quickTaskState) this._quickTaskState = { cat: 'entregas', pinned: false, datePreset: 'none', manualDate: false, manualTime: false };
          this._quickTaskState.cat = cat || 'entregas';
          document.querySelectorAll('#quickTaskCatPills [data-qt-cat]').forEach(btn => {
            const active = btn.getAttribute('data-qt-cat') === this._quickTaskState.cat;
            btn.className = active
              ? 'py-1.5 px-2 rounded-xl border font-bold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer bg-theme-main text-white border-theme-main'
              : 'py-1.5 px-2 rounded-xl border font-semibold text-[11px] flex items-center justify-center gap-1 transition cursor-pointer subpanel-bg text-stone-600 dark:text-slate-300 hover:border-theme-main';
          });
          this.renderQuickTaskParentOptions();
        },

        renderQuickTaskParentOptions() {
          const sel = document.getElementById('quickTaskParentSelect');
          if (!sel) return;
          const cat = this._quickTaskState?.cat || 'entregas';
          const listArr = (state.lists && Array.isArray(state.lists[cat])) ? state.lists[cat] : [];
          let opts = '<option value="">Raíz de la lista</option>';
          const walk = (nodes, depth) => {
            if (!Array.isArray(nodes) || depth > 2) return;
            nodes.forEach(n => {
              if (!n || n.archived) return;
              const isDone = n.done === true || n.status === 'done' || n.status === 'completed';
              if (isDone && !n.isContainer) return;
              const prefix = depth === 0 ? '' : '↳ ';
              const tag = n.isContainer ? ' [Carpeta]' : '';
              opts += `<option value="${escapeHtml(n.id)}">${prefix}${escapeHtml(n.title || 'Sin título')}${tag}</option>`;
              if (Array.isArray(n.children) && n.children.length > 0 && depth < 1) {
                walk(n.children, depth + 1);
              }
            });
          };
          walk(listArr, 0);
          sel.innerHTML = opts;
        },

        parseQuickTaskNaturalText(rawText) {
          const text = String(rawText || '');
          let cleaned = text;
          let detectedDate = '';
          let detectedPreset = '';
          let detectedLabel = '';
          let detectedTime = '';

          const now = new Date();
          const addDaysIso = (days) => {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
            return this._formatLocalIsoDate(d);
          };

          // Detectar hora HH:MM (ej. 18:00 o 9:30)
          const timeMatch = cleaned.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
          if (timeMatch) {
            detectedTime = `${String(timeMatch[1]).padStart(2, '0')}:${timeMatch[2]}`;
            cleaned = cleaned.replace(timeMatch[0], ' ');
          }

          // Detectar fecha natural básica
          if (/\bpasado\s+mañana\b/i.test(cleaned)) {
            detectedDate = addDaysIso(2);
            detectedLabel = 'Pasado mañana';
            cleaned = cleaned.replace(/\bpasado\s+mañana\b/i, ' ');
          } else if (/\bmañana\b/i.test(cleaned)) {
            detectedDate = addDaysIso(1);
            detectedPreset = 'tomorrow';
            detectedLabel = 'Mañana';
            cleaned = cleaned.replace(/\bmañana\b/i, ' ');
          } else if (/\bhoy\b/i.test(cleaned)) {
            detectedDate = addDaysIso(0);
            detectedPreset = 'today';
            detectedLabel = 'Hoy';
            cleaned = cleaned.replace(/\bhoy\b/i, ' ');
          } else {
            const wdMap = { lunes: 1, martes: 2, miercoles: 3, miércoles: 3, jueves: 4, viernes: 5, sabado: 6, sábado: 6, domingo: 0 };
            const wdRegex = /\b(?:el\s+|pr[oó]x(?:imo)?\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i;
            const wdMatch = cleaned.match(wdRegex);
            if (wdMatch) {
              const targetDow = wdMap[wdMatch[1].toLowerCase()];
              const curDow = now.getDay();
              let diff = (targetDow - curDow + 7) % 7;
              if (diff === 0) diff = 7;
              detectedDate = addDaysIso(diff);
              detectedLabel = wdMatch[1].charAt(0).toUpperCase() + wdMatch[1].slice(1).toLowerCase();
              if (targetDow === 1) detectedPreset = 'monday';
              cleaned = cleaned.replace(wdMatch[0], ' ');
            }
          }

          cleaned = cleaned.replace(/\s+/g, ' ').trim();
          return { cleanTitle: cleaned, date: detectedDate, preset: detectedPreset, label: detectedLabel, time: detectedTime };
        },

        handleQuickTaskTitleInput(val) {
          if (!this._quickTaskState) return;
          const parsed = this.parseQuickTaskNaturalText(val);
          const dateEl = document.getElementById('quickTaskDateInput');
          const timeEl = document.getElementById('quickTaskTimeInput');
          const hintEl = document.getElementById('quickTaskSmartHint');

          if (!this._quickTaskState.manualDate && dateEl) {
            dateEl.value = parsed.date || '';
            this._syncQuickTaskDateChips(parsed.preset || (parsed.date ? 'pick' : 'none'));
          }
          if (!this._quickTaskState.manualTime && timeEl) {
            timeEl.value = parsed.time || '';
          }
          if (hintEl) {
            const parts = [];
            if (!this._quickTaskState.manualDate && parsed.label) parts.push(parsed.label);
            if (!this._quickTaskState.manualTime && parsed.time) parts.push(parsed.time);
            if (parts.length > 0 && parsed.cleanTitle) {
              hintEl.textContent = `Detectado: ${parts.join(' · ')}`;
              hintEl.classList.remove('hidden');
            } else {
              hintEl.textContent = '';
              hintEl.classList.add('hidden');
            }
          }
        },

        setQuickTaskDatePreset(preset) {
          if (!this._quickTaskState) this._quickTaskState = { cat: 'entregas', pinned: false, datePreset: 'none', manualDate: false, manualTime: false };
          this._quickTaskState.manualDate = (preset !== 'none');
          const dateEl = document.getElementById('quickTaskDateInput');
          const now = new Date();
          let val = '';
          if (preset === 'today') {
            val = this._formatLocalIsoDate(now);
          } else if (preset === 'tomorrow') {
            val = this._formatLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
          } else if (preset === 'monday') {
            const cur = now.getDay();
            const diff = cur === 1 ? 7 : ((8 - cur) % 7 || 7);
            val = this._formatLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff));
          } else {
            this._quickTaskState.manualDate = false;
          }
          if (dateEl) dateEl.value = val;
          this._syncQuickTaskDateChips(preset);
        },

        openQuickTaskCustomDate() {
          if (!this._quickTaskState) this._quickTaskState = { cat: 'entregas', pinned: false, datePreset: 'none', manualDate: false, manualTime: false };
          this._quickTaskState.manualDate = true;
          const dateEl = document.getElementById('quickTaskDateInput');
          if (dateEl) this.openCustomDatePicker(dateEl);
        },

        syncQuickTaskDateUI() {
          const val = (document.getElementById('quickTaskDateInput')?.value || '').trim();
          if (this._quickTaskState) this._quickTaskState.manualDate = !!val;
          this._syncQuickTaskDateChips(val ? 'pick' : 'none');
        },

        _syncQuickTaskDateChips(activePreset) {
          if (this._quickTaskState) this._quickTaskState.datePreset = activePreset || 'none';
          document.querySelectorAll('#quickTaskDateChips [data-qt-date]').forEach(btn => {
            const p = btn.getAttribute('data-qt-date');
            const isAct = p === activePreset;
            btn.className = isAct
              ? 'px-2.5 py-1 rounded-lg border text-[10.5px] font-bold cursor-pointer bg-theme-main text-white border-theme-main flex items-center gap-1'
              : 'px-2.5 py-1 rounded-lg border text-[10.5px] font-semibold cursor-pointer panel-bg text-stone-600 dark:text-slate-300 hover:border-theme-main flex items-center gap-1';
          });
        },

        toggleQuickTaskPin() {
          if (!this._quickTaskState) return;
          this._quickTaskState.pinned = !this._quickTaskState.pinned;
          this._syncQuickTaskPinUI();
        },

        _syncQuickTaskPinUI() {
          const btn = document.getElementById('quickTaskPinBtn');
          if (!btn) return;
          const pinned = Boolean(this._quickTaskState?.pinned);
          btn.setAttribute('aria-pressed', pinned ? 'true' : 'false');
          btn.className = pinned
            ? 'px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer bg-theme-accent-soft border-theme-accent text-theme-accent'
            : 'px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition cursor-pointer panel-bg text-stone-600 dark:text-slate-300';
        },

        submitQuickTask() {
          const titleEl = document.getElementById('quickTaskTitleInput');
          const dateEl = document.getElementById('quickTaskDateInput');
          const timeEl = document.getElementById('quickTaskTimeInput');
          const noteEl = document.getElementById('quickTaskNoteInput');
          const parentSel = document.getElementById('quickTaskParentSelect');
          const keepOpen = Boolean(document.getElementById('quickTaskKeepOpen')?.checked);

          const rawTitle = (titleEl?.value || '').trim();
          if (!rawTitle) {
            this.showToast('Escribe un título para la tarea.', 'warning');
            if (titleEl) titleEl.focus();
            return;
          }

          const cat = this._quickTaskState?.cat || 'entregas';
          const parsed = this.parseQuickTaskNaturalText(rawTitle);
          const finalTitle = (!this._quickTaskState?.manualDate || !this._quickTaskState?.manualTime) && parsed.cleanTitle
            ? parsed.cleanTitle
            : rawTitle;
          const dateVal = (dateEl?.value || '').trim() || (!this._quickTaskState?.manualDate ? parsed.date : '');
          const timeVal = (timeEl?.value || '').trim() || (!this._quickTaskState?.manualTime ? parsed.time : '');
          const noteVal = (noteEl?.value || '').trim();
          const pinned = Boolean(this._quickTaskState?.pinned);
          const parentId = (parentSel?.value || '').trim();

          pushUndo('Añadir tarea rápida');
          if (!state.lists || typeof state.lists !== 'object') state.lists = { entregas: [], notas: [], compras: [], objetivos: [] };
          if (!Array.isArray(state.lists[cat])) state.lists[cat] = [];

          const newItem = {
            id: 'li_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            title: finalTitle,
            note: noteVal,
            date: dateVal || '',
            time: timeVal || '',
            pinned,
            done: false,
            status: 'pending',
            children: []
          };

          let insertedIntoParent = '';
          if (parentId && typeof findNodeAndParentInTree === 'function') {
            const found = findNodeAndParentInTree(state.lists[cat], parentId);
            if (found && found.node) {
              if (!Array.isArray(found.node.children)) found.node.children = [];
              found.node.children.unshift(newItem);
              insertedIntoParent = found.node.title || '';
            }
          }
          if (!insertedIntoParent) {
            state.lists[cat].unshift(newItem);
          }

          renderApp();
          saveState();
          const whereMsg = insertedIntoParent ? ` en "${insertedIntoParent}"` : '';
          this.showToast(`Tarea añadida${whereMsg}: "${finalTitle}"`, 'success', 3000, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });

          if (keepOpen) {
            if (titleEl) titleEl.value = '';
            if (noteEl) noteEl.value = '';
            if (dateEl) dateEl.value = '';
            if (timeEl) timeEl.value = '';
            const hintEl = document.getElementById('quickTaskSmartHint');
            if (hintEl) { hintEl.textContent = ''; hintEl.classList.add('hidden'); }
            if (this._quickTaskState) {
              this._quickTaskState.manualDate = false;
              this._quickTaskState.manualTime = false;
              this._quickTaskState.pinned = false;
            }
            this._syncQuickTaskDateChips('none');
            this._syncQuickTaskPinUI();
            this.renderQuickTaskParentOptions();
            if (titleEl) titleEl.focus();
          } else {
            this.closeModal('modalQuickTask');
          }
        },

        submitDockQuickTask() {
          return this.submitQuickTask();
        },

        goToListsFromQuickTask() {
          const cat = this._quickTaskState?.cat || 'entregas';
          this.closeModal('modalQuickTask');
          if (!state.ui) state.ui = {};
          state.ui.listTab = cat;
          if (typeof renderListsTree === 'function') renderListsTree();
          const panel = document.getElementById('interactiveListsPanel');
          const inBoard = panel && panel.closest('#widgetsMainGrid, #globalSidebarBody');
          if (inBoard) {
            if (panel.closest('#globalSidebarBody') && state.globalSidebar && !state.globalSidebar.isOpen) {
              this.toggleGlobalSidebar(true);
            }
            setTimeout(() => {
              panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
              const newInp = document.getElementById('newListItemTitle');
              if (newInp) newInp.focus();
            }, 80);
          } else {
            this.openDockSidebar('interactiveListsPanel');
          }
          saveState();
        },

        toggleDockExpense(forceOpen = null) {
          const sidebar = document.getElementById('dockRightSidebar');
          const isVisible = sidebar && !sidebar.classList.contains('hidden');
          if (forceOpen === false || (forceOpen === null && isVisible && this.activeDockTool === 'expense')) {
            this.closeDockSidebar();
          } else if (forceOpen === true || (forceOpen === null && (!isVisible || this.activeDockTool !== 'expense'))) {
            this.openDockSidebar('expense');
          }
        },

        onDockExpenseDayChange(val) {
          const dIdx = parseInt(val, 10);
          if (!isNaN(dIdx) && dIdx >= 0 && dIdx <= 6) {
            if (!state.ui) state.ui = {};
            state.ui.lastExpenseDayIdx = dIdx;
            saveState(true);
            renderDockExpenseDaySummary(dIdx);
          }
        },

        toggleDockExpenseBulkMode() {
          const chk = document.getElementById('dockExpenseBulkMode');
          if (chk) {
            if (!state.ui) state.ui = {};
            state.ui.dockExpenseBulkMode = chk.checked;
            saveState(true);
          }
        },

        submitDockExpense() {
          const amtInp = document.getElementById('dockExpenseAmount');
          const conceptInp = document.getElementById('dockExpenseConcept');
          const catSelect = document.getElementById('dockExpenseCategory');
          const daySelect = document.getElementById('dockExpenseDay');
          const bulkChk = document.getElementById('dockExpenseBulkMode');
          const exclChk = document.getElementById('dockExpenseExcludeWeekly');

          const amt = parseNumericExpression(amtInp ? amtInp.value : '');
          const concept = conceptInp ? conceptInp.value.trim() : '';
          const cat = catSelect ? catSelect.value : 'Otros';
          const dayIdx = parseInt(daySelect ? daySelect.value : 0, 10);
          const keepOpen = !!(bulkChk && bulkChk.checked);
          const excludeFromWeeklyLimit = exclChk ? Boolean(exclChk.checked) : Boolean(typeof resolveCategoryMeta === 'function' && resolveCategoryMeta(cat).excludeFromWeeklyByDefault);

          if (isNaN(amt) || amt <= 0 || !concept) return this.showToast('Introduce un importe válido (o cálculo como 15.6-2.3) y concepto.', 'error');

          if (!state.ui) state.ui = {};
          state.ui.lastExpenseDayIdx = dayIdx;

          pushUndo('Añadir gasto');
          const newExp = {
            id: 'exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            dayIndex: dayIdx,
            amount: amt,
            concept: concept,
            category: cat,
            excludeFromWeeklyLimit,
            timestamp: new Date().toISOString()
          };

          getActiveWeek().expenses.push(newExp);
          if (!state.dictionary.frequentConcepts) state.dictionary.frequentConcepts = [];
          if (!state.dictionary.frequentConcepts.some(x => x.toLowerCase() === concept.toLowerCase())) {
            state.dictionary.frequentConcepts.push(concept);
          }

          if (amtInp) amtInp.value = '';
          if (conceptInp) conceptInp.value = '';
          playTone(600, 0.08, 'sine', 0.15);

          if (!keepOpen) {
            app.toggleDockExpense(false);
          }
          renderApp();
          if (keepOpen) {
            renderDockExpenseUI();
            const dSel = document.getElementById('dockExpenseDay');
            if (dSel) dSel.value = String(dayIdx);
            renderDockExpenseDaySummary(dayIdx);
            setTimeout(() => { if (amtInp) amtInp.focus(); }, 25);
            this.showToast(`Añadido (${amt.toFixed(2)} €${excludeFromWeeklyLimit ? ' · puntual' : ''}) a ${DAYS[dayIdx] || 'día'}. Listo para el siguiente.`, 'success', 1800);
          } else {
            this.showToast(
              excludeFromWeeklyLimit
                ? `Gasto puntual añadido (${amt.toFixed(2)} € · fuera de límite semanal)`
                : `Gasto añadido: ${amt.toFixed(2)} €`,
              'success',
              2600,
              { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() }
            );
          }
          saveState();
        },

        onDockConceptInput(val) {
          renderDockExpenseUI(val);
          if (val && val.trim().length >= 2) {
            const learnedCat = findLearnedCategoryForConcept(val);
            if (learnedCat && applyLearnedCategoryToSelect(document.getElementById('dockExpenseCategory'), learnedCat)) {
              this.syncCategoryDefaultExclusion('dockExpenseCategory', 'dockExpenseExcludeWeekly');
            }
          }
        },

        fillDockExpenseConcept(c) {
          const conceptInp = document.getElementById('dockExpenseConcept');
          const amtInp = document.getElementById('dockExpenseAmount');
          if (conceptInp) conceptInp.value = c;
          renderDockExpenseUI(c);
          const learnedCat = findLearnedCategoryForConcept(c);
          if (learnedCat && applyLearnedCategoryToSelect(document.getElementById('dockExpenseCategory'), learnedCat)) {
            this.syncCategoryDefaultExclusion('dockExpenseCategory', 'dockExpenseExcludeWeekly');
          }
          if (amtInp) amtInp.focus();
        },

        // Pomodoro Timer
        openFocusStage() {
          if (this.closeDockSidebar) this.closeDockSidebar();
          if (state && state.pomo) state.pomo.focusModeActive = true;
          this.toggleZen(true);
          renderPomodoroUI();
        },

        togglePomoFocusMode() {
          const zenModal = document.getElementById('zenModal');
          const isOpen = zenModal && !zenModal.classList.contains('hidden');
          if (isOpen) {
            if (state && state.pomo) state.pomo.focusModeActive = false;
            this.toggleZen(false);
          } else {
            this.openFocusStage();
          }
        },

        _focusPickerCat: 'all',
        _focusPickerQuery: '',
        _focusNextSuggestion: null,
        _lastFocusPanelRenderKey: '',
        _focusLastCheckedId: null,

        toggleFocusTaskPicker(forceOpen = null) {
          const dd = document.getElementById('focusTaskPickerDropdown');
          if (!dd) return;
          const willOpen = forceOpen !== null ? Boolean(forceOpen) : dd.classList.contains('hidden');
          if (willOpen) {
            this._focusPickerQuery = '';
            const inp = document.getElementById('focusTaskSearchInput');
            if (inp) inp.value = '';
            this.setFocusPickerCategory(this._focusPickerCat || 'all');
            dd.classList.remove('hidden');
            this.renderFocusTaskPickerList();
            setTimeout(() => { if (inp) inp.focus(); }, 30);
          } else {
            dd.classList.add('hidden');
          }
        },

        closeFocusTaskPicker() {
          const dd = document.getElementById('focusTaskPickerDropdown');
          if (dd) dd.classList.add('hidden');
        },

        setFocusPickerCategory(cat) {
          this._focusPickerCat = cat || 'all';
          document.querySelectorAll('#focusTaskPickerCats [data-fp-cat]').forEach(btn => {
            const act = btn.getAttribute('data-fp-cat') === this._focusPickerCat;
            btn.className = act
              ? 'px-2 py-0.5 rounded-lg font-bold bg-theme-main text-white cursor-pointer'
              : 'px-2 py-0.5 rounded-lg font-semibold subpanel-bg text-stone-600 dark:text-slate-300 hover:border-theme-main cursor-pointer';
          });
          this.renderFocusTaskPickerList();
        },

        filterFocusTaskPicker(q) {
          this._focusPickerQuery = String(q || '');
          this.renderFocusTaskPickerList();
        },

        selectFocusTask(compositeVal) {
          this.closeFocusTaskPicker();
          this.linkPomoTask(compositeVal);
        },

        renderFocusTaskPickerList() {
          const box = document.getElementById('focusTaskPickerList');
          if (!box) return;
          const p = state.pomo || {};
          const curVal = (p.linkedTaskList && p.linkedTaskId) ? `${p.linkedTaskList}:${p.linkedTaskId}` : '';
          const entries = flattenFocusTaskTree(this._focusPickerCat || 'all', this._focusPickerQuery || '');
          const qActive = Boolean((this._focusPickerQuery || '').trim());
          const catNames = { entregas: 'Entregas', objetivos: 'Objetivos', notas: 'Notas', compras: 'Compras' };

          let html = `
            <button type="button" onclick="app.selectFocusTask('')" class="w-full px-2.5 py-1.5 rounded-xl text-left text-[11px] font-semibold flex items-center justify-between transition cursor-pointer ${!curVal ? 'bg-theme-soft text-theme-main border border-theme/40' : 'text-stone-500 dark:text-slate-400 hover:bg-theme-soft/50'}">
              <span>Sin tarea vinculada (Enfoque libre)</span>
              ${!curVal ? '<span class="font-mono text-[10px] font-bold">Activa</span>' : ''}
            </button>
          `;

          if (entries.length === 0) {
            html += `<div class="py-4 text-center text-[11px] text-stone-400 italic">No hay tareas pendientes que coincidan.</div>`;
          } else {
            html += entries.map(ent => {
              const val = `${ent.cat}:${ent.id}`;
              const isSel = val === curVal;
              const indentPx = qActive ? 8 : Math.min(3, ent.depth) * 14 + 8;
              const hasParent = ent.pathTitles.length > 1;
              const parentPath = hasParent ? ent.pathTitles.slice(0, -1).join(' › ') : (catNames[ent.cat] || ent.cat);
              const badgeStr = (ent.stats && ent.stats.total > 0) ? `${ent.stats.done}/${ent.stats.total}` : '';
              return `
                <button type="button" onclick="app.selectFocusTask('${escapeHtml(val)}')" style="padding-left: ${indentPx}px" class="w-full pr-2.5 py-1.5 rounded-xl text-left flex items-center justify-between gap-2 transition cursor-pointer ${isSel ? 'bg-theme-main text-white shadow-2xs' : 'hover:bg-theme-soft/70 text-stone-800 dark:text-slate-100'}">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 min-w-0">
                      ${ent.depth > 0 && !qActive ? '<span class="opacity-50 font-mono text-[10px] shrink-0">└</span>' : ''}
                      ${ent.isContainer ? '<svg class="w-3 h-3 shrink-0 opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>' : ''}
                      <span class="font-semibold text-[11.5px] truncate">${escapeHtml(ent.title)}</span>
                    </div>
                    <div class="text-[9.5px] font-mono truncate ${isSel ? 'text-white/80' : 'text-stone-400 dark:text-slate-400'}">${escapeHtml(parentPath)}</div>
                  </div>
                  ${badgeStr ? `<span class="px-1.5 py-0.5 rounded-md font-mono text-[9.5px] font-bold shrink-0 ${isSel ? 'bg-white/20 text-white' : 'subpanel-bg border text-theme-main'}">${badgeStr}</span>` : ''}
                </button>
              `;
            }).join('');
          }
          box.innerHTML = html;
        },

        _renderFocusSubtaskBranch(children, cat, depth = 1) {
          if (!Array.isArray(children) || children.length === 0) return '';
          const indentClass = depth > 1 ? 'pl-3 ml-1.5 border-l border-theme/20' : '';
          return `<div class="space-y-1 ${indentClass}">${children.map(ch => {
            if (!ch || ch.archived) return '';
            const isDone = isListNodeDone(ch);
            const subKids = Array.isArray(ch.children) ? ch.children : [];
            const popCls = (this._focusLastCheckedId === ch.id && isDone) ? 'cc-check-pop' : '';
            const subStats = (subKids.length > 0 && typeof countTreeStats === 'function') ? countTreeStats(subKids) : null;
            return `
              <div class="space-y-1">
                <div class="group px-2.5 py-1.5 rounded-xl border text-left text-[11px] flex items-center justify-between gap-2 transition ${isDone ? 'bg-theme-positive-soft/70 border-theme-positive/35 text-theme-positive opacity-85' : 'panel-bg border-theme/20 text-stone-800 dark:text-slate-200 hover:border-theme-main'}">
                  <button type="button" onclick="app.toggleFocusSubtask('${escapeHtml(ch.id)}')" class="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer">
                    <span class="w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${popCls} ${isDone ? 'bg-theme-positive border-theme-positive text-white' : 'border-stone-400 dark:border-slate-600'}">
                      ${isDone ? '<svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
                    </span>
                    <span class="truncate font-semibold ${isDone ? 'line-through' : ''}">${escapeHtml(ch.title || 'Paso')}</span>
                    ${subStats ? `<span class="px-1.5 py-0.2 rounded-full font-mono text-[9px] font-bold subpanel-bg border text-theme-main shrink-0">${subStats.done}/${subStats.total}</span>` : ''}
                  </button>
                  ${!isDone ? `<button type="button" onclick="event.stopPropagation(); app.linkPomoTask('${escapeHtml(cat)}:${escapeHtml(ch.id)}')" class="px-2 py-0.5 rounded-lg subpanel-bg border border-theme/30 hover:border-theme-main hover:text-theme-main text-[9.5px] font-bold text-stone-600 dark:text-slate-300 opacity-85 hover:opacity-100 transition shrink-0 cursor-pointer" title="Hacer foco directo en este paso">Enfocar</button>` : ''}
                </div>
                ${subKids.length > 0 ? this._renderFocusSubtaskBranch(subKids, cat, depth + 1) : ''}
              </div>
            `;
          }).join('')}</div>`;
        },

        renderFocusStageTaskPanel(force = false) {
          const detailBox = document.getElementById('focusStageTaskDetail');
          if (!detailBox) return;
          const p = state.pomo || {};
          const cat = p.linkedTaskList;
          const taskId = p.linkedTaskId;
          const nextSug = this._focusNextSuggestion;

          let found = null;
          let pathArr = [];
          if (cat && taskId && state.lists && Array.isArray(state.lists[cat]) && typeof findNodeAndParentInTree === 'function') {
            found = findNodeAndParentInTree(state.lists[cat], taskId);
            if (found && found.node) {
              pathArr = getNodeObjectPath(state.lists[cat], taskId) || [];
            }
          }

          // Evitar reconstruir el DOM cada 1s del cronómetro si la tarea y sus pasos no cambiaron
          const treeSig = found && found.node ? JSON.stringify({
            t: found.node.title, n: found.node.note, d: found.node.date, s: found.node.status, dn: found.node.done, c: found.node.children
          }) : 'empty';
          const renderKey = `${cat || ''}:${taskId || ''}:${treeSig}:${nextSug ? nextSug.id : ''}:${this._focusLastCheckedId || ''}`;
          if (!force && renderKey === this._lastFocusPanelRenderKey) return;
          this._lastFocusPanelRenderKey = renderKey;

          const trigTitle = document.getElementById('focusTaskPickerTriggerTitle');
          const trigPath = document.getElementById('focusTaskPickerTriggerPath');
          const stageDoneBtn = document.getElementById('focusStageCompleteTaskBtn');
          const addSubRow = document.getElementById('focusStageAddSubtaskRow');
          const nextPromptEl = document.getElementById('focusStageNextPrompt');

          if (!found || !found.node) {
            if (trigTitle) trigTitle.textContent = 'Elegir tarea, entrega o subtarea...';
            if (trigPath) { trigPath.textContent = ''; trigPath.classList.add('hidden'); }
            if (stageDoneBtn) stageDoneBtn.classList.add('hidden');
            if (addSubRow) addSubRow.classList.add('hidden');
            detailBox.innerHTML = `
              <div class="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2.5">
                <div class="w-9 h-9 rounded-full bg-theme-soft text-theme-main flex items-center justify-center">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                </div>
                <p class="text-[11.5px] text-stone-500 dark:text-slate-400 max-w-xs leading-relaxed">Elige arriba una tarea, carpeta o subtarea específica para trabajarla paso a paso sin distracciones.</p>
                <button type="button" onclick="app.toggleFocusTaskPicker(true)" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme/40 text-theme-main font-bold text-[11px] hover:opacity-90 transition cursor-pointer">Explorar tareas y subtareas</button>
              </div>
            `;
          } else {
            const it = found.node;
            const ancestors = pathArr.length > 1 ? pathArr.slice(0, -1) : [];
            if (trigTitle) trigTitle.textContent = it.title || 'Tarea';
            if (trigPath) {
              if (ancestors.length > 0) {
                trigPath.textContent = ancestors.map(a => a.title).join(' › ');
                trigPath.classList.remove('hidden');
              } else {
                trigPath.textContent = '';
                trigPath.classList.add('hidden');
              }
            }
            if (stageDoneBtn) stageDoneBtn.classList.toggle('hidden', Boolean(it.isContainer));
            if (addSubRow) addSubRow.classList.remove('hidden');

            const children = Array.isArray(it.children) ? it.children : [];
            const stats = (typeof countTreeStats === 'function')
              ? countTreeStats(children)
              : { total: children.length, done: children.filter(isListNodeDone).length, pct: children.length ? Math.round((children.filter(isListNodeDone).length / children.length) * 100) : 0 };

            const breadcrumbHtml = ancestors.length > 0 ? `
              <div id="focusStageBreadcrumb" class="flex flex-wrap items-center gap-1 text-[10px] font-mono text-stone-500 dark:text-slate-400 pb-1">
                ${ancestors.map(a => `
                  <button type="button" onclick="app.linkPomoTask('${escapeHtml(cat)}:${escapeHtml(a.id)}')" class="hover:text-theme-main hover:underline truncate max-w-[140px] cursor-pointer">${escapeHtml(a.title)}</button>
                  <span class="opacity-50">›</span>
                `).join('')}
                <span class="font-bold text-theme-main truncate max-w-[160px]">${escapeHtml(it.title)}</span>
              </div>
            ` : '';

            const urgencyBadge = (it.date && typeof getUrgencyBadge === 'function') ? getUrgencyBadge(it.date, it.time, isListNodeDone(it)) : '';

            detailBox.innerHTML = `
              <div class="shrink-0 space-y-1.5 pb-2 border-b border-theme/15">
                ${breadcrumbHtml}
                <div class="flex items-start justify-between gap-2">
                  <div class="font-bold text-sm text-stone-900 dark:text-white leading-snug break-words">${escapeHtml(it.title)}</div>
                  ${urgencyBadge}
                </div>
                ${it.note ? `<p class="text-[11px] text-stone-500 dark:text-slate-400 leading-snug">${escapeHtml(it.note)}</p>` : ''}
                ${stats.total > 0 ? `
                  <div class="space-y-1 pt-0.5">
                    <div class="flex items-center justify-between text-[10px] font-mono text-stone-500 dark:text-slate-400">
                      <span class="uppercase font-bold">Progreso de pasos</span>
                      <span class="font-bold text-theme-main">${stats.done}/${stats.total} (${stats.pct}%)</span>
                    </div>
                    <div class="h-1.5 w-full bg-stone-200 dark:bg-slate-900 rounded-full overflow-hidden border border-theme/15">
                      <div style="width: ${stats.pct}%" class="h-full bg-theme-main transition-all duration-300"></div>
                    </div>
                  </div>
                ` : ''}
              </div>
              <div class="flex-1 min-h-0 overflow-y-auto pt-2 pr-1">
                ${children.length === 0
                  ? `<p class="text-[11px] text-stone-400 dark:text-slate-500 italic py-2">Sin pasos todavía. Añade subtareas abajo para dividir este bloque en pasos concretos.</p>`
                  : this._renderFocusSubtaskBranch(children, cat, 1)
                }
              </div>
            `;
          }

          if (nextPromptEl) {
            if (nextSug && nextSug.id && (!found || !found.node)) {
              nextPromptEl.innerHTML = `
                <div class="min-w-0">
                  <span class="text-[9.5px] font-mono font-bold uppercase text-theme-positive block">Siguiente pendiente</span>
                  <span class="text-[11px] font-bold text-stone-800 dark:text-slate-100 truncate block">${escapeHtml(nextSug.title)}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" onclick="app.acceptFocusNextSuggestion()" class="px-2.5 py-1 rounded-lg bg-theme-main text-white font-bold text-[10.5px] cursor-pointer hover:opacity-90">Enfocar siguiente</button>
                  <button type="button" onclick="app.dismissFocusNextSuggestion()" class="px-1.5 py-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-white text-xs cursor-pointer">✕</button>
                </div>
              `;
              nextPromptEl.classList.remove('hidden');
            } else {
              nextPromptEl.classList.add('hidden');
            }
          }
        },

        acceptFocusNextSuggestion() {
          const sug = this._focusNextSuggestion;
          this._focusNextSuggestion = null;
          this._lastFocusPanelRenderKey = '';
          if (sug && sug.cat && sug.id) {
            this.linkPomoTask(`${sug.cat}:${sug.id}`);
          } else {
            this.renderFocusStageTaskPanel(true);
          }
        },

        dismissFocusNextSuggestion() {
          this._focusNextSuggestion = null;
          this.renderFocusStageTaskPanel(true);
        },

        toggleFocusSubtask(subId) {
          const p = state.pomo;
          if (!p || !p.linkedTaskList || !subId) return;
          const listArr = state.lists && state.lists[p.linkedTaskList];
          if (!Array.isArray(listArr) || typeof findNodeAndParentInTree !== 'function') return;
          const found = findNodeAndParentInTree(listArr, subId);
          if (!found || !found.node) return;
          if (typeof pushUndo === 'function') pushUndo('Cambiar paso en Enfoque');
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const node = found.node;
          const newDone = !isListNodeDone(node);
          node.done = newDone;
          node.status = newDone ? 'done' : 'pending';
          if (newDone) node.completedAt = Date.now();
          if (typeof setChildrenStatusCascade === 'function') setChildrenStatusCascade(node, newDone);
          if (typeof updateParentsStatusCascade === 'function') updateParentsStatusCascade(listArr, subId);

          this._focusLastCheckedId = newDone ? node.id : null;
          if (newDone) {
            setTimeout(() => { if (this._focusLastCheckedId === node.id) this._focusLastCheckedId = null; }, 450);
          }
          this.renderFocusStageTaskPanel(true);
          renderPomodoroUI();
          if (typeof renderListsTree === 'function') renderListsTree();
          if (typeof renderMilestoneWidget === 'function') renderMilestoneWidget();
          if (typeof renderHeaderAndKPIs === 'function') renderHeaderAndKPIs();
          saveState();
        },

        addFocusSubtask() {
          const inp = document.getElementById('focusStageNewSubtaskInput');
          const title = (inp?.value || '').trim();
          const p = state.pomo;
          if (!title || !p || !p.linkedTaskList || !p.linkedTaskId) return;
          const listArr = state.lists && state.lists[p.linkedTaskList];
          if (!Array.isArray(listArr) || typeof findNodeAndParentInTree !== 'function') return;
          const found = findNodeAndParentInTree(listArr, p.linkedTaskId);
          if (!found || !found.node) return;
          if (typeof pushUndo === 'function') pushUndo('Añadir paso en Enfoque');
          const parent = found.node;
          if (!Array.isArray(parent.children)) parent.children = [];
          parent.children.push({
            id: 'sub_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            title,
            done: false,
            status: 'pending',
            children: []
          });
          if (inp) inp.value = '';
          this.renderFocusStageTaskPanel(true);
          renderPomodoroUI();
          if (typeof renderListsTree === 'function') renderListsTree();
          saveState();
          if (inp) inp.focus();
        },

        linkPomoTask(compositeVal) {
          const p = state.pomo;
          if (!p) return;
          this._focusNextSuggestion = null;
          this._lastFocusPanelRenderKey = '';
          if (!compositeVal || !compositeVal.includes(':')) {
            p.linkedTaskList = null;
            p.linkedTaskId = null;
          } else {
            const idx = compositeVal.indexOf(':');
            p.linkedTaskList = compositeVal.slice(0, idx);
            p.linkedTaskId = compositeVal.slice(idx + 1);
          }
          this.renderFocusStageTaskPanel(true);
          renderPomodoroUI();
          saveState();
        },

        completeLinkedPomoTask() {
          const p = state.pomo;
          if (!p || !p.linkedTaskList || !p.linkedTaskId) return;
          const listArr = state.lists && state.lists[p.linkedTaskList];
          const found = (Array.isArray(listArr) && typeof findNodeAndParentInTree === 'function')
            ? findNodeAndParentInTree(listArr, p.linkedTaskId)
            : null;
          if (found && found.node) {
            const cat = p.linkedTaskList;
            const item = found.node;
            if (typeof pushUndo === 'function') pushUndo('Completar tarea en Enfoque');
            if (typeof triggerHaptic === 'function') triggerHaptic('success');
            item.done = true;
            item.status = 'done';
            item.completedAt = Date.now();
            if (typeof setChildrenStatusCascade === 'function') setChildrenStatusCascade(item, true);
            if (typeof updateParentsStatusCascade === 'function') updateParentsStatusCascade(listArr, item.id);

            // Buscar siguiente hermana pendiente en el mismo nivel
            let nextSib = null;
            if (Array.isArray(found.array)) {
              for (let i = found.index + 1; i < found.array.length; i++) {
                if (found.array[i] && !isListNodeDone(found.array[i]) && !found.array[i].archived && !found.array[i].isContainer) {
                  nextSib = found.array[i];
                  break;
                }
              }
              if (!nextSib) {
                nextSib = found.array.find(s => s && s.id !== item.id && !isListNodeDone(s) && !s.archived && !s.isContainer) || null;
              }
            }
            this._focusNextSuggestion = nextSib ? { cat, id: nextSib.id, title: nextSib.title || 'Siguiente paso' } : null;
            p.linkedTaskId = null;
            p.linkedTaskList = null;

            const panel = document.getElementById('focusStageTaskPanel');
            if (panel) {
              panel.classList.remove('cc-complete-pulse');
              void panel.offsetWidth;
              panel.classList.add('cc-complete-pulse');
            }

            renderApp();
            this.renderFocusStageTaskPanel(true);
            renderPomodoroUI();
            saveState();
            this.showToast(`Tarea completada: "${item.title}"`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          }
        },

        resetOrSwitchPomoPhase(action = 'reset') {
          const p = state.pomo;
          if (!p) return;
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          if (action === 'switch') {
            p.phase = p.phase === 'work' ? 'rest' : 'work';
          }
          const targetMins = p.phase === 'work' ? (p.studyMin || 25) : (p.restMin || 5);
          p.timeLeft = targetMins * 60;
          if (p.isRunning) {
            p.targetEndTime = Date.now() + (p.timeLeft * 1000);
            p.lastTick = Date.now();
          }
          renderPomodoroUI();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
          else saveState();
        },

        togglePomo() {
          const p = state.pomo;
          p.isRunning = !p.isRunning;
          if (typeof triggerHaptic === 'function') triggerHaptic(p.isRunning ? 'medium' : 'light');
          if (p.isRunning) {
            p.lastTick = Date.now();
            p.targetEndTime = Date.now() + (p.timeLeft * 1000);
            requestPomoWakeLock();
            if (typeof startPomoKeepAlive === 'function') startPomoKeepAlive();
            if (pomoTimerInterval) clearInterval(pomoTimerInterval);
            pomoTimerInterval = setInterval(() => {
              syncPomoTime();
            }, 1000);
          } else {
            p.lastTick = null;
            p.targetEndTime = null;
            if (pomoTimerInterval) {
              clearInterval(pomoTimerInterval);
              pomoTimerInterval = null;
            }
            if (typeof stopPomoKeepAlive === 'function') stopPomoKeepAlive();
            releasePomoWakeLock();
          }
          renderPomodoroUI();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
          else saveState();
        },

        commitStudyToToday() {
          const p = state.pomo;
          const hrs = parseFloat((p.effectiveSeconds / 3600).toFixed(2));
          if (hrs <= 0) return this.showToast('No hay tiempo efectivo acumulado para volcar.', 'warning');
          if (typeof pushUndo === 'function') pushUndo('Volcar estudio Pomodoro');
          const todayIdx = (new Date().getDay() + 6) % 7;
          const sub = p.selectedSubject || 'Estudio General';
          app.addStudyToDay(todayIdx, hrs, sub);
          p.effectiveSeconds = 0;
          if (typeof triggerHaptic === 'function') triggerHaptic('success');
          renderPomodoroUI();
          this.showToast(`¡Se han volcado ${formatHoursToHMin(hrs)} a "${sub}" y al total de hoy!`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
        },

        setPomoPreset(val) {
          const p = state.pomo;
          p.preset = val;
          if (val === '25-5') {
            p.studyMin = 25;
            p.restMin = 5;
            p.phase = 'work';
            p.timeLeft = p.studyMin * 60;
          } else if (val === '50-10') {
            p.studyMin = 50;
            p.restMin = 10;
            p.phase = 'work';
            p.timeLeft = p.studyMin * 60;
          } else if (val === 'free') {
            p.studyMin = p.studyMin || 25;
            p.restMin = p.restMin || 5;
            if (!p.isRunning) {
              p.timeLeft = (p.phase === 'work' ? p.studyMin : p.restMin) * 60;
            }
          }
          renderPomodoroUI();
          saveState();
        },

        updateFreeStudyMin(val) {
          const p = state.pomo;
          const mins = parseInt(val, 10);
          if (!isNaN(mins) && mins > 0) {
            p.studyMin = mins;
            p.preset = 'free';
            if (!p.isRunning && p.phase === 'work') {
              p.timeLeft = mins * 60;
            }
            renderPomodoroUI();
            saveState();
          }
        },

        updateFreeRestMin(val) {
          const p = state.pomo;
          const mins = parseInt(val, 10);
          if (!isNaN(mins) && mins > 0) {
            p.restMin = mins;
            p.preset = 'free';
            if (!p.isRunning && p.phase === 'rest') {
              p.timeLeft = mins * 60;
            }
            renderPomodoroUI();
            saveState();
          }
        },

        changePomoSubject(val) { state.pomo.selectedSubject = val; renderPomodoroUI(); saveState(); },
        toggleZen(show) {
          const modal = document.getElementById('zenModal');
          if (!modal) return;
          const willShow = (show !== undefined) ? show : modal.classList.contains('hidden');
          if (willShow) {
            if (typeof this.closeDockSidebar === 'function') this.closeDockSidebar();
            if (typeof this.closeMobileSheets === 'function') this.closeMobileSheets();
            const dock = document.getElementById('floatingDock');
            if (dock) dock.classList.add('hidden');

            modal.classList.remove('hidden');
            document.body.classList.add('overflow-hidden');
            this.closeFocusTaskPicker();
            this.renderFocusStageTaskPanel(true);
            const vol = state.pomo.volume !== undefined ? state.pomo.volume : 80;
            const slider = document.getElementById('zenVolumeSlider');
            if (slider) slider.value = vol;
            const label = document.getElementById('zenVolumeLabel');
            if (label) label.textContent = `${vol}%`;
            const sel = document.getElementById('zenPomoSoundSelect');
            if (sel) sel.value = state.pomo.sound || 'bowl';
            const permBtn = document.getElementById('zenNotificationPermBtn');
            if (permBtn && 'Notification' in window) {
              if (Notification.permission === 'granted') {
                permBtn.textContent = '✓ Activadas';
                permBtn.classList.add('bg-theme-main', 'text-white');
              } else if (Notification.permission === 'denied') {
                permBtn.textContent = 'Bloqueadas';
              }
            }
          } else {
            modal.classList.add('hidden');
            document.body.classList.remove('overflow-hidden');
            const dock = document.getElementById('floatingDock');
            if (dock && (!state.uiPreferences || state.uiPreferences.showDocks !== false)) {
              dock.classList.remove('hidden');
            }
          }
        },

        editPomoTimeInline(event) {
          if (event && event.stopPropagation) event.stopPropagation();
          const el = event?.currentTarget || document.getElementById('dockPomoDisplay') || document.getElementById('zenTimerDisplay');
          if (!el) return;
          if (el.querySelector('input')) return;

          const p = state.pomo || {};
          const curSec = (p.timeLeft !== undefined) ? p.timeLeft : 1500;
          const mins = Math.floor(curSec / 60);
          const secs = curSec % 60;
          const initialVal = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

          const input = document.createElement('input');
          input.type = 'text';
          input.className = 'w-36 max-w-full text-center text-3xl sm:text-4xl font-extrabold font-mono input-bg border-2 border-theme-main rounded-xl outline-none py-1 shadow-inner';
          input.value = initialVal;

          let committed = false;
          const commitValue = () => {
            if (committed) return;
            committed = true;
            const raw = input.value.trim();
            if (raw) {
              let totalSecs = 0;
              if (raw.includes(':')) {
                const parts = raw.split(':').map(part => parseInt(part.trim(), 10) || 0);
                totalSecs = (parts[0] * 60) + (parts[1] || 0);
              } else {
                const num = parseFloat(raw);
                if (!isNaN(num) && num > 0) {
                  totalSecs = Math.round(num * 60);
                }
              }
              if (totalSecs > 0) {
                totalSecs = Math.max(10, Math.min(180 * 60, totalSecs));
                if (!state.pomo) state.pomo = {};
                state.pomo.timeLeft = totalSecs;
                if (state.pomo.phase === 'work' || !state.pomo.phase) {
                  state.pomo.studyMin = Math.round(totalSecs / 60);
                }
                if (state.pomo.isRunning) {
                  state.pomo.targetEndTime = Date.now() + (totalSecs * 1000);
                  state.pomo.lastTick = Date.now();
                }
                saveState();
                if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
              }
            }
            input.remove();
            el.innerHTML = '';
            renderPomodoroUI();
          };

          input.onkeydown = (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              commitValue();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              committed = true;
              input.remove();
              el.innerHTML = '';
              renderPomodoroUI();
            }
          };

          input.onblur = () => {
            commitValue();
          };

          el.innerHTML = '';
          el.appendChild(input);
          setTimeout(() => {
            input.focus();
            input.select();
          }, 20);
        },

        editEffectiveTimeInline(event) {
          if (event && event.stopPropagation) event.stopPropagation();
          const el = event?.currentTarget || document.getElementById('dockPomoEffective') || document.getElementById('zenEffectiveTime');
          if (!el) return;
          if (el.querySelector('input')) return;

          const p = state.pomo || {};
          const curEffSec = p.effectiveSeconds || 0;
          const curMins = Math.floor(curEffSec / 60);

          const input = document.createElement('input');
          input.type = 'number';
          input.min = '0';
          input.max = '1440';
          input.className = 'w-16 text-center font-mono font-bold text-xs input-bg border-2 border-theme-main rounded-md outline-none py-0.5 shadow-inner text-theme-main';
          input.value = curMins;

          let committed = false;
          const commitValue = () => {
            if (committed) return;
            committed = true;
            const num = parseFloat(input.value);
            if (!isNaN(num) && num >= 0) {
              if (!state.pomo) state.pomo = {};
              state.pomo.effectiveSeconds = Math.round(num * 60);
              saveState();
              if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
            }
            input.remove();
            el.innerHTML = '';
            renderPomodoroUI();
          };

          input.onkeydown = (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              commitValue();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              committed = true;
              input.remove();
              el.innerHTML = '';
              renderPomodoroUI();
            }
          };

          input.onblur = () => {
            commitValue();
          };

          el.innerHTML = '';
          el.appendChild(input);
          setTimeout(() => {
            input.focus();
            input.select();
          }, 20);
        },

        async promptSetPomoTime() {
          const curSec = (state?.pomo?.timeLeft !== undefined) ? state.pomo.timeLeft : 1500;
          const curMins = Math.ceil(curSec / 60);
          const val = await this.showPrompt({
            title: 'Ajustar Tiempo del Cronómetro',
            message: 'Introduce los minutos (ej. 25) o formato MM:SS (ej. 18:30):',
            defaultValue: String(curMins),
            placeholder: '25'
          });
          if (val === null || val === undefined || !String(val).trim()) return;
          const clean = String(val).trim();
          let totalSecs = 0;
          if (clean.includes(':')) {
            const parts = clean.split(':').map(p => parseInt(p.trim(), 10) || 0);
            totalSecs = (parts[0] * 60) + (parts[1] || 0);
          } else {
            const num = parseFloat(clean);
            if (isNaN(num)) return;
            totalSecs = Math.round(num * 60);
          }
          totalSecs = Math.max(10, Math.min(180 * 60, totalSecs));
          if (!state.pomo) state.pomo = {};
          state.pomo.timeLeft = totalSecs;
          if (state.pomo.phase === 'work' || !state.pomo.phase) {
            state.pomo.studyMin = Math.round(totalSecs / 60);
          }
          if (state.pomo.isRunning) {
            state.pomo.targetEndTime = Date.now() + (totalSecs * 1000);
            state.pomo.lastTick = Date.now();
          }
          if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
          saveState();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
          this.showToast(`Tiempo del cronómetro ajustado a ${Math.floor(totalSecs / 60)}m ${totalSecs % 60}s`, 'success');
        },

        async promptSetEffectiveTime() {
          const curEffSec = (state?.pomo?.effectiveSeconds !== undefined) ? state.pomo.effectiveSeconds : 0;
          const curEffMin = Math.floor(curEffSec / 60);
          const val = await this.showPrompt({
            title: 'Ajustar Tiempo Efectivo Acumulado',
            message: 'Introduce los minutos efectivos estudiados en esta sesión (ej. 35):',
            defaultValue: String(curEffMin),
            placeholder: '35'
          });
          if (val === null || val === undefined || !String(val).trim()) return;
          const num = parseFloat(String(val).replace(',', '.').trim());
          if (isNaN(num) || num < 0) return;
          if (!state.pomo) state.pomo = {};
          state.pomo.effectiveSeconds = Math.round(num * 60);
          if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
          saveState();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
          this.showToast(`Tiempo efectivo actualizado a ${Math.round(num)}m`, 'success');
        },

        adjustEffectiveMinutes(deltaMin) {
          if (!state.pomo) state.pomo = {};
          const curEffSec = state.pomo.effectiveSeconds || 0;
          state.pomo.effectiveSeconds = Math.max(0, curEffSec + (deltaMin * 60));
          if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
          saveState();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
        },
        toggleZenSettingsDrawer() {
          const drawer = document.getElementById('zenSettingsDrawer');
          const txt = document.getElementById('zenSettingsToggleText');
          if (!drawer) return;
          const isHidden = drawer.classList.contains('hidden');
          if (isHidden) {
            drawer.classList.remove('hidden');
            if (txt) txt.textContent = 'Cerrar';
            const vol = state.pomo.volume !== undefined ? state.pomo.volume : 80;
            const slider = document.getElementById('zenVolumeSlider');
            if (slider) slider.value = vol;
            const label = document.getElementById('zenVolumeLabel');
            if (label) label.textContent = `${vol}%`;
            const sel = document.getElementById('zenPomoSoundSelect');
            if (sel) sel.value = state.pomo.sound || 'bowl';
          } else {
            drawer.classList.add('hidden');
            if (txt) txt.textContent = 'Ajustes';
          }
        },
        toggleDockPomoSettings() {
          const drawer = document.getElementById('dockPomoSettingsDrawer');
          if (!drawer) return;
          const isHidden = drawer.classList.contains('hidden');
          if (isHidden) {
            drawer.classList.remove('hidden');
            const vol = state.pomo.volume !== undefined ? state.pomo.volume : 80;
            const slider = document.getElementById('dockVolumeSlider');
            if (slider) slider.value = vol;
            const label = document.getElementById('dockVolumeLabel');
            if (label) label.textContent = `${vol}%`;
            const sel = document.getElementById('dockPomoSoundSelect');
            if (sel) sel.value = state.pomo.sound || 'bowl';
          } else {
            drawer.classList.add('hidden');
          }
        },
        changePomoVolume(vol) {
          const v = parseInt(vol, 10);
          if (isNaN(v)) return;
          state.pomo.volume = v;
          const zLabel = document.getElementById('zenVolumeLabel');
          if (zLabel) zLabel.textContent = `${v}%`;
          const dLabel = document.getElementById('dockVolumeLabel');
          if (dLabel) dLabel.textContent = `${v}%`;
          const zSlider = document.getElementById('zenVolumeSlider');
          if (zSlider && zSlider.value != v) zSlider.value = v;
          const dSlider = document.getElementById('dockVolumeSlider');
          if (dSlider && dSlider.value != v) dSlider.value = v;
          saveState();
        },
        requestNotificationPermission() {
          if (!('Notification' in window)) {
            return this.showToast('Tu navegador no soporta notificaciones de escritorio.', 'warning');
          }
          Notification.requestPermission().then(permission => {
            const btn = document.getElementById('zenNotificationPermBtn');
            if (permission === 'granted') {
              if (btn) {
                btn.textContent = '✓ Activadas';
                btn.classList.add('bg-theme-main', 'text-white');
              }
              this.showToast('¡Notificaciones de escritorio activadas!', 'success');
            } else {
              if (btn) btn.textContent = 'Bloqueadas';
              this.showToast('Permiso de notificaciones no concedido.', 'warning');
            }
          });
        },
        adjustClock(mins) {
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const p = state.pomo;
          p.timeLeft = Math.max(0, p.timeLeft + mins * 60);
          if (p.isRunning) {
            p.targetEndTime = Date.now() + (p.timeLeft * 1000);
            saveState();
          }
          renderPomodoroUI();
        },
        adjustEffective(mins) {
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const p = state.pomo;
          if (!p) return;
          p.effectiveSeconds = Math.max(0, (p.effectiveSeconds || 0) + mins * 60);
          renderPomodoroUI();
          saveState();
          if (typeof window.syncPomoImmediate === 'function') window.syncPomoImmediate();
        },
        updateFreePomoTimes() {
          const p = state.pomo;
          p.preset = 'free';
          const sInput = document.getElementById('zenFreeStudyMin') || document.getElementById('dockFreeStudyMin');
          const rInput = document.getElementById('zenFreeRestMin') || document.getElementById('dockFreeRestMin');
          p.studyMin = parseInt(sInput?.value, 10) || p.studyMin || 25;
          p.restMin = parseInt(rInput?.value, 10) || p.restMin || 5;
          if (!p.isRunning) {
            p.timeLeft = (p.phase === 'work' ? p.studyMin : p.restMin) * 60;
          }
          renderPomodoroUI();
          saveState();
        },
        setQuickPomoMinutes(mins) {
          const p = state.pomo;
          p.studyMin = mins;
          p.preset = 'free';
          if (!p.isRunning && p.phase === 'work') {
            p.timeLeft = mins * 60;
          }
          renderPomodoroUI();
          saveState();
        },
        changePomoSound(snd) {
          state.pomo.sound = snd;
          const sZen = document.getElementById('zenPomoSoundSelect');
          if (sZen && sZen.value !== snd) sZen.value = snd;
          const sDock = document.getElementById('dockPomoSoundSelect');
          if (sDock && sDock.value !== snd) sDock.value = snd;
          saveState();
        },
        testPomoSound() {
          const snd = state?.pomo?.sound || 'bowl';
          triggerPomoAlert(state?.pomo?.phase || 'work', snd);
        },

        // Métodos del Mini-Calendario de Notas con Fecha
        navMiniCalendar(dir) {
          if (dir === 0) {
            const t = new Date();
            miniCalendarState.year = t.getFullYear();
            miniCalendarState.month = t.getMonth();
            miniCalendarState.selectedDateStr = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
          } else {
            let m = miniCalendarState.month + dir;
            let y = miniCalendarState.year;
            if (m < 0) { m = 11; y--; }
            else if (m > 11) { m = 0; y++; }
            miniCalendarState.month = m;
            miniCalendarState.year = y;
          }
          renderNotesMiniCalendar();
        },
        toggleMiniCalendarCollapse() {
          miniCalendarState.isCollapsed = !miniCalendarState.isCollapsed;
          renderNotesMiniCalendar();
        },
        selectCalendarDate(dateStr) {
          miniCalendarState.selectedDateStr = (miniCalendarState.selectedDateStr === dateStr) ? null : dateStr;
          renderNotesMiniCalendar();
        },
        focusCalendarDate(dateStr) {
          if (!dateStr) return;
          this.switchTab(1);
          miniCalendarState.isCollapsed = false;
          const parts = dateStr.split('-');
          if (parts.length === 3) {
            miniCalendarState.year = parseInt(parts[0], 10);
            miniCalendarState.month = parseInt(parts[1], 10) - 1;
            miniCalendarState.selectedDateStr = dateStr;
          }
          renderNotesMiniCalendar();
          setTimeout(() => {
            const calPanel = document.getElementById('notesMiniCalendarPanel');
            if (calPanel) calPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 150);
        },

        // Listas
        switchListTab(tab) { state.ui.listTab = tab; renderListsTree(); saveState(); },
        openOverdueMilestonesModal() {
          const allMilestones = getAllUpcomingMilestones();
          const overdue = allMilestones.filter(m => m.diffDays < 0);
          if (overdue.length === 0) {
            this.showToast('No hay entregas pendientes atrasadas.', 'info');
            return;
          }

          const badgeEl = document.getElementById('modalOverdueCountBadge');
          if (badgeEl) badgeEl.textContent = overdue.length;

          // Agrupar por el paquete raíz más grande (root package)
          const groupsMap = {};
          overdue.forEach(item => {
            const listArr = state.lists[item.cat] || [];
            const pathArr = getNodePath(listArr, item.id) || [item.title];
            // Si tiene ruta: pathArr[0] es el paquete raíz principal
            let rootTitle = '';
            let subPath = '';
            let isFolder = false;

            if (pathArr.length > 1) {
              rootTitle = pathArr[0];
              // Subruta entre el paquete raíz y el título de la nota
              const intermediate = pathArr.slice(1, -1);
              subPath = intermediate.length > 0 ? intermediate.join(' › ') : '';
              isFolder = true;
            } else {
              rootTitle = `${item.categoryLabel} (Principal)`;
              subPath = '';
              isFolder = false;
            }

            const groupKey = `${item.cat}_${rootTitle}`;
            if (!groupsMap[groupKey]) {
              groupsMap[groupKey] = {
                key: groupKey,
                label: rootTitle,
                cat: item.cat,
                isFolder: isFolder,
                items: []
              };
            }
            groupsMap[groupKey].items.push({
              ...item,
              subPath: subPath
            });
          });

          const container = document.getElementById('modalOverdueGroupsList');
          if (container) {
            container.innerHTML = Object.values(groupsMap).map(g => `
              <div class="p-3.5 rounded-xl subpanel-bg border border-stone-300/80 dark:border-slate-800 space-y-2 shadow-xs">
                <div class="flex items-center justify-between border-b border-stone-200/70 dark:border-slate-800/80 pb-2">
                  <div class="flex items-center gap-2 font-bold text-xs text-stone-800 dark:text-slate-100">
                    <svg class="w-4 h-4 text-theme-main shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      ${g.isFolder ? '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>' : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>'}
                    </svg>
                    <span class="tracking-wide">${escapeHtml(g.label)}</span>
                  </div>
                  <span class="text-[10px] font-mono font-bold text-theme-accent bg-theme-accent-soft px-2 py-0.5 rounded border border-theme-accent/30">${g.items.length} pendiente${g.items.length > 1 ? 's' : ''}</span>
                </div>
                <div class="space-y-1.5 pt-1">
                  ${g.items.map(it => `
                    <div class="p-2.5 rounded-lg panel-bg border border-stone-200/60 dark:border-slate-800/80 hover:border-theme-main flex items-center justify-between gap-2.5 transition group cursor-pointer" onclick="app.closeModal('modalOverdueMilestones'); app.jumpToMilestone('${it.cat}', '${it.id}')" title="Clic para abrir y localizar en la lista">
                      <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <span class="w-2 h-2 rounded-full bg-theme-accent shrink-0 animate-pulse"></span>
                        <div class="truncate min-w-0">
                          ${it.subPath ? `<div class="text-[10px] font-semibold text-theme-main/90 dark:text-theme-main truncate mb-0.5">${escapeHtml(it.subPath)}</div>` : ''}
                          <div class="flex items-baseline gap-1.5 flex-wrap">
                            <span class="font-bold text-stone-900 dark:text-white group-hover:text-theme-main transition text-xs truncate">${escapeHtml(it.title)}</span>
                            <span class="text-[10px] text-stone-400 dark:text-slate-500 font-mono">Límite: ${it.date || ''}${it.time ? ' ' + it.time : ''}</span>
                          </div>
                        </div>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <span class="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-theme-accent-soft text-theme-accent border border-theme-accent/40">${it.isPastTimeToday ? (it.time || 'hora pasada') : Math.abs(Math.round(it.diffDays)) + 'd atraso'}</span>
                        <button type="button" onclick="event.stopPropagation(); app.completeMilestoneDirect('${it.cat}', '${it.id}'); app.openOverdueMilestonesModal();" class="px-2.5 py-1 rounded-md bg-stone-200 dark:bg-slate-800 hover:bg-theme-main hover:text-white text-stone-700 dark:text-slate-200 text-[10px] font-bold transition flex items-center gap-1" title="Marcar como completada">
                          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                          <span>Hecha</span>
                        </button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('');
          }

          this.openModal('modalOverdueMilestones');
        },
        filterListOverdueNotes() {
          this.openOverdueMilestonesModal();
        },
        clearActiveListFilter() {
          state.ui.activeListFilter = null;
          renderListsTree();
          saveState();
        },
        scrollToDeliveries() {
          this.clearActiveListFilter();
          app.switchTab(1);
          app.switchListTab('entregas');
          const el = document.getElementById('interactiveListsPanel');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('cyan-glow');
            setTimeout(() => el.classList.remove('cyan-glow'), 2000);
          }
        },
        openFocusForTask(cat, nodeId) {
          if (!cat || !nodeId) return;
          const p = state.pomo || (state.pomo = {});
          p.linkedTaskList = cat;
          p.linkedTaskId = nodeId;
          this._focusNextSuggestion = null;

          // Autoseleccionar asignatura si el título o algún ancestro coincide con subjectRules
          let matchedSub = null;
          if (state.lists && Array.isArray(state.lists[cat])) {
            const pathNodes = getNodeObjectPath(state.lists[cat], nodeId) || [];
            const subjects = Object.keys(state.subjectRules || {});
            for (let i = pathNodes.length - 1; i >= 0 && !matchedSub; i--) {
              const titleNorm = normalizeSearchText(pathNodes[i]?.title || '');
              if (!titleNorm) continue;
              matchedSub = subjects.find(s => {
                const sNorm = normalizeSearchText(s);
                return sNorm && (titleNorm === sNorm || titleNorm.includes(sNorm) || sNorm.includes(titleNorm));
              }) || null;
            }
          }
          if (matchedSub) {
            p.selectedSubject = matchedSub;
          }

          this.toggleZen(true);
          this.renderFocusStageTaskPanel(true);
          renderPomodoroUI();
          saveState();
          if (matchedSub) {
            this.showToast(`Asignatura detectada: ${matchedSub}`, 'info', 2200);
          }
        },

        setListSearchQuery(val) {
          if (!state.ui) state.ui = {};
          state.ui.listSearchQuery = String(val || '');
          if (typeof renderListsTree === 'function') renderListsTree();
        },

        clearListSearch() {
          if (!state.ui) state.ui = {};
          state.ui.listSearchQuery = '';
          const inp = document.getElementById('listSearchInput');
          if (inp) {
            inp.value = '';
            inp.focus();
          }
          if (typeof renderListsTree === 'function') renderListsTree();
        },

        startInlineRenameListNode(event, cat, nodeId) {
          if (event && event.stopPropagation) event.stopPropagation();
          const spanEl = event?.currentTarget;
          if (!spanEl || spanEl.querySelector('input')) return;
          const listArr = (state.lists && state.lists[cat]) || [];
          const found = (typeof findNodeAndParentInTree === 'function') ? findNodeAndParentInTree(listArr, nodeId) : null;
          if (!found || !found.node) return;
          const prevTitle = found.node.title || '';

          const inp = document.createElement('input');
          inp.type = 'text';
          inp.value = prevTitle;
          inp.className = 'w-full min-w-[120px] input-bg border-2 border-theme-main rounded-lg px-2 py-0.5 text-xs font-bold text-stone-900 dark:text-white outline-none';
          inp.onclick = (ev) => ev.stopPropagation();

          let finished = false;
          const commit = (save) => {
            if (finished) return;
            finished = true;
            const nextTitle = inp.value.trim();
            if (save && nextTitle && nextTitle !== prevTitle) {
              if (typeof pushUndo === 'function') pushUndo('Renombrar tarea');
              found.node.title = nextTitle;
              renderListsTree();
              renderMilestoneWidget();
              if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
              saveState();
              this.showToast('Título actualizado', 'success', 2000, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
            } else {
              renderListsTree();
            }
          };

          inp.onkeydown = (ev) => {
            ev.stopPropagation();
            if (ev.key === 'Enter') { ev.preventDefault(); commit(true); }
            else if (ev.key === 'Escape') { ev.preventDefault(); commit(false); }
          };
          inp.onblur = () => commit(true);

          spanEl.textContent = '';
          spanEl.appendChild(inp);
          setTimeout(() => { inp.focus(); inp.select(); }, 15);
        },

        setListSort(sort) { state.ui.listSort = sort; renderListsTree(); saveState(); },
        toggleListItemStatus(cat, id) {
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const targetCat = cat || state.ui.listTab || 'entregas';
          let found = findNodeAndParentInTree(state.lists[targetCat] || [], id);
          let actualCat = targetCat;
          if (!found) {
            for (const c of ['entregas', 'notas', 'compras', 'objetivos']) {
              found = findNodeAndParentInTree(state.lists[c] || [], id);
              if (found) { actualCat = c; break; }
            }
          }
          if (!found || !found.node) return;
          pushUndo('Cambiar estado de tarea');
          const node = found.node;
          const newDone = !(node.status === 'done' || node.done);
          node.status = newDone ? 'done' : 'pending';
          node.done = newDone;
          if (newDone) {
            node.completedAt = Date.now();
            window._ccJustCheckedListId = node.id;
            setTimeout(() => { if (window._ccJustCheckedListId === node.id) window._ccJustCheckedListId = null; }, 450);
          }
          setChildrenStatusCascade(node, newDone);
          updateParentsStatusCascade(state.lists[actualCat] || [], id);
          renderListsTree();
          renderMilestoneWidget();
          renderHeaderAndKPIs();
          if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
          saveState();
          if (newDone) {
            this.showToast(`Completada: "${node.title}"`, 'success', 2800, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          }
        },
        deleteListItem(cat, id) {
          if (!id) return;
          const targetCat = cat || state.ui.listTab || 'entregas';
          let found = findNodeAndParentInTree(state.lists[targetCat] || [], id);
          let actualCat = targetCat;
          if (!found) {
            for (const c of ['entregas', 'notas', 'compras', 'objetivos']) {
              found = findNodeAndParentInTree(state.lists[c] || [], id);
              if (found) { actualCat = c; break; }
            }
          }
          if (found) {
            pushUndo('Eliminar elemento');
            lastDeletedItem = { type: 'list', cat: actualCat, item: found.node };
            found.array.splice(found.index, 1);
            showUndoToast('Elemento eliminado.');
            renderListsTree();
            renderMilestoneWidget();
            saveState();
          }
        },
        addNewListItem() {
          const cat = state.ui.listTab || 'entregas';
          const titleInput = document.getElementById('newListItemInput');
          const title = titleInput.value.trim();
          if (!title) return;
          const date = document.getElementById('newListItemDate').value;
          const time = (document.getElementById('newListItemTime')?.value || '').trim();
          const note = (document.getElementById('newListItemNote')?.value || '').trim();
          const isPinned = !!document.getElementById('newListItemPinned')?.checked;
          const isContainer = !!document.getElementById('newListItemIsContainer')?.checked;

          pushUndo('Añadir elemento');
          state.lists[cat].push({
            id: 'it_' + Date.now(),
            title,
            note: note || '',
            date: date || null,
            time: time || null,
            pinned: isPinned,
            isContainer: isContainer,
            status: 'pending',
            children: []
          });

          titleInput.value = '';
          if (document.getElementById('newListItemTime')) document.getElementById('newListItemTime').value = '';
          if (document.getElementById('newListItemNote')) document.getElementById('newListItemNote').value = '';
          if (document.getElementById('newListItemPinned')) document.getElementById('newListItemPinned').checked = false;
          if (document.getElementById('newListItemIsContainer')) document.getElementById('newListItemIsContainer').checked = false;
          renderListsTree();
          saveState();
        },

        togglePinListItem(cat, id) {
          const it = state.lists[cat].find(x => x.id === id);
          if (it) {
            pushUndo('Fijar/desfijar elemento');
            it.pinned = !it.pinned;
          }
          renderListsTree();
          saveState();
        },

        openEditListItemModal(cat, id) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;
          const it = found.node;
          document.getElementById('editListItemCategory').value = cat;
          document.getElementById('editListItemId').value = it.id;
          document.getElementById('editListItemTitle').value = it.title || '';
          document.getElementById('editListItemNote').value = it.note || '';
          document.getElementById('editListItemDate').value = it.date || '';
          if (document.getElementById('editListItemTime')) document.getElementById('editListItemTime').value = it.time || '';

          const pinBox = document.getElementById('editListItemPinned')?.closest('label');
          const contBox = document.getElementById('editListItemIsContainer')?.closest('label');
          if (found.parent) {
            if (pinBox) pinBox.classList.add('hidden');
            if (contBox) contBox.classList.add('hidden');
          } else {
            if (pinBox) pinBox.classList.remove('hidden');
            if (contBox) contBox.classList.remove('hidden');
            document.getElementById('editListItemPinned').checked = !!it.pinned;
            document.getElementById('editListItemIsContainer').checked = !!it.isContainer;
          }

          document.getElementById('modalEditListItem').classList.remove('hidden');
        },

        saveEditedListItem() {
          const cat = document.getElementById('editListItemCategory').value;
          const id = document.getElementById('editListItemId').value;
          const title = document.getElementById('editListItemTitle').value.trim();
          if (!title) return this.showToast('El título no puede estar vacío.', 'error');

          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (found) {
            pushUndo('Editar elemento');
            found.node.title = title;
            found.node.note = document.getElementById('editListItemNote').value.trim();
            found.node.date = document.getElementById('editListItemDate').value || null;
            found.node.time = (document.getElementById('editListItemTime')?.value || '').trim() || null;
            if (!found.parent) {
              found.node.pinned = document.getElementById('editListItemPinned').checked;
              found.node.isContainer = document.getElementById('editListItemIsContainer').checked;
            }
          }
          app.closeModal('modalEditListItem');
          renderListsTree();
          saveState();
        },

        openAddSubtaskModal(cat, itemId) {
          activeSubtaskPromptContext = { cat, itemId };
          const titleEl = document.getElementById('modalSubtaskTitle');
          const breadcrumbBox = document.getElementById('modalSubtaskBreadcrumbBox');
          const breadcrumbEl = document.getElementById('modalSubtaskParentBreadcrumb');

          const path = getNodePath(state.lists[cat] || [], itemId);
          if (breadcrumbBox && breadcrumbEl) {
            if (path && path.length > 0) {
              breadcrumbBox.classList.remove('hidden');
              breadcrumbEl.innerHTML = path.map(p => `<span class="px-1.5 py-0.5 rounded subpanel-bg border border-theme/30 text-stone-700 dark:text-slate-200 font-bold truncate max-w-[120px]">${p}</span>`).join('<span class="text-stone-400 font-black">➔</span>') + '<span class="text-theme-main font-black">➔ [Nueva Subnota]</span>';
            } else {
              breadcrumbBox.classList.add('hidden');
            }
          }

          if (titleEl) {
            titleEl.innerHTML = `<svg class="w-4 h-4 text-theme-main inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> <span>Añadir Subnota</span>`;
          }
          document.getElementById('modalSubtaskInput').value = '';
          document.getElementById('modalSubtaskDate').value = '';
          if (document.getElementById('modalSubtaskTime')) document.getElementById('modalSubtaskTime').value = '';
          document.getElementById('modalSubtaskPrompt').classList.remove('hidden');
          setTimeout(() => document.getElementById('modalSubtaskInput').focus(), 50);
        },

        promptAddSubtask(cat, containerId) {
          app.openAddSubtaskModal(cat, containerId);
        },

        confirmAddSubtask() {
          if (!activeSubtaskPromptContext) return;
          const { cat, itemId } = activeSubtaskPromptContext;
          const title = document.getElementById('modalSubtaskInput').value.trim();
          if (!title) return;
          const dateStr = document.getElementById('modalSubtaskDate').value || null;
          const timeStr = (document.getElementById('modalSubtaskTime')?.value || '').trim() || null;

          const found = findNodeAndParentInTree(state.lists[cat] || [], itemId);
          if (found) {
            pushUndo('Añadir subnota');
            if (!Array.isArray(found.node.children)) found.node.children = [];
            found.node.children.push({
              id: 'sub_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
              title: title,
              date: dateStr,
              time: timeStr,
              done: false,
              children: []
            });
            found.node.collapsed = false;
            renderListsTree();
            saveState();
          }
          app.closeModal('modalSubtaskPrompt');
        },

        switchToSubtaskSeries() {
          if (!activeSubtaskPromptContext) return;
          const { cat, itemId } = activeSubtaskPromptContext;
          this.closeModal('modalSubtaskPrompt');
          this.openSubtaskSeriesModal(cat, itemId);
        },

        openSubtaskSeriesModal(cat, itemId) {
          activeSubtaskSeriesContext = { cat, itemId };
          const breadcrumbBox = document.getElementById('seriesModalBreadcrumbBox');
          const breadcrumbEl = document.getElementById('seriesModalParentBreadcrumb');

          const path = getNodePath(state.lists[cat] || [], itemId);
          if (breadcrumbBox && breadcrumbEl) {
            if (path && path.length > 0) {
              breadcrumbBox.classList.remove('hidden');
              breadcrumbEl.innerHTML = path.map(p => `<span class="px-2 py-0.5 rounded-lg bg-stone-200 dark:bg-slate-800 border border-stone-300 dark:border-slate-700 text-stone-800 dark:text-slate-200 font-bold truncate max-w-[140px]">${p}</span>`).join('<span class="text-stone-400 dark:text-slate-500 font-black">➔</span>') + '<span class="text-theme-positive dark:text-theme-positive font-black">➔ [Serie Secuencial]</span>';
            } else {
              breadcrumbBox.classList.add('hidden');
            }
          }

          // Resetear fechas manuales y asignar fecha inicial por defecto
          manualSeriesDates = {};
          const dateInput = document.getElementById('seriesStartDate');
          if (dateInput && !dateInput.value) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            dateInput.value = `${yyyy}-${mm}-${dd}`;
          }

          this.updateSubtaskSeriesPreview();
          document.getElementById('modalSubtaskSeriesPrompt').classList.remove('hidden');
          setTimeout(() => {
            const patternInput = document.getElementById('seriesPatternInput');
            if (patternInput) {
              patternInput.focus();
              patternInput.select();
            }
          }, 50);
        },

        setSeriesPatternPreset(preset) {
          const input = document.getElementById('seriesPatternInput');
          if (input) {
            input.value = preset;
            this.updateSubtaskSeriesPreview();
          }
        },

        toggleSeriesDatesSection() {
          const enabled = document.getElementById('seriesEnableDates')?.checked;
          const controls = document.getElementById('seriesDatesControls');
          if (controls) {
            if (enabled) {
              controls.classList.remove('hidden');
            } else {
              controls.classList.add('hidden');
            }
          }
          this.updateSubtaskSeriesPreview();
        },

        handleSeriesIntervalChange() {
          const type = document.getElementById('seriesIntervalType')?.value;
          const stepBox = document.getElementById('seriesIntervalStepBox');
          const stepLabel = document.getElementById('seriesIntervalStepLabel');
          const stepInput = document.getElementById('seriesIntervalStep');

          if (stepBox && stepLabel && stepInput) {
            if (type === 'days') {
              stepBox.classList.remove('hidden');
              stepLabel.textContent = 'Paso (cada N días):';
              if (!stepInput.value || Number(stepInput.value) <= 0) stepInput.value = '2';
            } else if (type === 'hours') {
              stepBox.classList.remove('hidden');
              stepLabel.textContent = 'Paso (cada N horas):';
              if (!stepInput.value || Number(stepInput.value) <= 0) stepInput.value = '12';
            } else {
              stepBox.classList.add('hidden');
            }
          }
          this.updateSubtaskSeriesPreview();
        },

        calculateSeriesItems() {
          const patternRaw = (document.getElementById('seriesPatternInput')?.value || '').trim();
          const pattern = patternRaw || 'Subnota {n}';
          const enableDates = !!document.getElementById('seriesEnableDates')?.checked;
          const startDateStr = document.getElementById('seriesStartDate')?.value || '';
          const startTimeStr = (document.getElementById('seriesStartTime')?.value || '').trim();
          const intervalType = document.getElementById('seriesIntervalType')?.value || 'weekly';
          const intervalStep = Math.max(1, parseInt(document.getElementById('seriesIntervalStep')?.value, 10) || 1);
          const adjustWeekend = !!document.getElementById('seriesAdjustWeekend')?.checked;

          let rawItems = [];
          if (pattern.includes(',')) {
            // Lista separada por comas (ej. "Paso A, Paso B, Paso C")
            rawItems = pattern.split(',').map(s => s.trim()).filter(Boolean);
          } else {
            let start = parseInt(document.getElementById('seriesStartNum')?.value, 10);
            let end = parseInt(document.getElementById('seriesEndNum')?.value, 10);
            if (isNaN(start)) start = 1;
            if (isNaN(end)) end = 6;
            if (start > end) {
              const tmp = start; start = end; end = tmp;
            }
            // Límite de seguridad
            const count = Math.min(50, end - start + 1);
            for (let i = 0; i < count; i++) {
              const num = start + i;
              const title = pattern.includes('{n}') ? pattern.replace(/\{n\}/g, num) : `${pattern} ${num}`;
              rawItems.push(title);
            }
          }

          if (rawItems.length === 0) rawItems = ['Subnota 1'];

          if (!enableDates) {
            return rawItems.map((title, idx) => {
              const m = manualSeriesDates[idx] || {};
              return {
                title,
                date: m.date || null,
                time: m.time || null
              };
            });
          }

          let baseDate = null;
          if (enableDates && startDateStr) {
            const timePart = startTimeStr || '23:59';
            const [y, m, d] = startDateStr.split('-').map(Number);
            const [hh, mm] = timePart.split(':').map(Number);
            baseDate = new Date(y, m - 1, d, isNaN(hh) ? 23 : hh, isNaN(mm) ? 59 : mm);
          }

          const items = rawItems.map((title, idx) => {
            if (!baseDate || isNaN(baseDate.getTime())) {
              return { title, date: null, time: null };
            }

            const itemDate = new Date(baseDate.getTime());
            if (intervalType === 'weekly') {
              itemDate.setDate(itemDate.getDate() + (idx * 7));
            } else if (intervalType === 'biweekly') {
              itemDate.setDate(itemDate.getDate() + (idx * 14));
            } else if (intervalType === 'days') {
              itemDate.setDate(itemDate.getDate() + (idx * intervalStep));
            } else if (intervalType === 'hours') {
              itemDate.setTime(itemDate.getTime() + (idx * intervalStep * 3600000));
            }

            if (adjustWeekend) {
              const dayOfWeek = itemDate.getDay(); // 0 is Sunday, 6 is Saturday
              if (dayOfWeek === 6) { // Sábado -> mover a viernes
                itemDate.setDate(itemDate.getDate() - 1);
              } else if (dayOfWeek === 0) { // Domingo -> mover a viernes
                itemDate.setDate(itemDate.getDate() - 2);
              }
            }

            const yyyy = itemDate.getFullYear();
            const mm = String(itemDate.getMonth() + 1).padStart(2, '0');
            const dd = String(itemDate.getDate()).padStart(2, '0');
            const dateStr = `${yyyy}-${mm}-${dd}`;
            
            const hours = String(itemDate.getHours()).padStart(2, '0');
            const mins = String(itemDate.getMinutes()).padStart(2, '0');
            const timeStr = `${hours}:${mins}`;

            return {
              title,
              date: dateStr,
              time: startTimeStr ? timeStr : null
            };
          });

          return items;
        },

        updateSubtaskSeriesPreview() {
          const items = this.calculateSeriesItems();
          const countBadge = document.getElementById('seriesPreviewCountBadge');
          const generateBtnText = document.getElementById('seriesGenerateBtnText');
          const previewList = document.getElementById('seriesPreviewList');
          const enableDates = !!document.getElementById('seriesEnableDates')?.checked;

          if (countBadge) countBadge.textContent = `${items.length} ${items.length === 1 ? 'elemento' : 'elementos'}`;
          if (generateBtnText) generateBtnText.textContent = `Generar ${items.length} ${items.length === 1 ? 'Subnota' : 'Subnotas'}`;

          if (previewList) {
            if (items.length === 0) {
              previewList.innerHTML = `<div class="p-3 text-center text-stone-400 dark:text-slate-500 italic">No hay subnotas configuradas.</div>`;
              return;
            }
            if (enableDates) {
              previewList.innerHTML = items.map(item => `
                <div class="flex items-center justify-between p-1.5 rounded-lg bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
                  <div class="flex items-center gap-1.5 truncate mr-2">
                    <span class="text-theme-positive font-bold shrink-0">•</span>
                    <span class="font-semibold text-stone-800 dark:text-slate-200 truncate">${item.title}</span>
                  </div>
                  ${item.date ? `<span class="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-theme-positive bg-theme-positive-soft px-1.5 py-0.5 rounded border border-theme-positive shrink-0"><svg class="w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>${item.date}${item.time ? ' ' + item.time : ''}</span>` : '<span class="text-[10px] text-stone-400 dark:text-slate-500 shrink-0">Sin fecha</span>'}
                </div>
              `).join('');
            } else {
              previewList.innerHTML = items.map((item, idx) => `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between p-1.5 rounded-lg bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-800 gap-1.5">
                  <div class="flex items-center gap-1.5 truncate">
                    <span class="text-theme-warning font-bold shrink-0">•</span>
                    <span class="font-semibold text-stone-800 dark:text-slate-200 truncate">${item.title}</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <input type="date" value="${item.date || ''}" onchange="app.updateManualSeriesItem(${idx}, 'date', this.value)" class="input-bg border rounded-md px-1.5 py-0.5 text-[10px] font-mono outline-none focus:border-theme-positive text-stone-800 dark:text-slate-200" title="Fecha manual" />
                    <input type="time" value="${item.time || ''}" onchange="app.updateManualSeriesItem(${idx}, 'time', this.value)" class="input-bg border rounded-md px-1 py-0.5 text-[10px] font-mono outline-none focus:border-theme-positive text-stone-800 dark:text-slate-200" title="Hora manual" />
                    ${item.date ? `<button type="button" onclick="app.clearManualSeriesItem(${idx})" class="p-0.5 rounded text-stone-400 hover:text-theme-negative transition text-[10px]" title="Borrar fecha">✕</button>` : ''}
                  </div>
                </div>
              `).join('');
            }
          }
        },

        updateManualSeriesItem(idx, field, val) {
          manualSeriesDates[idx] = manualSeriesDates[idx] || { date: '', time: '' };
          manualSeriesDates[idx][field] = val ? val.trim() : '';
          this.updateSubtaskSeriesPreview();
        },

        clearManualSeriesItem(idx) {
          if (manualSeriesDates[idx]) {
            delete manualSeriesDates[idx];
          }
          this.updateSubtaskSeriesPreview();
        },

        confirmAddSubtaskSeries() {
          if (!activeSubtaskSeriesContext) return;
          const { cat, itemId } = activeSubtaskSeriesContext;
          const items = this.calculateSeriesItems();

          if (!items || items.length === 0) {
            return this.showToast('No hay elementos a generar.', 'warning');
          }

          const found = findNodeAndParentInTree(state.lists[cat] || [], itemId);
          if (!found) {
            return this.showToast('No se encontró el elemento padre.', 'error');
          }

          pushUndo(`Generar serie de ${items.length} subnotas`);
          if (!Array.isArray(found.node.children)) found.node.children = [];

          const timestamp = Date.now();
          items.forEach((it, idx) => {
            found.node.children.push({
              id: 'sub_' + timestamp + '_' + idx + '_' + Math.random().toString(36).substr(2, 4),
              title: it.title,
              date: it.date || null,
              time: it.time || null,
              done: false,
              pinned: false,
              children: []
            });
          });

          found.node.collapsed = false;
          this.closeModal('modalSubtaskSeriesPrompt');
          activeSubtaskSeriesContext = null;

          showUndoToast(`${items.length} subnotas creadas en secuencia.`);
          renderListsTree();
          renderMilestoneWidget();
          saveState();
        },

        toggleSubtaskStatus(cat, itemId, subId) {
          const targetId = subId || itemId;
          const found = findNodeAndParentInTree(state.lists[cat] || [], targetId);
          if (!found) return;
          pushUndo('Cambiar estado de subnota');
          if (typeof triggerHaptic === 'function') triggerHaptic('light');
          const newDone = !(found.node.status === 'done' || found.node.done);
          found.node.done = newDone;
          found.node.status = newDone ? 'done' : 'pending';
          if (newDone) {
            found.node.completedAt = Date.now();
            window._ccJustCheckedListId = found.node.id;
            setTimeout(() => { if (window._ccJustCheckedListId === found.node.id) window._ccJustCheckedListId = null; }, 450);
          }
          setChildrenStatusCascade(found.node, newDone);
          updateParentsStatusCascade(state.lists[cat] || [], targetId);
          renderListsTree();
          renderMilestoneWidget();
          renderHeaderAndKPIs();
          if (typeof renderPomodoroUI === 'function') renderPomodoroUI();
          saveState();
        },

        deleteSubtask(cat, itemId, subId) {
          const targetId = subId || itemId;
          const found = findNodeAndParentInTree(state.lists[cat] || [], targetId);
          if (!found) return;
          pushUndo('Eliminar subnota');
          found.array.splice(found.index, 1);
          renderListsTree();
          saveState();
        },

        toggleCollapseListNode(cat, itemId) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], itemId);
          if (found && found.node) {
            found.node.collapsed = !found.node.collapsed;
            saveState();
            renderListsTree();
          }
        },

        toggleCollapseAllListNodes(shouldCollapse) {
          const cat = state.ui.listTab || 'entregas';
          const items = state.lists[cat] || [];
          if (shouldCollapse === undefined) {
            let anyExpanded = false;
            function checkOpen(nodes) {
              if (!Array.isArray(nodes) || anyExpanded) return;
              for (const n of nodes) {
                if (Array.isArray(n.children) && n.children.length > 0) {
                  if (!n.collapsed) { anyExpanded = true; break; }
                  checkOpen(n.children);
                }
              }
            }
            checkOpen(items);
            shouldCollapse = anyExpanded;
          }

          function walk(nodes) {
            if (!Array.isArray(nodes)) return;
            nodes.forEach(n => {
              if (n && Array.isArray(n.children) && n.children.length > 0) {
                n.collapsed = shouldCollapse;
                walk(n.children);
              }
            });
          }
          walk(items);
          saveState();
          renderListsTree();
        },

        toggleCompletedAccordion() {
          state.ui.completedOpen = !state.ui.completedOpen;
          renderListsTree();
        },

        async clearCompletedList(cat) {
          const ok = await this.showConfirm({
            title: 'Vaciar tareas completadas',
            message: '¿Eliminar definitivamente todas las tareas completadas de esta lista?',
            confirmText: 'Eliminar',
            isDanger: true
          });
          if (!ok) return;
          pushUndo('Vaciar tareas completadas');
          state.lists[cat] = state.lists[cat].filter(it => it.isContainer || it.status !== 'done');
          renderListsTree();
          saveState();
          this.showToast('Tareas completadas eliminadas.', 'info');
        },
        moveListItem(cat, itemIdOrIdx, dir) {
          pushUndo('Reordenar notas');
          state.ui.listSort = 'manual';

          if (typeof itemIdOrIdx === 'number') {
            const arr = state.lists[cat];
            const target = itemIdOrIdx + dir;
            if (arr && target >= 0 && target < arr.length) {
              const temp = arr[itemIdOrIdx];
              arr[itemIdOrIdx] = arr[target];
              arr[target] = temp;
            }
            renderListsTree();
            saveState();
            return;
          }

          const itemId = String(itemIdOrIdx);
          const moveInNode = (arr, isTopLevel = false) => {
            const itemIdx = arr.findIndex(x => String(x.id) === itemId);
            if (itemIdx !== -1) {
              if (isTopLevel) {
                const isTargetActive = arr[itemIdx].isContainer || arr[itemIdx].status !== 'done';
                const siblings = arr.filter(x => (x.isContainer || x.status !== 'done') === isTargetActive);
                const sIdx = siblings.findIndex(x => String(x.id) === itemId);
                const targetSIdx = sIdx + dir;
                if (targetSIdx >= 0 && targetSIdx < siblings.length) {
                  const targetNeighbor = siblings[targetSIdx];
                  const realIdx1 = arr.findIndex(x => String(x.id) === itemId);
                  const realIdx2 = arr.findIndex(x => String(x.id) === String(targetNeighbor.id));
                  if (realIdx1 !== -1 && realIdx2 !== -1) {
                    const temp = arr[realIdx1];
                    arr[realIdx1] = arr[realIdx2];
                    arr[realIdx2] = temp;
                  }
                }
              } else {
                const targetIdx = itemIdx + dir;
                if (targetIdx >= 0 && targetIdx < arr.length) {
                  const temp = arr[itemIdx];
                  arr[itemIdx] = arr[targetIdx];
                  arr[targetIdx] = temp;
                }
              }
              return true;
            }

            for (const it of arr) {
              if (Array.isArray(it.children) && it.children.length > 0) {
                if (moveInNode(it.children, false)) return true;
              }
            }
            return false;
          };

          if (Array.isArray(state.lists[cat])) {
            moveInNode(state.lists[cat], true);
          }
          renderListsTree();
          saveState();
        },

        // DUPLICAR NOTAS Y SUBNOTAS (con clonación profunda e incremento inteligente de títulos y fechas)
        duplicateListItem(cat, id, forceInstant = false) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;

          // Si tiene fechas o patrón numérico en el título y no es forzado directo, abrir diálogo inteligente
          if (!forceInstant && (nodeHasDates(found.node) || /\d+$/.test(found.node.title.trim()))) {
            this.openSmartDuplicateModal(cat, id);
            return;
          }

          pushUndo('Duplicar elemento');
          const cloned = deepCloneNodeWithNewIds(found.node);
          found.array.splice(found.index + 1, 0, cloned);
          renderListsTree();
          saveState();
          showUndoToast('Elemento duplicado: ' + cloned.title);
        },

        openSmartDuplicateModal(cat, id) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;
          activeSmartDuplicateContext = { cat, id };

          const titleEl = document.getElementById('smartDupSourceTitle');
          const badgeEl = document.getElementById('smartDupDateBadge');
          const countInput = document.getElementById('smartDupCount');
          const enableShiftCheck = document.getElementById('smartDupEnableShift');
          const intervalSelect = document.getElementById('smartDupIntervalDays');

          if (titleEl) {
            titleEl.value = found.node.title;
          }
          const hasDates = nodeHasDates(found.node);
          if (badgeEl) {
            badgeEl.textContent = hasDates ? 'Con fechas' : 'Sin fechas';
            badgeEl.className = hasDates ? 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-theme-positive-soft dark:bg-theme-positive-soft text-theme-positive dark:text-theme-positive font-bold border border-theme-positive shrink-0' : 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-100 dark:bg-slate-800 text-stone-600 dark:text-slate-400 font-bold border border-stone-300 dark:border-slate-700 shrink-0';
          }
          if (countInput) countInput.value = '1';
          if (enableShiftCheck) enableShiftCheck.checked = hasDates;
          if (intervalSelect) intervalSelect.value = '7';
          document.getElementById('smartDupCustomDaysBox')?.classList.add('hidden');

          this.updateSmartDuplicatePreview();
          document.getElementById('modalSmartDuplicate')?.classList.remove('hidden');
          setTimeout(() => titleEl && titleEl.focus(), 60);
        },

        handleSmartDupIntervalChange() {
          const sel = document.getElementById('smartDupIntervalDays')?.value;
          const customBox = document.getElementById('smartDupCustomDaysBox');
          if (customBox) {
            if (sel === 'custom') customBox.classList.remove('hidden');
            else customBox.classList.add('hidden');
          }
          this.updateSmartDuplicatePreview();
        },

        updateSmartDuplicatePreview() {
          if (!activeSmartDuplicateContext) return;
          const { cat, id } = activeSmartDuplicateContext;
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;

          let count = parseInt(document.getElementById('smartDupCount')?.value, 10);
          if (isNaN(count) || count < 1) count = 1;
          if (count > 20) count = 20;

          const baseTitleInput = (document.getElementById('smartDupSourceTitle')?.value || '').trim();
          const baseTitle = baseTitleInput || found.node.title;

          const enableShift = !!document.getElementById('smartDupEnableShift')?.checked;
          const intervalVal = document.getElementById('smartDupIntervalDays')?.value || '7';
          let stepDays = 7;
          if (intervalVal === 'custom') {
            stepDays = parseInt(document.getElementById('smartDupCustomDays')?.value, 10) || 7;
          } else {
            stepDays = parseInt(intervalVal, 10) || 7;
          }
          const adjustWeekend = !!document.getElementById('smartDupAdjustWeekend')?.checked;

          const badge = document.getElementById('smartDupPreviewBadge');
          const btnText = document.getElementById('smartDupConfirmBtnText');
          const previewList = document.getElementById('smartDupPreviewList');

          if (badge) badge.textContent = `${count} ${count === 1 ? 'copia' : 'copias'}`;
          if (btnText) btnText.textContent = `Duplicar ${count} ${count === 1 ? 'Semana / Copia' : 'Semanas / Copias'}`;

          if (previewList) {
            let html = '';
            for (let i = 1; i <= count; i++) {
              let copyTitle;
              if (count === 1 && baseTitleInput && baseTitleInput !== found.node.title) {
                copyTitle = baseTitleInput;
              } else {
                copyTitle = generateNumberedCopyTitle(baseTitle, i);
              }
              const daysShift = enableShift ? (i * stepDays) : 0;
              let dateNote = '';
              if (enableShift && found.node.date) {
                const parts = found.node.date.split('-');
                if (parts.length === 3) {
                  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                  d.setDate(d.getDate() + daysShift);
                  if (adjustWeekend) {
                    const day = d.getDay();
                    if (day === 6) d.setDate(d.getDate() - 1);
                    else if (day === 0) d.setDate(d.getDate() - 2);
                  }
                  const yyyy = d.getFullYear();
                  const mm = String(d.getMonth() + 1).padStart(2, '0');
                  const dd = String(d.getDate()).padStart(2, '0');
                  dateNote = `${yyyy}-${mm}-${dd}`;
                }
              }

              html += `
                <div class="flex items-center justify-between p-1.5 rounded-lg bg-stone-100/90 dark:bg-slate-900 border border-stone-200 dark:border-slate-800">
                  <div class="flex items-center gap-1.5 truncate mr-2">
                    <span class="text-theme-positive font-bold shrink-0">${i}.</span>
                    <span class="font-semibold text-stone-800 dark:text-slate-200 truncate">${copyTitle}</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0 font-mono text-[10px]">
                    ${enableShift ? `<span class="px-1.5 py-0.5 rounded bg-theme-positive-soft dark:bg-theme-positive-soft text-theme-positive dark:text-theme-positive font-bold border border-theme-positive">+${daysShift}d${dateNote ? ' (' + dateNote + ')' : ''}</span>` : '<span class="text-stone-400">Sin desplazar</span>'}
                  </div>
                </div>
              `;
            }
            previewList.innerHTML = html;
          }
        },

        confirmSmartDuplicate(bypassShift = false) {
          if (!activeSmartDuplicateContext) return;
          const { cat, id } = activeSmartDuplicateContext;
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;

          if (bypassShift) {
            this.closeModal('modalSmartDuplicate');
            this.duplicateListItem(cat, id, true);
            return;
          }

          let count = parseInt(document.getElementById('smartDupCount')?.value, 10);
          if (isNaN(count) || count < 1) count = 1;
          if (count > 20) count = 20;

          const baseTitleInput = (document.getElementById('smartDupSourceTitle')?.value || '').trim();
          const baseTitle = baseTitleInput || found.node.title;

          const enableShift = !!document.getElementById('smartDupEnableShift')?.checked;
          const intervalVal = document.getElementById('smartDupIntervalDays')?.value || '7';
          let stepDays = 7;
          if (intervalVal === 'custom') {
            stepDays = parseInt(document.getElementById('smartDupCustomDays')?.value, 10) || 7;
          } else {
            stepDays = parseInt(intervalVal, 10) || 7;
          }
          const adjustWeekend = !!document.getElementById('smartDupAdjustWeekend')?.checked;

          pushUndo(`Duplicar ${count} copias de ${found.node.title}`);

          for (let i = 1; i <= count; i++) {
            const cloned = deepCloneNodeWithNewIds(found.node);
            if (count === 1 && baseTitleInput && baseTitleInput !== found.node.title) {
              cloned.title = baseTitleInput;
            } else {
              cloned.title = generateNumberedCopyTitle(baseTitle, i);
            }
            if (enableShift) {
              shiftNodeDates(cloned, i * stepDays, adjustWeekend);
            }
            found.array.splice(found.index + i, 0, cloned);
          }

          this.closeModal('modalSmartDuplicate');
          activeSmartDuplicateContext = null;

          showUndoToast(`${count} ${count === 1 ? 'copia creada' : 'copias creadas en secuencia.'}`);
          renderListsTree();
          renderMilestoneWidget();
          saveState();
        },

        duplicateFromEditModal() {
          const cat = document.getElementById('editListItemCategory').value;
          const id = document.getElementById('editListItemId').value;
          if (!cat || !id) return;
          app.closeModal('modalEditListItem');
          app.duplicateListItem(cat, id);
        },

        deleteFromEditModal() {
          const cat = document.getElementById('editListItemCategory').value;
          const id = document.getElementById('editListItemId').value;
          if (!cat || !id) return;
          app.closeModal('modalEditListItem');
          app.deleteListItem(cat, id);
        },

        // MOVER / REUBICAR NOTAS Y SUBNOTAS (MODAL DE DESTINO COLAPSABLE)
        openMoveListItemModal(cat, id) {
          const found = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!found) return;
          activeMoveContext = { cat, id, sourceNode: found.node };
          moveModalExpandedIds = new Set(); // Inicia plegado por defecto para no saturar

          const titleEl = document.getElementById('modalMoveItemSourceTitle');
          if (titleEl) titleEl.textContent = found.node.title;

          this.renderMoveDestinationsList();
          document.getElementById('modalMoveItem').classList.remove('hidden');
        },

        toggleMoveDestFolder(nodeId) {
          if (moveModalExpandedIds.has(nodeId)) {
            moveModalExpandedIds.delete(nodeId);
          } else {
            moveModalExpandedIds.add(nodeId);
          }
          this.renderMoveDestinationsList();
        },

        toggleCollapseAllMoveDestinations(shouldCollapse) {
          if (!activeMoveContext) return;
          const { cat, id, sourceNode } = activeMoveContext;
          moveModalExpandedIds.clear();
          if (!shouldCollapse) {
            function addAll(nodes) {
              if (!Array.isArray(nodes)) return;
              nodes.forEach(n => {
                if (n.id === id || isDescendantOf(sourceNode, n.id)) return;
                if (Array.isArray(n.children) && n.children.length > 0) {
                  moveModalExpandedIds.add(n.id);
                  addAll(n.children);
                }
              });
            }
            addAll(state.lists[cat] || []);
          }
          this.renderMoveDestinationsList();
        },

        renderMoveDestinationsList() {
          if (!activeMoveContext) return;
          const { cat, id, sourceNode } = activeMoveContext;
          const destContainer = document.getElementById('modalMoveDestinationsList');
          if (!destContainer) return;

          let html = `
            <button type="button" onclick="app.executeMoveItem('root')" class="w-full text-left p-2.5 rounded-xl border border-stone-300 dark:border-slate-700/80 hover:border-theme hover:border-theme subpanel-bg hover:bg-stone-200/60 hover:bg-theme-soft transition flex items-center justify-between group">
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-theme-main shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                <div>
                  <div class="font-bold text-stone-900 dark:text-white group-hover:text-theme-main dark:group-hover:text-theme-main">Nivel Raíz Principal</div>
                  <div class="text-[10px] text-stone-500 dark:text-slate-400">Mover fuera de cualquier carpeta al listado principal</div>
                </div>
              </div>
              <span class="text-xs text-theme-main dark:text-theme-main font-bold opacity-0 group-hover:opacity-100 transition">Elegir ➔</span>
            </button>
          `;

          function collectDestinations(nodes, depth = 0) {
            if (!Array.isArray(nodes)) return;
            nodes.forEach(n => {
              if (n.id === id || isDescendantOf(sourceNode, n.id)) return;
              const hasChildren = Array.isArray(n.children) && n.children.length > 0;
              const isExpanded = moveModalExpandedIds.has(n.id);
              const indent = depth * 14;
              const isFolder = !!n.isContainer;
              const iconSvg = isFolder
                ? '<svg class="w-3.5 h-3.5 text-theme-main shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>'
                : '<svg class="w-3.5 h-3.5 text-stone-500 dark:text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';

              html += `
                <div style="margin-left: ${indent}px; width: calc(100% - ${indent}px);" class="flex items-center gap-1">
                  ${hasChildren ? `
                    <button type="button" onclick="app.toggleMoveDestFolder('${n.id}')" class="w-6 h-7 rounded-lg hover:bg-theme-soft text-stone-500 dark:text-slate-400 hover:text-theme-main font-bold text-xs flex items-center justify-center shrink-0 transition" title="${isExpanded ? 'Plegar subcarpetas' : 'Desplegar subcarpetas'}">
                      ${isExpanded ? '▼' : '▶'}
                    </button>
                  ` : '<div class="w-6 shrink-0"></div>'}
                  <button type="button" onclick="app.executeMoveItem('${n.id}')" class="flex-1 text-left p-2 rounded-xl border border-stone-300 dark:border-slate-800 hover:border-theme-main subpanel-bg hover:bg-theme-soft/50 transition flex items-center justify-between group min-w-0">
                    <div class="flex items-center gap-2 truncate">
                      ${iconSvg}
                      <span class="font-semibold text-stone-900 dark:text-slate-200 group-hover:text-theme-main truncate">${n.title}</span>
                      ${isFolder ? '<span class="text-[9px] px-1.5 py-0.2 rounded bg-theme-soft text-theme-main border border-theme shrink-0 font-mono">Carpeta</span>' : ''}
                      ${hasChildren ? `<span class="text-[9px] text-stone-500 dark:text-slate-500 font-mono">(${n.children.length})</span>` : ''}
                    </div>
                    <span class="text-xs text-theme-main dark:text-theme-main font-bold opacity-0 group-hover:opacity-100 transition shrink-0 ml-2">Meter aquí ➔</span>
                  </button>
                </div>
              `;

              if (hasChildren && isExpanded) {
                collectDestinations(n.children, depth + 1);
              }
            });
          }

          collectDestinations(state.lists[cat] || [], 0);
          destContainer.innerHTML = html;
        },

        openMoveModalFromEdit() {
          const cat = document.getElementById('editListItemCategory').value;
          const id = document.getElementById('editListItemId').value;
          if (!cat || !id) return;
          app.closeModal('modalEditListItem');
          app.openMoveListItemModal(cat, id);
        },

        executeMoveItem(targetId) {
          if (!activeMoveContext) return;
          const { cat, id } = activeMoveContext;
          if (targetId === id) return this.showToast('No puedes mover una nota dentro de sí misma.', 'warning');

          const sourceFound = findNodeAndParentInTree(state.lists[cat] || [], id);
          if (!sourceFound) return;

          pushUndo('Mover elemento');
          const removed = sourceFound.array.splice(sourceFound.index, 1)[0];

          if (!targetId || targetId === 'root') {
            state.lists[cat].push(removed);
            showUndoToast(`"${removed.title}" movida a la raíz principal.`);
          } else {
            const targetFound = findNodeAndParentInTree(state.lists[cat] || [], targetId);
            if (targetFound) {
              if (!Array.isArray(targetFound.node.children)) targetFound.node.children = [];
              targetFound.node.children.push(removed);
              targetFound.node.collapsed = false;
              showUndoToast(`"${removed.title}" movida dentro de "${targetFound.node.title}".`);
            } else {
              state.lists[cat].push(removed);
            }
          }

          app.closeModal('modalMoveItem');
          activeMoveContext = null;
          renderListsTree();
          saveState();
        },

        // FUNCIONES DE APOYO Y POSICIONAMIENTO UNIVERSAL PARA MENÚS CONTEXTUALES (••• Y CLIC DERECHO)
        positionPopoverMenu(popover, event) {
          if (!popover) return;
          popover.style.visibility = 'hidden';
          popover.classList.remove('hidden');
          const popWidth = popover.offsetWidth || 208;
          const popHeight = popover.offsetHeight || 230;

          let top = 100, left = 100;

          if (event && event.type === 'contextmenu') {
            left = event.clientX;
            top = event.clientY;
          } else if (event && event.currentTarget) {
            const rect = event.currentTarget.getBoundingClientRect();
            left = rect.right - popWidth;
            top = rect.bottom + 4;
            // Si desborda por abajo de la ventana, desplegar hacia arriba del botón
            if (top + popHeight > window.innerHeight - 10) {
              top = rect.top - popHeight - 4;
            }
          }

          // Ajuste estricto dentro del viewport (SIN window.scrollY/X porque es fixed)
          if (left + popWidth > window.innerWidth - 10) left = window.innerWidth - popWidth - 10;
          if (left < 10) left = 10;
          if (top + popHeight > window.innerHeight - 10) top = window.innerHeight - popHeight - 10;
          if (top < 10) top = 10;

          popover.style.top = `${Math.round(top)}px`;
          popover.style.left = `${Math.round(left)}px`;
          popover.style.visibility = 'visible';
        },

        closeAllContextMenus() {
          ['listActionMenuPopover', 'expenseActionMenuPopover', 'habitActionMenuPopover', 'classActionMenuPopover', 'subjectActionMenuPopover', 'workspaceTabActionMenuPopover', 'boardCardMenuPopover', 'baseModuleActionMenuPopover'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
          });
          activeActionsMenuContext = null;
          activeExpenseMenuContext = null;
          activeHabitMenuContext = null;
          activeClassMenuContext = null;
          activeSubjectMenuContext = null;
          activeWorkspaceTabContext = null;
          activeBaseModuleContext = null;
        },

        // MENÚ CONTEXTUAL (••• Y CLIC DERECHO) PARA ELEMENTOS DE LISTAS
        openItemActionsMenu(event, cat, id) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');

          const popover = document.getElementById('listActionMenuPopover');
          if (!popover) return false;

          // Toggle: si ya está abierto para este mismo elemento y fue un clic normal, cerrarlo
          if (!popover.classList.contains('hidden') && activeActionsMenuContext && activeActionsMenuContext.id === id && event && event.type === 'click') {
            this.closeItemActionsMenu();
            return false;
          }

          let targetCat = cat || state.ui.listTab || 'entregas';
          let found = findNodeAndParentInTree(state.lists[targetCat] || [], id);
          let actualCat = targetCat;
          if (!found) {
            for (const c of Object.keys(state.lists || {})) {
              found = findNodeAndParentInTree(state.lists[c] || [], id);
              if (found) { actualCat = c; break; }
            }
          }
          if (!found) return false;

          this.closeAllContextMenus();
          activeActionsMenuContext = { cat: actualCat, id, node: found.node, isContainer: found.node.isContainer, pinned: !!found.node.pinned };

          const isCompleted = !!(found.node.done || found.node.status === 'done');
          const pinTextEl = document.getElementById('listActionMenuPinText');
          if (pinTextEl) pinTextEl.textContent = found.node.pinned ? 'Desfijar' : 'Fijar arriba';

          const restoreBtn = document.getElementById('listActionMenuRestoreBtn');
          const nonCompletedRows = document.querySelectorAll('.list-action-non-completed');
          if (isCompleted) {
            if (restoreBtn) restoreBtn.classList.remove('hidden');
            nonCompletedRows.forEach(el => el.classList.add('hidden'));
          } else {
            if (restoreBtn) restoreBtn.classList.add('hidden');
            nonCompletedRows.forEach(el => el.classList.remove('hidden'));
          }

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeItemActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerMenuAction(action) {
          if (!activeActionsMenuContext) return;
          const { cat, id } = activeActionsMenuContext;
          this.closeItemActionsMenu();

          if (action === 'restore') {
            this.toggleListItemStatus(cat, id);
          } else if (action === 'edit') {
            this.openEditListItemModal(cat, id);
          } else if (action === 'addSubtaskSeries') {
            this.openSubtaskSeriesModal(cat, id);
          } else if (action === 'duplicate') {
            this.duplicateListItem(cat, id);
          } else if (action === 'move') {
            this.openMoveListItemModal(cat, id);
          } else if (action === 'pin') {
            this.togglePinListItem(cat, id);
          } else if (action === 'moveUp') {
            this.moveListItem(cat, id, -1);
          } else if (action === 'moveDown') {
            this.moveListItem(cat, id, 1);
          } else if (action === 'delete') {
            this.deleteListItem(cat, id);
          }
        },

        // MENÚ CONTEXTUAL (••• Y CLIC DERECHO) PARA GASTOS
        openExpenseActionsMenu(event, expenseId) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('expenseActionMenuPopover');
          if (!popover) return false;

          // Toggle si se hace clic repetido en el mismo botón
          if (!popover.classList.contains('hidden') && activeExpenseMenuContext && activeExpenseMenuContext.expenseId === expenseId && event && event.type === 'click') {
            this.closeExpenseActionsMenu();
            return false;
          }

          this.closeAllContextMenus();
          activeExpenseMenuContext = { expenseId };

          const exp = getActiveWeek()?.expenses?.find(e => e && e.id === expenseId);
          const exclLbl = document.getElementById('expenseActionExcludeLabel');
          if (exclLbl && exp) {
            exclLbl.textContent = exp.excludeFromWeeklyLimit ? 'Incluir en límite semanal' : 'Marcar fuera de límite semanal';
          }

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeExpenseActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerExpenseMenuAction(action) {
          if (!activeExpenseMenuContext) return;
          const { expenseId } = activeExpenseMenuContext;
          this.closeExpenseActionsMenu();
          if (action === 'edit') {
            this.openEditExpenseModal(expenseId);
          } else if (action === 'toggle_exclude') {
            this.toggleExpenseWeeklyExclusion(expenseId);
          } else if (action === 'delete') {
            this.deleteExpense(expenseId);
          }
        },

        // MENÚ CONTEXTUAL (••• Y CLIC DERECHO) PARA HÁBITOS PERSONALIZADOS
        openCustomHabitActionsMenu(event, habitId) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('habitActionMenuPopover');
          if (!popover) return false;

          if (!popover.classList.contains('hidden') && activeHabitMenuContext && activeHabitMenuContext.habitId === habitId && event && event.type === 'click') {
            this.closeCustomHabitActionsMenu();
            return false;
          }

          this.closeAllContextMenus();
          activeHabitMenuContext = { habitId };

          const h = (state.customHabits || []).find(item => item.id === habitId);
          const toggleTextEl = document.getElementById('habitActionMenuToggleText');
          if (toggleTextEl && h) {
            toggleTextEl.textContent = (h.active !== false) ? 'Pausar hábito' : 'Activar hábito';
          }

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeCustomHabitActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerHabitMenuAction(action) {
          if (!activeHabitMenuContext) return;
          const { habitId } = activeHabitMenuContext;
          this.closeCustomHabitActionsMenu();
          if (action === 'edit') {
            this.editCustomHabit(habitId);
          } else if (action === 'toggle') {
            this.toggleCustomHabit(habitId);
          } else if (action === 'delete') {
            this.deleteCustomHabit(habitId);
          }
        },

        // MENÚ CONTEXTUAL (••• Y CLIC DERECHO) PARA CLASES DEL HORARIO
        openClassActionsMenu(event, dIdx, cIdx) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('classActionMenuPopover');
          if (!popover) return false;

          if (!popover.classList.contains('hidden') && activeClassMenuContext && activeClassMenuContext.dIdx === dIdx && activeClassMenuContext.cIdx === cIdx && event && event.type === 'click') {
            this.closeClassActionsMenu();
            return false;
          }

          this.closeAllContextMenus();
          activeClassMenuContext = { dIdx, cIdx };

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeClassActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerClassMenuAction(action) {
          if (!activeClassMenuContext) return;
          const { dIdx, cIdx } = activeClassMenuContext;
          this.closeClassActionsMenu();
          if (action === 'edit') {
            this.openEditClassScheduleModal(dIdx, cIdx);
          } else if (action === 'delete') {
            this.deleteClassFromSchedule(dIdx, cIdx);
          }
        },

        // MENÚ CONTEXTUAL (••• Y CLIC DERECHO) PARA ASIGNATURAS
        openSubjectActionsMenu(event, subjectName) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('subjectActionMenuPopover');
          if (!popover) return false;

          if (!popover.classList.contains('hidden') && activeSubjectMenuContext && activeSubjectMenuContext.subjectName === subjectName && event && event.type === 'click') {
            this.closeSubjectActionsMenu();
            return false;
          }

          this.closeAllContextMenus();
          activeSubjectMenuContext = { subjectName };

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeSubjectActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerSubjectMenuAction(action) {
          if (!activeSubjectMenuContext) return;
          const { subjectName } = activeSubjectMenuContext;
          this.closeSubjectActionsMenu();
          if (action === 'hours') {
            this.promptSetSubjectStudyHours(subjectName);
          } else if (action === 'stats') {
            this.openSubjectStudyStatsModal(subjectName);
          } else if (action === 'delete') {
            this.deleteSubjectPrompt(subjectName);
          }
        },

        // MENÚ CONTEXTUAL (CLIC DERECHO) PARA PESTAÑAS DE VENTANAS
        openWorkspaceTabContextMenu(event, wsId) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('workspaceTabActionMenuPopover');
          if (!popover) return false;

          this.closeAllContextMenus();
          activeWorkspaceTabContext = { wsId };

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeWorkspaceTabActionsMenu() {
          this.closeAllContextMenus();
        },

        triggerWorkspaceTabMenuAction(action) {
          if (!activeWorkspaceTabContext) return;
          const { wsId } = activeWorkspaceTabContext;
          this.closeWorkspaceTabActionsMenu();
          if (!window.WorkspacesManager) return;
          const ws = window.WorkspacesManager.getWorkspaceById(wsId);
          if (!ws) return;

          if (action === 'rename') {
            this.showPrompt({
              title: 'Renombrar Ventana',
              message: 'Introduce el nuevo nombre para la ventana:',
              defaultValue: ws.name
            }).then(name => {
              if (name && name.trim()) {
                window.WorkspacesManager.renameWorkspace(wsId, name.trim());
              }
            });
          } else if (action === 'duplicate') {
            window.WorkspacesManager.duplicateWorkspace(wsId);
          } else if (action === 'reset') {
            if (window.WorkspacesManager) {
              window.WorkspacesManager.switchWorkspace(wsId);
              const factoryList = (typeof FACTORY_WORKSPACES !== 'undefined') ? FACTORY_WORKSPACES : null;
              if (factoryList) {
                const factoryWs = factoryList.find(f => f.id === wsId);
                if (factoryWs && ws) {
                  ws.grid = JSON.parse(JSON.stringify(factoryWs.grid || {}));
                  ws.sidebarWidgets = JSON.parse(JSON.stringify(factoryWs.sidebarWidgets || []));
                  ws.dockWidgets = JSON.parse(JSON.stringify(factoryWs.dockWidgets || []));
                }
              }
              window.WorkspacesManager.mountActiveWorkspace();
              window.WorkspacesManager.renderNavBar();
            }
            if (typeof renderApp === 'function') renderApp();
            if (window.GridEngine) {
              window.GridEngine.compactGrid();
              window.GridEngine.applyGridLayout();
            }
            if (typeof saveState === 'function') saveState();
            this.showToast('Ventana restablecida a la disposición predeterminada.', 'blue');
          } else if (action === 'delete') {
            this.showConfirm({
              title: 'Eliminar Ventana',
              message: '¿Estás seguro de que deseas eliminar la ventana "' + ws.name + '"?',
              confirmText: 'Eliminar',
              cancelText: 'Cancelar',
              isDanger: true
            }).then(confirmed => {
              if (confirmed) {
                window.WorkspacesManager.deleteWorkspace(wsId);
              }
            });
          }
        },

        // MENÚ CONTEXTUAL (CLIC DERECHO) PARA PASTILLAS DE MÓDULOS BASE
        openBaseModuleContextMenu(event, moduleKey) {
          if (event) {
            event.preventDefault();
            event.stopPropagation();
            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
          }
          document.getElementById('boardCardMenuPopover')?.classList.add('hidden');
          const popover = document.getElementById('baseModuleActionMenuPopover');
          if (!popover) return false;

          this.closeAllContextMenus();
          activeBaseModuleContext = { moduleKey };

          const enabled = getWeekEnabledModules(getActiveWeek());
          const isAct = enabled[moduleKey] !== false;
          const toggleTxt = document.getElementById('baseModuleMenuToggleText');
          if (toggleTxt) toggleTxt.textContent = isAct ? 'Pausar módulo' : 'Activar módulo';

          this.positionPopoverMenu(popover, event);
          return false;
        },

        closeBaseModuleContextMenu() {
          const popover = document.getElementById('baseModuleActionMenuPopover');
          if (popover) popover.classList.add('hidden');
          activeBaseModuleContext = null;
        },

        triggerBaseModuleMenuAction(action) {
          if (!activeBaseModuleContext) return;
          const { moduleKey } = activeBaseModuleContext;
          this.closeBaseModuleContextMenu();

          if (action === 'edit') {
            this.openBaseModuleEditModal(moduleKey);
          } else if (action === 'toggle') {
            this.toggleModule(moduleKey);
          } else if (action === 'reset') {
            this.resetBaseModuleToDefault(moduleKey);
          }
        },

        openBaseModuleEditModal(moduleKey) {
          activeBaseModuleEditKey = moduleKey;
          const modal = document.getElementById('modalEditBaseModule');
          const titleEl = document.getElementById('modalEditBaseModuleTitle');
          const bodyEl = document.getElementById('modalEditBaseModuleBody');
          if (!modal || !titleEl || !bodyEl) return;

          const g = state.goalsTemplate || {};
          let title = '';
          let bodyHtml = '';

          if (moduleKey === 'gym') {
            title = 'Configuración: Gimnasio';
            bodyHtml = `
              <div class="space-y-1.5">
                <label class="block font-bold text-stone-700 dark:text-slate-300">Sesiones semanales recomendadas:</label>
                <input id="editBaseGymSessions" type="number" min="1" max="14" value="${g.gymSessions || 4}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                <span class="text-[10px] text-stone-400 dark:text-slate-500">Número de entrenamientos objetivo por semana.</span>
              </div>
            `;
          } else if (moduleKey === 'run') {
            title = 'Configuración: Running / Cardio';
            bodyHtml = `
              <div class="space-y-1.5">
                <label class="block font-bold text-stone-700 dark:text-slate-300">Kilómetros totales semanales:</label>
                <input id="editBaseRunKm" type="number" min="1" max="200" step="0.5" value="${g.runKm || 15}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                <span class="text-[10px] text-stone-400 dark:text-slate-500">Distancia objetivo total acumulada por semana.</span>
              </div>
            `;
          } else if (moduleKey === 'study') {
            const daily = (g.studyHoursDaily && Array.isArray(g.studyHoursDaily)) ? g.studyHoursDaily : [3, 3, 3, 3, 3, 0, 0];
            const totalStudy = daily.slice(0, 5).reduce((a, b) => a + Number(b || 0), 0);
            title = 'Configuración: Estudio';
            bodyHtml = `
              <div class="space-y-2">
                <div class="space-y-1.5">
                  <label class="block font-bold text-stone-700 dark:text-slate-300">Horas de estudio totales (Lunes a Viernes):</label>
                  <input id="editBaseStudyTotal" type="number" min="1" max="70" step="0.5" value="${totalStudy || 15}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                </div>
                <span class="text-[10px] text-stone-400 dark:text-slate-500">Se distribuirá equitativamente entre los 5 días laborales (~${(totalStudy / 5).toFixed(1)}h/día).</span>
              </div>
            `;
          } else if (moduleKey === 'academic') {
            title = 'Configuración: Asistencia a Clases';
            bodyHtml = `
              <div class="space-y-1.5">
                <label class="block font-bold text-stone-700 dark:text-slate-300">Porcentaje mínimo de asistencia objetivo (%):</label>
                <input id="editBaseAcademicPct" type="number" min="50" max="100" value="${g.minAttendancePercent || 85}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                <span class="text-[10px] text-stone-400 dark:text-slate-500">Porcentaje de asistencia para considerar cumplido el objetivo académico.</span>
              </div>
            `;
          } else if (moduleKey === 'nutri') {
            const n = g.nutri || {};
            title = 'Configuración: Nutrición y Calorías';
            bodyHtml = `
              <div class="space-y-2.5">
                <div class="space-y-1">
                  <label class="block font-bold text-stone-700 dark:text-slate-300">Fase Nutricional:</label>
                  <select id="editBaseNutriPhase" class="w-full input-bg border rounded-lg px-3 py-2 text-xs font-semibold outline-none">
                    <option value="volumen" ${n.phase === 'volumen' ? 'selected' : ''}>Volumen (+ Superávit)</option>
                    <option value="definicion" ${n.phase === 'definicion' ? 'selected' : ''}>Definición (- Déficit)</option>
                    <option value="mantenimiento" ${n.phase === 'mantenimiento' ? 'selected' : ''}>Mantenimiento</option>
                  </select>
                </div>
                <div class="space-y-1">
                  <label class="block font-bold text-stone-700 dark:text-slate-300">Calorías Diarias Objetivo (kcal):</label>
                  <input id="editBaseNutriKcal" type="number" min="1000" max="6000" step="50" value="${n.kcal || 2800}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                </div>
                <div class="space-y-1">
                  <label class="block font-bold text-stone-700 dark:text-slate-300">Margen de Tolerancia (± kcal):</label>
                  <input id="editBaseNutriMargin" type="number" min="50" max="500" step="25" value="${n.margin || 150}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono text-xs outline-none" />
                </div>
              </div>
            `;
          } else if (moduleKey === 'budget') {
            title = 'Configuración: Presupuesto Semanal';
            bodyHtml = `
              <div class="space-y-1.5">
                <label class="block font-bold text-stone-700 dark:text-slate-300">Límite de Gasto Semanal (€):</label>
                <input id="editBaseBudgetLimit" type="number" min="10" max="2000" step="5" value="${g.budgetLimit || 120}" class="w-full input-bg border rounded-lg px-3 py-2 font-mono font-bold text-sm outline-none" />
                <span class="text-[10px] text-stone-400 dark:text-slate-500">Presupuesto asignado para la semana.</span>
              </div>
            `;
          }

          titleEl.textContent = title;
          bodyEl.innerHTML = bodyHtml;
          this.openModal('modalEditBaseModule');
        },

        saveBaseModuleEditFromModal() {
          if (!activeBaseModuleEditKey) return;
          const k = activeBaseModuleEditKey;
          pushUndo(`Editar parámetros de módulo base: ${k}`);

          if (!state.goalsTemplate) state.goalsTemplate = {};
          const g = state.goalsTemplate;
          const w = getActiveWeek();

          if (k === 'gym') {
            const v = parseInt(document.getElementById('editBaseGymSessions')?.value, 10);
            if (!isNaN(v) && v > 0) {
              g.gymSessions = v;
              if (w && w.goals) w.goals.gymSessions = v;
            }
          } else if (k === 'run') {
            const v = parseFloat(document.getElementById('editBaseRunKm')?.value);
            if (!isNaN(v) && v > 0) {
              g.runKm = v;
              if (w && w.goals) w.goals.runKm = v;
            }
          } else if (k === 'study') {
            const total = parseFloat(document.getElementById('editBaseStudyTotal')?.value);
            if (!isNaN(total) && total > 0) {
              const perDay = parseFloat((total / 5).toFixed(1));
              g.studyHoursDaily = [perDay, perDay, perDay, perDay, perDay, 0, 0];
              if (w) {
                w.studyHoursPlan = [...g.studyHoursDaily];
                if (w.goals) w.goals.studyHours = total;
              }
            }
          } else if (k === 'academic') {
            const v = parseInt(document.getElementById('editBaseAcademicPct')?.value, 10);
            if (!isNaN(v) && v >= 0) {
              g.minAttendancePercent = v;
              if (w && w.goals) w.goals.minAttendancePercent = v;
            }
          } else if (k === 'nutri') {
            if (!g.nutri) g.nutri = {};
            const phase = document.getElementById('editBaseNutriPhase')?.value || 'volumen';
            const kcal = parseInt(document.getElementById('editBaseNutriKcal')?.value, 10) || 2800;
            const margin = parseInt(document.getElementById('editBaseNutriMargin')?.value, 10) || 150;
            g.nutri.phase = phase;
            g.nutri.kcal = kcal;
            g.nutri.margin = margin;
            if (w && w.goals) {
              if (!w.goals.nutri) w.goals.nutri = {};
              w.goals.nutri.phase = phase;
              w.goals.nutri.kcal = kcal;
              w.goals.nutri.margin = margin;
            }
          } else if (k === 'budget') {
            const v = parseFloat(document.getElementById('editBaseBudgetLimit')?.value);
            if (!isNaN(v) && v >= 0) {
              g.budgetLimit = v;
              if (w && w.goals) w.goals.budgetLimit = v;
            }
          }

          this.closeModal('modalEditBaseModule');
          activeBaseModuleEditKey = null;
          saveState();
          renderApp();
          this.showToast('Parámetros actualizados con éxito.', 'success');
        },

        resetBaseModuleToDefault(moduleKey) {
          pushUndo(`Restaurar módulo base ${moduleKey}`);
          const defGoals = DEFAULT_STATE.goalsTemplate;
          if (!state.goalsTemplate) state.goalsTemplate = {};
          if (defGoals[moduleKey] !== undefined) {
            state.goalsTemplate[moduleKey] = JSON.parse(JSON.stringify(defGoals[moduleKey]));
          } else if (moduleKey === 'gym') {
            state.goalsTemplate.gymSessions = 4;
          } else if (moduleKey === 'run') {
            state.goalsTemplate.runKm = 15;
          } else if (moduleKey === 'study') {
            state.goalsTemplate.studyHoursDaily = [3, 3, 3, 3, 3, 0, 0];
          } else if (moduleKey === 'academic') {
            state.goalsTemplate.minAttendancePercent = 85;
          } else if (moduleKey === 'nutri') {
            state.goalsTemplate.nutri = { phase: 'volumen', kcal: 2800, margin: 150, minDays: 6 };
          } else if (moduleKey === 'budget') {
            state.goalsTemplate.budgetLimit = 120;
          }
          saveState();
          renderApp();
          this.showToast('Valores de fábrica restaurados.', 'info');
        },

        selectFocusDay(dIdx) {
          state.ui.selectedFocusDay = dIdx;
          renderDailyHabits();
        },

        // DRAG AND DROP PARA REUBICAR NOTAS ENTRE SÍ O EN RAÍZ
        handleListDragStart(event, cat, id) {
          draggedItemData = { cat, id };
          event.dataTransfer.setData('text/plain', JSON.stringify({ cat, id }));
          event.dataTransfer.effectAllowed = 'move';
          const rootDropZone = document.getElementById('listRootDropZone');
          if (rootDropZone) rootDropZone.classList.remove('hidden');
        },

        handleListDragEnd(event) {
          draggedItemData = null;
          const rootDropZone = document.getElementById('listRootDropZone');
          if (rootDropZone) rootDropZone.classList.add('hidden');
          document.querySelectorAll('.drag-target-hover').forEach(el => el.classList.remove('drag-target-hover'));
        },

        handleListDragOver(event, cat, targetId) {
          if (!draggedItemData || draggedItemData.id === targetId) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          event.currentTarget.classList.add('drag-target-hover');
        },

        handleListDragLeave(event) {
          event.stopPropagation();
          event.currentTarget.classList.remove('drag-target-hover');
        },

        handleListDrop(event, cat, targetId) {
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.classList.remove('drag-target-hover');
          if (!draggedItemData) return;
          const { cat: srcCat, id: srcId } = draggedItemData;
          if (srcId === targetId) return;

          const sourceFound = findNodeAndParentInTree(state.lists[srcCat] || [], srcId);
          if (sourceFound && isDescendantOf(sourceFound.node, targetId)) {
            return this.showToast('No puedes soltar una nota dentro de sus propias subnotas.', 'warning');
          }

          activeMoveContext = { cat: srcCat, id: srcId };
          app.executeMoveItem(targetId);
          const rootDropZone = document.getElementById('listRootDropZone');
          if (rootDropZone) rootDropZone.classList.add('hidden');
        },

        // TOUCH DRAG & DROP PARA MÓVIL (MANTENER PULSADO Y ARRASTRAR)
        handleListTouchStart(event, cat, id) {
          if (event.target.tagName === 'BUTTON' || event.target.tagName === 'INPUT' || event.target.closest('button') || event.target.closest('input')) {
            return;
          }
          if (touchDragTimer) clearTimeout(touchDragTimer);
          const touch = event.touches[0];
          touchStartPos = { x: touch.clientX, y: touch.clientY };
          isTouchDragging = false;
          currentTouchTargetEl = null;

          touchDragTimer = setTimeout(() => {
            isTouchDragging = true;
            draggedItemData = { cat, id };
            const draggedCard = document.getElementById(`list-item-${id}`);
            if (draggedCard) {
              draggedCard.classList.add('ring-2', 'ring-theme-main', 'scale-[1.02]', 'shadow-2xl', 'opacity-80', 'transition-transform');
            }
            if (navigator.vibrate) {
              navigator.vibrate(40);
            }
            const rootDropZone = document.getElementById('listRootDropZone');
            if (rootDropZone) rootDropZone.classList.remove('hidden');
          }, 350);
        },

        handleListTouchMove(event) {
          if (!touchDragTimer && !isTouchDragging) return;
          const touch = event.touches[0];
          const dist = Math.hypot(touch.clientX - touchStartPos.x, touch.clientY - touchStartPos.y);

          // Si el usuario desliza antes de cumplir los 350ms, es scroll de pantalla habitual
          if (!isTouchDragging && dist > 10) {
            clearTimeout(touchDragTimer);
            touchDragTimer = null;
            return;
          }

          if (isTouchDragging) {
            event.preventDefault(); // Evitar scroll mientras se arrastra la nota
            const elementUnderFinger = document.elementFromPoint(touch.clientX, touch.clientY);
            const targetCard = elementUnderFinger ? elementUnderFinger.closest('[data-item-id]') : null;

            document.querySelectorAll('.drag-target-hover').forEach(el => el.classList.remove('drag-target-hover'));
            if (targetCard && targetCard.id !== `list-item-${draggedItemData?.id}`) {
              targetCard.classList.add('drag-target-hover');
              currentTouchTargetEl = targetCard;
            } else {
              currentTouchTargetEl = null;
            }
          }
        },

        handleListTouchEnd(event) {
          if (touchDragTimer) {
            clearTimeout(touchDragTimer);
            touchDragTimer = null;
          }
          if (!isTouchDragging) return;
          isTouchDragging = false;

          const draggedId = draggedItemData ? draggedItemData.id : null;
          const draggedCat = draggedItemData ? draggedItemData.cat : null;
          const draggedCard = draggedId ? document.getElementById(`list-item-${draggedId}`) : null;
          if (draggedCard) {
            draggedCard.classList.remove('ring-2', 'ring-theme-main', 'scale-[1.02]', 'shadow-2xl', 'opacity-80', 'transition-transform');
          }

          document.querySelectorAll('.drag-target-hover').forEach(el => el.classList.remove('drag-target-hover'));
          const rootDropZone = document.getElementById('listRootDropZone');
          if (rootDropZone) rootDropZone.classList.add('hidden');

          if (currentTouchTargetEl && draggedItemData) {
            const targetId = currentTouchTargetEl.getAttribute('data-item-id');
            if (targetId && targetId !== draggedId) {
              const sourceFound = findNodeAndParentInTree(state.lists[draggedCat] || [], draggedId);
              if (sourceFound && isDescendantOf(sourceFound.node, targetId)) {
                draggedItemData = null;
                currentTouchTargetEl = null;
                return this.showToast('No puedes soltar una nota dentro de sus propias subnotas.', 'warning');
              }
              activeMoveContext = { cat: draggedCat, id: draggedId };
              this.executeMoveItem(targetId);
            }
          }
          draggedItemData = null;
          currentTouchTargetEl = null;
        },

        handleRootDragOver(event) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          event.currentTarget.classList.add('border-theme', 'bg-theme-soft');
        },

        handleRootDragLeave(event) {
          event.currentTarget.classList.remove('border-theme', 'bg-theme-soft');
        },

        handleRootDrop(event) {
          event.preventDefault();
          event.currentTarget.classList.remove('border-theme', 'bg-theme-soft');
          if (!draggedItemData) return;
          activeMoveContext = { cat: draggedItemData.cat, id: draggedItemData.id };
          app.executeMoveItem('root');
          const rootDropZone = document.getElementById('listRootDropZone');
          if (rootDropZone) rootDropZone.classList.add('hidden');
        },

        // ========================================================
        // SELECCIÓN MÚLTIPLE Y EDICIÓN MASIVA DE NOTAS / ENTREGAS
        // ========================================================
        handleItemCheckboxToggle(id, event) {
          if (event && event.stopPropagation) event.stopPropagation();
          
          const isShift = event && event.shiftKey;
          if (isShift && lastSelectedId && visibleListItemIds.includes(lastSelectedId) && visibleListItemIds.includes(id)) {
            const idx1 = visibleListItemIds.indexOf(lastSelectedId);
            const idx2 = visibleListItemIds.indexOf(id);
            const start = Math.min(idx1, idx2);
            const end = Math.max(idx1, idx2);
            for (let i = start; i <= end; i++) {
              selectedListItemIds.add(visibleListItemIds[i]);
            }
            lastSelectedId = id;
            selectionModeActive = true;
          } else {
            if (selectedListItemIds.has(id)) {
              selectedListItemIds.delete(id);
            } else {
              selectedListItemIds.add(id);
              lastSelectedId = id;
            }
          }

          if (selectedListItemIds.size > 0) {
            selectionModeActive = true;
          }
          updateBulkToolbar();
          renderListsTree();
        },

        isSelectionModeActive() {
          return selectionModeActive || selectedListItemIds.size > 0;
        },

        toggleSelectMode(forceState) {
          if (typeof forceState === 'boolean') {
            selectionModeActive = forceState;
          } else {
            selectionModeActive = !selectionModeActive;
          }
          if (!selectionModeActive) {
            selectedListItemIds.clear();
            lastSelectedId = null;
          }
          updateBulkToolbar();
          renderListsTree();
        },

        selectAllListItems() {
          visibleListItemIds.forEach(id => selectedListItemIds.add(id));
          if (selectedListItemIds.size > 0) selectionModeActive = true;
          updateBulkToolbar();
          renderListsTree();
        },

        clearListSelection() {
          selectedListItemIds.clear();
          lastSelectedId = null;
          selectionModeActive = false;
          updateBulkToolbar();
          renderListsTree();
        },

        bulkToggleStatus() {
          if (selectedListItemIds.size === 0) return;
          const cat = state.ui.listTab || 'entregas';
          const list = state.lists[cat] || [];
          
          let hasPending = false;
          selectedListItemIds.forEach(id => {
            const found = findNodeAndParentInTree(list, id);
            if (found) {
              const isDone = found.node.status === 'done' || found.node.done;
              if (!isDone) hasPending = true;
            }
          });

          const newStatus = hasPending ? 'done' : 'pending';
          const newDone = hasPending;

          pushUndo(`Cambiar estado de ${selectedListItemIds.size} elementos`);
          selectedListItemIds.forEach(id => {
            const found = findNodeAndParentInTree(list, id);
            if (found) {
              found.node.status = newStatus;
              found.node.done = newDone;
            }
          });

          renderListsTree();
          renderMilestoneWidget();
          saveState();
          this.showToast(`${selectedListItemIds.size} notas marcadas como ${newStatus === 'done' ? 'completadas' : 'pendientes'}.`, 'success');
        },

        bulkTogglePin() {
          if (selectedListItemIds.size === 0) return;
          const cat = state.ui.listTab || 'entregas';
          const list = state.lists[cat] || [];

          let hasUnpinned = false;
          selectedListItemIds.forEach(id => {
            const found = findNodeAndParentInTree(list, id);
            if (found && !found.node.pinned) hasUnpinned = true;
          });

          const newPinned = hasUnpinned;
          pushUndo(`${newPinned ? 'Fijar' : 'Desfijar'} ${selectedListItemIds.size} elementos`);
          selectedListItemIds.forEach(id => {
            const found = findNodeAndParentInTree(list, id);
            if (found) {
              found.node.pinned = newPinned;
            }
          });

          renderListsTree();
          saveState();
          this.showToast(`${selectedListItemIds.size} notas ${newPinned ? 'fijadas' : 'desfijadas'}.`, 'amber');
        },

        async bulkDelete() {
          const count = selectedListItemIds.size;
          if (count === 0) return;
          const cat = state.ui.listTab || 'entregas';

          const confirmed = await this.showConfirm({
            title: 'Eliminar Notas Seleccionadas',
            message: `¿Estás seguro de que deseas eliminar permanentemente las ${count} notas seleccionadas?\n\nEsta acción se puede deshacer de inmediato con Ctrl+Z o el botón Deshacer.`,
            confirmText: 'Eliminar',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!confirmed) return;

          pushUndo(`Eliminar ${count} notas`);
          state.lists[cat] = removeNodesByIdsFromTree(state.lists[cat] || [], selectedListItemIds);

          selectedListItemIds.clear();
          lastSelectedId = null;
          selectionModeActive = false;
          updateBulkToolbar();

          showUndoToast(`${count} notas eliminadas.`);
          renderListsTree();
          renderMilestoneWidget();
          saveState();
        },

        openBulkEditModal() {
          const count = selectedListItemIds.size;
          if (count === 0) return this.showToast('Selecciona primero al menos una nota.', 'amber');

          const cat = state.ui.listTab || 'entregas';
          const list = state.lists[cat] || [];

          document.getElementById('modalBulkEditCount').textContent = count;
          document.getElementById('bulkApplyDate').checked = false;
          document.getElementById('bulkClearDate').checked = false;
          document.getElementById('bulkDateInput').value = '';
          document.getElementById('bulkDateFieldBox').classList.add('opacity-40');

          document.getElementById('bulkApplyTime').checked = false;
          document.getElementById('bulkClearTime').checked = false;
          document.getElementById('bulkTimeInput').value = '';
          document.getElementById('bulkTimeFieldBox').classList.add('opacity-40');

          document.getElementById('bulkApplyMove').checked = false;
          document.getElementById('bulkMoveFieldBox').classList.add('opacity-40');

          document.getElementById('bulkApplyPin').checked = false;
          document.getElementById('bulkPinFieldBox').classList.add('opacity-40');

          document.getElementById('bulkApplyStatus').checked = false;
          document.getElementById('bulkStatusFieldBox').classList.add('opacity-40');

          // Población de carpetas de destino (excluyendo seleccionadas para evitar ciclos)
          const destSelect = document.getElementById('bulkDestinationSelect');
          if (destSelect) {
            let opts = '<option value="__root__">Nivel Principal (Raíz)</option>';
            function scanContainers(nodes, indent = '') {
              nodes.forEach(n => {
                if (n.isContainer && !selectedListItemIds.has(n.id)) {
                  opts += `<option value="${n.id}">${indent}${escapeHtml(n.title)}</option>`;
                  if (Array.isArray(n.children)) scanContainers(n.children, indent + '  ');
                }
              });
            }
            scanContainers(list);
            destSelect.innerHTML = opts;
          }

          this.openModal('modalBulkEditListItems');
        },

        applyBulkEdit() {
          const count = selectedListItemIds.size;
          if (count === 0) {
            this.closeModal('modalBulkEditListItems');
            return;
          }
          const cat = state.ui.listTab || 'entregas';
          const list = state.lists[cat] || [];

          const applyDate = document.getElementById('bulkApplyDate').checked;
          const clearDate = document.getElementById('bulkClearDate').checked;
          const dateVal = clearDate ? null : (document.getElementById('bulkDateInput').value.trim() || null);

          const applyTime = document.getElementById('bulkApplyTime').checked;
          const clearTime = document.getElementById('bulkClearTime').checked;
          const timeVal = clearTime ? null : (document.getElementById('bulkTimeInput').value.trim() || null);

          const applyMove = document.getElementById('bulkApplyMove').checked;
          const targetDestId = document.getElementById('bulkDestinationSelect').value;

          const applyPin = document.getElementById('bulkApplyPin').checked;
          const pinVal = document.getElementById('bulkPinSelect').value === 'pin';

          const applyStatus = document.getElementById('bulkApplyStatus').checked;
          const statusVal = document.getElementById('bulkStatusSelect').value;

          if (!applyDate && !applyTime && !applyMove && !applyPin && !applyStatus) {
            return this.showToast('No has marcado ninguna casilla para modificar.', 'amber');
          }

          pushUndo(`Edición masiva de ${count} notas`);

          const itemsToMove = [];
          selectedListItemIds.forEach(id => {
            const found = findNodeAndParentInTree(list, id);
            if (found) {
              if (applyDate) found.node.date = dateVal;
              if (applyTime) found.node.time = timeVal;
              if (applyPin) found.node.pinned = pinVal;
              if (applyStatus) {
                found.node.status = statusVal;
                found.node.done = (statusVal === 'done');
              }
              if (applyMove) {
                itemsToMove.push({ found, node: found.node });
              }
            }
          });

          // Reubicación de elementos seleccionados si se marcó mover
          if (applyMove && itemsToMove.length > 0) {
            itemsToMove.forEach(({ found }) => {
              found.array.splice(found.index, 1);
            });
            if (targetDestId === '__root__') {
              itemsToMove.forEach(({ node }) => list.push(node));
            } else {
              const destFound = findNodeAndParentInTree(list, targetDestId);
              if (destFound && destFound.node) {
                if (!Array.isArray(destFound.node.children)) destFound.node.children = [];
                itemsToMove.forEach(({ node }) => destFound.node.children.push(node));
              } else {
                itemsToMove.forEach(({ node }) => list.push(node));
              }
            }
          }

          this.closeModal('modalBulkEditListItems');
          selectedListItemIds.clear();
          lastSelectedId = null;
          selectionModeActive = false;
          updateBulkToolbar();
          renderListsTree();
          renderMilestoneWidget();
          saveState();
          this.showToast(`Edición masiva aplicada a ${count} notas.`, 'emerald');
        },

        // CALENDARIO INTERACTIVO INTEGRADO (CUSTOM DATE PICKER)
        openCustomDatePicker(inputElement) {
          if (!inputElement) return;
          if (typeof inputElement === 'string') inputElement = document.getElementById(inputElement);
          if (!inputElement) return;
          datePickerState.activeInput = inputElement;
          let initDate = new Date();
          if (inputElement.value) {
            const parts = inputElement.value.split('-');
            if (parts.length === 3) {
              initDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
              datePickerState.selectedDateStr = inputElement.value;
            } else {
              datePickerState.selectedDateStr = '';
            }
          } else {
            datePickerState.selectedDateStr = '';
          }
          datePickerState.year = initDate.getFullYear();
          datePickerState.month = initDate.getMonth();
          app.renderCustomDatePicker();
          document.getElementById('customDatePickerModal').classList.remove('hidden');
        },

        renderCustomDatePicker() {
          const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
          const titleEl = document.getElementById('datePickerMonthYear');
          if (titleEl) titleEl.textContent = `${monthNames[datePickerState.month]} ${datePickerState.year}`;

          const firstDay = (new Date(datePickerState.year, datePickerState.month, 1).getDay() + 6) % 7;
          const daysInMonth = new Date(datePickerState.year, datePickerState.month + 1, 0).getDate();

          const today = new Date();
          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

          const gridEl = document.getElementById('datePickerDaysGrid');
          if (!gridEl) return;

          let html = '';
          for (let i = 0; i < firstDay; i++) {
            html += `<div></div>`;
          }

          for (let d = 1; d <= daysInMonth; d++) {
            const dStr = `${datePickerState.year}-${String(datePickerState.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isSelected = dStr === datePickerState.selectedDateStr;
            const isToday = dStr === todayStr;

            let cls = 'w-7 h-7 mx-auto rounded-lg flex items-center justify-center font-semibold text-xs transition cursor-pointer ';
            if (isSelected) {
              cls += 'bg-theme-main text-white font-bold shadow-md';
            } else if (isToday) {
              cls += 'border border-theme text-theme-main dark:text-theme-main hover:bg-theme-main/10 font-bold';
            } else {
              cls += 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200';
            }

            html += `<button type="button" onclick="app.datePickerSelectDay('${dStr}')" class="${cls}">${d}</button>`;
          }

          gridEl.innerHTML = html;
        },

        datePickerPrevMonth() {
          datePickerState.month--;
          if (datePickerState.month < 0) {
            datePickerState.month = 11;
            datePickerState.year--;
          }
          app.renderCustomDatePicker();
        },

        datePickerNextMonth() {
          datePickerState.month++;
          if (datePickerState.month > 11) {
            datePickerState.month = 0;
            datePickerState.year++;
          }
          app.renderCustomDatePicker();
        },

        datePickerSelectDay(dateStr) {
          if (datePickerState.activeInput) {
            datePickerState.activeInput.value = dateStr;
            datePickerState.activeInput.dispatchEvent(new Event('change', { bubbles: true }));
            datePickerState.activeInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
          app.closeDatePicker();
        },

        datePickerSetQuick(preset) {
          const d = new Date();
          if (preset === 'mon') {
            const day = (d.getDay() + 6) % 7;
            const daysUntilMon = day === 0 ? 7 : (7 - day);
            d.setDate(d.getDate() + daysUntilMon);
          } else if (typeof preset === 'number') {
            d.setDate(d.getDate() + preset);
          }
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const dayStr = String(d.getDate()).padStart(2, '0');
          app.datePickerSelectDay(`${y}-${m}-${dayStr}`);
        },

        datePickerClear() {
          if (datePickerState.activeInput) {
            datePickerState.activeInput.value = '';
            datePickerState.activeInput.dispatchEvent(new Event('change', { bubbles: true }));
            datePickerState.activeInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
          app.closeDatePicker();
        },

        closeDatePicker() {
          const modal = document.getElementById('customDatePickerModal');
          if (modal) modal.classList.add('hidden');
          datePickerState.activeInput = null;
        },

        openCalendarImportModal() { document.getElementById('calendarImportModal').classList.remove('hidden'); },
        handleIcsFileUpload(event) {
          const file = event.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (e) => {
            const text = e.target.result;
            const matches = text.match(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g) || [];
            let count = 0;
            matches.forEach(m => {
              const summaryMatch = m.match(/SUMMARY:(.*)/);
              const dtstartMatch = m.match(/DTSTART(?:;VALUE=DATE)?:(\d{8})/);
              if (summaryMatch) {
                const title = summaryMatch[1].trim();
                let dateStr = null;
                if (dtstartMatch) {
                  const raw = dtstartMatch[1];
                  dateStr = `${raw.slice(0,4)}-${raw.slice(4,6)}-${raw.slice(6,8)}`;
                }
                state.lists.entregas.push({
                  id: 'ics_' + Date.now() + Math.random(),
                  title,
                  date: dateStr,
                  status: 'pending',
                  children: []
                });
                count++;
              }
            });
            app.closeModal('calendarImportModal');
            renderListsTree();
            saveState();
            app.showToast(`¡Se han importado ${count} eventos de Calendar a la lista de entregas!`, 'success');
          };
          reader.readAsText(file);
        },

        // Tab 2 Metas y Horario
        autoSaveGoalSetting() {
          const g = state.goalsTemplate;
          const gymEl = document.getElementById('goalGymInput');
          if (gymEl && gymEl.value !== '') {
            const v = parseInt(gymEl.value, 10);
            if (!isNaN(v) && v > 0) g.gymSessions = v;
          }
          const runEl = document.getElementById('goalRunKmInput');
          if (runEl && runEl.value !== '') {
            const v = parseFloat(runEl.value);
            if (!isNaN(v) && v >= 0) g.runKm = v;
          }
          const nutriPhaseEl = document.getElementById('goalNutriPhase');
          if (nutriPhaseEl) g.nutri.phase = nutriPhaseEl.value;
          const nutriKcalEl = document.getElementById('goalNutriKcal');
          if (nutriKcalEl && nutriKcalEl.value !== '') {
            const v = parseInt(nutriKcalEl.value, 10);
            if (!isNaN(v) && v >= 500) g.nutri.kcal = v;
          }
          const nutriMarginEl = document.getElementById('goalNutriMargin');
          if (nutriMarginEl && nutriMarginEl.value !== '') {
            const v = parseInt(nutriMarginEl.value, 10);
            if (!isNaN(v) && v >= 10) g.nutri.margin = v;
          }
          const nutriProtEl = document.getElementById('goalNutriProt');
          if (nutriProtEl) {
            const vp = parseInt(nutriProtEl.value, 10);
            g.nutri.prot = (!isNaN(vp) && vp > 0) ? vp : 0;
          }
          const nutriDaysEl = document.getElementById('goalNutriDays');
          if (nutriDaysEl && nutriDaysEl.value !== '') {
            const v = parseInt(nutriDaysEl.value, 10);
            if (!isNaN(v) && v >= 1) g.nutri.minDays = v;
          }
          const attEl = document.getElementById('goalAttPercentInput');
          if (attEl && attEl.value !== '') {
            const v = parseInt(attEl.value, 10);
            if (!isNaN(v) && v >= 0) g.academic.attMinPercent = v;
          }

          const curWk = getActiveWeek();
          if (curWk) {
            curWk.goals = JSON.parse(JSON.stringify(g));
            if (Array.isArray(curWk.days)) {
              curWk.days.forEach(d => {
                if (d.nutritionKcal != null) {
                  const ev = evalNutritionStatus(d.nutritionKcal, g.nutri.kcal, g.nutri.phase, g.nutri.margin);
                  d.nutrition = ev.status === 'pending' ? 'pending' : (ev.score >= 0.8 ? 'success' : 'fail');
                  d.nutritionScore = ev.score;
                }
              });
            }
          }
          renderHeaderAndKPIs();
          saveState(true);
        },
        saveGoalsSettings(showAlert = true) {
          this.autoSaveGoalSetting();
          renderDomains(['kpis', 'habits', 'goals']);
          saveState();
          if (showAlert) this.showToast('¡Metas actualizadas!', 'success');
        },
        setStudyPlanDay(dayIdx, val) {
          const w = getActiveWeek();
          w.studyHoursPlan[dayIdx] = parseFloat(val) || 0;
          if (state.viewingWeek === state.currentWeek) state.goalsTemplate.studyHoursDaily[dayIdx] = w.studyHoursPlan[dayIdx];
          renderDomains(['kpis', 'habits', 'goals']);
          saveState();
        },
        async distributeStudyEvenly() {
          const w = getActiveWeek();
          const totalStr = await this.showPrompt({
            title: 'Distribución de Estudio',
            message: 'Introduce las horas totales de estudio para la semana laboral (L-V):',
            defaultValue: '15.0',
            placeholder: '15.0'
          });
          if (totalStr === null) return;
          const total = parseFloat(totalStr);
          if (isNaN(total) || total <= 0) return;
          const perDay = parseFloat((total / 5).toFixed(1));
          w.studyHoursPlan = [perDay, perDay, perDay, perDay, perDay, 0, 0];
          if (state.viewingWeek === state.currentWeek) state.goalsTemplate.studyHoursDaily = [...w.studyHoursPlan];
          renderApp();
          saveState();
          this.showToast(`Plan de estudio ajustado a ${perDay}h al día (L-V).`, 'success');
        },

        selectScheduleDay(dayIdx) {
          if (!state.ui) state.ui = {};
          state.ui.selectedScheduleDay = dayIdx;
          renderScheduleGrid();
          if (typeof app.saveUiOnly === 'function') app.saveUiOnly();
        },
        renderScheduleGrid() {
          renderScheduleGrid();
        },
        // NUEVO: Modal Añadir o Editar Clase en Horario con chips y tipo General [G]
        openAddClassScheduleModal(dayIdx) {
          activeScheduleAddContext = { dayIdx, classType: 'T' };
          document.getElementById('modalAddClassTitle').innerHTML = `<svg class="w-4 h-4 text-theme-main inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> <span>Añadir Clase al ${DAY_FULL[dayIdx]}</span>`;
          document.getElementById('newClassSubjectInput').value = '';
          document.getElementById('newClassTimeInput').value = '';
          app.selectClassTypeRadio('T');

          // Chips de asignaturas existentes recomendadas
          const existing = Object.keys(state.subjectRules);
          document.getElementById('recommendedSubjectsChips').innerHTML = existing.map(sub => `
            <button type="button" onclick="app.fillNewClassSubject('${sub.replace(/'/g, "\\'")}')" class="px-2 py-0.5 rounded-lg subpanel-bg border hover:border-theme-main text-xs font-semibold text-theme-main">${sub}</button>
          `).join('');

          const submitBtn = document.getElementById('modalAddClassSubmitBtn');
          if (submitBtn) submitBtn.textContent = 'Añadir al Horario';
          document.getElementById('modalAddClassSchedule').classList.remove('hidden');
        },

        openEditClassScheduleModal(dayIdx, classIdx) {
          const cls = state.scheduleTemplate[dayIdx] && state.scheduleTemplate[dayIdx][classIdx];
          if (!cls) return;
          activeScheduleAddContext = { dayIdx, classIdx, classType: cls.type || 'T' };
          document.getElementById('modalAddClassTitle').innerHTML = `<svg class="w-4 h-4 text-theme-main inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> <span>Editar Clase del ${DAY_FULL[dayIdx]}</span>`;
          document.getElementById('newClassSubjectInput').value = cls.subject || '';
          document.getElementById('newClassTimeInput').value = cls.time || '';
          app.selectClassTypeRadio(cls.type || 'T');

          const existing = Object.keys(state.subjectRules);
          document.getElementById('recommendedSubjectsChips').innerHTML = existing.map(sub => `
            <button type="button" onclick="app.fillNewClassSubject('${sub.replace(/'/g, "\\'")}')" class="px-2 py-0.5 rounded-lg subpanel-bg border hover:border-theme-main text-xs font-semibold text-theme-main">${sub}</button>
          `).join('');

          const submitBtn = document.getElementById('modalAddClassSubmitBtn');
          if (submitBtn) submitBtn.textContent = 'Guardar Cambios';
          document.getElementById('modalAddClassSchedule').classList.remove('hidden');
        },

        fillNewClassSubject(sub) {
          document.getElementById('newClassSubjectInput').value = sub;
        },

        selectClassTypeRadio(type) {
          if (!activeScheduleAddContext) return;
          activeScheduleAddContext.classType = type;
          ['T', 'P', 'G'].forEach(t => {
            const btn = document.getElementById(`classTypeBtn_${t}`);
            if (btn) {
              if (t === type) {
                btn.className = 'p-2 rounded-xl border text-center font-bold bg-theme-main text-white border-theme shadow-md';
              } else {
                btn.className = 'p-2 rounded-xl border text-center font-bold subpanel-bg text-slate-400 border-slate-700';
              }
            }
          });
        },

        confirmAddClassSchedule() {
          if (!activeScheduleAddContext) return;
          const sub = document.getElementById('newClassSubjectInput').value.trim();
          if (!sub) return this.showToast('Introduce el nombre de la asignatura.', 'error');
          const time = document.getElementById('newClassTimeInput').value.trim();
          const { dayIdx, classIdx, classType } = activeScheduleAddContext;

          pushUndo('Modificar horario de clases');
          if (classIdx !== undefined) {
            // Edición de clase existente
            const oldClass = state.scheduleTemplate[dayIdx][classIdx];
            state.scheduleTemplate[dayIdx][classIdx] = {
              id: oldClass ? oldClass.id : ('c_' + Date.now()),
              subject: sub,
              type: classType || 'T',
              time: time || ''
            };
            if (!state.subjectRules[sub]) {
              state.subjectRules[sub] = { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
            }
          } else {
            // Nueva clase
            const newClass = {
              id: 'c_' + Date.now(),
              subject: sub,
              type: classType || 'T',
              time: time || ''
            };
            state.scheduleTemplate[dayIdx].push(newClass);
            if (!state.subjectRules[sub]) {
              state.subjectRules[sub] = { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
            }

            // Si estamos en la semana actual, agregar la ranura de asistencia a este día
            if (state.viewingWeek === state.currentWeek) {
              getActiveWeek().days[dayIdx].attendance.push({
                subject: newClass.subject,
                type: newClass.type,
                status: 'pending'
              });
            }
          }

          app.closeModal('modalAddClassSchedule');
          renderDomains(['kpis', 'habits', 'goals']);
          saveState();
        },

        deleteClassFromSchedule(dayIdx, classIdx) {
          pushUndo('Eliminar clase del horario');
          state.scheduleTemplate[dayIdx].splice(classIdx, 1);
          renderDomains(['kpis', 'habits', 'goals']);
          saveState();
        },

        addNewSubjectPrompt() {
          activeSubjectPromptContext = { mode: 'add', oldName: '' };
          document.getElementById('modalSubjectPromptTitle').innerHTML = `<svg class="w-4 h-4 text-theme-main inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> <span>Nueva Asignatura</span>`;
          document.getElementById('modalSubjectPromptLabel').textContent = 'Nombre de la nueva asignatura a registrar:';
          const inp = document.getElementById('modalSubjectPromptInput');
          inp.value = '';
          document.getElementById('modalSubjectPrompt').classList.remove('hidden');
          setTimeout(() => inp.focus(), 50);
        },

        renameSubjectPrompt(oldName) {
          activeSubjectPromptContext = { mode: 'rename', oldName };
          document.getElementById('modalSubjectPromptTitle').innerHTML = `<svg class="w-4 h-4 text-theme-main inline-block mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> <span>Renombrar Asignatura</span>`;
          document.getElementById('modalSubjectPromptLabel').textContent = `Renombrar "${oldName}" a:`;
          const inp = document.getElementById('modalSubjectPromptInput');
          inp.value = oldName;
          document.getElementById('modalSubjectPrompt').classList.remove('hidden');
          setTimeout(() => { inp.focus(); inp.select(); }, 50);
        },

        confirmSubjectPrompt() {
          if (!activeSubjectPromptContext) return;
          const { mode, oldName } = activeSubjectPromptContext;
          const inputVal = document.getElementById('modalSubjectPromptInput').value.trim();
          if (!inputVal) return;

          pushUndo(mode === 'add' ? 'Añadir asignatura' : 'Renombrar asignatura');
          if (mode === 'add') {
            if (state.subjectRules[inputVal]) {
              this.showToast(`La asignatura "${inputVal}" ya existe en la plantilla.`, 'warning');
              return;
            }
            state.subjectRules[inputVal] = { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
          } else if (mode === 'rename') {
            if (inputVal !== oldName) {
              state.subjectRules[inputVal] = state.subjectRules[oldName];
              delete state.subjectRules[oldName];
              state.scheduleTemplate.forEach(day => day.forEach(c => { if (c.subject === oldName) c.subject = inputVal; }));
              Object.values(state.weeks).forEach(wk => wk.days.forEach(d => (d.attendance || []).forEach(c => { if (c.subject === oldName) c.subject = inputVal; })));
              if (state.pomo && state.pomo.selectedSubject === oldName) {
                state.pomo.selectedSubject = inputVal;
              }
            }
          }

          app.closeModal('modalSubjectPrompt');
          renderApp();
          saveState();
        },

        async deleteSubjectPrompt(sub) {
          const ok = await this.showConfirm({
            title: 'Eliminar asignatura',
            message: `¿Estás seguro de que deseas eliminar completamente la asignatura "${sub}" de la plantilla?\n\nEsta acción borrará:\n• Sus reglas académicas y tarjeta de colchón de faltas.\n• Todas sus clases registradas en el horario semanal.\n• Los registros pendientes de asistencia de esta materia en la semana actual.`,
            confirmText: 'Eliminar',
            isDanger: true
          });
          if (!ok) return;

          pushUndo('Eliminar asignatura');
          // 1. Eliminar regla académica
          delete state.subjectRules[sub];

          // 2. Eliminar todas las clases de esta asignatura en el horario semanal de la plantilla
          if (Array.isArray(state.scheduleTemplate)) {
            state.scheduleTemplate.forEach(day => {
              if (Array.isArray(day)) {
                for (let i = day.length - 1; i >= 0; i--) {
                  if (day[i] && day[i].subject === sub) {
                    day.splice(i, 1);
                  }
                }
              }
            });
          }

          // 3. Si Pomodoro tenía seleccionada esta asignatura, volver a "Estudio General"
          if (state.pomo && state.pomo.selectedSubject === sub) {
            state.pomo.selectedSubject = 'Estudio General';
          }

          // 4. Limpiar slots de asistencia pendientes en la semana actual
          const activeWk = getActiveWeek();
          if (activeWk && Array.isArray(activeWk.days)) {
            activeWk.days.forEach(d => {
              if (Array.isArray(d.attendance)) {
                d.attendance = d.attendance.filter(c => c.subject !== sub || c.status !== 'pending');
              }
            });
          }

          renderDomains(['kpis', 'habits', 'goals']);
          saveState();
          this.showToast(`Asignatura "${sub}" eliminada.`, 'info');
        },
        setSubjectRuleType(sub, type) { state.subjectRules[sub].ruleType = type; renderDomains(['kpis', 'goals']); saveState(); },
        setSubjectRuleValue(sub, val) {
          const num = parseInt(val, 10) || 0;
          if (state.subjectRules[sub].ruleType === 'percent') state.subjectRules[sub].minPercent = num;
          else state.subjectRules[sub].fixedMaxFails = num;
          renderDomains(['kpis', 'goals']);
          saveState();
        },
        setSubjectManualTotalClasses(sub, val) {
          const num = Math.max(1, parseInt(val, 10) || 1);
          if (!state.subjectRules[sub]) state.subjectRules[sub] = { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
          state.subjectRules[sub].manualTotalClasses = num;
          renderDomains(['kpis', 'goals']);
          saveState();
          this.showToast(`Total de clases para ${sub} fijado en ${num}.`, 'success');
        },
        resetSubjectManualTotalClasses(sub) {
          if (state.subjectRules[sub]) delete state.subjectRules[sub].manualTotalClasses;
          renderDomains(['kpis', 'goals']);
          saveState();
          this.showToast(`Cálculo de clases para ${sub} restablecido a automático.`, 'info');
        },
        setSubjectManualAbsentTotal(sub, val) {
          const num = Math.max(0, parseInt(val, 10) || 0);
          if (!state.subjectRules[sub]) state.subjectRules[sub] = { ruleType: 'percent', minPercent: 85, fixedMaxFails: 3 };
          state.subjectRules[sub].manualAbsentTotal = num;
          renderDomains(['kpis', 'goals']);
          saveState();
          this.showToast(`Faltas acumuladas para ${sub} fijadas en ${num}.`, 'success');
        },
        resetSubjectManualAbsentTotal(sub) {
          if (state.subjectRules[sub]) delete state.subjectRules[sub].manualAbsentTotal;
          renderDomains(['kpis', 'goals']);
          saveState();
          this.showToast(`Cómputo de faltas para ${sub} restablecido a semanas.`, 'info');
        },

        // Tab 3 Finanzas
        _budgetLiveSaveTimer: null,
        setFinanceMode(mode) {
          state.financeSettings.mode = mode;
          getActiveWeek().budgetLimit = mode === 'auto' ? calculateAutoWeeklyBudget() : state.financeSettings.manualBudget;
          renderDomains(['kpis', 'finance']);
          saveState();
        },
        adjustManualBudget(val, isExact = false) {
          if (!state.financeSettings) state.financeSettings = {};
          if (state.financeSettings.mode === 'auto') state.financeSettings.mode = 'manual';
          const cur = Number(state.financeSettings.manualBudget) || 60;
          const nextVal = Math.max(5, isExact ? Number(val) : (cur + Number(val)));
          state.financeSettings.manualBudget = Number(nextVal.toFixed(2));
          const inp = document.getElementById('tab3ManualBudgetInput');
          if (inp) inp.value = state.financeSettings.manualBudget;
          getActiveWeek().budgetLimit = state.financeSettings.manualBudget;
          renderDomains(['kpis', 'finance']);
          saveState();
        },
        onBudgetInputLiveChange() {
          const s = state.financeSettings;
          const manEl = document.getElementById('tab3ManualBudgetInput');
          const incEl = document.getElementById('tab3MonthlyIncome');
          const savEl = document.getElementById('tab3MonthlySavings');
          const antEl = document.getElementById('tab3AntThreshold');
          if (s.mode !== 'auto' && manEl && manEl.value !== '') {
            s.manualBudget = Math.max(0, parseFloat(manEl.value) || 0);
          }
          if (incEl && incEl.value !== '') s.monthlyIncome = Math.max(0, parseFloat(incEl.value) || 0);
          if (savEl && savEl.value !== '') s.monthlySavingsGoal = Math.max(0, parseFloat(savEl.value) || 0);
          if (antEl && antEl.value !== '') s.antThreshold = Math.max(0, parseFloat(antEl.value) || 0);

          getActiveWeek().budgetLimit = s.mode === 'auto' ? calculateAutoWeeklyBudget() : s.manualBudget;
          if (typeof renderBudgetConfigVisuals === 'function') {
            renderBudgetConfigVisuals(getActiveWeek(), s);
          }
          const stHint = document.getElementById('tab3BudgetLiveStatus');
          if (stHint) stHint.textContent = 'Actualizando...';

          clearTimeout(this._budgetLiveSaveTimer);
          this._budgetLiveSaveTimer = setTimeout(() => {
            renderDomains(['kpis', 'finance']);
            saveState(true);
            const hEl = document.getElementById('tab3BudgetLiveStatus');
            if (hEl) hEl.textContent = 'Guardado automáticamente';
          }, 350);
        },
        saveFinanceSettings() {
          clearTimeout(this._budgetLiveSaveTimer);
          pushUndo('Guardar parámetros financieros');
          const s = state.financeSettings;
          s.manualBudget = parseFloat(document.getElementById('tab3ManualBudgetInput').value) || 60;
          s.monthlyIncome = parseFloat(document.getElementById('tab3MonthlyIncome').value) || 0;
          s.monthlySavingsGoal = parseFloat(document.getElementById('tab3MonthlySavings').value) || 0;
          s.antThreshold = parseFloat(document.getElementById('tab3AntThreshold').value) || 5.0;
          getActiveWeek().budgetLimit = s.mode === 'auto' ? calculateAutoWeeklyBudget() : s.manualBudget;
          renderDomains(['kpis', 'finance']);
          saveState();
          const hEl = document.getElementById('tab3BudgetLiveStatus');
          if (hEl) hEl.textContent = 'Parámetros guardados';
          this.showToast('¡Parámetros financieros guardados!', 'success', 2500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
        },

        // GESTIÓN DE CATEGORÍAS DE GASTOS
        ensureCategoryIds() {
          if (!state.financeSettings) state.financeSettings = {};
          if (!Array.isArray(state.financeSettings.customCategories) || state.financeSettings.customCategories.length === 0) {
            state.financeSettings.customCategories = JSON.parse(JSON.stringify(
              (typeof DEFAULT_FINANCE_CATEGORIES !== 'undefined') ? DEFAULT_FINANCE_CATEGORIES : [
                { id: 'cat_super', name: 'Súper', iconId: 'cart', excludeFromWeeklyByDefault: false },
                { id: 'cat_cafe', name: 'Café', iconId: 'coffee', excludeFromWeeklyByDefault: false },
                { id: 'cat_ocio', name: 'Ocio', iconId: 'beer', excludeFromWeeklyByDefault: false },
                { id: 'cat_transporte', name: 'Transporte', iconId: 'car', excludeFromWeeklyByDefault: false },
                { id: 'cat_compras', name: 'Compras', iconId: 'tag', excludeFromWeeklyByDefault: false },
                { id: 'cat_salud', name: 'Salud', iconId: 'heart', excludeFromWeeklyByDefault: true },
                { id: 'cat_regalos', name: 'Regalos', iconId: 'gift', excludeFromWeeklyByDefault: true },
                { id: 'cat_otros', name: 'Otros', iconId: 'layers', excludeFromWeeklyByDefault: false }
              ]
            ));
          }
          state.financeSettings.customCategories.forEach((c, idx) => {
            if (!c.id) {
              c.id = 'cat_' + idx + '_' + Math.random().toString(36).substr(2, 6);
            }
            const cleanName = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : String(c.name || '').trim();
            c.name = cleanName || 'Otros';
            if (!c.iconId || !SVG_ICON_LIBRARY[c.iconId]) {
              c.iconId = (typeof inferIconIdForCategory === 'function') ? inferIconIdForCategory(c.emoji || c.name) : 'layers';
            }
            if (c.excludeFromWeeklyByDefault === undefined) {
              c.excludeFromWeeklyByDefault = /^(salud|regalos?|extraordinari[oa]s?|viajes?)$/i.test(c.name);
            } else {
              c.excludeFromWeeklyByDefault = Boolean(c.excludeFromWeeklyByDefault);
            }
            if ('emoji' in c) delete c.emoji;
          });
        },

        // --- GESTIÓN DE LA BIBLIOTECA DE ICONOS VECTORIALES SVG ---
        currentIconTarget: null, // 'habit' | 'category'
        currentIconCategoryFilter: 'all',

        openIconPicker(targetType = 'habit') {
          this.currentIconTarget = targetType;
          this.currentIconCategoryFilter = 'all';
          const searchInp = document.getElementById('iconSearchInput');
          if (searchInp) searchInp.value = '';
          this.updateIconCategoryFilterUI();
          this.renderIconGrid();
          this.openModal('modalIconPicker');
          setTimeout(() => searchInp && searchInp.focus(), 60);
        },

        setIconCategoryFilter(cat) {
          this.currentIconCategoryFilter = cat;
          this.updateIconCategoryFilterUI();
          this.renderIconGrid();
        },

        updateIconCategoryFilterUI() {
          const btns = document.querySelectorAll('.icon-cat-btn');
          btns.forEach(b => {
            const c = b.getAttribute('data-cat');
            if (c === this.currentIconCategoryFilter) {
              b.className = 'icon-cat-btn px-2.5 py-1 rounded-lg font-bold bg-theme-main text-white shadow-xs';
            } else {
              b.className = 'icon-cat-btn px-2.5 py-1 rounded-lg font-semibold subpanel-bg border text-stone-600 dark:text-slate-300 hover:border-theme transition';
            }
          });
        },

        filterIcons() {
          this.renderIconGrid();
        },

        renderIconGrid() {
          const container = document.getElementById('iconGridContainer');
          if (!container) return;

          const query = (document.getElementById('iconSearchInput')?.value || '').toLowerCase().trim();
          const cat = this.currentIconCategoryFilter;

          const entries = Object.entries(SVG_ICON_LIBRARY).filter(([id, data]) => {
            if (cat !== 'all' && data.cat !== cat) return false;
            if (!query) return true;
            const fullText = `${data.name} ${data.tags} ${id}`.toLowerCase();
            return fullText.includes(query);
          });

          if (entries.length === 0) {
            container.innerHTML = `<div class="col-span-full py-8 text-center text-slate-400 text-xs">No se encontraron iconos para "${escapeHtml(query)}"</div>`;
            return;
          }

          container.innerHTML = entries.map(([id, data]) => `
            <button type="button" onclick="app.selectIcon('${id}')" class="group flex flex-col items-center justify-center p-2 rounded-xl subpanel-bg border hover:border-theme-main hover:bg-theme-main/10 transition active:scale-95 text-center gap-1.5" title="${data.name}">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center text-stone-700 dark:text-slate-200 group-hover:text-theme-main transition-colors">
                <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${data.svg}</svg>
              </div>
              <span class="text-[9px] font-bold text-stone-600 dark:text-slate-300 group-hover:text-theme-main truncate w-full block">${data.name.split('/')[0].trim()}</span>
            </button>
          `).join('');
        },

        selectIcon(iconId) {
          if (!SVG_ICON_LIBRARY[iconId]) return;
          const target = this.currentIconTarget;

          if (target === 'habit') {
            const iconInp = document.getElementById('habitIconInput');
            const preview = document.getElementById('habitIconPreview');
            if (iconInp) iconInp.value = iconId;
            if (preview) {
              preview.innerHTML = renderItemIcon(iconId, 'w-5 h-5 text-theme-main');
            }
          } else if (target === 'category') {
            const catIconInp = document.getElementById('manageCatIconInput');
            const preview = document.getElementById('manageCatIconPreview');
            if (catIconInp) catIconInp.value = iconId;
            if (preview) {
              preview.innerHTML = renderItemIcon(iconId, 'w-4 h-4 text-theme-main');
            }
          }

          this.closeModal('modalIconPicker');
          this.showToast(`Icono "${SVG_ICON_LIBRARY[iconId].name}" seleccionado`, 'info');
        },

        renderCategoryQuickIcons() {
          const row = document.getElementById('quickCategoryIconRow');
          if (!row) return;
          const recIcons = ['cart', 'coffee', 'beer', 'car', 'tag', 'heart', 'gift', 'layers', 'home', 'book', 'smartphone', 'utensils'];
          row.innerHTML = recIcons.map(id => {
            const it = SVG_ICON_LIBRARY[id];
            if (!it) return '';
            return `
              <button type="button" onclick="app.selectIcon('${id}')" class="p-1.5 rounded-lg subpanel-bg border hover:border-theme text-stone-700 dark:text-slate-300 hover:text-theme-main transition active:scale-95" title="${it.name}">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${it.svg}</svg>
              </button>
            `;
          }).join('');
        },

        openManageCategoriesModal() {
          app.ensureCategoryIds();
          app.cancelCategoryEdit();
          app.renderCategoryQuickIcons();
          app.renderCategoriesManagerList();
          document.getElementById('modalManageCategories').classList.remove('hidden');
        },

        renderCategoriesManagerList() {
          app.ensureCategoryIds();
          const listContainer = document.getElementById('manageCategoriesList');
          if (!listContainer) return;

          const cats = state.financeSettings.customCategories;
          const usageMap = {};
          Object.values(state.weeks || {}).forEach(w => {
            if (w && Array.isArray(w.expenses)) {
              w.expenses.forEach(e => {
                const rawCat = (e.category || '').trim();
                const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(rawCat) : rawCat;
                usageMap[cleanCat] = (usageMap[cleanCat] || 0) + 1;
              });
            }
          });

          if (cats.length === 0) {
            listContainer.innerHTML = `<span class="text-stone-500 dark:text-slate-400 text-xs block py-2 text-center">No hay categorías configuradas.</span>`;
            return;
          }

          listContainer.innerHTML = cats.map((c, idx) => {
            const count = usageMap[c.name] || 0;
            const isFirst = idx === 0;
            const isLast = idx === cats.length - 1;
            const iconId = c.iconId || (typeof inferIconIdForCategory === 'function' ? inferIconIdForCategory(c.name) : 'layers');
            return `
              <div class="p-2.5 rounded-xl subpanel-bg border border-stone-200 dark:border-slate-800/80 hover:border-theme/40 flex items-center justify-between text-xs transition shadow-xs gap-2">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <!-- Flechas para reordenar categorías -->
                  <div class="flex flex-col gap-0.5 shrink-0">
                    <button onclick="app.moveCategoryOrder('${c.id}', -1)" ${isFirst ? 'disabled class="opacity-20 cursor-not-allowed"' : 'class="hover:text-theme-main transition text-stone-400 dark:text-slate-400 active:scale-90"'} title="Mover arriba">
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="18 15 12 9 6 15"/></svg>
                    </button>
                    <button onclick="app.moveCategoryOrder('${c.id}', 1)" ${isLast ? 'disabled class="opacity-20 cursor-not-allowed"' : 'class="hover:text-theme-main transition text-stone-400 dark:text-slate-400 active:scale-90"'} title="Mover abajo">
                      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                  </div>
                  <span class="w-8 h-8 rounded-lg panel-bg border border-theme/20 flex items-center justify-center text-theme-main shrink-0">
                    ${renderItemIcon(iconId, 'w-4 h-4 text-theme-main', 'layers')}
                  </span>
                  <div class="min-w-0 truncate">
                    <div class="flex items-center gap-1.5">
                      <span class="font-bold text-stone-900 dark:text-white text-xs truncate">${escapeHtml(c.name)}</span>
                      ${c.excludeFromWeeklyByDefault ? '<span class="px-1.5 py-0.2 rounded font-mono text-[9px] font-bold bg-theme-accent-soft text-theme-accent border border-theme-accent/30 shrink-0">Fuera límite</span>' : ''}
                    </div>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono">${count} compra${count === 1 ? '' : 's'}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button onclick="app.editCategory('${c.id}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg panel-bg border hover:border-theme text-stone-700 dark:text-slate-300 hover:text-theme-main font-semibold text-[11px] transition" title="Modificar categoría">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    <span>Editar</span>
                  </button>
                  <button onclick="app.deleteCategory('${c.id}')" class="px-2.5 py-1 rounded-lg panel-bg border hover:border-theme-negative text-stone-500 dark:text-slate-400 hover:text-theme-negative font-semibold text-[11px] transition" title="Eliminar categoría">✕</button>
                </div>
              </div>
            `;
          }).join('');
        },

        moveCategoryOrder(catId, dir) {
          app.ensureCategoryIds();
          const cats = state.financeSettings.customCategories;
          const idx = cats.findIndex(x => x.id === catId);
          if (idx === -1) return;
          const targetIdx = idx + dir;
          if (targetIdx < 0 || targetIdx >= cats.length) return;

          pushUndo('Reordenar categorías de gasto');
          const [moved] = cats.splice(idx, 1);
          cats.splice(targetIdx, 0, moved);

          app.renderCategoriesManagerList();
          renderQuickExpensesUI();
          if (state.activeTab === 3) renderTab3();
          saveState();
        },

        editCategory(catId) {
          app.ensureCategoryIds();
          const cat = state.financeSettings.customCategories.find(x => x.id === catId);
          if (!cat) return;

          document.getElementById('manageCatEditId').value = cat.id;
          const iconId = cat.iconId || (typeof inferIconIdForCategory === 'function' ? inferIconIdForCategory(cat.name) : 'cart');
          const catIconInp = document.getElementById('manageCatIconInput');
          if (catIconInp) catIconInp.value = iconId;
          const preview = document.getElementById('manageCatIconPreview');
          if (preview) {
            preview.innerHTML = renderItemIcon(iconId, 'w-4 h-4 text-theme-main', 'layers');
          }
          document.getElementById('manageCatNameInput').value = cat.name || '';
          const exclChk = document.getElementById('manageCatExcludeWeeklyInput');
          if (exclChk) exclChk.checked = Boolean(cat.excludeFromWeeklyByDefault);
          document.getElementById('catFormTitle').textContent = `Editar Categoría: "${cat.name}"`;
          document.getElementById('catSubmitBtn').textContent = 'Guardar';
          document.getElementById('catCancelEditBtn').classList.remove('hidden');
          document.getElementById('manageCatNameInput').focus();
        },

        cancelCategoryEdit() {
          document.getElementById('manageCatEditId').value = '';
          const catIconInp = document.getElementById('manageCatIconInput');
          if (catIconInp) catIconInp.value = 'cart';
          const preview = document.getElementById('manageCatIconPreview');
          if (preview) {
            preview.innerHTML = renderItemIcon('cart', 'w-4 h-4 text-theme-main', 'layers');
          }
          document.getElementById('manageCatNameInput').value = '';
          const exclChk = document.getElementById('manageCatExcludeWeeklyInput');
          if (exclChk) exclChk.checked = false;
          document.getElementById('catFormTitle').textContent = 'Añadir Nueva Categoría';
          document.getElementById('catSubmitBtn').textContent = '+ Añadir';
          document.getElementById('catCancelEditBtn').classList.add('hidden');
        },

        saveCategory() {
          app.ensureCategoryIds();
          const editId = document.getElementById('manageCatEditId').value;
          const iconId = document.getElementById('manageCatIconInput')?.value || 'cart';
          const rawName = (document.getElementById('manageCatNameInput').value || '').trim();
          const name = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(rawName) : rawName;
          const excludeFromWeeklyByDefault = Boolean(document.getElementById('manageCatExcludeWeeklyInput')?.checked);

          if (!name) {
            return this.showToast('Por favor introduce el nombre de la categoría.', 'error');
          }

          const cats = state.financeSettings.customCategories;

          if (editId) {
            const cat = cats.find(x => x.id === editId);
            if (!cat) return;

            const oldName = cat.name.trim();
            cat.iconId = iconId;
            cat.name = name;
            cat.excludeFromWeeklyByDefault = excludeFromWeeklyByDefault;
            if ('emoji' in cat) delete cat.emoji;

            Object.values(state.weeks || {}).forEach(w => {
              if (w && Array.isArray(w.expenses)) {
                w.expenses.forEach(e => {
                  const rawCat = (e.category || '').trim();
                  const cleanExpCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(rawCat) : rawCat;
                  if (cleanExpCat.toLowerCase() === oldName.toLowerCase()) {
                    e.category = name;
                  }
                });
              }
            });
          } else {
            const exists = cats.some(c => c.name.toLowerCase() === name.toLowerCase());
            if (exists) {
              return this.showToast(`Ya existe una categoría con el nombre "${name}".`, 'error');
            }

            cats.push({
              id: 'cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
              name,
              iconId,
              excludeFromWeeklyByDefault
            });
          }

          app.cancelCategoryEdit();
          app.renderCategoriesManagerList();
          renderApp();
          saveState();
          this.showToast('Categoría guardada correctamente.', 'success');
        },

        async deleteCategory(catId) {
          app.ensureCategoryIds();
          const cats = state.financeSettings.customCategories;
          if (cats.length <= 1) {
            return this.showToast('Debes mantener al menos una categoría de gasto en la aplicación.', 'error');
          }

          const cat = cats.find(x => x.id === catId);
          if (!cat) return;

          const targetName = cat.name;
          let usageCount = 0;
          Object.values(state.weeks || {}).forEach(w => {
            if (w && Array.isArray(w.expenses)) {
              w.expenses.forEach(e => {
                const cleanExpCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(e.category || '') : (e.category || '').trim();
                if (cleanExpCat.toLowerCase() === targetName.toLowerCase()) {
                  usageCount++;
                }
              });
            }
          });

          if (usageCount > 0) {
            const fallback = cats.find(x => x.id !== catId);
            const fallbackName = fallback.name;
            const confirmed = await this.showConfirm({
              title: 'Reasignar categoría de gastos',
              message: `La categoría "${targetName}" está asignada a ${usageCount} gasto(s) en tu histórico.\n\n¿Deseas eliminarla y reasignar automáticamente esos gastos a "${fallbackName}"?`,
              confirmText: 'Reasignar y Eliminar',
              isDanger: true
            });
            if (!confirmed) return;

            Object.values(state.weeks || {}).forEach(w => {
              if (w && Array.isArray(w.expenses)) {
                w.expenses.forEach(e => {
                  const cleanExpCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(e.category || '') : (e.category || '').trim();
                  if (cleanExpCat.toLowerCase() === targetName.toLowerCase()) {
                    e.category = fallbackName;
                  }
                });
              }
            });
          } else {
            const confirmed = await this.showConfirm({
              title: 'Eliminar categoría',
              message: `¿Eliminar definitivamente la categoría "${targetName}"?`,
              confirmText: 'Eliminar',
              isDanger: true
            });
            if (!confirmed) return;
          }

          state.financeSettings.customCategories = cats.filter(x => x.id !== catId);
          if (document.getElementById('manageCatEditId').value === catId) {
            app.cancelCategoryEdit();
          }
          app.renderCategoriesManagerList();
          renderApp();
          saveState();
          this.showToast(`Categoría "${targetName}" eliminada.`, 'info');
        },

        async resetDefaultCategories() {
          const ok = await this.showConfirm({
            title: 'Restablecer categorías',
            message: '¿Restablecer las categorías predeterminadas sin emojis? (Súper, Café, Ocio, Transporte, Compras, Salud [fuera de límite], Regalos [fuera de límite], Otros)',
            confirmText: 'Restablecer',
            isDanger: true
          });
          if (!ok) return;
          state.financeSettings.customCategories = JSON.parse(JSON.stringify(
            (typeof DEFAULT_FINANCE_CATEGORIES !== 'undefined') ? DEFAULT_FINANCE_CATEGORIES : [
              { id: 'cat_super', name: 'Súper', iconId: 'cart', excludeFromWeeklyByDefault: false },
              { id: 'cat_cafe', name: 'Café', iconId: 'coffee', excludeFromWeeklyByDefault: false },
              { id: 'cat_ocio', name: 'Ocio', iconId: 'beer', excludeFromWeeklyByDefault: false },
              { id: 'cat_transporte', name: 'Transporte', iconId: 'car', excludeFromWeeklyByDefault: false },
              { id: 'cat_compras', name: 'Compras', iconId: 'tag', excludeFromWeeklyByDefault: false },
              { id: 'cat_salud', name: 'Salud', iconId: 'heart', excludeFromWeeklyByDefault: true },
              { id: 'cat_regalos', name: 'Regalos', iconId: 'gift', excludeFromWeeklyByDefault: true },
              { id: 'cat_otros', name: 'Otros', iconId: 'layers', excludeFromWeeklyByDefault: false }
            ]
          ));
          app.cancelCategoryEdit();
          app.renderCategoriesManagerList();
          renderApp();
          saveState();
        },
        // HUCHA GLOBAL: OPERACIONES CON CALCULADORA EN VIVO
        openPiggyModal(type) {
          piggyModalCurrentType = type;
          piggyModalCalculatedValue = 0;

          const isDeposit = type === 'deposit';
          document.getElementById('piggyModalTitleText').textContent = isDeposit ? 'Ingreso en la Hucha' : 'Retiro de la Hucha';
          document.getElementById('piggyModalCurrentBalance').textContent = `${Number(state.piggyBank.balance).toFixed(2)} €`;

          const calcInput = document.getElementById('piggyModalCalcInput');
          calcInput.value = '';
          calcInput.placeholder = isDeposit ? 'Ej. 15.20 + 8.50 * 2' : 'Ej. 20.00';

          const noteInput = document.getElementById('piggyModalNoteInput');
          noteInput.value = '';
          noteInput.placeholder = isDeposit ? 'Ahorro semanal, Venta de segunda mano...' : 'Capricho, Cena fuera, Imprevisto...';

          const evalDisplay = document.getElementById('piggyModalEvaluatedDisplay');
          evalDisplay.textContent = '= 0.00 €';
          evalDisplay.className = 'font-mono font-extrabold text-theme-main text-sm';

          const submitBtn = document.getElementById('piggyModalSubmitBtn');
          submitBtn.textContent = isDeposit ? 'Ingresar en Hucha' : 'Retirar de Hucha';
          submitBtn.className = isDeposit ? 'px-5 py-2 rounded-xl bg-theme-main hover:opacity-95 text-white font-bold shadow-md border border-theme/60 active:translate-y-0.5 transition' : 'px-5 py-2 rounded-xl bg-theme-accent hover:opacity-95 font-bold shadow-md border border-theme-accent/60 active:translate-y-0.5 transition';

          const expWrap = document.getElementById('piggyWithdrawAsExpenseWrap');
          const expChk = document.getElementById('piggyWithdrawAsExpense');
          if (expWrap) expWrap.classList.toggle('hidden', isDeposit);
          if (expChk) expChk.checked = false;

          document.getElementById('modalPiggyAction').classList.remove('hidden');
          setTimeout(() => calcInput.focus(), 50);
        },

        closePiggyModal() {
          const modal = document.getElementById('modalPiggyAction');
          if (modal) modal.classList.add('hidden');
        },

        updatePiggyCalc(val) {
          const input = val !== undefined ? val : (document.getElementById('piggyModalCalcInput')?.value || '');
          const clean = input.replace(/,/g, '.').trim();
          const evalDisplay = document.getElementById('piggyModalEvaluatedDisplay');

          if (!clean) {
            piggyModalCalculatedValue = 0;
            evalDisplay.textContent = '= 0.00 €';
            evalDisplay.className = 'font-mono font-extrabold text-theme-main text-sm';
            return;
          }

          if (/^[0-9+\-*/.()\s]+$/.test(clean)) {
            try {
              const res = Function('"use strict"; return (' + clean + ')')();
              if (typeof res === 'number' && !isNaN(res) && isFinite(res)) {
                piggyModalCalculatedValue = Math.max(0, res);
                evalDisplay.textContent = `= ${piggyModalCalculatedValue.toFixed(2)} €`;
                evalDisplay.className = 'font-mono font-extrabold text-theme-main text-sm';
                return;
              }
            } catch (_) {}
          }

          evalDisplay.textContent = 'Expresión incompleta...';
          evalDisplay.className = 'font-mono font-bold text-theme-accent text-xs';
        },

        quickAddPiggy(amount) {
          const calcInput = document.getElementById('piggyModalCalcInput');
          if (!calcInput) return;
          const currentVal = calcInput.value.trim();
          if (!currentVal || currentVal === '0') {
            calcInput.value = String(amount);
          } else {
            calcInput.value = `${currentVal} + ${amount}`;
          }
          this.updatePiggyCalc(calcInput.value);
          calcInput.focus();
        },

        clearPiggyCalc() {
          const calcInput = document.getElementById('piggyModalCalcInput');
          if (calcInput) {
            calcInput.value = '';
            calcInput.focus();
          }
          this.updatePiggyCalc('');
        },

        confirmPiggyAction() {
          this.updatePiggyCalc();
          const amount = piggyModalCalculatedValue;
          if (isNaN(amount) || amount <= 0) {
            this.showToast('Por favor introduce un importe válido mayor que 0 €.', 'error');
            return;
          }

          if (piggyModalCurrentType === 'withdraw' && amount > state.piggyBank.balance) {
            this.showToast(`Saldo insuficiente. Tienes ${state.piggyBank.balance.toFixed(2)} € en la hucha.`, 'error');
            return;
          }

          pushUndo('Movimiento en hucha');
          const note = (document.getElementById('piggyModalNoteInput')?.value || '').trim() || (piggyModalCurrentType === 'deposit' ? 'Ahorro' : 'Retiro');
          const delta = piggyModalCurrentType === 'deposit' ? amount : -amount;

          state.piggyBank.balance = Number((Number(state.piggyBank.balance || 0) + delta).toFixed(2));
          if (!Array.isArray(state.piggyBank.history)) state.piggyBank.history = [];
          state.piggyBank.history.push({
            id: 'pig_' + Date.now(),
            date: new Date().toISOString(),
            type: piggyModalCurrentType === 'deposit' ? 'deposit' : 'withdraw',
            amount: Number(delta.toFixed(2)),
            note,
            balanceAfter: state.piggyBank.balance
          });

          const registerAsExpense = piggyModalCurrentType === 'withdraw' && !!document.getElementById('piggyWithdrawAsExpense')?.checked;
          if (registerAsExpense) {
            const w = getActiveWeek();
            if (w) {
              if (!Array.isArray(w.expenses)) w.expenses = [];
              const dIdx = (new Date().getDay() + 6) % 7;
              const catName = (typeof inferExpenseCategory === 'function') ? inferExpenseCategory(note) : 'Otros';
              const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(catName) : catName;
              w.expenses.push({
                id: 'exp_' + Date.now() + '_pig',
                dayIndex: dIdx,
                amount: Number(amount.toFixed(2)),
                concept: `${note} (desde Hucha)`,
                category: cleanCat || 'Otros',
                excludeFromWeeklyLimit: true,
                timestamp: Date.now()
              });
            }
          }

          this.closePiggyModal();
          this.showToast(`${piggyModalCurrentType === 'deposit' ? 'Ingreso' : 'Retiro'} de ${amount.toFixed(2)} € registrado.`, 'success', 3000, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          renderApp();
          saveState();
        },

        deletePiggyHistoryEntry(entryId) {
          const hist = state.piggyBank && state.piggyBank.history;
          if (!Array.isArray(hist)) return;
          const idx = hist.findIndex(h => h && h.id === entryId);
          if (idx === -1) return;
          const entry = hist[idx];
          pushUndo('Revertir movimiento de ahorro');
          state.piggyBank.balance = Number(Math.max(0, (Number(state.piggyBank.balance) || 0) - (Number(entry.amount) || 0)).toFixed(2));
          if (entry.goalId && entry.goalDelta) {
            const g = (state.savingsGoals || []).find(item => item && item.id === entry.goalId);
            if (g) g.saved = Number(Math.max(0, (Number(g.saved) || 0) - Number(entry.goalDelta)).toFixed(2));
          }
          hist.splice(idx, 1);
          renderApp();
          saveState();
          this.showToast('Movimiento eliminado y saldos recalculados.', 'info', 3000, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
        },

        // GASTOS FIJOS MENSUALES
        // GASTOS FIJOS AUTOMÁTICOS + PREVISIÓN DE GASTOS FUTUROS
        _activeFixedPlannedTab: 'fixed',

        switchFixedPlannedTab(tab) {
          this._activeFixedPlannedTab = (tab === 'planned') ? 'planned' : 'fixed';
          const isPlanned = this._activeFixedPlannedTab === 'planned';
          document.getElementById('tab3FixedTabPanel')?.classList.toggle('hidden', isPlanned);
          document.getElementById('tab3PlannedTabPanel')?.classList.toggle('hidden', !isPlanned);
          document.getElementById('tab3FixedFooterBar')?.classList.toggle('hidden', isPlanned);
          document.getElementById('tab3FixedFooterBar')?.classList.toggle('flex', !isPlanned);
          document.getElementById('tab3PlannedFooterBar')?.classList.toggle('hidden', !isPlanned);
          document.getElementById('tab3PlannedFooterBar')?.classList.toggle('flex', isPlanned);

          const btnF = document.getElementById('tab3SubTabFixedBtn');
          const btnP = document.getElementById('tab3SubTabPlannedBtn');
          if (btnF && btnP) {
            btnF.className = !isPlanned
              ? 'py-1 px-2 rounded-lg font-bold text-[11px] bg-theme-main text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5'
              : 'py-1 px-2 rounded-lg font-bold text-[11px] text-stone-600 dark:text-slate-300 hover:bg-theme-soft transition cursor-pointer flex items-center justify-center gap-1.5';
            btnP.className = isPlanned
              ? 'py-1 px-2 rounded-lg font-bold text-[11px] bg-theme-main text-white shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5'
              : 'py-1 px-2 rounded-lg font-bold text-[11px] text-stone-600 dark:text-slate-300 hover:bg-theme-soft transition cursor-pointer flex items-center justify-center gap-1.5';
          }
          const addBtn = document.getElementById('tab3FixedPlannedAddBtn');
          if (addBtn) addBtn.textContent = isPlanned ? '+ Gasto Futuro' : '+ Nuevo Fijo';
          const descEl = document.getElementById('tab3FixedPlannedDesc');
          if (descEl) {
            descEl.textContent = isPlanned
              ? 'Compromisos futuros separados de lo ya gastado; calculan tu Saldo Proyectado.'
              : 'Recibos recurrentes por fecha; descuentan del Disponible sin alterar el tope semanal.';
          }
        },

        openAddFixedPlannedActiveModal() {
          if (this._activeFixedPlannedTab === 'planned') this.openAddPlannedExpenseModal();
          else this.openAddFixedItemModal();
        },

        openAddFixedItemModal(editId = null) {
          const item = editId ? (state.monthlyFixedItems || []).find(x => x && x.id === editId) : null;
          document.getElementById('editingFixedItemId').value = item ? item.id : '';
          document.getElementById('fixedModalTitleText').textContent = item ? 'Editar Recibo Fijo' : 'Nuevo Recibo Fijo';
          document.getElementById('fixedModalSubmitBtn').textContent = item ? 'Guardar Cambios' : 'Añadir Recibo';
          document.getElementById('newFixedItemName').value = item ? item.name : '';
          document.getElementById('newFixedItemAmount').value = item ? item.amount : '';
          document.getElementById('newFixedItemDueDay').value = item ? (item.dueDay || 1) : 1;
          const freq = item ? (item.frequency || 'monthly') : 'monthly';
          document.getElementById('newFixedItemFreq').value = freq;
          document.getElementById('newFixedItemCategory').value = item ? ((typeof stripCategoryEmoji === 'function' ? stripCategoryEmoji(item.category) : item.category) || 'Otros') : 'Otros';
          document.getElementById('newFixedItemStartMonth').value = String(item ? (item.startMonth || (new Date().getMonth() + 1)) : (new Date().getMonth() + 1));
          document.getElementById('newFixedStartMonthWrap')?.classList.toggle('hidden', freq === 'monthly');
          document.getElementById('newFixedItemAutoCharge').checked = !!(item && item.autoCharge);
          document.getElementById('modalAddFixedItem').classList.remove('hidden');
          setTimeout(() => document.getElementById('newFixedItemName').focus(), 50);
        },

        confirmAddNewFixedItem() {
          const editId = document.getElementById('editingFixedItemId')?.value || '';
          const nameInput = document.getElementById('newFixedItemName');
          const amountInput = document.getElementById('newFixedItemAmount');
          const name = nameInput.value.trim();
          const amt = parseFloat(amountInput.value);
          const dueDay = Math.max(1, Math.min(31, parseInt(document.getElementById('newFixedItemDueDay')?.value, 10) || 1));
          const frequency = document.getElementById('newFixedItemFreq')?.value || 'monthly';
          const category = document.getElementById('newFixedItemCategory')?.value || 'Otros';
          const startMonth = Math.max(1, Math.min(12, parseInt(document.getElementById('newFixedItemStartMonth')?.value, 10) || (new Date().getMonth() + 1)));
          const autoCharge = !!document.getElementById('newFixedItemAutoCharge')?.checked;

          if (!name) {
            this.showToast('Introduce el nombre del recibo o servicio.', 'error');
            nameInput.focus();
            return;
          }
          if (isNaN(amt) || amt <= 0) {
            this.showToast('Introduce un importe válido mayor que 0 €.', 'error');
            amountInput.focus();
            return;
          }

          pushUndo(editId ? 'Editar recibo fijo' : 'Añadir recibo fijo');
          if (!Array.isArray(state.monthlyFixedItems)) state.monthlyFixedItems = [];
          if (editId) {
            const existing = state.monthlyFixedItems.find(x => x && x.id === editId);
            if (existing) {
              Object.assign(existing, { name, amount: amt, dueDay, frequency, startMonth, category, autoCharge });
            }
          } else {
            state.monthlyFixedItems.push({
              id: 'f_' + Date.now(),
              name,
              amount: amt,
              paid: false,
              dueDay,
              frequency,
              startMonth,
              category,
              autoCharge,
              paused: false,
              lastChargedMonth: null
            });
          }

          if (typeof processMonthlyFixedCycle === 'function') processMonthlyFixedCycle(state, new Date());
          this.closeModal('modalAddFixedItem');
          this.showToast(`Recibo "${name}" guardado (${amt.toFixed(2)} €).`, 'success');
          renderApp();
          saveState();
        },

        toggleFixedPaid(id) {
          pushUndo('Cambiar estado de recibo');
          const item = (state.monthlyFixedItems || []).find(x => x && x.id === id);
          if (item) {
            const curMonthStr = new Date().toISOString().slice(0, 7);
            item.paid = !item.paid;
            if (!Array.isArray(state.fixedChargeHistory)) state.fixedChargeHistory = [];
            if (item.paid) {
              item.lastChargedMonth = curMonthStr;
              if (!state.fixedChargeHistory.some(h => h && h.fixedId === item.id && h.month === curMonthStr)) {
                state.fixedChargeHistory.push({
                  id: `fchg_${curMonthStr}_${item.id}`,
                  fixedId: item.id,
                  name: item.name,
                  amount: Number(item.amount) || 0,
                  month: curMonthStr,
                  chargedAt: new Date().toISOString(),
                  mode: 'manual',
                  category: item.category || 'Otros'
                });
              }
            } else {
              item.lastChargedMonth = null;
              state.fixedChargeHistory = state.fixedChargeHistory.filter(h => !(h && h.fixedId === item.id && h.month === curMonthStr));
            }
          }
          renderApp();
          saveState();
        },

        toggleFixedPaused(id) {
          pushUndo('Pausar/reanudar recibo fijo');
          const item = (state.monthlyFixedItems || []).find(x => x && x.id === id);
          if (item) item.paused = !item.paused;
          renderApp();
          saveState();
        },

        deleteFixedItem(id) {
          pushUndo('Eliminar recibo fijo');
          const curMonthStr = new Date().toISOString().slice(0, 7);
          state.monthlyFixedItems = (state.monthlyFixedItems || []).filter(x => x.id !== id);
          if (Array.isArray(state.fixedChargeHistory)) {
            state.fixedChargeHistory = state.fixedChargeHistory.filter(h => !(h && h.fixedId === id && h.month === curMonthStr));
          }
          renderApp();
          saveState();
        },

        openAddPlannedExpenseModal(editId = null) {
          const item = editId ? (state.plannedExpenses || []).find(x => x && x.id === editId) : null;
          document.getElementById('editingPlannedExpenseId').value = item ? item.id : '';
          document.getElementById('plannedModalTitleText').textContent = item ? 'Editar Gasto Futuro' : 'Previsión de Gasto Futuro';
          document.getElementById('plannedTitleInput').value = item ? item.title : '';
          document.getElementById('plannedAmountInput').value = item ? item.amount : '';
          document.getElementById('plannedDueDateInput').value = item ? (item.dueDate || '') : new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
          const src = item ? (item.source || 'available') : 'available';
          document.getElementById('plannedSourceSelect').value = src;
          const goalSel = document.getElementById('plannedGoalIdSelect');
          if (goalSel) {
            goalSel.innerHTML = (state.savingsGoals || []).map(g => `<option value="${escapeHtml(g.id)}" ${item && item.goalId === g.id ? 'selected' : ''}>${escapeHtml(g.title)} (${Number(g.saved || 0).toFixed(2)} €)</option>`).join('') || '<option value="">Sin metas creadas</option>';
          }
          document.getElementById('plannedGoalSelectWrap')?.classList.toggle('hidden', src !== 'goal');
          document.getElementById('plannedCategorySelect').value = item ? ((typeof stripCategoryEmoji === 'function' ? stripCategoryEmoji(item.category) : item.category) || 'Otros') : 'Otros';
          document.getElementById('plannedNoteInput').value = item ? (item.note || '') : '';
          document.getElementById('modalAddPlannedExpense').classList.remove('hidden');
          setTimeout(() => document.getElementById('plannedTitleInput').focus(), 50);
        },

        confirmAddPlannedExpense() {
          const editId = document.getElementById('editingPlannedExpenseId')?.value || '';
          const title = (document.getElementById('plannedTitleInput')?.value || '').trim();
          const amount = parseFloat(document.getElementById('plannedAmountInput')?.value || '0');
          const dueDate = (document.getElementById('plannedDueDateInput')?.value || '').trim();
          const source = document.getElementById('plannedSourceSelect')?.value || 'available';
          const goalId = source === 'goal' ? (document.getElementById('plannedGoalIdSelect')?.value || null) : null;
          const category = document.getElementById('plannedCategorySelect')?.value || 'Otros';
          const note = (document.getElementById('plannedNoteInput')?.value || '').trim();

          if (!title) return this.showToast('Introduce un concepto para el gasto futuro.', 'error');
          if (isNaN(amount) || amount <= 0) return this.showToast('Introduce un importe estimado mayor que 0 €.', 'error');

          pushUndo(editId ? 'Editar gasto futuro' : 'Añadir gasto futuro');
          if (!Array.isArray(state.plannedExpenses)) state.plannedExpenses = [];
          if (editId) {
            const ex = state.plannedExpenses.find(x => x && x.id === editId);
            if (ex) Object.assign(ex, { title, amount, dueDate, source, goalId, category, note });
          } else {
            state.plannedExpenses.push({
              id: 'pln_' + Date.now(),
              title,
              amount,
              dueDate,
              source,
              goalId,
              category,
              note,
              status: 'planned',
              createdAt: new Date().toISOString()
            });
          }
          this.closeModal('modalAddPlannedExpense');
          this.showToast(`Previsión "${title}" (${amount.toFixed(2)} €) guardada.`, 'success');
          renderApp();
          saveState();
        },

        executePlannedExpense(id) {
          const item = (state.plannedExpenses || []).find(x => x && x.id === id);
          if (!item || item.status === 'executed') return;
          const amt = Number(item.amount) || 0;
          const src = item.source || 'available';

          if (src === 'piggy' && amt > (Number(state.piggyBank?.balance) || 0)) {
            return this.showToast(`Saldo insuficiente en Hucha Libre (${Number(state.piggyBank?.balance || 0).toFixed(2)} €).`, 'warning');
          }
          if (src === 'goal') {
            const g = (state.savingsGoals || []).find(x => x && x.id === item.goalId);
            if (!g || amt > (Number(g.saved) || 0)) {
              return this.showToast(`Saldo insuficiente en la meta asociada.`, 'warning');
            }
          }

          pushUndo('Ejecutar gasto futuro');
          if (src === 'piggy') {
            state.piggyBank.balance = Number((Number(state.piggyBank.balance || 0) - amt).toFixed(2));
            if (!Array.isArray(state.piggyBank.history)) state.piggyBank.history = [];
            state.piggyBank.history.push({
              id: 'pig_' + Date.now(),
              date: new Date().toISOString(),
              type: 'withdraw',
              amount: Number((-amt).toFixed(2)),
              note: `Pago previsto: ${item.title}`,
              balanceAfter: state.piggyBank.balance
            });
          } else if (src === 'goal') {
            const g = (state.savingsGoals || []).find(x => x && x.id === item.goalId);
            if (g) {
              g.saved = Number(Math.max(0, (Number(g.saved) || 0) - amt).toFixed(2));
              if (!Array.isArray(state.piggyBank.history)) state.piggyBank.history = [];
              state.piggyBank.history.push({
                id: 'gdir_' + Date.now(),
                date: new Date().toISOString(),
                type: 'goal_direct',
                amount: 0,
                goalDelta: Number((-amt).toFixed(2)),
                goalId: g.id,
                goalTitle: g.title,
                note: `Pago previsto desde ${g.title}: ${item.title}`,
                balanceAfter: Number(state.piggyBank?.balance || 0)
              });
            }
          } else {
            const w = getActiveWeek();
            if (w) {
              if (!Array.isArray(w.expenses)) w.expenses = [];
              const dIdx = (new Date().getDay() + 6) % 7;
              const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(item.category) : item.category;
              w.expenses.push({
                id: 'exp_' + Date.now() + '_pln',
                dayIndex: dIdx,
                amount: Number(amt.toFixed(2)),
                concept: item.title,
                category: cleanCat || 'Otros',
                excludeFromWeeklyLimit: true,
                fromPlannedId: item.id,
                timestamp: Date.now()
              });
            }
          }

          item.status = 'executed';
          item.executedAt = new Date().toISOString();
          renderApp();
          saveState();
          this.showToast(
            src === 'available'
              ? `Pago ejecutado: "${item.title}" (${amt.toFixed(2)} €) — registrado como puntual fuera de límite semanal.`
              : `Pago ejecutado: "${item.title}" (${amt.toFixed(2)} €)`,
            'success',
            3500,
            { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() }
          );
        },

        deletePlannedExpense(id) {
          pushUndo('Eliminar gasto futuro');
          state.plannedExpenses = (state.plannedExpenses || []).filter(x => x && x.id !== id);
          renderApp();
          saveState();
        },

        // RESUMEN MENSUAL FINANCIERO + EXPORTACIÓN CSV
        _monthlySummaryOffset: 0,

        openMonthlyFinanceSummaryModal() {
          this._monthlySummaryOffset = 0;
          this.renderMonthlyFinanceSummaryModal();
          this.openModal('modalMonthlyFinanceSummary');
        },

        navMonthlySummary(delta) {
          this._monthlySummaryOffset = (this._monthlySummaryOffset || 0) + delta;
          this.renderMonthlyFinanceSummaryModal();
        },

        _getMonthlySummarySnapshot(offset = 0) {
          const base = new Date();
          const ref = new Date(base.getFullYear(), base.getMonth() + offset, 1);
          const yr = ref.getFullYear();
          const mo = ref.getMonth();
          const mo1 = mo + 1;
          const moStr = `${yr}-${String(mo1).padStart(2, '0')}`;
          const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

          const varExpenses = [];
          Object.values(state.weeks || {}).forEach(wk => {
            if (!wk || !Array.isArray(wk.expenses)) return;
            wk.expenses.forEach(e => {
              if (!e || !e.timestamp) return;
              const ed = new Date(e.timestamp);
              if (ed.getFullYear() === yr && ed.getMonth() === mo) varExpenses.push(e);
            });
          });
          const varTotal = Number(varExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0).toFixed(2));

          // Fijos históricos cargados en ese mes + pendientes si es el mes actual (filtrando huérfanos eliminados en mes actual)
          const curMoStr = new Date().toISOString().slice(0, 7);
          const activeFixedIds = new Set((state.monthlyFixedItems || []).filter(Boolean).map(fx => fx.id));
          const histFixed = (state.fixedChargeHistory || []).filter(h => h && h.month === moStr && (moStr !== curMoStr || activeFixedIds.has(h.fixedId)));
          let fixedTotal = histFixed.reduce((s, h) => s + (Number(h.amount) || 0), 0);
          if (moStr === curMoStr) {
            (state.monthlyFixedItems || []).forEach(fx => {
              if (!fx || fx.paused) return;
              if (typeof isFixedDueInMonth === 'function' && !isFixedDueInMonth(fx, yr, mo1)) return;
              if (!histFixed.some(h => h.fixedId === fx.id)) {
                fixedTotal += Number(fx.amount) || 0;
              }
            });
          }
          fixedTotal = Number(fixedTotal.toFixed(2));

          let netSavings = 0;
          (state.piggyBank?.history || []).forEach(h => {
            if (!h || !h.date) return;
            const d = new Date(h.date);
            if (d.getFullYear() !== yr || d.getMonth() !== mo) return;
            if (h.type === 'transfer_to_goal' || h.type === 'transfer_from_goal') return;
            const v = (h.type === 'goal_direct') ? (Number(h.goalDelta) || 0) : (Number(h.amount) || 0);
            netSavings += v;
          });
          netSavings = Number(netSavings.toFixed(2));

          const income = Number(state.financeSettings?.monthlyIncome) || 0;
          const balance = Number((income - fixedTotal - varTotal - Math.max(0, netSavings)).toFixed(2));
          const savingsRate = income > 0 ? Math.round((netSavings / income) * 100) : 0;

          const catMap = {};
          varExpenses.forEach(e => {
            const c = (typeof stripCategoryEmoji === 'function' ? stripCategoryEmoji(e.category) : e.category) || 'Otros';
            catMap[c] = (catMap[c] || 0) + (Number(e.amount) || 0);
          });

          return { yr, mo, moStr, label: `${monthNames[mo]} ${yr}`, income, fixedTotal, varTotal, netSavings, balance, savingsRate, varExpenses, histFixed, catMap };
        },

        renderMonthlyFinanceSummaryModal() {
          const data = this._getMonthlySummarySnapshot(this._monthlySummaryOffset || 0);
          const lbl = document.getElementById('monthlySummaryMonthLabel');
          const body = document.getElementById('monthlySummaryBody');
          if (lbl) lbl.textContent = data.label;
          if (!body) return;

          const topCats = Object.entries(data.catMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
          body.innerHTML = `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div class="p-2.5 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-500 dark:text-slate-400 block">Ingresos</span><strong class="font-mono text-sm">${data.income.toFixed(2)} €</strong></div>
              <div class="p-2.5 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-500 dark:text-slate-400 block">Fijos del mes</span><strong class="font-mono text-sm text-theme-main">${data.fixedTotal.toFixed(2)} €</strong></div>
              <div class="p-2.5 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-500 dark:text-slate-400 block">Gastos variables</span><strong class="font-mono text-sm text-theme-accent">${data.varTotal.toFixed(2)} €</strong></div>
              <div class="p-2.5 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-500 dark:text-slate-400 block">Ahorro Neto (${data.savingsRate}%)</span><strong class="font-mono text-sm text-theme-positive">${data.netSavings >= 0 ? '+' : ''}${data.netSavings.toFixed(2)} €</strong></div>
            </div>
            <div class="p-3 rounded-xl subpanel-bg border flex items-center justify-between">
              <span class="font-semibold text-xs">Sobrante estimado del mes (Ingresos − Fijos − Variables − Ahorro):</span>
              <span class="font-mono font-extrabold text-base ${data.balance >= 0 ? 'text-theme-positive' : 'text-theme-negative'}">${data.balance.toFixed(2)} €</span>
            </div>
            <div class="space-y-1.5">
              <span class="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400 block">Top Categorías Variables (${data.varExpenses.length} gastos)</span>
              ${topCats.length === 0 ? '<p class="text-[11px] text-stone-400 italic">Sin gastos variables registrados en este mes.</p>' : topCats.map(([cat, sum]) => {
                const pct = data.varTotal > 0 ? Math.round((sum / data.varTotal) * 100) : 0;
                return `<div class="space-y-0.5"><div class="flex justify-between text-[11px]"><span>${escapeHtml(cat)}</span><span class="font-mono font-bold">${sum.toFixed(2)} € (${pct}%)</span></div><div class="h-1.5 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden"><div class="h-full bg-theme-main rounded-full" style="width:${pct}%"></div></div></div>`;
              }).join('')}
            </div>
          `;
        },

        exportMonthlyFinanceCSV() {
          const data = this._getMonthlySummarySnapshot(this._monthlySummaryOffset || 0);
          const rows = [['Tipo', 'Fecha', 'Concepto', 'Categoría', 'Importe (€)']];
          data.histFixed.forEach(h => rows.push(['Fijo', (h.chargedAt || data.moStr).slice(0, 10), h.name || 'Fijo', h.category || 'Fijos', Number(h.amount || 0).toFixed(2)]));
          data.varExpenses.forEach(e => rows.push(['Variable', e.timestamp ? new Date(e.timestamp).toISOString().slice(0, 10) : data.moStr, e.concept || 'Gasto', e.category || 'Otros', Number(e.amount || 0).toFixed(2)]));
          const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `CentroControl_Finanzas_${data.moStr}.csv`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          this.showToast(`CSV exportado: CentroControl_Finanzas_${data.moStr}.csv`, 'success');
        },

        // ASISTENTE DÍA DE COBRO / INICIO DE MES
        openPaydayWizardModal() {
          const w = getActiveWeek();
          const finSum = (typeof computeFinancialSummary === 'function') ? computeFinancialSummary(state, w) : { monthlyIncome: 0, fixedTotal: 0, monthAvailable: 0 };
          const curMoStr = new Date().toISOString().slice(0, 7);
          const alreadyDone = state.monthlyPaydayLog && state.monthlyPaydayLog[curMoStr];
          const subEl = document.getElementById('paydayWizardSubtitle');
          if (subEl) subEl.textContent = alreadyDone ? `Ya aplicaste el reparto este mes (${curMoStr}). Puedes ajustarlo aquí.` : `Prepara tu presupuesto y aparta tu ahorro de ${curMoStr}`;

          const sumEl = document.getElementById('paydayWizardSummary');
          if (sumEl) {
            sumEl.innerHTML = `
              <div class="grid grid-cols-3 gap-2 text-center">
                <div class="p-2 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-400 block">Ingresos</span><strong class="font-mono text-xs">${finSum.monthlyIncome.toFixed(0)} €</strong></div>
                <div class="p-2 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-400 block">Fijos del mes</span><strong class="font-mono text-xs text-theme-main">${finSum.fixedTotal.toFixed(0)} €</strong></div>
                <div class="p-2 rounded-xl subpanel-bg border"><span class="text-[9.5px] text-stone-400 block">Margen libre</span><strong class="font-mono text-xs text-theme-positive">${(finSum.monthlyIncome - finSum.fixedTotal).toFixed(0)} €</strong></div>
              </div>
            `;
          }

          const amtInp = document.getElementById('paydaySaveAmountInput');
          if (amtInp) amtInp.value = String(Number(state.financeSettings?.monthlySavingsGoal) || 200);
          const destSel = document.getElementById('paydayDestinationSelect');
          if (destSel) {
            destSel.innerHTML = `<option value="piggy">Hucha Libre (Reserva general)</option>` +
              (state.savingsGoals || []).map(g => `<option value="goal:${escapeHtml(g.id)}">Meta: ${escapeHtml(g.title)} (${Number(g.saved || 0).toFixed(0)}/${Number(g.target || 0).toFixed(0)} €)</option>`).join('');
          }
          this.openModal('modalPaydayWizard');
        },

        confirmPaydayWizard() {
          const amt = parseFloat(document.getElementById('paydaySaveAmountInput')?.value || '0');
          const dest = document.getElementById('paydayDestinationSelect')?.value || 'piggy';
          if (isNaN(amt) || amt <= 0) return this.showToast('Introduce un importe mayor que 0 €.', 'warning');

          pushUndo('Asistente Día de Cobro');
          const curMoStr = new Date().toISOString().slice(0, 7);
          if (!state.monthlyPaydayLog) state.monthlyPaydayLog = {};
          state.monthlyPaydayLog[curMoStr] = new Date().toISOString();
          if (!Array.isArray(state.piggyBank.history)) state.piggyBank.history = [];

          if (dest.startsWith('goal:')) {
            const gId = dest.slice(5);
            const g = (state.savingsGoals || []).find(x => x && x.id === gId);
            if (g) {
              g.saved = Number((Number(g.saved || 0) + amt).toFixed(2));
              state.piggyBank.history.push({
                id: 'payg_' + Date.now(),
                date: new Date().toISOString(),
                type: 'goal_direct',
                amount: 0,
                goalDelta: Number(amt.toFixed(2)),
                goalId: g.id,
                goalTitle: g.title,
                note: `Día de cobro → ${g.title}`,
                balanceAfter: Number(state.piggyBank?.balance || 0)
              });
            }
          } else {
            state.piggyBank.balance = Number((Number(state.piggyBank.balance || 0) + amt).toFixed(2));
            state.piggyBank.history.push({
              id: 'pay_' + Date.now(),
              date: new Date().toISOString(),
              type: 'deposit',
              amount: Number(amt.toFixed(2)),
              note: `Día de cobro (${curMoStr})`,
              balanceAfter: state.piggyBank.balance
            });
          }

          this.closeModal('modalPaydayWizard');
          renderApp();
          saveState();
          this.showToast(`¡Ahorro del mes apartado (${amt.toFixed(2)} €)!`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
        },
        toggleTab3AddExpenseForm() {
          const box = document.getElementById('tab3InlineAddExpenseBox');
          box.classList.toggle('hidden');
        },
        selectExpenseChartDay(dIdx) {
          state.ui.selectedExpenseChartDayIndex = Number(dIdx);
          renderDailyExpenseChart();
        },
        setFinanceHorizon(horizon) {
          if (!state.ui) state.ui = {};
          state.ui.financeHorizon = ['today', 'week', 'month', 'year'].includes(horizon) ? horizon : 'week';
          state.ui.financePeriodOffset = 0;
          if (typeof renderFinanceTimeExplorer === 'function') renderFinanceTimeExplorer(getActiveWeek());
          if (typeof saveUiOnly === 'function') saveUiOnly();
        },
        navFinancePeriod(delta) {
          if (!state.ui) state.ui = {};
          if (delta === 0) {
            state.ui.financePeriodOffset = 0;
          } else {
            state.ui.financePeriodOffset = (parseInt(state.ui.financePeriodOffset, 10) || 0) + Number(delta);
          }
          if (typeof renderFinanceTimeExplorer === 'function') renderFinanceTimeExplorer(getActiveWeek());
          if (typeof saveUiOnly === 'function') saveUiOnly();
        },
        onTab3InlineDayChange(val) {
          const dIdx = parseInt(val, 10);
          if (!isNaN(dIdx) && dIdx >= 0 && dIdx <= 6) {
            if (!state.ui) state.ui = {};
            state.ui.lastExpenseDayIdx = dIdx;
            saveState(true);
          }
        },
        toggleTab3BatchMode(isBatch) {
          const singleRow = document.getElementById('tab3InlineSingleRow');
          const batchPanel = document.getElementById('tab3InlineBatchPanel');
          const singleBtn = document.getElementById('tab3ModeSingleBtn');
          const batchBtn = document.getElementById('tab3ModeBatchBtn');
          const hint = document.getElementById('tab3InlineModeHint');

          if (singleRow) singleRow.classList.toggle('hidden', !!isBatch);
          if (batchPanel) batchPanel.classList.toggle('hidden', !isBatch);

          const activeCls = 'px-2 py-0.5 rounded-md bg-theme-main text-white transition cursor-pointer';
          const idleCls = 'px-2 py-0.5 rounded-md text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white transition cursor-pointer';
          if (singleBtn) singleBtn.className = isBatch ? idleCls : activeCls;
          if (batchBtn) batchBtn.className = isBatch ? activeCls : idleCls;
          if (hint) hint.textContent = isBatch ? 'Registra varios gastos en un clic' : 'Enter para guardar';

          if (isBatch) {
            const rowsBox = document.getElementById('tab3BatchExpenseRows');
            if (rowsBox && rowsBox.children.length === 0) {
              this.addTab3BatchRow();
              this.addTab3BatchRow();
              this.addTab3BatchRow();
            }
            this.updateTab3BatchTotal();
          }
        },
        addTab3BatchRow(amount = '', concept = '', cat = '') {
          const rowsBox = document.getElementById('tab3BatchExpenseRows');
          if (!rowsBox) return;
          const catsHtml = (state.financeSettings.customCategories || []).map(c => {
            const cleanN = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(c.name) : c.name;
            return `<option value="${escapeHtml(cleanN)}">${escapeHtml(cleanN)}</option>`;
          }).join('');
          const row = document.createElement('div');
          row.className = 'tab3-batch-row grid grid-cols-12 gap-1.5 items-center';
          row.innerHTML = `
            <input type="text" inputmode="decimal" value="${escapeHtml(String(amount))}" placeholder="€ (ej: 12.5)" oninput="app.updateTab3BatchTotal()" class="tab3-batch-amount col-span-3 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold outline-none focus:border-theme-main" autocomplete="off" />
            <input type="text" value="${escapeHtml(String(concept))}" placeholder="Concepto..." oninput="app.onTab3BatchConceptInput(this)" onkeydown="if(event.key==='Enter'){event.preventDefault(); app.addTab3BatchRow();}" class="tab3-batch-concept col-span-5 input-bg border rounded-lg px-2 py-1 text-xs outline-none focus:border-theme-main" autocomplete="off" />
            <select class="tab3-batch-category col-span-3 input-bg border rounded-lg px-1.5 py-1 text-[11px] outline-none focus:border-theme-main">${catsHtml}</select>
            <button type="button" onclick="this.closest('.tab3-batch-row').remove(); app.updateTab3BatchTotal();" class="col-span-1 py-1 rounded-lg subpanel-bg border hover:border-theme-negative text-stone-400 hover:text-theme-negative text-xs font-bold flex items-center justify-center cursor-pointer" title="Quitar fila">✕</button>
          `;
          rowsBox.appendChild(row);
          if (cat) {
            const sel = row.querySelector('.tab3-batch-category');
            if (sel) sel.value = cat;
          }
        },
        onTab3BatchConceptInput(inputEl) {
          if (!inputEl) return;
          const val = inputEl.value || '';
          if (val.trim().length >= 2 && typeof findLearnedCategoryForConcept === 'function') {
            const learnedCat = findLearnedCategoryForConcept(val);
            if (learnedCat && typeof applyLearnedCategoryToSelect === 'function') {
              const row = inputEl.closest('.tab3-batch-row');
              const sel = row ? row.querySelector('.tab3-batch-category') : null;
              if (sel) applyLearnedCategoryToSelect(sel, learnedCat);
            }
          }
        },
        updateTab3BatchTotal() {
          const totalEl = document.getElementById('tab3BatchTotalPreview');
          if (!totalEl) return;
          let sum = 0;
          document.querySelectorAll('#tab3BatchExpenseRows .tab3-batch-amount').forEach(inp => {
            const v = parseNumericExpression(inp.value);
            if (!isNaN(v) && v > 0) sum += v;
          });
          totalEl.textContent = `${sum.toFixed(2).replace('.', ',')} €`;
        },
        submitTab3BatchExpenses() {
          const daySel = document.getElementById('tab3InlineDaySelect');
          const dayIdx = daySel && daySel.value !== '' ? parseInt(daySel.value, 10) : ((state.ui && typeof state.ui.lastExpenseDayIdx === 'number') ? state.ui.lastExpenseDayIdx : (new Date().getDay() + 6) % 7);
          const rows = Array.from(document.querySelectorAll('#tab3BatchExpenseRows .tab3-batch-row'));
          const items = [];
          let badRow = false;

          rows.forEach(row => {
            const rawAmt = row.querySelector('.tab3-batch-amount')?.value.trim() || '';
            const concept = row.querySelector('.tab3-batch-concept')?.value.trim() || '';
            const cat = row.querySelector('.tab3-batch-category')?.value || 'Otros';
            if (!rawAmt && !concept) return;
            const amt = parseNumericExpression(rawAmt);
            if (isNaN(amt) || amt <= 0 || !concept) {
              badRow = true;
              return;
            }
            items.push({ amt, concept, cat });
          });

          if (badRow) {
            return this.showToast('Revisa las filas incompletas: cada gasto necesita importe válido y concepto.', 'warning');
          }
          if (items.length === 0) {
            return this.showToast('Introduce al menos un gasto con importe y concepto.', 'warning');
          }

          if (!state.ui) state.ui = {};
          state.ui.lastExpenseDayIdx = dayIdx;
          pushUndo(`Añadir ${items.length} gastos en lote`);

          const wk = getActiveWeek();
          if (!state.dictionary.frequentConcepts) state.dictionary.frequentConcepts = [];
          let totalAdded = 0;
          const baseTime = Date.now();

          items.forEach((it, idx) => {
            const meta = (typeof resolveCategoryMeta === 'function') ? resolveCategoryMeta(it.cat) : null;
            wk.expenses.push({
              id: `exp_${baseTime}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
              dayIndex: dayIdx,
              amount: it.amt,
              concept: it.concept,
              category: it.cat,
              excludeFromWeeklyLimit: Boolean(meta && meta.excludeFromWeeklyByDefault),
              timestamp: new Date().toISOString()
            });
            totalAdded += it.amt;
            if (!state.dictionary.frequentConcepts.some(x => x.toLowerCase() === it.concept.toLowerCase())) {
              state.dictionary.frequentConcepts.push(it.concept);
            }
          });

          const rowsBox = document.getElementById('tab3BatchExpenseRows');
          if (rowsBox) rowsBox.innerHTML = '';
          this.addTab3BatchRow();
          this.addTab3BatchRow();
          this.addTab3BatchRow();
          this.updateTab3BatchTotal();
          renderApp();
          saveState();
          this.showToast(`${items.length} gastos añadidos a ${DAYS[dayIdx] || 'día'} (${totalAdded.toFixed(2)} €).`, 'success');
        },
        submitTab3InlineExpense() {
          const amt = parseNumericExpression(document.getElementById('tab3InlineAmount')?.value);
          const concept = document.getElementById('tab3InlineConcept').value.trim();
          const cat = document.getElementById('tab3InlineCategory').value;
          const daySel = document.getElementById('tab3InlineDaySelect');
          const exclChk = document.getElementById('tab3InlineExcludeWeekly');
          const excludeFromWeeklyLimit = exclChk ? Boolean(exclChk.checked) : Boolean(typeof resolveCategoryMeta === 'function' && resolveCategoryMeta(cat).excludeFromWeeklyByDefault);
          if (isNaN(amt) || amt <= 0 || !concept) return this.showToast('Introduce un importe válido (o cálculo) y concepto.', 'error');

          const dayIdx = (daySel && daySel.value !== '') ? parseInt(daySel.value, 10) : ((state.ui && typeof state.ui.lastExpenseDayIdx === 'number') ? state.ui.lastExpenseDayIdx : (new Date().getDay() + 6) % 7);
          if (!state.ui) state.ui = {};
          state.ui.lastExpenseDayIdx = dayIdx;

          pushUndo('Añadir gasto');
          getActiveWeek().expenses.push({
            id: 'exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
            dayIndex: dayIdx,
            amount: amt,
            concept,
            category: cat,
            excludeFromWeeklyLimit,
            timestamp: new Date().toISOString()
          });

          if (!state.dictionary.frequentConcepts) state.dictionary.frequentConcepts = [];
          if (!state.dictionary.frequentConcepts.some(x => x.toLowerCase() === concept.toLowerCase())) {
            state.dictionary.frequentConcepts.push(concept);
          }

          document.getElementById('tab3InlineAmount').value = '';
          document.getElementById('tab3InlineConcept').value = '';
          this.syncCategoryDefaultExclusion('tab3InlineCategory', 'tab3InlineExcludeWeekly');
          document.getElementById('tab3InlineAddExpenseBox').classList.add('hidden');
          renderApp();
          saveState();
        },

        // EXPORTACIÓN A EXCEL / CSV CON PLANTILLA NORMALIZADA (Base de Datos)
        async exportExpensesCsvPrompt() {
          const choice = await this.showConfirm({
            title: 'Exportar Base de Datos de Gastos',
            message: '¿Deseas exportar la base de datos completa de todas las semanas registradas?\n\n• Pulsa "Todas las Semanas" para descargar el CSV consolidado completo.\n• Pulsa "Solo Semana Activa" para el extracto de esta semana.',
            confirmText: 'Todas las Semanas',
            cancelText: 'Solo Semana Activa'
          });
          const weeksToExport = choice ? Object.values(state.weeks) : [getActiveWeek()];
          
          let csvRows = [];
          // Cabecera UTF-8 BOM
          csvRows.push('Semana;Fecha;Dia;Categoria;Concepto;Importe_EUR;Es_Hormiga;Nota');

          const antTh = Number(state.financeSettings.antThreshold) || 5.0;

          weeksToExport.forEach(w => {
            const dateRange = getWeekDateRange(w.weekNum);
            (w.expenses || []).forEach(e => {
              const dIdx = Number(e.dayIndex) || 0;
              const dateStr = dateRange.daysDates[dIdx] ? `${dateRange.start.getFullYear()}-${String(dateRange.start.getMonth()+1).padStart(2,'0')}-${String(dateRange.daysDates[dIdx]).padStart(2,'0')}` : '';
              const isAnt = Number(e.amount) <= antTh ? 'SI' : 'NO';
              const cleanConcept = (e.concept || '').replace(/;/g, ',');
              const cleanCat = (e.category || '').replace(/;/g, ',');
              
              csvRows.push(`${w.weekNum};${dateStr};${DAY_FULL[dIdx]};${cleanCat};${cleanConcept};${Number(e.amount).toFixed(2)};${isAnt};`);
            });
          });

          const csvContent = '\uFEFF' + csvRows.join('\r\n');
          const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = choice ? 'Base_Datos_Gastos_CentroControl_Completo.csv' : `Gastos_CentroControl_S${getActiveWeek().weekNum}.csv`;
          a.click();
          URL.revokeObjectURL(url);
          this.showToast(choice ? 'Base de datos completa exportada a CSV.' : `Gastos de Semana #${getActiveWeek().weekNum} exportados a CSV.`, 'success');
        },

        // Cierre de Semana
        switchCloseWeekTab(tabKey) {
          const tabSummary = document.getElementById('closeWeekTabSummary');
          const tabMatrix = document.getElementById('closeWeekTabMatrix');
          const btnSummary = document.getElementById('closeWeekTabBtnSummary');
          const btnMatrix = document.getElementById('closeWeekTabBtnMatrix');

          if (tabKey === 'matrix') {
            if (tabSummary) tabSummary.classList.add('hidden');
            if (tabMatrix) tabMatrix.classList.remove('hidden');
            if (btnSummary) btnSummary.className = 'px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 subpanel-bg border text-stone-600 dark:text-slate-300 hover:border-theme';
            if (btnMatrix) btnMatrix.className = 'px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 bg-theme-main text-white shadow-xs';
            app.renderCloseWeekMatrix();
          } else {
            if (tabSummary) tabSummary.classList.remove('hidden');
            if (tabMatrix) tabMatrix.classList.add('hidden');
            if (btnSummary) btnSummary.className = 'px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 bg-theme-main text-white shadow-xs';
            if (btnMatrix) btnMatrix.className = 'px-3.5 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 subpanel-bg border text-stone-600 dark:text-slate-300 hover:border-theme';
          }
        },

        renderCloseWeekMatrix() {
          const targetWkNum = state.currentWeek;
          const w = state.weeks[targetWkNum] || getActiveWeek();
          const m = calculateWeekMetrics(w);
          const streaks = calculateStreaks(w.weekNum);
          renderFullWeekTable(-1, m, streaks, 'modalCloseWeekTableHeader', 'modalCloseWeekTableBody');
        },

        openCloseWeekModal() {
          // Aseguramos trabajar sobre la semana actual a cerrar
          state.viewingWeek = state.currentWeek;
          const w = getActiveWeek();
          const m = calculateWeekMetrics(w);
          const surplus = Math.max(0, m.budget - m.spent);
          const dateRange = getWeekDateRange(w.weekNum);
          const prevWk = (state.weeks && w.weekNum > 1) ? state.weeks[w.weekNum - 1] : null;
          const pm = prevWk ? calculateWeekMetrics(prevWk) : null;

          const fmtDelta = (diff, suffix = '', invertGood = false) => {
            if (pm === null || isNaN(diff)) return '';
            const rounded = Math.round(diff * 10) / 10;
            if (rounded === 0) return `<span class="text-[10px] font-mono text-stone-400 ml-1">(=)</span>`;
            const isPos = rounded > 0;
            const good = invertGood ? !isPos : isPos;
            const cls = good ? 'text-theme-positive' : 'text-theme-negative';
            return `<span class="text-[10px] font-mono font-bold ${cls} ml-1">(${isPos ? '+' : ''}${rounded}${suffix})</span>`;
          };

          const enabled = getWeekEnabledModules(w);
          const areaScores = [];
          if (enabled.gym) areaScores.push({ name: 'Gimnasio', pct: Math.round(m.gymPct) });
          if (enabled.run) areaScores.push({ name: 'Running', pct: Math.round(m.runPct) });
          if (enabled.study) areaScores.push({ name: 'Estudio', pct: Math.round(m.studyPct) });
          if (enabled.academic) areaScores.push({ name: 'Asistencia', pct: Math.round(m.attPct) });
          if (enabled.nutri) areaScores.push({ name: 'Nutrición', pct: Math.round(m.nutriPct) });
          areaScores.sort((a, b) => b.pct - a.pct);
          const strongest = areaScores[0] || null;
          const bottleneck = areaScores.length > 1 ? areaScores[areaScores.length - 1] : null;

          const unloggedDays = (w.days || []).filter((d, idx) => {
            const hasActivity = (d.gym?.sessions > 0) || (d.run?.km > 0) || (Number(w.studyRealHours?.[idx]) > 0) || (d.nutrition && d.nutrition !== 'pending');
            return !hasActivity;
          }).length;

          const titleEl = document.getElementById('closeWeekModalTitle');
          if (titleEl) titleEl.textContent = `Cerrar Semana #${w.weekNum} y Archivar`;

          const subEl = document.getElementById('closeWeekModalSubtitle');
          if (subEl) subEl.textContent = `Período: ${dateRange.label}${pm ? ` · vs Semana #${w.weekNum - 1}` : ''}`;

          document.getElementById('closeWeekSummary').innerHTML = `
            <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Score Global:</span><strong class="text-stone-900 dark:text-white font-mono text-sm">${m.score} / 100${fmtDelta(m.score - (pm ? pm.score : 0))}</strong></div>
            <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Gimnasio:</span><strong class="text-stone-900 dark:text-white font-mono">${m.gymReal} / ${w.goals.gymSessions} ses. (${Math.round(m.gymPct)}%)${fmtDelta(m.gymPct - (pm ? pm.gymPct : 0), '%')}</strong></div>
            <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Running:</span><strong class="text-stone-900 dark:text-white font-mono">${m.runKmReal.toFixed(1)} / ${w.goals.runKm} km (${Math.round(m.runPct)}%)${fmtDelta(m.runKmReal - (pm ? pm.runKmReal : 0), 'k')}</strong></div>
            <div class="flex justify-between items-center py-1 text-stone-600 dark:text-slate-300"><span class="font-medium">Estudio:</span><strong class="text-stone-900 dark:text-white font-mono">${formatHoursToHMin(m.studyReal)} / ${formatHoursToHMin(m.studyGoal)} (${Math.round(m.studyPct)}%)${fmtDelta(m.studyReal - (pm ? pm.studyReal : 0), 'h')}</strong></div>
            <div class="flex justify-between items-center py-1.5 text-stone-700 dark:text-slate-200"><span class="font-bold">Presupuesto Restante:</span><strong class="text-theme-main font-mono text-sm">${surplus.toFixed(2)} €${fmtDelta(m.spent - (pm ? pm.spent : 0), '€ gasto', true)}</strong></div>
            ${(strongest || bottleneck || unloggedDays > 0) ? `
              <div class="mt-2 pt-2 border-t border-theme/25 space-y-1 text-[11px]">
                ${strongest ? `<div class="flex justify-between"><span class="text-stone-500 dark:text-slate-400">Punto fuerte:</span><strong class="text-theme-positive font-mono">${strongest.name} (${strongest.pct}%)</strong></div>` : ''}
                ${bottleneck ? `<div class="flex justify-between"><span class="text-stone-500 dark:text-slate-400">Cuello de botella:</span><strong class="text-theme-warning font-mono">${bottleneck.name} (${bottleneck.pct}%)</strong></div>` : ''}
                ${unloggedDays > 0 ? `<div class="text-[10px] text-theme-warning font-semibold pt-0.5">Aviso: ${unloggedDays} ${unloggedDays === 1 ? 'día sin actividad registrada' : 'días sin actividad registrada'} en esta semana.</div>` : ''}
              </div>
            ` : ''}
          `;

          document.getElementById('closeWeekSurplusBadge').textContent = `${surplus.toFixed(2)} €`;
          app.updateSurplusSlider();
          app.switchCloseWeekTab('summary');
          document.getElementById('closeWeekModal').classList.remove('hidden');
        },

        updateSurplusSlider() {
          const w = getActiveWeek();
          const m = calculateWeekMetrics(w);
          const surplus = Math.max(0, m.budget - m.spent);
          const sliderEl = document.getElementById('closeWeekSlider');
          const sliderVal = sliderEl ? parseInt(sliderEl.value, 10) : 50;

          const piggyPct = sliderVal;
          const carryPct = 100 - sliderVal;

          const piggyBar = document.getElementById('closeWeekBarPiggy');
          if (piggyBar) {
            piggyBar.style.width = `${piggyPct}%`;
            piggyBar.textContent = `${piggyPct}%`;
          }
          const carryBar = document.getElementById('closeWeekBarCarry');
          if (carryBar) {
            carryBar.style.width = `${carryPct}%`;
            carryBar.textContent = `${carryPct}%`;
          }

          const piggyAmt = parseFloat(((surplus * piggyPct) / 100).toFixed(2));
          const carryAmt = parseFloat((surplus - piggyAmt).toFixed(2));

          const piggyAmtEl = document.getElementById('closeWeekPiggyAmt');
          if (piggyAmtEl) piggyAmtEl.textContent = `${piggyAmt.toFixed(2)} €`;

          const carryAmtEl = document.getElementById('closeWeekCarryAmt');
          if (carryAmtEl) carryAmtEl.textContent = `+${carryAmt.toFixed(2)} €`;
        },

        confirmCloseWeek() {
          // Cerrar siempre la semana activa oficial (state.currentWeek)
          state.viewingWeek = state.currentWeek;
          const curWk = getActiveWeek();
          const m = calculateWeekMetrics(curWk);
          const surplus = Math.max(0, m.budget - m.spent);
          const sliderEl = document.getElementById('closeWeekSlider');
          const sliderVal = sliderEl ? parseInt(sliderEl.value, 10) : 50;

          pushUndo('Cerrar semana');
          const piggyAmt = parseFloat(((surplus * sliderVal) / 100).toFixed(2));
          const carryAmt = parseFloat((surplus - piggyAmt).toFixed(2));

          curWk.isClosed = true;
          curWk.closedAt = new Date().toISOString();
          curWk.surplusDistribution = { piggy: piggyAmt, carryNext: carryAmt };

          state.piggyBank.balance += piggyAmt;
          if (piggyAmt > 0) {
            state.piggyBank.history.push({ id: 'pig_' + Date.now(), date: new Date().toISOString(), amount: piggyAmt, note: `Sobrante Semana #${curWk.weekNum}` });
          }

          const nextNum = state.currentWeek + 1;
          state.currentWeek = nextNum;
          state.viewingWeek = nextNum;
          state.isReadOnlyLocked = false;
          state.weeks[nextNum] = createEmptyWeek(nextNum, state.goalsTemplate, state.scheduleTemplate);
          state.weeks[nextNum].budgetLimit += carryAmt;

          app.closeModal('closeWeekModal');
          playSoundAlarm('chord');
          renderApp();
          saveState();
          this.showToast(`¡Semana #${curWk.weekNum} cerrada con éxito! Iniciando la Semana #${nextNum}.`, 'success');
        },

        loadWeekForEditing(weekNum) {
          state.viewingWeek = weekNum;
          state.isReadOnlyLocked = true;
          app.switchTab(1);
          renderApp();
          saveState();
        },
        returnToActiveWeek() {
          state.viewingWeek = state.currentWeek;
          state.isReadOnlyLocked = false;
          renderApp();
          saveState();
        },
        setLabScope(scope) { state.labScope = scope; if (!state.ui) state.ui = {}; state.ui.labScope = scope; renderTab4(); saveState(); },
        setEvolMetric(metric) { state.ui.evolMetric = metric; renderTab4(); saveState(); },

        // --- TOUR GUIADO INTERACTIVO POR LA PÁGINA (SPOTLIGHT & TOOLTIP FLOTANTE) ---
        guidedTourStep: 0,
        guidedTourSteps: [
          {
            tab: 1,
            targetId: 'mainAppHeader',
            title: '1. Cabecera, Semanas y Sincronización',
            description: 'Desde aquí cambias de semana (◀ / ▶), activas el <strong>Candado de Solo Lectura</strong> para evitar toques accidentales, cambias la paleta bicolor y pulsas <strong>Sincronizar</strong> para actualizar Drive y la app en tu iPad.'
          },
          {
            tab: 1,
            targetId: 'kpiGridContainer',
            title: '2. Tarjetas de KPIs y Diagnóstico',
            description: 'Tus 4 métricas vitales: <strong>Objetivos</strong> (baterías de gym, run, estudio y nutrición), <strong>Horas de Estudio</strong> con anillo de avance, <strong>Asistencia</strong> a clase con auditoría de faltas y <strong>Ritmo de Gasto</strong> del presupuesto semanal.'
          },
          {
            tab: 1,
            targetId: 'todayFocusContainer',
            title: '3. Enfoque de Hoy & Registro Táctil',
            description: 'Tu recuadro diario principal: anota calorías con un toque rápido, marca sesiones de gym (pierna, torso...), kilometraje de running y hábitos personales con checkboxes o valores numéricos.'
          },
          {
            tab: 1,
            targetId: 'interactiveListsPanel',
            title: '4. Listas de Entregas y Gastos Rápidos',
            description: 'Organiza tus entregas universitarias, exámenes y notas con fechas y subtareas. Además, puedes anotar compras sobre la marcha pulsando <kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">N</kbd> o tocando en la pastilla flotante.'
          },
          {
            tab: 2,
            targetId: 'tab2',
            title: '5. Pestaña 02: Metas, Horario y Módulos',
            description: 'Configura tu semana ideal: define tus metas de estudio, activa o desactiva módulos enteros (incluso los predeterminados), crea nuevos hábitos con iconos SVG y asigna tu horario de clases.'
          },
          {
            tab: 3,
            targetId: 'tab3',
            title: '6. Pestaña 03: Finanzas Pro y la Hucha',
            description: 'Control financiero de precisión: presupuesto semanal automático, recibos fijos mensuales que se desmarcan cada mes y tu <strong>Hucha</strong> con metas de ahorro individuales y simulación de compras.'
          },
          {
            tab: 4,
            targetId: 'tab4',
            title: '7. Pestaña 04: Estadísticas & Laboratorio',
            description: 'Analiza tu rendimiento: mapa de calor anatómico por grupos musculares, evolución histórica del Score (0-100) y comparador de métricas entre semanas pasadas.'
          },
          {
            tab: 1,
            targetId: 'dockPomoPill',
            title: '8. Modo Zen & Temporizador Pomodoro',
            description: 'Inicia sesiones de estudio profundo desde la pastilla flotante o pulsando <kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">Z</kbd>. En iPad la pantalla no se apaga y el reloj nunca se congela.'
          }
        ],

        startGuidedTour() {
          this.closeModal('modalWelcomeIntro');
          this.guidedTourStep = 0;
          const overlay = document.getElementById('tourOverlay');
          if (overlay) overlay.classList.remove('hidden');
          this.renderGuidedTourStep();
        },

        endGuidedTour() {
          const overlay = document.getElementById('tourOverlay');
          if (overlay) overlay.classList.add('hidden');
          localStorage.setItem('centro_onboarding_shown', 'true');
          this.showToast('¡Has completado el tour interactivo! Ya tienes el control total.', 'success', 3500);
        },

        nextTourStep() {
          if (this.guidedTourStep < this.guidedTourSteps.length - 1) {
            this.guidedTourStep++;
            this.renderGuidedTourStep();
          } else {
            this.endGuidedTour();
          }
        },

        prevTourStep() {
          if (this.guidedTourStep > 0) {
            this.guidedTourStep--;
            this.renderGuidedTourStep();
          }
        },

        renderGuidedTourStep() {
          const stepData = this.guidedTourSteps[this.guidedTourStep];
          if (!stepData) return;

          // 1. Cambiar de pestaña si el paso lo requiere
          if (state.activeTab !== stepData.tab) {
            this.switchTab(stepData.tab);
          }

          const badge = document.getElementById('tourStepBadge');
          const title = document.getElementById('tourTargetTitle');
          const desc = document.getElementById('tourDescriptionText');
          const nextBtn = document.getElementById('tourNextBtn');
          const prevBtn = document.getElementById('tourPrevBtn');
          const finishBtn = document.getElementById('tourFinishBtn');

          if (badge) badge.textContent = `Paso ${this.guidedTourStep + 1} de ${this.guidedTourSteps.length}`;
          if (title) title.textContent = stepData.title;
          if (desc) desc.innerHTML = stepData.description;

          if (prevBtn) {
            if (this.guidedTourStep === 0) prevBtn.classList.add('opacity-40', 'pointer-events-none');
            else prevBtn.classList.remove('opacity-40', 'pointer-events-none');
          }

          if (nextBtn && finishBtn) {
            if (this.guidedTourStep === this.guidedTourSteps.length - 1) {
              nextBtn.classList.add('hidden');
              finishBtn.classList.remove('hidden');
            } else {
              nextBtn.classList.remove('hidden');
              finishBtn.classList.add('hidden');
            }
          }

          // 2. Localizar y resaltar el elemento objetivo con scroll suave
          setTimeout(() => {
            let el = document.getElementById(stepData.targetId);
            if (!el && stepData.targetId === 'quickExpensesSection') {
              el = document.getElementById('quickExpensesCard') || document.getElementById('tab1');
            }
            if (!el && stepData.targetId === 'kpiGridContainer') {
              el = document.getElementById('kpiCard1')?.parentElement || document.getElementById('kpiCard1');
            }
            if (!el) el = document.getElementById('tab1');

            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });

              setTimeout(() => {
                const rect = el.getBoundingClientRect();
                const hlBox = document.getElementById('tourHighlightBox');
                const ttBox = document.getElementById('tourTooltipBox');

                if (hlBox) {
                  hlBox.style.top = `${rect.top - 6}px`;
                  hlBox.style.left = `${rect.left - 6}px`;
                  hlBox.style.width = `${rect.width + 12}px`;
                  hlBox.style.height = `${rect.height + 12}px`;
                }

                // Posicionar tooltip inteligentemente
                if (ttBox) {
                  const ttHeight = ttBox.offsetHeight || 190;
                  const ttWidth = ttBox.offsetWidth || 340;
                  const spaceBelow = window.innerHeight - (rect.bottom + 12);
                  const spaceAbove = rect.top - 12;

                  let topPos = 0;
                  if (spaceBelow >= ttHeight || spaceBelow >= spaceAbove) {
                    topPos = Math.min(window.innerHeight - ttHeight - 16, rect.bottom + 14);
                  } else {
                    topPos = Math.max(16, rect.top - ttHeight - 14);
                  }

                  let leftPos = Math.max(16, Math.min(window.innerWidth - ttWidth - 16, rect.left + (rect.width - ttWidth) / 2));

                  ttBox.style.top = `${topPos}px`;
                  ttBox.style.left = `${leftPos}px`;
                }
              }, 250);
            }
          }, 60);
        },

        _onboardingStarterView: 'base',
        openWelcomeIntroModal() {
          this.welcomeTourStep = 0;
          const home = document.getElementById('welcomeStepHome');
          const tour = document.getElementById('welcomeStepTour');
          if (home) home.classList.remove('hidden');
          if (tour) tour.classList.add('hidden');
          const curVid = (state.views && state.views.activeViewId) ? state.views.activeViewId : 'base';
          this.selectOnboardingStarter(curVid === 'minimal' ? 'base' : curVid, true);
          this.openModal('modalWelcomeIntro');
        },
        selectOnboardingStarter(viewId, preserveExistingModules = false) {
          this._onboardingStarterView = (!viewId || viewId === 'minimal') ? 'base' : viewId;
          document.querySelectorAll('.onboarding-starter-btn').forEach(btn => {
            const isSel = btn.getAttribute('data-starter') === this._onboardingStarterView;
            btn.className = isSel
              ? 'onboarding-starter-btn p-2 rounded-xl border-2 border-theme-main bg-theme-soft text-left transition cursor-pointer'
              : 'onboarding-starter-btn p-2 rounded-xl border subpanel-bg text-left transition cursor-pointer hover:border-theme-main';
          });
          const presetAreas = {
            base: { gym: true, run: true, nutri: true, study: true, academic: false, budget: true },
            student: { gym: false, run: false, nutri: false, study: true, academic: true, budget: true },
            athlete: { gym: true, run: true, nutri: true, study: false, academic: false, budget: false },
            finance: { gym: false, run: false, nutri: false, study: false, academic: false, budget: true },
            complete: { gym: true, run: true, nutri: true, study: true, academic: true, budget: true }
          };
          const chosen = (preserveExistingModules && state.activeAreasSetupDone && state.enabledModules)
            ? state.enabledModules
            : (presetAreas[this._onboardingStarterView] || presetAreas.base);
          document.querySelectorAll('#onboardingAreasCheckboxes input[data-area]').forEach(chk => {
            const k = chk.getAttribute('data-area');
            if (k && k in chosen) chk.checked = !!chosen[k];
          });
        },
        applyOnboardingSetup(withDemo = false) {
          pushUndo('Configuración inicial');
          const viewId = (!this._onboardingStarterView || this._onboardingStarterView === 'minimal') ? 'base' : this._onboardingStarterView;
          if (!state.enabledModules) state.enabledModules = {};
          document.querySelectorAll('#onboardingAreasCheckboxes input[data-area]').forEach(chk => {
            const k = chk.getAttribute('data-area');
            if (k) state.enabledModules[k] = !!chk.checked;
          });
          const curWk = state.weeks && state.weeks[state.currentWeek];
          if (curWk) {
            curWk.enabledModules = Object.assign({}, curWk.enabledModules || {}, state.enabledModules);
          }

          if (withDemo) {
            state.isDemoData = true;
            state.onboardingChecklistDismissed = false;
            const dIdx = (new Date().getDay() + 6) % 7;
            const demoWk = getActiveWeek();
            if (demoWk && (!Array.isArray(demoWk.expenses) || demoWk.expenses.length === 0)) {
              const nowIso = new Date().toISOString();
              demoWk.expenses = [
                { id: 'demo_e1', dayIndex: dIdx, concept: 'Café y tostadas', category: 'Café', amount: 4.20, timestamp: nowIso, excludeFromWeeklyLimit: false },
                { id: 'demo_e2', dayIndex: Math.max(0, dIdx - 1), concept: 'Compra súper', category: 'Súper', amount: 18.50, timestamp: nowIso, excludeFromWeeklyLimit: false },
                { id: 'demo_e3', dayIndex: dIdx, concept: 'Dentista (ejemplo puntual)', category: 'Salud', amount: 90.00, timestamp: nowIso, excludeFromWeeklyLimit: true }
              ];
            }
            if (demoWk && Array.isArray(demoWk.studyRealHours) && demoWk.studyRealHours.every(h => !h)) {
              demoWk.studyRealHours[dIdx] = 2.0;
            }
            if (!state.savingsGoals || state.savingsGoals.length === 0) {
              state.savingsGoals = [{ id: 'demo_g1', title: 'Fondo Reserva', target: 1000, saved: 250 }];
            }
            if (state.financeSettings) {
              state.financeSettings.monthlyIncome = state.financeSettings.monthlyIncome || 1200;
              state.financeSettings.monthlySavingsGoal = state.financeSettings.monthlySavingsGoal || 250;
            }
          } else {
            state.isDemoData = false;
          }

          state.activeAreasSetupDone = true;
          localStorage.setItem('centro_onboarding_shown', 'true');
          this.closeModal('modalWelcomeIntro');

          if (window.WorkspacesManager && typeof window.WorkspacesManager.switchVista === 'function') {
            window.WorkspacesManager.switchVista(viewId, true);
          }
          if (typeof this.renderViewSwitcherUI === 'function') this.renderViewSwitcherUI();
          renderApp();
          saveState();
          this.showToast(withDemo ? 'Semana de ejemplo lista para explorar (borrable en 1 clic).' : 'Configuración inicial aplicada. Puedes cambiar de Vista o Áreas cuando quieras.', 'success', 3500);
        },
        async clearDemoData() {
          const ok = await this.showConfirm({
            title: 'Limpiar datos de ejemplo',
            message: 'Se borrarán los movimientos de ejemplo cargados al explorar para dejarte el panel limpio con tu Vista y Áreas elegidas.',
            confirmText: 'Limpiar ejemplo',
            cancelText: 'Conservar'
          });
          if (!ok) return;
          pushUndo('Limpiar semana de ejemplo');
          state.isDemoData = false;
          Object.values(state.weeks || {}).forEach(wk => {
            if (!wk) return;
            if (Array.isArray(wk.expenses)) {
              wk.expenses = wk.expenses.filter(e => !e || !String(e.id || '').startsWith('demo_'));
            }
            if (Array.isArray(wk.studyRealHours)) {
              wk.studyRealHours = wk.studyRealHours.map(() => 0);
            }
          });
          if (Array.isArray(state.savingsGoals)) {
            state.savingsGoals = state.savingsGoals.filter(g => !g || !String(g.id || '').startsWith('demo_'));
          }
          renderApp();
          saveState();
          this.showToast('Ejemplo eliminado. Panel limpio listo para tus datos reales.', 'success', 3000, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
        },
        renderOnboardingChecklistAndBanners() {
          const demoBanner = document.getElementById('demoDataBanner');
          if (demoBanner) {
            demoBanner.classList.toggle('hidden', !state.isDemoData);
          }
          const strip = document.getElementById('onboardingChecklistStrip');
          const grid = document.getElementById('onboardingChecklistGrid');
          const badge = document.getElementById('onboardingChecklistBadge');
          if (!strip || !grid) return;

          const wk = getActiveWeek();
          const hasBudgetCfg = Boolean(state.financeSettings && (Number(state.financeSettings.monthlyIncome) > 0 || Number(state.financeSettings.manualBudget) !== 60));
          const hasExpense = Object.values(state.weeks || {}).some(wItem => Array.isArray(wItem && wItem.expenses) && wItem.expenses.length > 0);
          const dIdx = (new Date().getDay() + 6) % 7;
          const dayObj = wk && wk.days && wk.days[dIdx];
          const hasHabitToday = Boolean((wk && wk.studyRealHours && Number(wk.studyRealHours[dIdx]) > 0) || (dayObj && ((dayObj.gym && dayObj.gym.sessions > 0) || (dayObj.run && dayObj.run.sessions > 0) || (dayObj.nutritionKcal > 0))));
          const hasViewExplored = Boolean(state.ui && state.ui.viewExplored);

          const steps = [
            { label: 'Configurar presupuesto', done: hasBudgetCfg, onClick: "app.openKpi4BudgetModal()" },
            { label: 'Anotar primer gasto', done: hasExpense, onClick: "app.toggleDockExpense(true)" },
            { label: 'Registrar 1 hábito hoy', done: hasHabitToday, onClick: "app.switchTab(1)" },
            { label: 'Probar selector de Vistas', done: hasViewExplored, onClick: "app.openViewGalleryModal()" }
          ];
          const doneCount = steps.filter(stItem => stItem.done).length;
          const allDone = doneCount === steps.length;
          const allowBanners = !state.uiPreferences || state.uiPreferences.showSystemBanners !== false;
          const shouldHide = !allowBanners || state.onboardingChecklistDismissed || (allDone && !state.isDemoData);
          strip.classList.toggle('hidden', shouldHide);
          if (shouldHide) return;

          if (badge) badge.textContent = `${doneCount}/${steps.length}`;
          grid.innerHTML = steps.map(stItem => `
            <button type="button" onclick="${stItem.onClick}" class="px-2.5 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${stItem.done ? 'bg-theme-positive-soft border-theme-positive/40 text-theme-positive' : 'subpanel-bg border-theme/20 hover:border-theme-main text-stone-700 dark:text-slate-200'}">
              <span class="font-semibold text-[11px] truncate">${escapeHtml(stItem.label)}</span>
              <span class="w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${stItem.done ? 'bg-theme-positive text-white' : 'border border-stone-400/50 text-transparent'}">
                <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </span>
            </button>
          `).join('');
        },
        dismissOnboardingChecklist() {
          state.onboardingChecklistDismissed = true;
          this.renderOnboardingChecklistAndBanners();
          saveUiOnly();
        },
        reopenOnboardingChecklist() {
          state.onboardingChecklistDismissed = false;
          this.renderOnboardingChecklistAndBanners();
          saveUiOnly();
          this.showToast('Checklist de primeros pasos visible en cabecera.', 'info', 2000);
        },
        toggleQuickHelpPopover(e, topic) {
          if (e) e.stopPropagation();
          const pop = document.getElementById('quickHelpPopover');
          const titleEl = document.getElementById('quickHelpTitle');
          const bodyEl = document.getElementById('quickHelpBody');
          if (!pop || !titleEl || !bodyEl) return;

          const topics = {
            budget: {
              title: 'Presupuesto Semanal: Manual vs Automático',
              body: 'En Modo Manual fijas un tope semanal fijo de ocio/gastos diarios. En Automático se calcula dividiendo entre 4,33 lo que queda de tus Ingresos tras restar Fijos activos y tu Meta de Ahorro mensual.'
            },
            ant: {
              title: '¿Qué es el Gasto Hormiga?',
              body: 'Son compras pequeñas frecuentes (cafés, snacks, entregas rápidas) iguales o menores al umbral que definas. Sirve para detectar fugas discretas sin incluir gastos puntuales grandes.'
            },
            score: {
              title: 'Score Semanal (0 a 100)',
              body: 'Mide el cumplimiento equilibrado de tus áreas activas esta semana (hábitos, estudio, entreno, nutrición y respetar el tope semanal). Los hábitos marcados como "Solo recordatorio" no restan nota.'
            },
            available: {
              title: 'Disponible este mes',
              body: 'Dinero real que te queda para gastar este mes: Ingresos mensuales menos Recibos fijos (cargados y pendientes), menos tus Gastos variables del mes (generales y puntuales) y menos el Ahorro neto aportado.'
            }
          };
          const data = topics[topic] || topics.budget;
          if (!pop.classList.contains('hidden') && pop.getAttribute('data-topic') === topic) {
            pop.classList.add('hidden');
            return;
          }
          pop.setAttribute('data-topic', topic);
          titleEl.textContent = data.title;
          bodyEl.textContent = data.body;
          this._positionHeaderPopover(pop, e, false);
        },
        closeQuickHelpPopover() {
          const pop = document.getElementById('quickHelpPopover');
          if (pop) pop.classList.add('hidden');
        },
        startWelcomeTour() {
          this.startGuidedTour();
        },
        skipWelcomeIntro() {
          state.activeAreasSetupDone = true;
          localStorage.setItem('centro_onboarding_shown', 'true');
          this.closeModal('modalWelcomeIntro');
        },
        welcomeConnectDrive() {
          this.skipWelcomeIntro();
          this.syncGoogleDriveNow();
        },
        nextWelcomeTourStep() {
          if (this.welcomeTourStep < 3) {
            this.welcomeTourStep++;
            this.renderWelcomeTourStep();
          } else {
            this.finishWelcomeTour();
          }
        },
        prevWelcomeTourStep() {
          if (this.welcomeTourStep > 0) {
            this.welcomeTourStep--;
            this.renderWelcomeTourStep();
          } else {
            // Volver a la pantalla de bienvenida inicial
            const home = document.getElementById('welcomeStepHome');
            const tour = document.getElementById('welcomeStepTour');
            if (home) home.classList.remove('hidden');
            if (tour) tour.classList.add('hidden');
          }
        },
        finishWelcomeTour() {
          this.skipWelcomeIntro();
          this.showToast('Tour completado. Ya puedes personalizar tu semana.', 'success', 3500);
        },
        renderWelcomeTourStep() {
          const step = this.welcomeTourStep;
          const badge = document.getElementById('welcomeTourStepBadge');
          const title = document.getElementById('welcomeTourCategoryTitle');
          const body = document.getElementById('welcomeTourCardBody');
          const nextBtn = document.getElementById('welcomeTourNextBtn');
          const finishBtn = document.getElementById('welcomeTourFinishBtn');

          if (badge) badge.textContent = `Paso ${step + 1} de 4`;

          // Actualizar dots
          for (let i = 0; i < 4; i++) {
            const dot = document.getElementById(`welcomeDot_${i}`);
            if (dot) {
              if (i === step) {
                dot.className = 'w-5 h-2 rounded-full bg-theme-main transition-all duration-300';
              } else {
                dot.className = 'w-2 h-2 rounded-full bg-stone-300 dark:bg-slate-700 transition-all duration-300';
              }
            }
          }

          if (nextBtn && finishBtn) {
            if (step === 3) {
              nextBtn.classList.add('hidden');
              finishBtn.classList.remove('hidden');
            } else {
              nextBtn.classList.remove('hidden');
              finishBtn.classList.add('hidden');
            }
          }

          const tourStepsData = [
            {
              category: 'Panel Diario (Ventana 01)',
              title: 'Hábitos diarios, entrenamientos y Score',
              html: `
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 shrink-0 rounded-xl bg-theme-soft border border-theme-main/30 text-theme-main flex items-center justify-center">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                  </div>
                  <div class="space-y-1">
                    <h5 class="font-bold text-xs text-stone-900 dark:text-white">Tu seguimiento diario en un solo vistazo</h5>
                    <p class="text-[11px] text-stone-600 dark:text-slate-300 leading-relaxed">
                      Registra calorías, sesiones de gimnasio, kilómetros de carrera y horas de estudio. Todo calcula un <strong>Score de 0 a 100</strong> diario y mantiene tus <strong>rachas vivas</strong>.
                    </p>
                    <div class="text-[10px] text-stone-500 font-mono pt-1">Tip: Pulsa en las tarjetas de hábitos para registrar con un solo toque.</div>
                  </div>
                </div>
              `
            },
            {
              category: 'Plantilla Modular (Ventana 02)',
              title: 'Horario semanal y hábitos a tu medida',
              html: `
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 shrink-0 rounded-xl bg-theme-soft border border-theme-main/30 text-theme-main flex items-center justify-center">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" x2="21" y2="21"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                  </div>
                  <div class="space-y-1">
                    <h5 class="font-bold text-xs text-stone-900 dark:text-white">Adapta el Centro a tu estilo de vida</h5>
                    <p class="text-[11px] text-stone-600 dark:text-slate-300 leading-relaxed">
                      Cambia de <strong>Vista</strong> desde la cabecera según tu rutina, configura tus <strong>Áreas Activas</strong> o entra en modo <strong>Diseño</strong> (<kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">E</kbd>) para reorganizar cuadros.
                    </p>
                    <div class="text-[10px] text-stone-500 font-mono pt-1">Tip: Los cambios que hagas en una semana no alteran las semanas pasadas archivadas.</div>
                  </div>
                </div>
              `
            },
            {
              category: 'Finanzas Pro (Ventana 03)',
              title: 'Presupuesto semanal, gastos y la hucha',
              html: `
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 shrink-0 rounded-xl bg-theme-soft border border-theme-main/30 text-theme-main flex items-center justify-center">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                  </div>
                  <div class="space-y-1">
                    <h5 class="font-bold text-xs text-stone-900 dark:text-white">Control total de tu dinero sin esfuerzo</h5>
                    <p class="text-[11px] text-stone-600 dark:text-slate-300 leading-relaxed">
                      Establece tu presupuesto semanal, añade varios gastos seguidos pulsando <kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">N</kbd> y transfiere tus ahorros semanales a la <strong>Hucha</strong>.
                    </p>
                    <div class="text-[10px] text-stone-500 font-mono pt-1">Tip: Aprende automáticamente tus categorías más frecuentes según lo que escribas.</div>
                  </div>
                </div>
              `
            },
            {
              category: 'Modo Zen y Nube',
              title: 'Pomodoro concentrado y sincronización en Google Drive',
              html: `
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 shrink-0 rounded-xl bg-theme-soft border border-theme-main/30 text-theme-main flex items-center justify-center">
                    <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                  </div>
                  <div class="space-y-1">
                    <h5 class="font-bold text-xs text-stone-900 dark:text-white">Estudio profundo y sincronización multidispositivo</h5>
                    <p class="text-[11px] text-stone-600 dark:text-slate-300 leading-relaxed">
                      Usa el <strong>Modo Zen</strong> (pulsa <kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">Z</kbd>) o la paleta de comandos (<kbd class="px-1 py-0.5 rounded border text-[9px] font-mono">Ctrl+K</kbd>). Compatible con ordenador, teléfono móvil y tableta con sincronización en <strong>Google Drive</strong>.
                    </p>
                    <div class="text-[10px] text-stone-500 font-mono pt-1">Tip: Pulsa "Cerrar Semana" cada domingo para archivar y consolidar estadísticas.</div>
                  </div>
                </div>
              `
            }
          ];

          const cur = tourStepsData[step];
          if (title) title.textContent = cur.category;
          if (body) body.innerHTML = cur.html;
        },

        openBackupModal() {
          updateGdriveUI();
          document.getElementById('backupModal').classList.remove('hidden');
        },
        openUserGuideModal() {
          const el = document.getElementById('userGuideModal');
          if (el) el.classList.remove('hidden');
          this.switchGuideTab('devices');
        },
        switchGuideTab(tabKey) {
          const tabs = ['devices', 'drive', 'autosave', 'workflow'];
          tabs.forEach(t => {
            const btn = document.getElementById('guideTabBtn_' + t);
            const sec = document.getElementById('guideSection_' + t);
            if (btn) {
              if (t === tabKey) {
                btn.className = 'px-3 py-1.5 rounded-lg bg-theme-main text-white shadow-xs whitespace-nowrap font-bold';
              } else {
                btn.className = 'px-3 py-1.5 rounded-lg text-slate-400 hover:text-white whitespace-nowrap font-bold transition';
              }
            }
            if (sec) sec.classList.toggle('hidden', t !== tabKey);
          });
        },
        async connectGoogleDrive(forceSelectAccount = false) {
          if (window.resetGdriveSyncLock) window.resetGdriveSyncLock();
          if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) {
            return this.showToast('Cargando servicios de Google... Revisa tu conexión a internet.', 'warning');
          }
          const tokenFn = window.ensureGdriveToken || (typeof ensureGdriveToken === 'function' ? ensureGdriveToken : null);
          if (!tokenFn) {
            return this.showToast('El módulo de autenticación no está listo.', 'error');
          }
          this.showToast('Iniciando conexión con Google Drive...', 'info', 2000);
          const token = await tokenFn(true, forceSelectAccount);
          if (token) {
            const syncFn = window.syncGdriveCloud || (typeof syncGdriveCloud === 'function' ? syncGdriveCloud : null);
            if (syncFn) await syncFn(true, false, false);
          }
        },
        async syncGoogleDriveNow() {
          if (!gdriveUserEmail) {
            const connect = await this.showConfirm({
              title: 'Conectar con Google Drive',
              message: 'Para sincronizar tu móvil, iPad y tu PC automáticamente, necesitas vincular tu cuenta de Google una vez.\n\n¿Deseas iniciar sesión con Google ahora?',
              confirmText: 'Iniciar Sesión',
              cancelText: 'Cancelar',
              isDanger: false
            });
            if (connect) this.connectGoogleDrive();
            return;
          }
          this.showToast('Sincronizando con Google Drive...', 'info', 2500);
          const syncFn = window.syncGdriveCloud || (typeof syncGdriveCloud === 'function' ? syncGdriveCloud : null);
          const res = syncFn ? await syncFn(true, false, false) : null;
          if (res && res.success) {
            if (res.action === 'downloaded') {
              this.showToast('¡Datos actualizados desde Google Drive!', 'success', 3000);
            } else if (res.action === 'uploaded') {
              this.showToast('¡Datos locales subidos a Google Drive!', 'success', 3000);
            } else if (res.action === 'conflict') {
              // Ya se muestra el modal de conflicto
            } else {
              this.showToast('Datos sincronizados y al día.', 'success', 2500);
            }
          } else {
            const reason = res ? res.reason : 'desconocida';
            if (reason === 'token_expired') {
              this.showToast('Tu sesión de Google expiró. Haz clic en Renovar Sesión.', 'warning', 4500);
            } else if (reason !== 'throttled') {
              this.showToast('No se pudo completar la sincronización (' + reason + '). Revisa tu conexión.', 'error', 4500);
            }
          }
        },

        async forceUploadToDrive() {
          if (window.resetGdriveSyncLock) window.resetGdriveSyncLock();
          if (!gdriveUserEmail) return this.connectGoogleDrive();
          const ok = await this.showConfirm({
            title: 'Forzar Subida a Google Drive',
            message: 'Esta acción SOBREESCRIBIRÁ el archivo en Google Drive con la versión que tienes en este dispositivo.\n\n¿Deseas continuar?',
            confirmText: 'Forzar Subida',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!ok) return;
          this.showToast('Subiendo copia local forzada a Drive...', 'info', 3000);
          const syncFn = window.syncGdriveCloud || (typeof syncGdriveCloud === 'function' ? syncGdriveCloud : null);
          const res = syncFn ? await syncFn(false, true, false) : null;
          if (res && res.success) {
            // Éxito ya notificado en syncGdriveCloud
          } else {
            const reason = res ? res.reason : 'desconocida';
            if (reason !== 'token_expired') {
              this.showToast('Error al forzar subida a Drive: ' + reason, 'error', 4500);
            }
          }
        },

        async forceDownloadFromDrive() {
          if (window.resetGdriveSyncLock) window.resetGdriveSyncLock();
          if (!gdriveUserEmail) return this.connectGoogleDrive();
          const ok = await this.showConfirm({
            title: 'Forzar Descarga de Google Drive',
            message: 'Esta acción SOBREESCRIBIRÁ tus datos locales con la copia que está guardada en Google Drive.\n\n¿Deseas continuar?',
            confirmText: 'Forzar Bajada',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!ok) return;
          this.showToast('Descargando archivo desde Google Drive...', 'info', 3000);
          const syncFn = window.syncGdriveCloud || (typeof syncGdriveCloud === 'function' ? syncGdriveCloud : null);
          const res = syncFn ? await syncFn(true, false, true) : null;
          if (res && res.success) {
            // applyCloudDownload ya emite el toast y actualiza UI
          } else {
            const reason = res ? res.reason : 'desconocida';
            if (reason === 'file_not_found') {
              // Toast descriptivo ya emitido
            } else if (reason !== 'token_expired') {
              this.showToast('Error al forzar bajada de Drive: ' + reason, 'error', 4500);
            }
          }
        },

        disconnectGoogleDrive() {
          gdriveAccessToken = null;
          gdriveTokenExpiry = 0;
          gdriveUserEmail = null;
          gdriveFileId = null;
          localStorage.removeItem('gdrive_access_token');
          localStorage.removeItem('gdrive_token_expiry');
          localStorage.removeItem('gdrive_user_email');
          localStorage.removeItem('gdrive_file_id');
          updateGdriveUI();
          this.showToast('Sesión de Google Drive cerrada.', 'info');
        },

        async refreshAppAndSync() {
          const icon = document.getElementById('headerSyncRefreshIcon');
          if (icon) icon.classList.add('rotate-180');
          this.showToast('Sincronizando con Drive y comprobando versión...', 'info', 2000);

          // 1. Comprobar actualización de Service Worker (código de la app)
          if ('serviceWorker' in navigator) {
            try {
              const reg = await navigator.serviceWorker.getRegistration();
              if (reg) {
                await reg.update();
                if (reg.waiting) {
                  const banner = document.getElementById('pwaUpdateBanner');
                  if (banner) banner.classList.remove('hidden');
                  this.showToast('¡Nueva versión del Centro de Control lista!', 'blue', 4000);
                }
              }
            } catch (swErr) {
              console.log('No se pudo verificar actualización de Service Worker:', swErr);
            }
          }

          // 2. Sincronizar con Google Drive
          if (!gdriveUserEmail) {
            // Si no está conectado, pedir vincular de inmediato
            const connect = await this.showConfirm({
              title: 'Conectar con Google Drive',
              message: 'Para sincronizar tu móvil, tableta y ordenador automáticamente en la nube, necesitas vincular tu cuenta de Google.\n\n¿Deseas iniciar sesión con Google ahora?',
              confirmText: 'Iniciar Sesión',
              cancelText: 'Cancelar',
              isDanger: false
            });
            if (connect) this.connectGoogleDrive(true);
            if (icon) icon.classList.remove('rotate-180');
            return;
          }

          // Si el token ha expirado, solicitar renovación interactiva
          if (typeof isGdriveConnected === 'function' && !isGdriveConnected()) {
            this.showToast('Renovando sesión de Google Drive...', 'info', 2000);
            const token = await ensureGdriveToken(true);
            if (!token) {
              this.showToast('Sesión de Google no renovada. Pulsa Sincronizar para volver a intentar.', 'warning', 3500);
              if (icon) icon.classList.remove('rotate-180');
              return;
            }
          }

          try {
            const res = await syncGdriveCloud(true);
            if (res && res.success) {
              if (res.action === 'downloaded') {
                this.showToast('¡Actualizado con los cambios más recientes de Google Drive!', 'success', 3000);
              } else if (res.action === 'uploaded') {
                this.showToast('¡Cambios locales sincronizados con Google Drive!', 'success', 3000);
              } else if (res.action === 'conflict') {
                // Ya se abrió el modal de conflicto
              } else {
                this.showToast('Centro de Control sincronizado y al día.', 'success', 2500);
              }
            } else {
              const reason = res ? res.reason : 'error';
              if (reason === 'token_expired') {
                this.showToast('Sesión expirada. Intentando reconectar...', 'warning', 2500);
                this.connectGoogleDrive(false);
              } else {
                this.showToast('No se pudo completar la sincronización (' + reason + ').', 'error', 3500);
              }
            }
          } catch (gErr) {
            console.warn('Error sincronizando con Drive:', gErr);
            this.showToast('Error de comunicación con Google Drive.', 'error', 3500);
          }

          setTimeout(() => {
            if (icon) icon.classList.remove('rotate-180');
          }, 600);
        },
                applyPwaUpdate() {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(registrations => {
              for (let reg of registrations) {
                if (reg.waiting) {
                  reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                }
              }
            });
          }
          // Limpiar caché de navegador y recargar
          if ('caches' in window) {
            caches.keys().then(keys => {
              keys.forEach(k => caches.delete(k));
              window.location.reload(true);
            }).catch(() => {
              window.location.reload(true);
            });
          } else {
            window.location.reload(true);
          }
        },
        openModal(id) {
          const el = document.getElementById(id);
          if (el) el.classList.remove('hidden');
        },
        closeModal(id) {
          const el = document.getElementById(id);
          if (el) el.classList.add('hidden');
          if (id === 'modalMuscleInspector') {
            state.ui.selectedMuscle = null;
            const container = document.getElementById('anatomySvgContainer');
            if (container) container.innerHTML = renderSvgAnatomy();
          } else if (id === 'modalQuickTask') {
            this.syncDockActivePills();
          } else if (id === 'modalCustomRun' && this._returnToDailyReviewAfterCustomRun) {
            this._returnToDailyReviewAfterCustomRun = false;
            setTimeout(() => this.openDailyReviewModal(), 40);
          }
        },

        // METAS DE AHORRO INDIVIDUALES
        openAddSavingsGoalModal() {
          const tInp = document.getElementById('newGoalTitleInput');
          const tgInp = document.getElementById('newGoalTargetInput');
          const initInp = document.getElementById('newGoalInitialInput');
          if (tInp) tInp.value = '';
          if (tgInp) tgInp.value = '';
          if (initInp) initInp.value = '0';
          this.openModal('modalAddSavingsGoal');
          setTimeout(() => tInp && tInp.focus(), 60);
        },

        saveNewSavingsGoal() {
          const title = (document.getElementById('newGoalTitleInput')?.value || '').trim();
          const target = parseFloat(document.getElementById('newGoalTargetInput')?.value || '0');
          const initial = parseFloat(document.getElementById('newGoalInitialInput')?.value || '0');

          if (!title) return this.showToast('Por favor escribe un nombre para la meta.', 'error');
          if (isNaN(target) || target <= 0) return this.showToast('Introduce un importe objetivo mayor que 0 €.', 'error');

          pushUndo('Crear meta de ahorro');
          if (!Array.isArray(state.savingsGoals)) state.savingsGoals = [];
          state.savingsGoals.push({
            id: 'goal_' + Date.now(),
            title,
            target,
            saved: Math.max(0, isNaN(initial) ? 0 : initial),
            createdAt: new Date().toISOString()
          });

          this.closeModal('modalAddSavingsGoal');
          this.showToast(`¡Meta "${title}" creada con éxito!`, 'success');
          renderTab3();
          saveState();
        },

        openContributeSavingsGoalModal(id) {
          const goal = (state.savingsGoals || []).find(g => g.id === id);
          if (!goal) return;
          this.activeContributingGoalId = id;

          const titleEl = document.getElementById('contributeGoalName');
          const savedEl = document.getElementById('contributeGoalCurrentSaved');
          const piggyAvailEl = document.getElementById('contributeGoalPiggyAvail');
          const srcSel = document.getElementById('contributeGoalSourceSelect');
          const amtInp = document.getElementById('contributeGoalAmountInput');

          const freeBal = Number(state.piggyBank?.balance) || 0;
          if (titleEl) titleEl.textContent = goal.title;
          if (savedEl) savedEl.textContent = `${Number(goal.saved || 0).toFixed(2)} € (de ${Number(goal.target || 0).toFixed(2)} €)`;
          if (piggyAvailEl) piggyAvailEl.textContent = `${freeBal.toFixed(2)} €`;
          if (srcSel) srcSel.value = freeBal > 0 ? 'piggy' : 'external';
          if (amtInp) amtInp.value = '';

          this.openModal('modalContributeSavingsGoal');
          setTimeout(() => amtInp && amtInp.focus(), 60);
        },

        confirmContributeSavingsGoal() {
          const id = this.activeContributingGoalId;
          const goal = (state.savingsGoals || []).find(g => g.id === id);
          if (!goal) return;

          const amt = parseFloat(document.getElementById('contributeGoalAmountInput')?.value || '0');
          const source = document.getElementById('contributeGoalSourceSelect')?.value || 'external';
          if (isNaN(amt) || amt === 0) return this.showToast('Introduce un importe diferente de 0.', 'error');

          const curGoal = Number(goal.saved) || 0;
          const curPiggy = Number(state.piggyBank?.balance) || 0;

          if (amt < 0 && Math.abs(amt) > curGoal) {
            return this.showToast(`Solo tienes ${curGoal.toFixed(2)} € ahorrados en "${goal.title}".`, 'error');
          }
          if (source === 'piggy' && amt > 0 && amt > curPiggy) {
            return this.showToast(`Saldo insuficiente en Hucha Libre (${curPiggy.toFixed(2)} €). Usa "Aporte directo" o ingresa primero en la Hucha.`, 'warning', 4000);
          }

          pushUndo('Movimiento en meta de ahorro');
          if (!Array.isArray(state.piggyBank.history)) state.piggyBank.history = [];
          goal.saved = Number(Math.max(0, curGoal + amt).toFixed(2));

          if (source === 'piggy') {
            const piggyDelta = Number((-amt).toFixed(2));
            state.piggyBank.balance = Number(Math.max(0, curPiggy + piggyDelta).toFixed(2));
            state.piggyBank.history.push({
              id: 'trf_' + Date.now(),
              date: new Date().toISOString(),
              type: amt > 0 ? 'transfer_to_goal' : 'transfer_from_goal',
              amount: piggyDelta,
              goalDelta: Number(amt.toFixed(2)),
              goalId: goal.id,
              goalTitle: goal.title,
              note: amt > 0 ? `Transferencia a ${goal.title}` : `Devuelto desde ${goal.title}`,
              balanceAfter: state.piggyBank.balance
            });
          } else {
            state.piggyBank.history.push({
              id: 'gdir_' + Date.now(),
              date: new Date().toISOString(),
              type: 'goal_direct',
              amount: 0,
              goalDelta: Number(amt.toFixed(2)),
              goalId: goal.id,
              goalTitle: goal.title,
              note: amt > 0 ? `Aporte directo a ${goal.title}` : `Retiro directo de ${goal.title}`,
              balanceAfter: curPiggy
            });
          }

          this.closeModal('modalContributeSavingsGoal');
          const msg = source === 'piggy'
            ? (amt > 0 ? `${amt.toFixed(2)} € transferidos de Hucha Libre → "${goal.title}".` : `${Math.abs(amt).toFixed(2)} € devueltos de "${goal.title}" → Hucha Libre.`)
            : (amt > 0 ? `+${amt.toFixed(2)} € aportados directamente a "${goal.title}".` : `${amt.toFixed(2)} € retirados de "${goal.title}".`);
          this.showToast(msg, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          renderTab3();
          saveState();
        },

        async deleteSavingsGoal(id) {
          const goal = (state.savingsGoals || []).find(g => g.id === id);
          if (!goal) return;

          const confirmed = await this.showConfirm({
            title: 'Eliminar Meta de Ahorro',
            message: `¿Deseas eliminar definitivamente la meta "${goal.title}"?`,
            confirmText: 'Eliminar Meta',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!confirmed) return;

          pushUndo('Eliminar meta de ahorro');
          state.savingsGoals = (state.savingsGoals || []).filter(g => g.id !== id);
          this.showToast(`Meta "${goal.title}" eliminada.`, 'info');
          renderTab3();
          saveState();
        },

        async setupFileAutoSave() {
          try {
            if (!('showSaveFilePicker' in window) && !('showOpenFilePicker' in window)) {
              return this.showToast('Navegador sin File System Access API. Se mantiene guardado en localStorage.', 'warning');
            }
            if (fileHandle) {
              const change = await this.showConfirm({
                title: 'Autoguardado en disco / Drive',
                message: 'El autoguardado ya está configurado en tu PC.\n\n¿Deseas vincular otro archivo o desactivarlo?',
                confirmText: 'Cambiar archivo',
                cancelText: 'Desactivar',
                isDanger: false
              });
              if (!change) {
                fileHandle = null;
                await clearStoredFileHandleFromDB();
                updateAutoSaveUI(false);
                this.showToast('Autoguardado en disco desactivado.', 'info');
                return;
              }
            }

            // Preguntar si desea seleccionar un archivo existente o crear uno nuevo
            const openExisting = await this.showConfirm({
              title: 'Vincular con Archivo de Drive / Disco',
              message: '¿Qué deseas hacer?\n\n• Seleccionar archivo existente: Carga y vincula un archivo previo de tu Drive (ideal para un nuevo dispositivo).\n• Crear nuevo archivo: Empieza un archivo nuevo y guarda el estado actual.',
              confirmText: 'Seleccionar Existente',
              cancelText: 'Crear Archivo Nuevo',
              isDanger: false
            });

            if (openExisting && ('showOpenFilePicker' in window)) {
              const [handle] = await window.showOpenFilePicker({
                types: [{ description: 'Archivo de Datos JSON', accept: { 'application/json': ['.json'] } }],
                multiple: false
              });
              if (!handle) return;
              fileHandle = handle;
              await storeFileHandleInDB(fileHandle);

              // Leer y restaurar los datos del archivo seleccionado
              try {
                const file = await fileHandle.getFile();
                const text = await file.text();
                if (text && text.trim()) {
                  pushUndo('Cargar datos de archivo vinculado');
                  state = sanitizeState(JSON.parse(text));
                  renderApp();
                  saveState(true);
                }
              } catch (_) {}

              updateAutoSaveUI(true);
              this.showToast('¡Archivo vinculado y datos cargados con éxito!', 'success');
            } else {
              fileHandle = await window.showSaveFilePicker({
                suggestedName: 'centro_control_datos.json',
                types: [{ description: 'Archivo de Datos JSON', accept: { 'application/json': ['.json'] } }]
              });
              await storeFileHandleInDB(fileHandle);
              await syncDiskFile();
              updateAutoSaveUI(true);
              this.showToast('¡Autoguardado continuo en PC / Drive activado y guardado!', 'success');
            }
          } catch (err) {
            if (err && err.name !== 'AbortError') {
              this.showToast('No se pudo activar el autoguardado en disco.', 'error');
            }
          }
        },

        async selectExistingAutoSaveFile() {
          try {
            if (!('showOpenFilePicker' in window)) {
              return this.showToast('Tu navegador no soporta selector de archivos con autoguardado continuo.', 'warning');
            }
            const [handle] = await window.showOpenFilePicker({
              types: [{ description: 'Archivo de Datos JSON', accept: { 'application/json': ['.json'] } }],
              multiple: false
            });
            if (!handle) return;
            fileHandle = handle;
            await storeFileHandleInDB(fileHandle);

            // Leer y cargar datos
            const file = await fileHandle.getFile();
            const text = await file.text();
            if (text && text.trim()) {
              pushUndo('Vincular archivo existente');
              state = sanitizeState(JSON.parse(text));
              renderApp();
              saveState(true);
            }

            updateAutoSaveUI(true);
            this.showToast('¡Archivo de Drive vinculado y cargado!', 'success');
          } catch (err) {
            if (err && err.name !== 'AbortError') {
              this.showToast('No se pudo seleccionar el archivo.', 'error');
            }
          }
        },

        async resumeAutoSavePermission() {
          if (gdriveUserEmail) {
            return this.syncGoogleDriveNow();
          }
          const hasFSA = ('showSaveFilePicker' in window) || ('showOpenFilePicker' in window);
          const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
          if (!hasFSA || isMobileDevice) {
            return this.connectGoogleDrive();
          }
          if (!fileHandle) {
            const stored = await getStoredFileHandleFromDB();
            if (stored) fileHandle = stored;
          }
          if (!fileHandle) return this.setupFileAutoSave();
          try {
            const perm = await fileHandle.requestPermission({ mode: 'readwrite' });
            if (perm === 'granted') {
              updateAutoSaveUI(true);
              await syncDiskFile();
              this.showToast('Â¡Permiso concedido! Autoguardado en disco activo.', 'success');
            } else {
              this.showToast('Permiso no concedido para escribir en el archivo.', 'warning');
            }
          } catch (_) {
            this.setupFileAutoSave();
          }
        },


        async unbindLocalFile() {
          const conf = await this.showConfirm({
            title: 'Desvincular Archivo Local',
            message: '¿Deseas desvincular el archivo local de este dispositivo?\n\nEsto detendrá las peticiones de permiso al guardar y no afectará tus datos ni a Google Drive.',
            confirmText: 'Desvincular',
            cancelText: 'Cancelar',
            isDanger: false
          });
          if (!conf) return;
          fileHandle = null;
          await clearStoredFileHandleFromDB();
          updateAutoSaveUI(false);
          this.showToast('Archivo local desvinculado con éxito.', 'info');
        },
        openShortcutsModal() {
          const m = document.getElementById('modalShortcuts');
          if (m) m.classList.remove('hidden');
          const wsList = document.getElementById('modalShortcutsWorkspacesList');
          if (wsList && window.WorkspacesManager) {
            const workspaces = window.WorkspacesManager.getWorkspaces();
            wsList.innerHTML = workspaces.map((ws, idx) => `
              <div class="flex items-center justify-between py-1 border-b border-stone-200/50 dark:border-slate-800/50">
                <span class="text-stone-700 dark:text-slate-300 truncate max-w-[200px] font-medium flex items-center gap-1.5">
                  <span class="w-3.5 h-3.5 text-theme-main">${ws.iconSvg || ''}</span>
                  <span>${ws.name}</span>
                </span>
                <kbd class="kbd px-1.5 py-0.5 rounded font-mono text-[10px] font-bold">${idx + 1}</kbd>
              </div>
            `).join('');
          }
        },
        downloadBackupJson() {
          const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `centro_control_backup_S${state.currentWeek}.json`;
          a.click();
          URL.revokeObjectURL(url);
          this.showToast('Copia de seguridad JSON descargada.', 'success');
        },
        importBackupJson(event) {
          const file = event.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (e) => {
            try {
              pushUndo('Restaurar respaldo JSON');
              state = sanitizeState(JSON.parse(e.target.result));
              renderApp();
              saveState();
              app.closeModal('backupModal');
              app.showToast('¡Copia de seguridad restaurada correctamente!', 'success');
            } catch (_) { app.showToast('Archivo JSON inválido.', 'error'); }
          };
          reader.readAsText(file);
        },
        copyStateToClipboard() {
          navigator.clipboard.writeText(JSON.stringify(state))
            .then(() => this.showToast('¡Datos copiados al portapapeles!', 'success'))
            .catch(() => this.showToast('No se pudo acceder al portapapeles.', 'error'));
        },
        async pasteStateFromClipboard() {
          try {
            const txt = await navigator.clipboard.readText();
            if (txt && txt.trim().startsWith('{')) {
              pushUndo('Restaurar datos desde portapapeles');
              state = sanitizeState(JSON.parse(txt));
              renderApp();
              saveState();
              app.closeModal('backupModal');
              this.showToast('¡Datos restaurados desde el portapapeles!', 'success');
              return;
            }
          } catch (_) {}

          const raw = await this.showPrompt({
            title: 'Pegar copia de seguridad JSON',
            message: 'Pega aquí el código JSON para restaurar tus datos:',
            placeholder: '{"weeks": ...}'
          });
          if (raw) {
            try {
              pushUndo('Restaurar datos desde JSON');
              state = sanitizeState(JSON.parse(raw));
              renderApp();
              saveState();
              app.closeModal('backupModal');
              this.showToast('¡Datos restaurados con éxito!', 'success');
            } catch (_) {
              this.showToast('Formato JSON inválido.', 'error');
            }
          }
        },

        async factoryReset() {
          const confirm1 = await this.showConfirm({
            title: 'Restablecer Centro de Control',
            message: '¿Estás completamente seguro de que deseas restablecer TODOS los datos a estado de fábrica?\n\nEsta acción borrará todas tus semanas, gastos, hucha y listas para empezar de cero.',
            confirmText: 'Continuar',
            isDanger: true
          });
          if (!confirm1) return;

          const confirm2 = await this.showPrompt({
            title: 'Confirmación Definitiva',
            message: 'Para confirmar el reinicio completo, escribe la palabra "BORRAR":',
            placeholder: 'BORRAR'
          });
          if (confirm2 !== 'BORRAR') return this.showToast('Reinicio cancelado.', 'info');

          pushUndo('Reinicio a estado de fábrica');
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem('centro_onboarding_shown');
          state = sanitizeState({});
          if (window.WorkspacesManager && typeof window.WorkspacesManager.ensureViews === 'function') {
            window.WorkspacesManager.ensureViews();
          }
          renderApp();
          if (typeof this.renderViewSwitcherUI === 'function') this.renderViewSwitcherUI();
          this.applyUiPreferences();
          saveState();
          app.closeModal('backupModal');
          this.showToast('¡Aplicación reiniciada a valores de fábrica!', 'success');
          setTimeout(() => {
            if (typeof this.openWelcomeIntroModal === 'function') this.openWelcomeIntroModal();
          }, 180);
        },

        triggerUndo() {
          if (undoStack.length === 0) {
            if (lastDeletedItem) {
              if (lastDeletedItem.type === 'expense') getActiveWeek().expenses.push(lastDeletedItem.item);
              else if (lastDeletedItem.type === 'list') state.lists[lastDeletedItem.cat].push(lastDeletedItem.item);
              lastDeletedItem = null;
              document.getElementById('undoToast').classList.add('hidden');
              renderApp();
              saveState();
              this.showToast('Elemento restaurado', 'info');
              return;
            }
            this.showToast('No hay acciones recientes para deshacer.', 'info');
            return;
          }
          const { actionName, snapshot } = undoStack.pop();
          state = sanitizeState(snapshot);
          renderApp();
          if (window.WorkspacesManager) window.WorkspacesManager.mountActiveWorkspace();
          if (typeof app.applyGridLayout === 'function') app.applyGridLayout();
          renderListsTree();
          saveState();
          const undoToastEl = document.getElementById('undoToast');
          if (undoToastEl) undoToastEl.classList.add('hidden');
          this.showToast(`Deshecho: ${actionName}`, 'info');
        },

        // --- CONFLICTO DE GOOGLE DRIVE (COMPARADOR COMPACTO POR CAMPO) ---
        _activeMergeResult: null,
        _syncConflictChoices: {},

        showSyncConflictModal(cloudJson, mergeResArg = null) {
          // Asegurar que la ventana de Copias queda oculta y el conflicto se ve al frente
          const backupModal = document.getElementById('backupModal');
          if (backupModal) backupModal.classList.add('hidden');

          const localTimeEl = document.getElementById('conflictLocalTime');
          const localWeeksEl = document.getElementById('conflictLocalWeeks');
          const cloudTimeEl = document.getElementById('conflictCloudTime');
          const cloudWeeksEl = document.getElementById('conflictCloudWeeks');
          const subtitleEl = document.getElementById('conflictSummarySubtitle');
          const badgeEl = document.getElementById('conflictDiffCountBadge');
          const listEl = document.getElementById('conflictDiffsList');

          const lDate = state.updatedAt ? new Date(state.updatedAt).toLocaleString() : 'Reciente';
          const cDate = cloudJson && cloudJson.updatedAt ? new Date(cloudJson.updatedAt).toLocaleString() : 'Reciente';
          const getWeeksArray = (wks) => !wks ? [] : (Array.isArray(wks) ? wks : Object.values(wks));
          const localWeeksArr = getWeeksArray(state.weeks);
          const cloudWeeksArr = getWeeksArray(cloudJson ? cloudJson.weeks : null);

          if (localTimeEl) localTimeEl.textContent = lDate;
          if (localWeeksEl) localWeeksEl.textContent = `${localWeeksArr.length} semanas`;
          if (cloudTimeEl) cloudTimeEl.textContent = cDate;
          if (cloudWeeksEl) cloudWeeksEl.textContent = `${cloudWeeksArr.length} semanas`;

          const mergeRes = mergeResArg
            || (window.getPendingCloudMergeResult ? window.getPendingCloudMergeResult() : null)
            || (window.mergeStatesByField ? window.mergeStatesByField(state, cloudJson) : { mergedState: state, collisions: [], autoFilledCount: 0, localContributedCount: 0 });

          this._activeMergeResult = mergeRes;
          this._syncConflictChoices = {};
          const collisions = Array.isArray(mergeRes.collisions) ? mergeRes.collisions : [];
          collisions.forEach(c => { this._syncConflictChoices[c.id] = 'local'; });

          if (subtitleEl) {
            if (mergeRes.autoFilledCount > 0 || mergeRes.localContributedCount > 0) {
              subtitleEl.textContent = `Vacíos se completan solos (+${mergeRes.autoFilledCount} nube, +${mergeRes.localContributedCount} local). Elige valor donde difieren:`;
            } else {
              subtitleEl.textContent = 'Elige en cada fila si conservas el dato Local o el de Drive:';
            }
          }

          if (badgeEl) {
            badgeEl.textContent = collisions.length === 1 ? '1 conflicto' : `${collisions.length} conflictos`;
            badgeEl.className = collisions.length === 0
              ? 'text-[9.5px] font-mono px-2 py-0.5 rounded-full font-bold bg-theme-soft text-theme-main border border-theme/30'
              : 'text-[9.5px] font-mono px-2 py-0.5 rounded-full font-bold bg-theme-accent-soft text-theme-accent border border-theme-accent/30';
          }

          if (listEl) {
            if (collisions.length === 0) {
              listEl.innerHTML = `
                <div class="p-3 rounded-xl border text-center subpanel-bg space-y-1">
                  <div class="text-theme-positive font-bold text-xs">Sin conflictos reales entre campos</div>
                  <div class="text-[10.5px] text-stone-500 dark:text-slate-400">Pulsa <strong>Aplicar selección</strong> para combinar los datos nuevos de ambos dispositivos.</div>
                </div>
              `;
            } else {
              // Agrupar por día/semana en orden de aparición
              const groups = new Map();
              collisions.forEach(col => {
                const g = col.groupLabel || 'General';
                if (!groups.has(g)) groups.set(g, []);
                groups.get(g).push(col);
              });

              listEl.innerHTML = Array.from(groups.entries()).map(([groupName, rows]) => `
                <div class="rounded-xl border subpanel-bg overflow-hidden">
                  <div class="px-2.5 py-1.5 border-b border-stone-200/70 dark:border-slate-800/80 flex items-center justify-between text-[10.5px] font-bold text-stone-700 dark:text-slate-200">
                    <span class="truncate">${escapeHtml(groupName)}</span>
                    <span class="text-[9.5px] font-mono text-stone-400 shrink-0">${rows.length} ${rows.length === 1 ? 'dato' : 'datos'}</span>
                  </div>
                  <div class="divide-y divide-stone-200/50 dark:divide-slate-800/60">
                    ${rows.map(col => `
                      <div class="px-2.5 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-[11px]">
                        <span class="font-semibold text-stone-800 dark:text-slate-200 truncate min-w-[110px]">${escapeHtml(col.concept)}</span>
                        <div class="grid grid-cols-2 gap-1.5 w-full sm:w-auto sm:min-w-[260px]">
                          <button type="button" data-conflict-id="${escapeHtml(col.id)}" data-side="local" onclick="app.setConflictRowChoice('${escapeHtml(col.id)}', 'local')" class="px-2 py-1 rounded-lg border text-left truncate transition cursor-pointer font-mono text-[10px]" title="Conservar Local: ${escapeHtml(col.localText)}">
                            <span class="opacity-70 font-sans">Local:</span> ${escapeHtml(col.localText)}
                          </button>
                          <button type="button" data-conflict-id="${escapeHtml(col.id)}" data-side="cloud" onclick="app.setConflictRowChoice('${escapeHtml(col.id)}', 'cloud')" class="px-2 py-1 rounded-lg border text-left truncate transition cursor-pointer font-mono text-[10px]" title="Usar Drive: ${escapeHtml(col.cloudText)}">
                            <span class="opacity-70 font-sans">Drive:</span> ${escapeHtml(col.cloudText)}
                          </button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              `).join('');
            }
          }

          this.renderSyncConflictChoiceStyles();

          const compView = document.getElementById('conflictComparisonMainView');
          const mergeView = document.getElementById('conflictMergePreviewView');
          const mainActs = document.getElementById('conflictMainActions');
          const mergeActs = document.getElementById('conflictMergeActions');
          if (compView) compView.classList.remove('hidden');
          if (mergeView) mergeView.classList.add('hidden');
          if (mainActs) mainActs.classList.remove('hidden');
          if (mergeActs) mergeActs.classList.add('hidden');

          this.openModal('modalSyncConflict');
        },

        setConflictRowChoice(colId, side) {
          this._syncConflictChoices[colId] = side === 'cloud' ? 'cloud' : 'local';
          this.renderSyncConflictChoiceStyles();
        },

        selectAllConflictChoices(side) {
          const val = side === 'cloud' ? 'cloud' : 'local';
          const cols = this._activeMergeResult && Array.isArray(this._activeMergeResult.collisions) ? this._activeMergeResult.collisions : [];
          cols.forEach(col => { this._syncConflictChoices[col.id] = val; });
          this.renderSyncConflictChoiceStyles();
        },

        renderSyncConflictChoiceStyles() {
          document.querySelectorAll('#conflictDiffsList button[data-conflict-id][data-side]').forEach(btn => {
            const id = btn.getAttribute('data-conflict-id');
            const side = btn.getAttribute('data-side');
            const selectedSide = this._syncConflictChoices[id] || 'local';
            const isSel = side === selectedSide;
            if (isSel) {
              btn.className = side === 'cloud'
                ? 'px-2 py-1 rounded-lg border border-theme-accent bg-theme-accent text-white font-bold text-left truncate transition cursor-pointer font-mono text-[10px] shadow-2xs'
                : 'px-2 py-1 rounded-lg border border-theme-main bg-theme-main text-white font-bold text-left truncate transition cursor-pointer font-mono text-[10px] shadow-2xs';
            } else {
              btn.className = 'px-2 py-1 rounded-lg border border-stone-300/60 dark:border-slate-700/60 subpanel-bg text-stone-600 dark:text-slate-300 opacity-75 hover:opacity-100 text-left truncate transition cursor-pointer font-mono text-[10px]';
            }
          });
        },

        async resolveSyncConflict(action) {
          if (window.resetGdriveSyncLock) window.resetGdriveSyncLock();
          this.closeModal('modalSyncConflict');
          const conflictModal = document.getElementById('modalSyncConflict');
          if (conflictModal) conflictModal.classList.add('hidden');

          if (action === 'apply_choices' || action === 'merge') {
            const mergeRes = this._activeMergeResult
              || (window.getPendingCloudMergeResult ? window.getPendingCloudMergeResult() : null)
              || (window.mergeStatesByField && (window.getPendingCloudConflictJson && window.getPendingCloudConflictJson())
                ? window.mergeStatesByField(state, window.getPendingCloudConflictJson())
                : null);

            if (!mergeRes) {
              return this.showToast('No se encontró comparación activa para combinar.', 'error');
            }

            pushUndo('Combinar cambios con Drive');
            try {
              localStorage.setItem('centro_control_pre_sync_backup', JSON.stringify(state));
            } catch (_) {}

            const nextState = window.applyMergeDecisions
              ? window.applyMergeDecisions(mergeRes, this._syncConflictChoices)
              : sanitizeState(mergeRes.mergedState);

            const myDevId = (window.getLocalDeviceId) ? window.getLocalDeviceId() : ((typeof getLocalDeviceId === 'function') ? getLocalDeviceId() : (state.deviceId || 'dev_local'));
            state = sanitizeState(nextState);
            state.deviceId = myDevId;
            state.updatedAt = Date.now();

            if (window.clearPendingCloudConflictJson) window.clearPendingCloudConflictJson();
            this._activeMergeResult = null;

            if (window.WorkspacesManager) {
              try {
                if (window.WorkspacesManager.ensureViews) window.WorkspacesManager.ensureViews();
                if (window.WorkspacesManager.ensureWorkspaces) window.WorkspacesManager.ensureWorkspaces();
                if (window.WorkspacesManager.mountActiveWorkspace) window.WorkspacesManager.mountActiveWorkspace();
              } catch (_) {}
            }
            if (typeof this.renderViewSwitcherUI === 'function') this.renderViewSwitcherUI();
            renderApp();
            saveState();

            const syncFn = (typeof syncGdriveCloud === 'function') ? syncGdriveCloud : window.syncGdriveCloud;
            if (syncFn) {
              const res = await syncFn(false, true, false);
              if (res && res.success) {
                if (window.saveLastSyncSnapshot) window.saveLastSyncSnapshot(state);
                this.showToast('Cambios combinados y sincronizados con Google Drive.', 'success');
              } else {
                this.showToast('Cambios combinados localmente. Reintenta subir a Drive.', 'warning');
              }
            }
            return;
          }

          if (action === 'upload') {
            if (window.clearPendingCloudConflictJson) window.clearPendingCloudConflictJson();
            this._activeMergeResult = null;
            this.showToast('Subiendo cambios locales a Google Drive...', 'info');
            const syncFn = (typeof syncGdriveCloud === 'function') ? syncGdriveCloud : window.syncGdriveCloud;
            const res = syncFn ? await syncFn(false, true, false) : null;
            if (res && res.success) {
              if (window.saveLastSyncSnapshot) window.saveLastSyncSnapshot(state);
              this.showToast('Versión local subida a Drive con éxito.', 'success');
            } else {
              this.showToast('Error subiendo a Drive: ' + (res ? res.reason : 'desconocido'), 'error');
            }
          } else if (action === 'download') {
            this.showToast('Cargando versión de Google Drive...', 'info');
            const cloudData = window.getPendingCloudConflictJson ? window.getPendingCloudConflictJson() : (typeof pendingCloudConflictJson !== 'undefined' ? pendingCloudConflictJson : null);
            this._activeMergeResult = null;
            if (cloudData) {
              const myDevId = (window.getLocalDeviceId) ? window.getLocalDeviceId() : ((typeof getLocalDeviceId === 'function') ? getLocalDeviceId() : (state.deviceId || 'dev_local'));
              const fn = window.applyCloudDownload || (typeof applyCloudDownload === 'function' ? applyCloudDownload : null);
              if (fn) {
                fn(cloudData, Number(cloudData.updatedAt) || Date.now(), myDevId, false, true);
              }
              if (window.WorkspacesManager && window.WorkspacesManager.mountActiveWorkspace) {
                try { window.WorkspacesManager.mountActiveWorkspace(); } catch (_) {}
              }
              if (typeof this.renderViewSwitcherUI === 'function') this.renderViewSwitcherUI();
              if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
                try { window.renderApp(); } catch (_) {}
              }
              this.showToast('Versión de Google Drive cargada correctamente.', 'success');
            } else {
              const syncFn = window.syncGdriveCloud || (typeof syncGdriveCloud === 'function' ? syncGdriveCloud : null);
              const res = syncFn ? await syncFn(true, false, true) : null;
              if (res && res.success) {
                if (window.WorkspacesManager && window.WorkspacesManager.mountActiveWorkspace) {
                  try { window.WorkspacesManager.mountActiveWorkspace(); } catch (_) {}
                }
                if (typeof this.renderViewSwitcherUI === 'function') this.renderViewSwitcherUI();
                if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
                  try { window.renderApp(); } catch (_) {}
                }
                this.showToast('Versión de Google Drive cargada correctamente.', 'success');
              } else {
                this.showToast('Error cargando versión de Drive: ' + (res ? res.reason : 'desconocido'), 'error');
              }
            }
          }
        },

        // --- RESUMEN Y VISTA PREVIA DE FUSIÓN DE DRIVE ---
        previewMergeResult() {
          const conflictData = window.getPendingCloudConflictJson ? window.getPendingCloudConflictJson() : (typeof pendingCloudConflictJson !== 'undefined' ? pendingCloudConflictJson : null);
          if (!conflictData) return;

          const getWeeksArray = (wks) => !wks ? [] : (Array.isArray(wks) ? wks : Object.values(wks));
          const cloudWeeks = getWeeksArray(conflictData.weeks);
          const localWeeks = getWeeksArray(state.weeks);
          const mergedMap = new Map();

          localWeeks.forEach(w => {
            if (w && w.weekNum !== undefined) mergedMap.set(w.weekNum, { week: w, source: 'local', reason: 'Semana en este equipo' });
          });

          cloudWeeks.forEach(cw => {
            if (!cw || cw.weekNum === undefined) return;
            if (!mergedMap.has(cw.weekNum)) {
              mergedMap.set(cw.weekNum, { week: cw, source: 'cloud', reason: 'Nueva (solo en Drive)' });
            } else {
              const current = mergedMap.get(cw.weekNum);
              const lw = current.week;
              const cTime = cw.closedAt ? new Date(cw.closedAt).getTime() : 0;
              const lTime = lw.closedAt ? new Date(lw.closedAt).getTime() : 0;
              if (cTime > lTime) {
                mergedMap.set(cw.weekNum, { week: cw, source: 'cloud', reason: 'Versión de Drive más reciente / cerrada' });
              } else {
                current.reason = 'Combinada por campo';
              }
            }
          });

          const sortedWeeks = Array.from(mergedMap.entries()).sort((a, b) => a[0] - b[0]);
          let countLocal = 0;
          let countCloud = 0;

          const listEl = document.getElementById('conflictMergeWeeksList');
          if (listEl) {
            listEl.innerHTML = sortedWeeks.map(([wNum, info]) => {
              const isCloud = info.source === 'cloud';
              if (isCloud) countCloud++; else countLocal++;
              const isClosed = !!(info.week && info.week.isClosed);

              return `
                <div class="p-2 rounded-xl border subpanel-bg flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="font-bold text-xs ${isCloud ? 'text-theme-accent' : 'text-theme-main'} shrink-0">Semana #${wNum}</span>
                    <span class="text-[9px] px-1.5 py-0.2 rounded font-mono ${isClosed ? 'bg-theme-positive-soft text-theme-positive border border-theme-positive/30' : 'subpanel-bg border text-stone-600 dark:text-slate-300'} shrink-0">${isClosed ? 'Cerrada' : 'Abierta'}</span>
                    <span class="text-[10px] text-stone-500 dark:text-slate-400 truncate">${info.reason}</span>
                  </div>
                  <div class="shrink-0">
                    <span class="text-[9.5px] px-2 py-0.5 rounded-full font-bold ${isCloud ? 'bg-theme-accent-soft text-theme-accent border border-theme-accent/30' : 'bg-theme-soft text-theme-main border border-theme-main/30'}">
                      ${isCloud ? 'Origen: Drive' : 'Origen: Local'}
                    </span>
                  </div>
                </div>
              `;
            }).join('');
          }

          const badgeEl = document.getElementById('conflictMergeTotalBadge');
          if (badgeEl) badgeEl.textContent = `${sortedWeeks.length} semanas (${countLocal} locales, ${countCloud} de nube)`;

          const compView = document.getElementById('conflictComparisonMainView');
          const mergeView = document.getElementById('conflictMergePreviewView');
          const mainActs = document.getElementById('conflictMainActions');
          const mergeActs = document.getElementById('conflictMergeActions');
          if (compView) compView.classList.add('hidden');
          if (mergeView) mergeView.classList.remove('hidden');
          if (mainActs) mainActs.classList.add('hidden');
          if (mergeActs) mergeActs.classList.remove('hidden');
        },

        cancelMergePreview() {
          const compView = document.getElementById('conflictComparisonMainView');
          const mergeView = document.getElementById('conflictMergePreviewView');
          const mainActs = document.getElementById('conflictMainActions');
          const mergeActs = document.getElementById('conflictMergeActions');
          if (compView) compView.classList.remove('hidden');
          if (mergeView) mergeView.classList.add('hidden');
          if (mainActs) mainActs.classList.remove('hidden');
          if (mergeActs) mergeActs.classList.add('hidden');
        },

        async confirmMergeResult() {
          await this.resolveSyncConflict('apply_choices');
        },
        toggleModule(moduleKey) {
          pushUndo('Alternar módulo nativo');
          if (!state.enabledModules) {
            state.enabledModules = { gym: true, run: true, study: true, academic: true, nutri: true, budget: true };
          }
          const nextVal = !state.enabledModules[moduleKey];
          state.enabledModules[moduleKey] = nextVal;

          // Impactar también en la semana activa actual para reflejo inmediato en el presente
          const curWk = state.weeks[state.currentWeek];
          if (curWk) {
            if (!curWk.enabledModules || typeof curWk.enabledModules !== 'object') {
              curWk.enabledModules = Object.assign({}, state.enabledModules);
            }
            curWk.enabledModules[moduleKey] = nextVal;
          }

          // Si el usuario está viendo otra semana futura abierta, actualizarla también
          const viewWk = state.weeks[state.viewingWeek];
          if (viewWk && viewWk !== curWk && !viewWk.isClosed && viewWk.weekNum > state.currentWeek) {
            if (!viewWk.enabledModules || typeof viewWk.enabledModules !== 'object') {
              viewWk.enabledModules = Object.assign({}, state.enabledModules);
            }
            viewWk.enabledModules[moduleKey] = nextVal;
          }

          renderTab2();
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.showToast(`Módulo ${nextVal ? 'activado' : 'pausado'}.`, 'info');
        },

        async deleteBaseModule(moduleKey, moduleLabel) {
          const confirmed = await this.showConfirm({
            title: 'Quitar Módulo Base',
            message: `¿Deseas quitar el módulo "${moduleLabel}" de la plantilla?\n\nSe pausará y no contará en los KPIs de la semana activa. Siempre podrás restaurarlo cuando quieras.`,
            confirmText: 'Quitar Módulo',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!confirmed) return;

          pushUndo(`Quitar módulo base ${moduleLabel}`);
          if (!Array.isArray(state.deletedBaseModules)) state.deletedBaseModules = [];
          if (!state.deletedBaseModules.includes(moduleKey)) {
            state.deletedBaseModules.push(moduleKey);
          }

          if (state.enabledModules) state.enabledModules[moduleKey] = false;
          const curWk = state.weeks[state.currentWeek];
          if (curWk && curWk.enabledModules) curWk.enabledModules[moduleKey] = false;

          renderTab2();
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.showToast(`Módulo "${moduleLabel}" quitado de la plantilla.`, 'info');
        },

        restoreBaseModules() {
          pushUndo('Restaurar módulos base');
          state.deletedBaseModules = [];
          renderTab2();
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.showToast('Módulos base restaurados en la plantilla.', 'success');
        },

        manualQuickSave() {
          saveState();
          if (isGdriveConnected()) {
            this.showToast('Guardando en disco y sincronizando con Google Drive...', 'info', 1800);
            syncGdriveCloud(false, true, false).then(res => {
              if (res && res.success) {
                this.showToast('Datos guardados y subidos a Google Drive.', 'success', 2500);
              } else {
                this.showToast('Guardado local listo (revisa la sesión con Drive).', 'info', 2500);
              }
            });
          } else {
            this.showToast('Datos guardados localmente con éxito (Ctrl+S).', 'success', 2000);
          }
        },

        onHabitSlotsCountChange() {
          const slotsCountInput = document.getElementById('habitSlotsCount');
          const slotsCount = slotsCountInput ? (parseInt(slotsCountInput.value, 10) || 1) : 1;
          const useDailySlots = !!document.getElementById('habitUseDailySlots')?.checked;

          const dSlots = [];
          if (useDailySlots) {
            for (let d = 0; d < 7; d++) {
              const el = document.getElementById('habitDailySlot_' + d);
              if (el) dSlots.push(parseInt(el.value, 10) || 0);
            }
          }
          const maxSlots = Math.max(1, slotsCount, ...(dSlots.length ? dSlots : [1]));

          const modeLbl = document.getElementById('habitSlotsModeLabel');
          if (modeLbl) {
            modeLbl.textContent = maxSlots > 1 ? `Multi-bloques (${maxSlots} repeticiones/día)` : 'Check Tradicional (1 bloque)';
          }

          const container = document.getElementById('habitSlotsLabelsInputs');
          if (!container) return;

          const currentTyped = [];
          container.querySelectorAll('input.habit-slot-time-input').forEach((inp, idx) => {
            currentTyped[idx] = inp.value;
          });

          let html = '';
          for (let i = 0; i < maxSlots; i++) {
            const val = currentTyped[i] || '';
            html += `
              <div class="space-y-1">
                <label class="block text-[9.5px] font-mono font-bold text-stone-600 dark:text-slate-300">
                  ${maxSlots > 1 ? `Bloque ${i + 1}:` : 'Hora del Bloque:'}
                </label>
                <input type="time" id="habitSlotLabel_${i}" value="${val}" class="habit-slot-time-input w-full px-2.5 py-1.5 input-bg border rounded-xl font-mono text-center font-bold text-xs focus:border-theme outline-none" />
              </div>
            `;
          }
          container.innerHTML = html;
        },

        toggleHabitActiveDay(dIdx) {
          const inp = document.getElementById('habitActiveDaysInput');
          if (!inp) return;
          let days = [];
          try { days = JSON.parse(inp.value); } catch (_) { days = [0, 1, 2, 3, 4, 5, 6]; }
          if (days.includes(dIdx)) {
            if (days.length > 1) {
              days = days.filter(x => x !== dIdx);
            } else {
              this.showToast('Debe haber al menos 1 día activo.', 'warning');
              return;
            }
          } else {
            days.push(dIdx);
            days.sort((a, b) => a - b);
          }
          inp.value = JSON.stringify(days);

          const btn = document.getElementById('habitDayBtn_' + dIdx);
          if (btn) {
            const isActive = days.includes(dIdx);
            btn.className = 'flex-1 py-1 rounded-lg border font-mono font-bold text-[11px] text-center transition cursor-pointer ' + (isActive ? 'bg-theme-main text-white border-theme shadow-xs' : 'subpanel-bg text-stone-400 hover:border-theme');
          }

          const summaryEl = document.getElementById('habitActiveDaysSummary');
          if (summaryEl) {
            if (days.length === 7) summaryEl.textContent = 'Todos los días (7/7)';
            else if (days.length === 5 && !days.includes(5) && !days.includes(6)) summaryEl.textContent = 'Lunes a Viernes (5/7)';
            else if (days.length === 2 && days.includes(5) && days.includes(6)) summaryEl.textContent = 'Fines de semana (2/7)';
            else {
              const labels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
              summaryEl.textContent = days.map(d => labels[d]).join(', ') + ' (' + days.length + '/7)';
            }
          }

          const targetDaysInput = document.getElementById('habitTargetWeeklyDays');
          if (targetDaysInput) {
            targetDaysInput.value = days.length;
          }
        },

        toggleCustomHabitCheck(habitId, dayIdx, slotIdx = 0) {
          return this.toggleHabitSlotCheck(dayIdx, habitId, slotIdx);
        },

        toggleHabitSlotCheck(arg1, arg2, slotIdx = 0) {
          let dayIdx, habitId;
          if (typeof arg1 === 'number') {
            dayIdx = arg1;
            habitId = arg2;
          } else {
            habitId = arg1;
            dayIdx = Number(arg2);
          }
          slotIdx = Number(slotIdx) || 0;

          this.ensureEditableWeek();
          playTickSound();
          const w = getActiveWeek();
          if (!w.customHabitsData) w.customHabitsData = {};
          if (!w.customHabitsData[habitId]) w.customHabitsData[habitId] = [null, null, null, null, null, null, null];

          const h = (state.customHabits || []).find(x => x.id === habitId);
          const daySlotsCount = (h && h.dailySlots && Array.isArray(h.dailySlots) && h.dailySlots[dayIdx] !== undefined)
            ? Number(h.dailySlots[dayIdx])
            : (h && Number(h.slotsCount) > 1 ? Number(h.slotsCount) : 1);
          const slotsCount = Math.max(1, daySlotsCount);

          let cur = w.customHabitsData[habitId][dayIdx];
          if (slotsCount <= 1) {
            const isCurrentlyChecked = (cur === true || cur === 1 || cur === 'true' || (Array.isArray(cur) && cur[0]));
            w.customHabitsData[habitId][dayIdx] = isCurrentlyChecked ? null : true;
          } else {
            let slotsArr;
            if (Array.isArray(cur)) {
              slotsArr = [...cur];
            } else if (cur === true || cur === 1 || cur === 'true') {
              slotsArr = Array(slotsCount).fill(true);
            } else {
              slotsArr = Array(slotsCount).fill(false);
            }
            while (slotsArr.length < slotsCount) slotsArr.push(false);
            slotsArr[slotIdx] = !slotsArr[slotIdx];
            w.customHabitsData[habitId][dayIdx] = slotsArr;
          }

          pushUndo('Marcar bloque de hábito');
          renderDailyHabits();
          const todayIdx = (new Date().getDay() + 6) % 7;
          const m = calculateWeekMetrics(w);
          const streaks = calculateStreaks(w.weekNum);
          const isOverdue = isWeekOverdue(w.weekNum) && !w.isClosed;
          renderFullWeekTable(isOverdue ? -1 : todayIdx, m, streaks);
          renderHeaderAndKPIs();
          updateHeaderDailyProgress();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },

        openViewCustomizerModal() {
          this.openActiveAreasModal();
        },

        // ========================================================
        // VISTAS ("CARPETAS"), ÁREAS ACTIVAS, PALETA CTRL+K Y CIERRE DEL DÍA
        // ========================================================
        renderViewSwitcherUI() {
          const nameEl = document.getElementById('headerActiveViewName');
          const listEl = document.getElementById('viewSwitcherList');
          const wm = window.WorkspacesManager;
          if (!wm || !wm.getViewsList) return;
          const views = wm.getViewsList();
          const active = wm.getActiveView ? wm.getActiveView() : views[0];
          const activeId = active ? active.id : 'base';

          if (nameEl && active) {
            nameEl.textContent = active.name.split('·')[0].trim() || active.name;
            nameEl.title = active.name;
          }
          if (!listEl) return;

          listEl.innerHTML = views.map(v => {
            const isAct = v.id === activeId;
            const winCount = Array.isArray(v.workspaces) ? v.workspaces.length : 0;
            const hasSide = !!(v.globalSidebar && v.globalSidebar.isOpen);
            return `
              <button type="button" onclick="app.selectVistaFromPopover('${escapeHtml(v.id)}')" class="w-full px-2.5 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${isAct ? 'border-theme-main bg-theme-soft text-theme-main font-bold' : 'border-transparent hover:bg-theme-soft/50 text-stone-700 dark:text-slate-200 font-semibold'}">
                <div class="min-w-0">
                  <div class="text-xs truncate flex items-center gap-1.5">
                    <span>${escapeHtml(v.name)}</span>
                    ${hasSide ? '<span class="px-1 py-0.2 rounded text-[8.5px] font-mono subpanel-bg border border-theme/20 text-stone-500 dark:text-slate-400">Lateral</span>' : ''}
                  </div>
                  <div class="text-[9.5px] opacity-75 truncate">${escapeHtml(v.description || (winCount + ' ventanas'))}</div>
                </div>
                <span class="text-[9.5px] font-mono shrink-0 ${isAct ? 'text-theme-main font-bold' : 'opacity-65'}">${isAct ? 'Activa' : winCount + 'v'}</span>
              </button>
            `;
          }).join('');
        },

        _positionHeaderPopover(popEl, eventOrEl, alignRight = false) {
          if (!popEl) return;
          const anchor = eventOrEl && eventOrEl.currentTarget ? eventOrEl.currentTarget : eventOrEl;
          const rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { top: 64, bottom: 72, left: 16, right: window.innerWidth - 16 };
          popEl.classList.remove('hidden');
          const w = popEl.offsetWidth || 260;
          const maxLeft = Math.max(8, window.innerWidth - w - 12);
          let left = alignRight ? (rect.right - w) : rect.left;
          left = Math.max(8, Math.min(maxLeft, left));
          let top = rect.bottom + 8;
          if (top + (popEl.offsetHeight || 280) > window.innerHeight - 16) {
            top = Math.max(12, window.innerHeight - (popEl.offsetHeight || 280) - 16);
          }
          popEl.style.left = left + 'px';
          popEl.style.top = top + 'px';
        },

        openViewSwitcherPopover(e) {
          if (e) e.stopPropagation();
          this.closeHeaderUtilitiesPopover();
          this.closePalettePicker();
          const pop = document.getElementById('viewSwitcherPopover');
          if (!pop) return;
          const wasHidden = pop.classList.contains('hidden');
          if (!wasHidden) {
            pop.classList.add('hidden');
            return;
          }
          this.renderViewSwitcherUI();
          this._positionHeaderPopover(pop, e || document.getElementById('headerViewSwitcherBtn'), false);
        },

        closeViewSwitcherPopover() {
          const pop = document.getElementById('viewSwitcherPopover');
          if (pop) pop.classList.add('hidden');
        },

        selectVistaFromPopover(viewId) {
          this.closeViewSwitcherPopover();
          if (!state.ui) state.ui = {};
          state.ui.viewExplored = true;
          if (window.WorkspacesManager && window.WorkspacesManager.switchVista) {
            window.WorkspacesManager.switchVista(viewId);
            this.renderViewSwitcherUI();
          }
        },

        _buildViewWireframeSvg(vista) {
          const hasSidebar = !!(vista.globalSidebar && vista.globalSidebar.isOpen);
          const ws = (vista.workspaces && vista.workspaces[0]) || {};
          const count = Object.keys(ws.grid || {}).length;
          return `
            <svg viewBox="0 0 120 56" class="w-full h-14 rounded-lg border border-theme/25 subpanel-bg p-1" aria-hidden="true">
              ${hasSidebar ? '<rect x="3" y="4" width="22" height="48" rx="3" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-opacity="0.45" stroke-width="0.8"/>' : ''}
              <rect x="${hasSidebar ? 29 : 4}" y="4" width="${hasSidebar ? 87 : 112}" height="9" rx="2.5" fill="currentColor" fill-opacity="0.16"/>
              <rect x="${hasSidebar ? 29 : 4}" y="16" width="${count >= 3 ? (hasSidebar ? 42 : 54) : (hasSidebar ? 87 : 112)}" height="28" rx="3" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-opacity="0.3" stroke-width="0.8"/>
              ${count >= 3 ? `<rect x="${hasSidebar ? 74 : 62}" y="16" width="${hasSidebar ? 42 : 54}" height="28" rx="3" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-opacity="0.3" stroke-width="0.8"/>` : ''}
              <rect x="34" y="47" width="52" height="5" rx="2.5" fill="currentColor" fill-opacity="0.28"/>
            </svg>
          `;
        },

        openViewGalleryModal() {
          this.renderViewGalleryModal();
          this.openModal('modalViewGallery');
        },

        setVistaLinkedStyle(viewId, field, value) {
          const wm = window.WorkspacesManager;
          if (!wm) return;
          wm.ensureViews();
          const view = state.views && state.views.items && state.views.items[viewId];
          if (!view) return;
          const cleanVal = (!value || value === 'inherit') ? null : value;
          view[field] = cleanVal;
          if (state.views.activeViewId === viewId) {
            if (field === 'linkedPalette' && cleanVal && typeof applyAccentPalette === 'function') {
              state.themePalette = cleanVal;
              applyAccentPalette(cleanVal);
            }
            if (field === 'linkedDensity' && cleanVal && state.uiPreferences) {
              state.uiPreferences.density = cleanVal;
              this.applyUiPreferences();
            }
          }
          if (typeof saveState === 'function') saveState();
          this.renderViewGalleryModal();
          this.showToast('Preferencia de Vista actualizada.', 'success', 1600);
        },

        renderViewGalleryModal() {
          const grid = document.getElementById('viewGalleryGrid');
          const wm = window.WorkspacesManager;
          if (!grid || !wm || !wm.getViewsList) return;
          const views = wm.getViewsList();
          const active = wm.getActiveView ? wm.getActiveView() : views[0];
          const activeId = active ? active.id : 'base';
          const paletteOptions = (typeof ACCENT_PALETTES !== 'undefined') ? Object.values(ACCENT_PALETTES) : [];

          grid.innerHTML = views.map(v => {
            const isAct = v.id === activeId;
            const winCount = Array.isArray(v.workspaces) ? v.workspaces.length : 0;
            const hasSide = !!(v.globalSidebar && v.globalSidebar.isOpen);
            return `
              <div class="p-3 rounded-xl border transition flex flex-col justify-between gap-2.5 ${isAct ? 'border-theme-main bg-theme-soft/50 shadow-md' : 'subpanel-bg border-theme/25 hover:border-theme-main/60'}">
                <div class="space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-serif font-bold text-sm text-stone-900 dark:text-white truncate">${escapeHtml(v.name)}</div>
                      <span class="text-[10px] font-mono text-stone-500 dark:text-slate-400">${winCount} ventanas${hasSide ? ' · Barra lateral' : ''}</span>
                    </div>
                    ${isAct ? '<span class="px-2 py-0.5 rounded-full bg-theme-main text-white text-[9.5px] font-bold shrink-0">Activa</span>' : ''}
                  </div>
                  <div class="text-theme-main">${this._buildViewWireframeSvg(v)}</div>
                  <p class="text-[10.5px] text-stone-600 dark:text-slate-400 leading-snug line-clamp-2">${escapeHtml(v.description || 'Vista personalizada')}</p>
                </div>
                <div class="space-y-1.5 pt-2 border-t border-theme/15">
                  <div class="grid grid-cols-2 gap-1.5 text-[10px]">
                    <select onchange="app.setVistaLinkedStyle('${escapeHtml(v.id)}', 'linkedPalette', this.value)" class="input-bg border rounded-lg px-1.5 py-1 text-[10px] outline-none focus:border-theme-main" title="Paleta vinculada a esta Vista">
                      <option value="inherit" ${!v.linkedPalette ? 'selected' : ''}>Paleta: Global</option>
                      ${paletteOptions.map(p => `<option value="${escapeHtml(p.id)}" ${v.linkedPalette === p.id ? 'selected' : ''}>${escapeHtml(p.name.split('&')[0].trim())}</option>`).join('')}
                    </select>
                    <select onchange="app.setVistaLinkedStyle('${escapeHtml(v.id)}', 'linkedDensity', this.value)" class="input-bg border rounded-lg px-1.5 py-1 text-[10px] outline-none focus:border-theme-main" title="Densidad vinculada a esta Vista">
                      <option value="inherit" ${!v.linkedDensity ? 'selected' : ''}>Densidad: Global</option>
                      <option value="cozy" ${v.linkedDensity === 'cozy' ? 'selected' : ''}>Espacioso</option>
                      <option value="compact" ${v.linkedDensity === 'compact' ? 'selected' : ''}>Compacto</option>
                    </select>
                  </div>
                  <button type="button" onclick="app.closeModal('modalViewGallery'); app.selectVistaFromPopover('${escapeHtml(v.id)}');" class="w-full py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer ${isAct ? 'bg-theme-main text-white' : 'panel-bg border border-theme/40 text-theme-main hover:bg-theme-soft'}">${isAct ? 'Vista Actual' : 'Activar Vista'}</button>
                </div>
              </div>
            `;
          }).join('');
        },

        async promptCreateVista() {
          this.closeViewSwitcherPopover();
          const name = await this.showPrompt({
            title: 'Nueva Vista Personalizada',
            message: 'Crea una nueva carpeta de ventanas y módulos partiendo de tu disposición actual (tus registros semanales siempre se mantienen compartidos):',
            placeholder: 'Ej: Época de Exámenes, Verano...',
            confirmText: 'Crear Vista'
          });
          if (!name || !name.trim()) return;
          if (window.WorkspacesManager && window.WorkspacesManager.createCustomVista) {
            const activeView = window.WorkspacesManager.getActiveView ? window.WorkspacesManager.getActiveView() : null;
            window.WorkspacesManager.createCustomVista(name.trim(), activeView ? activeView.id : 'base');
            this.renderViewSwitcherUI();
          }
        },

        toggleHeaderUtilitiesPopover(e) {
          if (e) e.stopPropagation();
          this.closeViewSwitcherPopover();
          this.closePalettePicker();
          const pop = document.getElementById('headerUtilitiesPopover');
          if (!pop) return;
          if (!pop.classList.contains('hidden')) {
            pop.classList.add('hidden');
            return;
          }
          this._positionHeaderPopover(pop, e || document.getElementById('headerUtilitiesBtn'), true);
        },

        closeHeaderUtilitiesPopover() {
          const pop = document.getElementById('headerUtilitiesPopover');
          if (pop) pop.classList.add('hidden');
        },

        openActiveAreasModal() {
          const enabled = (state.weeks && state.weeks[state.currentWeek] && state.weeks[state.currentWeek].enabledModules)
            || state.enabledModules
            || { gym: true, run: true, nutri: true, study: true, academic: false, budget: true };

          ['gym', 'run', 'nutri', 'study', 'academic', 'budget'].forEach(key => {
            const chk = document.getElementById('areaToggle_' + key);
            if (chk) chk.checked = !!enabled[key];
          });
          this.applyUiPreferences();
          this.openModal('modalActiveAreas');
        },

        saveActiveAreasModal() {
          pushUndo('Configurar áreas activas');
          if (!state.enabledModules) state.enabledModules = {};
          ['gym', 'run', 'nutri', 'study', 'academic', 'budget'].forEach(key => {
            const chk = document.getElementById('areaToggle_' + key);
            if (chk) state.enabledModules[key] = !!chk.checked;
          });
          const curWk = state.weeks && state.weeks[state.currentWeek];
          if (curWk) {
            curWk.enabledModules = Object.assign({}, curWk.enabledModules || {}, state.enabledModules);
          }
          state.activeAreasSetupDone = true;
          this.closeModal('modalActiveAreas');
          renderApp();
          saveState();
          this.showToast('Áreas activas actualizadas sin perder ningún dato.', 'success');
        },

        _commandPaletteItems: [],
        _commandPaletteIndex: 0,

        openCommandPalette() {
          const modal = document.getElementById('modalCommandPalette');
          const inp = document.getElementById('commandPaletteInput');
          if (!modal) return;
          modal.classList.remove('hidden');
          this.renderCommandPaletteResults('');
          if (inp) {
            inp.value = '';
            setTimeout(() => inp.focus(), 20);
          }
        },

        _buildCommandPaletteCatalog() {
          const items = [
            { id: 'act_expense', title: 'Registrar gasto rápido', meta: 'Atajo N · Dock', action: () => this.toggleDockExpense(true) },
            { id: 'act_quick_task', title: 'Añadir tarea rápida', meta: 'Atajo Q · Dock', action: () => this.toggleDockQuickTask(true) },
            { id: 'act_review', title: 'Cierre del Día Pro', meta: 'Atajo D · Score en vivo', action: () => this.openDailyReviewModal() },
            { id: 'act_view_gallery', title: 'Galería Visual de Vistas', meta: 'Atajo V', action: () => this.openViewGalleryModal() },
            { id: 'act_design', title: 'Activar / Salir de Modo Diseño', meta: 'Atajo E', action: () => this.toggleBoardEdit() },
            { id: 'act_pomo', title: 'Escenario de Foco Pomodoro', meta: 'Atajo Z', action: () => this.openFocusStage() },
            { id: 'act_areas', title: 'Configurar Áreas Activas', meta: 'Módulos y densidad', action: () => this.openActiveAreasModal() },
            { id: 'act_vistas', title: 'Gestor de Vistas y Perfiles', meta: 'Carpetas y dispositivos', action: () => this.openDeviceProfilesModal() },
            { id: 'act_sync', title: 'Sincronizar con Google Drive', meta: 'Nube', action: () => this.refreshAppAndSync() },
            { id: 'act_sidebar', title: 'Abrir / Cerrar Panel Lateral', meta: 'Atajo B', action: () => this.toggleSidebar() },
            { id: 'act_theme', title: 'Cambiar Tema Claro / Oscuro', meta: 'Atajo L', action: () => this.toggleTheme() },
            { id: 'act_save', title: 'Guardar ahora', meta: 'Ctrl+S', action: () => this.manualQuickSave() },
            { id: 'act_backup', title: 'Copias de Seguridad y Respaldos', meta: 'Local / Drive', action: () => this.openBackupModal() }
          ];

          if (window.WorkspacesManager) {
            if (window.WorkspacesManager.getViewsList) {
              window.WorkspacesManager.getViewsList().forEach(v => {
                items.push({
                  id: 'vista_' + v.id,
                  title: 'Cambiar a Vista: ' + v.name,
                  meta: 'Vista (Carpeta)',
                  action: () => {
                    window.WorkspacesManager.switchVista(v.id);
                    this.renderViewSwitcherUI();
                  }
                });
              });
            }
            if (Array.isArray(state.workspaces)) {
              state.workspaces.forEach((ws, idx) => {
                items.push({
                  id: 'ws_' + ws.id,
                  title: 'Ir a Ventana: ' + ws.name,
                  meta: 'Atajo ' + (idx + 1),
                  action: () => window.WorkspacesManager.switchWorkspace(ws.id)
                });
              });
            }
          }
          return items;
        },

        parseCommandNaturalInput(rawQuery) {
          const q = String(rawQuery || '').trim();
          if (!q) return null;

          // 1. gasto <importe|expr> <concepto>
          const expMatch = q.match(/^gasto\s+([0-9]+(?:[.,][0-9]+)?(?:\s*[+\-*/]\s*[0-9]+(?:[.,][0-9]+)?)*)\s+(.+)$/i);
          if (expMatch) {
            const expr = expMatch[1].replace(/,/g, '.');
            const amount = typeof safeEvalMath === 'function' ? safeEvalMath(expr) : parseFloat(expr);
            const concept = expMatch[2].trim();
            if (!isNaN(amount) && amount > 0 && concept) {
              return {
                type: 'expense',
                amount: parseFloat(amount.toFixed(2)),
                concept,
                title: `Registrar gasto: ${amount.toFixed(2)} € — "${concept}"`,
                meta: 'Entrada rápida · Hoy'
              };
            }
          }

          // 2. estudio +45m [asignatura] / estudio +1.5h [asignatura] / estudio 30m [asignatura]
          const stuMatch = q.match(/^estudio\s+\+?([0-9]+(?:[.,][0-9]+)?)\s*(m|min|h|hr|hrs)?(?:\s+(.+))?$/i);
          if (stuMatch) {
            const val = parseFloat(stuMatch[1].replace(',', '.'));
            const unit = (stuMatch[2] || 'h').toLowerCase();
            const hours = (unit.startsWith('m')) ? (val / 60) : val;
            const subjectQuery = (stuMatch[3] || '').trim();
            if (!isNaN(hours) && hours > 0) {
              const fmt = (typeof formatHoursToHMin === 'function') ? formatHoursToHMin(hours) : (hours.toFixed(2) + 'h');
              return {
                type: 'study',
                hours: parseFloat(hours.toFixed(4)),
                subjectQuery,
                title: `Sumar estudio: +${fmt}${subjectQuery ? ' (' + subjectQuery + ')' : ''}`,
                meta: 'Entrada rápida · Hoy'
              };
            }
          }

          // 3. kcal 2450 / kcal +350
          const kcalMatch = q.match(/^kcal\s+(\+?)([0-9]+(?:[.,][0-9]+)?)$/i);
          if (kcalMatch) {
            const isDelta = kcalMatch[1] === '+';
            const value = Math.round(parseFloat(kcalMatch[2].replace(',', '.')));
            if (!isNaN(value) && value > 0) {
              return {
                type: 'kcal',
                isDelta,
                value,
                title: isDelta ? `Sumar +${value} kcal a hoy` : `Fijar calorías de hoy en ${value} kcal`,
                meta: 'Nutrición · Hoy'
              };
            }
          }

          return null;
        },

        renderCommandPaletteResults(query = '') {
          const box = document.getElementById('commandPaletteResults');
          if (!box) return;
          const q = (query || '').trim().toLowerCase();
          const all = this._buildCommandPaletteCatalog();
          const matched = q
            ? all.filter(it => (it.title + ' ' + it.meta).toLowerCase().includes(q))
            : all.slice(0, 12);

          const parsedNatural = this.parseCommandNaturalInput(query);
          if (parsedNatural) {
            matched.unshift({
              id: 'natural_cmd',
              title: parsedNatural.title,
              meta: parsedNatural.meta,
              isNatural: true,
              action: () => this._executeNaturalCommand(parsedNatural)
            });
          }

          this._commandPaletteItems = matched;
          this._commandPaletteIndex = 0;

          if (matched.length === 0) {
            box.innerHTML = `<div class="p-4 text-center text-[11px] text-stone-400">Sin resultados para "${escapeHtml(query)}". Prueba: <span class="font-mono text-theme-main">gasto 4.5 cafe</span> o <span class="font-mono text-theme-main">estudio +45m</span></div>`;
            return;
          }

          box.innerHTML = matched.map((it, idx) => `
            <button type="button" onclick="app.executeCommandPaletteItem(${idx})" class="w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition cursor-pointer ${idx === 0 ? 'bg-theme-soft text-theme-main font-bold border border-theme/30' : 'hover:bg-theme-soft/50 text-stone-800 dark:text-slate-200 font-medium'}">
              <span class="truncate flex items-center gap-2">${it.isNatural ? '<span class="px-1.5 py-0.5 rounded bg-theme-accent-soft text-theme-accent text-[9.5px] font-mono shrink-0">Rápido</span>' : ''}<span class="truncate">${escapeHtml(it.title)}</span></span>
              <span class="text-[10px] font-mono opacity-70 shrink-0">${escapeHtml(it.meta)}</span>
            </button>
          `).join('');
        },

        _executeNaturalCommand(cmd) {
          if (!cmd) return;
          const dIdx = (new Date().getDay() + 6) % 7;
          const w = typeof getActiveWeek === 'function' ? getActiveWeek() : null;
          if (!w) return;

          if (cmd.type === 'expense') {
            if (typeof pushUndo === 'function') pushUndo('Gasto rápido');
            if (!Array.isArray(w.expenses)) w.expenses = [];
            const rawCat = (typeof inferExpenseCategory === 'function') ? inferExpenseCategory(cmd.concept) : 'Otros';
            const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(rawCat) : rawCat;
            const meta = (typeof resolveCategoryMeta === 'function') ? resolveCategoryMeta(cleanCat) : null;
            w.expenses.push({
              id: 'exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
              dayIndex: dIdx,
              amount: cmd.amount,
              concept: cmd.concept,
              category: cleanCat || 'Otros',
              excludeFromWeeklyLimit: Boolean(meta && meta.excludeFromWeeklyByDefault),
              timestamp: Date.now()
            });
            renderApp();
            saveState();
            this.showToast(`Gasto registrado: ${cmd.amount.toFixed(2)} € (${cmd.concept})`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          } else if (cmd.type === 'study') {
            if (typeof pushUndo === 'function') pushUndo('Estudio rápido');
            let sub = 'Estudio General';
            if (cmd.subjectQuery && Array.isArray(w.subjects)) {
              const found = w.subjects.find(s => String(s).toLowerCase().includes(cmd.subjectQuery.toLowerCase()));
              if (found) sub = found;
            }
            this.addStudyToDay(dIdx, cmd.hours, sub);
            this.showToast(`Estudio sumado: +${formatHoursToHMin(cmd.hours)} (${sub})`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          } else if (cmd.type === 'kcal') {
            if (typeof pushUndo === 'function') pushUndo('Calorías');
            const cur = Number(w.days[dIdx]?.nutritionKcal) || 0;
            const nextVal = cmd.isDelta ? (cur + cmd.value) : cmd.value;
            this.commitDayKcal(dIdx, String(nextVal));
            this.showToast(`Calorías de hoy: ${nextVal} kcal`, 'success', 3500, { actionLabel: 'Deshacer', onAction: () => app.triggerUndo() });
          }
        },

        handleCommandPaletteKey(e) {
          const list = this._commandPaletteItems || [];
          if (e.key === 'Escape') {
            e.preventDefault();
            this.closeModal('modalCommandPalette');
            return;
          }
          if (e.key === 'ArrowDown' && list.length > 0) {
            e.preventDefault();
            this._commandPaletteIndex = (this._commandPaletteIndex + 1) % list.length;
            this._highlightCommandPaletteIndex();
            return;
          }
          if (e.key === 'ArrowUp' && list.length > 0) {
            e.preventDefault();
            this._commandPaletteIndex = (this._commandPaletteIndex - 1 + list.length) % list.length;
            this._highlightCommandPaletteIndex();
            return;
          }
          if (e.key === 'Enter' && list.length > 0) {
            e.preventDefault();
            this.executeCommandPaletteItem(this._commandPaletteIndex);
          }
        },

        _highlightCommandPaletteIndex() {
          const btns = document.querySelectorAll('#commandPaletteResults > button');
          btns.forEach((btn, idx) => {
            btn.className = idx === this._commandPaletteIndex
              ? 'w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition cursor-pointer bg-theme-soft text-theme-main font-bold border border-theme/30'
              : 'w-full px-3 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition cursor-pointer hover:bg-theme-soft/50 text-stone-800 dark:text-slate-200 font-medium';
          });
        },

        executeCommandPaletteItem(idx) {
          const item = (this._commandPaletteItems || [])[idx];
          this.closeModal('modalCommandPalette');
          if (item && typeof item.action === 'function') {
            item.action();
          }
        },

        _dailyReviewBaselineScore: null,
        _returnToDailyReviewAfterCustomRun: false,

        updateDailyReviewScorePill() {
          const pillEl = document.getElementById('dailyReviewScorePill');
          const w = getActiveWeek();
          if (!pillEl || !w) return;
          const curMetrics = (typeof calculateWeekMetrics === 'function') ? calculateWeekMetrics(w) : { score: 0 };
          const curScore = Math.round(curMetrics.score || 0);
          const delta = curScore - (this._dailyReviewBaselineScore ?? curScore);
          const deltaStr = delta > 0
            ? ` <span class="text-theme-positive">(+${delta} pts)</span>`
            : (delta < 0 ? ` <span class="text-theme-negative">(${delta} pts)</span>` : '');
          pillEl.innerHTML = `Score Semanal: <span class="font-mono">${curScore}/100</span>${deltaStr}`;
        },

        toggleDailyReviewRun(dIdx) {
          this.ensureEditableWeek();
          pushUndo('Cambiar sesión de running');
          playTickSound();
          const day = getActiveWeek()?.days?.[dIdx];
          if (!day) return;
          if (!day.run) day.run = { sessions: 0, km: 0, s1: { type: 'Rodaje', km: 0, custom: '' } };
          if ((day.run.sessions || 0) > 0 || (day.run.km || 0) > 0) {
            day.run.sessions = 0;
            day.run.km = 0;
            if (day.run.s1) day.run.s1.km = 0;
            if (day.run.s2) day.run.s2.km = 0;
          } else {
            day.run.sessions = 1;
            if (!day.run.s1) day.run.s1 = { type: 'Rodaje', km: 0, custom: '' };
          }
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.openDailyReviewModal();
        },

        setDailyReviewRunKm(dIdx, valStr, shouldRefresh = false) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          const day = w && w.days ? w.days[dIdx] : null;
          if (!day) return;
          if (!day.run) day.run = { sessions: 0, km: 0, s1: { type: 'Rodaje', km: 0, custom: '' } };
          const expr = String(valStr ?? '').trim().replace(',', '.');
          const parsed = expr === '' ? 0 : ((typeof parseNumericExpression === 'function') ? parseNumericExpression(expr) : parseFloat(expr));
          if (isNaN(parsed) || parsed < 0) return;
          const kmVal = parseFloat(parsed.toFixed(2));
          if (!day.run.s1) day.run.s1 = { type: 'Rodaje', km: 0, custom: '' };
          day.run.s1.km = kmVal;
          if (kmVal > 0 && (day.run.sessions || 0) < 1) day.run.sessions = 1;
          let totalKm = 0;
          const totalSess = Math.max(day.run.sessions || 0, 1);
          for (let i = 1; i <= totalSess; i++) totalKm += Number(day.run[`s${i}`]?.km) || 0;
          day.run.km = parseFloat(totalKm.toFixed(2));
          this.updateDailyReviewScorePill();
          saveState(!shouldRefresh);
          if (shouldRefresh) {
            pushUndo('Modificar Km de running');
            renderDailyHabits();
            renderHeaderAndKPIs();
            this.openDailyReviewModal();
          }
        },

        setDailyReviewRunType(dIdx, val) {
          this.ensureEditableWeek();
          const day = getActiveWeek()?.days?.[dIdx];
          if (!day) return;
          if (!day.run) day.run = { sessions: 1, km: 0, s1: { type: 'Rodaje', km: 0, custom: '' } };
          if (!day.run.s1) day.run.s1 = { type: 'Rodaje', km: 0, custom: '' };
          if ((day.run.sessions || 0) < 1) day.run.sessions = 1;
          if (val === 'Personalizado...' || val === '✏️ Otro...' || String(val).startsWith('Personalizado')) {
            this._returnToDailyReviewAfterCustomRun = true;
            this.closeModal('modalDailyReview');
            this.openCustomRunModal(dIdx, 1);
          } else {
            this.setRunType(dIdx, 1, val);
            this.openDailyReviewModal();
          }
        },

        commitDailyReviewKcal(dIdx, valStr, shouldRefresh = false) {
          if (shouldRefresh) {
            this.commitDayKcal(dIdx, valStr, null);
            this.openDailyReviewModal();
          } else {
            this._applyNutritionValue(dIdx, valStr, false);
            this.syncNutritionDisplays(dIdx);
            this.updateDailyReviewScorePill();
            saveState(true);
          }
        },

        commitDailyReviewProt(dIdx, valStr, shouldRefresh = false) {
          if (shouldRefresh) {
            this.commitDayProt(dIdx, valStr, null);
            this.openDailyReviewModal();
          } else {
            this.onProtTyping(dIdx, valStr);
            this.updateDailyReviewScorePill();
          }
        },

        commitDailyReviewHabitNumber(habitId, dIdx, valStr, shouldRefresh = false) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          if (!w) return;
          if (!w.customHabitsData) w.customHabitsData = {};
          if (!Array.isArray(w.customHabitsData[habitId])) w.customHabitsData[habitId] = [null, null, null, null, null, null, null];
          const trimmed = String(valStr ?? '').trim().replace(',', '.');
          if (trimmed === '') {
            w.customHabitsData[habitId][dIdx] = null;
          } else {
            const parsed = (typeof parseNumericExpression === 'function') ? parseNumericExpression(trimmed) : parseFloat(trimmed);
            if (isNaN(parsed) || parsed < 0) return;
            w.customHabitsData[habitId][dIdx] = parseFloat(parsed.toFixed(2));
          }
          this.updateDailyReviewScorePill();
          saveState(!shouldRefresh);
          if (shouldRefresh) {
            pushUndo('Actualizar hábito');
            renderDailyHabits();
            renderHeaderAndKPIs();
            this.openDailyReviewModal();
          }
        },

        stepDailyReviewHabitNumber(habitId, dIdx, delta) {
          const w = getActiveWeek();
          if (!w) return;
          const raw = (w.customHabitsData && Array.isArray(w.customHabitsData[habitId])) ? w.customHabitsData[habitId][dIdx] : null;
          const cur = (typeof raw === 'number' && !isNaN(raw)) ? raw : 0;
          const next = Math.max(0, parseFloat((cur + delta).toFixed(2)));
          this.commitDailyReviewHabitNumber(habitId, dIdx, String(next), true);
        },

        _renderDailyReviewHabitControl(h, w, dIdx) {
          const raw = (w.customHabitsData && Array.isArray(w.customHabitsData[h.id])) ? w.customHabitsData[h.id][dIdx] : null;
          const unit = h.unit ? ` ${escapeHtml(h.unit)}` : '';
          const remTag = h.isReminderOnly ? '<span class="px-1 py-0.2 rounded subpanel-bg border text-[8.5px] font-mono text-stone-400">Rec.</span>' : '';
          const escId = escapeHtml(h.id);

          if (h.type === 'binary_check') {
            const daySlotsCount = (h.dailySlots && Array.isArray(h.dailySlots) && h.dailySlots[dIdx] !== undefined)
              ? Number(h.dailySlots[dIdx])
              : (Number(h.slotsCount) > 1 ? Number(h.slotsCount) : 1);
            const slotsCount = Math.max(0, daySlotsCount);

            if (slotsCount > 1) {
              const arr = Array.isArray(raw) ? raw : (raw === true ? Array(slotsCount).fill(true) : Array(slotsCount).fill(false));
              const doneCount = arr.slice(0, slotsCount).filter(Boolean).length;
              const slotBtns = Array.from({ length: slotsCount }, (_, sIdx) => {
                const checked = Boolean(arr[sIdx]);
                return `<button type="button" onclick="app.toggleHabitSlotCheck('${escId}', ${dIdx}, ${sIdx}); app.openDailyReviewModal();" class="px-2 py-1 rounded-lg border font-mono text-[10.5px] font-bold transition cursor-pointer ${checked ? 'bg-theme-main text-white border-theme-main' : 'panel-bg text-stone-600 dark:text-slate-300 hover:border-theme-main'}">${sIdx + 1}</button>`;
              }).join('');
              return `<div class="col-span-2 p-2 rounded-xl border ${doneCount === slotsCount ? 'bg-theme-soft border-theme-main/50' : 'subpanel-bg'} flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-semibold text-[11px] text-stone-800 dark:text-slate-100 truncate">${escapeHtml(h.name || 'Hábito')}</span>
                    ${remTag}
                    <span class="font-mono text-[10px] font-bold text-theme-main">${doneCount}/${slotsCount}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">${slotBtns}</div>
              </div>`;
            }

            const isScheduled = slotsCount > 0 && (!Array.isArray(h.activeDays) || h.dailySlots || h.activeDays.includes(dIdx));
            const isDone = Array.isArray(raw) ? raw.some(Boolean) : (raw === true || raw === 1);
            return `<button type="button" onclick="app.toggleHabitSlotCheck('${escId}', ${dIdx}, 0); app.openDailyReviewModal();" class="col-span-2 px-2.5 py-2 rounded-xl border text-left text-[11px] font-semibold flex items-center justify-between gap-1.5 cursor-pointer transition ${isDone ? 'bg-theme-soft border-theme-main text-theme-main' : 'subpanel-bg text-stone-700 dark:text-slate-200 hover:border-theme-main'}">
              <span class="truncate flex items-center gap-1">${escapeHtml(h.name || 'Hábito')}${remTag}</span>
              <span class="font-mono text-[10px] font-bold shrink-0">${isDone ? 'Hecho' : (isScheduled ? 'Pend.' : 'Libre')}</span>
            </button>`;
          }

          // Hábitos numéricos: max_limit, min_accum, target_range
          const hasVal = raw !== null && raw !== undefined && raw !== '' && !isNaN(Number(raw));
          const numVal = hasVal ? Number(raw) : '';
          let metaHint = '';
          if (h.type === 'max_limit') metaHint = `≤ ${h.targetDaily ?? 1}${unit}`;
          else if (h.type === 'min_accum') metaHint = `Meta ${h.targetWeekly ?? 1}${unit}/sem`;
          else metaHint = `~ ${h.targetCenter ?? 0}±${h.targetMargin ?? 0}${unit}`;

          let ratioBadge = '';
          if (hasVal && typeof getHabitDayCompletionRatio === 'function') {
            const pct = Math.round(getHabitDayCompletionRatio(h, Number(raw), dIdx) * 100);
            const cls = pct >= 99 ? 'text-theme-positive' : (pct > 0 ? 'text-theme-warning' : 'text-theme-negative');
            ratioBadge = `<span class="font-mono text-[9.5px] font-bold ${cls}">${pct}%</span>`;
          }

          return `<div class="col-span-2 p-2 rounded-xl border ${hasVal ? 'bg-theme-soft/50 border-theme-main/40' : 'subpanel-bg'} flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-semibold text-[11px] text-stone-800 dark:text-slate-100 truncate">${escapeHtml(h.name || 'Hábito')}</span>
                ${remTag}
                ${ratioBadge}
              </div>
              <span class="text-[9.5px] font-mono text-stone-500 dark:text-slate-400">${metaHint}</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <input type="text" inputmode="decimal" value="${numVal}" placeholder="—" aria-label="${escapeHtml(h.name || 'Hábito')}" oninput="app.commitDailyReviewHabitNumber('${escId}', ${dIdx}, this.value, false)" onchange="app.commitDailyReviewHabitNumber('${escId}', ${dIdx}, this.value, true)" class="w-16 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold text-stone-900 dark:text-white outline-none focus:border-theme-main text-right" />
              ${h.unit ? `<span class="text-[10px] font-mono text-stone-500 dark:text-slate-400">${escapeHtml(h.unit)}</span>` : ''}
              <button type="button" onclick="app.stepDailyReviewHabitNumber('${escId}', ${dIdx}, 1)" class="px-1.5 py-1 rounded-lg panel-bg border text-[10px] font-mono font-bold text-theme-main hover:bg-theme-soft cursor-pointer">+1</button>
              ${hasVal ? `<button type="button" onclick="app.commitDailyReviewHabitNumber('${escId}', ${dIdx}, '', true)" title="Limpiar" class="px-1.5 py-1 rounded-lg panel-bg border text-[10px] font-bold text-stone-400 hover:text-theme-negative cursor-pointer">×</button>` : ''}
            </div>
          </div>`;
        },

        openDailyReviewModal() {
          const w = getActiveWeek();
          const bodyEl = document.getElementById('dailyReviewBody');
          const subEl = document.getElementById('dailyReviewSubtitle');
          if (!w || !bodyEl) return;

          const curMetrics = (typeof calculateWeekMetrics === 'function') ? calculateWeekMetrics(w) : { score: 0 };
          const curScore = Math.round(curMetrics.score || 0);
          const modalEl = document.getElementById('modalDailyReview');
          if (!modalEl || modalEl.classList.contains('hidden') || this._dailyReviewBaselineScore === null) {
            this._dailyReviewBaselineScore = curScore;
          }

          const dIdx = (new Date().getDay() + 6) % 7;
          const day = w.days[dIdx] || {};
          const enabled = w.enabledModules || state.enabledModules || {};
          const dayName = (typeof DAY_FULL !== 'undefined' && DAY_FULL[dIdx]) ? DAY_FULL[dIdx] : (DAYS[dIdx] || 'Hoy');
          if (subEl) subEl.textContent = `${dayName} · Semana #${w.weekNum} · Simulador de Score en vivo`;

          const pendingTrackers = [];
          const completedTrackers = [];
          const pendingBlocks = [];
          const completedBlocks = [];

          if (enabled.gym) {
            const gymDone = (day.gym?.sessions || 0) > 0;
            const html = `<div class="p-2.5 rounded-xl subpanel-bg border flex items-center justify-between gap-2"><div class="min-w-0"><span class="font-bold text-xs block truncate text-stone-800 dark:text-slate-100">Gimnasio</span><span class="block text-[10px] text-stone-500 dark:text-slate-400 truncate">${gymDone ? (day.gym.sessions + ' sesión') : 'Sin sesión hoy'}</span></div><button type="button" onclick="app.cycleGymSessionCount(${dIdx}); app.openDailyReviewModal();" class="px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 cursor-pointer ${gymDone ? 'bg-theme-main border-theme-main text-white' : 'panel-bg text-stone-700 dark:text-slate-200 hover:border-theme-main'}">${gymDone ? 'Hecho' : '+ Marcar'}</button></div>`;
            (gymDone ? completedTrackers : pendingTrackers).push(html);
          }
          if (enabled.run) {
            const runSessions = Number(day.run?.sessions) || 0;
            const runKm = Number(day.run?.km) || 0;
            const runActive = runSessions > 0 || runKm > 0;
            const curType = day.run?.s1?.type || 'Rodaje';
            const customLabel = (day.run?.s1?.custom && (curType === 'Personalizado...' || curType === 'Otro...')) ? ` (${escapeHtml(day.run.s1.custom)})` : '';
            const runStatus = runActive ? `${Math.max(1, runSessions)} ses. · ${runKm} km${customLabel}` : 'Sin carrera hoy';
            const runOpts = (typeof RUN_TYPES !== 'undefined' ? RUN_TYPES : ['Rodaje', 'Series', 'Tirada Larga', 'Personalizado...'])
              .map(t => `<option value="${escapeHtml(t)}" ${curType === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
            const html = `<div class="sm:col-span-2 p-2.5 rounded-xl subpanel-bg border space-y-2">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <span class="font-bold text-xs block truncate text-stone-800 dark:text-slate-100">Running</span>
                  <span class="block text-[10px] text-stone-500 dark:text-slate-400 truncate">${runStatus}</span>
                </div>
                <button type="button" onclick="app.toggleDailyReviewRun(${dIdx})" class="px-2.5 py-1 rounded-lg border text-[11px] font-bold shrink-0 cursor-pointer ${runActive ? 'bg-theme-main border-theme-main text-white' : 'panel-bg text-stone-700 dark:text-slate-200 hover:border-theme-main'}">${runActive ? 'Hecho' : '+ Marcar'}</button>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <input id="dailyReviewRunKmInput" type="text" inputmode="decimal" value="${runKm > 0 ? runKm : ''}" placeholder="Km" aria-label="Kilómetros hoy" oninput="app.setDailyReviewRunKm(${dIdx}, this.value, false)" onchange="app.setDailyReviewRunKm(${dIdx}, this.value, true)" class="w-16 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold text-stone-900 dark:text-white outline-none focus:border-theme-main text-right" />
                <span class="text-[10px] font-mono text-stone-500 dark:text-slate-400">km</span>
                <select aria-label="Tipo de carrera" onchange="app.setDailyReviewRunType(${dIdx}, this.value)" class="flex-1 min-w-[115px] input-bg border rounded-lg px-2 py-1 text-xs font-semibold text-stone-800 dark:text-slate-100 outline-none focus:border-theme-main cursor-pointer">${runOpts}</select>
                ${(curType === 'Personalizado...' || curType === 'Otro...') ? `<button type="button" onclick="app._returnToDailyReviewAfterCustomRun=true; app.closeModal('modalDailyReview'); app.openCustomRunModal(${dIdx}, 1);" class="px-2 py-1 rounded-lg bg-theme-soft border border-theme text-theme-main text-[10px] font-bold cursor-pointer">${escapeHtml(day.run?.s1?.custom || 'Configurar')}</button>` : ''}
              </div>
            </div>`;
            (runActive ? completedTrackers : pendingTrackers).push(html);
          }
          if (enabled.nutri) {
            const kcalVal = Number(day.nutritionKcal) || 0;
            const protVal = (day.nutritionProt !== null && day.nutritionProt !== undefined) ? Number(day.nutritionProt) : null;
            const targetKcal = w.goals?.nutri?.kcal || 2800;
            const targetProt = Number(w.goals?.nutri?.prot) || 0;
            const html = `<div class="p-2.5 rounded-xl subpanel-bg border space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <span class="font-bold text-xs block truncate text-stone-800 dark:text-slate-100">Nutrición</span>
                  <span class="block text-[10px] text-stone-500 dark:text-slate-400 truncate">Meta: ${targetKcal} kcal${targetProt > 0 ? ' · ' + targetProt + 'g prot' : ''}</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5">
                <input type="text" inputmode="decimal" value="${kcalVal > 0 ? kcalVal : ''}" placeholder="Kcal" aria-label="Calorías hoy" oninput="app.commitDailyReviewKcal(${dIdx}, this.value, false)" onchange="app.commitDailyReviewKcal(${dIdx}, this.value, true)" class="flex-1 min-w-0 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold text-stone-900 dark:text-white outline-none focus:border-theme-main text-right" />
                <input type="text" inputmode="decimal" value="${protVal !== null && protVal > 0 ? protVal : ''}" placeholder="Prot g" aria-label="Proteína hoy" oninput="app.commitDailyReviewProt(${dIdx}, this.value, false)" onchange="app.commitDailyReviewProt(${dIdx}, this.value, true)" class="w-16 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold text-stone-900 dark:text-white outline-none focus:border-theme-main text-right" />
              </div>
            </div>`;
            (kcalVal > 0 ? completedTrackers : pendingTrackers).push(html);
          }
          if (enabled.study) {
            const sReal = Number(w.studyRealHours?.[dIdx]) || 0;
            const sPlan = Number(w.studyHoursPlan?.[dIdx]) || 0;
            const studyMet = sPlan > 0 ? (sReal >= sPlan) : (sReal > 0);
            const html = `<div class="p-2.5 rounded-xl subpanel-bg border flex items-center justify-between gap-2"><div class="min-w-0"><span class="font-bold text-xs block truncate text-stone-800 dark:text-slate-100">Estudio</span><span class="block text-[10px] text-stone-500 dark:text-slate-400 truncate">${formatHoursToHMin(sReal)} / ${formatHoursToHMin(sPlan)}</span></div><div class="flex items-center gap-1 shrink-0"><button type="button" onclick="app.addStudyToDay(${dIdx}, 0.5, 'Estudio General'); app.openDailyReviewModal();" class="px-1.5 py-1 rounded-lg panel-bg border text-[10px] font-mono font-bold text-theme-main hover:bg-theme-soft cursor-pointer">+30m</button><button type="button" onclick="app.addStudyToDay(${dIdx}, 1, 'Estudio General'); app.openDailyReviewModal();" class="px-1.5 py-1 rounded-lg panel-bg border text-[10px] font-mono font-bold text-theme-main hover:bg-theme-soft cursor-pointer">+1h</button></div></div>`;
            (studyMet ? completedTrackers : pendingTrackers).push(html);
          }

          if (pendingTrackers.length > 0) {
            pendingBlocks.push(`<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${pendingTrackers.join('')}</div>`);
          }
          if (completedTrackers.length > 0) {
            completedBlocks.push(`<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${completedTrackers.join('')}</div>`);
          }

          if (enabled.budget) {
            const daySpend = (w.expenses || []).filter(e => Number(e.dayIndex) === dIdx).reduce((a, b) => a + Number(b.amount || 0), 0);
            pendingBlocks.push(`<div class="p-2.5 rounded-xl subpanel-bg border space-y-1.5"><div class="flex items-center justify-between gap-2"><span class="font-bold text-xs text-stone-800 dark:text-slate-100">Gastos de Hoy</span><span class="text-[10.5px] font-mono font-bold text-theme-main">${daySpend.toFixed(2)} € acumulados</span></div><div class="flex items-center gap-1.5"><input id="dailyReviewExpAmt" type="text" inputmode="decimal" placeholder="€" class="w-16 input-bg border rounded-lg px-2 py-1 text-xs font-mono font-bold text-stone-900 dark:text-white outline-none focus:border-theme-main" /><input id="dailyReviewExpConcept" type="text" placeholder="Concepto rápido..." onkeydown="if(event.key==='Enter'){event.preventDefault(); app.addQuickExpenseFromDailyReview(${dIdx});}" class="flex-1 min-w-0 input-bg border rounded-lg px-2 py-1 text-xs text-stone-900 dark:text-white outline-none focus:border-theme-main" /><button type="button" onclick="app.addQuickExpenseFromDailyReview(${dIdx})" class="px-2.5 py-1 rounded-lg bg-theme-soft border border-theme text-theme-main font-bold text-[11px] shrink-0 cursor-pointer">+ Añadir</button></div></div>`);
          }

          const customHabits = (state.customHabits || []).filter(h => h && !h.archived);
          if (customHabits.length > 0) {
            const habitItemsHtml = customHabits.map(h => this._renderDailyReviewHabitControl(h, w, dIdx)).join('');
            pendingBlocks.push(`<div class="space-y-1.5 pt-0.5"><span class="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400 block">Hábitos de hoy</span><div class="grid grid-cols-2 gap-1.5">${habitItemsHtml}</div></div>`);
          }

          const todayIso = new Date().toISOString().split('T')[0];
          const dueEntregas = ((state.lists && state.lists.entregas) || []).filter(e => e && e.status !== 'completed' && !e.done && !e.archived && e.date && e.date <= todayIso);
          if (dueEntregas.length > 0) {
            pendingBlocks.push(`<div class="space-y-1.5 pt-0.5"><span class="text-[10px] font-bold uppercase tracking-wider text-theme-accent block">Entregas hoy o vencidas</span>${dueEntregas.slice(0, 4).map(it => `<div class="p-2 rounded-xl bg-theme-accent-soft border border-theme-accent/40 flex items-center justify-between gap-2"><span class="truncate font-semibold text-[11px] text-stone-800 dark:text-slate-100">${escapeHtml(it.title)}</span><button type="button" onclick="app.completeDeliveryFromDailyReview('${escapeHtml(it.id)}')" class="px-2 py-0.5 rounded-lg bg-theme-main text-white text-[10.5px] font-bold shrink-0 cursor-pointer">✓ Hecha</button></div>`).join('')}</div>`);
          }

          // Radar de Pagos próximos (fijos sin cargar hoy/<=3d o futuros <=3d)
          const nowR = new Date();
          const rYear = nowR.getFullYear();
          const rMonth1 = nowR.getMonth() + 1;
          const rDay = nowR.getDate();
          const in3DaysIso = new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0];
          const upcomingFixed = (state.monthlyFixedItems || []).filter(fx => {
            if (!fx || fx.paused || fx.paid) return false;
            if (typeof isFixedDueInMonth === 'function' && !isFixedDueInMonth(fx, rYear, rMonth1)) return false;
            const dDay = parseInt(fx.dueDay, 10) || 1;
            return dDay <= (rDay + 3);
          });
          const upcomingPlanned = (state.plannedExpenses || []).filter(pl => pl && (!pl.status || pl.status === 'planned') && pl.dueDate && pl.dueDate <= in3DaysIso);
          if (upcomingFixed.length > 0 || upcomingPlanned.length > 0) {
            const payRows = [
              ...upcomingFixed.map(fx => `<div class="p-2 rounded-xl bg-theme-warning-soft border border-theme-warning/40 flex items-center justify-between gap-2"><span class="truncate font-semibold text-[11px] text-stone-800 dark:text-slate-100">Fijo · ${escapeHtml(fx.name)} (Día ${fx.dueDay || 1}) · ${Number(fx.amount).toFixed(2)} €</span><button type="button" onclick="app.toggleFixedPaid('${escapeHtml(fx.id)}'); app.openDailyReviewModal();" class="px-2 py-0.5 rounded-lg bg-theme-main text-white text-[10.5px] font-bold shrink-0 cursor-pointer">✓ Cargar</button></div>`),
              ...upcomingPlanned.map(pl => `<div class="p-2 rounded-xl bg-theme-warning-soft border border-theme-warning/40 flex items-center justify-between gap-2"><span class="truncate font-semibold text-[11px] text-stone-800 dark:text-slate-100">Futuro · ${escapeHtml(pl.title)} · ${Number(pl.amount).toFixed(2)} €</span><button type="button" onclick="app.executePlannedExpense('${escapeHtml(pl.id)}'); app.openDailyReviewModal();" class="px-2 py-0.5 rounded-lg bg-theme-main text-white text-[10.5px] font-bold shrink-0 cursor-pointer">✓ Pagar</button></div>`)
            ];
            pendingBlocks.push(`<div class="space-y-1.5 pt-0.5"><span class="text-[10px] font-bold uppercase tracking-wider text-theme-warning block">Pagos próximos (≤ 3 días)</span>${payRows.slice(0, 4).join('')}</div>`);
          }

          let htmlOut = '';
          if (pendingBlocks.length > 0) {
            htmlOut += `<div class="space-y-2"><span class="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400 block">Pendientes y registro de hoy</span>${pendingBlocks.join('')}</div>`;
          }
          if (completedBlocks.length > 0) {
            htmlOut += `<div class="space-y-2 pt-2 border-t border-theme/20"><span class="text-[10px] font-bold uppercase tracking-wider text-theme-positive block">Completado hoy</span>${completedBlocks.join('')}</div>`;
          }
          bodyEl.innerHTML = htmlOut || '<div class="p-4 text-center text-stone-400">No hay áreas activas hoy. Activa alguna en Áreas Activas.</div>';

          this.updateDailyReviewScorePill();
          this.openModal('modalDailyReview');
        },

        addQuickExpenseFromDailyReview(dIdx) {
          const amtEl = document.getElementById('dailyReviewExpAmt');
          const conEl = document.getElementById('dailyReviewExpConcept');
          const expr = (amtEl?.value || '').trim().replace(',', '.');
          const amt = (typeof parseNumericExpression === 'function') ? parseNumericExpression(expr) : parseFloat(expr);
          const concept = (conEl?.value || '').trim();
          if (isNaN(amt) || amt <= 0 || !concept) {
            return this.showToast('Introduce importe y concepto para el gasto.', 'warning');
          }
          const w = getActiveWeek();
          if (!w) return;
          if (!Array.isArray(w.expenses)) w.expenses = [];
          const rawCat = (typeof inferExpenseCategory === 'function') ? inferExpenseCategory(concept) : 'Otros';
          const cleanCat = (typeof stripCategoryEmoji === 'function') ? stripCategoryEmoji(rawCat) : rawCat;
          const meta = (typeof resolveCategoryMeta === 'function') ? resolveCategoryMeta(cleanCat) : null;
          w.expenses.push({
            id: 'exp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            dayIndex: dIdx,
            amount: parseFloat(amt.toFixed(2)),
            concept,
            category: cleanCat || 'Otros',
            excludeFromWeeklyLimit: Boolean(meta && meta.excludeFromWeeklyByDefault),
            timestamp: Date.now()
          });
          saveState();
          this.openDailyReviewModal();
          this.showToast(`Gasto añadido: ${amt.toFixed(2)} €`, 'success', 1800);
        },

        completeDeliveryFromDailyReview(itemId) {
          const arr = state.lists && state.lists.entregas;
          const item = Array.isArray(arr) ? arr.find(e => e && e.id === itemId) : null;
          if (!item) return;
          item.status = 'completed';
          item.completedAt = Date.now();
          saveState();
          this.openDailyReviewModal();
          this.showToast(`Entrega completada: "${item.title}"`, 'success', 1800);
        },

        finishDailyReview() {
          this._dailyReviewBaselineScore = null;
          this.closeModal('modalDailyReview');
          renderApp();
          saveState();
          this.showToast('Cierre del día guardado.', 'success', 2000);
        },

        applyUiPreferences() {
          if (!state.uiPreferences) {
            state.uiPreferences = {
              activePreset: 'balanced',
              showSystemBanners: true,
              showOverdueAlert: true,
              showUpcomingMilestone: true,
              showKpis: true,
              showDocks: true,
              density: 'cozy',
              kpisCollapsed: true,
              welcomeDismissed: false
            };
          }
          const p = state.uiPreferences;

          const allowSysBanners = (p.showSystemBanners !== false);
          ['historicalBanner', 'pendingWeekCloseBanner'].forEach(bid => {
            const el = document.getElementById(bid);
            if (!el) return;
            if (bid === 'historicalBanner' && (!allowSysBanners || app.isBannerDismissed(bid) || !state.isHistoricalMode)) {
              el.classList.add('hidden');
            }
            if (bid === 'pendingWeekCloseBanner' && (!allowSysBanners || app.isBannerDismissed(bid))) {
              el.classList.add('hidden');
            }
          });

          const welcBanner = document.getElementById('welcomeNewUserBanner');
          if (welcBanner && (!allowSysBanners || p.welcomeDismissed === true || app.isBannerDismissed('welcomeNewUserBanner'))) {
            welcBanner.classList.add('hidden');
          }
          const overdueBanner = document.getElementById('overdueMilestonesAlertBanner');
          if (overdueBanner && (p.showOverdueAlert === false || app.isBannerDismissed('overdueMilestonesAlertBanner'))) {
            overdueBanner.classList.add('hidden');
          }
          const featBanner = document.getElementById('featuredMilestoneBanner');
          if (featBanner && (p.showUpcomingMilestone === false || app.isBannerDismissed('featuredMilestoneBanner'))) {
            featBanner.classList.add('hidden');
          }

          const bannersWrap = document.getElementById('topBannersWrapper');
          if (bannersWrap) {
            bannersWrap.classList.toggle('hidden', !allowSysBanners && p.showOverdueAlert === false && p.showUpcomingMilestone === false);
          }

          const kpisWrap = document.getElementById('topKpisWrapper');
          if (kpisWrap) kpisWrap.classList.toggle('hidden', p.showKpis === false);
          const kpisBody = document.getElementById('kpisCollapsibleBody');
          const kpisTxt = document.getElementById('kpisSlimStatusText');
          const kpisArrow = document.getElementById('kpisSlimArrow');
          if (kpisBody) {
            const isColl = p.kpisCollapsed !== false;
            kpisBody.classList.toggle('hidden', isColl);
            if (kpisTxt) kpisTxt.textContent = isColl ? 'Mostrar' : 'Plegar';
            if (kpisArrow) kpisArrow.textContent = isColl ? '▼' : '▲';
          }

          const floatingDock = document.getElementById('floatingDock');
          if (floatingDock) {
            floatingDock.classList.toggle('hidden', p.showDocks === false);
            floatingDock.style.display = (p.showDocks === false) ? 'none' : '';
          }

          if (p.density === 'compact') {
            document.documentElement.classList.add('density-compact');
          } else {
            document.documentElement.classList.remove('density-compact');
          }
          const btnCozy = document.getElementById('densityBtnCozy');
          const btnCompact = document.getElementById('densityBtnCompact');
          if (btnCozy && btnCompact) {
            if (p.density === 'compact') {
              btnCompact.className = 'p-2 rounded-lg border-2 border-theme bg-theme-soft font-bold text-center text-xs text-theme-main shadow-xs cursor-pointer';
              btnCozy.className = 'p-2 rounded-lg border subpanel-bg font-semibold text-center text-xs text-stone-500 hover:border-theme cursor-pointer';
            } else {
              btnCozy.className = 'p-2 rounded-lg border-2 border-theme bg-theme-soft font-bold text-center text-xs text-theme-main shadow-xs cursor-pointer';
              btnCompact.className = 'p-2 rounded-lg border subpanel-bg font-semibold text-center text-xs text-stone-500 hover:border-theme cursor-pointer';
            }
          }

          if (typeof this.applyGridLayout === 'function') {
            this.applyGridLayout('tab' + (state.activeTab || 1));
          } else if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
            window.GridEngine.applyGridLayout('tab' + (state.activeTab || 1));
          }
          if (typeof this.initGridAutoObservers === 'function') {
            this.initGridAutoObservers();
          } else if (window.GridEngine && typeof window.GridEngine.initGridAutoObservers === 'function') {
            window.GridEngine.initGridAutoObservers();
          }
        },

        scrollToToday() {
          const el = document.getElementById('todayFocusContainer');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            this.showToast('Enfocando panel de hoy.', 'info', 1200);
          }
        },

        renderCustomHabitsMusclesGrid(selectedMuscles = []) {
          const gridEl = document.getElementById('habitLinkedMusclesGrid');
          if (!gridEl || typeof ALL_MUSCLE_GROUPS === 'undefined') return;
          gridEl.innerHTML = ALL_MUSCLE_GROUPS.map(m => `
            <label class="flex items-center gap-1.5 p-1 rounded subpanel-bg border cursor-pointer hover:border-theme">
              <input type="checkbox" value="${m.id}" ${selectedMuscles.includes(m.id) ? 'checked' : ''} class="habit-linked-muscle-chk accent-theme-main" />
              <span class="truncate">${m.label.split('/')[0].trim()}</span>
            </label>
          `).join('');
        },

        openManageHabitsModal() {
          this.resetHabitForm();
          this.renderCustomHabitsList();
          this.renderCustomHabitsMusclesGrid([]);
          this.openModal('modalManageHabits');
        },



        toggleDailySlotsCustom(isChecked) {
          const row = document.getElementById('habitDailySlotsInputsRow');
          const actDaysBox = document.getElementById('habitActiveDaysStandardBox');

          if (row) row.classList.toggle('hidden', !isChecked);
          if (actDaysBox) actDaysBox.classList.toggle('hidden', isChecked);

          if (isChecked) {
            const slotsCount = Math.max(1, parseInt(document.getElementById('habitSlotsCount')?.value, 10) || 1);
            for (let d = 0; d < 7; d++) {
              const inp = document.getElementById('habitDailySlot_' + d);
              if (inp && (!inp.value || inp.value === '0')) {
                inp.value = slotsCount;
              }
            }
          }
          this.onHabitSlotsCountChange();
        },

        onHabitTypeChange(type, currentValues = {}) {
          const box = document.getElementById('habitParamsBox');
          if (!box) return;

          if (type === 'max_limit') {
            box.innerHTML = `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Tope Diario Máximo:</label>
                <input id="habitTargetDaily" type="number" step="0.1" value="${currentValues.targetDaily !== undefined ? currentValues.targetDaily : '1.0'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Tope Semanal Máximo:</label>
                <input id="habitTargetWeekly" type="number" step="0.5" value="${currentValues.targetWeekly !== undefined ? currentValues.targetWeekly : '7.0'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Unidad de Medida:</label>
                <input id="habitUnit" type="text" value="${currentValues.unit !== undefined ? currentValues.unit : 'h'}" placeholder="ej: h, min, veces" class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold focus:border-theme outline-none" />
              </div>
            `;
          } else if (type === 'min_accum') {
            box.innerHTML = `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Meta Mínima Semanal:</label>
                <input id="habitTargetWeekly" type="number" step="0.5" value="${currentValues.targetWeekly !== undefined ? currentValues.targetWeekly : '15'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Unidad de Medida:</label>
                <input id="habitUnit" type="text" value="${currentValues.unit !== undefined ? currentValues.unit : 'págs'}" placeholder="ej: págs, min, L" class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Meta Diaria Ref.:</label>
                <input id="habitTargetDaily" type="number" step="0.5" value="${currentValues.targetDaily !== undefined ? currentValues.targetDaily : '20'}" class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
            `;
          } else if (type === 'binary_check') {
            const currentSlots = (currentValues.slotsCount !== undefined && currentValues.slotsCount !== null) ? Math.max(1, Number(currentValues.slotsCount)) : 1;
            const currentDays = currentValues.targetWeeklyDays !== undefined ? currentValues.targetWeeklyDays : '7';
            const currentHour = currentValues.fixedHour || (currentValues.slotLabels && currentValues.slotLabels[0]) || '';
            const activeDays = Array.isArray(currentValues.activeDays) ? currentValues.activeDays : [0, 1, 2, 3, 4, 5, 6];
            const daysLetters = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
            const daysNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
            const hasCustomDaily = !!(currentValues.dailySlots && Array.isArray(currentValues.dailySlots));
            const rawDailySlots = hasCustomDaily ? currentValues.dailySlots : [currentSlots, currentSlots, currentSlots, currentSlots, currentSlots, currentSlots, currentSlots];
            const maxSlots = Math.max(currentSlots, ...(Array.isArray(currentValues.dailySlots) ? currentValues.dailySlots : [1]));

            box.innerHTML = `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Repeticiones / bloques habituales al día:</label>
                <input id="habitSlotsCount" type="number" min="1" step="1" value="${currentSlots}" oninput="app.onHabitSlotsCountChange()" onchange="app.onHabitSlotsCountChange()" class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" placeholder="1 = Sí/No tradicional" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Días Meta por Semana:</label>
                <input id="habitTargetWeeklyDays" type="number" min="1" max="7" step="1" value="${currentDays}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Modalidad:</label>
                <div id="habitSlotsModeLabel" class="py-2 text-[11px] font-semibold text-theme-main">${maxSlots > 1 ? `Multi-bloques (${maxSlots} repeticiones/día)` : 'Check Tradicional (1 bloque)'}</div>
              </div>

              <!-- Regla de Cumplimiento Diario (Multi-bloque) -->
              <div class="col-span-1 sm:col-span-3 space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Regla de Cumplimiento Diario (Multi-bloque):</label>
                <select id="habitCompletionRule" class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold text-xs focus:border-theme outline-none cursor-pointer">
                  <option value="proportional" ${(currentValues.completionRule === 'proportional' || !currentValues.completionRule) ? 'selected' : ''}>Proporcional (cada bloque suma su %, ej. 1 de 2 = 50%)</option>
                  <option value="all_required" ${currentValues.completionRule === 'all_required' ? 'selected' : ''}>Todos obligatorios (100% solo si se hacen todos los bloques)</option>
                  <option value="at_least_one" ${currentValues.completionRule === 'at_least_one' ? 'selected' : ''}>Flexible (con hacer al menos 1 bloque ya cuenta el día al 100%)</option>
                </select>
              </div>

              <!-- Selector de Bloques Variables por Día (L - D) -->
              <div class="col-span-1 sm:col-span-3 p-3 rounded-xl bg-theme-soft/30 border border-theme space-y-2">
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[11px] font-bold text-stone-900 dark:text-white">Bloques Variables por Día (L - D):</span>
                  </div>
                  <label class="inline-flex items-center gap-1.5 text-[10px] text-stone-600 dark:text-slate-300 font-bold cursor-pointer">
                    <input type="checkbox" id="habitUseDailySlots" onchange="app.toggleDailySlotsCustom(this.checked)" ${hasCustomDaily ? 'checked' : ''} class="w-3.5 h-3.5 accent-theme" />
                    <span>Personalizar por día</span>
                  </label>
                </div>
                
                <div id="habitDailySlotsInputsRow" class="${hasCustomDaily ? '' : 'hidden'} pt-1">
                  <div class="grid grid-cols-7 gap-1 text-center">
                    ${daysLetters.map((d, dIdx) => `
                      <div class="p-1 rounded-lg subpanel-bg border space-y-1">
                        <span class="block text-[10px] font-bold text-stone-500 font-mono">${d}</span>
                        <input type="number" min="0" max="20" id="habitDailySlot_${dIdx}" value="${rawDailySlots[dIdx] !== undefined ? rawDailySlots[dIdx] : currentSlots}" oninput="app.onHabitSlotsCountChange()" onchange="app.onHabitSlotsCountChange()" class="w-full py-1 text-center font-mono font-bold text-xs input-bg border rounded-lg focus:border-theme outline-none" title="${daysNames[dIdx]}" />
                      </div>
                    `).join('')}
                  </div>
                  <span class="block text-[9.5px] text-stone-500 dark:text-slate-400 mt-1.5 italic">Define cuántos bloques o repeticiones tendrá cada día (0 = día de descanso sin bloques).</span>
                </div>
              </div>

              <!-- Días de la Semana Activos -->
              <div id="habitActiveDaysStandardBox" class="${hasCustomDaily ? 'hidden' : ''} col-span-1 sm:col-span-3 p-2.5 rounded-xl bg-theme-soft/40 border border-theme space-y-1.5">
                <div class="flex items-center justify-between text-[10px] font-bold text-stone-700 dark:text-slate-200">
                  <span>Días de la semana en que aplica:</span>
                  <span id="habitActiveDaysSummary" class="text-[9.5px] font-mono text-theme-main font-bold">${activeDays.length === 7 ? 'Todos los días (7/7)' : activeDays.length + ' días seleccionados'}</span>
                </div>
                <div class="flex items-center gap-1.5">
                  ${daysLetters.map((d, dIdx) => {
                    const isActive = activeDays.includes(dIdx);
                    return `
                      <button type="button" onclick="app.toggleHabitActiveDay(${dIdx})" id="habitDayBtn_${dIdx}" class="flex-1 py-1 rounded-lg border font-mono font-bold text-[11px] text-center transition cursor-pointer ${isActive ? 'bg-theme-main text-white border-theme shadow-xs' : 'subpanel-bg text-stone-400 hover:border-theme'}">
                        ${d}
                      </button>
                    `;
                  }).join('')}
                </div>
                <input type="hidden" id="habitActiveDaysInput" value='${JSON.stringify(activeDays)}' />
              </div>

              <!-- Horarios opcionales por bloque (tanto para 1 bloque como para multi-bloque) -->
              <div id="habitSlotHoursWrapper" class="col-span-1 sm:col-span-3 p-2.5 rounded-xl subpanel-bg border space-y-2">
                <div class="flex items-center justify-between">
                  <label class="block text-[10px] font-bold text-stone-700 dark:text-slate-200 uppercase">Horarios opcionales por bloque:</label>
                  <span class="text-[9.5px] text-stone-400">Visibles en la matriz y en Hoy</span>
                </div>
                <div id="habitSlotsLabelsInputs" class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  ${Array.from({ length: maxSlots }).map((_, sIdx) => {
                    const labelVal = (currentValues.slotLabels && currentValues.slotLabels[sIdx]) || (sIdx === 0 ? currentHour : '');
                    return `
                      <div class="space-y-1">
                        <label class="block text-[9.5px] font-mono font-bold text-stone-600 dark:text-slate-300">
                          ${maxSlots > 1 ? `Bloque ${sIdx + 1}:` : 'Hora del Bloque:'}
                        </label>
                        <input type="time" id="habitSlotLabel_${sIdx}" value="${labelVal}" class="habit-slot-time-input w-full px-2.5 py-1.5 input-bg border rounded-xl font-mono text-center font-bold text-xs focus:border-theme outline-none" />
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          } else if (type === 'target_range') {
            box.innerHTML = `
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Valor Diana Óptimo:</label>
                <input id="habitTargetCenter" type="number" step="1" value="${currentValues.targetCenter !== undefined ? currentValues.targetCenter : '8'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Margen Aceptable (±):</label>
                <input id="habitTargetMargin" type="number" step="0.5" value="${currentValues.targetMargin !== undefined ? currentValues.targetMargin : '0.5'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
              <div class="space-y-1">
                <label class="block text-[10px] font-bold text-slate-400 uppercase">Días Meta Semanales:</label>
                <input id="habitTargetWeeklyDays" type="number" min="1" max="7" step="1" value="${currentValues.targetWeeklyDays !== undefined ? currentValues.targetWeeklyDays : '6'}" required class="w-full px-2.5 py-1.5 input-bg border rounded-xl font-bold font-mono focus:border-theme outline-none" />
              </div>
            `;
          }
        },

        saveCustomHabit() {
          const editId = document.getElementById('habitEditId')?.value || '';
          const name = document.getElementById('habitNameInput')?.value.trim();
          if (!name) return;
          const type = document.getElementById('habitTypeSelect')?.value || 'max_limit';
          const icon = document.getElementById('habitIconInput')?.value || 'star';
          const emoji = document.getElementById('habitEmojiInput')?.value || '⭐';
          const isReminderOnly = !!document.getElementById('habitIsReminderOnly')?.checked;
          const linkedRunSystem = document.getElementById('habitLinkedRunSystem')?.value || 'none';
          const linkedMuscles = Array.from(document.querySelectorAll('.habit-linked-muscle-chk:checked')).map(el => el.value);

          if (!state.customHabits) state.customHabits = [];

          let habitData = {
            id: editId || 'h_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            name,
            type,
            icon,
            iconId: icon,
            emoji,
            active: true,
            isReminderOnly,
            linkedRunSystem,
            linkedMuscles
          };

          if (type === 'max_limit') {
            habitData.targetDaily = Number(document.getElementById('habitTargetDaily')?.value) || 1.0;
            habitData.targetWeekly = Number(document.getElementById('habitTargetWeekly')?.value) || 7.0;
            habitData.unit = document.getElementById('habitUnit')?.value.trim() || 'h';
          } else if (type === 'min_accum') {
            habitData.targetWeekly = Number(document.getElementById('habitTargetWeekly')?.value) || 10;
            habitData.targetDaily = Number(document.getElementById('habitTargetDaily')?.value) || 1.0;
            habitData.unit = document.getElementById('habitUnit')?.value.trim() || 'u';
          } else if (type === 'binary_check') {
            const useDailySlots = !!document.getElementById('habitUseDailySlots')?.checked;
            if (useDailySlots) {
              const dSlots = [];
              for (let d = 0; d < 7; d++) {
                const el = document.getElementById('habitDailySlot_' + d);
                dSlots.push(el ? Math.max(0, parseInt(el.value, 10) || 0) : 1);
              }
              habitData.dailySlots = dSlots;
              habitData.slotsCount = Math.max(...dSlots, 1);
              habitData.activeDays = dSlots.map((s, idx) => s > 0 ? idx : -1).filter(idx => idx !== -1);
            } else {
              habitData.slotsCount = Math.max(1, parseInt(document.getElementById('habitSlotsCount')?.value, 10) || 1);
              try {
                const activeDaysStr = document.getElementById('habitActiveDaysInput')?.value;
                habitData.activeDays = activeDaysStr ? JSON.parse(activeDaysStr) : [0, 1, 2, 3, 4, 5, 6];
              } catch (e) {
                habitData.activeDays = [0, 1, 2, 3, 4, 5, 6];
              }
            }
            habitData.targetWeeklyDays = Math.max(1, parseInt(document.getElementById('habitTargetWeeklyDays')?.value, 10) || 7);
            habitData.completionRule = document.getElementById('habitCompletionRule')?.value || 'proportional';
            
            const maxSlots = habitData.slotsCount || 1;
            const labels = [];
            for (let i = 0; i < maxSlots; i++) {
              const lEl = document.getElementById('habitSlotLabel_' + i);
              labels.push(lEl ? lEl.value.trim() : '');
            }
            habitData.slotLabels = labels;
            habitData.fixedHour = labels[0] || '';
          } else if (type === 'target_range') {
            habitData.targetCenter = Number(document.getElementById('habitTargetCenter')?.value) || 8.0;
            habitData.targetMargin = Number(document.getElementById('habitTargetMargin')?.value) || 1.0;
            habitData.targetWeeklyDays = Math.max(1, parseInt(document.getElementById('habitTargetWeeklyDays')?.value, 10) || 6);
            habitData.unit = document.getElementById('habitUnit')?.value.trim() || 'h';
          }

          if (editId) {
            const idx = state.customHabits.findIndex(h => h.id === editId);
            if (idx !== -1) {
              state.customHabits[idx] = Object.assign({}, state.customHabits[idx], habitData);
            }
            this.showToast('Hábito actualizado correctamente.', 'success', 1500);
          } else {
            state.customHabits.push(habitData);
            this.showToast('Nuevo hábito creado correctamente.', 'success', 1500);
          }

          this.resetHabitForm();
          this.renderCustomHabitsList();
          renderDailyHabits();
          renderTab2();
          renderHeaderAndKPIs();
          renderTab4();
          updateHeaderDailyProgress();
          saveState();
        },

        editCustomHabit(id) {
          const h = (state.customHabits || []).find(item => item.id === id);
          if (!h) return;
          const editIdEl = document.getElementById('habitEditId');
          const nameEl = document.getElementById('habitNameInput');
          const typeEl = document.getElementById('habitTypeSelect');
          const cancelBtn = document.getElementById('habitCancelEditBtn');
          const submitBtn = document.getElementById('habitSubmitBtn');
          const remChk = document.getElementById('habitIsReminderOnly');

          if (editIdEl) editIdEl.value = h.id;
          if (nameEl) nameEl.value = h.name;
          if (typeEl) typeEl.value = h.type;
          if (cancelBtn) cancelBtn.classList.remove('hidden');
          if (submitBtn) submitBtn.textContent = 'Actualizar Hábito';
          if (remChk) remChk.checked = !!h.isReminderOnly;
          const runSysEl = document.getElementById('habitLinkedRunSystem');
          if (runSysEl) runSysEl.value = h.linkedRunSystem || 'none';
          this.renderCustomHabitsMusclesGrid(h.linkedMuscles || []);

          const iconInput = document.getElementById('habitIconInput');
          const emojiInput = document.getElementById('habitEmojiInput');
          const previewEl = document.getElementById('habitIconPreview');
          if (iconInput) iconInput.value = h.icon || 'star';
          if (emojiInput) emojiInput.value = h.emoji || '⭐';
          if (previewEl) previewEl.innerHTML = typeof renderItemIcon === 'function' ? renderItemIcon(h.icon || 'star', 'w-5 h-5 text-theme-main') : (h.emoji || '⭐');

          this.onHabitTypeChange(h.type, h);
          this.openModal('modalManageHabits');
          const form = document.getElementById('customHabitForm');
          if (form) form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },

        resetHabitForm() {
          const form = document.getElementById('customHabitForm');
          if (form) form.reset();
          const editIdEl = document.getElementById('habitEditId');
          const titleEl = document.getElementById('habitModalTitle');
          const cancelBtn = document.getElementById('habitCancelEditBtn');
          const submitBtn = document.getElementById('habitSubmitBtn');
          const remChk = document.getElementById('habitIsReminderOnly');
          const nameInp = document.getElementById('habitNameInput');
          if (editIdEl) editIdEl.value = '';
          if (titleEl) titleEl.textContent = 'Nuevo Hábito Personalizado';
          if (cancelBtn) cancelBtn.classList.add('hidden');
          if (submitBtn) submitBtn.textContent = 'Guardar Hábito';
          if (remChk) remChk.checked = false;
          if (nameInp) nameInp.value = '';
          const runSysEl = document.getElementById('habitLinkedRunSystem');
          if (runSysEl) runSysEl.value = 'none';
          this.renderCustomHabitsMusclesGrid([]);

          const iconInput = document.getElementById('habitIconInput');
          const emojiInput = document.getElementById('habitEmojiInput');
          const previewEl = document.getElementById('habitIconPreview');
          if (iconInput) iconInput.value = 'star';
          if (emojiInput) emojiInput.value = '⭐';
          if (previewEl) previewEl.innerHTML = typeof renderItemIcon === 'function' ? renderItemIcon('star', 'w-5 h-5 text-theme-main') : '⭐';

          const typeEl = document.getElementById('habitTypeSelect');
          if (typeEl) {
            typeEl.value = 'max_limit';
            this.onHabitTypeChange('max_limit');
          }
        },

        async deleteCustomHabit(id) {
          const habit = (state.customHabits || []).find(h => h.id === id);
          if (!habit) return;

          const confirmed = await this.showConfirm({
            title: 'Eliminar Hábito',
            message: `¿Deseas eliminar definitivamente el hábito "${habit.name}"?\n(Los registros de semanas archivadas se conservarán en el historial).`,
            confirmText: 'Eliminar Hábito',
            cancelText: 'Cancelar',
            isDanger: true
          });
          if (!confirmed) return;

          pushUndo('Eliminar hábito personalizado');
          state.customHabits = (state.customHabits || []).filter(h => h.id !== id);
          this.resetHabitForm();
          this.renderCustomHabitsList();
          renderTab2();
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.showToast(`Hábito "${habit.name}" eliminado.`, 'info');
        },

        renderManageHabitsList() {
          return this.renderCustomHabitsList();
        },

        renderCustomHabitsList() {
          const listEl = document.getElementById('customHabitsManagerList');
          if (!listEl) return;
          const habits = state.customHabits || [];
          if (habits.length === 0) {
            listEl.innerHTML = `<span class="text-[11px] text-stone-400 dark:text-slate-500 italic block py-2 text-center">— Sin hábitos personalizados creados aún —</span>`;
            return;
          }

          listEl.innerHTML = habits.map(h => {
            const isActive = h.active !== false;
            let typeLabel = 'Tipo A: Límite Máximo';
            let detail = `Tope: ${h.targetDaily || 1}${h.unit || 'h'}/día`;
            if (h.type === 'min_accum') {
              typeLabel = 'Tipo B: Meta Acumulativa';
              detail = `Meta: ${h.targetWeekly || 10} ${h.unit || ''}/sem`;
            } else if (h.type === 'binary_check') {
              typeLabel = 'Tipo C: Check Diario';
              detail = `Meta: ${h.targetWeeklyDays || 7} días/sem`;
            } else if (h.type === 'target_range') {
              typeLabel = 'Tipo D: Diana Óptima';
              detail = `Diana: ${h.targetCenter || 0} ± ${h.targetMargin || 0} (${h.targetWeeklyDays || 6}d)`;
            }

            return `
              <div data-habit-id="${h.id}" oncontextmenu="app.openCustomHabitActionsMenu(event, '${h.id}'); return false;" class="flex items-center justify-between p-2 rounded-xl subpanel-bg border ${isActive ? 'border-stone-300 dark:border-slate-700' : 'opacity-60 border-dashed'} cursor-pointer">
                <div class="flex items-center gap-2.5 truncate min-w-0">
                  <span class="w-8 h-8 rounded-lg subpanel-bg border border-theme/20 flex items-center justify-center text-theme-main shrink-0">
                    ${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-4 h-4 text-theme-main')}
                  </span>
                  <div class="truncate">
                    <span class="font-bold block truncate text-stone-900 dark:text-white">${escapeHtml(h.name)}</span>
                    <span class="text-[9.5px] text-stone-500 dark:text-slate-400">${typeLabel} • ${detail}</span>
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0 ml-2">
                  <button type="button" onclick="app.toggleCustomHabit('${h.id}')" class="px-2 py-1 rounded-lg text-[10px] font-bold ${isActive ? 'bg-theme-positive-soft text-theme-positive dark:text-theme-positive border border-theme-positive' : 'bg-stone-200 dark:bg-slate-800 text-stone-500'}">
                    ${isActive ? 'Activo' : 'Pausado'}
                  </button>
                  <button type="button" onclick="app.editCustomHabit('${h.id}')" class="p-1 rounded-lg hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-500" title="Editar">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </button>
                  <button type="button" onclick="app.deleteCustomHabit('${h.id}')" class="p-1 rounded-lg hover:bg-stone-200 dark:hover:bg-slate-800 text-theme-negative" title="Eliminar">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  </button>
                  <button type="button" onclick="app.openCustomHabitActionsMenu(event, '${h.id}')" oncontextmenu="app.openCustomHabitActionsMenu(event, '${h.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                </div>
              </div>
            `;
          }).join('');
        },

        // --- REGISTRO DE DATOS DE HÁBITOS PERSONALIZADOS EN EL DÍA ---
        setHabitDayValue(dayIdx, habitId, val) {
          this.ensureEditableWeek();
          const w = getActiveWeek();
          if (!w) return;
          if (!w.customHabitsData) w.customHabitsData = {};
          if (!Array.isArray(w.customHabitsData[habitId])) {
            w.customHabitsData[habitId] = [null, null, null, null, null, null, null];
          }
          w.customHabitsData[habitId][dayIdx] = val === '' ? null : (isNaN(val) ? val : parseFloat(val));
          renderDailyHabits();
          renderHeaderAndKPIs();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },

        toggleHabitDayCheck(dayIdx, habitId) {
          this.ensureEditableWeek();
          playTickSound();
          const w = getActiveWeek();
          if (!w) return;
          if (!w.customHabitsData) w.customHabitsData = {};
          if (!Array.isArray(w.customHabitsData[habitId])) {
            w.customHabitsData[habitId] = [null, null, null, null, null, null, null];
          }
          const cur = w.customHabitsData[habitId][dayIdx];
          w.customHabitsData[habitId][dayIdx] = cur ? null : true;
          renderDailyHabits();
          renderHeaderAndKPIs();
          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
            window.WidgetsRegistry.syncAllClones();
          }
          saveState();
        },

        toggleWidgetPin(cardId) {
          if (window.GridEngine && window.GridEngine.toggleWidgetPin) return window.GridEngine.toggleWidgetPin(cardId);
          if (window.WorkspacesManager) return window.WorkspacesManager.toggleWidgetPin(cardId);
        },
        toggleCompactMode(cardId) {
          if (window.GridEngine && window.GridEngine.toggleCompactMode) return window.GridEngine.toggleCompactMode(cardId);
          if (window.PolymorphicCards) return window.PolymorphicCards.toggleCompactMode(cardId);
        },
        snapCardToIdeal(cardId) {
          if (window.GridEngine && window.GridEngine.snapCardToIdeal) return window.GridEngine.snapCardToIdeal(cardId);
        },
        sendWidgetToDrawer(cardId) {
          if (window.GridEngine && window.GridEngine.sendWidgetToDrawer) return window.GridEngine.sendWidgetToDrawer(cardId);
        },
        sendWidgetToDock(cardId) {
          if (window.GridEngine && window.GridEngine.sendWidgetToDock) return window.GridEngine.sendWidgetToDock(cardId);
        },
        compactGrid(tabKeyOrLayout, showToast = true) {
          if (window.GridEngine && window.GridEngine.compactGrid) return window.GridEngine.compactGrid(tabKeyOrLayout, showToast);
        },
        applyThreeInRowPreset(tabKey) {
          if (window.GridEngine && window.GridEngine.applyThreeInRowPreset) return window.GridEngine.applyThreeInRowPreset(tabKey);
        },
        applyFiftyFiftyPreset(tabKey) {
          if (window.GridEngine && window.GridEngine.applyFiftyFiftyPreset) return window.GridEngine.applyFiftyFiftyPreset(tabKey);
        },
        applyFullWidthPreset(tabKey) {
          if (window.GridEngine && window.GridEngine.applyFullWidthPreset) return window.GridEngine.applyFullWidthPreset(tabKey);
        },
        locateWidgetOnBoard(id) {
          if (window.GridEngine && window.GridEngine.locateWidgetOnBoard) return window.GridEngine.locateWidgetOnBoard(id);
        },
        resetToDefaultLayout() {
          if (window.GridEngine && window.GridEngine.resetToDefaultLayout) return window.GridEngine.resetToDefaultLayout();
        },
        restoreFactoryWorkspaces() {
          if (window.WorkspacesManager && window.WorkspacesManager.restoreFactoryWorkspaces) return window.WorkspacesManager.restoreFactoryWorkspaces();
        },
        applyGridLayout(tabKey) {
          if (window.GridEngine && window.GridEngine.applyGridLayout) return window.GridEngine.applyGridLayout(tabKey);
        },
        renderBoardEditHandles(tabKey) {
          if (window.GridEngine && window.GridEngine.renderBoardEditHandles) return window.GridEngine.renderBoardEditHandles(tabKey);
        },
        rebalanceTab1Layout() {
          if (window.GridEngine && window.GridEngine.rebalanceTab1Layout) return window.GridEngine.rebalanceTab1Layout();
        },
        initGridAutoObservers() {
          if (window.GridEngine && window.GridEngine.initGridAutoObservers) return window.GridEngine.initGridAutoObservers();
        },
        toggleBoardCardMenu(cardId, event, isSidebar = false) {
          if (window.GridEngine && window.GridEngine.toggleBoardCardMenu) return window.GridEngine.toggleBoardCardMenu(cardId, event, isSidebar);
        },
        toggleCustomHabit(id) {
          const habit = (state.customHabits || []).find(h => h.id === id);
          if (!habit) return;
          pushUndo(habit.active !== false ? 'Pausar hábito personalizado' : 'Activar hábito personalizado');
          habit.active = (habit.active === false);
          this.renderCustomHabitsList();
          renderTab2();
          renderDailyHabits();
          renderHeaderAndKPIs();
          saveState();
          this.showToast(`Hábito "${habit.name}" ${habit.active ? 'activado' : 'pausado'}.`, 'info');
        },
        moveCardFromSidebarToGrid(cardId) {
          if (window.GridEngine && window.GridEngine.moveCardFromSidebarToGrid) return window.GridEngine.moveCardFromSidebarToGrid(cardId);
        },
        moveCardToSidebar(cardId, keepOnGrid = false) {
          if (window.GridEngine && window.GridEngine.moveCardToSidebar) return window.GridEngine.moveCardToSidebar(cardId, keepOnGrid);
        },
        toggleWidgetCompact(cardId) {
          if (window.GridEngine && window.GridEngine.toggleWidgetCompact) return window.GridEngine.toggleWidgetCompact(cardId);
          if (window.PolymorphicCards) return window.PolymorphicCards.toggleCompactMode(cardId);
        },
        adjustCardSpan(cardId, delta) {
          if (window.GridEngine && window.GridEngine.adjustCardSpan) return window.GridEngine.adjustCardSpan(cardId, delta);
        },
        renderWidgetsDrawer(cat) {
          if (window.GridEngine && window.GridEngine.renderWidgetsDrawer) return window.GridEngine.renderWidgetsDrawer(cat);
        },
        startMiniWidgetDrag(event, id) {
          if (window.GridEngine && window.GridEngine.startMiniWidgetDrag) return window.GridEngine.startMiniWidgetDrag(event, id);
        },
        addInactiveWidgetToGrid(widgetId, col, row, colSpan, rowSpan) {
          if (window.GridEngine && window.GridEngine.addInactiveWidgetToGrid) return window.GridEngine.addInactiveWidgetToGrid(widgetId, col, row, colSpan, rowSpan);
        },
        addWidgetToDock(widgetId) {
          if (window.GridEngine && window.GridEngine.addWidgetToDock) return window.GridEngine.addWidgetToDock(widgetId);
        },
        removeWidgetFromDock(widgetId) {
          if (window.GridEngine && window.GridEngine.removeWidgetFromDock) return window.GridEngine.removeWidgetFromDock(widgetId);
        },
        applyDeviceProfile(profileId) {
          if (window.GridEngine && window.GridEngine.applyDeviceProfile) return window.GridEngine.applyDeviceProfile(profileId);
        },
        deleteDeviceProfile(profileId) {
          if (window.GridEngine && window.GridEngine.deleteDeviceProfile) return window.GridEngine.deleteDeviceProfile(profileId);
        }
      };

      function showUndoToast(msg) {
        const toast = document.getElementById('undoToast');
        document.getElementById('undoToastMessage').textContent = msg;
        toast.classList.remove('hidden');
        clearTimeout(undoTimeout);
        undoTimeout = setTimeout(() => toast.classList.add('hidden'), 5000);
      }

      // REGISTRO ÚNICO DE ATAJOS DE TECLADO (FUENTE DE VERDAD SIN COLISIONES)
      const SHORTCUTS_REGISTRY = [
        { combo: 'Ctrl+K', label: 'Paleta de Comandos 2.0', category: 'global' },
        { combo: 'Ctrl+S', label: 'Guardar / Sincronizar ahora', category: 'global' },
        { combo: 'Ctrl+Z', label: 'Deshacer última acción', category: 'global' },
        { combo: '1-9', label: 'Cambiar de Ventana', category: 'nav' },
        { combo: 'ArrowLeft/ArrowRight', label: 'Semana anterior / siguiente', category: 'nav' },
        { combo: 'T', label: 'Ir a semana actual (Hoy)', category: 'nav' },
        { combo: 'B', label: 'Abrir / Cerrar Panel Lateral', category: 'nav' },
        { combo: 'V', label: 'Galería Visual de Vistas', category: 'nav' },
        { combo: 'E', label: 'Modo Edición / Diseño', category: 'nav' },
        { combo: 'N', label: 'Nuevo gasto rápido', category: 'action' },
        { combo: 'Q', label: 'Nueva tarea rápida', category: 'action' },
        { combo: 'D', label: 'Cierre del Día Pro', category: 'action' },
        { combo: 'L', label: 'Alternar Tema Claro / Oscuro', category: 'action' },
        { combo: 'G', label: 'Gestionar hábitos y metas', category: 'action' },
        { combo: 'Z', label: 'Escenario de Foco Pomodoro', category: 'focus' },
        { combo: 'Shift+Z', label: 'Panel Pomodoro en Dock', category: 'focus' },
        { combo: 'P', label: 'Iniciar / Pausar Pomodoro', category: 'focus' },
        { combo: '?', label: 'Mostrar mapa de atajos', category: 'help' },
        { combo: 'Escape', label: 'Cerrar capa superior (LIFO)', category: 'help' }
      ];
      if (typeof window !== 'undefined') window.SHORTCUTS_REGISTRY = SHORTCUTS_REGISTRY;

      // ATAJOS DE TECLADO
      window.addEventListener('keydown', (e) => {
        const tag = (e.target.tagName || '').toLowerCase();
        const id = e.target.id || '';

        // Global Ctrl+K / Cmd+K (Paleta de Comandos Rápida)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          app.openCommandPalette();
          return;
        }

        // Global Ctrl+S / Cmd+S (Guardado manual instantáneo)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          app.manualQuickSave();
          return;
        }

        // Global Ctrl+Z / Cmd+Z (Deshacer)
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          const isTyping = tag === 'input' || tag === 'textarea';
          if (!isTyping) {
            e.preventDefault();
            app.triggerUndo();
            return;
          }
        }

        if (tag === 'input' || tag === 'select' || tag === 'textarea') {
          if (e.key === 'Escape') {
            if (id === 'focusTaskSearchInput') {
              e.target.blur();
              app.closeFocusTaskPicker();
              return;
            }
            e.target.blur();
            app.closeTopOverlay();
          } else if (e.key === 'Enter') {
            if (id === 'quickAmount' || id === 'quickConcept') {
              e.preventDefault();
              app.submitQuickExpense();
            } else if (id === 'dockExpenseAmount' || id === 'dockExpenseConcept') {
              e.preventDefault();
              app.submitDockExpense();
            } else if (id === 'tab3InlineAmount' || id === 'tab3InlineConcept') {
              e.preventDefault();
              app.submitTab3InlineExpense();
            } else if (id === 'newListItemInput' || id === 'newListItemNote') {
              e.preventDefault();
              app.addNewListItem();
            } else if (id.startsWith('editExpense')) {
              e.preventDefault();
              app.saveEditedExpense();
            } else if (id.startsWith('editListItem')) {
              e.preventDefault();
              app.saveEditedListItem();
            }
          }
          return;
        }

        const shortcutsModal = document.getElementById('modalShortcuts');
        const isShortcutsOpen = shortcutsModal && !shortcutsModal.classList.contains('hidden');
        const zenModalEl = document.getElementById('zenModal');
        const isZenOpen = zenModalEl && !zenModalEl.classList.contains('hidden');

        // Escape siempre funciona sobre cualquier capa (orden LIFO)
        if (e.key === 'Escape') {
          const fpDd = document.getElementById('focusTaskPickerDropdown');
          if (fpDd && !fpDd.classList.contains('hidden')) {
            app.closeFocusTaskPicker();
            return;
          }
          if (selectedListItemIds.size > 0 || selectionModeActive) {
            app.clearListSelection();
            return;
          }
          app.closeTopOverlay();
          return;
        }

        // Espacio controla Iniciar/Pausar dentro del Escenario de Foco (salvo si se escribe en un input)
        if (e.code === 'Space' && isZenOpen) {
          const act = document.activeElement;
          const inText = act && (act.tagName === 'INPUT' || act.tagName === 'TEXTAREA' || act.tagName === 'SELECT' || act.isContentEditable);
          if (!inText) {
            e.preventDefault();
            app.togglePomo();
            return;
          }
        }

        // Bloquear atajos de una sola tecla mientras haya un modal abierto (salvo cerrar modalShortcuts con ?)
        const hasBlockingModal = !!document.querySelector('.fixed[id^="modal"]:not(.hidden), #closeWeekModal:not(.hidden), #backupModal:not(.hidden), #customMuscleModal:not(.hidden), #calendarImportModal:not(.hidden), #zenModal:not(.hidden), #customDatePickerModal:not(.hidden)');
        if (hasBlockingModal) {
          if ((e.key === '?' || (e.key === '/' && e.shiftKey)) && isShortcutsOpen) {
            e.preventDefault();
            app.closeModal('modalShortcuts');
          }
          return;
        }

        const k = e.key.toLowerCase();
        if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key >= '1' && e.key <= '9') {
          const targetIdx = parseInt(e.key, 10) - 1;
          if (window.WorkspacesManager && window.WorkspacesManager.switchWorkspaceByIndex) {
            window.WorkspacesManager.switchWorkspaceByIndex(targetIdx);
          } else {
            app.switchTab(targetIdx + 1);
          }
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          app.navWeek(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          app.navWeek(1);
        } else if (k === 't' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          e.preventDefault();
          app.returnToActiveWeek();
          app.scrollToToday();
        } else if (k === 'l' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.toggleTheme();
        } else if (k === 'v' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (typeof app.openViewGalleryModal === 'function') app.openViewGalleryModal();
          else app.toggleViewSwitcherPopover();
        } else if (k === 'b' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.toggleSidebar();
        } else if (k === 'e' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.toggleBoardEdit();
        } else if (k === 'p' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.togglePomo();
        } else if (k === 'g' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.openManageHabitsModal();
        } else if (k === 'n' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.toggleDockExpense();
        } else if (k === 'q' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.toggleDockQuickTask();
        } else if (k === 'd' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          app.openDailyReviewModal();
        } else if (k === 'z' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (e.shiftKey) {
            app.toggleDockPomo();
          } else if (typeof app.openFocusStage === 'function') {
            app.openFocusStage();
          } else {
            app.toggleZen(true);
          }
        } else if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
          e.preventDefault();
          app.openShortcutsModal();
        }
      });

      // CERRAR MENÚ CONTEXTUAL AL HACER CLIC FUERA
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#focusTaskPickerWrap')) {
          app.closeFocusTaskPicker();
        }
        const isActionBtn = e.target.closest('[title="Más opciones"], [title="Más opciones de diseño"]');
        const isAnyMenu = e.target.closest('#listActionMenuPopover, #expenseActionMenuPopover, #habitActionMenuPopover, #classActionMenuPopover, #subjectActionMenuPopover, #workspaceTabActionMenuPopover, #boardCardMenuPopover, #baseModuleActionMenuPopover');
        if (!isActionBtn && !isAnyMenu) {
          app.closeAllContextMenus();
        }

        const palettePopover = document.getElementById('palettePickerPopover');
        if (palettePopover && !palettePopover.classList.contains('hidden')) {
          if (!palettePopover.contains(e.target) && !e.target.closest('#palettePickerBtn')) {
            app.closePalettePicker();
          }
        }

        const viewPop = document.getElementById('viewSwitcherPopover');
        if (viewPop && !viewPop.classList.contains('hidden')) {
          if (!viewPop.contains(e.target) && !e.target.closest('#headerViewSwitcherBtn')) {
            app.closeViewSwitcherPopover();
          }
        }

        const utilPop = document.getElementById('headerUtilitiesPopover');
        if (utilPop && !utilPop.classList.contains('hidden')) {
          if (!utilPop.contains(e.target) && !e.target.closest('#headerUtilitiesBtn')) {
            app.closeHeaderUtilitiesPopover();
          }
        }

        const helpPop = document.getElementById('quickHelpPopover');
        if (helpPop && !helpPop.classList.contains('hidden')) {
          if (!helpPop.contains(e.target) && !e.target.closest('[data-quick-help-trigger="true"]')) {
            app.closeQuickHelpPopover();
          }
        }
      });

      // GESTIÓN DE MENÚS CONTEXTUALES (CLIC DERECHO EN ELEMENTOS Y MÓDULOS)
      document.addEventListener('contextmenu', (e) => {
        // 1. Elementos internos con menús contextuales específicos (tareas, gastos, hábitos, clases, asignaturas, pestañas, módulos base)
        const isInnerContextItem = e.target.closest('[data-item-id], [data-expense-id], [data-habit-id], [data-class-id], [data-subject-id], [data-base-module-key], #modularTogglesRow, #modularTogglesRow *, #workspacesNavBar button, #listActionMenuPopover, #expenseActionMenuPopover, #habitActionMenuPopover, #classActionMenuPopover, #subjectActionMenuPopover, #workspaceTabActionMenuPopover, #boardCardMenuPopover, #baseModuleActionMenuPopover, button, input, select, textarea');
        if (isInnerContextItem && !isInnerContextItem.matches('.editorial-card, [data-widget-id]')) {
          return;
        }

        // 2. Clic derecho sobre un módulo/cuadro en la cuadrícula o barra lateral para opciones de edición rápida
        const card = e.target.closest('.editorial-card, [data-widget-id], .card-edit-mode, .board-edit-header-bar, #tab1MainGrid > div, #workspaceGrid > div, #sidebarWidgetsContainer > div');
        if (card) {
          e.preventDefault();
          e.stopPropagation();
          app.closeAllContextMenus();
          const cardId = card.getAttribute('data-widget-id') || 
            (card.closest('[data-widget-id]') ? card.closest('[data-widget-id]').getAttribute('data-widget-id') : null) || 
            (window.WidgetsRegistry && window.WidgetsRegistry.getWidgetDef(card.id) ? card.id : null) || 
            card.id;
          const isSidebar = Boolean(card.closest('#workspaceSidebar, #sidebarWidgetsContainer'));
          if (cardId && window.GridEngine && typeof window.GridEngine.toggleBoardCardMenu === 'function') {
            window.GridEngine.toggleBoardCardMenu(cardId, e, isSidebar);
          }
          return;
        }

        app.closeAllContextMenus();
      });

      // SOPORTE DE RUEDA DE RATÓN EN INPUTS NUMÉRICOS (ENFOCADOS O EN MODO COMPACTO)
      document.addEventListener('wheel', (e) => {
        const target = e.target;
        if (target && target.tagName === 'INPUT' && target.type === 'number') {
          if (document.activeElement === target || target.closest('.card-mode-compact')) {
            e.preventDefault();
            const step = parseFloat(target.step) || 1;
            const min = target.min !== '' ? parseFloat(target.min) : -Infinity;
            const max = target.max !== '' ? parseFloat(target.max) : Infinity;
            let val = parseFloat(target.value) || 0;
            if (e.deltaY < 0) {
              val = Math.min(max, Math.round((val + step) * 100) / 100);
            } else {
              val = Math.max(min, Math.round((val - step) * 100) / 100);
            }
            target.value = val;
            target.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      }, { passive: false });

      // INICIALIZADOR ROBUSTO
      Object.assign(window, { app });

      function checkWeekRollover() {
        const curWk = state.weeks[state.currentWeek];
        const overdue = isWeekOverdue(state.currentWeek);
        if (overdue && (!curWk || !curWk.isClosed)) {
          // Si la semana activa ya venció, abrir el modal de cerrar semana
          setTimeout(() => {
            const closeModalEl = document.getElementById('closeWeekModal');
            if (closeModalEl && closeModalEl.classList.contains('hidden')) {
              app.openCloseWeekModal();
            }
          }, 450);
        }
      };
      if (typeof GridEngine !== 'undefined') Object.assign(app, GridEngine);
      if (typeof window !== 'undefined') {
        if (window.GridEngine) Object.assign(app, window.GridEngine);
        if (window.WorkspacesManager) Object.assign(app, window.WorkspacesManager);
        if (window.PolymorphicCards) Object.assign(app, window.PolymorphicCards);
        window.app = app;
      }

      function boot() {
        loadState();
        if (typeof processMonthlyFixedCycle === 'function') {
          const cycleRes = processMonthlyFixedCycle(state, new Date());
          if (cycleRes && cycleRes.autoChargedCount > 0) {
            saveState();
            setTimeout(() => {
              app.showToast(`Auto-cargados ${cycleRes.autoChargedCount} recibo(s) fijo(s): ${cycleRes.autoChargedTotal.toFixed(2)} €`, 'info', 4000);
            }, 600);
          }
        }
        if (window.WorkspacesManager && typeof window.WorkspacesManager.ensureViews === 'function') {
          window.WorkspacesManager.ensureViews();
        }
        // Limpieza de banners cerrados persistidos en sesiones previas para que reaparezcan al recargar si hay tareas pendientes
        if (state && state.ui && state.ui.dismissedBanners) {
          delete state.ui.dismissedBanners;
        }
        try {
          sessionStorage.removeItem('dismissedBanner_overdueMilestonesAlertBanner');
          sessionStorage.removeItem('dismissedBanner_featuredMilestoneBanner');
        } catch(e) {}
        // Migración de iconos vectoriales SVG para hábitos personalizados
        if (state && Array.isArray(state.customHabits)) {
          state.customHabits.forEach(h => {
            if (!h.iconId && h.icon) h.iconId = h.icon;
            if (!h.icon && h.iconId) h.icon = h.iconId;
          });
        }
        applyAccentPalette(state.themePalette || 'blue_red');
        app.switchTab(state.activeTab || 1);
        renderApp();
        if (typeof app.renderViewSwitcherUI === 'function') app.renderViewSwitcherUI();
        app.applyUiPreferences();
        updateHeaderDailyProgress();
        initAutoSaveDrive();
        updateGdriveUI();
        if (typeof updateHeaderPendingSyncBadge === 'function') updateHeaderPendingSyncBadge();
        if (gdriveUserEmail) {
          syncGdriveCloud(true, false, false, true);
        }
        if (typeof checkAndResumePomo === 'function') {
          checkAndResumePomo();
        } else if (state && state.pomo && state.pomo.isRunning) {
          pomoTimerInterval = setInterval(() => {
            syncPomoTime();
          }, 1000);
          syncPomoTime();
          requestPomoWakeLock();
        }
        registerServiceWorker();
        checkWeekRollover();

        // Mostrar introducción interactiva / onboarding si es un usuario o dispositivo nuevo
        const onboardingShown = localStorage.getItem('centro_onboarding_shown');
        const hasDriveSession = !!localStorage.getItem('gdrive_user_email');
        const weeksCount = Object.keys(state.weeks || {}).length;
        if (!state.activeAreasSetupDone && !onboardingShown && !hasDriveSession && weeksCount <= 1) {
          setTimeout(() => {
            app.openWelcomeIntroModal();
          }, 400);
        }
      }

      let _resizeBackdropTimer = null;
      let _lastDesktopViewport = (typeof window !== 'undefined') ? (window.innerWidth >= 1024) : true;
      window.addEventListener('resize', () => {
        if (_resizeBackdropTimer) clearTimeout(_resizeBackdropTimer);
        _resizeBackdropTimer = setTimeout(() => {
          const isNowDesktop = window.innerWidth >= 1024;
          if (typeof app !== 'undefined' && typeof app.updateMobileSheetBackdrop === 'function') {
            app.updateMobileSheetBackdrop();
          }
          if (isNowDesktop && window.innerWidth < 1440 && typeof app !== 'undefined') {
            const leftSb = document.getElementById('workspaceSidebar');
            const rightSb = document.getElementById('dockRightSidebar');
            const bothOpen = leftSb && !leftSb.classList.contains('hidden') && !leftSb.classList.contains('sidebar-collapsed') && rightSb && !rightSb.classList.contains('hidden');
            if (bothOpen && typeof app.toggleSidebar === 'function') {
              app.toggleSidebar(false);
            }
          }
          if (window.GridEngine && typeof window.GridEngine.applyGridLayout === 'function') {
            if (isNowDesktop !== _lastDesktopViewport || isNowDesktop) {
              _lastDesktopViewport = isNowDesktop;
              try { window.GridEngine.applyGridLayout(); } catch (_) {}
            }
          }
        }, 100);
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          // Re-sincronizar el reloj del Pomodoro con el tiempo real transcurrido durante la inactividad / bloqueo
          if (state && state.pomo && state.pomo.isRunning) {
            syncPomoTime();
            requestPomoWakeLock();
          }
          checkWeekRollover();
          renderHeaderAndKPIs();
          if (gdriveUserEmail && !(typeof hasLocalPendingSync === 'function' && hasLocalPendingSync())) {
            syncGdriveCloud(true, false, false, true);
          }
          // Comprobar activamente si hay una nueva versión del Service Worker en el servidor (tableta o móvil PWA)
          if ('serviceWorker' in navigator && swRegistration) {
            swRegistration.update().catch(() => {});
          }
        }
      });

      let swRegistration = null;
      function registerServiceWorker() {
        if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
          navigator.serviceWorker.register('./sw.js').then((reg) => {
            swRegistration = reg;

            // Si ya hay un worker esperando ser activado
            if (reg.waiting && navigator.serviceWorker.controller) {
              const banner = document.getElementById('pwaUpdateBanner');
              if (banner) banner.classList.remove('hidden');
            }

            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (newWorker) {
                newWorker.addEventListener('statechange', () => {
                  if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    const banner = document.getElementById('pwaUpdateBanner');
                    if (banner) banner.classList.remove('hidden');
                  }
                });
              }
            });

            // Forzar comprobación de versión cada 30 minutos mientras la app esté abierta
            setInterval(() => {
              reg.update().catch(() => {});
            }, 30 * 60 * 1000);
          }).catch((err) => {
            console.log('Service Worker no activo en entorno actual:', err);
          });
        }
      }

      // AUTO-HIDE DE CABECERA AL DESLIZAR HACIA ABAJO Y REAPARICIÓN AL DESLIZAR HACIA ARRIBA EN MÓVIL
      let lastScrollY = window.scrollY;
      let scrollAccumulator = 0;
      window.addEventListener('scroll', () => {
        if (window.innerWidth >= 640) return; // Solo en móviles
        const currentScrollY = window.scrollY;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        // Evitar rebote de cabecera al llegar al límite inferior del documento
        if (maxScroll > 0 && currentScrollY >= maxScroll - 48) {
          lastScrollY = currentScrollY;
          return;
        }
        const diff = currentScrollY - lastScrollY;
        const header = document.getElementById('mainAppHeader');
        if (!header) return;

        if (currentScrollY <= 20) {
          // Si estamos arriba del todo, siempre visible
          header.classList.remove('header-hidden');
          scrollAccumulator = 0;
        } else if (diff > 8) {
          // Deslizando hacia abajo: ocultar
          scrollAccumulator += diff;
          if (scrollAccumulator > 25) {
            header.classList.add('header-hidden');
          }
        } else if (diff < -6) {
          // Deslizando hacia arriba: reaparecer inmediatamente
          header.classList.remove('header-hidden');
          scrollAccumulator = 0;
        }
        lastScrollY = currentScrollY;
      }, { passive: true });

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
      } else {
        boot();
      }
