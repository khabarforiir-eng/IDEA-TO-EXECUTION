import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  BookOpen,
  ChevronDown,
  Compass,
  FileText,
  GanttChartSquare,
  GitBranch,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  EXECUTION_LEVELS,
  I2E_GATES,
  I2E_STAGES,
  METHODOLOGY_META,
  getRequiredActivitiesForLevel,
} from './data/i2eMethodology';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createAuditLog,
  createLesson,
  createMethodologyVersion,
  createProject,
  createSampleProject,
  deleteProject,
  deleteSubItem,
  ensureUserProfile,
  listMethodologyVersions,
  listProjects,
  loadProjectWorkspace,
  saveActivityStatus,
  saveChangeRequest,
  saveDocument,
  saveGateDecision,
  saveHypothesis,
  saveKpi,
  saveRisk,
  saveStakeholder,
  saveTraceability,
  saveWbsItem,
  updateProject,
  type ProjectWorkspaceBundle,
} from './lib/i2eService';
import type {
  ActivityStatus,
  GateCode,
  GateDecisionValue,
  MethodologyVersionRecord,
  ProjectRecord,
  WorkspaceSection,
} from './types/i2e';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewProjectModal } from './components/NewProjectModal';
import { OverviewView } from './components/OverviewView';
import { LifecycleView } from './components/LifecycleView';
import { DocumentsView } from './components/DocumentsView';
import { GatesView } from './components/GatesView';
import { PlanningView } from './components/PlanningView';
import { GovernanceView } from './components/GovernanceView';
import { MonitoringView } from './components/MonitoringView';
import { AiAssistantView } from './components/AiAssistantView';
import { MethodologyView } from './components/MethodologyView';
import { GuidedFlowView } from './components/GuidedFlowView';

const PRIMARY_NAV: { id: WorkspaceSection; label: string; icon: typeof LayoutDashboard; needsProject: boolean }[] = [
  { id: 'guided', label: 'مسیر گام‌به‌گام هوشمند', icon: Compass, needsProject: true },
  { id: 'overview', label: 'داشبورد و سبد پروژه‌ها', icon: LayoutDashboard, needsProject: false },
];

const ADVANCED_NAV: { id: WorkspaceSection; label: string; icon: typeof LayoutDashboard; needsProject: boolean }[] = [
  { id: 'lifecycle', label: 'جزئیات ۱۰ مرحله و فرضیات', icon: Layers, needsProject: true },
  { id: 'documents', label: 'مرکز ۸۰ سند استاندارد', icon: FileText, needsProject: true },
  { id: 'gates', label: 'دروازه‌های G0 تا G7', icon: ShieldCheck, needsProject: true },
  { id: 'planning', label: 'WBS و زمان‌بندی', icon: GanttChartSquare, needsProject: true },
  { id: 'governance', label: 'ریسک، تغییر و ردیابی', icon: GitBranch, needsProject: true },
  { id: 'monitoring', label: 'پایش، EVM و KPIها', icon: Activity, needsProject: true },
  { id: 'ai', label: 'دستیار تحلیلی آزاد AI', icon: Sparkles, needsProject: true },
  { id: 'methodology', label: 'نسخه‌بندی متدولوژی', icon: BookOpen, needsProject: false },
];

