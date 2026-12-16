// CENTRO DE CONTROL - LISTS, TREE & CALENDAR
'use strict';

      function getAllUpcomingMilestones() {
        const listCategories = [
          { 
            key: 'entregas', 
            label: 'Entrega', 
            icon: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M9 12h6M9 16h6"/></svg>` 
          },
          { 
            key: 'notas', 
            label: 'Nota', 
            icon: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>` 
          },
          { 
            key: 'compras', 
            label: 'Compra', 
            icon: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>` 
          },
          { 
            key: 'objetivos', 
            label: 'Objetivo', 
            icon: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>` 
          }
        ];

        const milestones = [];
        const now = new Date();
        const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        listCategories.forEach(catInfo => {
          const items = state.lists[catInfo.key] || [];

          function scanItems(nodes, prefix = '', parentDone = false) {
            if (!Array.isArray(nodes)) return;
            nodes.forEach(node => {
              if (!node) return;
              const isDone = parentDone || node.done === true || node.status === 'done' || node.status === 'completed';
              const currentTitle = prefix ? `${prefix}: ${node.title}` : node.title;
              if (!node.isContainer && !isDone && node.date) {
                const [y, m, d] = node.date.split('-').map(Number);
                const deadlineDate = new Date(y, m - 1, d);
                let diffDays = Math.round((deadlineDate - todayZero) / 86400000);

                // Si la fecha es hoy pero la hora límite ya pasó, considerar atrasada (diffDays = -0.5)
                let isPastTimeToday = false;
                if (diffDays === 0 && node.time) {
                  const [th, tm] = node.time.split(':').map(Number);
                  if (!isNaN(th)) {
                    const targetTime = new Date(y, m - 1, d, th, isNaN(tm) ? 0 : tm, 0, 0);
                    if (now.getTime() > targetTime.getTime()) {
                      diffDays = -0.5;
                      isPastTimeToday = true;
                    }
                  }
                }

                milestones.push({
                  cat: catInfo.key,
                  id: node.id,
                  title: currentTitle,
                  date: node.date,
                  time: node.time || '',
                  note: node.note || '',
                  categoryLabel: catInfo.label,
                  categoryIcon: catInfo.icon,
                  diffDays: diffDays,
                  isPastTimeToday: isPastTimeToday,
                  deadlineDate: deadlineDate
                });
              }
              if (Array.isArray(node.children) && node.children.length > 0) {
                scanItems(node.children, currentTitle, isDone);
              }
            });
          }

          scanItems(items);
        });

        milestones.sort((a, b) => {
          const dtA = (a.date || '9999-99-99') + ' ' + (a.time || '00:00');
          const dtB = (b.date || '9999-99-99') + ' ' + (b.time || '00:00');
          return dtA.localeCompare(dtB);
        });
        return milestones;
      }

      function renderMilestoneWidget() {
        const allMilestones = getAllUpcomingMilestones();
        const overdueMilestones = allMilestones.filter(m => m.diffDays < 0);
        const upcomingMilestones = allMilestones.filter(m => m.diffDays >= 0);
        const nextDeadlineEl = document.getElementById('headerNextDeadlineWidget');
        const nextDeadlineDivider = document.getElementById('headerNextDeadlineDivider');
        const heroBanner = document.getElementById('featuredMilestoneBanner');
        const overdueBanner = document.getElementById('overdueMilestonesAlertBanner');

        const p = state.uiPreferences || {};
        const allowOverdue = (p.showOverdueAlert !== false);
        const allowUpcoming = (p.showUpcomingMilestone !== false);

        // 1. BANNER COMPACTO DE ENTREGAS ATRASADAS (1 LÍNEA)
        if (overdueBanner) {
          if (overdueMilestones.length > 0 && allowOverdue && !app.isBannerDismissed('overdueMilestonesAlertBanner')) {
            overdueBanner.classList.remove('hidden');
            overdueBanner.className = 'panel-bg border-l-4 border-l-theme-accent border rounded-xl px-2.5 py-1.5 shadow-sm text-xs transition-all';
            const oCount = overdueMilestones.length;
            const firstItem = overdueMilestones[0];
            const firstLabel = firstItem ? escapeHtml(firstItem.title) : '';

            overdueBanner.innerHTML = `
              <div class="flex items-center justify-between gap-2 flex-nowrap">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="px-1.5 py-0.5 rounded bg-theme-accent text-white font-mono font-bold text-[10px] shrink-0">${oCount} ATRASADA${oCount > 1 ? 'S' : ''}</span>
                  <span class="truncate font-semibold text-[11px] text-stone-800 dark:text-slate-200 cursor-pointer hover:underline" onclick="app.jumpToMilestone('${firstItem.cat}', '${firstItem.id}')" title="Ver en lista">${firstLabel}</span>
                  ${oCount > 1 ? `<span class="text-[10px] text-stone-500 dark:text-slate-400 font-mono shrink-0">+${oCount - 1}</span>` : ''}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="app.openOverdueMilestonesModal()" class="px-2 py-0.5 rounded-lg bg-theme-accent hover:opacity-90 text-white font-bold text-[10.5px] transition cursor-pointer">Revisar</button>
                  <button type="button" onclick="app.dismissBanner('overdueMilestonesAlertBanner')" class="px-1.5 py-0.5 rounded-lg subpanel-bg border hover:border-theme text-stone-500 hover:text-stone-900 dark:hover:text-white font-bold text-[10px] transition cursor-pointer" title="Ocultar aviso">✕</button>
                </div>
              </div>
            `;
          } else {
            overdueBanner.classList.add('hidden');
            overdueBanner.innerHTML = '';
          }
        }

        // 2. BANNER DE PRÓXIMO HITO FUTURO (CON BOTÓN DE CIERRE Y RECORDATORIO)
        if (upcomingMilestones.length === 0 || !allowUpcoming || app.isBannerDismissed('featuredMilestoneBanner')) {
          if (heroBanner) {
            heroBanner.classList.add('hidden');
            heroBanner.innerHTML = '';
          }
          if (nextDeadlineDivider) nextDeadlineDivider.classList.remove('hidden');
          if (nextDeadlineEl) {
            nextDeadlineEl.classList.remove('hidden');
            nextDeadlineEl.innerHTML = `<span class="text-stone-500 dark:text-slate-400 text-xs font-medium flex items-center gap-1.5"><svg class="w-3.5 h-3.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Sin entregas ni hitos próximos</span>`;
          }
          return;
        }

        const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
        const urgentUpcoming = upcomingMilestones.filter(m => m.diffDays <= 7);

        if (urgentUpcoming.length > 0) {
          if (nextDeadlineEl) {
            nextDeadlineEl.innerHTML = '';
            nextDeadlineEl.classList.add('hidden');
          }
          if (nextDeadlineDivider) nextDeadlineDivider.classList.add('hidden');

          const uCount = urgentUpcoming.length;
          const uIdx = ((state.ui.milestoneIdx || 0) % uCount + uCount) % uCount;
          state.ui.milestoneIdx = uIdx;
          const current = urgentUpcoming[uIdx];
          const diffDays = current.diffDays;
          const deadlineDate = current.deadlineDate;
          const formattedDate = `${dayNames[deadlineDate.getDay()]}, ${deadlineDate.getDate()} ${monthNames[deadlineDate.getMonth()]}`;

          let urgencyBadge = '';
          let relativeText = '';
          let heroBorderClass = '';

          if (diffDays === 0) {
            urgencyBadge = `<span class="px-2.5 py-0.5 rounded-full font-bold font-mono text-[11px] bg-theme-accent text-white animate-bounce shadow whitespace-nowrap shrink-0">VENCE HOY</span>`;
            relativeText = 'Entrega programada para hoy.';
            heroBorderClass = 'border-theme-accent shadow-sm ring-1 ring-theme-accent/50';
          } else if (diffDays === 1) {
            urgencyBadge = `<span class="px-2.5 py-0.5 rounded-full font-bold font-mono text-[11px] bg-theme-accent-soft text-theme-accent border border-theme-accent/40 whitespace-nowrap shrink-0">Mañana</span>`;
            relativeText = 'Queda 1 día restante.';
            heroBorderClass = 'border-theme-accent/60 shadow-sm ring-1 ring-theme-accent/30';
          } else {
            urgencyBadge = `<span class="px-2.5 py-0.5 rounded-full font-bold font-mono text-[11px] bg-theme-100 text-theme-main border border-theme whitespace-nowrap shrink-0">En ${diffDays} días</span>`;
            relativeText = `Faltan ${diffDays} días (${formattedDate}).`;
            heroBorderClass = 'border-theme shadow-sm';
          }

          const hasMultiple = uCount > 1;
          let paginationDots = '';
          if (hasMultiple) {
            const dateGroups = [];
            urgentUpcoming.forEach((m, idx) => {
              const lastGrp = dateGroups[dateGroups.length - 1];
              if (lastGrp && lastGrp.date === m.date) {
                lastGrp.indices.push(idx);
              } else {
                dateGroups.push({ date: m.date, indices: [idx] });
              }
            });

            paginationDots = `
              <div class="inline-flex items-center gap-1.5 p-0.5">
                ${dateGroups.map(grp => {
                  const isMultipleInDate = grp.indices.length > 1;
                  const hasActive = grp.indices.includes(uIdx);
                  const dotsHtml = grp.indices.map(i => {
                    const isActive = (i === uIdx);
                    return `<button type="button" onclick="app.setMilestoneIdx(${i})" class="h-2 rounded-full transition-all duration-200 cursor-pointer ${isActive ? 'bg-theme-main w-4 shadow-xs' : 'bg-stone-400/80 dark:bg-slate-600 hover:bg-stone-600 dark:hover:bg-slate-400 w-2'}" title="Ver hito ${i + 1} de ${uCount} (${grp.date})"></button>`;
                  }).join('');

                  if (isMultipleInDate) {
                    return `<div class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-stone-200/80 dark:bg-slate-800/90 border ${hasActive ? 'border-theme-main/50 ring-1 ring-theme-main/30' : 'border-stone-300 dark:border-slate-700/80'}" title="${grp.indices.length} eventos el mismo día (${grp.date})">${dotsHtml}</div>`;
                  } else {
                    return dotsHtml;
                  }
                }).join('')}
              </div>
            `;
          }

          const navButtons = hasMultiple ? `
            <div class="flex items-center gap-1 bg-stone-100 dark:bg-slate-900/80 border border-theme rounded-xl p-0.5 shadow-xs shrink-0">
              <button type="button" onclick="app.prevMilestone()" class="w-7 h-7 rounded-lg hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-700 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition active:scale-95" title="Anterior hito próximo">◀</button>
              <span class="text-[10px] font-mono text-stone-600 dark:text-slate-400 px-1 font-bold">${uIdx + 1}/${uCount}</span>
              <button type="button" onclick="app.nextMilestone()" class="w-7 h-7 rounded-lg hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-700 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition active:scale-95" title="Siguiente hito próximo">▶</button>
            </div>
          ` : '';

          if (heroBanner) {
            heroBanner.classList.remove('hidden');
            heroBanner.className = `panel-bg border-l-4 border-l-theme-accent border rounded-xl px-2.5 py-1.5 shadow-sm text-xs transition-all ${heroBorderClass}`;
            heroBanner.innerHTML = `
              <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                <div class="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                  <span class="px-1.5 py-0.5 rounded bg-theme-soft text-theme-main border border-theme/30 font-mono font-bold text-[10px] shrink-0">HITO</span>
                  ${urgencyBadge}
                  <span class="font-bold text-xs text-stone-900 dark:text-white line-clamp-2 sm:line-clamp-none sm:truncate cursor-pointer hover:underline" onclick="app.jumpToMilestone('${current.cat}', '${current.id}')" title="${escapeHtml(current.title)}">${escapeHtml(current.title)}</span>
                  <span class="hidden md:inline text-[10.5px] font-mono text-stone-500 dark:text-slate-400 shrink-0">· ${formattedDate}${current.time ? ' ' + current.time : ''}</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  ${hasMultiple ? `
                    <div class="inline-flex items-center gap-0.5 subpanel-bg border border-theme/30 rounded-lg px-1 py-0.5">
                      <button type="button" onclick="app.prevMilestone()" class="px-1 text-[10px] font-bold text-stone-600 dark:text-slate-300 hover:text-theme-main cursor-pointer">◀</button>
                      <span class="text-[10px] font-mono font-bold px-0.5">${uIdx + 1}/${uCount}</span>
                      <button type="button" onclick="app.nextMilestone()" class="px-1 text-[10px] font-bold text-stone-600 dark:text-slate-300 hover:text-theme-main cursor-pointer">▶</button>
                    </div>
                  ` : ''}
                  <button type="button" onclick="app.focusCalendarDate('${current.date}')" class="px-2 py-0.5 rounded-lg subpanel-bg border hover:border-theme font-bold text-[10.5px] cursor-pointer" title="Ver en calendario">Cal</button>
                  <button type="button" onclick="app.completeMilestoneDirect('${current.cat}', '${current.id}')" class="px-2 py-0.5 rounded-lg bg-theme-accent text-white font-bold text-[10.5px] cursor-pointer" title="Marcar hecha">Hecha</button>
                  <button type="button" onclick="app.jumpToMilestone('${current.cat}', '${current.id}')" class="px-2 py-0.5 rounded-lg bg-theme-main text-white font-bold text-[10.5px] cursor-pointer" title="Ver en lista">Lista</button>
                  <button type="button" onclick="app.dismissBanner('featuredMilestoneBanner')" class="px-1.5 py-0.5 rounded-lg subpanel-bg border text-stone-500 hover:text-stone-900 dark:hover:text-white font-bold text-[10px] cursor-pointer" title="Ocultar aviso">✕</button>
                </div>
              </div>
            `;
          }
        } else {
          if (heroBanner) {
            heroBanner.classList.add('hidden');
            heroBanner.innerHTML = '';
          }
          if (nextDeadlineDivider) nextDeadlineDivider.classList.remove('hidden');
          if (nextDeadlineEl) {
            nextDeadlineEl.classList.remove('hidden');
            const totalCount = upcomingMilestones.length;
            const aIdx = ((state.ui.milestoneIdx || 0) % totalCount + totalCount) % totalCount;
            const current = upcomingMilestones[aIdx];
            const diffDays = current.diffDays;
            const headerTime = current.time ? ` • ${current.time}` : '';
            const headerBadge = `<span class="px-1.5 py-0.5 rounded font-bold text-[10px] bg-theme-100 text-theme-main border border-theme">en ${diffDays}d${headerTime}</span>`;
            const hasMultiple = totalCount > 1;

            nextDeadlineEl.innerHTML = `
              <div class="inline-flex items-center gap-2">
                <span onclick="app.jumpToMilestone('${current.cat}', '${current.id}')" class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-bold text-xs bg-stone-200/60 dark:bg-slate-900 text-stone-700 dark:text-slate-200 border border-theme hover:border-theme-main hover:scale-105 transition cursor-pointer" title="Ver en lista">
                  <span class="w-3.5 h-3.5 shrink-0 text-stone-600 dark:text-slate-300 flex items-center justify-center">${current.categoryIcon}</span>
                  <span class="max-w-[140px] sm:max-w-[200px] truncate">${current.title}</span>
                  ${headerBadge}
                </span>
                ${hasMultiple ? `
                  <button type="button" onclick="app.nextMilestone()" class="text-[10px] text-stone-400 hover:text-theme-main px-1 font-mono font-bold" title="Siguiente hito (${aIdx + 1}/${totalCount})">▶</button>
                ` : ''}
              </div>
            `;
          }
        }
      }

      // RENDERIZADO DEL MINI-CALENDARIO DE NOTAS CON FECHA
      function renderNotesMiniCalendar() {
        const hostPanel = Array.from(document.querySelectorAll('#notesMiniCalendarPanel')).find(el => el.getAttribute('data-is-clone') !== 'true') || document.getElementById('notesMiniCalendarPanel');
        const q = (sel) => (hostPanel ? hostPanel.querySelector(sel) : null) || document.querySelector(sel);
        const grid = q('#miniCalendarGrid');
        const monthLabel = q('#miniCalendarMonthYearLabel');
        const drawer = q('#miniCalendarSelectedDrawer');
        const collapseIcon = q('#miniCalendarCollapseIcon');
        const body = q('#miniCalendarBody');
        if (!grid || !monthLabel) return;

        if (collapseIcon && body) {
          if (miniCalendarState.isCollapsed) {
            body.classList.add('hidden');
            collapseIcon.textContent = '▶';
          } else {
            body.classList.remove('hidden');
            collapseIcon.textContent = '▼';
          }
        }

        const monthNames = [
          'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
          'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];
        const yr = miniCalendarState.year;
        const mo = miniCalendarState.month;
        monthLabel.innerHTML = `<span class="month-full">${monthNames[mo]} ${yr}</span><span class="month-short hidden">${monthNames[mo].substring(0, 3)} '${String(yr).slice(-2)}</span>`;

        // Mapeo de notas y entregas por fecha
        const dateNotesMap = {};
        const categories = ['entregas', 'notas', 'compras', 'objetivos'];
        categories.forEach(cat => {
          const items = state?.lists?.[cat] || [];
          function collect(nodes) {
            if (!Array.isArray(nodes)) return;
            nodes.forEach(n => {
              if (n && n.date) {
                if (!dateNotesMap[n.date]) dateNotesMap[n.date] = [];
                dateNotesMap[n.date].push({
                  cat,
                  id: n.id,
                  title: n.title,
                  done: n.done || n.status === 'done',
                  time: n.time || ''
                });
              }
              if (Array.isArray(n.children)) collect(n.children);
            });
          }
          collect(items);
        });

        const firstDayOfMonth = new Date(yr, mo, 1);
        const lastDayOfMonth = new Date(yr, mo + 1, 0);
        const daysInMonth = lastDayOfMonth.getDate();
        const startDayIdx = (firstDayOfMonth.getDay() + 6) % 7; // Lunes = 0 .. Domingo = 6

        // Mapeo de pagos fijos y gastos futuros previstos por fecha (Radar de Pagos)
        const datePaymentsMap = {};
        const moStr = `${yr}-${String(mo + 1).padStart(2, '0')}`;
        (state?.monthlyFixedItems || []).forEach(fx => {
          if (!fx || fx.paused) return;
          if (typeof isFixedDueInMonth === 'function' && !isFixedDueInMonth(fx, yr, mo + 1)) return;
          const dDay = Math.max(1, Math.min(daysInMonth, parseInt(fx.dueDay, 10) || 1));
          const dKey = `${moStr}-${String(dDay).padStart(2, '0')}`;
          if (!datePaymentsMap[dKey]) datePaymentsMap[dKey] = [];
          datePaymentsMap[dKey].push({ kind: 'fixed', id: fx.id, title: fx.name, amount: Number(fx.amount) || 0, done: !!fx.paid });
        });
        (state?.plannedExpenses || []).forEach(pl => {
          if (!pl || (pl.status && pl.status !== 'planned') || !pl.dueDate) return;
          if (!String(pl.dueDate).startsWith(moStr)) return;
          if (!datePaymentsMap[pl.dueDate]) datePaymentsMap[pl.dueDate] = [];
          datePaymentsMap[pl.dueDate].push({ kind: 'planned', id: pl.id, title: pl.title, amount: Number(pl.amount) || 0, done: false });
        });

        const todayObj = new Date();
        const todayStr = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;

        let html = '';
        for (let i = 0; i < startDayIdx; i++) {
          html += `<div class="p-1 opacity-25 text-[10px] select-none text-stone-400 dark:text-slate-600">—</div>`;
        }

        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${yr}-${String(mo + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isToday = (dateStr === todayStr);
          const isPast = (dateStr < todayStr);
          const isSelected = (dateStr === miniCalendarState.selectedDateStr);
          const notesOnDate = dateNotesMap[dateStr] || [];
          const paymentsOnDate = datePaymentsMap[dateStr] || [];
          const hasNotes = notesOnDate.length > 0 || paymentsOnDate.length > 0;
          const pendingCount = notesOnDate.filter(n => !n.done).length + paymentsOnDate.filter(p => !p.done).length;

          let cellClass = 'relative p-1 rounded-xl cursor-pointer transition select-none flex flex-col items-center justify-between min-h-[28px] ';
          let cellStyle = '';
          if (isSelected) {
            cellClass += 'bg-theme-main text-white font-bold shadow-md ring-2 ring-theme-main/50';
          } else if (isToday) {
            cellClass += 'ring-2 ring-theme-main bg-theme-soft/90 font-black text-theme-main shadow-xs border border-theme-main';
            cellStyle = 'outline: 2px solid var(--theme-700); outline-offset: -1px;';
          } else if (hasNotes) {
            cellClass += isPast 
              ? 'opacity-65 subpanel-bg hover:opacity-100 text-stone-700 dark:text-slate-300 font-semibold border border-theme/40' 
              : 'subpanel-bg hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-900 dark:text-white font-bold border border-theme';
          } else if (isPast) {
            cellClass += 'opacity-40 text-stone-400 dark:text-slate-500 hover:opacity-90';
          } else {
            cellClass += 'hover:bg-stone-200/50 dark:hover:bg-slate-800/50 text-stone-700 dark:text-slate-300 font-medium';
          }

          let dotBadge = '';
          const calDayOfWeek = (new Date(yr, mo, d).getDay() + 6) % 7;
          const activeHabitsOnDate = (state?.customHabits || []).filter(h => {
            if (h.active === false) return false;
            if (h.dailySlots && Array.isArray(h.dailySlots)) return Number(h.dailySlots[calDayOfWeek]) > 0;
            const aDays = Array.isArray(h.activeDays) ? h.activeDays : [0, 1, 2, 3, 4, 5, 6];
            return aDays.includes(calDayOfWeek);
          });
          if (activeHabitsOnDate.length > 0) {
            dotBadge += `<span class="w-1.5 h-1.5 rounded-full bg-theme-main/90 inline-block shrink-0 mt-0.5" title="${activeHabitsOnDate.length} hábitos programados"></span>`;
          }
          if (hasNotes) {
            if (notesOnDate.length > 2) {
              const pendingOnDate = notesOnDate.filter(n => !n.done).length;
              let badgeBg = '';
              if (isSelected) {
                badgeBg = 'bg-white/30 text-white';
              } else if (pendingOnDate > 0) {
                badgeBg = 'bg-theme-accent text-white shadow-xs';
              } else {
                badgeBg = 'border border-stone-400 dark:border-slate-500 bg-transparent text-stone-500 dark:text-slate-400';
              }
              dotBadge = `<span class="text-[8px] font-mono font-extrabold px-1 rounded-full leading-tight ${badgeBg} mt-0.5">${pendingOnDate > 0 ? pendingOnDate : '✓'}</span>`;
            } else {
              const chips = notesOnDate.map(n => {
                // Definir color temático por categoría (regla 80/15/5 sin arcoíris)
                let catBorder = 'border-theme-main';
                let catBg = 'bg-theme-main';
                if (n.cat === 'compras') {
                  catBorder = 'border-theme-warning';
                  catBg = 'bg-theme-warning';
                } else if (n.cat === 'objetivos') {
                  catBorder = 'border-theme-main';
                  catBg = 'bg-theme-main';
                } else if (n.cat === 'entregas') {
                  catBorder = 'border-theme-accent';
                  catBg = 'bg-theme-accent';
                } else if (n.cat === 'notas') {
                  catBorder = 'border-theme-positive';
                  catBg = 'bg-theme-positive';
                }

                if (isSelected) {
                  return n.done 
                    ? `<span class="w-1.5 h-1.5 rounded-full border border-white/80 bg-transparent shrink-0 opacity-80" title="Completada (${n.cat})"></span>`
                    : `<span class="w-1.5 h-1.5 rounded-full bg-white shrink-0 shadow-xs" title="Pendiente (${n.cat})"></span>`;
                }

                if (n.done) {
                  // Tarea CUMPLIDA: Mantiene el color propio de su categoría como borde con fondo transparente (hueco)
                  return `<span class="w-1.5 h-1.5 rounded-full border-[1.8px] ${catBorder} bg-transparent shrink-0 opacity-85" title="Completada (${n.cat})"></span>`;
                } else {
                  // Tarea PENDIENTE: Círculo sólido relleno con el color de su categoría
                  return `<span class="w-1.5 h-1.5 rounded-full ${catBg} shrink-0 ring-1 ring-white/60 dark:ring-black/60 shadow-xs" title="Pendiente (${n.cat})"></span>`;
                }
              }).join('');
              const payChips = paymentsOnDate.map(p => p.done
                ? `<span class="w-1.5 h-1.5 rounded-full border-[1.8px] border-theme-main bg-transparent shrink-0" title="Pago cargado: ${escapeHtml(p.title)}"></span>`
                : `<span class="w-1.5 h-1.5 rounded-full bg-theme-accent shrink-0 shadow-xs" title="Pago previsto: ${escapeHtml(p.title)} (${p.amount.toFixed(2)} €)"></span>`
              ).join('');
              dotBadge = `<div class="flex items-center gap-0.5 justify-center mt-0.5">${chips}${payChips}</div>`;
            }
          }

          const totalEventsOnDate = notesOnDate.length + paymentsOnDate.length;
          const doneCount = Math.max(0, totalEventsOnDate - pendingCount);
          html += `
            <div onclick="app.selectCalendarDate('${dateStr}')" class="${cellClass}" style="${cellStyle}" title="${d} ${monthNames[mo]}${isToday ? ' (HOY)' : ''}${hasNotes ? ` • ${pendingCount} pendientes, ${doneCount} hechas` : ''}">
              <span class="text-[11px] leading-tight ${isToday ? 'font-black underline decoration-2 decoration-theme-main underline-offset-2' : ''}">${d}</span>
              ${dotBadge}
            </div>
          `;
        }

        grid.innerHTML = html;

        // Drawer informativo con las notas, pagos y hábitos del día seleccionado
        if (drawer) {
          const selPayments = miniCalendarState.selectedDateStr ? (datePaymentsMap[miniCalendarState.selectedDateStr] || []) : [];
          const buildPaymentsHtml = (pList) => {
            if (!pList || pList.length === 0) return '';
            return `
              <div class="p-2 rounded-xl subpanel-bg border border-theme/35 space-y-1.5 my-1.5">
                <div class="text-[9.5px] font-bold text-theme-main uppercase tracking-wider flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-theme-accent"></span>
                  <span>Pagos y Previsiones (${pList.length}):</span>
                </div>
                <div class="space-y-1">
                  ${pList.map(p => `
                    <div class="flex items-center justify-between gap-2 text-[10.5px]">
                      <span class="truncate font-semibold ${p.done ? 'line-through opacity-60' : 'text-stone-800 dark:text-slate-200'}">${p.kind === 'fixed' ? 'Fijo' : 'Futuro'} · ${escapeHtml(p.title)}</span>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="font-mono font-bold text-theme-main">${p.amount.toFixed(2)} €</span>
                        ${!p.done ? `<button type="button" onclick="${p.kind === 'fixed' ? `app.toggleFixedPaid('${escapeHtml(p.id)}')` : `app.executePlannedExpense('${escapeHtml(p.id)}')`}; if(typeof renderNotesMiniCalendar==='function')renderNotesMiniCalendar();" class="px-1.5 py-0.5 rounded bg-theme-soft text-theme-main font-bold text-[9.5px] cursor-pointer">✓ ${p.kind === 'fixed' ? 'Cargar' : 'Pagar'}</button>` : '<span class="text-[9px] font-mono text-theme-main font-bold">OK</span>'}
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `;
          };
          const selPaymentsHtml = buildPaymentsHtml(selPayments);

          if (miniCalendarState.selectedDateStr && dateNotesMap[miniCalendarState.selectedDateStr]) {
            const list = dateNotesMap[miniCalendarState.selectedDateStr];
            const parts = miniCalendarState.selectedDateStr.split('-');
            const selFormatted = `${parseInt(parts[2], 10)} de ${monthNames[parseInt(parts[1], 10) - 1]}`;

            // Hábitos activos para el día seleccionado de la semana
            let selectedHabitsHtml = '';
            const selDateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            const selDayOfWeek = (selDateObj.getDay() + 6) % 7; // Lunes=0..Domingo=6
            const dayHabits = (state?.customHabits || []).filter(h => {
              if (h.active === false) return false;
              if (h.dailySlots && Array.isArray(h.dailySlots)) return Number(h.dailySlots[selDayOfWeek]) > 0;
              const aDays = Array.isArray(h.activeDays) ? h.activeDays : [0, 1, 2, 3, 4, 5, 6];
              return aDays.includes(selDayOfWeek);
            });
            if (dayHabits.length > 0) {
              selectedHabitsHtml = `
                <div class="p-2 rounded-xl subpanel-bg border border-theme/30 space-y-1.5 my-1.5">
                  <div class="text-[9.5px] font-bold text-theme-main uppercase tracking-wider flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-theme-main"></span>
                    <span>Rutinas & Hábitos del día (${dayHabits.length}):</span>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${dayHabits.map(h => {
                      const hSlots = (h.dailySlots && Array.isArray(h.dailySlots)) ? Number(h.dailySlots[selDayOfWeek]) : (Number(h.slotsCount) || 1);
                      const hHour = (h.slotLabels && h.slotLabels[0]) || h.fixedHour || '';
                      return `
                        <div class="px-2 py-1 rounded-lg panel-bg border border-stone-200 dark:border-slate-700/80 text-[10px] flex items-center gap-1.5 shadow-2xs">
                          <span class="w-3.5 h-3.5 text-theme-main flex items-center justify-center">${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-3 h-3')}</span>
                          <span class="font-bold text-stone-800 dark:text-stone-200 truncate max-w-[110px]">${escapeHtml(h.name)}</span>
                          ${hHour ? `<span class="font-mono text-[9px] text-theme-accent font-bold bg-theme-accent-soft px-1 rounded">${hHour}</span>` : ''}
                          ${hSlots > 1 ? `<span class="font-mono text-[8.5px] text-stone-400">×${hSlots}</span>` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }

            drawer.classList.remove('hidden');
            drawer.innerHTML = `
              <div class="flex items-center justify-between pb-1">
                <span class="font-bold text-[10px] uppercase tracking-wider text-theme-main font-mono flex items-center gap-1.5">
                  <svg class="w-3 h-3 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span>Notas del ${selFormatted} (${list.length}):</span>
                </span>
                <button type="button" onclick="app.selectCalendarDate(null)" class="text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 font-bold">✕ Cerrar</button>
              </div>
              ${selectedHabitsHtml}
              ${selPaymentsHtml}
              <div class="space-y-1 max-h-36 overflow-y-auto pr-1">
                ${list.map(n => {
                  const catLabel = n.cat === 'entregas' ? 'Entrega' : (n.cat === 'compras' ? 'Compra' : (n.cat === 'objetivos' ? 'Objetivo' : 'Nota'));
                  const catClass = n.cat === 'entregas' ? 'bg-theme-accent-soft text-theme-accent border-theme-accent/30' : 'bg-theme-soft text-theme-main border-theme';
                  return `
                    <div class="flex items-center justify-between p-1.5 rounded-lg subpanel-bg border border-theme text-[11px] gap-2">
                      <div class="flex items-center gap-1.5 min-w-0 flex-1">
                        <span class="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold border ${catClass} shrink-0">${catLabel}</span>
                        <span class="truncate ${n.done ? 'line-through opacity-60' : 'font-medium text-stone-800 dark:text-slate-200'}">
                          ${n.done ? '✓ ' : ''}${n.title}${n.time ? ` <span class="font-mono text-[9px] opacity-75">(${n.time})</span>` : ''}
                        </span>
                      </div>
                      <button type="button" onclick="app.jumpToMilestone('${n.cat}', '${n.id}')" class="px-2 py-0.5 rounded text-[10px] bg-theme-main text-white font-bold shrink-0 hover:opacity-90 transition">
                        Ver
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          } else if (miniCalendarState.selectedDateStr) {
            const parts = miniCalendarState.selectedDateStr.split('-');
            const selFormatted = `${parseInt(parts[2], 10)} de ${monthNames[parseInt(parts[1], 10) - 1]}`;

            // Hábitos activos para el día seleccionado de la semana
            let emptyHabitsHtml = '';
            const selDateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            const selDayOfWeek = (selDateObj.getDay() + 6) % 7;
            const dayHabits = (state?.customHabits || []).filter(h => {
              if (h.active === false) return false;
              if (h.dailySlots && Array.isArray(h.dailySlots)) return Number(h.dailySlots[selDayOfWeek]) > 0;
              const aDays = Array.isArray(h.activeDays) ? h.activeDays : [0, 1, 2, 3, 4, 5, 6];
              return aDays.includes(selDayOfWeek);
            });
            if (dayHabits.length > 0) {
              emptyHabitsHtml = `
                <div class="p-2 rounded-xl subpanel-bg border border-theme/30 space-y-1.5 my-1.5">
                  <div class="text-[9.5px] font-bold text-theme-main uppercase tracking-wider flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-theme-main"></span>
                    <span>Rutinas & Hábitos del día (${dayHabits.length}):</span>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${dayHabits.map(h => {
                      const hSlots = (h.dailySlots && Array.isArray(h.dailySlots)) ? Number(h.dailySlots[selDayOfWeek]) : (Number(h.slotsCount) || 1);
                      const hHour = (h.slotLabels && h.slotLabels[0]) || h.fixedHour || '';
                      return `
                        <div class="px-2 py-1 rounded-lg panel-bg border border-stone-200 dark:border-slate-700/80 text-[10px] flex items-center gap-1.5 shadow-2xs">
                          <span class="w-3.5 h-3.5 text-theme-main flex items-center justify-center">${renderItemIcon(h.iconId || h.icon || h.emoji || 'star', 'w-3 h-3')}</span>
                          <span class="font-bold text-stone-800 dark:text-stone-200 truncate max-w-[110px]">${escapeHtml(h.name)}</span>
                          ${hHour ? `<span class="font-mono text-[9px] text-theme-accent font-bold bg-theme-accent-soft px-1 rounded">${hHour}</span>` : ''}
                          ${hSlots > 1 ? `<span class="font-mono text-[8.5px] text-stone-400">×${hSlots}</span>` : ''}
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              `;
            }

            drawer.classList.remove('hidden');
            drawer.innerHTML = `
              <div class="flex items-center justify-between pb-1">
                <span class="font-bold text-[10px] uppercase tracking-wider text-theme-main font-mono">${selFormatted}</span>
                <button type="button" onclick="app.selectCalendarDate(null)" class="text-[10px] text-stone-400 hover:text-stone-700 dark:hover:text-slate-200 font-bold">✕ Cerrar</button>
              </div>
              ${emptyHabitsHtml}
              ${selPaymentsHtml}
              <div class="text-stone-500 dark:text-slate-400 text-[10px] italic pt-0.5">
                ${selPaymentsHtml ? '' : 'Sin notas ni entregas asignadas a esta fecha.'}
              </div>
            `;
          } else {
            drawer.classList.add('hidden');
            drawer.innerHTML = '';
          }
        }
        if (window.WidgetsRegistry && typeof window.WidgetsRegistry.syncAllClones === 'function') {
          window.WidgetsRegistry.syncAllClones();
        }
      }


      function getUrgencyBadge(dateStr, timeStr, isDone = false) {
        if (!dateStr && !timeStr) return '';
        const tSuffix = timeStr ? ` ${escapeHtml(timeStr)}` : '';
        if (isDone) {
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[9px] bg-theme-accent-soft text-theme-accent border border-theme-accent/40 font-medium opacity-80"><svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg><span>${dateStr ? dateStr : ''}${tSuffix}</span></span>`;
        }
        if (!dateStr) {
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-slate-800 text-slate-300 border border-slate-700"><svg class="w-2.5 h-2.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg><span>${escapeHtml(timeStr)}</span></span>`;
        }
        const now = new Date();
        const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const [y, m, d] = dateStr.split('-').map(Number);
        const targetZero = new Date(y, m - 1, d);
        const diffDays = Math.round((targetZero - todayZero) / 86400000);

        // Si es hoy pero tiene hora límite y ya pasó la hora
        let isPastTimeToday = false;
        if (diffDays === 0 && timeStr) {
          const [th, tm] = timeStr.split(':').map(Number);
          if (!isNaN(th)) {
            const targetTime = new Date(y, m - 1, d, th, isNaN(tm) ? 0 : tm, 0, 0);
            if (now.getTime() > targetTime.getTime()) {
              isPastTimeToday = true;
            }
          }
        }

        if (diffDays < 0 || isPastTimeToday) {
          const label = isPastTimeToday ? `Atrasada hoy (${escapeHtml(timeStr)})` : `Atrasada (${dateStr}${tSuffix})`;
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-theme-accent text-white shadow-xs"><span class="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span><span>${label}</span></span>`;
        } else if (diffDays === 0) {
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-theme-accent text-white animate-pulse"><span class="w-1.5 h-1.5 rounded-full bg-white"></span><span>¡Vence Hoy!${tSuffix}</span></span>`;
        } else if (diffDays === 1) {
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-theme-accent-soft text-theme-accent border border-theme-accent/40"><span class="w-1.5 h-1.5 rounded-full bg-theme-accent"></span><span>Mañana${tSuffix}</span></span>`;
        } else if (diffDays <= 7) {
          return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-bold text-[9px] bg-theme-soft text-theme-main border border-theme"><svg class="w-2.5 h-2.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg><span>En ${diffDays}d${tSuffix}</span></span>`;
        } else {
          return `<span class="inline-flex items-center gap-1 text-[10px] text-stone-500 dark:text-slate-400 font-mono"><svg class="w-2.5 h-2.5 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg><span>${dateStr}${tSuffix}</span></span>`;
        }
      }

      function findNodeAndParentInTree(nodes, targetId, parent = null) {
        if (!Array.isArray(nodes)) return null;
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          if (node && node.id === targetId) {
            return { node, parent, array: nodes, index: i };
          }
          if (node && Array.isArray(node.children) && node.children.length > 0) {
            const found = findNodeAndParentInTree(node.children, targetId, node);
            if (found) return found;
          }
        }
        return null;
      }

      function getNodePath(nodes, targetId, currentPath = []) {
        if (!Array.isArray(nodes)) return null;
        for (const node of nodes) {
          if (!node) continue;
          const nextPath = [...currentPath, node.title];
          if (node.id === targetId) return nextPath;
          if (Array.isArray(node.children) && node.children.length > 0) {
            const found = getNodePath(node.children, targetId, nextPath);
            if (found) return found;
          }
        }
        return null;
      }

      function isDescendantOf(rootNode, targetId) {
        if (!rootNode || !Array.isArray(rootNode.children)) return false;
        for (const child of rootNode.children) {
          if (child.id === targetId || isDescendantOf(child, targetId)) return true;
        }
        return false;
      }

      function removeNodesByIdsFromTree(nodes, idSet) {
        if (!Array.isArray(nodes)) return [];
        return nodes.filter(node => {
          if (!node) return false;
          if (idSet.has(node.id)) return false;
          if (Array.isArray(node.children) && node.children.length > 0) {
            node.children = removeNodesByIdsFromTree(node.children, idSet);
          }
          return true;
        });
      }

      function generateDuplicateTitle(title) {
        if (!title) return 'Copia';
        const numMatch = title.match(/^(.*?)(\d+)$/);
        if (numMatch) {
          const prefix = numMatch[1];
          const num = parseInt(numMatch[2], 10);
          return `${prefix}${num + 1}`;
        }
        const copyMatch = title.match(/^(.*?)(?: \(Copia(?: (\d+))?\))$/);
        if (copyMatch) {
          const base = copyMatch[1];
          const copyNum = copyMatch[2] ? parseInt(copyMatch[2], 10) + 1 : 2;
          return `${base} (Copia ${copyNum})`;
        }
        return `${title} (Copia)`;
      }

      function nodeHasDates(node) {
        if (!node) return false;
        if (node.date) return true;
        if (Array.isArray(node.children) && node.children.length > 0) {
          return node.children.some(c => nodeHasDates(c));
        }
        return false;
      }

      function generateNumberedCopyTitle(title, copyIndex = 1) {
        if (!title) return `Copia ${copyIndex}`;
        const numMatch = title.match(/^(.*?)(\d+)$/);
        if (numMatch) {
          const prefix = numMatch[1];
          const num = parseInt(numMatch[2], 10);
          return `${prefix}${num + copyIndex}`;
        }
        const copyMatch = title.match(/^(.*?)(?: \(Copia(?: (\d+))?\))$/);
        if (copyMatch) {
          const base = copyMatch[1];
          const startNum = copyMatch[2] ? parseInt(copyMatch[2], 10) : 1;
          return `${base} (Copia ${startNum + copyIndex})`;
        }
        return copyIndex === 1 ? `${title} (Copia)` : `${title} (Copia ${copyIndex + 1})`;
      }

      function shiftNodeDates(node, daysShift, adjustWeekend = false) {
        if (!node || daysShift === 0) return;
        function shiftDateStr(dateStr) {
          if (!dateStr || typeof dateStr !== 'string') return dateStr;
          const parts = dateStr.split('-');
          if (parts.length !== 3) return dateStr;
          const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
          if (isNaN(d.getTime())) return dateStr;
          d.setDate(d.getDate() + daysShift);
          if (adjustWeekend) {
            const day = d.getDay();
            if (day === 6) d.setDate(d.getDate() - 1);
            else if (day === 0) d.setDate(d.getDate() - 2);
          }
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          return `${yyyy}-${mm}-${dd}`;
        }

        function walk(item) {
          if (item.date) {
            item.date = shiftDateStr(item.date);
          }
          item.done = false;
          if (item.status !== undefined) item.status = 'pending';
          if (Array.isArray(item.children)) {
            item.children.forEach(c => walk(c));
          }
        }

        walk(node);
      }

      function deepCloneNodeWithNewIds(node) {
        const cloned = JSON.parse(JSON.stringify(node));
        function reId(item, isRoot) {
          item.id = (item.isContainer ? 'cont_' : (item.children !== undefined ? 'it_' : 'sub_')) + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
          if (isRoot) {
            item.title = generateDuplicateTitle(item.title || '');
          }
          if (Array.isArray(item.children)) {
            item.children.forEach(c => reId(c, false));
          }
        }
        reId(cloned, true);
        return cloned;
      }

      function isItemOrSubtaskDone(node) {
        if (!node) return false;
        if (node.done || node.status === 'done') return true;
        if (Array.isArray(node.children) && node.children.length > 0) {
          return node.children.every(child => isItemOrSubtaskDone(child));
        }
        return false;
      }

      function setChildrenStatusCascade(node, isDone) {
        if (!node) return;
        node.done = isDone;
        if (node.status !== undefined) node.status = isDone ? 'done' : 'pending';
        if (Array.isArray(node.children)) {
          node.children.forEach(c => setChildrenStatusCascade(c, isDone));
        }
      }

      function updateParentsStatusCascade(rootArr, targetId) {
        const found = findNodeAndParentInTree(rootArr, targetId);
        if (!found || !found.parent) return;
        const parent = found.parent;
        if (Array.isArray(parent.children) && parent.children.length > 0) {
          const allChildrenDone = parent.children.every(c => c.done || c.status === 'done');
          if (allChildrenDone) {
            parent.done = true;
            if (parent.status !== undefined) parent.status = 'done';
          } else {
            parent.done = false;
            if (parent.status !== undefined) parent.status = 'pending';
          }
          updateParentsStatusCascade(rootArr, parent.id);
        }
      }

      function countTreeStats(children) {
        if (!Array.isArray(children) || children.length === 0) {
          return { total: 0, done: 0, pct: 100 };
        }
        const total = children.length;
        let done = 0;
        children.forEach(c => {
          if (isItemOrSubtaskDone(c)) done++;
        });
        const pct = total > 0 ? Math.round((done / total) * 100) : 100;
        return { total, done, pct };
      }

      function _nodeMatchesListSearch(node, searchQ) {
        if (!searchQ || !node) return true;
        const normFn = (typeof normalizeSearchText === 'function')
          ? normalizeSearchText
          : (s) => String(s || '').toLowerCase();
        const selfMatch = normFn(`${node.title || ''} ${node.note || ''} ${node.subject || ''} ${node.archivedTermLabel || ''}`).includes(searchQ);
        if (selfMatch) return true;
        return Array.isArray(node.children) && node.children.some(ch => _nodeMatchesListSearch(ch, searchQ));
      }

      function renderListSubjectBadge(node, cat) {
        if (!node || (cat !== 'notas' && cat !== 'entregas')) return '';
        const info = (typeof getListNoteSubjectStatus === 'function')
          ? getListNoteSubjectStatus(node, state)
          : { subject: String(node.subject || '').trim(), isArchived: Boolean(node.archivedTermId), termLabel: String(node.archivedTermLabel || '').trim() };
        if (!info.subject) return '';
        const safeSub = escapeHtml(info.subject);
        const jsSub = info.subject.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const archSuffix = info.isArchived
          ? `<span class="opacity-75 font-mono text-[8.5px]">· ${info.termLabel ? escapeHtml(info.termLabel) : 'Arch.'}</span>`
          : '';
        const badgeCls = info.isArchived
          ? 'panel-bg border border-theme/30 text-stone-600 dark:text-slate-300 hover:border-theme-main'
          : 'bg-theme-soft border border-theme/40 text-theme-main hover:bg-theme-main hover:text-white';
        const titleTxt = info.isArchived
          ? `Asignatura archivada${info.termLabel ? ' (' + info.termLabel + ')' : ''} — clic para filtrar`
          : `Asignatura: ${info.subject} — clic para filtrar`;
        return `<button type="button" data-note-subject-badge="${safeSub}" data-archived="${info.isArchived ? 'true' : 'false'}" onclick="event.stopPropagation(); app.setListSubjectFilter('${jsSub}')" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-bold text-[9.5px] leading-none transition cursor-pointer shrink-0 max-w-[165px] ${badgeCls}" title="${escapeHtml(titleTxt)}"><svg class="w-2.5 h-2.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><span class="truncate">${safeSub}</span>${archSuffix}</button>`;
      }

      function syncListSubjectControls(cat, rawItems) {
        const supportsSubject = (cat === 'notas' || cat === 'entregas');
        const filterBar = document.getElementById('listSubjectFilterBar');
        const subjectRow = document.getElementById('newListItemSubjectRow');
        const subjectSelect = document.getElementById('newListItemSubject');
        const activeSubjects = (typeof getActiveSubjectsList === 'function') ? getActiveSubjectsList(state) : [];
        const classesActive = (typeof isAcademicClassesActive === 'function') ? isAcademicClassesActive(state) : true;

        // 1. Selector compacto de asignatura en formulario de creación
        if (subjectRow && subjectSelect) {
          const showCreateSelector = supportsSubject && classesActive && activeSubjects.length > 0;
          subjectRow.classList.toggle('hidden', !showCreateSelector);
          if (showCreateSelector) {
            const curFilter = (state.ui && typeof state.ui.listSubjectFilter === 'string') ? state.ui.listSubjectFilter : '__all__';
            const prevVal = subjectSelect.value || '';
            const optsHtml = `<option value="">General / Sin asignatura</option>` + activeSubjects.map(sub => {
              return `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`;
            }).join('');
            if (subjectSelect.innerHTML !== optsHtml) subjectSelect.innerHTML = optsHtml;
            const preferredVal = (state.ui && typeof state.ui.pendingNoteSubject === 'string' && activeSubjects.includes(state.ui.pendingNoteSubject))
              ? state.ui.pendingNoteSubject
              : (activeSubjects.includes(prevVal) ? prevVal : (activeSubjects.includes(curFilter) ? curFilter : ''));
            subjectSelect.value = preferredVal;
            if (state.ui && state.ui.pendingNoteSubject) state.ui.pendingNoteSubject = '';
          } else {
            subjectSelect.value = '';
          }
        }

        // 2. Tira compacta de chips de filtro por asignatura (debajo del buscador)
        if (!filterBar) return;
        if (!supportsSubject) {
          filterBar.classList.add('hidden');
          filterBar.innerHTML = '';
          return;
        }

        const normFn = (typeof normalizeFinanceText === 'function')
          ? normalizeFinanceText
          : (s) => String(s || '').trim().toLowerCase();

        // Contar nodos por asignatura activa, general y archivadas
        const activeNormMap = new Map();
        activeSubjects.forEach(s => activeNormMap.set(normFn(s), s));
        const activeCounts = new Map();
        const archivedSubjectsMap = new Map(); // normKey -> { label, count }
        let generalCount = 0;
        let archivedCount = 0;
        let visibleDefaultCount = 0;

        const scanForChips = (arr) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(n => {
            if (!n) return;
            const info = (typeof getListNoteSubjectStatus === 'function')
              ? getListNoteSubjectStatus(n, state)
              : { subject: String(n.subject || '').trim(), normKey: normFn(n.subject || ''), isArchived: Boolean(n.archivedTermId) };
            if (!info.subject) {
              generalCount++;
              visibleDefaultCount++;
            } else if (info.isArchived) {
              archivedCount++;
              if (!archivedSubjectsMap.has(info.normKey)) {
                archivedSubjectsMap.set(info.normKey, { label: info.subject, count: 0 });
              }
              archivedSubjectsMap.get(info.normKey).count++;
            } else {
              visibleDefaultCount++;
              const canon = activeNormMap.get(info.normKey) || info.subject;
              activeCounts.set(canon, (activeCounts.get(canon) || 0) + 1);
            }
          });
        };
        scanForChips(rawItems);

        const hasAnySubjectContext = (classesActive && activeSubjects.length > 0) || activeCounts.size > 0 || archivedCount > 0;
        if (!hasAnySubjectContext) {
          filterBar.classList.add('hidden');
          filterBar.innerHTML = '';
          return;
        }

        const rawFilter = (state.ui && typeof state.ui.listSubjectFilter === 'string' && state.ui.listSubjectFilter)
          ? state.ui.listSubjectFilter
          : '__all__';
        const curFilter = (rawFilter === '__general__') ? '__all__' : rawFilter;
        const curFilterNorm = normFn(curFilter);

        const chips = [];
        const makeChip = (value, label, count, opts = {}) => {
          const isSelected = (value === curFilter) || (value !== '__all__' && value !== '__archived__' && curFilterNorm === normFn(value));
          const jsVal = String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const cls = isSelected
            ? 'bg-theme-main text-white border-theme-main shadow-2xs'
            : (opts.archived
              ? 'panel-bg text-stone-600 dark:text-slate-300 border-theme/30 hover:border-theme-main'
              : 'subpanel-bg text-stone-700 dark:text-slate-200 border-theme/25 hover:border-theme-main');
          const countHtml = (typeof count === 'number' && count > 0)
            ? `<span class="font-mono text-[9px] ${isSelected ? 'opacity-90' : 'text-stone-400 dark:text-slate-400'}">${count}</span>`
            : '';
          const archDot = opts.archived
            ? `<span class="text-[8.5px] font-mono ${isSelected ? 'opacity-90' : 'text-theme-accent'}">Arch.</span>`
            : '';
          return `<button type="button" data-list-subject-chip="${escapeHtml(value)}" aria-pressed="${isSelected ? 'true' : 'false'}" onclick="app.setListSubjectFilter('${jsVal}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${cls}"><span>${escapeHtml(label)}</span>${archDot}${countHtml}</button>`;
        };

        chips.push(makeChip('__all__', 'General', visibleDefaultCount));

        // Asignaturas activas (solo si Modo Lectivo activo o si ya tienen ítems)
        const activeToShow = classesActive ? activeSubjects : Array.from(activeCounts.keys());
        activeToShow.forEach(sub => {
          chips.push(makeChip(sub, sub, activeCounts.get(sub) || 0));
        });

        // Asignaturas archivadas con notas/entregas (accesibles incluso en Modo sin clases)
        if (archivedCount > 0) {
          chips.push(makeChip('__archived__', 'Archivadas', archivedCount, { archived: false }));
          Array.from(archivedSubjectsMap.values())
            .sort((a, b) => a.label.localeCompare(b.label, 'es'))
            .forEach(entry => {
              chips.push(makeChip(entry.label, entry.label, entry.count, { archived: true }));
            });
        }

        filterBar.classList.remove('hidden');
        filterBar.innerHTML = chips.join('');
      }

      function renderSubnotesTree(children, cat, depth = 1, searchQ = '') {
        if (!Array.isArray(children) || children.length === 0) return '';

        const normFn = (typeof normalizeSearchText === 'function')
          ? normalizeSearchText
          : (s) => String(s || '').toLowerCase();
        const _listPanelEl = (typeof document !== 'undefined') ? document.getElementById('interactiveListsPanel') : null;
        const isNarrowListContainer = !!(_listPanelEl && (_listPanelEl.closest('#workspaceSidebar, #sidebarWidgetsContainer, #globalSidebarBody, #dockRightSidebarBody, #dockRightSidebar') || (_listPanelEl.clientWidth > 0 && _listPanelEl.clientWidth < 400)));
        const visibleChildren = searchQ
          ? children.filter(sub => sub && _nodeMatchesListSearch(sub, searchQ))
          : children;
        if (visibleChildren.length === 0) return '';

        // Líneas de hilo con degradado y alternancia de dos tonos según la profundidad
        const isOdd = depth % 2 === 1;
        const threadBorderClass = isOdd ? 'subnote-thread-odd' : 'subnote-thread-even';

        return `
          <div class="space-y-1.5 ${depth === 1 ? 'pt-1.5' : 'pt-1'}">
            ${visibleChildren.map(sub => {
              visibleListItemIds.push(sub.id);
              const isSelected = selectedListItemIds.has(sub.id);
              const selectClass = isSelected ? 'ring-2 ring-theme-main bg-theme-soft border-theme-main shadow-sm' : '';
              const hasSubs = Array.isArray(sub.children) && sub.children.length > 0;
              const subStats = hasSubs ? countTreeStats(sub.children) : null;
              const selfDirectMatch = searchQ ? normFn(`${sub.title || ''} ${sub.note || ''}`).includes(searchQ) : false;
              const childSearchQ = (searchQ && !selfDirectMatch) ? searchQ : '';
              const isCollapsed = searchQ ? false : !!sub.collapsed;
              const allDone = subStats && subStats.total > 0 && subStats.done === subStats.total;
              const isSubDone = Boolean(sub.done || sub.status === 'done' || sub.status === 'completed');
              const popCls = (typeof window !== 'undefined' && window._ccJustCheckedListId === sub.id && isSubDone) ? 'cc-check-pop' : '';

              return `
                <div class="pl-3 sm:pl-4 ${threadBorderClass} space-y-1 transition-colors">
                  <div id="list-item-${sub.id}" data-item-id="${sub.id}" draggable="true" ondragstart="app.handleListDragStart(event, '${cat}', '${sub.id}')" ondragend="app.handleListDragEnd(event)" ondragover="app.handleListDragOver(event, '${cat}', '${sub.id}')" ondragleave="app.handleListDragLeave(event)" ondrop="app.handleListDrop(event, '${cat}', '${sub.id}')" ontouchstart="app.handleListTouchStart(event, '${cat}', '${sub.id}')" ontouchmove="app.handleListTouchMove(event)" ontouchend="app.handleListTouchEnd(event)" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${sub.id}'); return false;" onclick="if(event.target.tagName !== 'BUTTON' && event.target.tagName !== 'INPUT' && (event.ctrlKey || event.metaKey || event.shiftKey || app.isSelectionModeActive())) { app.handleItemCheckboxToggle('${sub.id}', event); }" class="p-1.5 rounded-xl panel-bg border border-stone-200/60 dark:border-slate-800/80 hover:border-theme flex items-center justify-between gap-2 text-[11px] transition shadow-xs draggable-card cursor-pointer ${selectClass}">
                    <div class="flex items-center gap-1.5 flex-1 min-w-0">
                      <label class="cursor-pointer flex items-center pr-0.5 shrink-0 ${selectionModeActive || selectedListItemIds.size > 0 ? '' : 'hidden'}" onclick="event.stopPropagation()">
                        <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="app.handleItemCheckboxToggle('${sub.id}', event)" class="rounded accent-theme-main w-3 h-3 cursor-pointer">
                      </label>
                      ${hasSubs ? `
                        <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${sub.id}')" class="w-4 h-4 rounded hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-400 dark:text-slate-400 hover:text-theme-main transition text-[9px] shrink-0 font-bold flex items-center justify-center leading-none" title="${isCollapsed ? 'Desplegar subnotas' : 'Plegar subnotas'}">
                          ${isCollapsed ? '▶' : '▼'}
                        </button>
                      ` : ''}
                      <button type="button" onclick="app.toggleSubtaskStatus('${cat}', '${sub.id}')" class="w-4 h-4 rounded-md flex items-center justify-center border transition shrink-0 ${popCls} ${isSubDone ? 'bg-theme-main border-theme-main text-white' : 'border-stone-400 dark:border-slate-600 hover:border-theme-main'}" title="${isSubDone ? 'Marcar pendiente' : 'Marcar completado'}">
                        ${isSubDone ? '<svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
                      </button>
                      <div class="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
                        <span ondblclick="event.stopPropagation(); app.startInlineRenameListNode(event, '${cat}', '${sub.id}')" title="Doble clic para renombrar" class="${isSubDone ? 'line-through text-stone-400 dark:text-slate-500' : 'text-stone-800 dark:text-slate-200 font-semibold'} break-words">${escapeHtml(sub.title)}</span>
                        ${renderListSubjectBadge(sub, cat)}
                        ${(sub.date || sub.time) ? getUrgencyBadge(sub.date, sub.time, isSubDone) : ''}
                        ${hasSubs ? `
                          <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${sub.id}')" class="text-[9px] px-1.5 py-0.2 rounded-full font-mono font-bold ${allDone ? 'bg-theme-accent text-white' : (isCollapsed ? 'bg-theme-warning-soft text-theme-warning dark:text-theme-warning border border-theme-warning' : 'bg-theme-soft text-theme-main border border-theme')} shrink-0 hover:scale-105 transition" title="${isCollapsed ? 'Plegado. Clic para desplegar' : 'Desplegado. Clic para plegar'}">
                            ${isCollapsed ? '▶ ' : ''}${subStats.done}/${subStats.total}
                          </button>
                        ` : ''}
                      </div>
                    </div>
                    <!-- Acciones Descongestionadas Atenuadas -->
                    <div class="flex items-center gap-0.5 sm:gap-1 shrink-0 opacity-80 hover:opacity-100 transition">
                      ${!isSubDone ? `<button type="button" onclick="event.stopPropagation(); app.openFocusForTask('${cat}', '${sub.id}')" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-500 dark:text-slate-300 hover:text-theme-main flex items-center justify-center transition shadow-xs" title="Abrir paso en Modo Enfoque"><svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></button>` : ''}
                      <button type="button" onclick="app.openAddSubtaskModal('${cat}', '${sub.id}')" class="px-1.5 sm:px-2 py-0.5 rounded-lg bg-theme-soft hover:bg-theme-main hover:text-white border border-theme text-theme-main font-semibold text-[9px] flex items-center gap-0.5 transition" title="Añadir subnota dentro de '${sub.title.replace(/'/g, "\\'")}'"><span>+</span><span>${isNarrowListContainer ? 'Sub' : '<span class="hidden sm:inline">Subnota</span><span class="sm:hidden">Sub</span>'}</span></button>
                      <button type="button" onclick="app.openItemActionsMenu(event, '${cat}', '${sub.id}')" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${sub.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                    </div>
                  </div>

                  <!-- Nivel Siguiente Recursivo si no está plegado -->
                  ${hasSubs && !isCollapsed ? renderSubnotesTree(sub.children, cat, depth + 1, childSearchQ) : ''}
                </div>
              `;
            }).join('')}
          </div>
        `;
      }

      function renderListsTree() {
        const _treeEl = document.getElementById('listItemsTree');
        const _compEl = document.getElementById('listCompletedTree');
        const _prevTreeScroll = _treeEl ? _treeEl.scrollTop : 0;
        const _prevCompScroll = _compEl ? _compEl.scrollTop : 0;
        visibleListItemIds = [];
        const cat = state.ui.listTab || 'entregas';
        const sort = state.ui.listSort || 'manual';
        const rawSearch = (state.ui && state.ui.listSearchQuery) ? String(state.ui.listSearchQuery) : '';
        const searchQ = (typeof normalizeSearchText === 'function')
          ? normalizeSearchText(rawSearch)
          : rawSearch.trim().toLowerCase();
        const _listPanelEl = (typeof document !== 'undefined') ? document.getElementById('interactiveListsPanel') : null;
        const isNarrowListContainer = !!(_listPanelEl && (_listPanelEl.closest('#workspaceSidebar, #sidebarWidgetsContainer, #globalSidebarBody, #dockRightSidebarBody, #dockRightSidebar') || (_listPanelEl.clientWidth > 0 && _listPanelEl.clientWidth < 400)));

        const searchInp = document.getElementById('listSearchInput');
        if (searchInp && document.activeElement !== searchInp && searchInp.value !== rawSearch) {
          searchInp.value = rawSearch;
        }
        const searchClearBtn = document.getElementById('listSearchClearBtn');
        if (searchClearBtn) searchClearBtn.classList.toggle('hidden', !searchQ);

        ['entregas', 'notas', 'compras', 'objetivos'].forEach(c => {
          const btn = document.getElementById(`listTab_${c}`);
          if (!btn) return;
          if (c === cat) {
            btn.className = 'py-1.5 px-1 rounded-lg bg-theme-main text-white font-bold shadow-xs flex items-center justify-center gap-1.5 transition';
          } else {
            btn.className = 'py-1.5 px-1 rounded-lg text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-100 flex items-center justify-center gap-1.5 transition';
          }
        });

        // Fechas universales habilitadas para todas las pestañas de listas
        const dateBox = document.getElementById('newListItemDateBox');
        if (dateBox) dateBox.classList.remove('hidden');

        const sManual = document.getElementById('sortManualBtn');
        const sDate = document.getElementById('sortDateBtn');
        const sName = document.getElementById('sortNameBtn');
        if (sManual && sDate && sName) {
          sManual.className = sort === 'manual' ? 'font-bold text-theme-main underline underline-offset-2' : 'hover:text-theme-main transition-colors text-stone-500 dark:text-slate-400';
          sDate.className = sort === 'date' ? 'font-bold text-theme-main underline underline-offset-2' : 'hover:text-theme-main transition-colors text-stone-500 dark:text-slate-400';
          sName.className = sort === 'name' ? 'font-bold text-theme-main underline underline-offset-2' : 'hover:text-theme-main transition-colors text-stone-500 dark:text-slate-400';
        }

        let rawItems = [...(state.lists[cat] || [])];
        syncListSubjectControls(cat, rawItems);
        const rawSubjectFilter = ((cat === 'notas' || cat === 'entregas') && state.ui && typeof state.ui.listSubjectFilter === 'string' && state.ui.listSubjectFilter)
          ? state.ui.listSubjectFilter
          : '__all__';
        const activeSubjectFilter = (rawSubjectFilter === '__general__') ? '__all__' : rawSubjectFilter;

        // Manejo de Barra de Filtro Activo desde Avisos/Hitos
        const filterBar = document.getElementById('listFilterActiveBar');
        const filterText = document.getElementById('listFilterActiveText');
        const activeFilter = state.ui.activeListFilter;
        let filteredIdsSet = null;

        if (activeFilter && activeFilter.ids && Array.isArray(activeFilter.ids) && activeFilter.ids.length > 0) {
          filteredIdsSet = new Set(activeFilter.ids);
          if (filterBar) filterBar.classList.remove('hidden');
          if (filterText) filterText.textContent = activeFilter.label || `Mostrando ${activeFilter.ids.length} notas seleccionadas`;
        } else {
          if (filterBar) filterBar.classList.add('hidden');
        }

        // Función auxiliar para saber si un nodo o alguno de sus descendientes está en el filtro
        function nodeMatchesFilter(n) {
          if (!filteredIdsSet) return true;
          if (filteredIdsSet.has(n.id)) return true;
          if (Array.isArray(n.children)) {
            return n.children.some(c => nodeMatchesFilter(c));
          }
          return false;
        }

        // Separar elementos activos vs completados
        let activeItems = rawItems.filter(it => it.isContainer || (!it.done && it.status !== 'done' && it.status !== 'completed'));
        let completedItems = rawItems.filter(it => !it.isContainer && (it.done === true || it.status === 'done' || it.status === 'completed'));

        if ((cat === 'notas' || cat === 'entregas') && typeof filterListNodesBySubject === 'function') {
          activeItems = filterListNodesBySubject(activeItems, activeSubjectFilter, state);
          completedItems = filterListNodesBySubject(completedItems, activeSubjectFilter, state);
        }

        if (filteredIdsSet) {
          activeItems = activeItems.filter(it => nodeMatchesFilter(it));
        }
        if (searchQ) {
          activeItems = activeItems.filter(it => _nodeMatchesListSearch(it, searchQ));
          completedItems = completedItems.filter(it => _nodeMatchesListSearch(it, searchQ));
        }

        // Ordenación de activos: Pinned arriba primero, luego por criterio elegido
        activeItems.sort((a, b) => {
          if (a.pinned && !b.pinned) return -1;
          if (!a.pinned && b.pinned) return 1;
          if (sort === 'date') {
            const dtA = ((a.date || '9999-99-99') + ' ' + (a.time || '00:00')).trim();
            const dtB = ((b.date || '9999-99-99') + ' ' + (b.time || '00:00')).trim();
            return dtA.localeCompare(dtB);
          }
          if (sort === 'name') return a.title.localeCompare(b.title);
          return 0; // manual
        });

        const container = document.getElementById('listItemsTree');
        if (activeItems.length === 0) {
          const isSubjectFiltered = (cat === 'notas' || cat === 'entregas') && activeSubjectFilter && activeSubjectFilter !== '__all__';
          if (searchQ) {
            container.innerHTML = `<div class="py-5 px-3 text-center space-y-2"><span class="text-stone-400 text-[11px] block">Sin resultados para "${escapeHtml(rawSearch.trim())}"${isSubjectFiltered ? ' en este filtro de asignatura' : ''}.</span><div class="flex items-center justify-center gap-1.5"><button type="button" onclick="app.clearListSearch()" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme text-theme-main text-[11px] font-bold hover:opacity-90 transition cursor-pointer">Limpiar búsqueda</button>${isSubjectFiltered ? `<button type="button" onclick="app.setListSubjectFilter('__all__')" class="px-3 py-1.5 rounded-xl subpanel-bg border border-theme/30 text-stone-700 dark:text-slate-200 text-[11px] font-bold hover:border-theme transition cursor-pointer">Ver General</button>` : ''}</div></div>`;
          } else if (isSubjectFiltered) {
            const emptySubLabel = activeSubjectFilter === '__archived__' ? 'Archivadas' : activeSubjectFilter;
            container.innerHTML = `<div class="py-5 px-3 text-center space-y-2"><span class="text-stone-400 text-[11px] block">Sin elementos activos en "${escapeHtml(emptySubLabel)}".</span><button type="button" onclick="app.setListSubjectFilter('__all__')" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme text-theme-main text-[11px] font-bold hover:opacity-90 transition cursor-pointer">Ver General</button></div>`;
          } else {
            container.innerHTML = `<div class="py-5 px-3 text-center space-y-2"><span class="text-slate-400 text-[11px] block">No hay tareas o elementos activos en esta lista.</span><button type="button" onclick="const el=document.getElementById('newListItemInput'); if(el){el.focus();}" class="px-3 py-1.5 rounded-xl bg-theme-soft border border-theme text-theme-main text-[11px] font-bold hover:opacity-90 transition cursor-pointer">+ Añadir primer elemento</button></div>`;
          }
        } else {
          const normFn = (typeof normalizeSearchText === 'function')
            ? normalizeSearchText
            : (s) => String(s || '').toLowerCase();
          container.innerHTML = activeItems.map((item, idx) => {
            visibleListItemIds.push(item.id);
            const isSelected = selectedListItemIds.has(item.id);
            const selectClass = isSelected ? 'ring-2 ring-theme-main bg-theme-soft border-theme-main shadow-md' : '';
            const isPinned = !!item.pinned;
            const isContainer = !!item.isContainer;
            const pinClass = isPinned ? 'border-l-4 border-theme-warning bg-theme-warning-soft' : '';
            const selfDirectMatch = searchQ ? normFn(`${item.title || ''} ${item.note || ''}`).includes(searchQ) : false;
            const childSearchQ = (searchQ && !selfDirectMatch) ? searchQ : '';

            // Renderizado de Carpeta / Paquete Permanente
            if (isContainer) {
              const children = Array.isArray(item.children) ? item.children : [];
              const stats = countTreeStats(children);
              const totalSubs = stats.total;
              const doneSubs = stats.done;
              const allDone = totalSubs > 0 && doneSubs === totalSubs;
              const subPct = stats.pct;
              const isCollapsed = searchQ ? false : !!item.collapsed;

              return `
                <div id="list-item-${item.id}" data-item-id="${item.id}" draggable="true" ondragstart="app.handleListDragStart(event, '${cat}', '${item.id}')" ondragend="app.handleListDragEnd(event)" ondragover="app.handleListDragOver(event, '${cat}', '${item.id}')" ondragleave="app.handleListDragLeave(event)" ondrop="app.handleListDrop(event, '${cat}', '${item.id}')" ontouchstart="app.handleListTouchStart(event, '${cat}', '${item.id}')" ontouchmove="app.handleListTouchMove(event)" ontouchend="app.handleListTouchEnd(event)" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" onclick="if(event.target.tagName !== 'BUTTON' && event.target.tagName !== 'INPUT' && (event.ctrlKey || event.metaKey || event.shiftKey || app.isSelectionModeActive())) { app.handleItemCheckboxToggle('${item.id}', event); }" class="p-2.5 rounded-xl subpanel-bg border ${pinClass} space-y-2 text-xs shadow-sm draggable-card cursor-pointer ${selectClass}">
                  <!-- Cabecera de la Carpeta Permanente (Título Máxima Prioridad + •••) -->
                  <div class="flex items-center justify-between gap-1.5 border-b border-stone-200/70 dark:border-slate-800/80 pb-1.5">
                    <div class="flex items-center gap-1.5 flex-1 min-w-0 pr-1">
                      <label class="cursor-pointer flex items-center pr-0.5 shrink-0 ${selectionModeActive || selectedListItemIds.size > 0 ? '' : 'hidden'}" onclick="event.stopPropagation()">
                        <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="app.handleItemCheckboxToggle('${item.id}', event)" class="rounded accent-theme-main w-3.5 h-3.5 cursor-pointer">
                      </label>
                      ${totalSubs > 0 ? `
                        <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" class="w-5 h-5 rounded hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-400 dark:text-slate-400 hover:text-theme-main transition text-xs shrink-0 font-bold flex items-center justify-center leading-none" title="${isCollapsed ? 'Desplegar paquete' : 'Plegar paquete'}">
                          ${isCollapsed ? '▶' : '▼'}
                        </button>
                      ` : ''}
                      <span class="cursor-pointer text-theme-main shrink-0 flex items-center" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" title="Plegar/Desplegar">
                        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                      </span>
                      <div class="flex-1 min-w-0 flex flex-wrap items-center gap-1 cursor-pointer" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')">
                        <span ondblclick="event.stopPropagation(); app.startInlineRenameListNode(event, '${cat}', '${item.id}')" title="Doble clic para renombrar" class="font-extrabold text-stone-900 dark:text-white text-[13px] break-words min-w-0">${escapeHtml(item.title)}</span>
                        ${renderListSubjectBadge(item, cat)}
                        ${isPinned ? `<span class="inline-flex items-center text-theme-warning shrink-0" title="Nota fijada"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg></span>` : ''}
                        ${(item.date || item.time) ? getUrgencyBadge(item.date, item.time, allDone) : ''}
                      </div>
                    </div>
                    <!-- Acciones Carpeta Descongestionadas con ••• -->
                    <div class="flex items-center gap-0.5 sm:gap-1 shrink-0 opacity-85 hover:opacity-100 transition">
                      <button type="button" onclick="event.stopPropagation(); app.openFocusForTask('${cat}', '${item.id}')" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-500 dark:text-slate-300 hover:text-theme-main flex items-center justify-center transition shadow-xs" title="Abrir paquete en Modo Enfoque"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></button>
                      <button type="button" onclick="app.openAddSubtaskModal('${cat}', '${item.id}')" class="px-1.5 sm:px-2 py-0.5 rounded-lg bg-theme-soft hover:bg-theme-main hover:text-white border border-theme text-theme-main font-bold text-[9.5px] sm:text-[10px] transition flex items-center gap-0.5" title="Añadir subnota o entrega a este paquete"><span>+</span><span>${isNarrowListContainer ? 'Sub' : '<span class="hidden sm:inline">Subnota</span><span class="sm:hidden">Sub</span>'}</span></button>
                      <button type="button" onclick="app.openItemActionsMenu(event, '${cat}', '${item.id}')" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                    </div>
                  </div>

                  <!-- Estado del paquete y barra de progreso -->
                  <div class="flex items-center justify-between text-[10px] text-stone-500 dark:text-slate-400">
                    <span class="font-semibold text-stone-600 dark:text-slate-300">${item.note ? escapeHtml(item.note) : 'Paquete permanente'}</span>
                    ${allDone ? `
                      <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" class="px-2 py-0.5 rounded-full bg-theme-accent text-white font-bold font-mono">Al día (${doneSubs}/${totalSubs}) ${isCollapsed ? '▶' : '▼'}</button>
                    ` : (totalSubs === 0 ? `
                      <span class="px-2 py-0.5 rounded-full bg-stone-200/60 dark:bg-slate-800 text-stone-500 dark:text-slate-400 font-mono">Sin entregas asignadas</span>
                    ` : `
                      <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" class="px-2 py-0.5 rounded-full bg-theme-soft text-theme-main border border-theme font-bold font-mono">${doneSubs}/${totalSubs} (${subPct}%) ${isCollapsed ? '▶' : '▼'}</button>
                    `)}
                  </div>

                  ${totalSubs > 0 ? `
                    <div class="h-1.5 w-full bg-stone-200 dark:bg-slate-900 rounded-full overflow-hidden border border-stone-300/60 dark:border-slate-800">
                      <div style="width: ${subPct}%" class="h-full bg-theme-main transition-all duration-300"></div>
                    </div>
                  ` : ''}

                  <!-- Subtareas / Entregas dentro del Paquete (Recursivo si no está plegado) -->
                  ${totalSubs > 0 && !isCollapsed ? renderSubnotesTree(children, cat, 1, childSearchQ) : ''}
                </div>
              `;
            }

            // Renderizado de Tarea / Nota Normal (con soporte para subnotas recursivas y •••)
            const children = Array.isArray(item.children) ? item.children : [];
            const stats = countTreeStats(children);
            const hasChildren = stats.total > 0;
            const isCollapsed = searchQ ? false : !!item.collapsed;
            const allDone = hasChildren && stats.total > 0 && stats.done === stats.total;
            const isItemDone = Boolean(item.done || item.status === 'done' || item.status === 'completed');
            const popCls = (typeof window !== 'undefined' && window._ccJustCheckedListId === item.id && isItemDone) ? 'cc-check-pop' : '';

            return `
              <div id="list-item-${item.id}" data-item-id="${item.id}" draggable="true" ondragstart="app.handleListDragStart(event, '${cat}', '${item.id}')" ondragend="app.handleListDragEnd(event)" ondragover="app.handleListDragOver(event, '${cat}', '${item.id}')" ondragleave="app.handleListDragLeave(event)" ondrop="app.handleListDrop(event, '${cat}', '${item.id}')" ontouchstart="app.handleListTouchStart(event, '${cat}', '${item.id}')" ontouchmove="app.handleListTouchMove(event)" ontouchend="app.handleListTouchEnd(event)" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" onclick="if(event.target.tagName !== 'BUTTON' && event.target.tagName !== 'INPUT' && (event.ctrlKey || event.metaKey || event.shiftKey || app.isSelectionModeActive())) { app.handleItemCheckboxToggle('${item.id}', event); }" class="p-2.5 rounded-xl subpanel-bg border ${pinClass} space-y-2 text-xs transition shadow-sm draggable-card cursor-pointer ${selectClass}">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-start gap-1.5 flex-1 min-w-0">
                    <label class="cursor-pointer flex items-center pr-0.5 pt-0.5 shrink-0 ${selectionModeActive || selectedListItemIds.size > 0 ? '' : 'hidden'}" onclick="event.stopPropagation()">
                      <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="app.handleItemCheckboxToggle('${item.id}', event)" class="rounded accent-theme-main w-3.5 h-3.5 cursor-pointer">
                    </label>
                    ${hasChildren ? `
                      <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" class="w-4 h-4 rounded hover:bg-stone-200 dark:hover:bg-slate-800 text-stone-400 dark:text-slate-400 hover:text-theme-main transition text-[9px] shrink-0 font-bold flex items-center justify-center leading-none mt-0.5" title="${isCollapsed ? 'Desplegar subnotas' : 'Plegar subnotas'}">
                        ${isCollapsed ? '▶' : '▼'}
                      </button>
                    ` : ''}
                    <button type="button" onclick="app.toggleListItemStatus('${cat}', '${item.id}')" class="w-4 h-4 rounded-md flex items-center justify-center border transition shrink-0 mt-0.5 ${popCls} ${isItemDone ? 'bg-theme-main border-theme-main text-white' : 'border-stone-400 dark:border-slate-600 hover:border-theme-main'}" title="${isItemDone ? 'Marcar pendiente' : 'Marcar completado'}">
                      ${isItemDone ? '<svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
                    </button>
                    <div class="flex-1 min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span ondblclick="event.stopPropagation(); app.startInlineRenameListNode(event, '${cat}', '${item.id}')" title="Doble clic para renombrar" class="font-bold text-stone-900 dark:text-white break-words">${escapeHtml(item.title)}</span>
                        ${renderListSubjectBadge(item, cat)}
                        ${isPinned ? `<span class="inline-flex items-center text-theme-warning shrink-0" title="Nota fijada"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z"/></svg></span>` : ''}
                        ${(item.date || item.time) ? getUrgencyBadge(item.date, item.time, isItemDone) : ''}
                        ${hasChildren ? `
                          <button type="button" onclick="app.toggleCollapseListNode('${cat}', '${item.id}')" class="text-[9px] px-1.5 py-0.2 rounded-full font-mono ${allDone ? 'bg-theme-accent text-white' : (isCollapsed ? 'bg-theme-warning-soft text-theme-warning dark:text-theme-warning border border-theme-warning' : 'bg-theme-soft text-theme-main border border-theme')} font-bold hover:scale-105 transition" title="${isCollapsed ? 'Plegado. Clic para desplegar' : 'Desplegado. Clic para plegar'}">
                            ${isCollapsed ? '▶ ' : ''}${stats.done}/${stats.total}
                          </button>
                        ` : ''}
                      </div>
                      ${item.note ? `<div class="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5 leading-tight">${escapeHtml(item.note)}</div>` : ''}
                    </div>
                  </div>
                  <!-- Acciones Tarea con ••• -->
                  <div class="flex items-center gap-0.5 sm:gap-1 shrink-0 opacity-85 hover:opacity-100 transition">
                    ${!isItemDone ? `<button type="button" onclick="event.stopPropagation(); app.openFocusForTask('${cat}', '${item.id}')" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-500 dark:text-slate-300 hover:text-theme-main flex items-center justify-center transition shadow-xs" title="Abrir en Modo Enfoque"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></button>` : ''}
                    <button type="button" onclick="app.openAddSubtaskModal('${cat}', '${item.id}')" class="px-1.5 py-0.5 rounded-lg bg-theme-soft hover:bg-theme-main hover:text-white border border-theme text-theme-main font-semibold text-[9.5px] sm:text-[10px] flex items-center gap-0.5 transition" title="Añadir subnota"><span>+</span><span>${isNarrowListContainer ? 'Sub' : '<span class="hidden sm:inline">Subnota</span><span class="sm:hidden">Sub</span>'}</span></button>
                    <button type="button" onclick="app.openItemActionsMenu(event, '${cat}', '${item.id}')" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                  </div>
                </div>

                <!-- Subnotas dentro del Item (Recursivo si no está plegado) -->
                ${hasChildren && !isCollapsed ? renderSubnotesTree(children, cat, 1, childSearchQ) : ''}
              </div>
            `;
          }).join('');
        }

        // Sincronización instantánea del banner de hitos con cualquier cambio de listas
        renderMilestoneWidget();

        // Renderizado del Acordeón de Completadas
        const compSection = document.getElementById('listCompletedSection');
        if (completedItems.length === 0) {
          compSection.classList.add('hidden');
        } else {
          compSection.classList.remove('hidden');
          const isOpen = !!state.ui.completedOpen;
          document.getElementById('listCompletedTitle').innerHTML = `
            <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
            <span>Completadas (${completedItems.length})</span>
          `;
          document.getElementById('listCompletedToggleIcon').textContent = isOpen ? '▲' : '▼';
          const compTree = document.getElementById('listCompletedTree');
          if (isOpen) {
            compTree.classList.remove('hidden');
            compTree.innerHTML = completedItems.map(item => {
              visibleListItemIds.push(item.id);
              const isSelected = selectedListItemIds.has(item.id);
              const selectClass = isSelected ? 'ring-2 ring-theme-main bg-theme-soft border-theme-main' : '';
              return `
                <div data-item-id="${item.id}" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" onclick="if(event.target.tagName !== 'BUTTON' && event.target.tagName !== 'INPUT' && (event.ctrlKey || event.metaKey || event.shiftKey || app.isSelectionModeActive())) { app.handleItemCheckboxToggle('${item.id}', event); }" class="p-1.5 rounded-lg subpanel-bg border border-slate-800/80 flex items-center justify-between gap-2 text-xs opacity-75 hover:opacity-100 transition cursor-pointer ${selectClass}">
                  <div class="flex items-center gap-2 flex-1 min-w-0">
                    <label class="cursor-pointer flex items-center shrink-0 ${selectionModeActive || selectedListItemIds.size > 0 ? '' : 'hidden'}" onclick="event.stopPropagation()">
                      <input type="checkbox" ${isSelected ? 'checked' : ''} onchange="app.handleItemCheckboxToggle('${item.id}', event)" class="rounded accent-theme-main w-3 h-3 cursor-pointer">
                    </label>
                    <button onclick="app.toggleListItemStatus('${cat}', '${item.id}')" class="w-4 h-4 rounded-md flex items-center justify-center bg-theme-main border border-theme-main text-white shrink-0 hover:opacity-90 transition" title="Restaurar tarea">
                      <svg class="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                    </button>
                    <div class="truncate line-through text-slate-500 flex-1 flex items-center gap-1.5 min-w-0">
                      <span class="font-medium truncate">${escapeHtml(item.title)}</span>
                      ${renderListSubjectBadge(item, cat)}
                      ${(item.date || item.time) ? `<span class="text-[10px] ml-0.5 opacity-70 shrink-0">(${[item.date, item.time].filter(Boolean).join(' ')})</span>` : ''}
                    </div>
                  </div>
                  <div class="flex items-center gap-1">
                    <button onclick="app.deleteListItem('${cat}', '${item.id}')" class="text-slate-500 hover:text-theme-accent px-1 font-bold text-xs" title="Borrar definitivamente">✕</button>
                    <button type="button" onclick="app.openItemActionsMenu(event, '${cat}', '${item.id}')" oncontextmenu="app.openItemActionsMenu(event, '${cat}', '${item.id}'); return false;" class="w-6 h-6 rounded-lg subpanel-bg border border-stone-300/60 dark:border-slate-700/60 hover:border-theme-main text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white flex items-center justify-center font-bold text-xs transition shadow-xs" title="Más opciones">•••</button>
                  </div>
                </div>
              `;
            }).join('') + `
              <div class="pt-1 text-right">
                <button onclick="app.clearCompletedList('${cat}')" class="text-[10px] text-slate-500 hover:text-theme-accent font-semibold">Vaciar completadas</button>
              </div>
            `;
          } else {
            compTree.classList.add('hidden');
          }
        }

        // Sincronizar visibilidad y conteo de la barra de acciones masivas y mini-calendario de notas
        updateBulkToolbar();
        renderNotesMiniCalendar();
        if (_treeEl) _treeEl.scrollTop = _prevTreeScroll;
        if (_compEl) _compEl.scrollTop = _prevCompScroll;
      }


if (typeof window !== 'undefined') {
  window.ListsCalendar = { getAllUpcomingMilestones, renderMilestoneWidget, renderNotesMiniCalendar, getUrgencyBadge, renderListsTree };
}
