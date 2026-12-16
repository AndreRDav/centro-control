// CENTRO DE CONTROL - 12-COLUMN GRID ENGINE & DEVICE PROFILES
// Dynamic 12xH Layout, Drag & Drop, Auto-Compact & Device Library
'use strict';

var GridEngine = {
        ALLOWED_COL_SPANS: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        QUICK_COL_PRESETS: [4, 6, 8, 12],

        snapColSpan(rawSpan, minCols = 3) {
          const floor = Math.max(1, Math.min(12, parseInt(minCols, 10) || 3));
          const rounded = Math.round(Number(rawSpan) || floor);
          return Math.max(floor, Math.min(12, rounded));
        },

        getBoardLayoutMode() {
          const gridEl = (typeof document !== 'undefined')
            ? (document.getElementById('tab1MainGrid') || document.getElementById('workspaceGrid'))
            : null;
          const winW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
          const parentW = (gridEl && gridEl.parentElement && gridEl.parentElement.clientWidth > 0)
            ? gridEl.parentElement.clientWidth
            : winW;
          const containerW = Math.min(winW, parentW);
          if (winW >= 1024 && containerW >= 860) return 'desktop';
          if (winW >= 768 && containerW >= 540) return 'tablet';
          return 'mobile';
        },

        mapColSpanToTabletCols(colSpan) {
          const c = Math.max(3, Math.min(12, parseInt(colSpan, 10) || 12));
          return Math.max(2, Math.min(6, Math.round(c / 2)));
        },

        persistLayoutIfNotEditing() {
          if (this.isBoardEditMode()) return false;
          if (window.WorkspacesManager && typeof window.WorkspacesManager.syncActiveViewFolder === 'function') {
            window.WorkspacesManager.syncActiveViewFolder();
          }
          if (typeof saveState === 'function') saveState();
          return true;
        },

        cleanupDragArtifacts() {
          const ghost = document.getElementById('boardGridDragGhost');
          if (ghost) {
            ghost.style.display = 'none';
            ghost.classList.remove('ghost-scaling-up');
          }
          const placeholder = document.getElementById('gridDropPlaceholder');
          if (placeholder) placeholder.style.display = 'none';
          document.querySelectorAll('.card-will-displace').forEach(el => el.classList.remove('card-will-displace'));
          document.querySelectorAll('.grid-displacement-preview').forEach(el => el.remove());
          document.querySelectorAll('.drawer-drop-highlight').forEach(el => el.classList.remove('drawer-drop-highlight'));
          document.querySelectorAll('.dock-drop-highlight').forEach(el => el.classList.remove('dock-drop-highlight'));
          document.querySelectorAll('.editorial-card').forEach(el => {
            if (el.style.opacity && el.style.opacity !== '1') el.style.opacity = '1';
          });
        },

        previewNeighborDisplacement(layout, movingId, targetCol, targetRow, targetColSpan, targetRowSpan) {
          document.querySelectorAll('.card-will-displace').forEach(el => el.classList.remove('card-will-displace'));
          document.querySelectorAll('.grid-displacement-preview').forEach(el => el.remove());
          if (!layout || !layout[movingId]) return;

          const container = document.getElementById('tab1MainGrid') || document.querySelector('.dashboard-grid-12');
          const simLayout = JSON.parse(JSON.stringify(layout));
          simLayout[movingId].col = targetCol;
          simLayout[movingId].row = targetRow;
          simLayout[movingId].colSpan = targetColSpan;
          simLayout[movingId].rowSpan = targetRowSpan;

          this.resolveGridCollisions(simLayout, movingId);

          Object.keys(simLayout).forEach(otherId => {
            if (otherId === movingId) return;
            const orig = layout[otherId];
            const next = simLayout[otherId];
            if (!orig || !next) return;
            if (orig.row !== next.row) {
              const otherEl = document.getElementById(otherId);
              if (otherEl) otherEl.classList.add('card-will-displace');
              if (container) {
                const ghostShift = document.createElement('div');
                ghostShift.className = 'grid-displacement-preview';
                ghostShift.style.gridColumn = `${next.col} / span ${next.colSpan}`;
                ghostShift.style.gridRow = `${next.row} / span ${next.rowSpan || 4}`;
                const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(otherId) : null;
                ghostShift.textContent = `${def ? def.name : otherId} → Fila ${next.row}`;
                container.appendChild(ghostShift);
              }
            }
          });
        },

// GESTIÓN DE CUADRÍCULA TETRIS 12xH Y EDICIÓN DE TABLERO
        // ========================================================
        getMinStructuralRows(cardId) {
          return cardId === 'todayFocusContainer' ? 3 : 2;
        },

        computeEffectiveRowState(id, cfg, naturalRows) {
          const floor = this.getMinStructuralRows(id);
          const minReq = Math.max(floor, naturalRows || floor);
          const hasManual = cfg && cfg.manualRows !== null && cfg.manualRows !== undefined && !isNaN(Number(cfg.manualRows));
          if (!hasManual) {
            return { rowSpan: minReq, manualCompact: false, hasExtra: false, manualRows: null };
          }
          const manualVal = Math.max(floor, parseInt(cfg.manualRows, 10) || minReq);
          if (manualVal < minReq) {
            return { rowSpan: manualVal, manualCompact: true, hasExtra: false, manualRows: manualVal };
          }
          if (manualVal > minReq) {
            return { rowSpan: manualVal, manualCompact: false, hasExtra: true, manualRows: manualVal };
          }
          return { rowSpan: minReq, manualCompact: false, hasExtra: false, manualRows: null };
        },

        packLayoutVertically(layout) {
          if (!layout) return;
          const allCards = Object.keys(layout).map(id => ({ id, ...layout[id] }));
          const pinnedCards = allCards.filter(c => !!c.isPinned);
          const unpinnedCards = allCards.filter(c => !c.isPinned);
          const placedCards = [...pinnedCards];

          unpinnedCards.sort((a, b) => (a.row || 1) - (b.row || 1) || (a.col || 1) - (b.col || 1));

          unpinnedCards.forEach(item => {
            let candidateRow = 1;
            let fits = false;
            const itemSpan = item.rowSpan || item.minRows || this.getMinStructuralRows(item.id);
            while (!fits) {
              fits = true;
              for (let p = 0; p < placedCards.length; p++) {
                const placed = placedCards[p];
                const placedSpan = placed.rowSpan || placed.minRows || this.getMinStructuralRows(placed.id);
                const colsOverlap = Math.max(item.col, placed.col) < Math.min(item.col + item.colSpan, placed.col + placed.colSpan);
                const rowsOverlap = Math.max(candidateRow, placed.row) < Math.min(candidateRow + itemSpan, placed.row + placedSpan);
                if (colsOverlap && rowsOverlap) {
                  candidateRow = placed.row + placedSpan;
                  fits = false;
                  break;
                }
              }
            }
            item.row = candidateRow;
            placedCards.push(item);
          });

          placedCards.forEach(c => {
            if (layout[c.id]) {
              layout[c.id].row = c.row;
            }
          });

          this.resolveGridCollisions(layout, null);
        },

        // 1. MEDICIÓN INTRÍNSECA SÍNCRONA ("A MÁS ANCHO, MENOS ALTO", CERO PARPADEO)
        measureNaturalRows(cardEl) {
          if (!cardEl || cardEl.classList.contains('hidden') || cardEl.style.display === 'none') {
            return 0;
          }
          const isCompact = cardEl.classList.contains('card-mode-compact');
          const fallbackMins = {
            todayFocusContainer: 10,
            notesMiniCalendarPanel: 4,
            interactiveListsPanel: 4,
            tab1RecentExpensesBar: 2,
            tab2ModularHabitsSection: 5,
            tab2ScheduleSection: 6,
            tab2AttendanceRulesSection: 4,
            tab3BudgetConfigCard: 4,
            tab3SavingsGoalsCard: 4,
            tab3PiggyCard: 3,
            tab3FixedExpensesCard: 4,
            tab3ExpensesTableCard: 4,
            tab3ExpenseChartsSection: 6,
            tab3FinanceAnalysisCard: 6,
            tab3AntExpensesCard: 4,
            tab4StudyAuditSection: 4,
            tab4CustomHabitsSection: 4,
            tab4AnatomyCard: 5,
            tab4RunningRadarCard: 5,
            tab4EvolutionSection: 6,
            topKpisWrapper: 2,
            biometricsCheckinCard: 5,
            todayTimelineCard: 5,
            focusHistoryCard: 5,
            financeCashflowCard: 6
          };
          const floor = this.getMinStructuralRows(cardEl.id);
          const normalFallback = fallbackMins[cardEl.id] || 4;
          const hiddenFallback = isCompact ? Math.max(floor, Math.round(normalFallback * 0.5)) : normalFallback;

          if (cardEl.offsetParent === null) {
            return hiddenFallback;
          }

          // Guardar temporalmente estilos inline y clase de estiramiento
          const hadExtraClass = cardEl.classList.contains('card-has-extra-height');
          if (hadExtraClass) cardEl.classList.remove('card-has-extra-height');
          const prevManualCompactAttr = cardEl.getAttribute('data-manual-compact');
          if (prevManualCompactAttr !== null) cardEl.removeAttribute('data-manual-compact');

          // Congelar la altura del grid padre y el scrollY para evitar saltos al medir desde el fondo
          const savedScrollY = (typeof window !== 'undefined') ? window.scrollY : 0;
          const parentGrid = (cardEl.parentElement && (cardEl.parentElement.id === 'workspaceGrid' || cardEl.parentElement.id === 'tab1MainGrid')) ? cardEl.parentElement : null;
          const prevParentMinH = parentGrid ? parentGrid.style.minHeight : '';
          if (parentGrid && parentGrid.offsetHeight > 0) {
            parentGrid.style.minHeight = parentGrid.offsetHeight + 'px';
          }

          const prevGridRow = cardEl.style.gridRow;
          const prevAlignSelf = cardEl.style.alignSelf;
          const prevHeight = cardEl.style.height;
          const prevMinHeight = cardEl.style.minHeight;
          const prevMaxHeight = cardEl.style.maxHeight;
          const prevOverflowY = cardEl.style.overflowY;

          // Ocultar temporalmente controles, tiradores y vista esquemática para medir el contenido real subyacente
          const overlays = cardEl.querySelectorAll('.card-resize-handle, .card-drag-shield, .board-edit-ctrl-overlay, .board-card-blind-box');
          const prevOverlayDisplay = [];
          overlays.forEach(el => {
            prevOverlayDisplay.push({ el, d: el.style.display });
            el.style.setProperty('display', 'none', 'important');
          });

          // Para todayFocusContainer, actualizar densidad de forma síncrona y evitar estiramiento artificial
          const todayRestoreNodes = [];
          if (cardEl.id === 'todayFocusContainer') {
            if (typeof app !== 'undefined' && typeof app.updateTodayDensityTier === 'function') {
              try { app.updateTodayDensityTier(); } catch (_) {}
            }
            const compoundBody = cardEl.querySelector('.habits-compound-body');
            const subToday = cardEl.querySelector('.habits-subpanel-today');
            const focusContent = cardEl.querySelector('#todayFocusContent');
            const subWeek = cardEl.querySelector('#weekTableContainer');
            const weekTableWrap = subWeek ? subWeek.querySelector('.week-table-scroll-wrap') : null;
            const weekTableEl = subWeek ? subWeek.querySelector('table') : null;
            const weekTableBody = subWeek ? subWeek.querySelector('#dailyTableBody') : null;
            [compoundBody, subToday, focusContent, subWeek, weekTableWrap, weekTableEl, weekTableBody].forEach(node => {
              if (node) {
                todayRestoreNodes.push({
                  el: node,
                  h: node.style.height,
                  maxH: node.style.maxHeight,
                  flx: node.style.flex,
                  ovf: node.style.overflow
                });
                node.style.setProperty('height', 'auto', 'important');
                node.style.setProperty('max-height', 'none', 'important');
                node.style.setProperty('flex', '0 0 auto', 'important');
                node.style.setProperty('overflow', 'visible', 'important');
              }
            });
          }

          // Colapsar slot vertical sin alterar gridColumn para medir tanto crecimiento como encogimiento real
          cardEl.style.setProperty('grid-row', 'auto / span 1', 'important');
          cardEl.style.setProperty('align-self', 'start', 'important');
          cardEl.style.setProperty('height', 'auto', 'important');
          cardEl.style.setProperty('min-height', '0px', 'important');
          cardEl.style.setProperty('max-height', 'none', 'important');
          cardEl.style.setProperty('overflow-y', 'visible', 'important');

          let naturalHeightPx = cardEl.getBoundingClientRect().height || 0;
          if (cardEl.id === 'todayFocusContainer') {
            const headerEl = cardEl.querySelector('.border-b');
            const subToday = cardEl.querySelector('.habits-subpanel-today');
            const subWeek = cardEl.querySelector('#weekTableContainer');
            const weekTableEl = subWeek ? subWeek.querySelector('table') : null;
            const topHeaderH = headerEl ? (headerEl.getBoundingClientRect().height || 44) : 44;
            const todayH = (subToday && !subToday.classList.contains('hidden')) ? (subToday.getBoundingClientRect().height + topHeaderH + 40) : 0;
            let weekH = 0;
            if (subWeek && !subWeek.classList.contains('hidden') && subWeek.style.display !== 'none') {
              const weekTopBar = subWeek.querySelector('div:first-child');
              const weekTopH = weekTopBar ? (weekTopBar.getBoundingClientRect().height || 28) : 28;
              const tableH = weekTableEl ? (weekTableEl.getBoundingClientRect().height || weekTableEl.offsetHeight || 0) : 0;
              weekH = tableH + weekTopH + topHeaderH + 44;
            }
            naturalHeightPx = Math.max(naturalHeightPx, todayH, weekH);
          }

          // Restaurar subpaneles de todayFocusContainer
          todayRestoreNodes.forEach(item => {
            item.el.style.height = item.h;
            item.el.style.maxHeight = item.maxH;
            item.el.style.flex = item.flx;
            item.el.style.overflow = item.ovf;
          });

          // Restaurar inmediatamente en el mismo tick síncrono (cero parpadeo)
          if (hadExtraClass) cardEl.classList.add('card-has-extra-height');
          if (prevManualCompactAttr !== null) cardEl.setAttribute('data-manual-compact', prevManualCompactAttr);
          cardEl.style.gridRow = prevGridRow;
          cardEl.style.alignSelf = prevAlignSelf;
          cardEl.style.height = prevHeight;
          cardEl.style.minHeight = prevMinHeight;
          cardEl.style.maxHeight = prevMaxHeight;
          cardEl.style.overflowY = prevOverflowY;
          prevOverlayDisplay.forEach(item => { item.el.style.display = item.d; });

          if (parentGrid) {
            parentGrid.style.minHeight = prevParentMinH;
          }
          if (typeof window !== 'undefined' && Math.abs(window.scrollY - savedScrollY) > 1) {
            window.scrollTo(window.scrollX, savedScrollY);
          }

          // En grid-auto-rows:40px + gap:12px, N filas = 52*N - 12px. Sumar +10 (<=12) evita oscilaciones de +1 fila.
          const requiredRows = Math.ceil(Math.max(0, naturalHeightPx + 10) / 52);
          return Math.max(floor, requiredRows);
        },

        // 2. RESOLUCIÓN DE COLISIONES 2D EN CASCADA (CASCADE PUSH) CON PRIORIDAD PARA RECUADROS FIJADOS (PIN)
        resolveGridCollisions(tabKeyOrLayout, priorityId) {
          let layout;
          if (tabKeyOrLayout && typeof tabKeyOrLayout === 'object') {
            layout = tabKeyOrLayout;
          } else {
            const tabKey = tabKeyOrLayout || ('tab' + (state.activeTab || 1));
            layout = this.getGridLayout(tabKey);
          }
          if (!layout) return;

          const cards = Object.keys(layout).map(id => ({ id, ...layout[id] }));

          let hasCollision = true;
          let iterations = 0;
          const maxIterations = 60;

          while (hasCollision && iterations < maxIterations) {
            hasCollision = false;
            iterations++;

            // Ordenar: Tarjetas fijadas (isPinned === true) u obstáculo prioritario (priorityId)
            // tienen máxima prioridad inamovible
            cards.sort((a, b) => {
              const aPinned = !!a.isPinned;
              const bPinned = !!b.isPinned;
              if (aPinned && !bPinned) return -1;
              if (!aPinned && bPinned) return 1;
              if (a.id === priorityId && b.id !== priorityId) return -1;
              if (b.id === priorityId && a.id !== priorityId) return 1;
              return a.row - b.row || a.col - b.col;
            });

            for (let i = 0; i < cards.length; i++) {
              for (let j = i + 1; j < cards.length; j++) {
                const a = cards[i];
                const b = cards[j];

                // Condición 2D de solapamiento estricto
                const colsOverlap = Math.max(a.col, b.col) < Math.min(a.col + a.colSpan, b.col + b.colSpan);
                const rowsOverlap = Math.max(a.row, b.row) < Math.min(a.row + a.rowSpan, b.row + b.rowSpan);

                if (colsOverlap && rowsOverlap) {
                  hasCollision = true;
                  // Si b es pinned y a no lo es (por seguridad), a cede el paso
                  if (b.isPinned && !a.isPinned) {
                    a.row = b.row + b.rowSpan;
                  } else {
                    // La tarjeta 'a' (prioritaria/pinned/superior) empuja a la tarjeta 'b' justo debajo
                    b.row = a.row + a.rowSpan;
                  }
                }
              }
            }
          }

          cards.forEach(c => {
            if (layout[c.id]) {
              layout[c.id].row = c.row;
            }
          });
        },

        // 3. GRAVEDAD Y COMPACTACIÓN INTELIGENTE (RESPETANDO PINNED Y 0 HUECOS)
        compactGrid(tabKeyOrLayout, showToast = false, opts = {}) {
          let layout;
          let tabKey = null;
          if (tabKeyOrLayout && typeof tabKeyOrLayout === 'object') {
            layout = tabKeyOrLayout;
          } else {
            tabKey = tabKeyOrLayout || ('tab' + (state.activeTab || 1));
            layout = this.getGridLayout(tabKey);
          }
          if (!layout) return;

          // 1. Normalizar tarjetas huérfanas desplazadas a la derecha sin compañeras en su fila
          const cardKeys = Object.keys(layout);
          cardKeys.forEach(id => {
            const c = layout[id];
            if (!c || c.isPinned) return;
            if (c.col > 1) {
              const hasRowNeighbor = cardKeys.some(otherId => {
                if (otherId === id) return false;
                const o = layout[otherId];
                if (!o) return false;
                const oRow = o.row || 1;
                const cRow = c.row || 1;
                const oSpan = o.rowSpan || o.minRows || 4;
                const cSpan = c.rowSpan || c.minRows || 4;
                return Math.max(cRow, oRow) < Math.min(cRow + cSpan, oRow + oSpan);
              });
              if (!hasRowNeighbor) {
                c.col = 1;
              }
            }
          });

          // 2. Aplicar ancho síncrono al elemento en el DOM ANTES de medir sus filas naturales
          const compactLayoutMode = this.getBoardLayoutMode();
          cardKeys.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
              const cfg = layout[id];
              const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(id) : null;
              const minCols = (def && def.minColSpan) || cfg.minColSpan || 3;
              if (!cfg.colSpan || cfg.colSpan < minCols) cfg.colSpan = minCols;
              if (cfg.col + cfg.colSpan - 1 > 12) cfg.col = Math.max(1, 13 - cfg.colSpan);
              if (compactLayoutMode === 'desktop') {
                el.style.gridColumn = cfg.col + ' / span ' + cfg.colSpan;
                el.setAttribute('data-cols', String(cfg.colSpan));
              } else if (compactLayoutMode === 'tablet') {
                el.style.gridColumn = '';
                const tSpan = this.mapColSpanToTabletCols(cfg.colSpan);
                el.setAttribute('data-tablet-cols', String(tSpan));
                el.setAttribute('data-cols', String(Math.min(12, tSpan * 2)));
              } else {
                el.style.gridColumn = '';
                el.removeAttribute('data-tablet-cols');
              }
              if (id === 'tab2ScheduleSection') {
                if (typeof renderScheduleGrid === 'function') {
                  try { renderScheduleGrid(); } catch (_) {}
                } else if (typeof app !== 'undefined' && typeof app.renderScheduleGrid === 'function') {
                  try { app.renderScheduleGrid(); } catch (_) {}
                }
              }

              const minReq = this.measureNaturalRows(el);
              if (minReq > 0) layout[id].minRows = minReq;
            }
            // Alto efectivo según los 3 estados (auto-fit / manual extra / manual compacto)
            const rowState = this.computeEffectiveRowState(id, layout[id], layout[id].minRows);
            layout[id].rowSpan = rowState.rowSpan;
            layout[id].manualRows = rowState.manualRows;
          });

          // 2. Empaquetar verticalmente por gravedad respetando tarjetas fijadas (0 huecos y 0 solapamientos)
          this.packLayoutVertically(layout);

          this.applyGridLayout(tabKey);
          if (state.ui && state.ui.isBoardEditMode) {
            this.renderBoardEditHandles(tabKey, { keepMenuOpen: Boolean(opts && opts.keepMenuOpen) });
          }
          if (!this.isBoardEditMode() && typeof saveUiOnly === 'function') {
            saveUiOnly();
          }
          if (showToast) {
            this.safeToast('Tablero compactado hacia arriba (0 huecos).', 'emerald');
          }
        },

        autoFlowGrid(tabKey) {
          // No altera posiciones a menos que se invoque compactGrid explícitamente
        },

        autoLevelGrid(tabKey) {
          this.compactGrid(tabKey);
        },

        getDefaultGridLayout(tabKey) {
          const DEFAULTS = {
            tab1: {
              todayFocusContainer: { col: 1, colSpan: 12, row: 1, minRows: 12, manualRows: null, rowSpan: 16, name: 'Hábitos: Hoy y Matriz Semanal' },
              notesMiniCalendarPanel: { col: 1, colSpan: 6, row: 17, minRows: 6, manualRows: null, rowSpan: 8, name: 'Calendario' },
              interactiveListsPanel: { col: 7, colSpan: 6, row: 17, minRows: 8, manualRows: null, rowSpan: 12, name: 'Listas y Tareas' },
              tab1RecentExpensesBar: { col: 1, colSpan: 6, row: 25, minRows: 3, manualRows: null, rowSpan: 4, name: 'Movimientos Recientes' }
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
          };
          return JSON.parse(JSON.stringify(DEFAULTS[tabKey] || DEFAULTS.tab1));
        },

        getGridLayout(tabKey) {
          if (window.WorkspacesManager && typeof window.WorkspacesManager.getActiveWorkspace === 'function') {
            const ws = window.WorkspacesManager.getActiveWorkspace();
            if (ws && ws.grid) return ws.grid;
          }
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          if (!state.uiPreferences) state.uiPreferences = {};
          if (!state.uiPreferences.gridLayouts) {
            state.uiPreferences.gridLayouts = {
              desktop: {
                tab1: this.getDefaultGridLayout('tab1'),
                tab2: this.getDefaultGridLayout('tab2'),
                tab3: this.getDefaultGridLayout('tab3'),
                tab4: this.getDefaultGridLayout('tab4')
              },
              mobile: {
                tab1: ['todayFocusContainer', 'interactiveListsPanel', 'tab1RecentExpensesBar', 'notesMiniCalendarPanel'],
                tab2: ['tab2ModularHabitsSection', 'tab2ScheduleSection', 'tab2AttendanceRulesSection'],
                tab3: ['tab3BudgetConfigCard', 'tab3SavingsGoalsCard', 'tab3PiggyCard', 'tab3ExpensesTableCard', 'tab3FixedExpensesCard'],
                tab4: ['tab4StudyAuditSection', 'tab4CustomHabitsSection', 'tab4AnatomyCard', 'tab4RunningRadarCard', 'tab4EvolutionSection']
              }
            };
          }
          if (!state.uiPreferences.gridLayouts.desktop) state.uiPreferences.gridLayouts.desktop = {};
          if (!state.uiPreferences.gridLayouts.desktop[tabKey]) {
            state.uiPreferences.gridLayouts.desktop[tabKey] = this.getDefaultGridLayout(tabKey);
          }

          const current = state.uiPreferences.gridLayouts.desktop[tabKey];
          const defaults = this.getDefaultGridLayout(tabKey);

          Object.keys(defaults).forEach(id => {
            if (!current[id]) {
              current[id] = Object.assign({}, defaults[id]);
            } else {
              if (!current[id].name) current[id].name = defaults[id].name;
              if (current[id].manualRows === undefined) current[id].manualRows = null;
              if (current[id].minRows === undefined) current[id].minRows = defaults[id].minRows || 4;
            }
          });

          return current;
        },

        resetToDefaultLayout(tabKey) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          const wsName = ws ? ws.name : 'Ventana Activa';

          const doReset = () => {
            this.recordUndo('Restablecer diseño predeterminado');
            const factoryList = (window.WorkspacesManager && typeof window.WorkspacesManager.getFactoryWorkspacesForActiveView === 'function')
              ? window.WorkspacesManager.getFactoryWorkspacesForActiveView()
              : [];

            let match = factoryList.find(w => ws && w.id === ws.id);
            if (!match) {
              const wsIdx = (state.workspaces || []).findIndex(w => ws && w.id === ws.id);
              match = (wsIdx >= 0 && factoryList[wsIdx]) ? factoryList[wsIdx] : factoryList[0];
            }

            if (ws && match) {
              ws.grid = JSON.parse(JSON.stringify(match.grid || {}));
              if (ws.grid.weekTableContainer) delete ws.grid.weekTableContainer;
              ws.dockWidgets = JSON.parse(JSON.stringify(match.dockWidgets || []));

              if (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) {
                const defaultGridIds = new Set(Object.keys(ws.grid));
                state.globalSidebar.widgets = state.globalSidebar.widgets.filter(wId => !defaultGridIds.has(wId));
              }
            }

            if (window.WorkspacesManager) {
              if (typeof window.WorkspacesManager.syncActiveViewFolder === 'function') {
                window.WorkspacesManager.syncActiveViewFolder();
              }
              if (typeof window.WorkspacesManager.mountActiveWorkspace === 'function') {
                window.WorkspacesManager.mountActiveWorkspace();
              }
            }

            this.compactGrid(ws ? ws.grid : null, false);
            this.applyGridLayout(tabKey);
            this.renderBoardEditHandles(tabKey);
            this.renderWidgetsDrawer();
            this.renderDockWidgets();

            this.persistLayoutIfNotEditing();
            this.safeToast('Diseño predeterminado de "' + wsName + '" restaurado con éxito.', 'success');
          };

          if (typeof app !== 'undefined' && app.showConfirm) {
            app.showConfirm({
              title: 'Restablecer Diseño Predeterminado',
              message: '¿Deseas restablecer la ventana actual ("' + wsName + '") a su disposición original predeterminada? Todos los módulos volverán a su posición inicial.',
              confirmText: 'Restablecer',
              cancelText: 'Cancelar',
              isDanger: true
            }).then(confirmed => {
              if (confirmed) doReset();
            });
          } else {
            doReset();
          }
        },

        applyDefaultPreset(tabKey) {
          this.resetToDefaultLayout(tabKey);
        },

        applyDrawingPreset(tabKey) {
          this.resetToDefaultLayout(tabKey);
        },

        restoreFactoryWorkspaces() {
          if (window.WorkspacesManager && typeof window.WorkspacesManager.restoreFactoryWorkspaces === 'function') {
            window.WorkspacesManager.restoreFactoryWorkspaces();
          }
        },

        applyThreeInRowPreset(tabKey) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          const layout = this.getGridLayout(tabKey);
          if (!layout) return;
          this.recordUndo('Preset 3 en fila');
          const ids = Object.keys(layout);
          ids.sort((a, b) => (layout[a].row || 1) - (layout[b].row || 1) || (layout[a].col || 1) - (layout[b].col || 1));

          let currentRow = 1;
          let currentCol = 1;

          ids.forEach(id => {
            const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(id) : null;
            const minCol = (def && def.minColSpan) || 3;

            if (minCol > 4) {
              // Si requiere más de 4 columnas (ej. 6, 8 o 12), ocupa su propia fila en ancho completo (o minCol)
              if (currentCol > 1) {
                currentRow += 10;
                currentCol = 1;
              }
              layout[id].col = 1;
              layout[id].colSpan = Math.max(minCol, 12);
              layout[id].row = currentRow;
              layout[id].manualRows = null;
              currentRow += 10;
              currentCol = 1;
            } else {
              // Módulo que soporta 4 columnas (3 en fila)
              if (currentCol > 9) {
                currentRow += 10;
                currentCol = 1;
              }
              layout[id].col = currentCol;
              layout[id].colSpan = 4;
              layout[id].row = currentRow;
              layout[id].manualRows = null;
              currentCol += 4;
            }
          });

          this.compactGrid(layout, false);
          this.applyGridLayout(tabKey);
          if (state.ui && state.ui.isBoardEditMode) {
            this.renderBoardEditHandles(tabKey, { keepMenuOpen: Boolean(opts && opts.keepMenuOpen) });
          }
          this.persistLayoutIfNotEditing();
          this.safeToast('Preset 3 en fila aplicado respetando anchos mínimos.', 'indigo');
        },

        applyFiftyFiftyPreset(tabKey) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          const layout = this.getGridLayout(tabKey);
          if (!layout) return;
          this.recordUndo('Preset 50/50');
          const ids = Object.keys(layout);
          ids.sort((a, b) => (layout[a].row || 1) - (layout[b].row || 1) || (layout[a].col || 1) - (layout[b].col || 1));

          let currentRow = 1;
          let isLeft = true;

          ids.forEach(id => {
            const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(id) : null;
            const minCol = (def && def.minColSpan) || 3;

            if (minCol > 6) {
              // Si requiere más de 6 columnas (ej. 8 o 12), ocupa su propia fila en ancho completo
              if (!isLeft) {
                currentRow += 10;
                isLeft = true;
              }
              layout[id].col = 1;
              layout[id].colSpan = 12;
              layout[id].row = currentRow;
              layout[id].manualRows = null;
              currentRow += 10;
              isLeft = true;
            } else {
              // Módulo que soporta 6 columnas (50%)
              layout[id].col = isLeft ? 1 : 7;
              layout[id].colSpan = 6;
              layout[id].row = currentRow;
              layout[id].manualRows = null;
              if (!isLeft) {
                currentRow += 10;
                isLeft = true;
              } else {
                isLeft = false;
              }
            }
          });

          this.compactGrid(layout, false);
          this.applyGridLayout(tabKey);
          if (state.ui && state.ui.isBoardEditMode) {
            this.renderBoardEditHandles(tabKey, { keepMenuOpen: Boolean(opts && opts.keepMenuOpen) });
          }
          this.persistLayoutIfNotEditing();
          this.safeToast('Preset 50% / 50% aplicado respetando anchos mínimos.', 'emerald');
        },

        applyFullWidthPreset(tabKey) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          const layout = this.getGridLayout(tabKey);
          const ids = Object.keys(layout);
          ids.forEach((id, i) => {
            layout[id].col = 1;
            layout[id].colSpan = 12;
            layout[id].row = 1 + i * 12;
            layout[id].manualRows = null;
          });
          this.compactGrid(tabKey);
          this.safeToast('Todos los módulos en 100% de anchura.', 'emerald');
        },

        // APLICACIÓN DE LAYOUT (DESKTOP: CUADRÍCULA 12xH / MÓVIL: APILADO VERTICAL LIMPIO)
        applyGridLayout(tabKey) {
          this._isApplyingGridLayout = true;
          try {
            tabKey = tabKey || ('tab' + (state.activeTab || 1));
            const layoutMode = this.getBoardLayoutMode();
            const isDesktop = (layoutMode === 'desktop');
            const isTablet = (layoutMode === 'tablet');
            const gridContainerEl = (typeof document !== 'undefined') ? (document.getElementById('tab1MainGrid') || document.getElementById('workspaceGrid')) : null;
            if (gridContainerEl && gridContainerEl.classList) {
              gridContainerEl.classList.toggle('grid-mode-tablet', isTablet);
            }
            const layout = this.getGridLayout(tabKey);

          if (isDesktop) {
            const isReadMode = !this.isBoardEditMode();
            const layoutIds = Object.keys(layout).filter(id => {
              const el = document.getElementById(id);
              if (el && el.closest && el.closest('#widgetsPool')) return false;
              if (isReadMode && window.WorkspacesManager && typeof window.WorkspacesManager.isWidgetHiddenByAcademicMode === 'function' && window.WorkspacesManager.isWidgetHiddenByAcademicMode(id)) {
                return false;
              }
              return true;
            });
            const activeLayout = {};
            layoutIds.forEach(id => { activeLayout[id] = layout[id]; });

            // Paso previo en modo lectura: detectar huérfanas antes de medir para que el ancho 12c reduzca filas naturales
            const preOrphanFullWidth = new Set();
            if (isReadMode) {
              layoutIds.forEach(id => {
                const c = activeLayout[id];
                if (!c || c.manualColSpan || c.isPinned || (c.colSpan || 12) >= 12) return;
                const rStart = c.row || 1;
                const rEnd = rStart + (c.rowSpan || c.minRows || 4);
                const hasNeighbor = layoutIds.some(otherId => {
                  if (otherId === id) return false;
                  const o = activeLayout[otherId];
                  if (!o) return false;
                  const oStart = o.row || 1;
                  const oEnd = oStart + (o.rowSpan || o.minRows || 4);
                  return Math.max(rStart, oStart) < Math.min(rEnd, oEnd);
                });
                if (!hasNeighbor) preOrphanFullWidth.add(id);
              });
            }

            let rowSpanChanged = false;
            const rowStates = {};
            layoutIds.forEach(id => {
              const el = document.getElementById(id);
              if (el) {
                const cfg = layout[id];
                const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(id) : null;
                const minCols = (def && def.minColSpan) || cfg.minColSpan || 3;
                if (!cfg.colSpan || cfg.colSpan < minCols) {
                  cfg.colSpan = minCols;
                  if (cfg.col + cfg.colSpan - 1 > 12) {
                    cfg.col = Math.max(1, 13 - cfg.colSpan);
                  }
                }
                if (cfg.autoCompactFromResize && (cfg.manualRows === null || cfg.manualRows === undefined || cfg.manualRows >= 3) && (cfg.rowSpan || 0) >= 3) {
                  cfg.compact = false;
                  cfg.autoCompactFromResize = false;
                }
                if (cfg.compact) {
                  el.classList.add('card-mode-compact');
                } else {
                  el.classList.remove('card-mode-compact');
                }

                const prevRowSpan = cfg.rowSpan || this.getMinStructuralRows(id);
                const validCol = preOrphanFullWidth.has(id) ? 1 : Math.max(1, Math.min(12, parseInt(cfg.col, 10) || 1));
                const validColSpan = preOrphanFullWidth.has(id) ? 12 : Math.max(minCols, Math.min(13 - validCol, parseInt(cfg.colSpan, 10) || minCols));
                if (!preOrphanFullWidth.has(id)) {
                  cfg.col = validCol;
                  cfg.colSpan = validColSpan;
                }
                el.style.gridColumn = validCol + ' / span ' + validColSpan;
                el.setAttribute('data-cols', String(validColSpan));
                if (id === 'todayFocusContainer' && window.app && typeof window.app.syncHabitsCompoundLayout === 'function') {
                  window.app.syncHabitsCompoundLayout();
                }

                const minReq = this.measureNaturalRows(el);
                if (minReq > 0) cfg.minRows = minReq;
                const st = this.computeEffectiveRowState(id, cfg, cfg.minRows);
                rowStates[id] = st;
                if (st.rowSpan !== prevRowSpan) rowSpanChanged = true;
                cfg.rowSpan = st.rowSpan;
                cfg.manualRows = st.manualRows;
              }
            });

            // Re-compactar por gravedad automáticamente cuando cambie la altura de cualquier tarjeta
            if (rowSpanChanged && !this._isDraggingOrResizing) {
              this.packLayoutVertically(activeLayout);
            } else {
              this.resolveGridCollisions(activeLayout, null);
            }

            // Nivelación armónica por bandas, cierre de borde inferior y relleno de huérfanas (fuera de Modo Diseño)
            const balancedExtras = this.balanceGridRows(activeLayout, isReadMode);

            layoutIds.forEach(id => {
              const el = document.getElementById(id);
              if (el) {
                const cfg = layout[id];
                const bInfo = balancedExtras[id] || {};
                const validCol = Math.max(1, Math.min(12, parseInt(bInfo.renderCol || cfg.col, 10) || 1));
                const validColSpan = Math.max(3, Math.min(13 - validCol, parseInt(bInfo.renderColSpan || cfg.colSpan, 10) || 6));
                const validRow = Math.max(1, parseInt(bInfo.renderRow || cfg.row, 10) || 1);
                const st = rowStates[id] || this.computeEffectiveRowState(id, cfg, cfg.minRows);
                const validRowSpan = bInfo.renderRowSpan || st.rowSpan;

                cfg.col = Math.max(1, Math.min(12, parseInt(cfg.col, 10) || 1));
                cfg.colSpan = Math.max(3, Math.min(13 - cfg.col, parseInt(cfg.colSpan, 10) || 6));
                cfg.row = Math.max(1, parseInt(cfg.row, 10) || 1);
                cfg.rowSpan = st.rowSpan;

                const isManualRows = (st.manualRows !== null);
                el.setAttribute('data-manual-rows', isManualRows ? 'true' : 'false');
                if (st.manualCompact) {
                  el.setAttribute('data-manual-compact', 'true');
                } else {
                  el.removeAttribute('data-manual-compact');
                }

                el.style.gridColumn = validCol + ' / span ' + validColSpan;
                el.style.gridRow = validRow + ' / span ' + validRowSpan;
                el.style.width = '100%';
                el.style.height = '100%';
                el.style.minHeight = '0px';
                el.style.alignSelf = 'stretch';
                el.style.boxSizing = 'border-box';
                el.setAttribute('data-cols', String(validColSpan));
                if (el.closest && el.closest('#sidebarWidgetsContainer')) {
                  el.setAttribute('data-cols', '3');
                }

                if (window.PolymorphicCards) {
                  window.PolymorphicCards.updateCardAspect(id, validColSpan, validRowSpan);
                  window.PolymorphicCards.applyVerticalJustification(el, !!(st.hasExtra || bInfo.expandedVertically));
                }
              }
            });
          } else {
            // MÓVIL Y TABLETA (<1024px): respetar ws.mobileOrder o el orden por filas (row, col) del workspace activo
            const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
            const isReadMob = !this.isBoardEditMode();
            const layoutIds = Object.keys(layout).filter(id => {
              const el = document.getElementById(id);
              if (el && el.closest && el.closest('#widgetsPool')) return false;
              if (isReadMob && window.WorkspacesManager && typeof window.WorkspacesManager.isWidgetHiddenByAcademicMode === 'function' && window.WorkspacesManager.isWidgetHiddenByAcademicMode(id)) {
                return false;
              }
              return true;
            });
            const savedMobOrder = (ws && Array.isArray(ws.mobileOrder)) ? ws.mobileOrder.filter(id => layout[id]) : [];
            const sortedFallback = layoutIds
              .filter(id => !savedMobOrder.includes(id))
              .sort((a, b) => ((layout[a].row || 1) - (layout[b].row || 1)) || ((layout[a].col || 1) - (layout[b].col || 1)));
            const mobList = [...savedMobOrder, ...sortedFallback];
            mobList.forEach((id, idx) => {
              const el = document.getElementById(id);
              if (el) {
                el.style.gridColumn = '';
                el.style.gridRow = '';
                el.style.height = '';
                el.style.minHeight = '';
                el.style.width = '100%';
                el.style.order = String(idx);
                if (isTablet) {
                  const cfgColSpan = (layout[id] && layout[id].colSpan) || 12;
                  const tabletSpan = this.mapColSpanToTabletCols(cfgColSpan);
                  const polyCols = Math.min(12, tabletSpan * 2);
                  el.setAttribute('data-tablet-cols', String(tabletSpan));
                  el.setAttribute('data-cols', String(polyCols));
                  el.classList.remove('card-has-extra-height');
                  if (window.PolymorphicCards) {
                    window.PolymorphicCards.updateCardAspect(id, polyCols, 4);
                  }
                } else {
                  el.removeAttribute('data-tablet-cols');
                  el.setAttribute('data-cols', '4');
                  el.classList.remove('card-has-extra-height');
                  if (window.PolymorphicCards) {
                    window.PolymorphicCards.updateCardAspect(id, 4, 4);
                  }
                }
              }
            });
          }
          if (window.app) {
            if (typeof window.app.syncHabitsCompoundLayout === 'function') window.app.syncHabitsCompoundLayout();
            if (typeof window.app.syncTodayFocusCompactButton === 'function') window.app.syncTodayFocusCompactButton();
            if (typeof window.app.syncDesktopDockClearance === 'function') window.app.syncDesktopDockClearance();
          }
          } finally {
            setTimeout(() => { this._isApplyingGridLayout = false; }, 0);
          }
        },

        // NIVELACIÓN ARMÓNICA POR BANDAS, CIERRE DE BORDE INFERIOR Y ZERO-GAP LAYOUT
        balanceGridRows(layout, allowFill = true) {
          const result = {};
          if (!layout || !allowFill) return result;
          const ids = Object.keys(layout);
          if (ids.length === 0) return result;

          // Clon visual de trabajo (no corrompe geometría editable en Modo Diseño)
          const vis = {};
          ids.forEach(id => {
            const c = layout[id];
            vis[id] = {
              id,
              col: Math.max(1, Math.min(12, parseInt(c.col, 10) || 1)),
              colSpan: Math.max(3, Math.min(12, parseInt(c.colSpan, 10) || 6)),
              row: Math.max(1, parseInt(c.row, 10) || 1),
              rowSpan: Math.max(2, parseInt(c.rowSpan || c.minRows, 10) || 4),
              baseRowSpan: Math.max(2, parseInt(c.rowSpan || c.minRows, 10) || 4),
              isPinned: !!c.isPinned,
              manualColSpan: !!c.manualColSpan,
              hasManualRows: c.manualRows !== null && c.manualRows !== undefined && !isNaN(Number(c.manualRows))
            };
          });

          const list = Object.values(vis);
          const colsOverlap = (a, b) => Math.max(a.col, b.col) < Math.min(a.col + a.colSpan, b.col + b.colSpan);
          const rowsOverlap = (a, b) => Math.max(a.row, b.row) < Math.min(a.row + a.rowSpan, b.row + b.rowSpan);

          // 1. Expandir tarjetas huérfanas sin vecina en su banda vertical al 100% (12 columnas)
          list.forEach(item => {
            if (item.isPinned || item.manualColSpan || item.colSpan >= 12) return;
            const hasVerticalNeighbor = list.some(other => other.id !== item.id && rowsOverlap(item, other));
            if (!hasVerticalNeighbor) {
              item.col = 1;
              item.colSpan = 12;
            }
          });

          // Helper de empaquetado sobre vis usando rowSpan visual actual de cada tarjeta
          const repackVis = () => {
            const pinned = list.filter(c => c.isPinned);
            const unpinned = list.filter(c => !c.isPinned)
              .sort((a, b) => a.row - b.row || a.col - b.col);
            const placed = [...pinned];
            unpinned.forEach(item => {
              let cand = 1;
              let fits = false;
              while (!fits) {
                fits = true;
                for (let p = 0; p < placed.length; p++) {
                  const pl = placed[p];
                  if (colsOverlap(item, pl) && Math.max(cand, pl.row) < Math.min(cand + item.rowSpan, pl.row + pl.rowSpan)) {
                    cand = pl.row + pl.rowSpan;
                    fits = false;
                    break;
                  }
                }
              }
              item.row = cand;
              placed.push(item);
            });
          };

          // 2. Eliminar escalones por desfase entre tarjetas emparejadas en banda horizontal
          for (let pass = 0; pass < 4; pass++) {
            let bandChanged = false;
            const byRow = {};
            list.forEach(it => {
              if (!byRow[it.row]) byRow[it.row] = [];
              byRow[it.row].push(it);
            });
            const rowKeys = Object.keys(byRow).map(Number).sort((a, b) => a - b);

            for (let rIdx = 0; rIdx < rowKeys.length; rIdx++) {
              const group = byRow[rowKeys[rIdx]].filter(g => !g.isPinned);
              if (group.length < 2) continue;

              const maxEnd = Math.max(...group.map(g => g.row + g.rowSpan));
              group.forEach(item => {
                if (item.hasManualRows) return;
                const curEnd = item.row + item.rowSpan;
                if (curEnd >= maxEnd) return;
                const gapSpan = maxEnd - curEnd;

                // Si existe una tarjeta apilada debajo exclusivamente en esta columna y otra hermana tiene hueco libre debajo, no estirar esta banda aún
                const hasExclusiveStackedChild = list.some(other => {
                  if (other.id === item.id || other.isPinned || other.row < curEnd) return false;
                  return colsOverlap(other, item) && !group.some(sib => sib.id !== item.id && colsOverlap(other, sib));
                });
                const tallerSibHasRoomBelow = group.some(sib => {
                  if (sib.id === item.id) return false;
                  const sibEnd = sib.row + sib.rowSpan;
                  if (sibEnd <= curEnd) return false;
                  return !list.some(other => other.id !== sib.id && colsOverlap(other, sib) && other.row >= sibEnd);
                });
                if (hasExclusiveStackedChild && tallerSibHasRoomBelow) return;

                item.rowSpan += gapSpan;
                bandChanged = true;
              });

              if (bandChanged) {
                repackVis();
                break;
              }
            }
            if (!bandChanged) break;
          }

          // 3. Cierre de borde inferior para columnas con tarjetas apiladas junto a una vecina alta (ej. Calendario+Recientes vs Listas)
          const sortedForClosure = [...list].filter(c => !c.isPinned).sort((a, b) => (a.row + a.rowSpan) - (b.row + b.rowSpan) || a.col - b.col);
          sortedForClosure.forEach(item => {
            if (item.hasManualRows) return;
            const curEnd = item.row + item.rowSpan;
            // Vecinas activas que solapan el borde inferior de item pero terminan más abajo
            const tallerSiblings = list.filter(other => {
              if (other.id === item.id || colsOverlap(item, other)) return false;
              const oStart = other.row;
              const oEnd = other.row + other.rowSpan;
              return oStart < curEnd && oEnd > curEnd;
            });
            if (tallerSiblings.length === 0) return;

            const desiredEnd = Math.max(...tallerSiblings.map(s => s.row + s.rowSpan));
            // Limitar la expansión si hay otra tarjeta debajo en estas columnas antes de desiredEnd
            let limitEnd = desiredEnd;
            list.forEach(other => {
              if (other.id === item.id) return;
              if (colsOverlap(item, other) && other.row >= curEnd && other.row < limitEnd) {
                limitEnd = other.row;
              }
            });
            if (limitEnd > curEnd) {
              item.rowSpan = limitEnd - item.row;
            }
          });

          // 4. Emitir diferencias visuales respecto al layout base
          list.forEach(item => {
            const orig = layout[item.id];
            const diffCol = item.col !== (orig.col || 1) || item.colSpan !== (orig.colSpan || 6);
            const diffRow = item.row !== (orig.row || 1);
            const diffSpan = item.rowSpan !== item.baseRowSpan;
            if (diffCol || diffRow || diffSpan) {
              result[item.id] = {
                renderCol: item.col,
                renderColSpan: item.colSpan,
                renderRow: item.row,
                renderRowSpan: item.rowSpan,
                expandedVertically: item.rowSpan > item.baseRowSpan
              };
            }
          });

          return result;
        },

        isBoardEditMode() {
          return !!(state.ui && state.ui.isBoardEditMode);
        },

        
        // ========================================================
        // SISTEMA UNIFICADO DE PERSONALIZACIÓN DEL TABLERO (IN-PLACE)
        // ========================================================
        safeToast(msg, type, duration) {
          if (typeof window !== 'undefined' && typeof window.renderSystemToast === 'function') {
            window.renderSystemToast(msg, type, duration);
          } else if (typeof renderSystemToast === 'function') {
            renderSystemToast(msg, type, duration);
          } else {
            console.log('[Toast ' + (type || 'info') + ']', msg);
          }
        },

        recordUndo(actionName = 'Ajustar tablero') {
          if (typeof window !== 'undefined' && typeof window.pushUndo === 'function') {
            window.pushUndo(actionName);
          } else if (typeof pushUndo === 'function') {
            pushUndo(actionName);
          }
        },

        openBlueprintStudio() {
          this.toggleBoardEdit();
        },

        closeBlueprintStudio() {
          if (state && state.ui && state.ui.isBoardEditMode) {
            this.toggleBoardEdit();
          }
        },

        toggleBoardEdit(tabKey, opts = {}) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          if (!state.ui) state.ui = {};
          state.ui.isBoardEditMode = !state.ui.isBoardEditMode;

          const btn = document.getElementById('boardEditToggleBtn');
          const btnLabel = document.getElementById('boardEditToggleText') || (btn ? btn.querySelector('span') : null);
          const mainGrid = document.getElementById('tab1MainGrid') || document.querySelector('.dashboard-grid-12');
          const sidebar = document.getElementById('workspaceSidebar');
          const toolbar = document.getElementById('boardEditToolbar');

          if (state.ui.isBoardEditMode) {
            const activeVId = state.views && state.views.activeViewId;
            this._preEditLayoutSnapshot = JSON.parse(JSON.stringify({
              workspaces: state.workspaces || [],
              activeWorkspaceId: state.activeWorkspaceId || null,
              activeTab: state.activeTab || 1,
              globalSidebar: state.globalSidebar || null,
              globalDock: state.globalDock || null,
              gridLayouts: state.uiPreferences ? state.uiPreferences.gridLayouts : null,
              activeViewId: activeVId || null,
              activeViewSnapshot: (activeVId && state.views && state.views.items && state.views.items[activeVId])
                ? state.views.items[activeVId]
                : null
            }));

            if (btn) {
              btn.className = 'px-3 py-1.5 rounded-xl bg-theme-main text-white font-bold border border-theme text-xs flex items-center gap-1.5 shadow-md transition whitespace-nowrap cursor-pointer';
            }
            if (btnLabel) btnLabel.textContent = 'Guardar';

            document.body.classList.add('board-edit-active');
            if (toolbar) toolbar.classList.remove('hidden');
            if (mainGrid) mainGrid.classList.add('board-edit-active');
            if (sidebar) {
              if (state.globalSidebar && state.globalSidebar.isOpen) {
                sidebar.classList.remove('hidden', 'sidebar-collapsed');
                sidebar.classList.add('sidebar-open', 'sidebar-edit-active');
                document.body.classList.add('sidebar-view-open');
                const sContainer = document.getElementById('sidebarWidgetsContainer');
                const gSidebarWidgets = (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) ? state.globalSidebar.widgets : [];
                if (sContainer && gSidebarWidgets.length === 0) {
                  let emptyDrop = document.getElementById('sidebarEmptyDropPlaceholder');
                  if (!emptyDrop) {
                    emptyDrop = document.createElement('div');
                    emptyDrop.id = 'sidebarEmptyDropPlaceholder';
                    emptyDrop.className = 'p-4 rounded-xl border-2 border-dashed border-theme/40 text-center text-xs text-stone-400 italic my-2';
                    emptyDrop.textContent = 'Arrastra cuadros aquí o pulsa "+ Panel" para fijarlos en el Panel Lateral';
                    sContainer.appendChild(emptyDrop);
                  }
                }
              }
            }

            if (window.WorkspacesManager && typeof window.WorkspacesManager.mountActiveWorkspace === 'function') {
              try { window.WorkspacesManager.mountActiveWorkspace(); } catch (e) { console.warn('mountActiveWorkspace on enter edit:', e); }
            }
            try { this.resolveGridCollisions(tabKey, null); } catch (e) { console.warn('resolveGridCollisions:', e); }
            try { this.applyGridLayout(tabKey); } catch (e) { console.warn('applyGridLayout:', e); }
            try { this.renderBoardEditHandles(tabKey); } catch (e) { console.warn('renderBoardEditHandles:', e); }
            try { this.renderDockWidgets(); } catch (e) { console.warn('renderDockWidgets:', e); }
            if (window.WorkspacesManager && typeof window.WorkspacesManager.renderNavBar === 'function') {
              try { window.WorkspacesManager.renderNavBar(); } catch (e) { console.warn('renderNavBar in edit mode:', e); }
            }
            this.safeToast('Modo Diseño activado: Ajusta y mueve los cuadros en el tablero.', 'emerald');
          } else {
            if (btn) {
              btn.className = 'px-2.5 py-1.5 rounded-xl subpanel-bg border text-xs font-bold flex items-center gap-1.5 hover:border-theme-main transition text-stone-700 dark:text-slate-200 cursor-pointer whitespace-nowrap';
            }
            if (btnLabel) btnLabel.textContent = 'Diseño';

            document.body.classList.remove('board-edit-active', 'drawer-studio-open');
            if (toolbar) toolbar.classList.add('hidden');
            if (mainGrid) mainGrid.classList.remove('board-edit-active');
            if (sidebar) {
              sidebar.classList.remove('sidebar-edit-active');
              const emptyDrop = document.getElementById('sidebarEmptyDropPlaceholder');
              if (emptyDrop) emptyDrop.remove();
              const gSidebarWidgets = (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) ? state.globalSidebar.widgets : [];
              if (gSidebarWidgets.length === 0 || !state.globalSidebar.isOpen) {
                sidebar.classList.remove('sidebar-open');
                sidebar.classList.add('hidden', 'sidebar-collapsed');
                document.body.classList.remove('sidebar-view-open');
              }
            }
            this.closeWidgetsDrawer();

            try { this.cleanupDragArtifacts(); } catch (_) {}
            try { this.removeBoardEditHandles(); } catch (e) { console.warn('removeBoardEditHandles:', e); }
            if (window.WorkspacesManager) {
              try {
                if (window.WorkspacesManager.syncActiveViewFolder) window.WorkspacesManager.syncActiveViewFolder();
                window.WorkspacesManager.mountActiveWorkspace();
              } catch (e) { console.warn('mountActiveWorkspace:', e); }
            }
            try { this.applyGridLayout(tabKey); } catch (e) { console.warn('applyGridLayout:', e); }
            this.refreshPolymorphicCardContent();
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(() => {
                try { this.applyGridLayout(tabKey); } catch (_) {}
                this.refreshPolymorphicCardContent();
              });
            }
            try { this.renderDockWidgets(); } catch (e) { console.warn('renderDockWidgets:', e); }
            if (!opts.skipSave && typeof saveState === 'function') saveState();
            if (!opts.silentExit) {
              this.safeToast('Diseño del tablero guardado con éxito.', 'success');
            }
          }
        },

        getSchematicSubblocksHtml(cardId, colSpan, rowSpan, def) {
          const cat = (def && def.category) || 'Módulo';
          const icon = (def && def.iconSvg) || '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>';

          let innerSchema = '';
          if (cardId === 'todayFocusContainer') {
            const isNarrow = colSpan <= 6;
            innerSchema = `
              <div class="grid ${isNarrow ? 'grid-cols-1' : 'grid-cols-12'} gap-2 w-full flex-1 min-h-0">
                <div class="${isNarrow ? '' : 'col-span-5'} rounded-xl border border-theme/35 bg-theme-soft/45 p-2 flex flex-col gap-1.5">
                  <span class="text-[9.5px] font-mono font-bold uppercase text-theme-main tracking-wider">Hoy</span>
                  <div class="grid grid-cols-2 gap-1.5 flex-1">
                    <div class="rounded-lg bg-theme-main/12 border border-theme/20 flex items-center justify-center text-[9px] font-mono text-stone-600 dark:text-slate-300">Entreno</div>
                    <div class="rounded-lg bg-theme-main/12 border border-theme/20 flex items-center justify-center text-[9px] font-mono text-stone-600 dark:text-slate-300">Nutrición</div>
                    <div class="rounded-lg bg-theme-main/12 border border-theme/20 flex items-center justify-center text-[9px] font-mono text-stone-600 dark:text-slate-300">Estudio</div>
                    <div class="rounded-lg bg-theme-main/12 border border-theme/20 flex items-center justify-center text-[9px] font-mono text-stone-600 dark:text-slate-300">Hábitos</div>
                  </div>
                </div>
                <div class="${isNarrow ? '' : 'col-span-7'} rounded-xl border border-theme/25 subpanel-bg p-2 flex flex-col gap-1.5">
                  <span class="text-[9.5px] font-mono font-bold uppercase text-stone-500 dark:text-slate-400 tracking-wider">Matriz Semanal</span>
                  <div class="grid grid-cols-7 gap-1 flex-1">
                    ${['L','M','X','J','V','S','D'].map(d => `<div class="rounded-lg border border-theme/20 bg-theme-soft/30 flex items-center justify-center text-[9px] font-mono font-bold text-stone-500">${d}</div>`).join('')}
                  </div>
                </div>
              </div>
            `;
          } else if (cardId === 'topKpisWrapper') {
            const colsCls = colSpan <= 4 ? 'grid-cols-1' : (colSpan <= 8 ? 'grid-cols-2' : 'grid-cols-4');
            innerSchema = `
              <div class="grid ${colsCls} gap-1.5 w-full flex-1 min-h-0 items-center">
                ${['Score', 'Estudio', 'Asistencia', 'Gastos'].map(k => `
                  <div class="h-full rounded-lg border border-theme/25 bg-theme-soft/35 px-2 py-1 flex items-center justify-between">
                    <span class="text-[9.5px] font-mono font-bold text-stone-700 dark:text-slate-200">${k}</span>
                    <span class="w-5 h-1.5 rounded bg-theme-main/45"></span>
                  </div>
                `).join('')}
              </div>
            `;
          } else if (cardId === 'notesMiniCalendarPanel') {
            innerSchema = `
              <div class="grid ${colSpan >= 6 ? 'grid-cols-2' : 'grid-cols-1'} gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/30 bg-theme-soft/35 p-2 flex flex-col justify-center gap-1">
                  <span class="text-[9.5px] font-mono font-bold text-theme-main uppercase">Calendario</span>
                  <div class="grid grid-cols-7 gap-0.5">${Array(14).fill('<div class="h-2 rounded-xs bg-theme-main/20"></div>').join('')}</div>
                </div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex flex-col justify-center gap-1">
                  <span class="text-[9.5px] font-mono font-bold text-stone-500 uppercase">Eventos</span>
                  <div class="h-2 w-4/5 rounded bg-theme-main/30"></div>
                  <div class="h-2 w-2/3 rounded bg-theme-main/20"></div>
                </div>
              </div>
            `;
          } else if (cardId === 'interactiveListsPanel') {
            innerSchema = `
              <div class="w-full flex-1 min-h-0 rounded-xl border border-theme/25 bg-theme-soft/30 p-2 flex flex-col justify-between gap-1.5">
                <div class="flex flex-wrap gap-1">
                  ${['Entregas', 'Notas', 'Compras', 'Objetivos'].map(t => `<span class="px-1.5 py-0.5 rounded bg-theme-soft border border-theme/25 text-[9px] font-bold text-theme-main">${t}</span>`).join('')}
                </div>
                <div class="space-y-1.5 flex-1 flex flex-col justify-center">
                  <div class="h-2.5 rounded bg-theme-main/20 w-full"></div>
                  <div class="h-2.5 rounded bg-theme-main/15 w-5/6"></div>
                  <div class="h-2.5 rounded bg-theme-main/10 w-3/4"></div>
                </div>
              </div>
            `;
          } else if (cardId === 'tab2ScheduleSection') {
            innerSchema = `
              <div class="w-full flex-1 min-h-0 grid grid-cols-5 gap-1.5">
                ${['Lun','Mar','Mié','Jue','Vie'].map(d => `<div class="rounded-lg border border-theme/25 bg-theme-soft/30 p-1.5 flex flex-col gap-1"><span class="text-[9px] font-mono font-bold text-theme-main text-center">${d}</span><div class="flex-1 rounded bg-theme-main/20"></div><div class="flex-1 rounded bg-theme-main/10"></div></div>`).join('')}
              </div>
            `;
          } else if (cardId === 'tab4AnatomyCard' || cardId === 'tab4RunningRadarCard') {
            innerSchema = `
              <div class="grid grid-cols-2 gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/25 bg-theme-soft/35 p-2 flex items-center justify-center text-[10px] font-mono font-bold text-theme-main">${cardId === 'tab4AnatomyCard' ? 'Mapa Frontal' : 'Radar Tri-Sistema'}</div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">${cardId === 'tab4AnatomyCard' ? 'Mapa Posterior' : 'Métricas y Zonas'}</div>
              </div>
            `;
          } else if (cardId === 'biometricsCheckinCard') {
            innerSchema = `
              <div class="grid grid-cols-2 gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/25 bg-theme-soft/35 p-2 flex flex-col justify-center gap-1 text-[10px] font-mono font-bold text-theme-main">
                  <span>Peso · Sueño</span>
                  <span>Agua · Energía</span>
                </div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">Sueño 7–9h &amp; Tendencia</div>
              </div>
            `;
          } else if (cardId === 'todayTimelineCard') {
            innerSchema = `
              <div class="w-full flex-1 min-h-0 rounded-xl border border-theme/25 bg-theme-soft/20 p-2 flex flex-col justify-center gap-1.5">
                <div class="flex items-center gap-2"><span class="w-8 h-2 rounded bg-theme-main/40"></span><div class="h-2.5 flex-1 rounded bg-theme-main/20"></div></div>
                <div class="flex items-center gap-2"><span class="w-8 h-2 rounded bg-theme-accent/50"></span><div class="h-2.5 flex-1 rounded border border-dashed border-theme/40"></div></div>
                <div class="flex items-center gap-2"><span class="w-8 h-2 rounded bg-theme-main/30"></span><div class="h-2.5 flex-1 rounded bg-theme-main/15"></div></div>
              </div>
            `;
          } else if (cardId === 'focusHistoryCard') {
            innerSchema = `
              <div class="grid grid-cols-2 gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/25 bg-theme-soft/35 p-2 flex items-center justify-center text-[10px] font-mono font-bold text-theme-main">Horas Pico &amp; Racha</div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">Historial Pomodoro</div>
              </div>
            `;
          } else if (cardId === 'financeCashflowCard') {
            innerSchema = `
              <div class="grid grid-cols-3 gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/25 bg-theme-soft/35 p-2 flex items-center justify-center text-[10px] font-mono font-bold text-theme-main">Ingresos Mes</div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">Topes Categoría</div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">Auditoría Anual</div>
              </div>
            `;
          } else if (cardId === 'tab3FinanceAnalysisCard') {
            innerSchema = `
              <div class="grid grid-cols-2 gap-2 w-full flex-1 min-h-0">
                <div class="rounded-xl border border-theme/25 bg-theme-soft/35 p-2 flex items-center justify-center text-[10px] font-mono font-bold text-theme-main">Por Categoría</div>
                <div class="rounded-xl border border-theme/25 subpanel-bg p-2 flex items-center justify-center text-[10px] font-mono font-bold text-stone-500">Por Concepto &amp; Filtros</div>
              </div>
            `;
          } else {
            innerSchema = `
              <div class="w-full flex-1 min-h-0 rounded-xl border border-theme/20 bg-theme-soft/20 p-2 flex items-center justify-center gap-2.5">
                <span class="w-7 h-7 rounded-lg bg-theme-main/15 border border-theme/25 text-theme-main flex items-center justify-center shrink-0">${icon}</span>
                <div class="space-y-1 flex-1 max-w-[180px]">
                  <div class="text-[9.5px] font-mono font-bold uppercase text-stone-500 dark:text-slate-400">${typeof escapeHtml === 'function' ? escapeHtml(cat) : cat} · ${colSpan}/12c × ${rowSpan}f</div>
                  <div class="h-2 rounded bg-theme-main/20 w-full"></div>
                  <div class="h-2 rounded bg-theme-main/12 w-3/4"></div>
                </div>
              </div>
            `;
          }

          return `<div class="w-full h-full flex flex-col justify-between gap-1.5 select-none">${innerSchema}</div>`;
        },

        renderBoardEditHandles(tabKey, opts = {}) {
          tabKey = tabKey || ('tab' + (state.activeTab || 1));
          const layout = this.getGridLayout(tabKey);
          this.removeBoardEditHandles({ keepMenuOpen: Boolean(opts && opts.keepMenuOpen) });

          // Renderizar controles en tarjetas de la cuadrícula
          const layoutMode = this.getBoardLayoutMode();
          const isDesktopMode = (layoutMode === 'desktop');
          const isTabletMode = (layoutMode === 'tablet');
          const isMobile = !isDesktopMode;

          Object.keys(layout).forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.classList.add('card-edit-mode');
            const cfg = layout[id];

            // Escudo protector de arrastre exclusivo para escritorio (en tableta/móvil el scroll nativo tiene prioridad absoluta)
            if (isDesktopMode) {
              const shield = document.createElement('div');
              shield.className = 'card-drag-shield board-edit-ctrl-overlay';
              // Cero títulos nativos de navegador para evitar tooltips OS molestos sobre el tablero
              shield.title = '';
              shield.onpointerdown = (e) => this.startCardDrag(e, id);
              shield.oncontextmenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleBoardCardMenu(id, e, false);
              };
              el.appendChild(shield);
            }

            // Barra superior de herramientas sobre la tarjeta con nombre humano real y botones nítidos
            const bar = document.createElement('div');
            bar.className = 'board-edit-header-bar board-edit-ctrl-overlay';
            bar.oncontextmenu = (e) => {
              e.preventDefault();
              e.stopPropagation();
              this.toggleBoardCardMenu(id, e, false);
            };

            const isPinned = cfg.isPinned || false;
            const isCompact = cfg.compact || el.classList.contains('card-mode-compact');
            const idealRows = (window.PolymorphicCards) ? window.PolymorphicCards.computeIdealRows(el) : (cfg.rowSpan || 6);
            const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(id) : { name: id, iconSvg: '' };
            const cardTitle = def.name || cfg.name || id;

            const mobileControls = isMobile ? `
              <button type="button" onclick="event.stopPropagation(); app.moveMobileCardOrder('${id}', -1)" title="Subir posición" class="header-bar-btn font-mono font-bold text-xs">▲</button>
              <button type="button" onclick="event.stopPropagation(); app.moveMobileCardOrder('${id}', 1)" title="Bajar posición" class="header-bar-btn font-mono font-bold text-xs">▼</button>
              <button type="button" onpointerdown="window.GridEngine.startMobileTouchDrag(event, '${id}')" aria-label="Arrastrar para reordenar" class="header-bar-btn mobile-drag-handle cursor-grab select-none text-xs font-mono" style="touch-action: none;" title="Arrastrar para reordenar">⠿</button>
            ` : '';

            bar.innerHTML = `
              <div class="header-bar-left">
                <span class="header-bar-icon">${def.iconSvg || '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>'}</span>
                <span class="header-bar-title" title="${cardTitle}">${cardTitle}</span>
                <span class="header-bar-coords">${cfg.colSpan}/12c · ${cfg.rowSpan || 4}f</span>
              </div>
              <div class="header-bar-actions">
                ${mobileControls}
                <button type="button" onclick="event.stopPropagation(); app.toggleWidgetPin('${id}')" title="${isPinned ? 'Desfijar de otras ventanas' : 'Fijar en todas las ventanas'}" class="header-bar-btn ${isPinned ? 'is-active-pin' : ''}">
                  <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14l-1.5-6h-11L5 17z"/><path d="M9 11V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v7"/></svg>
                </button>
                <button type="button" onclick="event.stopPropagation(); app.toggleCompactMode('${id}')" title="Modo Compacto" class="header-bar-btn ${isCompact ? 'is-active-compact' : ''}">
                  <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
                </button>
                <button type="button" onclick="event.stopPropagation(); app.toggleBoardCardMenu('${id}', event)" title="Más opciones de diseño" class="header-bar-btn">
                  <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="1.5"/><circle cx="6" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/></svg>
                </button>
                <button type="button" onclick="event.stopPropagation(); app.sendWidgetToDrawer('${id}')" title="Inactivar y guardar en cajón" class="header-bar-btn-close">
                  <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            `;
            el.insertBefore(bar, el.firstChild);

            // Vista esquemática limpia a tamaño real dentro del módulo
            let blindBox = el.querySelector('.board-card-blind-box');
            if (!blindBox) {
              blindBox = document.createElement('div');
              blindBox.className = 'board-card-blind-box board-edit-ctrl-overlay';
              el.appendChild(blindBox);
            }
            blindBox.innerHTML = this.getSchematicSubblocksHtml(id, cfg.colSpan, cfg.rowSpan || 4, def);

            // Tiradores de redimensión: 5 ejes en escritorio (12c) y bordes laterales en tableta/ventana dividida (6c)
            const resizeDirs = isDesktopMode ? ['s', 'e', 'w', 'n', 'se'] : (isTabletMode ? ['e', 'w'] : []);
            if (resizeDirs.length > 0) {
              const dirMap = { s: 'resize-b', e: 'resize-r', w: 'resize-l', n: 'resize-t', se: 'resize-br' };
              resizeDirs.forEach(dir => {
                const handle = document.createElement('div');
                handle.className = 'card-resize-handle ' + dirMap[dir] + ' board-edit-ctrl-overlay';
                handle.title = dir === 'se' ? 'Arrastra para cambiar ancho y altura' : (dir === 'e' || dir === 'w' ? 'Arrastra para cambiar ancho' : 'Arrastra para cambiar altura (Doble clic para ceñir al contenido)');
                handle.onpointerdown = (e) => this.startCardResize(e, id, dir);
                if (dir === 's') {
                  handle.ondblclick = (e) => {
                    e.stopPropagation();
                    this.resetCardManualHeight(id);
                  };
                }
                el.appendChild(handle);
              });
            }
          });

          // Renderizar controles en tarjetas del panel lateral
          const isMobileView = (window.innerWidth < 1024);
          const sidebarContainer = document.getElementById('sidebarWidgetsContainer');
          const sidebarCards = (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) ? state.globalSidebar.widgets : [];
          sidebarCards.forEach(id => {
            let el = sidebarContainer ? (sidebarContainer.querySelector(`[data-widget-id="${id}"]`) || sidebarContainer.querySelector(`#sidebar-${id}`)) : null;
            if (!el) el = document.getElementById(`sidebar-${id}`);
            if (!el && sidebarContainer) {
              const children = Array.from(sidebarContainer.children);
              el = children.find(c => c.getAttribute('data-widget-id') === id || c.id === id || c.id === `sidebar-${id}`);
            }
            if (!el) el = document.getElementById(id);
            if (!el) return;
            el.classList.add('card-edit-mode');

            // Escudo de arrastre exclusivo de escritorio
            if (!isMobileView && !el.querySelector('.card-drag-shield')) {
              const sidebarShield = document.createElement('div');
              sidebarShield.className = 'card-drag-shield board-edit-ctrl-overlay';
              sidebarShield.title = 'Arrastra hacia la izquierda para devolver este cuadro al tablero o clic derecho para opciones';
              sidebarShield.onpointerdown = (e) => this.startCardDrag(e, id);
              sidebarShield.oncontextmenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleBoardCardMenu(id, e, true);
              };
              el.appendChild(sidebarShield);
            }

            if (!el.querySelector('.board-edit-header-bar')) {
              const bar = document.createElement('div');
              bar.className = 'board-edit-header-bar board-edit-ctrl-overlay';
              bar.oncontextmenu = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleBoardCardMenu(id, e, true);
              };
              const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(id) : { name: id };
              const cardTitle = def.name || id;
              bar.innerHTML = `
                <div class="header-bar-left">
                  <span class="header-bar-coords">PANEL</span>
                  <span class="header-bar-title" title="${cardTitle}">${cardTitle}</span>
                </div>
                <div class="header-bar-actions">
                  <button type="button" onclick="event.stopPropagation(); app.toggleBoardCardMenu('${id}', event, true)" title="Más opciones" class="header-bar-btn">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="1.5"/><circle cx="6" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/></svg>
                  </button>
                  <button type="button" onclick="event.stopPropagation(); app.sendWidgetToDrawer('${id}')" title="Inactivar y guardar en cajón" class="header-bar-btn-close">
                    <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              `;
              el.insertBefore(bar, el.firstChild);
            }

            let sideBlind = el.querySelector('.board-card-blind-box');
            if (!sideBlind) {
              sideBlind = document.createElement('div');
              sideBlind.className = 'board-card-blind-box board-edit-ctrl-overlay';
              el.appendChild(sideBlind);
            }
            const sDef = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(id) : { name: id };
            sideBlind.innerHTML = this.getSchematicSubblocksHtml(id, 3, 2, sDef);
          });
        },

        removeBoardEditHandles(opts = {}) {
          this.cleanupDragArtifacts();
          document.querySelectorAll('.board-edit-ctrl-overlay').forEach(el => el.remove());
          document.querySelectorAll('.card-blueprint-wireframe').forEach(el => el.remove());
          document.querySelectorAll('.board-card-blind-box').forEach(el => el.remove());
          document.querySelectorAll('.card-edit-mode').forEach(el => el.classList.remove('card-edit-mode'));
          if (!(opts && opts.keepMenuOpen)) {
            const popover = document.getElementById('boardCardMenuPopover');
            if (popover) popover.classList.add('hidden');
          }
        },

        setCardColSpan(cardId, targetSpan, opts = {}) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout ? layout[cardId] : null;
          const el = document.getElementById(cardId);
          if (!cfg || !el) return;

          const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(cardId) : null;
          const minColSpan = (def && def.minColSpan) || cfg.minColSpan || 3;
          const finalSpan = Math.max(minColSpan, Math.min(12, targetSpan));
          const layoutMode = this.getBoardLayoutMode();
          const keepMenuOpen = Boolean(opts && opts.keepMenuOpen);

          this.recordUndo('Cambiar ancho de módulo');
          cfg.colSpan = finalSpan;
          cfg.manualColSpan = finalSpan < 12;
          if (cfg.col + finalSpan - 1 > 12) {
            cfg.col = Math.max(1, 13 - finalSpan);
          }
          cfg.manualRows = null;
          if (layoutMode === 'desktop') {
            el.style.gridColumn = `${cfg.col} / span ${finalSpan}`;
            el.setAttribute('data-cols', String(finalSpan));
            cfg.minRows = this.measureNaturalRows(el);
            cfg.rowSpan = cfg.minRows;
          } else if (layoutMode === 'tablet') {
            el.style.gridColumn = '';
            const tSpan = this.mapColSpanToTabletCols(finalSpan);
            el.setAttribute('data-tablet-cols', String(tSpan));
            el.setAttribute('data-cols', String(Math.min(12, tSpan * 2)));
          } else {
            el.style.gridColumn = '';
          }

          this.resolveGridCollisions(tabKey, cardId);
          this.compactGrid(tabKey, false, { keepMenuOpen });
          this.applyGridLayout(tabKey);
          if (this.isBoardEditMode()) this.renderBoardEditHandles(tabKey, { keepMenuOpen });
          if (keepMenuOpen) {
            const popover = document.getElementById('boardCardMenuPopover');
            if (popover && popover.getAttribute('data-active-card') === cardId) {
              popover.classList.remove('hidden');
              this._refreshBoardCardMenuContent(popover, cardId, false);
            }
          }
          this.persistLayoutIfNotEditing();
        },

        _refreshBoardCardMenuContent(popover, cardId, isSidebar = false) {
          if (!popover) return;
          const el = document.getElementById(cardId) || document.querySelector(`[data-widget-id="${cardId}"]`);
          const idealRows = (window.PolymorphicCards && el) ? window.PolymorphicCards.computeIdealRows(el) : 6;
          const activeWs = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          const isPinned = !!(activeWs && activeWs.grid && activeWs.grid[cardId] && activeWs.grid[cardId].isPinned);
          const isCompact = el?.classList.contains('card-mode-compact');

          const currentCfg = (activeWs && activeWs.grid && activeWs.grid[cardId]) || null;
          const curSpan = currentCfg ? (currentCfg.colSpan || 6) : 6;
          const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(cardId) : null;
          const minColSpan = (def && def.minColSpan) || 3;
          const layoutMode = this.getBoardLayoutMode();
          const isTabletMode = (layoutMode === 'tablet');
          const curTabletCols = this.mapColSpanToTabletCols(curSpan);
          const minTabletCols = this.mapColSpanToTabletCols(minColSpan);
          const decTargetSpan = isTabletMode
            ? Math.max(minColSpan, Math.max(minTabletCols, curTabletCols - 1) * 2)
            : Math.max(minColSpan, curSpan - 1);
          const incTargetSpan = isTabletMode
            ? Math.min(12, Math.min(6, curTabletCols + 1) * 2)
            : Math.min(12, curSpan + 1);
          const widthLabelText = isTabletMode ? `Ancho (${curTabletCols}/6)` : `Ancho (${curSpan}/12)`;
          const widthButtonsHtml = this.QUICK_COL_PRESETS.filter(s => s >= minColSpan).map(s => {
            const label = s === 12 ? '100%' : (isTabletMode ? `${this.mapColSpanToTabletCols(s)}/6` : `${s}c`);
            const isSel = isTabletMode ? (curTabletCols === this.mapColSpanToTabletCols(s)) : (curSpan === s);
            return `<button type="button" onclick="event.stopPropagation(); app.setCardColSpan('${cardId}', ${s}, { keepMenuOpen: true });" class="flex-1 py-1 px-1.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${isSel ? 'bg-theme-main text-white border-theme-main' : 'subpanel-bg text-stone-700 dark:text-slate-300 border-theme/30 hover:border-theme-main'}">${label}</button>`;
          }).join('');
          const canDecCol = isTabletMode ? (curTabletCols > minTabletCols) : (curSpan > minColSpan);
          const canIncCol = isTabletMode ? (curTabletCols < 6) : (curSpan < 12);

          const otherTabs = (Array.isArray(state.workspaces) ? state.workspaces : [])
            .filter(w => w && w.id && (!activeWs || w.id !== activeWs.id));
          const moveTabsHtml = otherTabs.length > 0 ? `
            <div class="px-1.5 py-1 border-t border-theme/30 mt-0.5 space-y-1">
              <div class="text-[9.5px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">Mover a pestaña →</div>
              <div class="flex flex-wrap gap-1">
                ${otherTabs.map(tw => {
                  const safeWsId = String(tw.id).replace(/'/g, "\\'");
                  const safeName = String(tw.name || tw.id).replace(/</g, '&lt;').replace(/>/g, '&gt;');
                  return `<button type="button" data-move-to-tab="${safeWsId}" onclick="event.stopPropagation(); app.moveCardToTab('${cardId}', '${safeWsId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="px-2 py-0.5 rounded text-[10px] font-bold border border-theme/35 subpanel-bg text-stone-700 dark:text-slate-200 hover:border-theme-main hover:text-theme-main transition cursor-pointer truncate max-w-[110px]" title="Mover a ${safeName}">${safeName}</button>`;
                }).join('')}
              </div>
            </div>
          ` : '';

          if (isSidebar) {
            popover.innerHTML = `
              <button type="button" onclick="app.moveCardFromSidebarToGrid('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
                <span>Mover al Tablero</span>
              </button>
              ${moveTabsHtml}
              <button type="button" onclick="app.toggleWidgetCompact('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                <span>${isCompact ? 'Modo Espacioso' : 'Modo Compacto'}</span>
              </button>
              <button type="button" onclick="app.sendWidgetToDock('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="16" width="16" height="4" rx="1"/><circle cx="8" cy="18" r="0.5"/><circle cx="12" cy="18" r="0.5"/><circle cx="16" cy="18" r="0.5"/></svg>
                <span>Mover al Dock</span>
              </button>
              <button type="button" onclick="app.sendWidgetToDrawer('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="text-theme-negative">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                <span>Inactivar (al cajón)</span>
              </button>
            `;
          } else {
            popover.innerHTML = `
              <div class="px-1.5 py-1 border-b border-theme/30 mb-0.5 space-y-1.5">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[9.5px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">${widthLabelText}</span>
                  <div class="inline-flex items-center gap-1">
                    <button type="button" data-width-step="dec" ${canDecCol ? '' : 'disabled'} onclick="event.stopPropagation(); app.setCardColSpan('${cardId}', ${decTargetSpan}, { keepMenuOpen: true });" class="w-5 h-5 rounded border border-theme/35 subpanel-bg font-mono font-bold text-[11px] flex items-center justify-center ${canDecCol ? 'text-stone-700 dark:text-slate-200 hover:border-theme-main cursor-pointer' : 'opacity-35 cursor-not-allowed'}" title="Reducir 1 columna">−</button>
                    <button type="button" data-width-step="inc" ${canIncCol ? '' : 'disabled'} onclick="event.stopPropagation(); app.setCardColSpan('${cardId}', ${incTargetSpan}, { keepMenuOpen: true });" class="w-5 h-5 rounded border border-theme/35 subpanel-bg font-mono font-bold text-[11px] flex items-center justify-center ${canIncCol ? 'text-stone-700 dark:text-slate-200 hover:border-theme-main cursor-pointer' : 'opacity-35 cursor-not-allowed'}" title="Ampliar 1 columna">+</button>
                  </div>
                </div>
                <div class="flex items-center gap-1">${widthButtonsHtml}</div>
              </div>
              <button type="button" onclick="app.toggleWidgetPin('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 ${isPinned ? 'text-theme-accent' : 'text-theme-main'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
                <span>${isPinned ? 'Desfijar de otras ventanas' : 'Fijar en todas las ventanas'}</span>
              </button>
              <button type="button" onclick="app.toggleWidgetCompact('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                <span>${isCompact ? 'Modo Espacioso' : 'Modo Compacto'}</span>
              </button>
              <button type="button" onclick="app.snapCardToIdeal('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                <span>Ceñir altura (${idealRows} filas)</span>
              </button>
              <button type="button" onclick="app.moveCardToSidebar('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="15" y1="3" x2="15" y2="21"/></svg>
                <span>Mover a panel lateral</span>
              </button>
              <button type="button" onclick="app.sendWidgetToDock('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');">
                <svg class="w-3.5 h-3.5 text-theme-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="16" width="16" height="4" rx="1"/><circle cx="8" cy="18" r="0.5"/><circle cx="12" cy="18" r="0.5"/><circle cx="16" cy="18" r="0.5"/></svg>
                <span>Mover al Dock</span>
              </button>
              ${moveTabsHtml}
              <button type="button" onclick="app.sendWidgetToDrawer('${cardId}'); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="text-theme-negative">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                <span>Inactivar (al cajón)</span>
              </button>
              ${cardId === 'todayFocusContainer' ? `
                <div class="border-t border-theme/40 my-1 pt-1 space-y-0.5">
                  <div class="px-2 py-0.5 text-[10px] text-stone-500 dark:text-slate-400 font-bold uppercase tracking-wider">Proporción Hoy / Semana</div>
                  <button type="button" onclick="app.setHabitsSplitPreset(40); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="w-full text-left px-2 py-1 rounded hover:bg-theme-soft text-theme-main flex items-center justify-between text-xs cursor-pointer">
                    <span>40% Hoy · 60% Semana</span>
                    <span class="text-[10px] font-mono">40/60</span>
                  </button>
                  <button type="button" onclick="app.setHabitsSplitPreset(50); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="w-full text-left px-2 py-1 rounded hover:bg-theme-soft text-theme-main flex items-center justify-between text-xs cursor-pointer">
                    <span>50% Hoy · 50% Semana</span>
                    <span class="text-[10px] font-mono">50/50</span>
                  </button>
                  <button type="button" onclick="app.setHabitsSplitPreset(60); document.getElementById('boardCardMenuPopover')?.classList.add('hidden');" class="w-full text-left px-2 py-1 rounded hover:bg-theme-soft text-theme-main flex items-center justify-between text-xs cursor-pointer">
                    <span>60% Hoy · 40% Semana</span>
                    <span class="text-[10px] font-mono">60/40</span>
                  </button>
                </div>
              ` : ''}
            `;
          }
        },

        toggleBoardCardMenu(cardId, event, isSidebar = false) {
          if (event && event.stopPropagation) event.stopPropagation();
          let popover = document.getElementById('boardCardMenuPopover');
          if (popover && popover.getAttribute('data-active-card') === cardId && !popover.classList.contains('hidden') && event && event.type !== 'contextmenu') {
            popover.classList.add('hidden');
            return;
          }

          if (!popover) {
            popover = document.createElement('div');
            popover.id = 'boardCardMenuPopover';
            popover.className = 'board-card-menu-popover fixed hidden panel-bg border border-theme shadow-2xl rounded-xl p-1.5 flex flex-col gap-1 text-xs select-none';
            document.body.appendChild(popover);
          }
          popover.style.zIndex = '99999';

          popover.setAttribute('data-active-card', cardId);
          popover.classList.remove('hidden');

          this._refreshBoardCardMenuContent(popover, cardId, isSidebar);

          let left, top;
          const popoverW = 225;
          const popoverH = popover.offsetHeight || 320;
          if (event && (event.type === 'contextmenu' || event.clientX !== undefined)) {
            left = event.clientX;
            top = event.clientY;
          } else if (event && event.currentTarget && event.currentTarget.getBoundingClientRect) {
            const btnRect = event.currentTarget.getBoundingClientRect();
            left = btnRect.right - popoverW;
            if (left < 10) left = btnRect.left;
            top = btnRect.bottom + 6;
          } else {
            left = 100;
            top = 100;
          }
          if (top + popoverH > window.innerHeight - 10) {
            top = Math.max(10, window.innerHeight - popoverH - 12);
          }
          if (left + popoverW > window.innerWidth - 10) {
            left = Math.max(10, window.innerWidth - popoverW - 10);
          }

          popover.style.left = Math.max(10, left) + 'px';
          popover.style.top = Math.max(10, top) + 'px';
        },

        moveCardToSidebar(cardId, keepOnGrid = false) {
          if (!window.WorkspacesManager) return;
          const ws = window.WorkspacesManager.getActiveWorkspace();
          if (!ws) return;
          this.recordUndo('Añadir a panel lateral');
          if (!state.globalSidebar) state.globalSidebar = { isOpen: true, position: 'right', widgets: [] };
          if (!Array.isArray(state.globalSidebar.widgets)) state.globalSidebar.widgets = [];
          if (!keepOnGrid) {
            delete ws.grid[cardId];
          }
          if (!state.globalSidebar.widgets.includes(cardId)) {
            state.globalSidebar.widgets.push(cardId);
          }
          state.globalSidebar.isOpen = true;
          const sidebar = document.getElementById('workspaceSidebar');
          if (sidebar) {
            sidebar.classList.remove('hidden', 'sidebar-collapsed');
            sidebar.classList.add('sidebar-open');
            document.body.classList.add('sidebar-view-open');
          }
          if (window.WorkspacesManager && typeof window.WorkspacesManager.mountActiveWorkspace === 'function') {
            window.WorkspacesManager.mountActiveWorkspace();
          } else {
            const sidebarContainer = document.getElementById('sidebarWidgetsContainer');
            if (sidebarContainer && window.WidgetsRegistry) {
              if (ws.grid && ws.grid[cardId] && window.WidgetsRegistry.mountWidgetClone) {
                window.WidgetsRegistry.mountWidgetClone(cardId, sidebarContainer, 'sidebar');
              } else {
                window.WidgetsRegistry.mountWidget(cardId, sidebarContainer);
              }
            }
          }
          this.compactGrid(ws.grid, false);
          this.applyGridLayout();
          this.renderBoardEditHandles();
          this.renderWidgetsDrawer();
          this.persistLayoutIfNotEditing();
          this.safeToast(keepOnGrid ? 'Módulo duplicado en la Barra Lateral.' : 'Módulo movido a la Barra Lateral.', 'info');
        },

        moveCardToTab(cardId, targetWsId) {
          if (!cardId || !targetWsId || !Array.isArray(state.workspaces)) return false;
          const targetWs = state.workspaces.find(w => w && w.id === targetWsId);
          const sourceWs = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          if (!targetWs || (sourceWs && sourceWs.id === targetWs.id)) return false;

          this.recordUndo('Mover módulo a otra pestaña');
          const def = (window.WidgetsRegistry && window.WidgetsRegistry.getWidgetDef)
            ? (window.WidgetsRegistry.getWidgetDef(cardId) || {})
            : {};
          const prevCfg = (sourceWs && sourceWs.grid && sourceWs.grid[cardId])
            ? JSON.parse(JSON.stringify(sourceWs.grid[cardId]))
            : null;

          if (sourceWs && sourceWs.grid && sourceWs.grid[cardId]) {
            delete sourceWs.grid[cardId];
            if (Array.isArray(sourceWs.mobileOrder)) {
              sourceWs.mobileOrder = sourceWs.mobileOrder.filter(id => id !== cardId);
            }
          }
          if (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) {
            state.globalSidebar.widgets = state.globalSidebar.widgets.filter(id => id !== cardId);
          }

          if (!targetWs.grid || typeof targetWs.grid !== 'object') targetWs.grid = {};
          const maxRow = Object.values(targetWs.grid).reduce((max, c) => Math.max(max, (c.row || 1) + (c.rowSpan || 6)), 1);
          targetWs.grid[cardId] = Object.assign({
            col: 1,
            colSpan: def.defaultColSpan || 6,
            row: maxRow,
            rowSpan: def.idealRows || def.minRows || 6,
            minRows: def.minRows || 4,
            manualRows: null,
            isPinned: false,
            compact: false,
            name: def.name || cardId
          }, prevCfg || {}, {
            col: 1,
            row: maxRow,
            isPinned: false
          });
          if (Array.isArray(targetWs.mobileOrder) && !targetWs.mobileOrder.includes(cardId)) {
            targetWs.mobileOrder.push(cardId);
          }

          if (window.WidgetsRegistry && typeof window.WidgetsRegistry.parkWidget === 'function') {
            window.WidgetsRegistry.parkWidget(cardId);
          }
          if (window.WorkspacesManager && typeof window.WorkspacesManager.mountActiveWorkspace === 'function') {
            window.WorkspacesManager.mountActiveWorkspace();
          }
          if (sourceWs && sourceWs.grid) {
            this.compactGrid(sourceWs.grid, false);
          }
          this.applyGridLayout();
          if (this.isBoardEditMode()) this.renderBoardEditHandles();
          this.renderWidgetsDrawer();
          this.persistLayoutIfNotEditing();
          this.safeToast(`Módulo movido a "${targetWs.name || targetWs.id}".`, 'info');
          return true;
        },

        moveCardFromSidebarToGrid(cardId) {
          if (!window.WorkspacesManager) return;
          const ws = window.WorkspacesManager.getActiveWorkspace();
          if (!ws) return;
          this.recordUndo('Mover a cuadrícula');
          if (!state.globalSidebar) state.globalSidebar = { isOpen: false, position: 'right', widgets: [] };
          state.globalSidebar.widgets = (state.globalSidebar.widgets || []).filter(id => id !== cardId);
          const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(cardId) : {};
          const maxRow = Object.values(ws.grid || {}).reduce((max, c) => Math.max(max, (c.row || 1) + (c.rowSpan || 6)), 1);
          if (!ws.grid) ws.grid = {};
          ws.grid[cardId] = {
            col: 1,
            colSpan: def.defaultColSpan || 12,
            row: maxRow,
            rowSpan: def.defaultRowSpan || 8,
            minRows: 4,
            manualRows: null,
            isPinned: false,
            compact: false,
            name: def.name || cardId
          };
          const gridContainer = document.getElementById('tab1MainGrid') || document.getElementById('workspaceGrid');
          if (gridContainer && window.WidgetsRegistry) {
            window.WidgetsRegistry.mountWidget(cardId, gridContainer);
          }
          this.resolveGridCollisions(null, cardId);
          this.compactGrid();
          this.applyGridLayout();
          this.renderBoardEditHandles();
          this.renderWidgetsDrawer();
          this.persistLayoutIfNotEditing();
          this.safeToast('Módulo devuelto a la Cuadrícula.', 'emerald');
        },

        snapCardToIdeal(cardId) {
          if (!window.WorkspacesManager || !window.PolymorphicCards) return;
          const ws = window.WorkspacesManager.getActiveWorkspace();
          if (!ws || !ws.grid || !ws.grid[cardId]) return;
          const el = document.getElementById(cardId);
          if (!el) return;
          const naturalMin = this.measureNaturalRows(el);
          const targetRows = Math.max(this.getMinStructuralRows(cardId), naturalMin);
          ws.grid[cardId].minRows = targetRows;
          ws.grid[cardId].rowSpan = targetRows;
          ws.grid[cardId].manualRows = null;
          this.compactGrid(ws.grid);
          this.applyGridLayout();
          this.renderBoardEditHandles();
          this.persistLayoutIfNotEditing();
          this.safeToast('Módulo ceñido automáticamente a su contenido (' + targetRows + ' filas).', 'emerald');
        },

        renderWidgetsDrawer(selectedCategory = 'all') {
          // Pre-renderizar todas las pestañas para que ningún módulo del catálogo aparezca vacío
          if (typeof renderDailyHabits === 'function') { try { renderDailyHabits(); } catch(e){} }
          if (typeof renderTab2 === 'function') { try { renderTab2(); } catch(e){} }
          if (typeof renderTab3 === 'function') { try { renderTab3(); } catch(e){} }
          if (typeof renderTab4 === 'function') { try { renderTab4(); } catch(e){} }

          let drawer = document.getElementById('widgetsDrawer');
          if (!drawer) {
            drawer = document.createElement('div');
            drawer.id = 'widgetsDrawer';
            document.body.appendChild(drawer);
          }

          const ws = (window.WorkspacesManager) ? window.WorkspacesManager.getActiveWorkspace() : null;
          const gridLayout = this.getGridLayout();
          const activeGridIds = new Set(Object.keys(gridLayout || {}));
          const activeSidebarIds = new Set((state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) ? state.globalSidebar.widgets : []);
          const activeDockIds = new Set((ws && ws.dockWidgets) ? ws.dockWidgets : []);
          const catalog = (window.WidgetsRegistry) ? window.WidgetsRegistry.getCatalog() : {};

          // Lista completa disponible para arrastre o clonación multi-zona
          const availableWidgets = Object.keys(catalog);
          const placedWidgets = Object.keys(catalog).filter(id => activeGridIds.has(id) || activeSidebarIds.has(id) || activeDockIds.has(id));

          // Pre-renderizar vistas dinámicas para que los clones visuales contengan datos reales y no cuadros vacíos
          if (typeof app !== 'undefined') {
            if (typeof app.renderAcademic === 'function') {
              try { app.renderAcademic(); } catch (_) {}
            }
            if (typeof app.renderFinance === 'function') {
              try { app.renderFinance(); } catch (_) {}
            }
            if (typeof app.renderHabitsSection === 'function') {
              try { app.renderHabitsSection(); } catch (_) {}
            }
          }

          // Genera un wireframe técnico blueprint proporcional para cada módulo del catálogo
          const getWidgetWireframe = (id) => {
            if (id === 'topKpisWrapper') {
              return `
                <div class="grid grid-cols-4 gap-1 p-1 h-full">
                  <div class="h-full rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-4 rounded bg-theme-main/40"></div><div class="h-2 w-6 rounded bg-theme-main/70"></div></div>
                  <div class="h-full rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-4 rounded bg-theme-main/40"></div><div class="h-2 w-6 rounded bg-theme-main/70"></div></div>
                  <div class="h-full rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-4 rounded bg-theme-main/40"></div><div class="h-2 w-6 rounded bg-theme-main/70"></div></div>
                  <div class="h-full rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-4 rounded bg-theme-main/40"></div><div class="h-2 w-6 rounded bg-theme-main/70"></div></div>
                </div>
              `;
            } else if (id === 'interactiveListsPanel') {
              return `
                <div class="space-y-1.5 p-1.5 h-full flex flex-col justify-around">
                  <div class="flex items-center gap-1.5"><div class="w-2.5 h-2.5 rounded border border-theme/60 bg-theme-soft"></div><div class="h-2 rounded bg-theme-main/50 flex-1"></div></div>
                  <div class="flex items-center gap-1.5"><div class="w-2.5 h-2.5 rounded border border-theme/60 bg-theme-soft"></div><div class="h-2 rounded bg-theme-main/40 flex-1"></div></div>
                  <div class="flex items-center gap-1.5"><div class="w-2.5 h-2.5 rounded border border-theme/60 bg-theme-soft"></div><div class="h-2 rounded bg-theme-main/30 flex-1"></div></div>
                </div>
              `;
            } else if (id === 'notesMiniCalendarPanel') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="grid grid-cols-7 gap-0.5"><div class="h-1.5 rounded-xs bg-theme-soft/80"></div><div class="h-1.5 rounded-xs bg-theme-soft/80"></div><div class="h-1.5 rounded-xs bg-theme-soft/80"></div><div class="h-1.5 rounded-xs bg-theme-main/50"></div><div class="h-1.5 rounded-xs bg-theme-soft/80"></div><div class="h-1.5 rounded-xs bg-theme-soft/80"></div><div class="h-1.5 rounded-xs bg-theme-soft/80"></div></div>
                  <div class="space-y-1"><div class="h-1.5 w-4/5 rounded bg-theme-main/40"></div><div class="h-1.5 w-3/5 rounded bg-theme-main/30"></div></div>
                </div>
              `;
            } else if (id === 'todayFocusContainer') {
              return `
                <div class="p-1 h-full grid grid-cols-12 gap-1">
                  <div class="col-span-5 rounded bg-theme-soft/70 border border-theme/30 p-1 flex flex-col justify-between">
                    <div class="flex items-center gap-1"><div class="w-1.5 h-1.5 rounded-full bg-theme-accent"></div><div class="h-1.5 w-3/4 rounded bg-theme-main/50"></div></div>
                    <div class="space-y-0.5"><div class="h-1 rounded bg-theme-main/60 w-full"></div><div class="h-1 rounded bg-theme-soft/90 w-4/5"></div></div>
                  </div>
                  <div class="col-span-7 rounded bg-theme-soft/50 border border-theme/30 p-1 flex flex-col justify-between">
                    <div class="grid grid-cols-7 gap-0.5"><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div><div class="h-1 rounded bg-theme-main/50"></div></div>
                    <div class="space-y-0.5"><div class="h-1 rounded bg-theme-soft/80 w-full"></div><div class="h-1 rounded bg-theme-soft/80 w-full"></div></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab2ScheduleSection') {
              return `
                <div class="p-1 h-full flex flex-col justify-between gap-1">
                  <div class="grid grid-cols-7 gap-0.5"><div class="h-1.5 rounded-xs bg-theme-main/60"></div><div class="h-1.5 rounded-xs bg-theme-main/60"></div><div class="h-1.5 rounded-xs bg-theme-main/60"></div><div class="h-1.5 rounded-xs bg-theme-main/60"></div><div class="h-1.5 rounded-xs bg-theme-main/60"></div><div class="h-1.5 rounded-xs bg-theme-soft/70"></div><div class="h-1.5 rounded-xs bg-theme-soft/70"></div></div>
                  <div class="grid grid-cols-7 gap-0.5 flex-1">
                    <div class="rounded-xs bg-theme-soft/50 border border-theme/20 p-0.5 space-y-0.5"><div class="h-2 rounded bg-theme-main/40"></div><div class="h-1 rounded bg-theme-soft"></div></div>
                    <div class="rounded-xs bg-theme-soft/50 border border-theme/20 p-0.5 space-y-0.5"><div class="h-2 rounded bg-theme-main/40"></div></div>
                    <div class="rounded-xs bg-theme-soft/50 border border-theme/20 p-0.5 space-y-0.5"><div class="h-2 rounded bg-theme-main/40"></div><div class="h-1.5 rounded bg-theme-accent/40"></div></div>
                    <div class="rounded-xs bg-theme-soft/50 border border-theme/20 p-0.5 space-y-0.5"><div class="h-2 rounded bg-theme-main/40"></div></div>
                    <div class="rounded-xs bg-theme-soft/50 border border-theme/20 p-0.5 space-y-0.5"><div class="h-2 rounded bg-theme-main/40"></div></div>
                    <div class="rounded-xs bg-theme-soft/20 border border-dashed border-theme/20"></div>
                    <div class="rounded-xs bg-theme-soft/20 border border-dashed border-theme/20"></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab2AttendanceRulesSection') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-2 w-8 rounded-full bg-theme-soft border border-theme/40"></div></div>
                  <div class="space-y-1 flex-1 flex flex-col justify-around">
                    <div class="rounded bg-theme-soft/60 border border-theme/20 p-1 flex items-center justify-between"><div class="h-1.5 w-1/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-6 rounded bg-theme-positive/60"></div></div>
                    <div class="rounded bg-theme-soft/60 border border-theme/20 p-1 flex items-center justify-between"><div class="h-1.5 w-1/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-6 rounded bg-theme-warning/60"></div></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab3BudgetConfigCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-2 w-8 rounded bg-theme-accent/60"></div></div>
                  <div class="h-2 w-full rounded-full bg-theme-soft border border-theme/30 overflow-hidden"><div class="h-full bg-theme-main/60 w-2/3"></div></div>
                  <div class="flex justify-between"><div class="h-1 w-1/4 rounded bg-theme-soft/80"></div><div class="h-1 w-1/4 rounded bg-theme-soft/80"></div></div>
                </div>
              `;
            } else if (id === 'tab3SavingsGoalsCard') {
              return `
                <div class="p-1.5 h-full grid grid-cols-2 gap-1">
                  <div class="rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-3/4 rounded bg-theme-main/50"></div><div class="h-1 w-full rounded bg-theme-main/70"></div></div>
                  <div class="rounded bg-theme-soft/60 border border-theme/30 p-1 flex flex-col justify-between"><div class="h-1.5 w-3/4 rounded bg-theme-main/50"></div><div class="h-1 w-full rounded bg-theme-main/70"></div></div>
                </div>
              `;
            } else if (id === 'tab3PiggyCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-2 w-1/3 rounded bg-theme-main/60"></div><div class="h-2.5 w-12 rounded bg-theme-main/80"></div></div>
                  <div class="grid grid-cols-2 gap-1 flex-1">
                    <div class="rounded bg-theme-soft/50 border border-theme/20 p-1 flex flex-col justify-center gap-1"><div class="h-1 w-full rounded bg-theme-main/50"></div></div>
                    <div class="rounded bg-theme-soft/50 border border-theme/20 p-1 flex items-center justify-center"><div class="h-1.5 w-3/4 rounded bg-theme-accent/50"></div></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab1RecentExpensesBar') {
              return `
                <div class="p-1.5 h-full flex items-center justify-between gap-1">
                  <div class="flex items-center gap-1"><div class="w-2 h-2 rounded-full bg-theme-main/60"></div><div class="h-1.5 w-12 rounded bg-theme-main/50"></div></div>
                  <div class="flex items-center gap-1"><div class="h-2 w-8 rounded bg-theme-soft/80"></div><div class="h-2 w-8 rounded bg-theme-soft/80"></div></div>
                </div>
              `;
            } else if (id === 'tab3ExpensesTableCard' || id === 'tab3FixedExpensesCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="h-2 rounded bg-theme-main/30 border-b border-theme/40 w-full"></div>
                  <div class="space-y-1 flex-1 flex flex-col justify-around"><div class="h-1.5 rounded bg-theme-soft/60 w-full"></div><div class="h-1.5 rounded bg-theme-soft/60 w-full"></div><div class="h-1.5 rounded bg-theme-soft/60 w-full"></div></div>
                </div>
              `;
            } else if (id === 'tab2ModularHabitsSection' || id === 'tab4CustomHabitsSection') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/3 rounded bg-theme-main/50"></div><div class="h-1.5 w-8 rounded bg-theme-soft"></div></div>
                  <div class="space-y-1 flex-1 flex flex-col justify-around">
                    <div class="rounded bg-theme-soft/70 border border-theme/20 p-1 flex items-center justify-between"><div class="flex items-center gap-1"><div class="w-2 h-2 rounded bg-theme-main/60"></div><div class="h-1.5 w-12 rounded bg-theme-main/40"></div></div><div class="w-2.5 h-2.5 rounded bg-theme-positive/80"></div></div>
                    <div class="rounded bg-theme-soft/70 border border-theme/20 p-1 flex items-center justify-between"><div class="flex items-center gap-1"><div class="w-2 h-2 rounded bg-theme-main/60"></div><div class="h-1.5 w-14 rounded bg-theme-main/40"></div></div><div class="w-2.5 h-2.5 rounded border border-theme/40"></div></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab4StudyAuditSection') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-2 w-8 rounded bg-theme-soft border border-theme/30"></div></div>
                  <div class="grid grid-cols-7 gap-0.5 flex-1 items-end">
                    <div class="h-2/3 rounded-xs bg-theme-main/60"></div>
                    <div class="h-full rounded-xs bg-theme-main/70"></div>
                    <div class="h-1/2 rounded-xs bg-theme-main/50"></div>
                    <div class="h-3/4 rounded-xs bg-theme-main/60"></div>
                    <div class="h-4/5 rounded-xs bg-theme-main/70"></div>
                    <div class="h-1/4 rounded-xs bg-theme-soft/80"></div>
                    <div class="h-1/3 rounded-xs bg-theme-soft/80"></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab4EvolutionSection') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-1">
                      <div class="h-2 px-1 rounded text-[8px] bg-theme-main text-white font-mono font-bold flex items-center">Score</div>
                      <div class="h-2 px-1 rounded text-[8px] bg-theme-soft text-theme-main font-mono flex items-center">Km</div>
                      <div class="h-2 px-1 rounded text-[8px] bg-theme-soft text-theme-main font-mono flex items-center">Estudio</div>
                    </div>
                    <div class="h-2 w-8 rounded bg-theme-soft border border-theme/30"></div>
                  </div>
                  <div class="relative flex-1 w-full border-b border-l border-theme/40 flex items-end px-0.5">
                    <svg class="w-full h-full text-theme-main" viewBox="0 0 100 35" fill="none" preserveAspectRatio="none">
                      <path d="M 0 28 Q 20 22 35 15 T 70 18 T 100 6" stroke="currentColor" stroke-width="1.8" fill="none"/>
                      <circle cx="35" cy="15" r="2" fill="currentColor"/>
                      <circle cx="70" cy="18" r="2" fill="currentColor"/>
                      <circle cx="100" cy="6" r="2.5" fill="var(--theme-accent)"/>
                    </svg>
                  </div>
                </div>
              `;
            } else if (id === 'tab4RunningRadarCard') {
              return `
                <div class="p-1.5 h-full flex items-center justify-between gap-1">
                  <div class="w-1/2 h-full flex flex-col justify-between items-center py-0.5">
                    <div class="h-1.5 w-full rounded bg-theme-main/50 mb-1"></div>
                    <svg class="w-12 h-12 text-theme-main" viewBox="0 0 40 40" fill="none">
                      <polygon points="20,4 36,32 4,32" stroke="currentColor" stroke-width="1" stroke-dasharray="2,2" opacity="0.4"/>
                      <polygon points="20,10 31,29 9,29" stroke="currentColor" stroke-width="1" stroke-dasharray="1.5,1.5" opacity="0.6"/>
                      <polygon points="20,12 29,27 12,25" fill="var(--theme-accent)" fill-opacity="0.25" stroke="var(--theme-accent)" stroke-width="1.5"/>
                    </svg>
                  </div>
                  <div class="w-1/2 h-full flex flex-col justify-between py-0.5 border-l border-theme/30 pl-1.5">
                    <div class="h-2 w-3/4 rounded bg-theme-soft border border-theme/30"></div>
                    <div class="w-full h-6 rounded-full border-2 border-theme-main/60 flex items-center justify-center p-0.5">
                      <div class="w-full h-full rounded-full border border-dashed border-theme-main/40 flex items-center justify-center">
                        <div class="w-1.5 h-1.5 rounded-full bg-theme-accent"></div>
                      </div>
                    </div>
                    <div class="h-1.5 w-full rounded bg-theme-soft"></div>
                  </div>
                </div>
              `;
            } else if (id === 'tab4AnatomyCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/3 rounded bg-theme-main/50"></div><div class="h-2 w-10 rounded bg-theme-soft"></div></div>
                  <div class="flex items-center justify-around flex-1">
                    <svg class="h-full w-8 text-theme-main/70" viewBox="0 0 24 40" fill="none" stroke="currentColor" stroke-width="1.2">
                      <circle cx="12" cy="5" r="3.5" fill="currentColor" fill-opacity="0.2"/>
                      <path d="M7 11 L17 11 L15 24 L9 24 Z" fill="currentColor" fill-opacity="0.3"/>
                      <line x1="10" y1="24" x2="9" y2="38"/>
                      <line x1="14" y1="24" x2="15" y2="38"/>
                      <line x1="7" y1="12" x2="4" y2="22"/>
                      <line x1="17" y1="12" x2="20" y2="22"/>
                    </svg>
                    <svg class="h-full w-8 text-theme-main/50" viewBox="0 0 24 40" fill="none" stroke="currentColor" stroke-width="1.2">
                      <circle cx="12" cy="5" r="3.5" stroke="currentColor"/>
                      <path d="M7 11 L17 11 L15 24 L9 24 Z" stroke="currentColor"/>
                      <line x1="10" y1="24" x2="9" y2="38"/>
                      <line x1="14" y1="24" x2="15" y2="38"/>
                      <line x1="7" y1="12" x2="4" y2="22"/>
                      <line x1="17" y1="12" x2="20" y2="22"/>
                    </svg>
                  </div>
                </div>
              `;
            } else if (id === 'biometricsCheckinCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-2 w-7 rounded-full bg-theme-positive/50"></div></div>
                  <div class="grid grid-cols-2 gap-1 flex-1">
                    <div class="rounded bg-theme-soft/70 border border-theme/30 p-1"></div>
                    <div class="rounded bg-theme-soft/70 border border-theme/30 p-1"></div>
                  </div>
                  <div class="h-2 w-full rounded bg-theme-main/20"></div>
                </div>
              `;
            } else if (id === 'todayTimelineCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div>
                  <div class="space-y-1 flex-1 flex flex-col justify-center border-l-2 border-theme/40 pl-1.5">
                    <div class="h-2 w-5/6 rounded bg-theme-main/30"></div>
                    <div class="h-2 w-4/5 rounded border border-dashed border-theme-accent/60"></div>
                    <div class="h-2 w-3/4 rounded bg-theme-main/20"></div>
                  </div>
                </div>
              `;
            } else if (id === 'focusHistoryCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-1.5 w-6 rounded bg-theme-accent/50"></div></div>
                  <div class="flex items-end gap-0.5 h-5 px-0.5">
                    <div class="flex-1 h-2 bg-theme-main/30 rounded-t-xs"></div>
                    <div class="flex-1 h-4 bg-theme-main/60 rounded-t-xs"></div>
                    <div class="flex-1 h-5 bg-theme-accent/80 rounded-t-xs"></div>
                    <div class="flex-1 h-3 bg-theme-main/40 rounded-t-xs"></div>
                  </div>
                  <div class="h-1.5 w-full rounded bg-theme-soft"></div>
                </div>
              `;
            } else if (id === 'financeCashflowCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/2 rounded bg-theme-main/50"></div><div class="h-1.5 w-8 rounded bg-theme-positive/60"></div></div>
                  <div class="grid grid-cols-3 gap-1 flex-1 items-center">
                    <div class="h-4 rounded bg-theme-soft border border-theme/30"></div>
                    <div class="h-4 rounded bg-theme-main/20 border border-theme/30"></div>
                    <div class="h-4 rounded bg-theme-accent/20 border border-theme-accent/40"></div>
                  </div>
                  <div class="h-1.5 w-full rounded bg-theme-main/25"></div>
                </div>
              `;
            } else if (id === 'tab3FinanceAnalysisCard') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="h-1.5 w-2/3 rounded bg-theme-main/50"></div>
                  <div class="grid grid-cols-2 gap-1 flex-1">
                    <div class="rounded bg-theme-soft/70 border border-theme/30 p-1 space-y-1"><div class="h-1 w-full rounded bg-theme-main/60"></div><div class="h-1 w-2/3 rounded bg-theme-main/35"></div></div>
                    <div class="rounded bg-theme-soft/70 border border-theme/30 p-1 space-y-1"><div class="h-1 w-full rounded bg-theme-accent/60"></div><div class="h-1 w-3/4 rounded bg-theme-main/30"></div></div>
                  </div>
                </div>
              `;
            } else if (id === 'topKpisWrapper') {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between gap-1">
                  <div class="flex items-center justify-between"><div class="h-1.5 w-1/3 rounded bg-theme-main/50"></div><div class="h-1.5 w-6 rounded bg-theme-soft"></div></div>
                  <div class="grid grid-cols-4 gap-1 flex-1 items-center">
                    <div class="rounded bg-theme-soft/80 border border-theme/30 p-1 flex flex-col justify-between h-full"><div class="h-1 w-2/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-full rounded bg-theme-main"></div></div>
                    <div class="rounded bg-theme-soft/80 border border-theme/30 p-1 flex flex-col justify-between h-full"><div class="h-1 w-2/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-full rounded bg-theme-main"></div></div>
                    <div class="rounded bg-theme-soft/80 border border-theme/30 p-1 flex flex-col justify-between h-full"><div class="h-1 w-2/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-full rounded bg-theme-positive"></div></div>
                    <div class="rounded bg-theme-soft/80 border border-theme/30 p-1 flex flex-col justify-between h-full"><div class="h-1 w-2/3 rounded bg-theme-main/60"></div><div class="h-1.5 w-full rounded bg-theme-accent"></div></div>
                  </div>
                </div>
              `;
            } else {
              return `
                <div class="p-1.5 h-full flex flex-col justify-between">
                  <div class="h-2 w-1/2 rounded bg-theme-main/40"></div>
                  <div class="space-y-1"><div class="h-2 rounded bg-theme-soft/60"></div><div class="h-2 rounded bg-theme-soft/60"></div></div>
                </div>
              `;
            }
          };

          const CATEGORIES = {
            all: 'Todos',
            agenda: 'Notas & Listas',
            habits: 'Hábitos',
            finance: 'Finanzas Pro',
            performance: 'Rendimiento'
          };

          const filteredWidgets = (selectedCategory === 'all')
            ? availableWidgets
            : availableWidgets.filter(id => {
                const def = catalog[id];
                return def && (def.category === selectedCategory || (selectedCategory === 'performance' && def.category === 'kpis'));
              });

          if (window.innerWidth < 1440) {
            const sidebar = document.getElementById('workspaceSidebar');
            if (sidebar && sidebar.classList.contains('sidebar-open')) {
              sidebar.classList.remove('sidebar-open');
              sidebar.classList.add('hidden', 'sidebar-collapsed');
              document.body.classList.remove('sidebar-view-open');
              if (state && state.globalSidebar) state.globalSidebar.isOpen = false;
            }
          }

          drawer.className = 'w-80 shrink-0 sticky top-0 h-screen overflow-y-auto z-50 border-r border-theme panel-bg shadow-2xl flex flex-col drawer-open';
          drawer.classList.remove('hidden');
          document.body.classList.add('drawer-studio-open');
          if (typeof app !== 'undefined' && app.updateMobileSheetBackdrop) {
            app.updateMobileSheetBackdrop();
          }

          drawer.innerHTML = `
            <div class="mobile-sheet-grabber lg:hidden"><span></span></div>
            <div class="p-3 border-b border-theme flex items-center justify-between shrink-0 subpanel-bg">
              <div>
                <h3 class="font-serif font-bold text-xs text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-theme-main animate-pulse"></span>
                  <span>Catálogo de Módulos (${availableWidgets.length})</span>
                </h3>
                <p class="text-[10px] text-stone-500 dark:text-slate-400">Arrastra una miniatura o pulsa para añadir a zonas</p>
              </div>
              <button type="button" onclick="app.closeWidgetsDrawer()" class="w-6 h-6 rounded-lg subpanel-bg border border-theme text-stone-500 hover:text-stone-900 dark:hover:text-white flex items-center justify-center text-xs font-bold cursor-pointer" title="Cerrar estudio">✕</button>
            </div>

            <div class="px-2.5 py-1.5 border-b border-theme flex items-center gap-1 overflow-x-auto text-[11px] shrink-0">
              ${Object.keys(CATEGORIES).map(catKey => {
                const isActive = (selectedCategory === catKey);
                return `
                  <button type="button" onclick="app.renderWidgetsDrawer('${catKey}')" class="px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer whitespace-nowrap ${isActive ? 'bg-theme-main text-white border-theme-main shadow-xs' : 'subpanel-bg text-stone-600 dark:text-slate-300 border-theme hover:text-stone-900 dark:hover:text-white'}">
                    ${CATEGORIES[catKey]}
                  </button>
                `;
              }).join('')}
            </div>

            <div class="flex-1 overflow-y-auto p-2.5 space-y-3">
              ${filteredWidgets.length === 0 ? '<p class="text-xs text-stone-400 italic text-center py-6">No hay módulos inactivos en esta categoría.</p>' : ''}
              ${filteredWidgets.map(id => {
                const def = catalog[id] || { name: id, iconSvg: '', defaultColSpan: 6, idealRows: 8 };
                const colSpan = def.defaultColSpan || 6;
                const idealRows = def.idealRows || 8;
                const boxHeight = Math.max(54, Math.min(165, Math.round(idealRows * 9.5))) + 'px';
                const widthPercent = Math.min(100, Math.max(45, Math.round((colSpan / 12) * 100))) + '%';
                const wireframeHtml = getWidgetWireframe(id);

                return `
                  <div class="mini-card-item space-y-1" data-cat="${def.category || 'all'}" data-id="${id}">
                    <div class="flex items-center justify-between text-[11px] font-bold text-stone-800 dark:text-slate-200 px-0.5">
                      <span class="flex items-center gap-1.5 truncate">
                        <span class="text-theme-main shrink-0">${def.iconSvg || ''}</span>
                        <span class="truncate">${def.name}</span>
                      </span>
                      <span class="text-[9px] font-mono px-1 rounded bg-theme-soft text-theme-main font-bold border border-theme/30">${colSpan}c · ${idealRows}f</span>
                    </div>

                    <div class="mini-card-box cursor-grab panel-bg border border-theme/50 rounded-lg overflow-hidden shadow-xs hover:border-theme-main transition relative" data-widget-preview="${id}" onpointerdown="app.startMiniWidgetDrag(event, '${id}')" title="Haz clic y arrastra al tablero para agrandar" style="height: ${boxHeight}; width: ${widthPercent}; margin: 0 auto;">
                      ${wireframeHtml}
                    </div>

                    <div class="flex items-center justify-end gap-1 pt-0.5">
                      <button type="button" onclick="app.addInactiveWidgetToGrid('${id}')" class="px-2 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${activeGridIds.has(id) ? 'bg-theme-main text-white border-theme-main shadow-2xs' : 'bg-theme-soft text-theme-main hover:bg-theme-main hover:text-white border-theme'}" title="${activeGridIds.has(id) ? 'Activo en cuadrícula' : 'Añadir a la cuadrícula'}">
                        ${activeGridIds.has(id) ? '✓ Tablero' : '+ Cuadrícula'}
                      </button>
                      <button type="button" onclick="app.moveCardToSidebar('${id}', true)" class="px-1.5 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${activeSidebarIds.has(id) ? 'bg-theme-main text-white border-theme-main shadow-2xs' : 'subpanel-bg text-stone-600 dark:text-slate-300 hover:border-theme-main border-theme'}" title="${activeSidebarIds.has(id) ? 'Activo en panel lateral' : 'Añadir al panel lateral'}">
                        ${activeSidebarIds.has(id) ? '✓ Panel' : '+ Panel'}
                      </button>
                      <button type="button" onclick="app.addWidgetToDock('${id}')" class="px-1.5 py-0.5 rounded text-[10px] font-bold border transition cursor-pointer ${activeDockIds.has(id) ? 'bg-theme-accent text-white border-theme-accent shadow-2xs' : 'bg-theme-accent-soft text-theme-accent hover:bg-theme-accent hover:text-white border-theme'}" title="${activeDockIds.has(id) ? 'Activo en dock' : 'Añadir al dock'}">
                        ${activeDockIds.has(id) ? '✓ Dock' : '+ Dock'}
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}

              ${placedWidgets.length > 0 ? `
                <div class="pt-3 border-t border-theme/60 space-y-2.5 mt-4">
                  <div class="flex items-center justify-between text-xs font-bold text-stone-800 dark:text-slate-200 px-0.5">
                    <span class="flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full bg-theme-positive"></span>
                      <span>Módulos en uso en esta ventana (${placedWidgets.length})</span>
                    </span>
                  </div>
                  <div class="space-y-2">
                    ${placedWidgets.map(id => {
                      const def = catalog[id] || { name: id, iconSvg: '', defaultColSpan: 6, idealRows: 8 };
                      const colSpan = def.defaultColSpan || 6;
                      const idealRows = def.idealRows || 8;
                      const boxHeight = Math.max(50, Math.min(140, Math.round(idealRows * 8.5))) + 'px';
                      const widthPercent = Math.min(100, Math.max(45, Math.round((colSpan / 12) * 100))) + '%';

                      const badges = [];
                      if (activeGridIds.has(id)) {
                        const cfg = gridLayout[id] || {};
                        badges.push(`<span class="px-1.5 py-0.5 rounded font-mono text-[9px] bg-theme-soft text-theme-main font-bold border border-theme/30">Cuadrícula (${cfg.colSpan || colSpan}c · ${cfg.rowSpan || idealRows}f)</span>`);
                      }
                      if (activeSidebarIds.has(id)) {
                        badges.push(`<span class="px-1.5 py-0.5 rounded font-mono text-[9px] bg-theme-soft text-theme-main font-bold border border-theme/40">Panel Lateral</span>`);
                      }
                      if (activeDockIds.has(id)) {
                        badges.push(`<span class="px-1.5 py-0.5 rounded font-mono text-[9px] bg-theme-accent-soft text-theme-accent font-bold border border-theme-accent/40">Dock</span>`);
                      }

                      return `
                        <div class="mini-card-item space-y-1 p-2 rounded-xl subpanel-bg border border-theme/40 opacity-95 hover:opacity-100 transition" data-placed-id="${id}">
                          <div class="flex items-center justify-between text-[11px] font-bold text-stone-800 dark:text-slate-200 px-0.5">
                            <span class="flex items-center gap-1.5 truncate">
                              <span class="text-theme-main shrink-0">${def.iconSvg || ''}</span>
                              <span class="truncate">${def.name}</span>
                            </span>
                            <div class="flex items-center gap-1 flex-wrap justify-end">${badges.join('')}</div>
                          </div>

                          <div class="mini-card-box panel-bg border border-theme/30 rounded-lg overflow-hidden shadow-xs relative pointer-events-none" data-widget-preview="${id}" style="height: ${boxHeight}; width: ${widthPercent}; margin: 0 auto;">
                            ${getWidgetWireframe(id)}
                          </div>

                          <div class="flex items-center justify-between gap-1 pt-1">
                            <button type="button" onclick="app.locateWidgetOnBoard('${id}')" class="px-2 py-0.5 rounded bg-theme-soft text-theme-main hover:bg-theme-main hover:text-white text-[10px] font-bold border border-theme transition cursor-pointer flex items-center gap-1">
                              <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
                              <span>Localizar</span>
                            </button>
                            <button type="button" onclick="app.sendWidgetToDrawer('${id}')" class="px-2 py-0.5 rounded bg-theme-negative-soft text-theme-negative hover:bg-theme-negative hover:text-white text-[10px] font-bold border border-theme-negative/30 transition cursor-pointer">
                              Retirar
                            </button>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        },

        closeWidgetsDrawer() {
          const drawer = document.getElementById('widgetsDrawer');
          if (drawer) {
            drawer.className = 'hidden w-80 shrink-0 sticky top-0 h-screen overflow-y-auto z-50 border-r border-theme panel-bg shadow-2xl flex flex-col';
          }
          document.body.classList.remove('drawer-studio-open');
          if (typeof app !== 'undefined' && app.updateMobileSheetBackdrop) {
            app.updateMobileSheetBackdrop();
          }
        },

        toggleWidgetsDrawer() {
          if (document.body.classList.contains('drawer-studio-open')) {
            this.closeWidgetsDrawer();
          } else {
            this.renderWidgetsDrawer();
          }
        },

        locateWidgetOnBoard(id) {
          const ws = (window.WorkspacesManager) ? window.WorkspacesManager.getActiveWorkspace() : null;
          if (ws && ws.dockWidgets && ws.dockWidgets.includes(id)) {
            if (typeof app !== 'undefined' && app.openDockSidebar) app.openDockSidebar(id);
            return;
          }
          if (state.globalSidebar && Array.isArray(state.globalSidebar.widgets) && state.globalSidebar.widgets.includes(id)) {
            const sb = document.getElementById('workspaceSidebar');
            if (sb && (sb.classList.contains('hidden') || !state.globalSidebar.isOpen)) {
              if (typeof app !== 'undefined' && app.toggleSidebar) app.toggleSidebar(true);
            }
          }
          const el = document.getElementById(id);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('widget-locate-highlight');
            setTimeout(() => {
              el.classList.remove('widget-locate-highlight');
            }, 2400);
            this.safeToast('Módulo localizado en el tablero.', 'emerald');
          } else {
            this.safeToast('El módulo no está visible en el tablero.', 'warning');
          }
        },

        // Helper reutilizable de auto-scroll continuo por requestAnimationFrame
        startAutoScrollLoop(getPointerY, onScrollTick) {
          let animId = null;
          let isRunning = true;

          const tick = () => {
            if (!isRunning) return;
            const curY = (typeof getPointerY === 'function') ? getPointerY() : null;
            if (curY !== null && curY !== undefined) {
              const topThreshold = 115;
              const bottomThreshold = window.innerHeight - 85;
              let scrollDelta = 0;

              if (curY < topThreshold && window.scrollY > 0) {
                const factor = Math.max(0, Math.min(1, (topThreshold - curY) / topThreshold));
                scrollDelta = -Math.round(6 + factor * 16);
              } else if (curY > bottomThreshold) {
                const maxScrollY = document.documentElement.scrollHeight - window.innerHeight;
                if (window.scrollY < maxScrollY - 2) {
                  const factor = Math.max(0, Math.min(1, (curY - bottomThreshold) / 85));
                  scrollDelta = Math.round(6 + factor * 16);
                }
              }

              if (scrollDelta !== 0) {
                window.scrollBy({ top: scrollDelta, behavior: 'instant' });
                if (typeof onScrollTick === 'function') {
                  onScrollTick(scrollDelta);
                }
              }
            }
            animId = requestAnimationFrame(tick);
          };

          animId = requestAnimationFrame(tick);

          return () => {
            isRunning = false;
            if (animId) cancelAnimationFrame(animId);
          };
        },

        // ARRASTRE DE MINIATURAS DEL CAJÓN AL TABLERO (50% ➔ 100%)
        startMiniWidgetDrag(e, widgetId) {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();

          const tabKey = 'tab' + (state.activeTab || 1);
          const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(widgetId) : { name: widgetId, defaultColSpan: 6, idealRows: 8 };
          const colSpan = def.defaultColSpan || 6;
          const rowSpan = def.idealRows || 8;

          const container = document.getElementById('tab1MainGrid') || document.querySelector('.dashboard-grid-12');
          if (!container) return;

          const ghost = document.getElementById('boardGridDragGhost');
          const badge = document.getElementById('boardGridGhostBadge');
          let placeholder = document.getElementById('gridDropPlaceholder');
          if (!placeholder && container) {
            placeholder = document.createElement('div');
            placeholder.id = 'gridDropPlaceholder';
            placeholder.className = 'grid-drop-placeholder';
            container.appendChild(placeholder);
          }

          const gap = 12;
          const curContainerRect = container.getBoundingClientRect();
          const colWidth = (curContainerRect.width - 11 * gap) / 12;
          const colPitch = colWidth + gap;
          const rowPitch = 40 + gap;

          const ghostW = Math.round(colSpan * colPitch - gap);
          const ghostH = Math.round(rowSpan * rowPitch - gap);

          if (ghost) {
            ghost.style.width = ghostW + 'px';
            ghost.style.height = ghostH + 'px';
            ghost.style.left = (e.clientX - 100) + 'px';
            ghost.style.top = (e.clientY - 40) + 'px';
            ghost.style.display = 'flex';
            ghost.classList.remove('ghost-scaling-up');
            void ghost.offsetWidth;
            ghost.classList.add('ghost-scaling-up');
            if (badge) badge.textContent = 'Módulo: ' + (def.name || widgetId);
          }

          let targetCol = 1;
          let targetRow = 1;
          let isHoveringSidebar = false;
          let currentPointerX = e.clientX;
          let currentPointerY = e.clientY;

          const updateMiniDragPos = (me) => {
            if (me) {
              currentPointerX = me.clientX;
              currentPointerY = me.clientY;
            }
            const curX = currentPointerX;
            const curY = currentPointerY;

            // Detección de panel lateral
            const sidebarEl = document.getElementById('workspaceSidebar');
            const sidebarRect = (sidebarEl && !sidebarEl.classList.contains('hidden')) ? sidebarEl.getBoundingClientRect() : null;
            isHoveringSidebar = !!(sidebarRect && (
              curX >= sidebarRect.left && curX <= sidebarRect.right &&
              curY >= sidebarRect.top && curY <= sidebarRect.bottom
            ));

            if (isHoveringSidebar) {
              if (ghost) {
                ghost.style.left = (sidebarRect.left + 8) + 'px';
                ghost.style.top = Math.max(sidebarRect.top + 45, curY - 25) + 'px';
                ghost.style.width = (sidebarRect.width - 16) + 'px';
                ghost.style.height = '60px';
              }
              if (placeholder) placeholder.style.display = 'none';
              if (badge) badge.textContent = (def.name || widgetId) + ' → Soltar en Panel Lateral';
              return;
            }

            const cRect = container.getBoundingClientRect();
            const relX = curX - (ghostW / 2) - cRect.left;
            const relY = curY - 30 - cRect.top;

            let c = Math.round(relX / colPitch) + 1;
            let r = Math.round(relY / rowPitch) + 1;

            c = Math.max(1, Math.min(13 - colSpan, c));
            r = Math.max(1, r);

            targetCol = c;
            targetRow = r;

            const snapLeft = cRect.left + (c - 1) * colPitch;
            const snapTop = cRect.top + (r - 1) * rowPitch;

            if (ghost) {
              ghost.style.left = snapLeft + 'px';
              ghost.style.top = snapTop + 'px';
              ghost.style.width = ghostW + 'px';
              ghost.style.height = ghostH + 'px';
            }
            if (placeholder) {
              placeholder.style.gridColumn = targetCol + ' / span ' + colSpan;
              placeholder.style.gridRow = targetRow + ' / span ' + rowSpan;
              placeholder.style.display = 'block';
            }
            if (badge) {
              badge.textContent = (def.name || widgetId) + ' → Col ' + targetCol + ' · Fila ' + targetRow;
            }
            const curLayout = this.getGridLayout(tabKey);
            if (curLayout && curLayout[widgetId]) {
              this.previewNeighborDisplacement(curLayout, widgetId, targetCol, targetRow, colSpan, rowSpan);
            }
          };

          const stopAutoScroll = this.startAutoScrollLoop(
            () => currentPointerY,
            () => { updateMiniDragPos(null); }
          );

          const onPointerMove = (me) => updateMiniDragPos(me);

          const cleanupMini = () => {
            stopAutoScroll();
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('blur', onCancel);
            this.cleanupDragArtifacts();
          };

          const onCancel = () => {
            cleanupMini();
          };

          const onPointerUp = () => {
            cleanupMini();

            this.recordUndo('Añadir módulo');
            if (isHoveringSidebar) {
              this.moveCardToSidebar(widgetId);
              return;
            }

            this.addInactiveWidgetToGrid(widgetId, targetCol, targetRow, colSpan, rowSpan);
          };

          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('blur', onCancel);
        },

        sendWidgetToDock(widgetId) {
          return this.addWidgetToDock(widgetId);
        },

        addWidgetToDock(widgetId) {
          if (!window.WorkspacesManager) return;
          const ws = window.WorkspacesManager.getActiveWorkspace();
          if (!ws) return;
          this.recordUndo('Añadir al Dock');
          if (!ws.dockWidgets) ws.dockWidgets = [];
          if (!ws.dockWidgets.includes(widgetId)) {
            ws.dockWidgets.push(widgetId);
          }
          if (!state.globalDock) state.globalDock = { widgets: [] };
          if (!Array.isArray(state.globalDock.widgets)) state.globalDock.widgets = [];
          if (!state.globalDock.widgets.includes(widgetId)) {
            state.globalDock.widgets.push(widgetId);
          }
          
          this.renderDockWidgets();
          this.renderWidgetsDrawer();
          this.persistLayoutIfNotEditing();
          this.safeToast('Módulo añadido al Dock como acceso rápido.', 'emerald');
        },

        removeWidgetFromDock(widgetId) {
          if (!window.WorkspacesManager) return;
          const ws = window.WorkspacesManager.getActiveWorkspace();
          this.recordUndo('Quitar del Dock');
          if (ws && ws.dockWidgets) {
            ws.dockWidgets = ws.dockWidgets.filter(x => x !== widgetId);
          }
          if (state.globalDock && Array.isArray(state.globalDock.widgets)) {
            state.globalDock.widgets = state.globalDock.widgets.filter(x => x !== widgetId);
          }
          if (window.WidgetsRegistry) {
            window.WidgetsRegistry.parkWidget(widgetId);
          }
          this.renderDockWidgets();
          this.renderWidgetsDrawer();
          this.persistLayoutIfNotEditing();
          this.safeToast('Módulo quitado del Dock.', 'info');
        },

        renderDockWidgets() {
          const ws = (window.WorkspacesManager) ? window.WorkspacesManager.getActiveWorkspace() : null;
          let dockList = (ws && Array.isArray(ws.dockWidgets)) ? [...ws.dockWidgets] : [];
          if (state.globalDock && Array.isArray(state.globalDock.widgets)) {
            state.globalDock.widgets.forEach(id => {
              if (!id.startsWith('dock') && !dockList.includes(id)) {
                dockList.push(id);
              }
            });
          }
          let container = document.getElementById('dockCustomPills');
          if (!container) {
            const pillsWrap = document.querySelector('#floatingDock > div');
            if (pillsWrap) {
              container = document.createElement('div');
              container.id = 'dockCustomPills';
              container.className = 'flex items-center gap-1.5 sm:gap-2 shrink-0';
              pillsWrap.appendChild(container);
            }
          }
          if (!container) return;
          container.innerHTML = '';

          const isEditMode = (state.ui && state.ui.isBoardEditMode);
          dockList.forEach(id => {
            const def = (window.WidgetsRegistry) ? window.WidgetsRegistry.getWidgetDef(id) : { name: id, iconSvg: '' };
            const pill = document.createElement('div');
            pill.className = 'dock-glass border px-2.5 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer relative shrink-0 whitespace-nowrap';
            pill.setAttribute('data-dock-pill-id', id);
            pill.innerHTML = `
              <span class="text-theme-main shrink-0">${def.iconSvg || ''}</span>
              <span class="text-[11px] whitespace-nowrap">${def.shortName || def.name}</span>
              ${isEditMode ? `<button type="button" onclick="event.stopPropagation(); app.removeWidgetFromDock('${id}')" class="w-4 h-4 rounded-full bg-theme-negative-soft text-theme-negative hover:bg-theme-negative hover:text-white flex items-center justify-center text-[10px] ml-1">✕</button>` : ''}
            `;
            pill.onclick = () => {
              this.toggleDockCustomWindow(id);
            };
            container.appendChild(pill);
          });
          if (typeof app !== 'undefined' && typeof app.syncDockActivePills === 'function') {
            app.syncDockActivePills();
          }
        },

        toggleDockCustomWindow(widgetId) {
          const sidebar = document.getElementById('dockRightSidebar');
          const isVisible = sidebar && !sidebar.classList.contains('hidden');
          if (isVisible && typeof app !== 'undefined' && app.activeDockTool === widgetId) {
            if (app.closeDockSidebar) app.closeDockSidebar();
          } else {
            if (typeof app !== 'undefined' && app.openDockSidebar) {
              app.openDockSidebar(widgetId);
            }
          }
        },

        toggleWidgetPin(cardId) {
          if (window.WorkspacesManager) {
            window.WorkspacesManager.toggleWidgetPin(cardId);
            this.applyGridLayout();
            if (state.ui && state.ui.isBoardEditMode) {
              this.renderBoardEditHandles();
            }
            this.safeToast('Estado de fijado actualizado para este cuadro.', 'emerald');
          }
        },

        toggleCompactMode(cardId) {
          return this.toggleCardCompact(cardId);
        },

        toggleCardCompact(cardId) {
          const el = document.getElementById(cardId);
          if (window.PolymorphicCards) {
            this.recordUndo('Modo compacto');
            const isComp = window.PolymorphicCards.toggleCompactMode(cardId, undefined, { skipLayout: true });
            if (el) {
              if (isComp) el.classList.add('card-mode-compact');
              else el.classList.remove('card-mode-compact');
            }
            // Sincronizar instancias clonadas en la barra lateral o dock
            const clones = document.querySelectorAll(`[data-is-clone="true"][data-widget-id="${cardId}"], #sidebar-${cardId}, #dock-${cardId}`);
            clones.forEach(c => {
              if (isComp) c.classList.add('card-mode-compact');
              else c.classList.remove('card-mode-compact');
            });
            if (cardId === 'todayFocusContainer') {
              if (typeof window.renderDailyHabits === 'function') window.renderDailyHabits();
              else if (typeof app !== 'undefined' && typeof app.renderDailyHabits === 'function') app.renderDailyHabits();
              if (typeof app !== 'undefined' && typeof app.updateTodayDensityTier === 'function') app.updateTodayDensityTier();
              if (typeof app !== 'undefined' && typeof app.syncHabitsCompoundLayout === 'function') app.syncHabitsCompoundLayout();
              if (typeof app !== 'undefined' && typeof app.syncTodayFocusCompactButton === 'function') app.syncTodayFocusCompactButton();
            } else if (typeof this.refreshPolymorphicCardContent === 'function') {
              this.refreshPolymorphicCardContent(cardId);
            }
            const isEdit = (typeof this.isBoardEditMode === 'function') ? this.isBoardEditMode() : false;
            const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
            if (ws && ws.grid && ws.grid[cardId] && el) {
              const cfg = ws.grid[cardId];
              cfg.compact = isComp;
              const newRows = Math.max(2, this.measureNaturalRows(el));
              cfg.minRows = newRows;
              cfg.rowSpan = newRows;
              cfg.manualRows = null;
            }
            this.compactGrid();
            this.applyGridLayout();
            if (isEdit) {
              this.renderBoardEditHandles();
            }
            this.safeToast(isComp ? 'Modo Compacto activado: micro-cuadrícula acoplada.' : 'Modo Normal restaurado.', 'emerald');
            this.persistLayoutIfNotEditing();
            return isComp;
          }
          return false;
        },

        sendWidgetToDrawer(cardId) {
          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          this.recordUndo('Inactivar módulo');
          const layout = this.getGridLayout();
          let cardName = cardId;
          const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(cardId) : null;
          if (def) cardName = def.name;

          if (layout && layout[cardId]) {
            delete layout[cardId];
          }
          if (ws && ws.grid && ws.grid[cardId]) {
            delete ws.grid[cardId];
          }
          if (state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) {
            state.globalSidebar.widgets = state.globalSidebar.widgets.filter(id => id !== cardId);
          }
          if (ws && Array.isArray(ws.dockWidgets)) {
            ws.dockWidgets = ws.dockWidgets.filter(id => id !== cardId);
          }
          if (state.globalDock && Array.isArray(state.globalDock.widgets)) {
            state.globalDock.widgets = state.globalDock.widgets.filter(id => id !== cardId);
          }

          // Eliminar posibles clones en barra lateral o dock
          const sidebarClone = document.getElementById('sidebar-' + cardId) || document.getElementById('sidebar-clone-' + cardId);
          if (sidebarClone) sidebarClone.remove();
          const dockClone = document.getElementById('dock-' + cardId) || document.getElementById('dock-clone-' + cardId);
          if (dockClone) dockClone.remove();

          if (window.WidgetsRegistry) {
            window.WidgetsRegistry.parkWidget(cardId);
          }

          if (window.WorkspacesManager) {
            window.WorkspacesManager.mountActiveWorkspace();
          }

          this.compactGrid(ws ? ws.grid : null, false);
          this.applyGridLayout();
          this.renderBoardEditHandles();
          this.renderWidgetsDrawer();
          this.renderDockWidgets();
          this.persistLayoutIfNotEditing();
          this.safeToast('Módulo "' + cardName + '" retirado del tablero.', 'indigo');
        },
        addInactiveWidgetToGrid(widgetId, customCol, customRow, customColSpan, customRowSpan) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          if (!layout || !window.WidgetsRegistry) return;

          const def = window.WidgetsRegistry.getWidgetDef(widgetId);
          if (!def) return;

          this.recordUndo('Añadir módulo a cuadrícula');

          const maxRow = Object.values(layout).reduce((max, c) => Math.max(max, (c.row || 1) + (c.rowSpan || 2)), 1);
          const cCol = (customCol !== undefined && customCol !== null) ? customCol : 1;
          const cRow = (customRow !== undefined && customRow !== null) ? customRow : maxRow;
          const cSpan = customColSpan || def.defaultColSpan || 6;
          const rSpan = customRowSpan || def.idealRows || def.minRows || 6;

          layout[widgetId] = {
            col: cCol,
            colSpan: cSpan,
            row: cRow,
            minRows: def.minRows || 4,
            rowSpan: rSpan,
            manualRows: null,
            isPinned: false,
            compact: false,
            name: def.name
          };

          const ws = (window.WorkspacesManager) ? window.WorkspacesManager.getActiveWorkspace() : null;
          const gridContainer = document.getElementById('workspaceGrid') || document.getElementById('tab1MainGrid');
          if (gridContainer && window.WidgetsRegistry) {
            window.WidgetsRegistry.mountWidget(widgetId, gridContainer);
            if (typeof app !== 'undefined') {
              if (widgetId === 'biometricsCheckinCard' && typeof app.renderBiometricsCheckinCard === 'function') app.renderBiometricsCheckinCard();
              if (widgetId === 'todayTimelineCard' && typeof app.renderTodayTimelineCard === 'function') app.renderTodayTimelineCard();
              if (widgetId === 'focusHistoryCard' && typeof app.renderFocusHistoryCard === 'function') app.renderFocusHistoryCard();
              if (widgetId === 'financeCashflowCard' && typeof app.renderFinanceCashflowCard === 'function') app.renderFinanceCashflowCard();
              if (widgetId === 'tab3FinanceAnalysisCard' && typeof app.renderFinanceAnalysisPanel === 'function') app.renderFinanceAnalysisPanel();
            }
            // Si el cuadro también está configurado en el panel lateral, mantener una instancia clonada viva en el panel
            if (state.globalSidebar && Array.isArray(state.globalSidebar.widgets) && state.globalSidebar.widgets.includes(widgetId)) {
              const sidebarContainer = document.getElementById('sidebarWidgetsContainer');
              if (sidebarContainer && window.WidgetsRegistry.mountWidgetClone) {
                window.WidgetsRegistry.mountWidgetClone(widgetId, sidebarContainer, 'sidebar');
              }
            }
          }

          this.resolveGridCollisions(tabKey, widgetId);
          this.compactGrid(tabKey);
          this.applyGridLayout(tabKey);
          this.renderBoardEditHandles(tabKey);
          this.renderWidgetsDrawer();
          this.renderDockWidgets();
          this.persistLayoutIfNotEditing();
          this.showToast('Cuadro "' + def.name + '" añadido al tablero.', 'emerald');
        },
        resetCardManualHeight(cardId) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          if (!layout[cardId]) return;
          const cfg = layout[cardId];
          cfg.manualRows = null;
          const el = document.getElementById(cardId);
          if (el) {
            const natural = this.measureNaturalRows(el);
            if (natural > 0) {
              cfg.minRows = natural;
              cfg.rowSpan = natural;
            }
          }
          this.compactGrid(tabKey);
          this.applyGridLayout(tabKey);
          this.renderBoardEditHandles(tabKey);
          this.persistLayoutIfNotEditing();
          this.safeToast('Tarjeta auto-ceñida a su contenido.', 'emerald');
        },

        // REGLA "A MÁS ANCHO, MENOS ALTO": AL CAMBIAR COLSPAN, RECALCULA MINROWS AUTOMÁTICAMENTE
        adjustCardSpan(cardId, delta) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout[cardId];
          const el = document.getElementById(cardId);
          if (!cfg || !el) return;

          const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(cardId) : null;
          const minColSpan = (def && def.minColSpan) || cfg.minColSpan || 3;
          const newSpan = cfg.colSpan + delta;
          if (newSpan >= minColSpan && cfg.col + newSpan - 1 <= 12) {
            this.recordUndo('Ajustar tamaño de tarjeta');
            cfg.colSpan = newSpan;
            cfg.manualColSpan = newSpan < 12;
            cfg.manualRows = null; // Resetear altura manual para que se ciña a la nueva anchura

            // Aplicar nuevo gridColumn síncronamente para que los hijos hagan reflow
            el.style.gridColumn = cfg.col + ' / span ' + newSpan;
            cfg.minRows = this.measureNaturalRows(el);
            cfg.rowSpan = cfg.minRows;

            this.resolveGridCollisions(tabKey, cardId);
            this.applyGridLayout(tabKey);
            this.renderBoardEditHandles(tabKey);
            this.persistLayoutIfNotEditing();
          }
        },

        adjustCardCol(cardId, delta) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout[cardId];
          if (!cfg) return;
          const newCol = cfg.col + delta;
          if (newCol >= 1 && newCol + cfg.colSpan - 1 <= 12) {
            this.recordUndo('Mover tarjeta');
            cfg.col = newCol;
            this.resolveGridCollisions(tabKey, cardId);
            this.applyGridLayout(tabKey);
            this.renderBoardEditHandles(tabKey);
            this.persistLayoutIfNotEditing();
          }
        },

        adjustCardRow(cardId, delta) {
          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout[cardId];
          if (!cfg) return;
          const newRow = cfg.row + delta;
          if (newRow >= 1) {
            cfg.row = newRow;
            this.resolveGridCollisions(tabKey, cardId);
            this.applyGridLayout(tabKey);
            this.renderBoardEditHandles(tabKey);
            this.persistLayoutIfNotEditing();
          }
        },

        // ARRASTRE TÁCTIL REAL EN MÓVIL Y TABLETA (< 1024px) SIN BLOQUEAR EL SCROLL NATIVO
        startMobileTouchDrag(e, cardId) {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();

          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          const el = document.getElementById(cardId);
          if (!el || !layout) return;

          const layoutIds = Object.keys(layout);
          const savedMobOrder = (ws && Array.isArray(ws.mobileOrder)) ? ws.mobileOrder.filter(id => layout[id]) : [];
          const sortedFallback = layoutIds
            .filter(id => !savedMobOrder.includes(id))
            .sort((a, b) => ((layout[a].row || 1) - (layout[b].row || 1)) || ((layout[a].col || 1) - (layout[b].col || 1)));
          const currentOrder = [...savedMobOrder, ...sortedFallback];
          if (!currentOrder.includes(cardId)) return;

          this._isDraggingOrResizing = true;
          const rect = el.getBoundingClientRect();
          const grabOffsetY = e.clientY - rect.top;
          const grabOffsetX = e.clientX - rect.left;

          el.classList.add('mobile-touch-dragging');
          const ghost = document.getElementById('boardGridDragGhost');
          const badge = document.getElementById('boardGridGhostBadge');
          const cfg = layout[cardId] || { name: cardId };
          if (ghost) {
            ghost.style.width = rect.width + 'px';
            ghost.style.height = Math.min(rect.height, 140) + 'px';
            ghost.style.left = rect.left + 'px';
            ghost.style.top = rect.top + 'px';
            ghost.style.display = 'flex';
            if (badge) badge.textContent = 'Reordenando: ' + (cfg.name || cardId);
          }

          let targetId = cardId;
          let autoScrollRaf = null;
          let lastClientY = e.clientY;
          let lastClientX = e.clientX;

          const updateTarget = (cx, cy) => {
            lastClientX = cx;
            lastClientY = cy;
            if (ghost) {
              ghost.style.left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, cx - grabOffsetX)) + 'px';
              ghost.style.top = Math.max(8, Math.min(window.innerHeight - 80, cy - Math.min(grabOffsetY, 40))) + 'px';
            }

            let bestId = cardId;
            let bestDist = Infinity;
            currentOrder.forEach(sibId => {
              const sibEl = document.getElementById(sibId);
              if (!sibEl) return;
              sibEl.classList.remove('mobile-drop-target');
              const r = sibEl.getBoundingClientRect();
              const midX = r.left + r.width / 2;
              const midY = r.top + r.height / 2;
              const dist = Math.hypot(cx - midX, (cy - midY) * 1.4);
              if (dist < bestDist) {
                bestDist = dist;
                bestId = sibId;
              }
            });
            targetId = bestId;
            if (targetId !== cardId) {
              const tEl = document.getElementById(targetId);
              if (tEl) tEl.classList.add('mobile-drop-target');
            }
          };

          const tickAutoScroll = () => {
            if (!this._isDraggingOrResizing) return;
            const edge = 72;
            if (lastClientY < edge) {
              window.scrollBy(0, -Math.max(4, Math.round((edge - lastClientY) / 5)));
            } else if (lastClientY > window.innerHeight - edge) {
              window.scrollBy(0, Math.max(4, Math.round((lastClientY - (window.innerHeight - edge)) / 5)));
            }
            autoScrollRaf = requestAnimationFrame(tickAutoScroll);
          };
          autoScrollRaf = requestAnimationFrame(tickAutoScroll);

          const onPointerMove = (mv) => {
            mv.preventDefault();
            updateTarget(mv.clientX, mv.clientY);
          };

          const finishDrag = () => {
            this._isDraggingOrResizing = false;
            if (autoScrollRaf) cancelAnimationFrame(autoScrollRaf);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', finishDrag);
            window.removeEventListener('pointercancel', finishDrag);

            el.classList.remove('mobile-touch-dragging');
            currentOrder.forEach(id => {
              const sEl = document.getElementById(id);
              if (sEl) sEl.classList.remove('mobile-drop-target');
            });
            if (ghost) ghost.style.display = 'none';

            if (targetId && targetId !== cardId && ws) {
              const fromIdx = currentOrder.indexOf(cardId);
              const toIdx = currentOrder.indexOf(targetId);
              if (fromIdx !== -1 && toIdx !== -1) {
                const nextOrder = currentOrder.slice();
                const [moved] = nextOrder.splice(fromIdx, 1);
                nextOrder.splice(toIdx, 0, moved);
                ws.mobileOrder = nextOrder;
                this.applyGridLayout(tabKey);
                this.renderBoardEditHandles(tabKey);
                this.persistLayoutIfNotEditing();
                this.safeToast('Orden táctil actualizado.', 'info');
              }
            }
          };

          window.addEventListener('pointermove', onPointerMove, { passive: false });
          window.addEventListener('pointerup', finishDrag);
          window.addEventListener('pointercancel', finishDrag);
        },

        // ARRASTRE FLUIDO ENTRE CUADRÍCULA Y PANEL LATERAL (.grid-drop-placeholder)
        startCardDrag(e, cardId) {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();

          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout[cardId] || { col: 1, colSpan: 12, row: 1, rowSpan: 6, name: cardId };
          const el = document.getElementById(cardId);
          if (!el) return;

          const ws = window.WorkspacesManager ? window.WorkspacesManager.getActiveWorkspace() : null;
          const isFromSidebar = state.globalSidebar && Array.isArray(state.globalSidebar.widgets) && state.globalSidebar.widgets.includes(cardId);

          const container = document.getElementById('tab1MainGrid') || el.parentElement || el;
          const cardRect = el.getBoundingClientRect();

          // Offset exacto del cursor respecto a la esquina superior izquierda de la tarjeta
          const grabOffsetX = e.clientX - cardRect.left;
          const grabOffsetY = e.clientY - cardRect.top;

          const gap = 12;

          const ghost = document.getElementById('boardGridDragGhost');
          const badge = document.getElementById('boardGridGhostBadge');
          let placeholder = document.getElementById('gridDropPlaceholder');
          if (!placeholder && container) {
            placeholder = document.createElement('div');
            placeholder.id = 'gridDropPlaceholder';
            placeholder.className = 'grid-drop-placeholder';
            container.appendChild(placeholder);
          }

          if (ghost) {
            ghost.style.width = cardRect.width + 'px';
            ghost.style.height = cardRect.height + 'px';
            ghost.style.left = cardRect.left + 'px';
            ghost.style.top = cardRect.top + 'px';
            ghost.style.display = 'flex';
            if (badge) badge.textContent = 'Moviendo: ' + (cfg.name || cardId);
          }
          if (placeholder && !isFromSidebar) {
            placeholder.style.gridColumn = cfg.col + ' / span ' + cfg.colSpan;
            placeholder.style.gridRow = cfg.row + ' / span ' + cfg.rowSpan;
            placeholder.style.display = 'block';
          }
          el.style.opacity = '0.35';

          let targetCol = cfg.col || 1;
          let targetRow = cfg.row || 1;
          let lastMoveEvent = e;
          let currentPointerX = e.clientX;
          let currentPointerY = e.clientY;
          let isHoveringSidebar = false;
          let isHoveringDrawer = false;
          let isHoveringDock = false;

          const updateDragPosition = (moveEvent) => {
            if (moveEvent) {
              lastMoveEvent = moveEvent;
              currentPointerX = moveEvent.clientX;
              currentPointerY = moveEvent.clientY;
            }
            const evt = lastMoveEvent;
            if (!evt) return;

            const curX = currentPointerX;
            const curY = currentPointerY;

            // Detección de arrastre sobre el cajón de módulos inactivos (#widgetsDrawer)
            const drawerEl = document.getElementById('widgetsDrawer');
            const drawerRect = (drawerEl && drawerEl.classList.contains('drawer-open') && !drawerEl.classList.contains('hidden'))
              ? drawerEl.getBoundingClientRect()
              : null;
            isHoveringDrawer = !!(drawerRect && (
              curX >= drawerRect.left && curX <= drawerRect.right &&
              curY >= drawerRect.top && curY <= drawerRect.bottom
            ));

            if (isHoveringDrawer) {
              if (ghost) {
                ghost.style.left = (drawerRect.left + 16) + 'px';
                ghost.style.top = Math.max(drawerRect.top + 50, curY - 30) + 'px';
                ghost.style.width = (drawerRect.width - 32) + 'px';
                ghost.style.height = '64px';
              }
              if (placeholder) placeholder.style.display = 'none';
              if (badge) badge.textContent = (cfg.name || cardId) + ' → Soltar para Inactivar y Guardar en Cajón';
              drawerEl.classList.add('drawer-drop-highlight');
              return;
            } else if (drawerEl) {
              drawerEl.classList.remove('drawer-drop-highlight');
            }

            // Auto-apertura si se arrastra sobre la pestaña flotante izquierda (pull-tab)
            const pullTabEl = document.getElementById('sidebarPullTab');
            if (pullTabEl && pullTabEl.offsetParent !== null) {
              const ptRect = pullTabEl.getBoundingClientRect();
              if (curX >= ptRect.left && curX <= ptRect.right && curY >= ptRect.top && curY <= ptRect.bottom) {
                if (typeof app !== 'undefined' && app.toggleSidebar) {
                  app.toggleSidebar(true);
                }
              }
            }

            // Detección de arrastre sobre el panel lateral (sidebar)
            const sidebarEl = document.getElementById('workspaceSidebar');
            const sidebarRect = (sidebarEl && !sidebarEl.classList.contains('hidden') && !sidebarEl.classList.contains('collapsed')) ? sidebarEl.getBoundingClientRect() : null;
            isHoveringSidebar = !!(sidebarRect && (
              curX >= sidebarRect.left && curX <= sidebarRect.right &&
              curY >= sidebarRect.top && curY <= sidebarRect.bottom
            ));

            if (isHoveringSidebar) {
              if (ghost) {
                ghost.style.left = (sidebarRect.left + 8) + 'px';
                ghost.style.top = Math.max(sidebarRect.top + 45, curY - 25) + 'px';
                ghost.style.width = (sidebarRect.width - 16) + 'px';
                ghost.style.height = '60px';
              }
              if (placeholder) placeholder.style.display = 'none';
              if (badge) badge.textContent = (cfg.name || cardId) + ' → Soltar en Panel Lateral';
              return;
            }

            // Detección de arrastre sobre el Dock inferior (#floatingDock)
            const dockEl = document.getElementById('floatingDock');
            const dockRect = (dockEl && dockEl.offsetParent !== null && !dockEl.classList.contains('hidden'))
              ? dockEl.getBoundingClientRect()
              : null;
            isHoveringDock = !!(dockRect && (
              curX >= dockRect.left - 20 && curX <= dockRect.right + 20 &&
              curY >= dockRect.top - 30 && curY <= dockRect.bottom + 30
            ));

            if (isHoveringDock) {
              if (ghost) {
                ghost.style.left = dockRect.left + 'px';
                ghost.style.top = (dockRect.top - 10) + 'px';
                ghost.style.width = dockRect.width + 'px';
                ghost.style.height = '48px';
              }
              if (placeholder) placeholder.style.display = 'none';
              if (badge) badge.textContent = (cfg.name || cardId) + ' → Soltar en el Dock inferior';
              dockEl.classList.add('dock-drop-highlight');
              return;
            } else if (dockEl) {
              dockEl.classList.remove('dock-drop-highlight');
            }

            // Medición DINÁMICA en vivo de la posición del contenedor en el viewport actual (inmune a scroll)
            const curContainerRect = container.getBoundingClientRect ? container.getBoundingClientRect() : el.getBoundingClientRect();
            const colWidth = (curContainerRect.width - 11 * gap) / 12;
            const colPitch = colWidth + gap;
            const rowPitch = 40 + gap; // 52px

            // Coordenadas exactas relativas al contenedor en tiempo real
            const cardLeft = curX - grabOffsetX;
            const cardTop = curY - grabOffsetY;
            const relX = cardLeft - curContainerRect.left;
            const relY = cardTop - curContainerRect.top;

            const effectiveColSpan = cfg.colSpan || 12;
            let c = Math.round(relX / colPitch) + 1;
            let r = Math.round(relY / rowPitch) + 1;

            c = Math.max(1, Math.min(13 - effectiveColSpan, c));
            r = Math.max(1, r);

            targetCol = c;
            targetRow = r;

            // Recuadro fantasma y placeholder imantados exactamente a la misma celda física
            const snapLeft = curContainerRect.left + (c - 1) * colPitch;
            const snapTop = curContainerRect.top + (r - 1) * rowPitch;
            const snapWidth = effectiveColSpan * colPitch - gap;
            const snapHeight = ((cfg.rowSpan || 4) * rowPitch) - gap;

            if (ghost) {
              ghost.style.left = snapLeft + 'px';
              ghost.style.top = snapTop + 'px';
              ghost.style.width = snapWidth + 'px';
              ghost.style.height = snapHeight + 'px';
            }
            if (placeholder) {
              placeholder.style.gridColumn = targetCol + ' / span ' + effectiveColSpan;
              placeholder.style.gridRow = targetRow + ' / span ' + (cfg.rowSpan || 4);
              placeholder.style.display = 'block';
            }

            if (badge) {
              badge.textContent = (cfg.name || cardId) + ' → Columna ' + targetCol + ' · Fila ' + targetRow;
            }

            if (!isFromSidebar) {
              this.previewNeighborDisplacement(layout, cardId, targetCol, targetRow, effectiveColSpan, cfg.rowSpan || 4);
            }
          };

          const stopAutoScroll = this.startAutoScrollLoop(
            () => currentPointerY,
            () => { updateDragPosition(null); }
          );

          const onPointerMove = (moveEvent) => {
            updateDragPosition(moveEvent);
          };

          const onScroll = () => {
            updateDragPosition(lastMoveEvent);
          };

          const cleanupDrag = () => {
            this._isDraggingOrResizing = false;
            stopAutoScroll();
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('blur', onCancel);
            this.cleanupDragArtifacts();
          };

          this._isDraggingOrResizing = true;

          const onCancel = () => {
            cleanupDrag();
          };

          const onPointerUp = () => {
            cleanupDrag();

            if (isHoveringDrawer || isHoveringSidebar || isHoveringDock || isFromSidebar || targetCol !== cfg.col || targetRow !== cfg.row) {
              this.recordUndo('Mover cuadro');
            }

            if (isHoveringDrawer) {
              this.sendWidgetToDrawer(cardId);
              return;
            }

            if (isHoveringSidebar) {
              this.moveCardToSidebar(cardId);
              return;
            }

            if (isHoveringDock) {
              this.sendWidgetToDock(cardId);
              return;
            }

            if (isFromSidebar) {
              this.moveCardFromSidebarToGrid(cardId);
              const curLayout = this.getGridLayout(tabKey);
              if (curLayout && curLayout[cardId]) {
                curLayout[cardId].col = targetCol;
                curLayout[cardId].row = targetRow;
              }
            } else {
              cfg.col = targetCol;
              cfg.row = targetRow;
            }

            // Resolver colisiones 2D en cascada y autocompactar verticalmente sin dejar huecos superiores
            this.resolveGridCollisions(tabKey, cardId);
            const postDropLayout = this.getGridLayout(tabKey);
            if (postDropLayout) {
              this.packLayoutVertically(postDropLayout);
            }
            this.applyGridLayout(tabKey);
            this.renderBoardEditHandles(tabKey);
            this.persistLayoutIfNotEditing();
          };

          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerUp);
          window.addEventListener('pointercancel', onCancel);
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('blur', onCancel);
        },

        // REDIMENSIÓN MANUAL DIRECTA EN LOS 4 BORDES Y ESQUINAS (TOP, BOTTOM, LEFT, RIGHT)
        startCardResize(e, cardId, direction) {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();

          const tabKey = 'tab' + (state.activeTab || 1);
          const layout = this.getGridLayout(tabKey);
          const cfg = layout[cardId];
          const el = document.getElementById(cardId);
          if (!cfg || !el) return;

          const container = document.getElementById('tab1MainGrid') || el.parentElement || el;
          const cardRect = el.getBoundingClientRect();

          // Puntos iniciales absolutos inmunes al scroll
          const startX = e.clientX + window.scrollX;
          const startY = e.clientY + window.scrollY;

          const origCol = cfg.col;
          const origColSpan = cfg.colSpan;
          const origRow = cfg.row;
          const origRowSpan = cfg.rowSpan || 2;

          // Medir altura mínima y tamaño óptimo recomendados
          let liveMinRows = this.measureNaturalRows(el);
          cfg.minRows = liveMinRows;
          const liveIdealRows = (window.PolymorphicCards && typeof window.PolymorphicCards.computeIdealRows === 'function')
            ? window.PolymorphicCards.computeIdealRows(el)
            : liveMinRows;

          const gap = 12;

          const ghost = document.getElementById('boardGridDragGhost');
          const badge = document.getElementById('boardGridGhostBadge');
          let placeholder = document.getElementById('gridDropPlaceholder');
          if (!placeholder && container) {
            placeholder = document.createElement('div');
            placeholder.id = 'gridDropPlaceholder';
            placeholder.className = 'grid-drop-placeholder';
            container.appendChild(placeholder);
          }

          if (ghost) {
            ghost.style.left = cardRect.left + 'px';
            ghost.style.top = cardRect.top + 'px';
            ghost.style.width = cardRect.width + 'px';
            ghost.style.height = cardRect.height + 'px';
            ghost.style.display = 'flex';
          }
          if (placeholder) {
            placeholder.style.gridColumn = cfg.col + ' / span ' + cfg.colSpan;
            placeholder.style.gridRow = cfg.row + ' / span ' + cfg.rowSpan;
            placeholder.style.display = 'block';
          }
          el.style.opacity = '0.35';

          let finalCol = origCol;
          let finalColSpan = origColSpan;
          let finalRow = origRow;
          let finalRowSpan = origRowSpan;
          let lastResizeEvent = e;
          let currentPointerX = e.clientX;
          let currentPointerY = e.clientY;

          const isLeft = direction.includes('l') || direction.includes('w');
          const isRight = direction.includes('r') || direction.includes('e');
          const isTop = direction.includes('t') || direction.includes('n');
          const isBottom = direction.includes('b') || direction.includes('s');

          const updateResizePosition = (moveEvent) => {
            if (moveEvent) {
              lastResizeEvent = moveEvent;
              currentPointerX = moveEvent.clientX;
              currentPointerY = moveEvent.clientY;
            }
            const evt = lastResizeEvent;
            if (!evt) return;

            // Medición DINÁMICA en vivo del contenedor
            const curContainerRect = container.getBoundingClientRect ? container.getBoundingClientRect() : el.getBoundingClientRect();
            const colWidth = (curContainerRect.width - 11 * gap) / 12;
            const colPitch = colWidth + gap;
            const rowPitch = 40 + gap; // 52px

            const curPageX = currentPointerX + window.scrollX;
            const curPageY = currentPointerY + window.scrollY;
            const dx = curPageX - startX;
            const dy = curPageY - startY;

            const deltaCols = Math.round(dx / colPitch);
            const deltaRows = Math.round(dy / rowPitch);

            let c = origCol;
            let cSpan = origColSpan;
            let r = origRow;
            let rSpan = origRowSpan;

            const def = window.WidgetsRegistry ? window.WidgetsRegistry.getWidgetDef(cardId) : null;
            const minColSpan = (def && def.minColSpan) || cfg.minColSpan || 3;

            const isTabletResize = (this.getBoardLayoutMode() === 'tablet');
            if (isLeft) {
              const origRight = isTabletResize ? 13 : (origCol + origColSpan);
              const rawSpan = Math.max(minColSpan, origColSpan - deltaCols);
              cSpan = Math.min(origRight - 1, this.snapColSpan(rawSpan, minColSpan));
              c = isTabletResize ? origCol : Math.max(1, origRight - cSpan);
            } else if (isRight) {
              const maxSpan = isTabletResize ? 12 : (13 - origCol);
              const rawSpan = Math.max(minColSpan, Math.min(maxSpan, origColSpan + deltaCols));
              cSpan = Math.min(maxSpan, this.snapColSpan(rawSpan, minColSpan));
            }

            let isScrollCompact = false;
            const minStructural = this.getMinStructuralRows(cardId);
            if (isLeft || isRight) {
              if (isTabletResize) {
                el.setAttribute('data-tablet-cols', String(this.mapColSpanToTabletCols(cSpan)));
              } else {
                el.style.gridColumn = c + ' / span ' + cSpan;
              }
              el.setAttribute('data-cols', String(cSpan));
              liveMinRows = this.measureNaturalRows(el);
              cfg.minRows = liveMinRows;
              if (!isTop && !isBottom) {
                rSpan = liveMinRows;
              } else {
                rSpan = Math.max(minStructural, rSpan);
              }
            }

            if (isTop) {
              const origBottom = origRow + origRowSpan;
              r = Math.max(1, Math.min(origBottom - minStructural, origRow + deltaRows));
              rSpan = origBottom - r;
              if (rSpan < liveMinRows) isScrollCompact = true;
            } else if (isBottom) {
              if ((origRowSpan + deltaRows) < liveMinRows && !cfg.compact && window.PolymorphicCards) {
                window.PolymorphicCards.toggleCompactMode(cardId, true);
                liveMinRows = this.measureNaturalRows(el);
                cfg.minRows = liveMinRows;
              }

              // Permitir encoger libremente hasta el mínimo estructural (activando scroll interno si baja del natural)
              let targetRows = Math.max(minStructural, origRowSpan + deltaRows);

              // Imán sutil hacia el ajuste natural del contenido (<= 6px)
              const currentHeight = cardRect.height + dy;
              const idealHeightPx = (liveIdealRows * 40) + ((liveIdealRows - 1) * 12);
              const naturalHeightPx = (liveMinRows * 40) + ((liveMinRows - 1) * 12);
              if (Math.abs(currentHeight - naturalHeightPx) <= 6) {
                targetRows = liveMinRows;
              } else if (Math.abs(currentHeight - idealHeightPx) <= 4) {
                targetRows = liveIdealRows;
              }
              rSpan = targetRows;
              if (rSpan < liveMinRows) isScrollCompact = true;
            }

            finalCol = c;
            finalColSpan = cSpan;
            finalRow = r;
            finalRowSpan = rSpan;

            const snapLeft = curContainerRect.left + (c - 1) * colPitch;
            const snapTop = curContainerRect.top + (r - 1) * rowPitch;
            const snapWidth = cSpan * colPitch - gap;
            const snapHeight = rSpan * rowPitch - gap;

            if (ghost) {
              ghost.style.left = snapLeft + 'px';
              ghost.style.top = snapTop + 'px';
              ghost.style.width = snapWidth + 'px';
              ghost.style.height = snapHeight + 'px';
            }
            if (placeholder) {
              placeholder.style.gridColumn = c + ' / span ' + cSpan;
              placeholder.style.gridRow = r + ' / span ' + rSpan;
            }

            const pct = Math.round((finalColSpan / 12) * 100);
            const isOptimal = (finalRowSpan === liveIdealRows);
            if (badge) {
              const optimalBadge = isOptimal ? '[Auto] ' : '';
              const compactNotice = isScrollCompact ? ' [Scroll interno]' : '';
              badge.textContent = (cfg.name || cardId) + ' → ' + optimalBadge + pct + '% (' + finalColSpan + '/12 cols) · ' + finalRowSpan + ' filas' + compactNotice;
              if (isScrollCompact) {
                badge.classList.add('badge-height-constrained');
              } else {
                badge.classList.remove('badge-height-constrained');
              }
            }

            const blindBadge = el.querySelector('.board-card-blind-box .blind-box-badge');
            if (blindBadge) {
              const blindSpan = blindBadge.querySelector('span');
              const compactNotice = isScrollCompact ? ' (Scroll interno)' : '';
              if (blindSpan) blindSpan.textContent = finalColSpan + '/12 col · ' + finalRowSpan + ' filas' + compactNotice;
              if (isScrollCompact) {
                blindBadge.classList.add('badge-height-constrained');
              } else {
                blindBadge.classList.remove('badge-height-constrained');
              }
            }

            this.previewNeighborDisplacement(layout, cardId, finalCol, finalRow, finalColSpan, finalRowSpan);
          };

          const stopAutoScroll = this.startAutoScrollLoop(
            () => currentPointerY,
            () => { updateResizePosition(null); }
          );

          const onPointerMove = (moveEvent) => {
            updateResizePosition(moveEvent);
          };

          const onScroll = () => {
            updateResizePosition(lastResizeEvent);
          };

          const cleanupResize = () => {
            this._isDraggingOrResizing = false;
            stopAutoScroll();
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onCancelResize);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('blur', onCancelResize);
            this.cleanupDragArtifacts();
          };

          this._isDraggingOrResizing = true;

          const onCancelResize = () => {
            cleanupResize();
            this.applyGridLayout(tabKey);
          };

          const onPointerUp = () => {
            cleanupResize();

            const prevColSpan = cfg.colSpan;
            const prevRowSpan = cfg.rowSpan;
            if (finalColSpan !== cfg.colSpan || finalRowSpan !== cfg.rowSpan || finalCol !== cfg.col || finalRow !== cfg.row) {
              this.recordUndo('Redimensionar cuadro');
            }

            cfg.col = finalCol;
            cfg.colSpan = finalColSpan;
            cfg.row = finalRow;
            cfg.rowSpan = finalRowSpan;
            el.setAttribute('data-cols', String(finalColSpan));

            this.syncReactiveCompactOnResize(cardId, cfg, el, {
              prevColSpan,
              prevRowSpan,
              finalColSpan,
              finalRowSpan,
              isVerticalResize: (isTop || isBottom),
              isHorizontalResize: (isLeft || isRight),
              liveMinRows
            });

            this.resolveGridCollisions(tabKey, cardId);
            this.compactGrid(tabKey);
            this.applyGridLayout(tabKey);
            this.refreshPolymorphicCardContent(cardId);
            this.renderBoardEditHandles(tabKey);
            this.persistLayoutIfNotEditing();
          };

          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerUp);
          window.addEventListener('pointercancel', onCancelResize);
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('blur', onCancelResize);
        },

        refreshPolymorphicCardContent(cardId = null) {
          if (typeof app === 'undefined' || !app) return;
          try {
            if (!cardId || cardId === 'biometricsCheckinCard') {
              if (typeof app.renderBiometricsCheckinCard === 'function') app.renderBiometricsCheckinCard();
            }
            if (!cardId || cardId === 'financeCashflowCard') {
              if (typeof app.renderFinanceCashflowCard === 'function') app.renderFinanceCashflowCard();
            }
            if (!cardId || cardId === 'tab3FinanceAnalysisCard') {
              if (typeof app.renderFinanceAnalysisPanel === 'function') app.renderFinanceAnalysisPanel();
            }
            if (!cardId || cardId === 'focusHistoryCard') {
              if (typeof app.renderFocusHistoryCard === 'function') app.renderFocusHistoryCard();
            }
            if (!cardId || cardId === 'todayTimelineCard') {
              if (typeof app.renderTodayTimelineCard === 'function') app.renderTodayTimelineCard();
            }
            if (!cardId || cardId === 'todayFocusContainer') {
              if (typeof app.syncHabitsCompoundLayout === 'function') app.syncHabitsCompoundLayout();
            }
          } catch (_) {}
        },

        syncReactiveCompactOnResize(cardId, cfg, el, opts = {}) {
          if (!cfg || !el) return;
          const prevColSpan = Number(opts.prevColSpan) || Number(cfg.colSpan) || 6;
          const finalColSpan = Number(opts.finalColSpan) || Number(cfg.colSpan) || 6;
          const finalRowSpan = Number(opts.finalRowSpan) || Number(cfg.rowSpan) || 4;
          const isVerticalResize = !!opts.isVerticalResize;
          const isHorizontalResize = !!opts.isHorizontalResize;
          const liveMinRows = Number(opts.liveMinRows) || Number(cfg.minRows) || 4;

          const wasCompact = !!(cfg.compact || cfg.autoCompactFromResize || el.classList.contains('card-mode-compact') || el.getAttribute('data-manual-compact') === 'true');

          if (isVerticalResize && finalRowSpan <= 2) {
            cfg.compact = true;
            cfg.autoCompactFromResize = true;
            cfg.manualRows = finalRowSpan;
            cfg.rowSpan = finalRowSpan;
            el.classList.add('card-mode-compact');
            this.refreshPolymorphicCardContent(cardId);
            return;
          }

          const stretchedAboveCompact =
            (isVerticalResize && finalRowSpan >= 3 && wasCompact) ||
            (isHorizontalResize && finalColSpan > prevColSpan && wasCompact);

          if (stretchedAboveCompact) {
            cfg.compact = false;
            cfg.autoCompactFromResize = false;
            cfg.manualRows = null;
            el.classList.remove('card-mode-compact');
            el.removeAttribute('data-manual-compact');
            el.setAttribute('data-cols', String(finalColSpan));
            if (window.PolymorphicCards && typeof window.PolymorphicCards.updateCardWidthTier === 'function') {
              window.PolymorphicCards.updateCardWidthTier(el);
            }
            this.refreshPolymorphicCardContent(cardId);
            const expandedMin = (typeof this.measureNaturalRows === 'function') ? this.measureNaturalRows(el) : liveMinRows;
            if (expandedMin > 0) cfg.minRows = expandedMin;
            if (isVerticalResize && finalRowSpan > expandedMin) {
              cfg.manualRows = finalRowSpan;
              cfg.rowSpan = finalRowSpan;
            } else {
              cfg.manualRows = null;
              cfg.rowSpan = Math.max(expandedMin || 4, finalRowSpan);
            }
            return;
          }

          if (isVerticalResize) {
            cfg.manualRows = (finalRowSpan === liveMinRows) ? null : finalRowSpan;
            cfg.rowSpan = finalRowSpan;
          } else {
            cfg.manualRows = null;
            cfg.rowSpan = finalRowSpan;
          }
        },

        // OBSERVADORES REACTIVOS AUTOMÁTICOS (ANCHO DE CONTENEDOR + MUTACIONES DOM INTERNAS)
        scheduleGridAutoFit() {
          if (this._isApplyingGridLayout || this._isDraggingOrResizing || this.isBoardEditMode()) return;
          if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
          if (this._autoFitDebounceTimer) clearTimeout(this._autoFitDebounceTimer);

          this._autoFitDebounceTimer = setTimeout(() => {
            this._autoFitDebounceTimer = null;
            if (this._autoFitRafId) return;
            this._autoFitRafId = requestAnimationFrame(() => {
              this._autoFitRafId = null;
              if (this._isApplyingGridLayout || this._isDraggingOrResizing || this.isBoardEditMode()) return;
              if (typeof window !== 'undefined' && window.innerWidth < 1024) return;

              const tabKey = 'tab' + (state.activeTab || 1);
              const layout = this.getGridLayout(tabKey);
              if (!layout) return;

              const savedY = window.scrollY;
              let needsRelayout = false;
              Object.keys(layout).forEach(id => {
                const el = document.getElementById(id);
                if (el && el.offsetParent !== null) {
                  const natural = this.measureNaturalRows(el);
                  if (natural > 0) {
                    const st = this.computeEffectiveRowState(id, layout[id], natural);
                    if (layout[id].minRows !== natural || layout[id].rowSpan !== st.rowSpan) {
                      layout[id].minRows = natural;
                      layout[id].rowSpan = st.rowSpan;
                      layout[id].manualRows = st.manualRows;
                      needsRelayout = true;
                    }
                  }
                }
              });

              if (needsRelayout) {
                this.applyGridLayout(tabKey);
                if (Math.abs(window.scrollY - savedY) > 1) {
                  window.scrollTo(window.scrollX, savedY);
                }
              }
            });
          }, 120);
        },

        initGridAutoObservers() {
          if (this._gridAutoObserver || this._gridMutationObserver) return;

          const gridEl = document.getElementById('workspaceGrid') || document.getElementById('tab1MainGrid');
          if (!gridEl) return;

          let lastWidth = gridEl.clientWidth || 0;
          if (typeof ResizeObserver !== 'undefined') {
            this._gridAutoObserver = new ResizeObserver((entries) => {
              if (this._isApplyingGridLayout || this._isDraggingOrResizing || this.isBoardEditMode()) return;
              const entry = entries && entries[0];
              const nextW = entry ? Math.round(entry.contentRect.width) : (gridEl.clientWidth || 0);
              if (Math.abs(nextW - lastWidth) >= 2) {
                lastWidth = nextW;
                if (window.PolymorphicCards && typeof window.PolymorphicCards.updateCardWidthTier === 'function') {
                  gridEl.querySelectorAll('.editorial-card').forEach(c => window.PolymorphicCards.updateCardWidthTier(c));
                }
                if (typeof app !== 'undefined' && typeof app.updateTodayDensityTier === 'function') {
                  try { app.updateTodayDensityTier(); } catch (_) {}
                }
                this.scheduleGridAutoFit();
              }
            });
            this._gridAutoObserver.observe(gridEl);
          }

          if (typeof MutationObserver !== 'undefined') {
            this._gridMutationObserver = new MutationObserver((mutations) => {
              if (this._isApplyingGridLayout || this._isDraggingOrResizing || this.isBoardEditMode()) return;
              const hasRelevantChange = mutations.some(m => {
                const t = m.target;
                if (t && t.classList && (
                  t.classList.contains('board-edit-ctrl-overlay') ||
                  t.classList.contains('grid-displacement-preview') ||
                  t.id === 'gridDropPlaceholder'
                )) {
                  return false;
                }
                // Ignorar cambios directos de atributos en tarjetas raíz, barras de progreso o timers
                if (m.type === 'attributes') {
                  if (m.attributeName === 'style') return false;
                  if (t && t.classList && t.classList.contains('editorial-card') && t.parentElement === gridEl) {
                    return false;
                  }
                }
                return true;
              });
              if (hasRelevantChange) {
                this.scheduleGridAutoFit();
              }
            });
            this._gridMutationObserver.observe(gridEl, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ['class']
            });
          }
        },

        saveBoardDesign() {
          this.cleanupDragArtifacts();
          this._preEditLayoutSnapshot = null;
          const tabKey = 'tab' + (state.activeTab || 1);
          this.compactGrid(tabKey);
          this.applyGridLayout(tabKey);
          if (this.isBoardEditMode()) {
            this.toggleBoardEdit(tabKey, { silentExit: true, skipSave: true });
          }
          if (window.WorkspacesManager && window.WorkspacesManager.syncActiveViewFolder) {
            window.WorkspacesManager.syncActiveViewFolder();
          }
          saveState();
          this.safeToast('Diseño de cuadrícula 12×H guardado con éxito.', 'success');
        },

        cancelBoardDesign() {
          this.cleanupDragArtifacts();
          const snap = this._preEditLayoutSnapshot;
          if (snap) {
            if (snap.workspaces) state.workspaces = JSON.parse(JSON.stringify(snap.workspaces));
            if (snap.activeWorkspaceId !== undefined && snap.activeWorkspaceId !== null) state.activeWorkspaceId = snap.activeWorkspaceId;
            if (snap.activeTab !== undefined && snap.activeTab !== null) state.activeTab = snap.activeTab;
            if (snap.globalSidebar) state.globalSidebar = JSON.parse(JSON.stringify(snap.globalSidebar));
            if (snap.globalDock) state.globalDock = JSON.parse(JSON.stringify(snap.globalDock));
            if (state.uiPreferences && snap.gridLayouts) {
              state.uiPreferences.gridLayouts = JSON.parse(JSON.stringify(snap.gridLayouts));
            }
            if (snap.activeViewId && snap.activeViewSnapshot && state.views && state.views.items) {
              state.views.activeViewId = snap.activeViewId;
              state.views.items[snap.activeViewId] = JSON.parse(JSON.stringify(snap.activeViewSnapshot));
            }
            this._preEditLayoutSnapshot = null;
          }
          const tabKey = 'tab' + (state.activeTab || 1);
          if (this.isBoardEditMode()) {
            this.toggleBoardEdit(tabKey, { silentExit: true, skipSave: true });
          } else if (window.WorkspacesManager) {
            try {
              window.WorkspacesManager.mountActiveWorkspace();
            } catch (_) {}
            this.applyGridLayout(tabKey);
          }
          if (window.WorkspacesManager && typeof window.WorkspacesManager.renderNavBar === 'function') {
            try { window.WorkspacesManager.renderNavBar(); } catch (_) {}
          }
          this.safeToast('Diseño restablecido a la configuración previa.', 'info');
        },

        saveUiPreferences() {
          if (this.applyUiPreferences) this.applyUiPreferences();
          if (typeof saveState === 'function') saveState();
        },

        setDensity(density) {
          if (!state.uiPreferences) state.uiPreferences = {};
          state.uiPreferences.density = density;
          this.applyUiPreferences();
          saveState();
        },

        resetUiPreferences() {
          if (window.WorkspacesManager && window.WorkspacesManager.restoreVistaTemplate) {
            const activeView = window.WorkspacesManager.getActiveView();
            window.WorkspacesManager.restoreVistaTemplate(activeView ? activeView.id : 'base');
          }
        },

        applyPreset(presetKey) {
          const map = { focus: 'minimal', balanced: 'base', pro: 'complete' };
          const targetView = map[presetKey] || presetKey || 'base';
          if (window.WorkspacesManager && window.WorkspacesManager.switchVista) {
            window.WorkspacesManager.switchVista(targetView);
          }
        },

        rebalanceTab1Layout() {
          if (window.app && typeof window.app.syncHabitsCompoundLayout === 'function') {
            window.app.syncHabitsCompoundLayout();
          }
          this.applyGridLayout('tab1');
        },

  // ========================================================
  // GESTOR DE VISTAS ("CARPETAS") Y BIBLIOTECA DE DISPOSITIVOS
  // ========================================================
  openDeviceProfilesModal() {
    this.renderVistasManagerList();
    this.renderDeviceProfilesList();
    const modal = document.getElementById('modalDeviceProfiles');
    if (modal) modal.classList.remove('hidden');
  },

  closeDeviceProfilesModal() {
    const modal = document.getElementById('modalDeviceProfiles');
    if (modal) modal.classList.add('hidden');
  },

  renderVistasManagerList() {
    const container = document.getElementById('vistasManagerListContainer');
    if (!container || !window.WorkspacesManager || typeof window.WorkspacesManager.getViewsList !== 'function') return;

    const views = window.WorkspacesManager.getViewsList();
    const activeView = window.WorkspacesManager.getActiveView ? window.WorkspacesManager.getActiveView() : null;
    const activeId = activeView ? activeView.id : 'base';

    container.innerHTML = views.map(v => {
      const isAct = v.id === activeId;
      const wsCount = Array.isArray(v.workspaces) ? v.workspaces.length : 0;
      const isBuiltIn = !!v.isBuiltIn;
      const descText = v.description || (isBuiltIn ? 'Plantilla preconfigurada editable' : 'Vista personalizada');
      const vIdEsc = escapeHtml(v.id);

      return '<div class="p-3 rounded-2xl subpanel-bg border ' + (isAct ? 'border-theme-main ring-1 ring-theme-main bg-theme-soft/40' : 'border-stone-200 dark:border-slate-800') + ' flex flex-col justify-between gap-2 transition">' +
        '<div class="space-y-1">' +
          '<div class="flex items-center justify-between gap-1.5">' +
            '<span class="font-bold text-xs text-stone-900 dark:text-white truncate">' + escapeHtml(v.name) + '</span>' +
            (isAct ? '<span class="px-1.5 py-0.2 rounded font-mono text-[9px] bg-theme-main text-white font-bold shrink-0">ACTIVA</span>' : '<span class="px-1.5 py-0.2 rounded font-mono text-[9px] subpanel-bg border text-stone-500 dark:text-slate-400 shrink-0">' + wsCount + ' vent.</span>') +
          '</div>' +
          '<p class="text-[10px] text-stone-500 dark:text-slate-400 leading-snug">' + escapeHtml(descText) + '</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-1 pt-1 border-t border-stone-200/60 dark:border-slate-800/70">' +
          (!isAct
            ? '<button type="button" onclick="app.switchVistaAndRefresh(\'' + vIdEsc + '\')" class="px-2.5 py-1 rounded-lg bg-theme-main text-white font-bold text-[10.5px] hover:opacity-90 cursor-pointer">Activar</button>'
            : '<span class="text-[10px] font-bold text-theme-main px-1">En uso</span>') +
          (isBuiltIn
            ? '<button type="button" onclick="app.restoreVistaAndRefresh(\'' + vIdEsc + '\')" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme-accent text-[10px] font-semibold text-stone-600 dark:text-slate-300 hover:text-theme-accent cursor-pointer ml-auto" title="Restaurar disposición inicial de esta plantilla">Restaurar plantilla</button>'
            : '<button type="button" onclick="app.deleteVistaAndRefresh(\'' + vIdEsc + '\')" class="px-2 py-1 rounded-lg subpanel-bg border hover:border-theme-accent text-[10px] font-semibold text-theme-negative cursor-pointer ml-auto" title="Eliminar vista personalizada">Eliminar</button>') +
        '</div>' +
      '</div>';
    }).join('');
  },

  switchVistaAndRefresh(viewId) {
    if (!window.WorkspacesManager || !window.WorkspacesManager.switchVista) return;
    window.WorkspacesManager.switchVista(viewId);
    if (window.app && typeof window.app.renderViewSwitcherUI === 'function') window.app.renderViewSwitcherUI();
    this.renderVistasManagerList();
  },

  async restoreVistaAndRefresh(viewId) {
    if (!window.WorkspacesManager || !window.WorkspacesManager.restoreVistaTemplate) return;
    let ok = true;
    if (window.app && typeof window.app.showConfirm === 'function') {
      ok = await window.app.showConfirm({
        title: '¿Restaurar plantilla original?',
        message: 'Las ventanas y módulos de esta Vista volverán a su distribución inicial recomendada. Tus registros de hábitos, estudio y gastos no se tocan.',
        confirmText: 'Restaurar plantilla',
        type: 'info'
      });
    }
    if (!ok) return;
    window.WorkspacesManager.restoreVistaTemplate(viewId);
    if (window.app && typeof window.app.renderViewSwitcherUI === 'function') window.app.renderViewSwitcherUI();
    this.renderVistasManagerList();
  },

  async deleteVistaAndRefresh(viewId) {
    if (!window.WorkspacesManager || !window.WorkspacesManager.deleteVista) return;
    let ok = true;
    if (window.app && typeof window.app.showConfirm === 'function') {
      ok = await window.app.showConfirm({
        title: '¿Eliminar esta Vista personalizada?',
        message: 'Se borrará la organización de ventanas de esta Vista. Tus datos registrados permanecerán intactos.',
        confirmText: 'Eliminar Vista',
        type: 'danger'
      });
    }
    if (!ok) return;
    window.WorkspacesManager.deleteVista(viewId);
    if (window.app && typeof window.app.renderViewSwitcherUI === 'function') window.app.renderViewSwitcherUI();
    this.renderVistasManagerList();
  },

  createVistaFromModal() {
    const nameEl = document.getElementById('newVistaNameInput');
    const baseEl = document.getElementById('newVistaBaseSelect');
    const name = nameEl ? nameEl.value.trim() : '';
    if (!name) {
      this.showToast('Escribe un nombre para la nueva Vista.', 'warning');
      if (nameEl) nameEl.focus();
      return;
    }
    const baseVal = baseEl ? baseEl.value : 'current';
    const activeView = window.WorkspacesManager && window.WorkspacesManager.getActiveView ? window.WorkspacesManager.getActiveView() : null;
    const sourceId = (baseVal === 'current') ? (activeView ? activeView.id : 'base') : baseVal;
    if (window.WorkspacesManager && window.WorkspacesManager.createCustomVista) {
      window.WorkspacesManager.createCustomVista(name, sourceId);
      if (nameEl) nameEl.value = '';
      if (window.app && typeof window.app.renderViewSwitcherUI === 'function') window.app.renderViewSwitcherUI();
      this.renderVistasManagerList();
    }
  },

  saveCurrentLayoutAsProfile() {
    const nameInput = document.getElementById('newProfileNameInput');
    const typeSelect = document.getElementById('newProfileDeviceType');
    const modeSelect = document.getElementById('newProfileMode');

    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      this.showToast('Por favor, introduce un nombre para el perfil (ej. Portátil 14\").', 'warning');
      if (nameInput) nameInput.focus();
      return;
    }

    const deviceType = typeSelect ? typeSelect.value : 'desktop';
    const mode = modeSelect ? modeSelect.value : 'general';
    const profileId = 'prof_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);

    if (window.WorkspacesManager && window.WorkspacesManager.syncActiveViewFolder) {
      window.WorkspacesManager.syncActiveViewFolder();
    }
    if (!state.deviceProfiles) state.deviceProfiles = {};

    state.deviceProfiles[profileId] = {
      id: profileId,
      name: name,
      deviceType: deviceType,
      mode: mode,
      activeViewId: state.activeViewId || 'base',
      views: JSON.parse(JSON.stringify(state.views || {})),
      workspaces: JSON.parse(JSON.stringify(state.workspaces || [])),
      gridLayouts: JSON.parse(JSON.stringify(state.uiPreferences?.gridLayouts || {})),
      uiPreferences: JSON.parse(JSON.stringify(state.uiPreferences || {})),
      globalSidebar: JSON.parse(JSON.stringify(state.globalSidebar || { isOpen: false, position: 'right', widgets: [] })),
      globalDock: JSON.parse(JSON.stringify(state.globalDock || { items: [] })),
      updatedAt: Date.now()
    };
    state.activeDeviceProfileId = profileId;

    saveState();
    this.showToast('Perfil "' + name + '" guardado en la Biblioteca.', 'success');
    if (nameInput) nameInput.value = '';
    this.renderDeviceProfilesList();
  },

  applyDeviceProfile(profileId) {
    if (!state.deviceProfiles || !state.deviceProfiles[profileId]) {
      this.showToast('El perfil solicitado no existe.', 'error');
      return;
    }

    const prof = state.deviceProfiles[profileId];
    if (prof.views && typeof prof.views === 'object') {
      state.views = JSON.parse(JSON.stringify(prof.views));
    }
    if (prof.activeViewId) {
      state.activeViewId = prof.activeViewId;
    }
    if (prof.workspaces && Array.isArray(prof.workspaces) && prof.workspaces.length > 0) {
      state.workspaces = JSON.parse(JSON.stringify(prof.workspaces));
    }
    if (prof.globalSidebar) {
      state.globalSidebar = JSON.parse(JSON.stringify(prof.globalSidebar));
    }
    if (prof.globalDock) {
      state.globalDock = JSON.parse(JSON.stringify(prof.globalDock));
    }
    if (prof.gridLayouts) {
      if (!state.uiPreferences) state.uiPreferences = {};
      state.uiPreferences.gridLayouts = JSON.parse(JSON.stringify(prof.gridLayouts));
    }
    if (prof.uiPreferences) {
      Object.assign(state.uiPreferences, JSON.parse(JSON.stringify(prof.uiPreferences)));
    }

    state.activeDeviceProfileId = profileId;
    saveState();

    if (typeof WorkspacesManager !== 'undefined') {
      if (WorkspacesManager.ensureViews) WorkspacesManager.ensureViews();
      if (WorkspacesManager.mountActiveWorkspace) WorkspacesManager.mountActiveWorkspace();
    }
    if (window.app && typeof window.app.renderViewSwitcherUI === 'function') window.app.renderViewSwitcherUI();
    this.applyUiPreferences();
    this.applyGridLayout('tab' + (state.activeTab || 1));
    this.showToast('Perfil "' + prof.name + '" aplicado a este dispositivo.', 'success');
    this.closeDeviceProfilesModal();
  },

  deleteDeviceProfile(profileId) {
    if (!state.deviceProfiles || !state.deviceProfiles[profileId]) return;
    const profName = state.deviceProfiles[profileId].name;

    delete state.deviceProfiles[profileId];
    if (state.activeDeviceProfileId === profileId) {
      state.activeDeviceProfileId = null;
    }
    saveState();
    this.showToast('Perfil "' + profName + '" eliminado.', 'info');
    this.renderDeviceProfilesList();
  },

  renderDeviceProfilesList() {
    const container = document.getElementById('deviceProfilesListContainer');
    const badge = document.getElementById('deviceProfilesCountBadge');
    if (!container) return;

    const profiles = Object.values(state.deviceProfiles || {});
    if (badge) badge.textContent = profiles.length + (profiles.length === 1 ? ' perfil' : ' perfiles');

    if (profiles.length === 0) {
      container.innerHTML = '<div class="p-3 rounded-2xl subpanel-bg border border-dashed border-stone-300 dark:border-slate-700 text-center text-xs text-stone-500 dark:text-slate-400">Aún no has guardado ningún perfil de dispositivo. Puedes guardar la disposición actual arriba.</div>';
      return;
    }

    const typeIcons = {
      desktop: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
      mobile: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>',
      tablet: '<svg class="w-4 h-4 text-theme-main" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>'
    };

    const modeLabels = {
      general: 'Uso General',
      study: 'Estudio Intensivo',
      vacation: 'Vacaciones',
      minimal: 'Minimalista'
    };

    container.innerHTML = profiles.map(p => {
      const isActive = state.activeDeviceProfileId === p.id;
      const icon = typeIcons[p.deviceType] || typeIcons.desktop;
      const modeText = modeLabels[p.mode] || 'General';
      const dateStr = p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : '';

      return '<div class="p-3 rounded-2xl subpanel-bg border ' + (isActive ? 'border-theme-main ring-1 ring-theme-main' : 'border-stone-200 dark:border-slate-800') + ' flex flex-wrap items-center justify-between gap-2.5 transition">' +
        '<div class="flex items-center gap-2.5">' +
          '<div class="w-8 h-8 rounded-xl bg-theme-soft flex items-center justify-center shrink-0">' + icon + '</div>' +
          '<div>' +
            '<div class="font-bold text-xs text-stone-900 dark:text-white flex items-center gap-1.5">' +
              '<span>' + escapeHtml(p.name) + '</span>' +
              (isActive ? '<span class="px-1.5 py-0.2 rounded font-mono text-[9px] bg-theme-main text-white font-bold">ACTIVO</span>' : '') +
            '</div>' +
            '<div class="text-[10px] text-stone-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">' +
              '<span class="px-1.5 py-0.2 rounded subpanel-bg border font-medium">' + modeText + '</span>' +
              '<span>' + dateStr + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center gap-1.5">' +
          '<button type="button" onclick="app.applyDeviceProfile(\'' + p.id + '\')" class="px-2.5 py-1.5 rounded-xl bg-theme-main text-white font-bold text-[11px] hover:opacity-90 active:scale-95 transition cursor-pointer flex items-center gap-1">' +
            '<svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' +
            '<span>Aplicar</span>' +
          '</button>' +
          '<button type="button" onclick="app.deleteDeviceProfile(\'' + p.id + '\')" class="p-1.5 rounded-xl subpanel-bg border hover:border-theme-accent text-stone-400 hover:text-theme-accent transition cursor-pointer" title="Eliminar perfil">' +
            '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
          '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }
};

if (typeof window !== 'undefined') {
  window.GridEngine = GridEngine;
}
if (typeof global !== 'undefined') {
  global.GridEngine = GridEngine;
}
