import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  EXECUTION_LEVELS,
  I2E_STAGES,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPES,
  getRequiredActivitiesForLevel,
  getRequiredDocsForLevel,
} from '../data/i2eMethodology';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type { ExecutionLevel, ProjectRecord, ProjectStatus, WorkspaceSection } from '../types/i2e';

interface OverviewViewProps {
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  bundle: ProjectWorkspaceBundle | null;
  onSelectProject: (id: string) => void;
  onOpenNewModal: () => void;
  onCreateSample: () => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onNavigate: (section: WorkspaceSection, stageNumber?: number) => void;
  creatingSample: boolean;
}

const STATUS_COLORS: Record<ProjectStatus, string> = {
  active: '#0f172a',
  idea_draft: '#64748b',
  on_hold: '#d97706',
  completed: '#059669',
  closed: '#047857',
  killed: '#dc2626',
};

const LEVEL_COLORS: Record<ExecutionLevel, string> = {
  lite: '#64748b',
  standard: '#2563eb',
  enterprise: '#0f172a',
};

const tooltipStyle = {
  borderRadius: 8,
  border: '1px solid #cbd5e1',
  backgroundColor: '#ffffff',
  color: '#0f172a',
  fontSize: 12,
  direction: 'rtl' as const,
};

export function OverviewView({
  projects,
  activeProject,
  bundle,
  onSelectProject,
  onOpenNewModal,
  onCreateSample,
  onDeleteProject,
  onNavigate,
  creatingSample,
}: OverviewViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | ExecutionLevel>('all');

  const formatNum = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));
  const formatMillion = (amount: number) =>
    `${new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(amount / 1_000_000)} م`;

  if (projects.length === 0) {
    return (
      <div className="mx-auto max-w-3xl py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            ماژول M01 · سبد ایده‌ها و پروژه‌ها
          </p>
          <h2 className="mt-3 text-2xl font-bold text-slate-900 dark:text-slate-100">
            هنوز ایده‌ای یا پروژه‌ای ثبت نشده است
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600 dark:text-slate-400">
            برای شروع اجرای متدولوژی جامع I2E (۱۰ مرحله، ۸۰ الگوی سند و ۸ دروازه تصمیم‌گیری)، نخستین ایده خود را ثبت کنید یا پروژه نمونه کامل (شامل ۲۲ سند، دروازه‌های G0–G5، ریسک، WBS، تغییرات، ردیابی، KPI و درس‌آموخته‌ها) را بارگذاری نمایید.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenNewModal}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              <Plus className="h-4 w-4" />
              ثبت نخستین ایده
            </button>
            <button
              type="button"
              disabled={creatingSample}
              onClick={onCreateSample}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-4 w-4" />
              {creatingSample ? 'در حال بارگذاری پروژه نمونه...' : 'بارگذاری پروژه نمونه کامل'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Portfolio-wide KPI calculations
  const totalProjects = projects.length;
  const activeCount = projects.filter((p) => p.status === 'active').length;
  const closedCount = projects.filter((p) => p.status === 'closed' || p.status === 'completed').length;
  const holdCount = projects.filter((p) => p.status === 'on_hold').length;

  const avgProgress = Math.round(
    projects.reduce((sum, p) => sum + (Number(p.progressPercent) || 0), 0) / totalProjects,
  );
  const totalBudget = projects.reduce((sum, p) => sum + (Number(p.budgetBaseline) || 0), 0);
  const totalActual = projects.reduce((sum, p) => sum + (Number(p.actualCost) || 0), 0);
  const totalEv = projects.reduce((sum, p) => sum + (Number(p.earnedValue) || 0), 0);
  const totalPv = projects.reduce((sum, p) => sum + (Number(p.plannedValue) || 0), 0);
  const absorptionPct = totalBudget > 0 ? Math.round((totalActual / totalBudget) * 100) : 0;

  const portfolioSpi = totalPv > 0 ? (totalEv / totalPv).toFixed(2) : '—';
  const portfolioCpi = totalActual > 0 ? (totalEv / totalActual).toFixed(2) : '—';
  const totalApprovedDocs = projects.reduce((sum, p) => sum + (Number(p.approvedDocCount) || 0), 0);
  const totalApprovedGates = projects.reduce((sum, p) => sum + (p.approvedGates?.length || 0), 0);

  // Chart 1: Portfolio Status Donut
  const statusKeys: ProjectStatus[] = ['active', 'idea_draft', 'on_hold', 'completed', 'closed', 'killed'];
  const statusChartData = statusKeys
    .map((key) => {
      const count = projects.filter((p) => p.status === key).length;
      return {
        key,
        name: PROJECT_STATUS_LABELS[key] || key,
        value: count,
        pct: Math.round((count / totalProjects) * 100),
        color: STATUS_COLORS[key],
      };
    })
    .filter((d) => d.value > 0);

  // Chart 2: Portfolio Progress Comparison Bar Chart
  const progressChartData = projects.slice(0, 12).map((p) => ({
    id: p.id,
    code: p.code,
    title: p.title,
    progress: Math.min(100, Math.max(0, Math.round(Number(p.progressPercent) || 0))),
  }));

  // Chart 3: Portfolio Budget vs EV vs AC (Million Toman)
  const budgetChartData = projects.slice(0, 10).map((p) => ({
    code: p.code,
    title: p.title,
    budget: Number(((p.budgetBaseline || 0) / 1_000_000).toFixed(1)),
    earned: Number(((p.earnedValue || 0) / 1_000_000).toFixed(1)),
    actual: Number(((p.actualCost || 0) / 1_000_000).toFixed(1)),
  }));

  // Chart 4: Execution Level Distribution Donut
  const levelKeys: ExecutionLevel[] = ['lite', 'standard', 'enterprise'];
  const levelChartData = levelKeys
    .map((key) => {
      const count = projects.filter((p) => p.executionLevel === key).length;
      return {
        key,
        name: EXECUTION_LEVELS[key].label,
        value: count,
        pct: Math.round((count / totalProjects) * 100),
        color: LEVEL_COLORS[key],
      };
    })
    .filter((d) => d.value > 0);

  // Project Type summary text
  const typeSummary = (Object.keys(PROJECT_TYPES) as Array<keyof typeof PROJECT_TYPES>)
    .map((k) => ({ label: PROJECT_TYPES[k].label, count: projects.filter((p) => p.projectType === k).length }))
    .filter((t) => t.count > 0);

  // Filtered table rows
  const filteredProjects = projects.filter((p) => {
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchLevel = levelFilter === 'all' || p.executionLevel === levelFilter;
    return matchStatus && matchLevel;
  });

  // Single active project metrics & 10-stage chart
  const stageChartData = I2E_STAGES.map((st) => {
    const done = bundle
      ? bundle.activities.filter((a) => a.stageNumber === st.number && a.status === 'completed').length
      : 0;
    return {
      name: st.shortTitleFa,
      code: st.code,
      completed: done,
      total: st.activities.length,
      ratio: st.activities.length ? Math.round((done / st.activities.length) * 100) : 0,
    };
  });

  const activeReqActs = activeProject ? getRequiredActivitiesForLevel(activeProject.executionLevel) : 0;
  const activeReqDocs = activeProject ? getRequiredDocsForLevel(activeProject.executionLevel) : 80;
  const activeSpi =
    activeProject && activeProject.plannedValue > 0
      ? (activeProject.earnedValue / activeProject.plannedValue).toFixed(2)
      : '—';
  const activeCpi =
    activeProject && activeProject.actualCost > 0
      ? (activeProject.earnedValue / activeProject.actualCost).toFixed(2)
      : '—';
  const openHighRisks = bundle
    ? bundle.risks.filter((r) => r.status !== 'closed' && r.score >= 12).length
    : 0;

  const isEmptyLegacySample =
    Boolean(activeProject) &&
    activeProject?.code === 'I2E-PRJ-101' &&
    Boolean(bundle) &&
    bundle!.documents.length === 0 &&
    bundle!.gates.length === 0 &&
    bundle!.activities.length === 0;

  return (
    <div className="space-y-8">
      {isEmptyLegacySample && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <div>
            <div className="font-bold">داده‌های جزئی این پروژه نمونه به‌دلیل خطای قبلی شناسه WBS کامل ثبت نشده بود.</div>
            <p className="mt-1 text-xs opacity-90">
              این خطا برطرف شده است. با کلیک روی دکمه روبه‌رو، پروژه نمونه جدید با ۲۲ سند، دروازه‌های G0–G5، ریسک، WBS، تغییرات، ردیابی، KPI و درس‌آموخته‌ها بارگذاری می‌شود.
            </p>
          </div>
          <button
            type="button"
            disabled={creatingSample}
            onClick={onCreateSample}
            className="shrink-0 rounded-lg bg-amber-900 px-4 py-2 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-50 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100"
          >
            {creatingSample ? 'در حال بارگذاری...' : 'بارگذاری پروژه نمونه کامل جدید'}
          </button>
        </div>
      )}
      {/* Portfolio-wide KPI Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">کل پروژه‌های سبد</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(totalProjects)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatNum(activeCount)} فعال · {formatNum(holdCount)} متوقف · {formatNum(closedCount)} خاتمه‌یافته
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">میانگین پیشرفت کل سبد</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(avgProgress)}٪
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            تجمیع {formatNum(totalApprovedGates)} دروازه مصوب · {formatNum(totalApprovedDocs)} سند مصوب
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">بودجه و هزینه واقعی کل سبد</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatMillion(totalActual)}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              / {formatMillion(totalBudget)} تومان
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            درصد جذب بودجه: {formatNum(absorptionPct)}٪
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">شاخص تجمیعی سبد (SPI / CPI)</p>
          <p className="ltr-code mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {portfolioSpi} / {portfolioCpi}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ریسک‌های بحرانی باز پروژه فعال (۱۲+): {formatNum(openHighRisks)}
          </p>
        </div>
      </div>

      {/* Aggregated Portfolio Dashboard Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              گزارش‌گیری و نمودارهای تجمیعی سبد پروژه‌ها (Portfolio Dashboard)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              تحلیل مقایسه‌ای وضعیت، پیشرفت واقعی، بودجه مبنا و سطح اجرای تمام پروژه‌های ثبت‌شده
            </p>
          </div>
          {totalProjects === 1 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              با افزودن پروژه‌های بیشتر، مقایسه بین‌سبدی در همین نمودارها به‌صورت زنده به‌روزرسانی می‌شود.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Chart 1: Status Distribution Donut */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              توزیع وضعیت پروژه‌های سبد
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              نسبت پروژه‌های فعال، پیش‌نویس، متوقف و خاتمه‌یافته
            </p>
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-56 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={statusChartData.length > 1 ? 3 : 0}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [`${formatNum(Number(val))} پروژه`, String(name)]}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 text-xs">
                {statusChartData.map((entry) => (
                  <div key={entry.key} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-slate-700 dark:text-slate-300">{entry.name}</span>
                    </div>
                    <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatNum(entry.value)} ({formatNum(entry.pct)}٪)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Chart 2: Progress Comparison Column Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              مقایسه پیشرفت واقعی پروژه‌ها (٪)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              بر اساس فعالیت‌های تکمیل‌شده نسبت به سطح اجرای هر پروژه (حداکثر ۱۲ پروژه اخیر)
            </p>
            <div className="mt-4 h-56 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progressChartData} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    formatter={(val) => [`${formatNum(Number(val))}٪`, 'پیشرفت واقعی']}
                    labelFormatter={(_label, payload) => {
                      const row = payload?.[0]?.payload as { title?: string; code?: string } | undefined;
                      return row ? `${row.title} (${row.code})` : '';
                    }}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="progress" radius={[4, 4, 0, 0]} maxBarSize={44}>
                    {progressChartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={activeProject?.id === entry.id ? '#0f172a' : '#475569'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Portfolio Budget vs Earned Value vs Actual Cost */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              مقایسه مالی سبد: بودجه مبنا، EV و هزینه واقعی
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              مقادیر بر حسب میلیون تومان به تفکیک هر پروژه
            </p>
            <div className="mt-4 h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={budgetChartData} margin={{ top: 8, right: 12, left: -8, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val, name) => [`${formatNum(Number(val))} میلیون تومان`, String(name)]}
                    labelFormatter={(_label, payload) => {
                      const row = payload?.[0]?.payload as { title?: string; code?: string } | undefined;
                      return row ? `${row.title} (${row.code})` : '';
                    }}
                    contentStyle={tooltipStyle}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="budget" name="بودجه مبنا" fill="#cbd5e1" radius={[3, 3, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="earned" name="ارزش کسب‌شده (EV)" fill="#059669" radius={[3, 3, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="actual" name="هزینه واقعی (AC)" fill="#0f172a" radius={[3, 3, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Execution Level Distribution */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              توزیع سطح اجرا و تیپ پروژه‌ها
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              تفکیک سطوح Lite / Standard / Enterprise در سبد فعلی
            </p>
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-52 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={levelChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={levelChartData.length > 1 ? 3 : 0}
                    >
                      {levelChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [`${formatNum(Number(val))} پروژه`, String(name)]}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 text-xs">
                {levelChartData.map((entry) => (
                  <div key={entry.key} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-slate-700 dark:text-slate-300">{entry.name}</span>
                    </div>
                    <span className="tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatNum(entry.value)} ({formatNum(entry.pct)}٪)
                    </span>
                  </div>
                ))}
                {typeSummary.length > 0 && (
                  <div className="border-t border-slate-200 pt-3 text-[11px] leading-6 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    انواع پروژه:{' '}
                    {typeSummary.map((t, i) => (
                      <span key={t.label}>
                        {i > 0 ? ' · ' : ''}
                        {t.label} ({formatNum(t.count)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Portfolio Table with Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              فهرست سبد پروژه‌ها
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              برای مشاهده و مدیریت جزئیات کامل هر پروژه روی ردیف آن کلیک کنید
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
              aria-label="فیلتر وضعیت"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">همه وضعیت‌ها</option>
              {statusKeys.map((k) => (
                <option key={k} value={k}>
                  {PROJECT_STATUS_LABELS[k]}
                </option>
              ))}
            </select>
            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | ExecutionLevel)}
              aria-label="فیلتر سطح اجرا"
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <option value="all">همه سطوح اجرا</option>
              {levelKeys.map((k) => (
                <option key={k} value={k}>
                  {EXECUTION_LEVELS[k].label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={creatingSample}
              onClick={onCreateSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {creatingSample ? 'در حال ایجاد...' : 'بارگذاری پروژه نمونه کامل'}
            </button>
            <button
              type="button"
              onClick={onOpenNewModal}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              افزودن پروژه
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pl-3">شناسه و عنوان</th>
                <th className="px-3 py-2.5">سطح اجرا</th>
                <th className="px-3 py-2.5">مرحله</th>
                <th className="px-3 py-2.5">دروازه‌ها</th>
                <th className="px-3 py-2.5">اسناد مصوب</th>
                <th className="px-3 py-2.5">پیشرفت</th>
                <th className="px-3 py-2.5">وضعیت</th>
                <th className="py-2.5 pr-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProjects.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    هیچ پروژه‌ای با فیلترهای انتخاب‌شده یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredProjects.map((p) => {
                  const selected = activeProject?.id === p.id;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onSelectProject(p.id)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-slate-50 dark:bg-slate-800/60'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-3 pl-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{p.title}</div>
                        <div className="ltr-code mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {p.code}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {EXECUTION_LEVELS[p.executionLevel].label}
                      </td>
                      <td className="ltr-code px-3 py-3 text-xs text-slate-700 dark:text-slate-300">
                        I2E-{String(p.currentStageNumber).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        {formatNum(p.approvedGates?.length || 0)} / ۹
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        {formatNum(p.approvedDocCount || 0)}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-xs font-medium text-slate-900 dark:text-slate-100">
                        {formatNum(p.progressPercent)}٪
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {PROJECT_STATUS_LABELS[p.status] || p.status}
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`آیا از حذف پروژه «${p.title}» اطمینان دارید؟`)) {
                              void onDeleteProject(p.id);
                            }
                          }}
                          aria-label="حذف پروژه"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Project Lifecycle Snapshot + Stage Activity Completion */}
      {activeProject && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="ltr-code">{activeProject.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{PROJECT_TYPES[activeProject.projectType].label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{EXECUTION_LEVELS[activeProject.executionLevel].label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.methodologyVersionLabel || 'I2E-MTH-001 v1.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="ltr-code">SPI {activeSpi} / CPI {activeCpi}</span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {activeProject.title}
                </h2>
                {activeProject.summary && (
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {activeProject.summary}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  فعالیت‌های تکمیل‌شده: {formatNum(activeProject.completedActivityCount)} از {formatNum(activeReqActs)}
                  {' · '}
                  اسناد مصوب: {formatNum(activeProject.approvedDocCount)} از {formatNum(activeReqDocs)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('lifecycle', activeProject.currentStageNumber)}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                ادامه مرحله {formatNum(activeProject.currentStageNumber)}
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>

            {/* 10-stage stepper */}
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
              {I2E_STAGES.map((st) => {
                const isCurrent = st.number === activeProject.currentStageNumber;
                const isPast = st.number < activeProject.currentStageNumber;
                const gateDone = st.gateCode && activeProject.approvedGates.includes(st.gateCode);
                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => onNavigate('lifecycle', st.number)}
                    className={`rounded-lg border px-2.5 py-3 text-right transition-colors ${
                      isCurrent
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : gateDone || isPast
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="ltr-code text-[11px] opacity-80">{st.code}</div>
                    <div className="mt-1 truncate text-xs font-semibold">{st.shortTitleFa}</div>
                    <div className="mt-1 text-[11px] opacity-75">
                      {gateDone ? 'مصوب' : isCurrent ? 'مرحله جاری' : isPast ? 'پشت سر گذاشته' : 'پیش رو'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              پیشرفت فعالیت‌های پروژه فعال در ۱۰ مرحله
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              درصد فعالیت‌های تکمیل‌شده از <span className="ltr-code">I2E-01</span> تا{' '}
              <span className="ltr-code">I2E-10</span> برای «{activeProject.title}»
            </p>
            <div className="mt-5 h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageChartData} margin={{ top: 8, right: 12, left: -16, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    angle={-25}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} domain={[0, 100]} unit="%" />
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const row = item?.payload as { completed?: number; total?: number } | undefined;
                      return [
                        `${formatNum(Number(value))}٪ (${formatNum(row?.completed ?? 0)} از ${formatNum(row?.total ?? 0)})`,
                        'تکمیل فعالیت‌ها',
                      ];
                    }}
                    labelFormatter={(_label, payload) => {
                      const row = payload?.[0]?.payload as { name?: string; code?: string } | undefined;
                      return row ? `${row.name} (${row.code})` : '';
                    }}
                    contentStyle={tooltipStyle}
                  />
                  <Bar dataKey="ratio" fill="#0f172a" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