const ALL_NAV_ITEMS = [...PRIMARY_NAV, ...ADVANCED_NAV];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dark, setDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [section, setSection] = useState<WorkspaceSection>('guided');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState(1);
  const [initialDocKey, setInitialDocKey] = useState<string | null>(null);
  const [autoRunToken, setAutoRunToken] = useState(0);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [bundle, setBundle] = useState<ProjectWorkspaceBundle | null>(null);
  const [methodologyVersions, setMethodologyVersions] = useState<MethodologyVersionRecord[]>([]);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [creatingSample, setCreatingSample] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [globalError, setGlobalError] = useState('');

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          await ensureUserProfile();
        } catch (err) {
          console.error(err);
        }
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const refreshProjects = useCallback(async (preferredId?: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    setLoadingProjects(true);
    setGlobalError('');
    try {
      let [prjs, vers] = await Promise.all([
        listProjects(),
        listMethodologyVersions(),
      ]);

      const seedKey = `i2e_default_sample_seeded_v2_${currentUser.uid}`;
      const alreadySeeded =
        typeof window !== 'undefined' && window.localStorage.getItem(seedKey) === '1';

      if (prjs.length === 0 && !alreadySeeded && !preferredId) {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(seedKey, '1');
        }
        try {
          const sampleId = await createSampleProject();
          prjs = await listProjects();
          preferredId = sampleId;
        } catch (seedErr) {
          setGlobalError(
            seedErr instanceof Error
              ? `خطا در ایجاد خودکار پروژه نمونه: ${seedErr.message}`
              : 'خطا در ایجاد خودکار پروژه نمونه.',
          );
        }
      }

      setProjects(prjs);
      setMethodologyVersions(vers);
      const nextId = preferredId && prjs.some((p) => p.id === preferredId)
        ? preferredId
        : activeProjectId && prjs.some((p) => p.id === activeProjectId)
          ? activeProjectId
          : prjs[0]?.id ?? null;
      setActiveProjectId(nextId);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'خطا در بارگذاری پروژه‌ها.');
    } finally {
      setLoadingProjects(false);
    }
  }, [activeProjectId]);

  const refreshBundle = useCallback(async (projectId: string) => {
    if (!auth.currentUser) return;
    setLoadingBundle(true);
    setGlobalError('');
    try {
      const data = await loadProjectWorkspace(projectId);
      setBundle(data);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات پروژه.');
    } finally {
      setLoadingBundle(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void refreshProjects();
    } else if (authReady && !user) {
      setProjects([]);
      setActiveProjectId(null);
      setBundle(null);
      setMethodologyVersions([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (authReady && user && activeProjectId) {
      void refreshBundle(activeProjectId);
    } else {
      setBundle(null);
    }
  }, [authReady, user, activeProjectId, refreshBundle]);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;

  const handleSignIn = async () => {
    setGlobalError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'ورود با حساب گوگل ناموفق بود.');
    }
  };

  const handleNavigate = (next: WorkspaceSection, stageNumber?: number) => {
    setSection(next);
    if (stageNumber) setSelectedStage(stageNumber);
    setMobileMenuOpen(false);
  };

  const handleCreateProject = async (
    data: Parameters<typeof createProject>[0],
    autoStartAi = false,
  ) => {
    const newId = await createProject(data);
    await refreshProjects(newId);
    setSelectedStage(1);
    setSection('guided');
    if (autoStartAi) {
      setAutoRunToken((t) => t + 1);
    }
  };

  const handleAdvanceStage = async (nextStageNumber: number, completedStageNumber: number) => {
    if (!activeProject) return;
    const nextStage = Math.max(activeProject.currentStageNumber, nextStageNumber);
    const minStageProgress = Math.round((completedStageNumber / 10) * 100);
    const nextProgress = Math.min(100, Math.max(activeProject.progressPercent, minStageProgress));
    await updateProject(activeProject.id, {
      currentStageNumber: nextStage,
      progressPercent: nextProgress,
      status: completedStageNumber >= 10 ? 'completed' : activeProject.status,
    });
    await refreshProjects(activeProject.id);
  };

  const handleCreateSample = async () => {
    setCreatingSample(true);
    setGlobalError('');
    try {
      const newId = await createSampleProject();
      await refreshProjects(newId);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'خطا در ایجاد پروژه نمونه.');
    } finally {
      setCreatingSample(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    await refreshProjects();
  };

  const handleToggleActivity = async (
    stageNumber: number,
    stageCode: string,
    activityCode: string,
    nextStatus: ActivityStatus,
    assignee: string,
    notes: string,
  ) => {
    if (!activeProject || !bundle) return;
    const actId = `${stageCode}-${activityCode}`;
    const existing = bundle.activities.find((a) => a.id === actId);
    const prevCompleted = bundle.activities.filter((a) => a.status === 'completed').length;
    const delta =
      (nextStatus === 'completed' ? 1 : 0) - (existing?.status === 'completed' ? 1 : 0);
    const nextCompleted = Math.max(0, prevCompleted + delta);
    const reqTotal = Math.max(1, getRequiredActivitiesForLevel(activeProject.executionLevel));
    const nextProg = Math.min(100, Math.round((nextCompleted / reqTotal) * 100));

    await saveActivityStatus(
      activeProject.id,
      stageNumber,
      stageCode,
      activityCode,
      nextStatus,
      assignee,
      notes,
      Boolean(existing),
      nextCompleted,
      nextProg,
    );
    await Promise.all([refreshBundle(activeProject.id), refreshProjects(activeProject.id)]);
  };

  const handleSaveDocument = async (
    payload: Parameters<typeof saveDocument>[1],
    exists: boolean,
  ) => {
    if (!activeProject || !bundle) return;
    const prev = bundle.documents.find((d) => d.docKey === payload.docKey);
    const prevApproved = bundle.documents.filter((d) => d.status === 'Approved').length;
    const delta =
      (payload.status === 'Approved' ? 1 : 0) - (prev?.status === 'Approved' ? 1 : 0);
    const nextApproved = Math.max(0, prevApproved + delta);

    await saveDocument(activeProject.id, payload, exists, nextApproved);
    await Promise.all([refreshBundle(activeProject.id), refreshProjects(activeProject.id)]);
  };

  const handleSaveGate = async (
    gateCode: GateCode,
    decision: GateDecisionValue,
    decidedBy: string,
    rationale: string,
    criteriaChecked: string[],
    exists: boolean,
  ) => {
    if (!activeProject) return;
    const gateDef = I2E_GATES.find((g) => g.code === gateCode)!;
    const nextApproved =
      decision === 'go'
        ? Array.from(new Set([...activeProject.approvedGates, gateCode]))
        : activeProject.approvedGates.filter((g) => g !== gateCode);

    const nextStage =
      decision === 'go' && gateDef.stageNumber >= activeProject.currentStageNumber
        ? Math.min(10, gateDef.stageNumber + 1)
        : activeProject.currentStageNumber;

    const nextStatus: ProjectRecord['status'] =
      decision === 'kill'
        ? 'killed'
        : decision === 'hold'
          ? 'on_hold'
          : decision === 'go' && gateCode === 'CLOSURE'
            ? 'closed'
            : 'active';

    await saveGateDecision(
      activeProject.id,
      gateCode,
      decision,
      decidedBy,
      rationale,
      criteriaChecked,
      exists,
      nextApproved,
      nextStage,
      nextStatus,
    );
    await Promise.all([refreshBundle(activeProject.id), refreshProjects(activeProject.id)]);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-400">
        در حال آماده‌سازی سامانه I2E...
      </div>
    );
  }

  // Unauthenticated Executive Sign-In Screen
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-8 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            سامانه جامع I2E
          </div>
          <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex dark:text-slate-400">
            <a href="#stages" className="hover:text-slate-900 whitespace-nowrap shrink-0 dark:hover:text-slate-100">۱۰ مرحله</a>
            <a href="#architecture" className="hover:text-slate-900 whitespace-nowrap shrink-0 dark:hover:text-slate-100">ساختار</a>
            <a href="#levels" className="hover:text-slate-900 whitespace-nowrap shrink-0 dark:hover:text-slate-100">سطوح اجرا</a>
          </nav>
          <button
            type="button"
            onClick={handleSignIn}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            ورود با گوگل
          </button>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-16">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {METHODOLOGY_META.code} · {METHODOLOGY_META.status}
            </p>
            <h1 className="mt-4 text-3xl font-bold leading-snug text-slate-900 sm:text-5xl sm:leading-tight dark:text-slate-100">
              تبدیل نظام‌مند ایده خام به پروژه طراحی‌شده، مصوب، اجراشده و ارزیابی‌شده
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 dark:text-slate-400">
              نرم‌افزار یکپارچه مدیریت چرخه عمر ایده و پروژه بر اساس سند مادر I2E؛ شامل ۱۰ مرحله عملیاتی، ۸۰ الگوی سند استاندارد، ۸ دروازه تصمیم‌گیری، مدیریت ریسک و تغییر، ردیابی دوطرفه الزامات، پایش EVM و دستیار هوشمند کنترل‌شده.
            </p>

            {globalError && (
              <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {globalError}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleSignIn}
                className="rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                ورود به فضای کار ابری با حساب گوگل
              </button>
            </div>
          </div>

          <div
            id="architecture"
            className="mt-16 grid grid-cols-2 gap-4 border-y border-slate-200 py-8 sm:grid-cols-4 dark:border-slate-800"
          >
            <div>
              <div className="text-3xl font-bold tabular-nums">۱۰</div>
              <div className="mt-1 text-xs text-slate-500">مرحله اصلی چرخه عمر</div>
            </div>
            <div>
              <div className="text-3xl font-bold tabular-nums">۸۰</div>
              <div className="mt-1 text-xs text-slate-500">الگوی سند شماره‌گذاری‌شده</div>
            </div>
            <div>
              <div className="text-3xl font-bold tabular-nums">۸</div>
              <div className="mt-1 text-xs text-slate-500">دروازه تصمیم‌گیری (G0 تا G7)</div>
            </div>
            <div>
              <div className="text-3xl font-bold tabular-nums">۳</div>
              <div className="mt-1 text-xs text-slate-500">سطح اجرا (Lite / Standard / Enterprise)</div>
            </div>
          </div>

          <section id="stages" className="mt-14">
            <h2 className="text-xl font-bold">معماری ده‌مرحله‌ای فرایند I2E</h2>
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {I2E_STAGES.map((st) => (
                <div
                  key={st.code}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="ltr-code text-xs text-slate-500">{st.code}</div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {st.shortTitleFa}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {st.activities.length} فعالیت · {st.docKeys.length} سند
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section id="levels" className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
            {Object.values(EXECUTION_LEVELS).map((lvl) => (
              <div
                key={lvl.label}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="ltr-code text-xs font-semibold text-slate-500">{lvl.label}</div>
                <h3 className="mt-1.5 text-base font-bold">{lvl.subtitle}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {lvl.description}
                </p>
              </div>
            ))}
          </section>
        </main>
      </div>
    );
  }

  const activeNavLabel = ALL_NAV_ITEMS.find((n) => n.id === section)?.label || '';

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Desktop Sidebar (RTL Right Side) */}
        <aside className="hidden w-64 shrink-0 flex-col border-l border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-16 items-center border-b border-slate-200 px-5 dark:border-slate-800">
            <span className="text-base font-bold tracking-tight">سامانه هوشمند I2E</span>
          </div>

          <div className="border-b border-slate-200 p-4 dark:border-slate-800 space-y-2.5">
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              شروع با ایده جدید
            </button>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">
                پروژه فعال
              </label>
              <select
                value={activeProjectId || ''}
                onChange={(e) => setActiveProjectId(e.target.value || null)}
                disabled={projects.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {projects.length === 0 ? (
                  <option value="">پروژه‌ای ثبت نشده</option>
                ) : (
                  projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            <div className="px-2 pb-1 text-[10px] font-medium text-slate-400">
              مسیر ساده و اصلی
            </div>
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const disabled = item.needsProject && !activeProject;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleNavigate(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-right text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <div className="pt-4">
              <button
                type="button"
                onClick={() => setAdvancedOpen((o) => !o)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <span>ابزارهای تخصصی و کامل</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {advancedOpen && (
                <div className="mt-1 space-y-0.5 pr-1">
                  {ADVANCED_NAV.map((item) => {
                    const Icon = item.icon;
                    const disabled = item.needsProject && !activeProject;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleNavigate(item.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${
                          active
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
              {user.displayName || 'کاربر I2E'}
            </div>
            <div className="ltr-code truncate text-[11px] text-slate-500">{user.email}</div>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              خروج از حساب
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white p-4 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <span className="font-bold">سامانه جامع I2E</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="بستن منو"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">
                {ALL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const disabled = item.needsProject && !activeProject;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleNavigate(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-medium disabled:opacity-40 ${
                        section === item.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="باز کردن منو"
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="truncate font-bold text-slate-900 dark:text-slate-100">
                  {activeNavLabel}
                </span>
                {activeProject && section !== 'overview' && section !== 'methodology' && (
                  <span className="hidden truncate text-xs text-slate-500 sm:inline">
                    / {activeProject.title}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                aria-label="تغییر پوسته"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Plus className="h-4 w-4" />
                پروژه جدید
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1380px] flex-1 p-4 sm:p-6">
            {globalError && (
              <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
                {globalError}
              </div>
            )}

            {loadingProjects && projects.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                در حال بارگذاری پروژه‌ها از پایگاه‌داده...
              </div>
            ) : section === 'overview' || (section === 'guided' && projects.length === 0) ? (
              <OverviewView
                projects={projects}
                activeProject={activeProject}
                bundle={bundle}
                onSelectProject={(id) => {
                  setActiveProjectId(id);
                  const found = projects.find((p) => p.id === id);
                  if (found) setSelectedStage(found.currentStageNumber);
                }}
                onOpenNewModal={() => setNewModalOpen(true)}
                onCreateSample={handleCreateSample}
                onDeleteProject={handleDeleteProject}
                onNavigate={(next, stage) => {
                  if (next === 'lifecycle') {
                    setSection('guided');
                  } else {
                    handleNavigate(next, stage);
                  }
                  if (stage) setSelectedStage(stage);
                }}
                creatingSample={creatingSample}
              />
            ) : section === 'methodology' ? (
              <MethodologyView
                versions={methodologyVersions}
                onCreateVersion={async (input) => {
                  await createMethodologyVersion(input);
                  await refreshProjects();
                }}
              />
            ) : !activeProject || loadingBundle || !bundle ? (
              <div className="py-16 text-center text-sm text-slate-500">
                {loadingBundle ? 'در حال بارگذاری داده‌های پروژه...' : 'لطفاً یک پروژه انتخاب کنید.'}
              </div>
            ) : section === 'guided' ? (
              <GuidedFlowView
                project={activeProject}
                bundle={bundle}
                selectedStage={selectedStage}
                onSelectStage={setSelectedStage}
                autoRunToken={autoRunToken}
                onClearAutoRun={() => setAutoRunToken(0)}
                onSaveDocument={handleSaveDocument}
                onAdvanceStage={handleAdvanceStage}
                onOpenAdvanced={(next, stage, docKey) => {
                  if (stage) setSelectedStage(stage);
                  if (docKey) setInitialDocKey(docKey);
                  if (ADVANCED_NAV.some((a) => a.id === next)) {
                    setAdvancedOpen(true);
                  }
                  setSection(next);
                }}
              />
            ) : section === 'lifecycle' ? (
              <LifecycleView
                project={activeProject}
                bundle={bundle}
                selectedStage={selectedStage}
                onSelectStage={setSelectedStage}
                onToggleActivity={handleToggleActivity}
                onOpenDocument={(docKey) => {
                  setInitialDocKey(docKey);
                  setSection('documents');
                }}
                onNavigate={(next) => handleNavigate(next)}
                onSaveHypothesis={async (item, isNew) => {
                  await saveHypothesis(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onDeleteHypothesis={async (id) => {
                  await deleteSubItem(activeProject.id, 'hypotheses', id);
                  await refreshBundle(activeProject.id);
                }}
                onCreateLesson={async (item) => {
                  await createLesson(activeProject.id, item);
                  await refreshBundle(activeProject.id);
                }}
                onDeleteLesson={async (id) => {
                  await deleteSubItem(activeProject.id, 'lessons', id);
                  await refreshBundle(activeProject.id);
                }}
              />
            ) : section === 'documents' ? (
              <DocumentsView
                project={activeProject}
                bundle={bundle}
                initialDocKey={initialDocKey}
                onSaveDocument={handleSaveDocument}
              />
            ) : section === 'gates' ? (
              <GatesView
                project={activeProject}
                bundle={bundle}
                onSaveGate={handleSaveGate}
              />
            ) : section === 'planning' ? (
              <PlanningView
                project={activeProject}
                bundle={bundle}
                onSaveWbs={async (item, isNew) => {
                  await saveWbsItem(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onDeleteWbs={async (id) => {
                  await deleteSubItem(activeProject.id, 'wbsItems', id);
                  await refreshBundle(activeProject.id);
                }}
              />
            ) : section === 'governance' ? (
              <GovernanceView
                project={activeProject}
                bundle={bundle}
                onSaveRisk={async (item, isNew) => {
                  await saveRisk(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onSaveCR={async (item, isNew) => {
                  await saveChangeRequest(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onSaveStakeholder={async (item, isNew) => {
                  await saveStakeholder(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onSaveTrace={async (item, isNew) => {
                  await saveTraceability(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onDeleteSub={async (sub, id) => {
                  await deleteSubItem(activeProject.id, sub, id);
                  await refreshBundle(activeProject.id);
                }}
              />
            ) : section === 'monitoring' ? (
              <MonitoringView
                project={activeProject}
                bundle={bundle}
                onUpdateEvm={async (vals) => {
                  await updateProject(activeProject.id, vals);
                  await Promise.all([refreshProjects(activeProject.id), refreshBundle(activeProject.id)]);
                }}
                onSaveKpi={async (item, isNew) => {
                  await saveKpi(activeProject.id, item, isNew);
                  await refreshBundle(activeProject.id);
                }}
                onDeleteKpi={async (id) => {
                  await deleteSubItem(activeProject.id, 'kpis', id);
                  await refreshBundle(activeProject.id);
                }}
              />
            ) : (
              <AiAssistantView
                project={activeProject}
                onLogAiAction={async (summary, aiLevel, humanApproved) => {
                  await createAuditLog(activeProject.id, {
                    action: 'تأیید انسانی خروجی AI',
                    entityType: 'AI_Assistant',
                    isAiAction: true,
                    aiLevel,
                    summary,
                    humanApproved,
                  });
                  await refreshBundle(activeProject.id);
                }}
              />
            )}
          </main>
        </div>

        <NewProjectModal
          open={newModalOpen}
          onClose={() => setNewModalOpen(false)}
          methodologyVersions={methodologyVersions}
          onSubmit={handleCreateProject}
        />
      </div>
    </ErrorBoundary>
  );
}
