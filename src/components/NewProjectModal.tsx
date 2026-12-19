import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { EXECUTION_LEVELS, PROJECT_TYPES } from '../data/i2eMethodology';
import type { ExecutionLevel, MethodologyVersionRecord, ProjectType } from '../types/i2e';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  methodologyVersions: MethodologyVersionRecord[];
  onSubmit: (data: {
    title: string;
    summary: string;
    projectType: ProjectType;
    executionLevel: ExecutionLevel;
    methodologyVersionId: string;
    methodologyVersionLabel: string;
    problemStatement: string;
    sponsorName: string;
    projectManagerName: string;
    budgetBaseline: number;
  }) => Promise<void>;
}

export function NewProjectModal({
  open,
  onClose,
  methodologyVersions,
  onSubmit,
}: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>('tech');
  const [executionLevel, setExecutionLevel] = useState<ExecutionLevel>('standard');
  const [methodologyVersionId, setMethodologyVersionId] = useState('i2e-mth-001-v1');
  const [sponsorName, setSponsorName] = useState('');
  const [projectManagerName, setProjectManagerName] = useState('');
  const [budgetBaseline, setBudgetBaseline] = useState('500000000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError('عنوان ایده یا پروژه باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const selectedCustom = methodologyVersions.find((v) => v.id === methodologyVersionId);
      const label = selectedCustom
        ? `${selectedCustom.versionCode} (${selectedCustom.title})`
        : 'I2E-MTH-001 v1.0';
      await onSubmit({
        title,
        summary,
        problemStatement,
        projectType,
        executionLevel,
        methodologyVersionId,
        methodologyVersionLabel: label,
        sponsorName,
        projectManagerName,
        budgetBaseline: Number(budgetBaseline) || 0,
      });
      setTitle('');
      setSummary('');
      setProblemStatement('');
      setSponsorName('');
      setProjectManagerName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت پروژه با خطا مواجه شد.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 id="new-project-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ثبت ایده و ایجاد پروژه جدید
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              ماژول M01 · اتصال به نسخه مشخص متدولوژی I2E (غیرقابل تغییر پس از ایجاد)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              عنوان ایده یا پروژه *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: راه‌اندازی پلتفرم پایش هوشمند انرژی ساختمان"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                نوع پروژه (فصل ۹)
              </label>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as ProjectType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(Object.keys(PROJECT_TYPES) as ProjectType[]).map((key) => (
                  <option key={key} value={key}>
                    {PROJECT_TYPES[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                سطح اجرای متدولوژی
              </label>
              <select
                value={executionLevel}
                onChange={(e) => setExecutionLevel(e.target.value as ExecutionLevel)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {(Object.keys(EXECUTION_LEVELS) as ExecutionLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {EXECUTION_LEVELS[lvl].label} — {EXECUTION_LEVELS[lvl].subtitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                نسخه متدولوژی (قفل‌شونده)
              </label>
              <select
                value={methodologyVersionId}
                onChange={(e) => setMethodologyVersionId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="i2e-mth-001-v1">I2E-MTH-001 v1.0 (نسخه پایه رسمی)</option>
                {methodologyVersions
                  .filter((v) => v.status !== 'archived')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.versionCode} — {v.title}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                برآورد بودجه مبنا (تومان)
              </label>
              <input
                type="number"
                min={0}
                value={budgetBaseline}
                onChange={(e) => setBudgetBaseline(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              شرح کوتاه ایده
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="خلاصه‌ای از هدف، مخاطبان و نتیجه مورد انتظار..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              مسئله اولیه (بدون پیش‌داوری راه‌حل — اصل ۱)
            </label>
            <textarea
              rows={2}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="چه مسئله، نیاز یا شکاف واقعی باعث شکل‌گیری این ایده شده است؟"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                حامی پروژه (Sponsor)
              </label>
              <input
                type="text"
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                placeholder="مثال: معاونت توسعه"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                مدیر پروژه
              </label>
              <input
                type="text"
                value={projectManagerName}
                onChange={(e) => setProjectManagerName(e.target.value)}
                placeholder="نام مسئول پاسخ‌گو"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {submitting ? 'در حال ثبت...' : 'ایجاد پروژه'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
