import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type { ProjectRecord, WbsItemRecord } from '../types/i2e';

interface PlanningViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  onSaveWbs: (
    item: Omit<WbsItemRecord, 'ownerId' | 'projectId' | 'createdAt' | 'updatedAt'>,
    isNew: boolean,
  ) => Promise<void>;
  onDeleteWbs: (id: string) => Promise<void>;
}

const WBS_STATUS_LABELS: Record<WbsItemRecord['status'], string> = {
  planned: 'برنامه‌ریزی‌شده',
  in_progress: 'در حال اجرا',
  review: 'در حال بررسی',
  done: 'تکمیل‌شده',
};

export function PlanningView({ project, bundle, onSaveWbs, onDeleteWbs }: PlanningViewProps) {
  const [wbsCode, setWbsCode] = useState('');
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const [durationDays, setDurationDays] = useState('14');
  const [predecessors, setPredecessors] = useState('');
  const [costBaseline, setCostBaseline] = useState('0');
  const [deliverable, setDeliverable] = useState('');
  const [acceptanceCriteria, setAcceptanceCriteria] = useState('');
  const [isCriticalPath, setIsCriticalPath] = useState(false);

  const items = [...bundle.wbsItems].sort((a, b) => a.wbsCode.localeCompare(b.wbsCode));
  const totalBaseCost = items.reduce((s, x) => s + (x.costBaseline || 0), 0);
  const totalActualCost = items.reduce((s, x) => s + (x.actualCost || 0), 0);
  const totalDays = items.reduce((s, x) => s + (x.durationDays || 0), 0) || 1;
  const maxDays = Math.max(30, ...items.map((x) => x.durationDays || 1));

  const formatNum = (n: number) => new Intl.NumberFormat('fa-IR').format(Math.round(n));

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!wbsCode.trim() || !title.trim()) return;
    await onSaveWbs(
      {
        id: `WBS_${Date.now().toString(36)}`,
        wbsCode: wbsCode.trim(),
        title: title.trim(),
        description: '',
        owner: owner.trim(),
        durationDays: Math.max(0, Number(durationDays) || 0),
        predecessors: predecessors.trim(),
        costBaseline: Math.max(0, Number(costBaseline) || 0),
        actualCost: 0,
        progressPercent: 0,
        deliverable: deliverable.trim(),
        acceptanceCriteria: acceptanceCriteria.trim(),
        isCriticalPath,
        status: 'planned',
      },
      true,
    );
    setWbsCode('');
    setTitle('');
    setOwner('');
    setPredecessors('');
    setCostBaseline('0');
    setDeliverable('');
    setAcceptanceCriteria('');
    setIsCriticalPath(false);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">بودجه مبنای پروژه / مجموع WBS</p>
          <p className="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(project.budgetBaseline)} / {formatNum(totalBaseCost)}
          </p>
          <p className="mt-1 text-xs text-slate-500">تومان</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">هزینه واقعی تجمیعی بسته‌ها</p>
          <p className="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(totalActualCost)}
          </p>
          <p className="mt-1 text-xs text-slate-500">تومان</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">تعداد بسته‌های کاری و مسیر بحرانی</p>
          <p className="mt-2 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(items.length)} بسته ({formatNum(items.filter((i) => i.isCriticalPath).length)} بحرانی)
          </p>
          <p className="mt-1 text-xs text-slate-500">مجموع نفر-روز/مدت: {formatNum(totalDays)} روز</p>
        </div>
      </div>

      {/* Add WBS Package */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          افزودن بسته کاری خروجی‌محور (WBS — ماژول M08 و M09)
        </h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            value={wbsCode}
            onChange={(e) => setWbsCode(e.target.value)}
            placeholder="کد WBS (مثال: WBS-1.3)"
            className="ltr-code rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            required
          />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان بسته کاری *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
            required
          />
          <input
            type="text"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="مسئول بسته"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="number"
            min={0}
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            placeholder="مدت (روز)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={predecessors}
            onChange={(e) => setPredecessors(e.target.value)}
            placeholder="پیش‌نیازها (مثال: WBS-1.1)"
            className="ltr-code rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="number"
            min={0}
            value={costBaseline}
            onChange={(e) => setCostBaseline(e.target.value)}
            placeholder="هزینه مبنا (تومان)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={deliverable}
            onChange={(e) => setDeliverable(e.target.value)}
            placeholder="خروجی قابل تحویل"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={acceptanceCriteria}
            onChange={(e) => setAcceptanceCriteria(e.target.value)}
            placeholder="معیار پذیرش بسته"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isCriticalPath}
              onChange={(e) => setIsCriticalPath(e.target.checked)}
              className="rounded border-slate-300"
            />
            عضو مسیر بحرانی (CPM)
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-4 w-4" />
            ثبت بسته کاری
          </button>
        </div>
      </form>

      {/* WBS Table + Gantt Visualization */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          ساختار شکست کار و نمای زمانی (Gantt)
        </h3>
        {items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            هنوز بسته کاری در WBS ثبت نشده است. اولین بسته را از فرم بالا اضافه کنید.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pl-3">کد و عنوان بسته</th>
                  <th className="px-3 py-2.5">مسئول / پیش‌نیاز</th>
                  <th className="px-3 py-2.5">مدت و گانت نسبی</th>
                  <th className="px-3 py-2.5">بودجه مبنا</th>
                  <th className="px-3 py-2.5">پیشرفت</th>
                  <th className="px-3 py-2.5">وضعیت</th>
                  <th className="py-2.5 pr-3">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((w) => {
                  const widthPct = Math.max(8, Math.round(((w.durationDays || 1) / maxDays) * 100));
                  return (
                    <tr key={w.id}>
                      <td className="py-3 pl-3">
                        <div className="flex items-center gap-2">
                          <span className="ltr-code text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {w.wbsCode}
                          </span>
                          {w.isCriticalPath && (
                            <span className="text-[11px] font-medium text-rose-700 dark:text-rose-400">
                              · بحرانی
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                          {w.title}
                        </div>
                        {w.deliverable && (
                          <div className="mt-0.5 text-xs text-slate-500">خروجی: {w.deliverable}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <div>{w.owner || '—'}</div>
                        <div className="ltr-code mt-0.5 text-slate-400">{w.predecessors || '—'}</div>
                      </td>
                      <td className="w-48 px-3 py-3">
                        <div className="mb-1 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatNum(w.durationDays)} روز
                        </div>
                        <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded ${
                              w.isCriticalPath
                                ? 'bg-rose-600 dark:bg-rose-500'
                                : 'bg-slate-800 dark:bg-slate-300'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {formatNum(w.costBaseline)}
                      </td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={w.progressPercent}
                          onChange={(e) =>
                            void onSaveWbs(
                              {
                                ...w,
                                progressPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              },
                              false,
                            )
                          }
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={w.status}
                          onChange={(e) =>
                            void onSaveWbs(
                              { ...w, status: e.target.value as WbsItemRecord['status'] },
                              false,
                            )
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
                        >
                          {(Object.keys(WBS_STATUS_LABELS) as WbsItemRecord['status'][]).map((s) => (
                            <option key={s} value={s}>
                              {WBS_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => void onDeleteWbs(w.id)}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="حذف بسته کاری"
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
        )}
      </div>
    </div>
  );
}
