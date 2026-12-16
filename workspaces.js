// ========================================================
// GESTOR DINÁMICO DE VISTAS (CARPETAS) Y VENTANAS (SUBCARPETAS)
// Gestiona Vistas contextuales predeterminadas y personalizadas,
// creación/edición de Ventanas, cuadros fijos (pinned), atajos 1-9,
// navegación móvil dinámica y montaje por reparenting.
// ========================================================

const WorkspacesManager = (function() {
  'use strict';

  const ICONS = {
    calendar: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    target: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>',
    finance: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    stats: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    book: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    bolt: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    feather: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
    layers: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    list: '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>'
  };

  // Las 4 ventanas clásicas de Control Total (Desktop & Mobile)
  const FACTORY_WORKSPACES_DESKTOP = [
    {
      id: 'ws-1',
      name: 'Hoy y Enfoque',
      iconSvg: ICONS.calendar,
      order: 1,
      grid: {
        topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
        todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 14, minRows: 12, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-2',
      name: 'Horario y Metas',
      iconSvg: ICONS.target,
      order: 2,
      grid: {
        tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 1, rowSpan: 9, isPinned: false, compact: false },
        tab2ScheduleSection: { col: 1, colSpan: 8, row: 10, rowSpan: 12, isPinned: false, compact: false },
        tab2AttendanceRulesSection: { col: 9, colSpan: 4, row: 10, rowSpan: 12, isPinned: false, compact: false },
        notesMiniCalendarPanel: { col: 1, colSpan: 12, row: 22, rowSpan: 8, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-3',
      name: 'Finanzas Pro',
      iconSvg: ICONS.finance,
      order: 3,
      grid: {
        tab1RecentExpensesBar: { col: 1, colSpan: 12, row: 1, rowSpan: 4, isPinned: false, compact: false },
        financeCashflowCard: { col: 1, colSpan: 12, row: 5, rowSpan: 6, isPinned: false, compact: false },
        tab3SavingsGoalsCard: { col: 1, colSpan: 12, row: 11, rowSpan: 5, isPinned: false, compact: false },
        tab3PiggyCard: { col: 1, colSpan: 12, row: 16, rowSpan: 6, isPinned: false, compact: false },
        tab3FixedExpensesCard: { col: 1, colSpan: 4, row: 22, rowSpan: 5, isPinned: false, compact: false },
        tab3ExpensesTableCard: { col: 5, colSpan: 8, row: 22, rowSpan: 5, isPinned: false, compact: false },
        tab3ExpenseChartsSection: { col: 1, colSpan: 7, row: 27, rowSpan: 9, minRows: 8, idealRows: 9, isPinned: false, compact: false },
        tab3AntExpensesCard: { col: 8, colSpan: 5, row: 27, rowSpan: 9, minRows: 6, idealRows: 9, isPinned: false, compact: false },
        tab3FinanceAnalysisCard: { col: 1, colSpan: 12, row: 36, rowSpan: 9, minRows: 6, idealRows: 9, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-4',
      name: 'Rendimiento',
      iconSvg: ICONS.stats,
      order: 4,
      grid: {
        tab4StudyAuditSection: { col: 1, colSpan: 7, row: 1, rowSpan: 8, isPinned: false, compact: false },
        focusHistoryCard: { col: 8, colSpan: 5, row: 1, rowSpan: 8, isPinned: false, compact: false },
        tab4CustomHabitsSection: { col: 1, colSpan: 12, row: 9, rowSpan: 8, isPinned: false, compact: false },
        biometricsCheckinCard: { col: 1, colSpan: 12, row: 17, rowSpan: 6, isPinned: false, compact: false },
        tab4AnatomyCard: { col: 1, colSpan: 6, row: 23, rowSpan: 9, isPinned: false, compact: false },
        tab4RunningRadarCard: { col: 7, colSpan: 6, row: 23, rowSpan: 9, isPinned: false, compact: false },
        tab4EvolutionSection: { col: 1, colSpan: 12, row: 32, rowSpan: 12, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    }
  ];

  const FACTORY_WORKSPACES_MOBILE = [
    {
      id: 'ws-1',
      name: 'Hoy y Enfoque',
      iconSvg: ICONS.calendar,
      order: 1,
      grid: {
        topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
        todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 16, minRows: 12, isPinned: false, compact: false },
        todayTimelineCard: { col: 1, colSpan: 12, row: 19, rowSpan: 8, isPinned: false, compact: false },
        interactiveListsPanel: { col: 1, colSpan: 12, row: 27, rowSpan: 12, isPinned: false, compact: false },
        tab1RecentExpensesBar: { col: 1, colSpan: 12, row: 39, rowSpan: 4, isPinned: false, compact: false },
        notesMiniCalendarPanel: { col: 1, colSpan: 12, row: 43, rowSpan: 8, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-2',
      name: 'Horario y Metas',
      iconSvg: ICONS.target,
      order: 2,
      grid: {
        tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 1, rowSpan: 8, isPinned: false, compact: false },
        tab2ScheduleSection: { col: 1, colSpan: 12, row: 9, rowSpan: 14, isPinned: false, compact: false },
        tab2AttendanceRulesSection: { col: 1, colSpan: 12, row: 23, rowSpan: 10, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-3',
      name: 'Finanzas Pro',
      iconSvg: ICONS.finance,
      order: 3,
      grid: {
        financeCashflowCard: { col: 1, colSpan: 12, row: 1, rowSpan: 8, isPinned: false, compact: false },
        tab3SavingsGoalsCard: { col: 1, colSpan: 12, row: 9, rowSpan: 8, isPinned: false, compact: false },
        tab3PiggyCard: { col: 1, colSpan: 12, row: 17, rowSpan: 8, isPinned: false, compact: false },
        tab3FixedExpensesCard: { col: 1, colSpan: 12, row: 25, rowSpan: 8, isPinned: false, compact: false },
        tab3ExpensesTableCard: { col: 1, colSpan: 12, row: 33, rowSpan: 8, isPinned: false, compact: false },
        tab3ExpenseChartsSection: { col: 1, colSpan: 12, row: 41, rowSpan: 10, minRows: 9, idealRows: 10, isPinned: false, compact: false },
        tab3FinanceAnalysisCard: { col: 1, colSpan: 12, row: 51, rowSpan: 9, minRows: 6, idealRows: 9, isPinned: false, compact: false },
        tab3AntExpensesCard: { col: 1, colSpan: 12, row: 60, rowSpan: 8, minRows: 7, idealRows: 8, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    },
    {
      id: 'ws-4',
      name: 'Rendimiento',
      iconSvg: ICONS.stats,
      order: 4,
      grid: {
        tab4StudyAuditSection: { col: 1, colSpan: 12, row: 1, rowSpan: 8, isPinned: false, compact: false },
        tab4CustomHabitsSection: { col: 1, colSpan: 12, row: 9, rowSpan: 8, isPinned: false, compact: false },
        biometricsCheckinCard: { col: 1, colSpan: 12, row: 17, rowSpan: 7, isPinned: false, compact: false },
        focusHistoryCard: { col: 1, colSpan: 12, row: 24, rowSpan: 7, isPinned: false, compact: false },
        tab4AnatomyCard: { col: 1, colSpan: 12, row: 31, rowSpan: 8, isPinned: false, compact: false },
        tab4RunningRadarCard: { col: 1, colSpan: 12, row: 39, rowSpan: 8, isPinned: false, compact: false },
        tab4EvolutionSection: { col: 1, colSpan: 12, row: 47, rowSpan: 12, isPinned: false, compact: false }
      },
      sidebarWidgets: [],
      dockWidgets: []
    }
  ];

  const ACADEMIC_ONLY_WIDGET_IDS = new Set(['tab2ScheduleSection', 'tab2AttendanceRulesSection']);

  // ========================================================
  // PLANTILLAS DE VISTAS PREDETERMINADAS ("CARPETAS")
  // ========================================================
  const VISTA_TEMPLATES = {
    base: {
      id: 'base',
      name: 'Base · Esencial',
      description: '5 ventanas ligeras sin scroll eterno + Agenda y Listas siempre accesibles en el Panel Lateral.',
      iconSvg: ICONS.calendar,
      isBuiltIn: true,
      templateKey: 'base',
      suggestedModules: { gym: true, run: true, study: true, academic: false, nutri: true, biometrics: true, budget: true },
      workspacesDesktop: [
        {
          id: 'ws-base-1',
          name: 'Hoy y Enfoque',
          iconSvg: ICONS.calendar,
          order: 1,
          grid: {
            topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
            todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 12, minRows: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-base-2',
          name: 'Finanzas',
          iconSvg: ICONS.finance,
          order: 2,
          grid: {
            financeCashflowCard: { col: 1, colSpan: 12, row: 1, rowSpan: 6, isPinned: false, compact: false },
            tab3PiggyCard: { col: 1, colSpan: 6, row: 7, rowSpan: 5, isPinned: false, compact: false },
            tab3SavingsGoalsCard: { col: 7, colSpan: 6, row: 7, rowSpan: 5, isPinned: false, compact: false },
            tab3FixedExpensesCard: { col: 1, colSpan: 5, row: 12, rowSpan: 6, isPinned: false, compact: false },
            tab3ExpensesTableCard: { col: 6, colSpan: 7, row: 12, rowSpan: 6, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-base-3',
          name: 'Análisis Finanzas',
          iconSvg: ICONS.stats,
          order: 3,
          grid: {
            tab3FinanceAnalysisCard: { col: 1, colSpan: 12, row: 1, rowSpan: 9, isPinned: false, compact: false },
            tab3ExpenseChartsSection: { col: 1, colSpan: 7, row: 10, rowSpan: 8, isPinned: false, compact: false },
            tab3AntExpensesCard: { col: 8, colSpan: 5, row: 10, rowSpan: 8, isPinned: false, compact: false },
            tab1RecentExpensesBar: { col: 1, colSpan: 12, row: 18, rowSpan: 4, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-base-4',
          name: 'Rendimiento',
          iconSvg: ICONS.bolt,
          order: 4,
          grid: {
            tab4AnatomyCard: { col: 1, colSpan: 6, row: 1, rowSpan: 8, isPinned: false, compact: false },
            tab4RunningRadarCard: { col: 7, colSpan: 6, row: 1, rowSpan: 8, isPinned: false, compact: false },
            biometricsCheckinCard: { col: 1, colSpan: 6, row: 9, rowSpan: 7, isPinned: false, compact: false },
            focusHistoryCard: { col: 7, colSpan: 6, row: 9, rowSpan: 7, isPinned: false, compact: false },
            tab4CustomHabitsSection: { col: 1, colSpan: 12, row: 16, rowSpan: 7, isPinned: false, compact: false },
            tab4EvolutionSection: { col: 1, colSpan: 12, row: 23, rowSpan: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-base-5',
          name: 'Metas y Agenda',
          iconSvg: ICONS.target,
          order: 5,
          grid: {
            notesMiniCalendarPanel: { col: 1, colSpan: 6, row: 1, rowSpan: 8, isPinned: false, compact: false },
            tab4StudyAuditSection: { col: 7, colSpan: 6, row: 1, rowSpan: 8, isPinned: false, compact: false },
            tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 9, rowSpan: 8, isPinned: false, compact: false },
            tab2ScheduleSection: { col: 1, colSpan: 8, row: 17, rowSpan: 10, isPinned: false, compact: false },
            tab2AttendanceRulesSection: { col: 9, colSpan: 4, row: 17, rowSpan: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        }
      ],
      globalSidebar: { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel'] },
      globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] }
    },
    student: {
      id: 'student',
      name: 'Estudiante Pro',
      description: '3 ventanas académicas: Estudio diario, Horario/Asistencia y Auditoría con Agenda y Listas en lateral.',
      iconSvg: ICONS.book,
      isBuiltIn: true,
      templateKey: 'student',
      suggestedModules: { gym: false, run: false, study: true, academic: true, nutri: false, biometrics: true, budget: true },
      workspacesDesktop: [
        {
          id: 'ws-stu-1',
          name: 'Estudio y Hoy',
          iconSvg: ICONS.book,
          order: 1,
          grid: {
            topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
            todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 13, minRows: 11, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-stu-2',
          name: 'Horario y Asistencia',
          iconSvg: ICONS.calendar,
          order: 2,
          grid: {
            tab2ScheduleSection: { col: 1, colSpan: 8, row: 1, rowSpan: 10, isPinned: false, compact: false },
            tab2AttendanceRulesSection: { col: 9, colSpan: 4, row: 1, rowSpan: 10, isPinned: false, compact: false },
            tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 11, rowSpan: 8, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-stu-3',
          name: 'Auditoría y Enfoque',
          iconSvg: ICONS.stats,
          order: 3,
          grid: {
            tab4StudyAuditSection: { col: 1, colSpan: 7, row: 1, rowSpan: 8, isPinned: false, compact: false },
            focusHistoryCard: { col: 8, colSpan: 5, row: 1, rowSpan: 8, isPinned: false, compact: false },
            tab4EvolutionSection: { col: 1, colSpan: 12, row: 9, rowSpan: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        }
      ],
      globalSidebar: { isOpen: true, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel', 'notesMiniCalendarPanel'] },
      globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] }
    },
    athlete: {
      id: 'athlete',
      name: 'Deportista Total',
      description: '3 ventanas de entreno: Nutrición/Hoy, Biometría sin duplicados y Metas/Evolución.',
      iconSvg: ICONS.bolt,
      isBuiltIn: true,
      templateKey: 'athlete',
      suggestedModules: { gym: true, run: true, study: false, academic: false, nutri: true, biometrics: true, budget: false },
      workspacesDesktop: [
        {
          id: 'ws-ath-1',
          name: 'Entreno y Nutrición',
          iconSvg: ICONS.bolt,
          order: 1,
          grid: {
            topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
            todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 13, minRows: 11, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-ath-2',
          name: 'Biometría y Carga',
          iconSvg: ICONS.stats,
          order: 2,
          grid: {
            biometricsCheckinCard: { col: 1, colSpan: 12, row: 1, rowSpan: 7, isPinned: false, compact: false },
            tab4AnatomyCard: { col: 1, colSpan: 6, row: 8, rowSpan: 8, isPinned: false, compact: false },
            tab4RunningRadarCard: { col: 7, colSpan: 6, row: 8, rowSpan: 8, isPinned: false, compact: false },
            tab4CustomHabitsSection: { col: 1, colSpan: 12, row: 16, rowSpan: 6, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-ath-3',
          name: 'Metas y Evolución',
          iconSvg: ICONS.target,
          order: 3,
          grid: {
            tab2ModularHabitsSection: { col: 1, colSpan: 12, row: 1, rowSpan: 8, isPinned: false, compact: false },
            tab4EvolutionSection: { col: 1, colSpan: 12, row: 9, rowSpan: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        }
      ],
      globalSidebar: { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel'] },
      globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] }
    },
    finance: {
      id: 'finance',
      name: 'Finanzas 360',
      description: '3 ventanas de control económico: Saldo/Hucha/Fijos, Análisis por Periodos y Día Rápido.',
      iconSvg: ICONS.finance,
      isBuiltIn: true,
      templateKey: 'finance',
      suggestedModules: { gym: true, run: true, study: false, academic: false, nutri: false, biometrics: true, budget: true },
      workspacesDesktop: [
        {
          id: 'ws-fin-1',
          name: 'Control del Mes',
          iconSvg: ICONS.finance,
          order: 1,
          grid: {
            tab3PiggyCard: { col: 1, colSpan: 12, row: 1, rowSpan: 6, isPinned: false, compact: false },
            financeCashflowCard: { col: 1, colSpan: 12, row: 7, rowSpan: 6, isPinned: false, compact: false },
            tab1RecentExpensesBar: { col: 1, colSpan: 12, row: 13, rowSpan: 4, isPinned: false, compact: false },
            tab3SavingsGoalsCard: { col: 1, colSpan: 12, row: 17, rowSpan: 5, isPinned: false, compact: false },
            tab3FixedExpensesCard: { col: 1, colSpan: 5, row: 22, rowSpan: 6, isPinned: false, compact: false },
            tab3ExpensesTableCard: { col: 6, colSpan: 7, row: 22, rowSpan: 6, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-fin-2',
          name: 'Análisis y Plazos',
          iconSvg: ICONS.stats,
          order: 2,
          grid: {
            tab3ExpenseChartsSection: { col: 1, colSpan: 7, row: 1, rowSpan: 9, minRows: 8, idealRows: 9, isPinned: false, compact: false },
            tab3AntExpensesCard: { col: 8, colSpan: 5, row: 1, rowSpan: 9, minRows: 7, idealRows: 9, isPinned: false, compact: false },
            tab3FinanceAnalysisCard: { col: 1, colSpan: 12, row: 10, rowSpan: 9, minRows: 6, idealRows: 9, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        },
        {
          id: 'ws-fin-3',
          name: 'Día Rápido',
          iconSvg: ICONS.calendar,
          order: 3,
          grid: {
            topKpisWrapper: { col: 1, colSpan: 12, row: 1, rowSpan: 2, minRows: 2, isPinned: false, compact: false },
            todayFocusContainer: { col: 1, colSpan: 12, row: 3, rowSpan: 12, minRows: 10, isPinned: false, compact: false }
          },
          sidebarWidgets: [],
          dockWidgets: []
        }
      ],
      globalSidebar: { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel', 'notesMiniCalendarPanel'] },
      globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] }
    },
    complete: {
      id: 'complete',
      name: 'Control Total',
      description: 'Las 4 ventanas completas para gestionar hábitos, estudios, finanzas y rendimiento.',
      iconSvg: ICONS.layers,
      isBuiltIn: true,
      templateKey: 'complete',
      suggestedModules: { gym: true, run: true, study: true, academic: true, nutri: true, biometrics: true, budget: true },
      workspacesDesktop: FACTORY_WORKSPACES_DESKTOP,
      workspacesMobile: FACTORY_WORKSPACES_MOBILE,
      globalSidebar: { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel'] },
      globalDock: { widgets: ['dockPomoPill', 'dockExpensePill', 'interactiveListsPanel'] }
    }
  };

  function isMobileViewport() {
    return typeof window !== 'undefined' && window.innerWidth < 1024;
  }

  function convertWorkspacesForFormFactor(workspacesDesktop, mobileOverride) {
    if (isMobileViewport() && mobileOverride) {
      return JSON.parse(JSON.stringify(mobileOverride));
    }
    const cloned = JSON.parse(JSON.stringify(workspacesDesktop || []));
    if (isMobileViewport()) {
      cloned.forEach(ws => {
        if (!ws || !ws.grid) return;
        let rowCursor = 1;
        Object.keys(ws.grid).forEach(wId => {
          const cfg = ws.grid[wId];
          cfg.col = 1;
          cfg.colSpan = 12;
          cfg.row = rowCursor;
          rowCursor += (cfg.rowSpan || 8);
        });
      });
    }
    return cloned;
  }

  function buildViewObjectFromTemplate(tplKey) {
    const tpl = VISTA_TEMPLATES[tplKey] || VISTA_TEMPLATES.base;
    const workspaces = convertWorkspacesForFormFactor(tpl.workspacesDesktop, tpl.workspacesMobile);
    const clonedSidebar = JSON.parse(JSON.stringify(tpl.globalSidebar || { isOpen: false, position: 'right', widgets: [] }));
    if (isMobileViewport() && Array.isArray(clonedSidebar.widgets)) {
      const mountedIds = new Set();
      workspaces.forEach(ws => {
        if (ws && ws.grid) Object.keys(ws.grid).forEach(k => mountedIds.add(k));
      });
      clonedSidebar.widgets = clonedSidebar.widgets.filter(wId => !mountedIds.has(wId));
    }
    return {
      id: tpl.id,
      name: tpl.name,
      description: tpl.description,
      iconSvg: tpl.iconSvg,
      isBuiltIn: true,
      templateKey: tpl.templateKey,
      workspaces,
      activeWorkspaceId: workspaces[0] ? workspaces[0].id : 'ws-1',
      globalSidebar: clonedSidebar,
      globalDock: JSON.parse(JSON.stringify(tpl.globalDock || { widgets: ['dockPomoPill', 'dockExpensePill'] })),
      updatedAt: Date.now()
    };
  }

  return {
    FACTORY_WORKSPACES_DESKTOP,
    FACTORY_WORKSPACES_MOBILE,
    VISTA_TEMPLATES,

    getFactoryWorkspacesForActiveView() {
      this.ensureViews();
      const activeId = state.views?.activeViewId || 'complete';
      const activeView = state.views?.items?.[activeId];
      const tplKey = activeView?.templateKey || (VISTA_TEMPLATES[activeId] ? activeId : 'complete');
      const tpl = VISTA_TEMPLATES[tplKey] || VISTA_TEMPLATES.complete;
      return convertWorkspacesForFormFactor(tpl.workspacesDesktop, tpl.workspacesMobile);
    },

    // Inicializa Vistas ("Carpetas") y migra workspaces existentes sin pérdida
    ensureViews() {
      if (typeof state === 'undefined') return;
      if (!state.views || typeof state.views !== 'object') {
        state.views = { activeViewId: 'base', items: {} };
      }
      if (!state.views.items || typeof state.views.items !== 'object') {
        state.views.items = {};
      }

      const needsTemplateV2Refresh = state.views.layoutVersion !== 6;

      // Retirar plantilla heredada "minimal" fusionada en "base" (sin romper vistas personalizadas)
      if (state.views.items.minimal && state.views.items.minimal.isBuiltIn) {
        delete state.views.items.minimal;
      }
      if (state.views.activeViewId === 'minimal') {
        state.views.activeViewId = 'base';
      }

      // Asegurar todas las plantillas de serie presentes en la biblioteca de Vistas
      Object.keys(VISTA_TEMPLATES).forEach(key => {
        if (!state.views.items[key] || needsTemplateV2Refresh) {
          state.views.items[key] = buildViewObjectFromTemplate(key);
        } else {
          const tpl = VISTA_TEMPLATES[key];
          if (!state.views.items[key].iconSvg) state.views.items[key].iconSvg = tpl.iconSvg;
          if (!state.views.items[key].description) state.views.items[key].description = tpl.description;
          if (!state.views.items[key].templateKey) state.views.items[key].templateKey = key;
          state.views.items[key].isBuiltIn = true;
        }
      });

      if (needsTemplateV2Refresh) {
        state.views.layoutVersion = 6;
        const curView = state.views.items[state.views.activeViewId || 'base'] || state.views.items.base;
        if (curView) {
          state.workspaces = JSON.parse(JSON.stringify(curView.workspaces || []));
          state.activeWorkspaceId = curView.activeWorkspaceId || (state.workspaces[0] && state.workspaces[0].id);
          state.activeTab = 1;
          state.globalSidebar = JSON.parse(JSON.stringify(curView.globalSidebar || { isOpen: false, position: 'left', widgets: [] }));
          state.globalDock = JSON.parse(JSON.stringify(curView.globalDock || { widgets: ['dockPomoPill', 'dockExpensePill'] }));
        }
        this._migratedLegacyWorkspacesToViews = true;
      }

      // Si el usuario ya tenía workspaces antes de actualizar al sistema de Vistas, preservarlos en su Vista activa
      if (!this._migratedLegacyWorkspacesToViews) {
        this._migratedLegacyWorkspacesToViews = true;
        if (Array.isArray(state.workspaces) && state.workspaces.length > 0) {
          const targetId = state.views.activeViewId && state.views.items[state.views.activeViewId]
            ? state.views.activeViewId
            : (state.workspaces.length >= 4 ? 'complete' : 'base');
          state.views.activeViewId = targetId;
          state.views.items[targetId].workspaces = JSON.parse(JSON.stringify(state.workspaces));
          state.views.items[targetId].activeWorkspaceId = state.activeWorkspaceId || state.workspaces[0].id;
          if (state.globalSidebar) {
            state.views.items[targetId].globalSidebar = JSON.parse(JSON.stringify(state.globalSidebar));
          }
          if (state.globalDock) {
            state.views.items[targetId].globalDock = JSON.parse(JSON.stringify(state.globalDock));
          }
        }
      }

      if (!state.views.activeViewId || !state.views.items[state.views.activeViewId]) {
        state.views.activeViewId = 'base';
      }

      const activeView = state.views.items[state.views.activeViewId];
      if (!Array.isArray(state.workspaces) || state.workspaces.length === 0) {
        state.workspaces = JSON.parse(JSON.stringify(activeView.workspaces || []));
        state.activeWorkspaceId = activeView.activeWorkspaceId || (state.workspaces[0] ? state.workspaces[0].id : 'ws-1');
      }

      // Migración única no destructiva: liberar alturas manualRows atascadas de versiones previas
      if (!state.views.gridSizingSanitizedV1) {
        const clearManualGridHeights = (wsList) => {
          if (!Array.isArray(wsList)) return;
          wsList.forEach(ws => {
            if (ws && ws.grid && typeof ws.grid === 'object') {
              Object.keys(ws.grid).forEach(wId => {
                if (ws.grid[wId]) {
                  ws.grid[wId].manualRows = null;
                }
              });
            }
          });
        };
        clearManualGridHeights(state.workspaces);
        Object.values(state.views.items || {}).forEach(v => {
          if (v && Array.isArray(v.workspaces)) {
            clearManualGridHeights(v.workspaces);
          }
        });
        state.views.gridSizingSanitizedV1 = true;
      }

      // Migración no destructiva: fusionar tab3BudgetConfigCard -> financeCashflowCard sin dejar huecos vacíos
      const migrateBudgetCardInList = (wsList) => {
        if (!Array.isArray(wsList)) return;
        wsList.forEach(ws => {
          if (!ws || !ws.grid || typeof ws.grid !== 'object') return;
          if (ws.grid.tab3BudgetConfigCard) {
            const oldCfg = ws.grid.tab3BudgetConfigCard;
            delete ws.grid.tab3BudgetConfigCard;
            if (!ws.grid.financeCashflowCard) {
              ws.grid.financeCashflowCard = {
                col: 1,
                colSpan: 12,
                row: oldCfg.row || 1,
                rowSpan: 6,
                isPinned: !!oldCfg.isPinned,
                compact: !!oldCfg.compact
              };
            }
            if (ws.grid.tab3SavingsGoalsCard && (ws.grid.tab3SavingsGoalsCard.colSpan || 6) < 12) {
              ws.grid.tab3SavingsGoalsCard.col = 1;
              ws.grid.tab3SavingsGoalsCard.colSpan = 12;
            }
          }
        });
      };
      migrateBudgetCardInList(state.workspaces);
      Object.values(state.views.items || {}).forEach(v => {
        if (v && Array.isArray(v.workspaces)) migrateBudgetCardInList(v.workspaces);
      });

      // Migración no destructiva única: añadir tab3FinanceAnalysisCard como bloque independiente en ventanas que ya tienen tab3ExpenseChartsSection
      if (!state.views.financeAnalysisCardMigratedV1) {
        const injectFinanceAnalysisCard = (wsList) => {
          if (!Array.isArray(wsList)) return;
          wsList.forEach(ws => {
            if (!ws || !ws.grid || typeof ws.grid !== 'object') return;
            if (ws.grid.tab3ExpenseChartsSection && !ws.grid.tab3FinanceAnalysisCard) {
              let maxEndRow = 1;
              Object.values(ws.grid).forEach(cfg => {
                if (cfg && typeof cfg === 'object') {
                  const endR = (Number(cfg.row) || 1) + (Number(cfg.rowSpan) || 6);
                  if (endR > maxEndRow) maxEndRow = endR;
                }
              });
              ws.grid.tab3FinanceAnalysisCard = {
                col: 1,
                colSpan: 12,
                row: maxEndRow,
                rowSpan: 9,
                minRows: 6,
                idealRows: 9,
                isPinned: false,
                compact: false
              };
            }
          });
        };
        injectFinanceAnalysisCard(state.workspaces);
        Object.values(state.views.items || {}).forEach(v => {
          if (v && Array.isArray(v.workspaces)) injectFinanceAnalysisCard(v.workspaces);
        });
        state.views.financeAnalysisCardMigratedV1 = true;
      }

      // Migración no destructiva única: actualizar la vista Predeterminado (base) a 5 pestañas ligeras + Agenda/Listas en Sidebar sin tocar vistas personalizadas
      if (!state.views.baseFiveTabsSidebarMigratedV1) {
        const freshBase = buildViewObjectFromTemplate('base');
        const prevBase = state.views.items && state.views.items.base;
        const isLegacyBuiltInBase = !prevBase || (
          prevBase.isBuiltIn !== false &&
          Array.isArray(prevBase.workspaces) &&
          prevBase.workspaces.length <= 4 &&
          prevBase.workspaces.every(w => w && typeof w.id === 'string' && w.id.startsWith('ws-base-'))
        );
        if (isLegacyBuiltInBase) {
          state.views.items.base = freshBase;
          if (state.views.activeViewId === 'base') {
            const curWs = Array.isArray(state.workspaces) ? state.workspaces : [];
            const activeIsLegacyBase = curWs.length === 0 || (
              curWs.length <= 4 && curWs.every(w => w && typeof w.id === 'string' && w.id.startsWith('ws-base-'))
            );
            if (activeIsLegacyBase) {
              const prevActiveWsId = state.activeWorkspaceId;
              state.workspaces = JSON.parse(JSON.stringify(freshBase.workspaces));
              state.activeWorkspaceId = state.workspaces.some(w => w.id === prevActiveWsId)
                ? prevActiveWsId
                : (state.workspaces[0] ? state.workspaces[0].id : 'ws-base-1');
              const prevSbOpen = Boolean(state.globalSidebar && state.globalSidebar.isOpen);
              const prevSbPos = (state.globalSidebar && state.globalSidebar.position) || 'left';
              const prevSbW = (state.globalSidebar && state.globalSidebar.width) || 320;
              state.globalSidebar = Object.assign(
                JSON.parse(JSON.stringify(freshBase.globalSidebar || { isOpen: false, position: 'left', width: 320, boxStates: {}, widgets: ['todayTimelineCard', 'interactiveListsPanel'] })),
                { isOpen: prevSbOpen, position: prevSbPos, width: prevSbW }
              );
              state.views.items.base.activeWorkspaceId = state.activeWorkspaceId;
              state.views.items.base.globalSidebar = JSON.parse(JSON.stringify(state.globalSidebar));
            }
          }
        }
        state.views.baseFourTabsMigratedV1 = true;
        state.views.baseFiveTabsSidebarMigratedV1 = true;
      }

      // Migración no destructiva: subir Mapa Muscular + Tri-Sistema Running a fila 1 en Rendimiento (solo vista base)
      if (!state.views.basePerfTopRowMigratedV1) {
        const promoteSportTopRow = (wsList) => {
          if (!Array.isArray(wsList)) return;
          const perfWs = wsList.find(w => w && w.id === 'ws-base-4' && w.grid);
          if (!perfWs) return;
          const g = perfWs.grid;
          if (g.tab4AnatomyCard && g.tab4RunningRadarCard) {
            g.tab4AnatomyCard = Object.assign({}, g.tab4AnatomyCard, { col: 1, colSpan: 6, row: 1, rowSpan: 8 });
            g.tab4RunningRadarCard = Object.assign({}, g.tab4RunningRadarCard, { col: 7, colSpan: 6, row: 1, rowSpan: 8 });
            if (g.biometricsCheckinCard) g.biometricsCheckinCard = Object.assign({}, g.biometricsCheckinCard, { col: 1, colSpan: 6, row: 9, rowSpan: 7 });
            if (g.focusHistoryCard) g.focusHistoryCard = Object.assign({}, g.focusHistoryCard, { col: 7, colSpan: 6, row: 9, rowSpan: 7 });
            if (g.tab4CustomHabitsSection) g.tab4CustomHabitsSection = Object.assign({}, g.tab4CustomHabitsSection, { col: 1, colSpan: 12, row: 16, rowSpan: 7 });
            if (g.tab4EvolutionSection) g.tab4EvolutionSection = Object.assign({}, g.tab4EvolutionSection, { col: 1, colSpan: 12, row: 23, rowSpan: 10 });
          }
        };
        if (state.views.items && state.views.items.base && state.views.items.base.isBuiltIn !== false) {
          promoteSportTopRow(state.views.items.base.workspaces);
        }
        if (state.views.activeViewId === 'base') {
          promoteSportTopRow(state.workspaces);
        }
        state.views.basePerfTopRowMigratedV1 = true;
      }
    },

    syncActiveViewFolder() {
      if (typeof state === 'undefined' || !state.views || !state.views.items) return;
      const vId = state.views.activeViewId;
      if (vId && state.views.items[vId]) {
        state.views.items[vId].workspaces = JSON.parse(JSON.stringify(state.workspaces || []));
        state.views.items[vId].activeWorkspaceId = state.activeWorkspaceId;
        state.views.items[vId].globalSidebar = JSON.parse(JSON.stringify(state.globalSidebar || { isOpen: false, position: 'right', widgets: [] }));
        state.views.items[vId].globalDock = JSON.parse(JSON.stringify(state.globalDock || { widgets: ['dockPomoPill', 'dockExpensePill'] }));
        state.views.items[vId].updatedAt = Date.now();
      }
    },

    getViewsList() {
      this.ensureViews();
      const builtInOrder = ['base', 'student', 'athlete', 'finance', 'complete'];
      const items = Object.values(state.views.items || {});
      return items.sort((a, b) => {
        const ia = builtInOrder.indexOf(a.id);
        const ib = builtInOrder.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
    },

    getActiveView() {
      this.ensureViews();
      return state.views.items[state.views.activeViewId] || state.views.items.base;
    },

    switchVista(viewId, silent = false) {
      this.ensureViews();
      if (!state.views.items[viewId]) return false;

      // Guardar estado actual de la Vista saliente
      this.syncActiveViewFolder();

      // Cargar la Vista entrante ("Carpeta")
      const nextView = state.views.items[viewId];
      state.views.activeViewId = viewId;
      state.workspaces = JSON.parse(JSON.stringify(nextView.workspaces || []));
      if (state.workspaces.length === 0) {
        const fallback = buildViewObjectFromTemplate(nextView.templateKey || 'base');
        state.workspaces = fallback.workspaces;
      }
      state.activeWorkspaceId = (nextView.activeWorkspaceId && state.workspaces.some(w => w.id === nextView.activeWorkspaceId))
        ? nextView.activeWorkspaceId
        : state.workspaces[0].id;
      state.activeTab = Math.max(1, state.workspaces.findIndex(w => w.id === state.activeWorkspaceId) + 1);

      if (nextView.globalSidebar) {
        state.globalSidebar = JSON.parse(JSON.stringify(nextView.globalSidebar));
      }
      if (nextView.globalDock) {
        state.globalDock = JSON.parse(JSON.stringify(nextView.globalDock));
      }

      if (nextView.linkedPalette && typeof applyAccentPalette === 'function') {
        state.themePalette = nextView.linkedPalette;
        applyAccentPalette(nextView.linkedPalette);
      }
      if (nextView.linkedDensity && state.uiPreferences) {
        state.uiPreferences.density = nextView.linkedDensity;
        if (typeof app !== 'undefined' && typeof app.applyUiPreferences === 'function') {
          app.applyUiPreferences();
        }
      }

      this.mountActiveWorkspace();
      this.renderNavBar();
      if (typeof app !== 'undefined' && typeof app.renderViewSwitcherUI === 'function') {
        app.renderViewSwitcherUI();
      }
      if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
        try { window.renderApp(); } catch (_) {}
      }
      if (typeof app !== 'undefined' && typeof app.applyUiPreferences === 'function') {
        try { app.applyUiPreferences(); } catch (_) {}
      }
      if (window.GridEngine) {
        window.GridEngine.compactGrid(null, false);
        window.GridEngine.applyGridLayout();
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            try {
              if (window.GridEngine) window.GridEngine.applyGridLayout();
            } catch (_) {}
          });
        }
        if (state.ui && state.ui.isBoardEditMode) {
          window.GridEngine.renderBoardEditHandles();
          window.GridEngine.renderWidgetsDrawer();
        }
      }
      if (typeof saveUiOnly === 'function') saveUiOnly();
      else if (typeof saveState === 'function') saveState();

      if (!silent && typeof app !== 'undefined' && app.showToast) {
        app.showToast(`Vista "${nextView.name}" activada.`, 'success', 2000);
      }
      return true;
    },

    createCustomVista(name, sourceViewId = null) {
      this.ensureViews();
      this.syncActiveViewFolder();
      const src = (sourceViewId && state.views.items[sourceViewId]) ? state.views.items[sourceViewId] : this.getActiveView();
      const newId = 'view_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
      const cleanName = (name || '').trim() || 'Vista Personalizada';
      state.views.items[newId] = {
        id: newId,
        name: cleanName,
        description: `Basada en ${src ? src.name : 'tu configuración actual'}`,
        iconSvg: src ? src.iconSvg : ICONS.layers,
        isBuiltIn: false,
        templateKey: src ? src.templateKey : 'base',
        workspaces: JSON.parse(JSON.stringify(src ? src.workspaces : state.workspaces)),
        activeWorkspaceId: src ? src.activeWorkspaceId : state.activeWorkspaceId,
        globalSidebar: JSON.parse(JSON.stringify(src ? src.globalSidebar : state.globalSidebar)),
        globalDock: JSON.parse(JSON.stringify(src ? src.globalDock : state.globalDock)),
        updatedAt: Date.now()
      };
      this.switchVista(newId, true);
      if (typeof app !== 'undefined' && app.showToast) {
        app.showToast(`Vista "${cleanName}" creada.`, 'success');
      }
      return state.views.items[newId];
    },

    restoreVistaTemplate(viewId) {
      this.ensureViews();
      const target = state.views.items[viewId];
      if (!target) return false;
      const tplKey = target.templateKey || (VISTA_TEMPLATES[viewId] ? viewId : 'base');
      const fresh = buildViewObjectFromTemplate(tplKey);
      fresh.id = target.id;
      fresh.name = target.isBuiltIn ? fresh.name : target.name;
      fresh.isBuiltIn = !!target.isBuiltIn;
      state.views.items[viewId] = fresh;

      if (state.views.activeViewId === viewId) {
        state.workspaces = JSON.parse(JSON.stringify(fresh.workspaces));
        state.activeWorkspaceId = fresh.activeWorkspaceId;
        state.globalSidebar = JSON.parse(JSON.stringify(fresh.globalSidebar));
        state.globalDock = JSON.parse(JSON.stringify(fresh.globalDock));
        this.mountActiveWorkspace();
        this.renderNavBar();
        if (typeof renderApp === 'function') renderApp('all', { immediate: true });
        if (window.GridEngine) {
          window.GridEngine.compactGrid(null, false);
          window.GridEngine.applyGridLayout();
        }
      }
      if (typeof app !== 'undefined' && app.renderViewSwitcherUI) app.renderViewSwitcherUI();
      if (typeof saveState === 'function') saveState();
      if (typeof app !== 'undefined' && app.showToast) {
        app.showToast(`Plantilla de "${fresh.name}" restaurada.`, 'success');
      }
      return true;
    },

    deleteVista(viewId) {
      this.ensureViews();
      const target = state.views.items[viewId];
      if (!target || target.isBuiltIn) {
        if (typeof app !== 'undefined' && app.showToast) {
          app.showToast('Las Vistas predeterminadas no se eliminan; puedes restaurarlas cuando quieras.', 'warning');
        }
        return false;
      }
      const name = target.name;
      delete state.views.items[viewId];
      if (state.views.activeViewId === viewId) {
        this.switchVista('base', true);
      }
      if (typeof app !== 'undefined' && app.renderViewSwitcherUI) app.renderViewSwitcherUI();
      if (typeof saveState === 'function') saveState();
      if (typeof app !== 'undefined' && app.showToast) {
        app.showToast(`Vista "${name}" eliminada.`, 'info');
      }
      return true;
    },

    // Inicialización y migración transparente sin pérdida de datos
    ensureWorkspaces() {
      if (typeof state === 'undefined') return;
      this.ensureViews();

      if (!state.workspaces || !Array.isArray(state.workspaces) || state.workspaces.length === 0) {
        const activeView = this.getActiveView();
        state.workspaces = JSON.parse(JSON.stringify(activeView?.workspaces || convertWorkspacesForFormFactor(FACTORY_WORKSPACES_DESKTOP, FACTORY_WORKSPACES_MOBILE)));
      }

      if (!state.globalSidebar || typeof state.globalSidebar !== 'object') {
        state.globalSidebar = { isOpen: false, position: 'right', widgets: [] };
      }
      if (!Array.isArray(state.globalSidebar.widgets)) {
        state.globalSidebar.widgets = [];
      }

      state.workspaces.forEach(ws => {
        if (ws && Array.isArray(ws.sidebarWidgets) && ws.sidebarWidgets.length > 0) {
          ws.sidebarWidgets.forEach(wId => {
            if (!state.globalSidebar.widgets.includes(wId)) {
              state.globalSidebar.widgets.push(wId);
            }
          });
          ws.sidebarWidgets = [];
        }
      });

      if (!state.activeWorkspaceId || !state.workspaces.some(w => w.id === state.activeWorkspaceId)) {
        state.activeWorkspaceId = state.workspaces[0] ? state.workspaces[0].id : 'ws-1';
      }

      if (!state.globalDock) {
        state.globalDock = { widgets: ['dockPomoPill', 'dockExpensePill'] };
      }

      if (!this._shortcutsInitialized) {
        this.setupKeyboardShortcuts();
        this._shortcutsInitialized = true;
      }
    },

    getWorkspaces() {
      this.ensureWorkspaces();
      return state.workspaces.sort((a, b) => (a.order || 0) - (b.order || 0));
    },

    getActiveWorkspace() {
      this.ensureWorkspaces();
      const ws = state.workspaces.find(w => w.id === state.activeWorkspaceId);
      return ws || state.workspaces[0];
    },

    getWorkspaceById(id) {
      this.ensureWorkspaces();
      return state.workspaces.find(w => w.id === id) || null;
    },

    // CRUD de Ventanas ("Subcarpetas" dentro de la Vista activa)
    createWorkspace(name, iconSvg) {
      this.ensureWorkspaces();
      const newIndex = state.workspaces.length + 1;
      const newWs = {
        id: 'ws-' + Date.now(),
        name: name || ('Ventana ' + newIndex),
        iconSvg: iconSvg || ICONS.layers,
        order: newIndex,
        grid: {},
        sidebarWidgets: [],
        dockWidgets: []
      };

      this.syncPinnedWidgetsTo(newWs);
      state.workspaces.push(newWs);
      const isEditModeNow = Boolean(state.ui && state.ui.isBoardEditMode);
      if (!isEditModeNow) this.syncActiveViewFolder();
      this.switchWorkspace(newWs.id);
      if (!isEditModeNow && typeof saveState === 'function') saveState();
      return newWs;
    },

    renameWorkspace(id, newName) {
      const ws = this.getWorkspaceById(id);
      if (ws && newName && newName.trim()) {
        ws.name = newName.trim();
        const isEditModeNow = Boolean(state.ui && state.ui.isBoardEditMode);
        if (!isEditModeNow) this.syncActiveViewFolder();
        this.renderNavBar();
        if (!isEditModeNow) {
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else if (typeof saveState === 'function') saveState();
        }
      }
    },

    deleteWorkspace(id) {
      this.ensureWorkspaces();
      if (state.workspaces.length <= 1) {
        if (typeof app !== 'undefined' && app.showToast) {
          app.showToast('No puedes eliminar la única ventana existente en esta Vista.', 'warning');
        }
        return false;
      }

      const idx = state.workspaces.findIndex(w => w.id === id);
      if (idx !== -1) {
        const deletedWs = state.workspaces.splice(idx, 1)[0];
        if (deletedWs && deletedWs.grid && window.WidgetsRegistry) {
          Object.keys(deletedWs.grid).forEach(widgetId => {
            window.WidgetsRegistry.parkWidget(widgetId);
          });
        }
        if (state.activeWorkspaceId === id) {
          state.activeWorkspaceId = state.workspaces[0].id;
        }
        const isEditModeNow = Boolean(state.ui && state.ui.isBoardEditMode);
        if (!isEditModeNow) this.syncActiveViewFolder();
        this.renderNavBar();
        this.mountActiveWorkspace();
        if (typeof window.renderApp === 'function') window.renderApp();
        else if (typeof renderApp === 'function') renderApp();
        if (window.GridEngine) {
          window.GridEngine.compactGrid();
          window.GridEngine.applyGridLayout();
          if (isEditModeNow && typeof window.GridEngine.renderBoardEditHandles === 'function') {
            window.GridEngine.renderBoardEditHandles();
          }
        }
        if (!isEditModeNow) {
          if (typeof saveUiOnly === 'function') saveUiOnly();
          else if (typeof saveState === 'function') saveState();
        }
        return true;
      }
      return false;
    },

    duplicateWorkspace(id) {
      this.ensureWorkspaces();
      const source = this.getWorkspaceById(id);
      if (!source) return null;
      const newId = 'ws-' + Date.now();
      const duplicated = {
        id: newId,
        name: source.name + ' (Copia)',
        iconSvg: source.iconSvg || ICONS.layers,
        order: state.workspaces.length + 1,
        grid: JSON.parse(JSON.stringify(source.grid || {})),
        sidebarWidgets: JSON.parse(JSON.stringify(source.sidebarWidgets || [])),
        dockWidgets: JSON.parse(JSON.stringify(source.dockWidgets || []))
      };
      state.workspaces.push(duplicated);
      const isEditModeNow = Boolean(state.ui && state.ui.isBoardEditMode);
      if (!isEditModeNow) this.syncActiveViewFolder();
      this.switchWorkspace(newId);
      if (!isEditModeNow && typeof saveState === 'function') saveState();
      if (typeof app !== 'undefined' && app.safeToast) {
        app.safeToast('Ventana "' + duplicated.name + '" creada.', 'success');
      }
      return duplicated;
    },

    restoreFactoryWorkspaces() {
      const activeView = this.getActiveView();
      const viewName = activeView ? activeView.name : 'actual';
      const doRestore = () => {
        this.restoreVistaTemplate(activeView ? activeView.id : 'base');
        if (typeof app !== 'undefined' && state.ui && state.ui.isBoardEditMode) {
          if (app.renderBoardEditHandles) app.renderBoardEditHandles();
          if (app.renderWidgetsDrawer) app.renderWidgetsDrawer();
        }
      };

      if (typeof app !== 'undefined' && app.showConfirm) {
        app.showConfirm({
          title: 'Restaurar Plantilla de Vista',
          message: `¿Restablecer las ventanas de la Vista "${viewName}" a su diseño original predeterminado? Tus datos personales no se verán afectados.`,
          confirmText: 'Restaurar Vista',
          cancelText: 'Cancelar',
          isDanger: true
        }).then(confirmed => {
          if (confirmed) doRestore();
        });
      } else {
        doRestore();
      }
    },

    toggleWidgetPin(widgetId) {
      this.ensureWorkspaces();
      const currentWs = this.getActiveWorkspace();
      if (!currentWs || !currentWs.grid || !currentWs.grid[widgetId]) return;

      const cardCfg = currentWs.grid[widgetId];
      cardCfg.isPinned = !cardCfg.isPinned;

      if (cardCfg.isPinned) {
        state.workspaces.forEach(ws => {
          if (ws.id !== currentWs.id) {
            if (!ws.grid) ws.grid = {};
            ws.grid[widgetId] = JSON.parse(JSON.stringify(cardCfg));
            if (window.GridEngine) {
              try {
                window.GridEngine.resolveGridCollisions(ws.grid, widgetId);
                window.GridEngine.compactGrid(ws.grid);
              } catch (_) {}
            }
          }
        });
      } else {
        state.workspaces.forEach(ws => {
          if (ws.id !== currentWs.id && ws.grid && ws.grid[widgetId]) {
            ws.grid[widgetId].isPinned = false;
          }
        });
      }

      const isEditModeNow = Boolean(state && state.ui && state.ui.isBoardEditMode);
      if (!isEditModeNow) {
        this.syncActiveViewFolder();
      }
      if (window.GridEngine) {
        try {
          window.GridEngine.resolveGridCollisions(currentWs.grid, widgetId);
          window.GridEngine.compactGrid(currentWs.grid);
          window.GridEngine.applyGridLayout();
          if (isEditModeNow) {
            window.GridEngine.renderBoardEditHandles();
          }
        } catch (_) {}
      }
      if (!isEditModeNow && typeof saveState === 'function') saveState();
    },

    syncPinnedWidgetsTo(targetWs) {
      const currentWs = this.getActiveWorkspace();
      if (!currentWs || !currentWs.grid) return;

      Object.keys(currentWs.grid).forEach(widgetId => {
        if (currentWs.grid[widgetId].isPinned) {
          targetWs.grid[widgetId] = JSON.parse(JSON.stringify(currentWs.grid[widgetId]));
        }
      });
      if (window.GridEngine) {
        try {
          window.GridEngine.resolveGridCollisions(targetWs.grid, null);
          window.GridEngine.compactGrid(targetWs.grid);
        } catch (_) {}
      }
    },

    switchWorkspace(targetId) {
      this.ensureWorkspaces();
      if (state.activeWorkspaceId === targetId) return;

      const toWs = this.getWorkspaceById(targetId);
      if (!toWs) return;

      state.activeWorkspaceId = targetId;
      const targetIndex = state.workspaces.findIndex(w => w.id === targetId);
      if (targetIndex !== -1) {
        state.activeTab = targetIndex + 1;
      }

      const isEditModeNow = Boolean(state.ui && state.ui.isBoardEditMode);
      if (!isEditModeNow) this.syncActiveViewFolder();
      this.mountActiveWorkspace({ skipGridApply: true });
      this.renderNavBar();
      if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
        try { window.renderApp(); } catch (e) { console.error('Error in renderApp from switchWorkspace:', e); }
      } else if (typeof renderApp === 'function') {
        try { renderApp(); } catch (e) { console.error('Error in renderApp from switchWorkspace:', e); }
      }
      if (typeof app !== 'undefined' && app.compactGrid) {
        app.compactGrid(null, false);
      } else if (typeof app !== 'undefined' && app.applyGridLayout) {
        app.applyGridLayout();
      }
      if (typeof app !== 'undefined' && isEditModeNow) {
        if (typeof app.renderBoardEditHandles === 'function') app.renderBoardEditHandles();
        if (typeof app.renderWidgetsDrawer === 'function') app.renderWidgetsDrawer();
      }
      if (!isEditModeNow) {
        if (typeof saveUiOnly === 'function') saveUiOnly();
        else if (typeof saveState === 'function') saveState();
      }
    },

    switchWorkspaceByIndex(index) {
      this.ensureWorkspaces();
      const workspaces = this.getWorkspaces();
      if (workspaces && workspaces[index]) {
        this.switchWorkspace(workspaces[index].id);
        return true;
      }
      return false;
    },

    // Render dinámico de barra inferior móvil unificada (Ventanas + Botón rápido + Vista)
    renderMobileNavBar() {
      const mobileBar = document.getElementById('mobileBottomTabBar');
      if (!mobileBar) return;
      const workspaces = this.getWorkspaces();
      const activeWsId = state.activeWorkspaceId;

      const buttonsHtml = workspaces.map(ws => {
        const isActive = ws.id === activeWsId;
        const icon = ws.iconSvg || ICONS.layers;
        let dispName = ws.name || '';
        if (workspaces.length >= 4 && dispName.length > 10) {
          const shortMap = {
            'Hoy y Enfoque': 'Hoy',
            'Horario y Metas': 'Horario',
            'Finanzas Pro': 'Finanzas',
            'Rendimiento': 'Progreso',
            'Agenda y Listas': 'Agenda',
            'Finanzas y Metas': 'Finanzas'
          };
          dispName = shortMap[dispName] || dispName.split(' ')[0];
        }
        return `
          <button type="button" onclick="app.switchWorkspace('${ws.id}')" title="${typeof escapeHtml === 'function' ? escapeHtml(ws.name) : ws.name}" class="flex-1 min-w-0 min-h-[42px] flex flex-col items-center justify-center py-1 px-1 rounded-xl transition ${isActive ? 'text-theme-main bg-theme-soft/75 font-bold' : 'text-stone-500 dark:text-slate-400 font-semibold'}">
            <span class="w-4 h-4 mb-0.5 flex items-center justify-center shrink-0">${icon}</span>
            <span class="text-[9.5px] tracking-tight truncate max-w-full">${typeof escapeHtml === 'function' ? escapeHtml(dispName) : dispName}</span>
          </button>
        `;
      }).join('');

      const pomoRunning = !!(state && state.pomo && state.pomo.isRunning);
      const quickBtnHtml = `
        <button id="mobileQuickActionsBtn" type="button" onclick="app.toggleMobileQuickActions()" class="shrink-0 min-w-[44px] min-h-[42px] px-2.5 py-1 rounded-xl bg-theme-accent text-white font-bold shadow-md flex flex-col items-center justify-center relative active:scale-95 transition cursor-pointer" title="Acciones rápidas (Pomodoro, Gasto, Tarea, Cierre)">
          <span id="mobileQuickPomoDot" class="${pomoRunning ? '' : 'hidden'} absolute top-1 right-1 w-2 h-2 rounded-full bg-white animate-pulse"></span>
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          <span class="text-[8.5px] tracking-tight leading-none mt-0.5">Más</span>
        </button>
      `;

      const activeView = this.getActiveView();
      const viewBtnHtml = `
        <button type="button" onclick="app.openViewSwitcherPopover(event)" class="shrink-0 min-h-[42px] flex flex-col items-center justify-center py-1 px-2 rounded-xl border border-theme/30 subpanel-bg text-theme-main font-bold cursor-pointer" title="Cambiar Vista">
          <span class="w-4 h-4 mb-0.5 flex items-center justify-center">${activeView?.iconSvg || ICONS.layers}</span>
          <span class="text-[9px] tracking-tight truncate max-w-[46px]">Vista</span>
        </button>
      `;

      mobileBar.innerHTML = buttonsHtml + quickBtnHtml + viewBtnHtml;
    },

    isWidgetHiddenByAcademicMode(widgetId) {
      if (!ACADEMIC_ONLY_WIDGET_IDS.has(widgetId)) return false;
      if (typeof state === 'undefined' || !state) return false;
      if (state.ui && state.ui.isBoardEditMode) return false;
      return state.academicMode === 'no_classes' || (state.enabledModules && state.enabledModules.academic === false);
    },

    // Monta los widgets de la ventana activa en el grid principal mediante Reparenting
    mountActiveWorkspace(opts = {}) {
      if (typeof window !== 'undefined' && window.AnalyticsCharts && typeof window.AnalyticsCharts.hideTooltip === 'function') {
        window.AnalyticsCharts.hideTooltip();
      }
      this.ensureWorkspaces();
      const ws = this.getActiveWorkspace();
      const gridContainer = document.getElementById('workspaceGrid') || document.getElementById('tab1MainGrid');
      if (!gridContainer || !window.WidgetsRegistry) return;

      const tab1 = document.getElementById('tab1');
      if (tab1) tab1.classList.remove('hidden');
      for (let i = 2; i <= 4; i++) {
        const tabOther = document.getElementById('tab' + i);
        if (tabOther) tabOther.classList.add('hidden');
      }

      const activeWidgets = (ws && ws.grid) ? ws.grid : {};
      // Filtrar siempre cualquier subpanel legado como weekTableContainer
      if (activeWidgets.weekTableContainer) delete activeWidgets.weekTableContainer;

      const activeIds = Object.keys(activeWidgets).filter(id => !this.isWidgetHiddenByAcademicMode(id));
      const sidebarWidgets = ((state.globalSidebar && Array.isArray(state.globalSidebar.widgets)) ? state.globalSidebar.widgets : [])
        .filter(id => !this.isWidgetHiddenByAcademicMode(id));
      const dockWidgets = (ws && ws.dockWidgets) ? ws.dockWidgets : [];
      const mountedInWorkspace = new Set([...activeIds, ...sidebarWidgets]);

      Array.from(gridContainer.children).forEach(child => {
        if (child.id && !activeIds.includes(child.id) && window.WidgetsRegistry && window.WidgetsRegistry.getWidgetDef(child.id)) {
          window.WidgetsRegistry.parkWidget(child.id);
          child.style.opacity = '1';
        }
      });

      window.WidgetsRegistry.parkInactiveWidgets(Array.from(mountedInWorkspace));

      dockWidgets.forEach(wId => {
        if (!mountedInWorkspace.has(wId)) {
          window.WidgetsRegistry.parkWidget(wId);
        }
      });

      activeIds.forEach(widgetId => {
        const el = window.WidgetsRegistry.mountWidget(widgetId, gridContainer);
        if (el) {
          const cfg = activeWidgets[widgetId];
          if (cfg && cfg.compact) {
            el.classList.add('card-mode-compact');
          } else {
            el.classList.remove('card-mode-compact');
          }
          el.setAttribute('data-cols', String(cfg && cfg.colSpan ? cfg.colSpan : 12));
        }
      });

      const sidebarContainer = document.getElementById('sidebarWidgetsContainer');
      const sidebar = document.getElementById('workspaceSidebar');
      if (sidebar && state.globalSidebar) {
        const sbW = Math.max(260, Math.min(480, Number(state.globalSidebar.width) || 320));
        document.documentElement.style.setProperty('--sidebar-width', sbW + 'px');
      }
      if (sidebarContainer) {
        // Desempaquetar widgets reales alojados dentro de .sidebar-box-shell antes de re-montar
        Array.from(sidebarContainer.querySelectorAll('.sidebar-box-body > *')).forEach(inner => {
          if (inner.getAttribute('data-is-clone') === 'true') {
            inner.remove();
          } else if (inner.id && window.WidgetsRegistry) {
            window.WidgetsRegistry.parkWidget(inner.id);
          }
        });
        Array.from(sidebarContainer.children).forEach(child => {
          if (child.classList.contains('sidebar-box-shell')) {
            child.remove();
          } else if (child.getAttribute('data-is-clone') === 'true') {
            child.remove();
          } else if (child.id && (!sidebarWidgets.includes(child.id) || activeWidgets[child.id])) {
            window.WidgetsRegistry.parkWidget(child.id);
          }
        });

        const boxStates = (state.globalSidebar && state.globalSidebar.boxStates) || {};
        sidebarWidgets.forEach((widgetId, idx) => {
          const def = (window.WidgetsRegistry && window.WidgetsRegistry.getWidgetDef) ? window.WidgetsRegistry.getWidgetDef(widgetId) : { name: widgetId };
          const bs = boxStates[widgetId] || { collapsed: (idx > 0 && sidebarWidgets.length > 1), size: 'auto', heightPx: null };

          const shell = document.createElement('div');
          shell.className = 'sidebar-box-shell';
          shell.setAttribute('data-sb-widget', widgetId);
          shell.setAttribute('data-sb-collapsed', bs.collapsed ? 'true' : 'false');
          shell.setAttribute('data-sb-size', bs.heightPx ? 'custom' : (bs.size || 'auto'));

          const bar = document.createElement('div');
          bar.className = 'px-2.5 py-1.5 flex items-center justify-between gap-1.5 border-b border-theme/15 text-[10.5px] select-none';
          const sz = bs.heightPx ? 'custom' : (bs.size || 'auto');
          bar.innerHTML = `
            <button type="button" onclick="app.toggleSidebarBoxCollapse('${widgetId}')" class="flex items-center gap-1.5 font-bold text-stone-700 dark:text-slate-200 truncate cursor-pointer hover:text-theme-main">
              <span class="font-mono text-[10px] opacity-70">${bs.collapsed ? '▸' : '▾'}</span>
              <span class="truncate">${def.name || widgetId}</span>
            </button>
            <div class="flex items-center gap-0.5 shrink-0 font-mono text-[9px]">
              <button type="button" onclick="app.setSidebarBoxSize('${widgetId}', 's')" class="px-1.5 py-0.5 rounded ${sz === 's' ? 'bg-theme-main text-white font-bold' : 'text-stone-500 dark:text-slate-400 hover:bg-theme-soft'} cursor-pointer" title="Altura compacta">S</button>
              <button type="button" onclick="app.setSidebarBoxSize('${widgetId}', 'm')" class="px-1.5 py-0.5 rounded ${sz === 'm' ? 'bg-theme-main text-white font-bold' : 'text-stone-500 dark:text-slate-400 hover:bg-theme-soft'} cursor-pointer" title="Altura media">M</button>
              <button type="button" onclick="app.setSidebarBoxSize('${widgetId}', 'auto')" class="px-1.5 py-0.5 rounded ${sz === 'auto' ? 'bg-theme-main text-white font-bold' : 'text-stone-500 dark:text-slate-400 hover:bg-theme-soft'} cursor-pointer" title="Altura automática">Auto</button>
            </div>
          `;

          const body = document.createElement('div');
          body.className = 'sidebar-box-body';
          if (bs.heightPx && !bs.collapsed) {
            body.style.height = bs.heightPx + 'px';
          }

          let sEl;
          if (activeWidgets[widgetId] && window.WidgetsRegistry.mountWidgetClone) {
            sEl = window.WidgetsRegistry.mountWidgetClone(widgetId, body, 'sidebar');
          } else {
            sEl = window.WidgetsRegistry.mountWidget(widgetId, body);
          }
          if (sEl) {
            sEl.setAttribute('data-cols', '3');
          }

          const vHandle = document.createElement('div');
          vHandle.className = 'sidebar-box-vresize';
          vHandle.title = 'Arrastra para ajustar la altura de esta caja';
          vHandle.onpointerdown = (ev) => {
            if (typeof app !== 'undefined' && app.startSidebarBoxVResize) app.startSidebarBoxVResize(ev, widgetId);
          };

          shell.appendChild(bar);
          shell.appendChild(body);
          shell.appendChild(vHandle);
          sidebarContainer.appendChild(shell);
        });
        if (window.WidgetsRegistry && window.WidgetsRegistry.syncAllClones) {
          window.WidgetsRegistry.syncAllClones();
        }
        if (state.ui && state.ui.isBoardEditMode && window.GridEngine && typeof window.GridEngine.renderBoardEditHandles === 'function') {
          window.GridEngine.renderBoardEditHandles();
        }
      }

      if (sidebar && !(state.ui && state.ui.isBoardEditMode)) {
        const isOpen = !!(state.globalSidebar && state.globalSidebar.isOpen);
        if (isOpen) {
          sidebar.classList.remove('hidden', 'sidebar-collapsed');
          sidebar.classList.add('sidebar-open');
          document.body.classList.add('sidebar-view-open');
        } else {
          sidebar.classList.remove('sidebar-open');
          sidebar.classList.add('hidden', 'sidebar-collapsed');
          document.body.classList.remove('sidebar-view-open');
        }
      }

      const pullTab = document.getElementById('sidebarPullTab');
      if (pullTab && sidebar) {
        pullTab.style.display = (sidebar.classList.contains('sidebar-open') && !sidebar.classList.contains('hidden')) ? 'none' : '';
      }

      this.renderMobileNavBar();

      // Asegurar render inmediato de widgets de Ola 2A/2B al montar o restablecer ventana
      if (typeof app !== 'undefined') {
        try {
          if (mountedInWorkspace.has('financeCashflowCard') && typeof app.renderFinanceCashflowCard === 'function') app.renderFinanceCashflowCard();
          if (mountedInWorkspace.has('tab3FinanceAnalysisCard') && typeof app.renderFinanceAnalysisPanel === 'function') app.renderFinanceAnalysisPanel();
          if (mountedInWorkspace.has('biometricsCheckinCard') && typeof app.renderBiometricsCheckinCard === 'function') app.renderBiometricsCheckinCard();
          if (mountedInWorkspace.has('todayTimelineCard') && typeof app.renderTodayTimelineCard === 'function') app.renderTodayTimelineCard();
          if (mountedInWorkspace.has('focusHistoryCard') && typeof app.renderFocusHistoryCard === 'function') app.renderFocusHistoryCard();
        } catch (_) {}
      }

      if (!opts.skipGridApply && window.GridEngine && typeof window.GridEngine.compactGrid === 'function') {
        try {
          window.GridEngine.compactGrid(ws.grid, false);
          window.GridEngine.applyGridLayout();
        } catch (_) {}
      }

      if (window.GridEngine && typeof window.GridEngine.renderDockWidgets === 'function') {
        try {
          window.GridEngine.renderDockWidgets();
        } catch (_) {}
      }

      if (state.ui && state.ui.isBoardEditMode && window.GridEngine) {
        try {
          if (window.GridEngine.renderBoardEditHandles) window.GridEngine.renderBoardEditHandles();
          if (window.GridEngine.renderWidgetsDrawer) window.GridEngine.renderWidgetsDrawer();
        } catch (_) {}
      }
    },

    renderNavBar() {
      const navContainer = document.getElementById('workspacesNavBar');
      if (!navContainer) return;

      const workspaces = this.getWorkspaces();
      navContainer.innerHTML = '';

      workspaces.forEach((ws, idx) => {
        const isActive = ws.id === state.activeWorkspaceId;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.onclick = () => this.switchWorkspace(ws.id);
        btn.oncontextmenu = (e) => {
          e.preventDefault();
          if (typeof app !== 'undefined' && app.openWorkspaceTabContextMenu) {
            app.openWorkspaceTabContextMenu(e, ws.id);
          }
        };
        btn.className = isActive
          ? 'px-3 py-1.5 rounded-xl bg-theme-main text-white font-bold text-xs flex items-center gap-1.5 shadow-sm border border-theme transition whitespace-nowrap cursor-pointer'
          : 'px-3 py-1.5 rounded-xl hover:bg-theme-soft text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white font-semibold text-xs flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer';

        btn.innerHTML = `
          <span class="shrink-0 ${isActive ? 'text-white' : 'text-theme-main'} opacity-90">${ws.iconSvg || ''}</span>
          <span class="truncate max-w-[130px]">${ws.name}</span>
          <kbd class="hidden md:inline px-1 py-0.2 rounded ${isActive ? 'bg-black/25 text-white' : 'bg-stone-200 dark:bg-slate-800 text-stone-600 dark:text-slate-400'} text-[9px] font-mono opacity-80">${idx + 1}</kbd>
        `;
        navContainer.appendChild(btn);
      });

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.onclick = () => this.promptCreateWorkspace();
      addBtn.title = 'Crear nueva ventana en esta Vista';
      addBtn.className = 'w-7 h-7 rounded-xl bg-theme-soft/50 hover:bg-theme-main text-theme-main hover:text-white border border-theme/30 flex items-center justify-center font-bold text-sm transition cursor-pointer shrink-0';
      addBtn.innerHTML = '+';
      navContainer.appendChild(addBtn);

      const editNavContainer = document.getElementById('boardEditWorkspacesTabs');
      if (editNavContainer) {
        editNavContainer.innerHTML = '';
        workspaces.forEach((ws, idx) => {
          const isActive = ws.id === state.activeWorkspaceId;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.onclick = () => this.switchWorkspace(ws.id);
          btn.oncontextmenu = (e) => {
            e.preventDefault();
            if (typeof app !== 'undefined' && app.openWorkspaceTabContextMenu) {
              app.openWorkspaceTabContextMenu(e, ws.id);
            }
          };
          btn.className = isActive
            ? 'px-2 py-0.5 rounded-lg bg-theme-main text-white font-bold text-[11px] flex items-center gap-1 shadow-xs border border-theme transition cursor-pointer whitespace-nowrap'
            : 'px-2 py-0.5 rounded-lg bg-theme-soft text-stone-700 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white font-semibold text-[11px] flex items-center gap-1 border border-theme/20 transition cursor-pointer whitespace-nowrap';
          btn.innerHTML = `<span class="truncate max-w-[90px]">${ws.name}</span><kbd class="px-1 rounded bg-black/20 text-[9px] font-mono opacity-70">${idx + 1}</kbd>`;
          editNavContainer.appendChild(btn);
        });

        const addEditBtn = document.createElement('button');
        addEditBtn.type = 'button';
        addEditBtn.onclick = () => this.promptCreateWorkspace();
        addEditBtn.title = 'Crear nueva ventana';
        addEditBtn.className = 'w-5 h-5 rounded-lg bg-theme-soft text-theme-main hover:bg-theme-main hover:text-white border border-theme/30 flex items-center justify-center font-bold text-xs transition cursor-pointer shrink-0';
        addEditBtn.innerHTML = '+';
        editNavContainer.appendChild(addEditBtn);
      }

      this.renderMobileNavBar();
    },

    promptCreateWorkspace() {
      if (typeof app !== 'undefined' && app.showPrompt) {
        app.showPrompt({
          title: 'Nueva Ventana',
          message: 'Escribe el nombre de la nueva ventana dentro de esta Vista:',
          placeholder: 'Ej. Estudio Intensivo'
        }).then(val => {
          if (val && val.trim()) {
            this.createWorkspace(val.trim());
          }
        });
      }
    },

    setupKeyboardShortcuts() {}
  };
})();

if (typeof window !== 'undefined') {
  window.WorkspacesManager = WorkspacesManager;
}
if (typeof global !== 'undefined') {
  global.WorkspacesManager = WorkspacesManager;
}
