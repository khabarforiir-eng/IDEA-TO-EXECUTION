import { useState, type FormEvent } from 'react';
import { Sparkles, X } from 'lucide-react';
import { EXECUTION_LEVELS, PROJECT_TYPES } from '../data/i2eMethodology';
import type { ExecutionLevel, MethodologyVersionRecord, ProjectType } from '../types/i2e';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  methodologyVersions: MethodologyVersionRecord[];
  onSubmit: (
    data: {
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
    },
    autoStartAi: boolean,
  ) => Promise<void>;
}

export function NewProjectModal({
  open,
  onClose,
  methodologyVersions,
  onSubmit,
}: NewProjectModalProps) {
  const [quickMode, setQuickMode] = useState(true);
  const [ideaText, setIdeaText] = useState('');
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
    setError('');

    if (quickMode) {
      const cleanedIdea = ideaText.trim();
      const cleanedTitle = title.trim() || cleanedIdea.slice(0, 64);
      if (cleanedIdea.length < 5 && cleanedTitle.length < 2) {
        setError('کافی است ایده خود را در یک یا دو جمله بنویسید.');
        return;
      }
      setSubmitting(true);
      try {
        await onSubmit(
          {
            title: cleanedTitle,
            summary: cleanedIdea.slice(0, 600),
            problemStatement: cleanedIdea,
            projectType,
            executionLevel: 'standard',
            methodologyVersionId: 'i2e-mth-001-v1',
            methodologyVersionLabel: 'I2E-MTH-001 v1.0',
            sponsorName: '',
            projectManagerName: '',
            budgetBaseline: 0,
          },
          true,
        );
        setIdeaText('');
        setTitle('');
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ثبت ایده با خطا مواجه شد.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (title.trim().length < 2) {
      setError('عنوان ایده یا پروژه باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    setSubmitting(true);
    try {
      const selectedCustom = methodologyVersions.find((v) => v.id === methodologyVersionId);
      const label = selectedCustom
        ? `${selectedCustom.versionCode} (${selectedCustom.title})`
        : 'I2E-MTH-001 v1.0';
      await onSubmit(
        {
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
        },
        false,
      );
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
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 id="new-project-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {quickMode ? 'شروع سریع فقط با یک ایده' : 'ثبت پروژه با تنظیمات کامل'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {quickMode
                ? 'ایده‌تان را بنویسید؛ هوش مصنوعی مراحل را گام‌به‌گام بررسی، جستجو و پیش‌نویس می‌کند.'
                : 'تنظیمات پیشرفته متدولوژی، بودجه و نقش‌ها'}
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

        {/* Simple 2-mode switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setQuickMode(true);
              setError('');
            }}
            className={`rounded-md py-2 transition-colors ${
              quickMode
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            ساده و هوشمند (توصیه‌شده)
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickMode(false);
              setError('');
            }}
            className={`rounded-md py-2 transition-colors ${
              !quickMode
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            تنظیمات کامل پروژه
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
              {error}
            </div>
          )}

          {quickMode ? (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  ایده شما چیست؟ *
                </label>
                <textarea
                  rows={4}
                  value={ideaText}
                  onChange={(e) => setIdeaText(e.target.value)}
                  placeholder="مثلاً: می‌خواهم یک پلتفرم آنلاین برای آموزش هوش مصنوعی کاربردی به صاحبان کسب‌وکارهای کوچک فارسی‌زبان بسازم که بتوانند با تمرین واقعی فروش خود را بیشتر کنند."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-7 text-slate-900 focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  required
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  نیازی نیست جزئیات کامل، بودجه یا ساختار را بدانید. در مراحل بعدی، هرجا اطلاعات داشتید وارد می‌کنید و هرجا نداشتید سیستم خودش جستجو و تکمیل می‌کند.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    نام کوتاه پروژه (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="اگر خالی باشد از ایده ساخته می‌شود"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    حوزه پروژه
                  </label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value as ProjectType)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {(Object.keys(PROJECT_TYPES) as ProjectType[]).map((key) => (
                      <option key={key} value={key}>
                        {PROJECT_TYPES[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  عنوان ایده یا پروژه *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: راه‌اندازی پلتفرم پایش هوشمند انرژی ساختمان"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    نوع پروژه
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
                    نسخه متدولوژی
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  مسئله اولیه
                </label>
                <textarea
                  rows={2}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    حامی پروژه
                  </label>
                  <input
                    type="text"
                    value={sponsorName}
                    onChange={(e) => setSponsorName(e.target.value)}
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </>
          )}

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
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {quickMode && <Sparkles className="h-4 w-4" />}
              {submitting
                ? 'در حال ایجاد...'
                : quickMode
                  ? 'ایجاد و شروع بررسی هوشمند'
                  : 'ایجاد پروژه'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
