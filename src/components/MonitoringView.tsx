import { useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type { KpiRecord, ProjectRecord } from '../types/i2e';

interface MonitoringViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  onUpdateEvm: (values: {
    budgetBaseline: number;
    plannedValue: number;
    earnedValue: number;
    actualCost: number;
  }) => Promise<void>;
  onSaveKpi: (
    item: Omit<KpiRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean,
  ) => Promise<void>;
  onDeleteKpi: (id: string) => Promise<void>;
}

export function MonitoringView({
  project,
  bundle,
  onUpdateEvm,
  onSaveKpi,
  onDeleteKpi,
}: MonitoringViewProps) {
  const [bac, setBac] = useState(String(project.budgetBaseline));
  const [pv, setPv] = useState(String(project.plannedValue));
  const [ev, setEv] = useState(String(project.earnedValue));
  const [ac, setAc] = useState(String(project.actualCost));
  const [savingEvm, setSavingEvm] = useState(false);

  // KPI Form
  const [kName, setKName] = useState('');
  const [kDef, setKDef] = useState('');
  const [kFormula, setKFormula] = useState('');
  const [kUnit, setKUnit] = useState('درصد');
  const [kBase, setKBase] = useState('0');
  const [kTarget, setKTarget] = useState('100');
  const [kCurrent, setKCurrent] = useState('0');
  const [kLevel, setKLevel] = useState<'process' | 'project'>('project');
  const [kOwner, setKOwner] = useState('');

  const pvN = Number(pv) || 0;
  const evN = Number(ev) || 0;
  const acN = Number(ac) || 0;
  const spi = pvN > 0 ? evN / pvN : 0;
  const cpi = acN > 0 ? evN / acN : 0;
  const sv = evN - pvN;
  const cv = evN - acN;

  const formatNum = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));

  const evmChartData = [
    { name: 'PV (ارزش برنامه‌ای)', value: pvN },
    { name: 'EV (ارزش کسب‌شده)', value: evN },
    { name: 'AC (هزینه واقعی)', value: acN },
  ];

  const handleSaveEvm = async (e: FormEvent) => {
    e.preventDefault();
    setSavingEvm(true);
    try {
      await onUpdateEvm({
        budgetBaseline: Math.max(0, Number(bac) || 0),
        plannedValue: Math.max(0, pvN),
        earnedValue: Math.max(0, evN),
        actualCost: Math.max(0, acN),
      });
    } finally {
      setSavingEvm(false);
    }
  };

  const handleAddKpi = async (e: FormEvent) => {
    e.preventDefault();
    if (!kName.trim()) return;
    const code = `KPI-${String(bundle.kpis.length + 1).padStart(3, '0')}`;
    await onSaveKpi(
      {
        id: `KPI_${Date.now().toString(36)}`,
        kpiCode: code,
        name: kName.trim(),
        definition: kDef.trim(),
        formula: kFormula.trim(),
        unit: kUnit.trim() || 'عدد',
        baseline: Number(kBase) || 0,
        target: Number(kTarget) || 0,
        currentValue: Number(kCurrent) || 0,
        period: 'ماهانه',
        dataSource: 'گزارش کنترل I2E',
        owner: kOwner.trim() || project.projectManagerName || '',
        level: kLevel,
      },
      true,
    );
    setKName('');
    setKDef('');
    setKFormula('');
  };

  const sortedLogs = [...bundle.auditLogs].reverse();

  return (
    <div className="space-y-6">
      {/* EVM Control Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSaveEvm}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            مدیریت ارزش کسب‌شده (EVM — ماژول M12)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            مقایسه عملکرد واقعی با خطوط مبنای زمان و هزینه (فصل ۳ مرحله ۹)
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-500">بودجه کل (BAC)</label>
              <input
                type="number"
                value={bac}
                onChange={(e) => setBac(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">ارزش برنامه‌ای (PV)</label>
              <input
                type="number"
                value={pv}
                onChange={(e) => setPv(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">ارزش کسب‌شده (EV)</label>
              <input
                type="number"
                value={ev}
                onChange={(e) => setEv(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-500">هزینه واقعی (AC)</label>
              <input
                type="number"
                value={ac}
                onChange={(e) => setAc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
            <div>
              <span className="text-slate-500">SPI (عملکرد زمان): </span>
              <span
                className={`ltr-code font-bold ${
                  spi >= 1 ? 'text-emerald-700 dark:text-emerald-400' : spi > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'
                }`}
              >
                {pvN > 0 ? spi.toFixed(2) : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">CPI (عملکرد هزینه): </span>
              <span
                className={`ltr-code font-bold ${
                  cpi >= 1 ? 'text-emerald-700 dark:text-emerald-400' : cpi > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500'
                }`}
              >
                {acN > 0 ? cpi.toFixed(2) : '—'}
              </span>
            </div>
            <div className="tabular-nums text-slate-600 dark:text-slate-400">
              انحراف زمان (SV): {formatNum(sv)}
            </div>
            <div className="tabular-nums text-slate-600 dark:text-slate-400">
              انحراف هزینه (CV): {formatNum(cv)}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingEvm}
            className="mt-4 rounded-lg bg-slate-900 px-5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            {savingEvm ? 'در حال ذخیره...' : 'ذخیره مقادیر EVM'}
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            مقایسه PV / EV / AC
          </h3>
          <div className="mt-4 h-60 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={evmChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#0f172a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* KPI Register (Ch 6.3 - all 10 properties) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          نظام شاخص‌های کلیدی عملکرد (KPI — فصل ۶)
        </h3>
        <form onSubmit={handleAddKpi} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="text"
            value={kName}
            onChange={(e) => setKName(e.target.value)}
            placeholder="نام KPI *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            required
          />
          <input
            type="text"
            value={kDef}
            onChange={(e) => setKDef(e.target.value)}
            placeholder="تعریف دقیق"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={kFormula}
            onChange={(e) => setKFormula(e.target.value)}
            placeholder="فرمول محاسبه"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={kLevel}
            onChange={(e) => setKLevel(e.target.value as 'process' | 'project')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="project">سطح پروژه</option>
            <option value="process">سطح فرایند I2E</option>
          </select>
          <input
            type="text"
            value={kUnit}
            onChange={(e) => setKUnit(e.target.value)}
            placeholder="واحد"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="number"
            value={kBase}
            onChange={(e) => setKBase(e.target.value)}
            placeholder="مقدار مبنا"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="number"
            value={kTarget}
            onChange={(e) => setKTarget(e.target.value)}
            placeholder="مقدار هدف"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex gap-2">
            <input
              type="number"
              value={kCurrent}
              onChange={(e) => setKCurrent(e.target.value)}
              placeholder="مقدار فعلی"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-4 w-4" />
              ثبت
            </button>
          </div>
          <input
            type="text"
            value={kOwner}
            onChange={(e) => setKOwner(e.target.value)}
            placeholder="مسئول گزارش‌دهی"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
        </form>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                <th className="py-2">کد و نام KPI</th>
                <th className="px-2 py-2">سطح</th>
                <th className="px-2 py-2">فرمول / منبع</th>
                <th className="px-2 py-2">مبنا</th>
                <th className="px-2 py-2">فعلی</th>
                <th className="px-2 py-2">هدف</th>
                <th className="py-2">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bundle.kpis.map((k) => (
                <tr key={k.id}>
                  <td className="py-3">
                    <div className="ltr-code text-xs text-slate-500">{k.kpiCode}</div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{k.name}</div>
                  </td>
                  <td className="px-2 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {k.level === 'process' ? 'فرایند' : 'پروژه'}
                  </td>
                  <td className="px-2 py-3 text-xs text-slate-500">{k.formula || '—'}</td>
                  <td className="px-2 py-3 text-xs tabular-nums">{k.baseline} {k.unit}</td>
                  <td className="px-2 py-3 text-xs font-bold tabular-nums">{k.currentValue} {k.unit}</td>
                  <td className="px-2 py-3 text-xs tabular-nums">{k.target} {k.unit}</td>
                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() => void onDeleteKpi(k.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="حذف KPI"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Audit & AI Trail */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          تاریخچه ممیزی و نظارت بر AI (Audit Log — فصل ۷.۳ و ۱۰.۳)
        </h3>
        <div className="mt-4 max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {sortedLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">سابقه‌ای ثبت نشده است.</p>
          ) : (
            sortedLogs.map((log) => (
              <div key={log.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {log.action}
                  </span>
                  <span>·</span>
                  <span>{log.entityType}</span>
                  {log.isAiAction && (
                    <>
                      <span>·</span>
                      <span className="ltr-code font-medium text-amber-700 dark:text-amber-400">
                        {log.aiLevel}
                      </span>
                    </>
                  )}
                  <span>·</span>
                  <span>{log.humanApproved ? 'تأیید انسانی' : 'در انتظار بازبینی'}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{log.summary}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
