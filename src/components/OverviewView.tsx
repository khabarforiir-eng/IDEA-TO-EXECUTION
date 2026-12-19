import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Plus,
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
import type { ProjectRecord, WorkspaceSection } from '../types/i2e';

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
  const formatNum = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));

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
            برای شروع اجرای متدولوژی جامع I2E (۱۰ مرحله، ۸۰ الگوی سند و ۸ دروازه تصمیم‌گیری)، نخستین ایده خود را ثبت کنید یا یک پروژه نمونه کامل برای بررسی همه ابزارها ایجاد نمایید.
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
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {creatingSample ? 'در حال ایجاد پروژه نمونه...' : 'ایجاد پروژه نمونه کامل'}
            </button>
          </div>
        </div>
      </div>
    );
  }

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
  const spi =
    activeProject && activeProject.plannedValue > 0
      ? (activeProject.earnedValue / activeProject.plannedValue).toFixed(2)
      : '—';
  const cpi =
    activeProject && activeProject.actualCost > 0
      ? (activeProject.earnedValue / activeProject.actualCost).toFixed(2)
      : '—';
  const openHighRisks = bundle
    ? bundle.risks.filter((r) => r.status !== 'closed' && r.score >= 12).length
    : 0;

  return (
    <div className="space-y-8">
      {/* Portfolio KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">تعداد کل پروژه‌ها</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(projects.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatNum(projects.filter((p) => p.status === 'active').length)} فعال ·{' '}
            {formatNum(projects.filter((p) => p.status === 'closed').length)} خاتمه‌یافته
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">پیشرفت پروژه فعال</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeProject ? `${formatNum(activeProject.progressPercent)}٪` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeProject
              ? `${formatNum(activeProject.completedActivityCount)} از ${formatNum(activeReqActs)} فعالیت`
              : 'پروژه‌ای انتخاب نشده'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">انطباق مستندات پروژه فعال</p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {activeProject
              ? `${formatNum(activeProject.approvedDocCount)} / ${formatNum(activeReqDocs)}`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            دروازه‌های مصوب: {activeProject ? formatNum(activeProject.approvedGates.length) : '۰'} از ۹
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">شاخص‌های کنترل (SPI / CPI)</p>
          <p className="ltr-code mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {spi} / {cpi}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ریسک‌های باز با امتیاز ۱۲+: {formatNum(openHighRisks)}
          </p>
        </div>
      </div>

      {/* Selected Project Lifecycle Snapshot */}
      {activeProject && (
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
              </div>
              <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
                {activeProject.title}
              </h2>
              {activeProject.summary && (
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {activeProject.summary}
                </p>
              )}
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
      )}

      {/* Stage Activity Completion Chart + Project Portfolio Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            پیشرفت فعالیت‌ها در ۱۰ مرحله
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            درصد فعالیت‌های تکمیل‌شده برای پروژه فعال
          </p>
          <div className="mt-5 h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} margin={{ top: 8, right: 8, left: -16, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  angle={-35}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} domain={[0, 100]} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'تکمیل']}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="ratio" fill="#0f172a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                فهرست سبد پروژه‌ها
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                برای مدیریت کامل هر پروژه روی آن کلیک کنید
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenNewModal}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              افزودن پروژه
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pl-3">شناسه و عنوان</th>
                  <th className="px-3 py-2.5">سطح اجرا</th>
                  <th className="px-3 py-2.5">مرحله</th>
                  <th className="px-3 py-2.5">پیشرفت</th>
                  <th className="px-3 py-2.5">وضعیت</th>
                  <th className="py-2.5 pr-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {projects.map((p) => {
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
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
