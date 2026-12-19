import { useEffect, useState, type FormEvent } from 'react';
import { Sparkles, CheckCircle2, ShieldAlert, Loader2, Server } from 'lucide-react';
import { AI_LEVELS, I2E_STAGES } from '../data/i2eMethodology';
import type { ProjectRecord } from '../types/i2e';

interface AiAssistantViewProps {
  project: ProjectRecord;
  onLogAiAction: (summary: string, aiLevel: 'AI-1' | 'AI-2' | 'AI-3', humanApproved: boolean) => Promise<void>;
}

const MODES = [
  { id: 'analyze_problem', label: 'تحلیل مسئله و ۵ چرا (مرحله ۱)' },
  { id: 'generate_ideas', label: 'ایده‌پردازی و SCAMPER (مرحله ۲)' },
  { id: 'design_hypotheses', label: 'طراحی فرضیات و آزمون (مرحله ۳)' },
  { id: 'suggest_wbs', label: 'پیشنهاد ساختار WBS (مرحله ۷)' },
  { id: 'risk_analysis', label: 'شناسایی و تحلیل ریسک (فصل ۴.۲)' },
  { id: 'gate_readiness', label: 'کنترل آمادگی دروازه (M10)' },
  { id: 'general', label: 'پرسش تحلیلی آزاد I2E' },
] as const;

export function AiAssistantView({ project, onLogAiAction }: AiAssistantViewProps) {
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('analyze_problem');
  const [aiLevel, setAiLevel] = useState<'AI-1' | 'AI-2' | 'AI-3'>('AI-1');
  const [stageNumber, setStageNumber] = useState(project.currentStageNumber);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [disclaimer, setDisclaimer] = useState('');
  const [error, setError] = useState('');
  const [logged, setLogged] = useState(false);
  const [statusInfo, setStatusInfo] = useState<{
    configured: boolean;
    provider: string;
    model: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setStatusInfo(d);
      })
      .catch(() => {
        // leave null on transient network errors
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (prompt.trim().length < 2) return;
    setLoading(true);
    setError('');
    setResult('');
    setLogged(false);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 70000);
    try {
      const resp = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode,
          aiLevel,
          stageNumber,
          projectTitle: project.title,
          projectType: project.projectType,
          executionLevel: project.executionLevel,
          context: `مسئله فعلی: ${project.problemStatement || 'ثبت نشده'}\nخلاصه: ${project.summary || 'ثبت نشده'}\nپیشرفت: ${project.progressPercent}٪`,
          userPrompt: prompt.trim(),
        }),
      });
      const raw = await resp.text();
      let data: { text?: string; disclaimer?: string; error?: string } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          resp.ok
            ? 'پاسخ نامعتبر از سرور هوش مصنوعی دریافت شد.'
            : `خطای سرور (${resp.status}) در ارتباط با سرویس هوش مصنوعی.`,
        );
      }
      if (!resp.ok) throw new Error(data.error || 'خطا در ارتباط با دستیار هوشمند');
      if (!data.text) throw new Error('پاسخ خالی از سرویس هوش مصنوعی دریافت شد.');
      setResult(data.text);
      setDisclaimer(data.disclaimer || '');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('زمان پاسخ‌گویی دستیار هوشمند به پایان رسید. لطفاً دوباره تلاش کنید.');
      } else {
        setError(err instanceof Error ? err.message : 'خطا در فراخوانی سرویس AI.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const handleApproveLog = async () => {
    await onLogAiAction(
      `خروجی ${aiLevel} در حالت ${mode} برای مرحله I2E-${String(stageNumber).padStart(2, '0')} پس از بازبینی انسانی ثبت شد.`,
      aiLevel,
      true,
    );
    setLogged(true);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            دستیار هوشمند کنترل‌شده (ماژول M15)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            مطابق فصل ۷ سند I2E-MTH-001، هوش مصنوعی فقط دستیار تحلیلی و تولیدی است، نه مرجع تصمیم‌گیری مستقل.
          </p>

          <div className="mt-4 space-y-2">
            {AI_LEVELS.map((lvl) => (
              <div
                key={lvl.code}
                className={`rounded-lg border p-3 text-xs ${
                  lvl.allowed
                    ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                    : 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="ltr-code">{lvl.code}</span>
                  <span className={lvl.allowed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                    {lvl.allowed ? 'مجاز با نظارت انسانی' : 'غیرمجاز در نسخه ۱.۰'}
                  </span>
                </div>
                <div className="mt-1 font-medium text-slate-900 dark:text-slate-100">
                  {lvl.title}
                </div>
                <p className="mt-0.5 leading-relaxed text-slate-500">{lvl.note}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Server className="h-4 w-4 text-slate-500" />
            <span>اتصال ارائه‌دهنده هوش مصنوعی</span>
          </div>
          <div className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center justify-between gap-2">
              <span>سرویس فعال:</span>
              <span className="ltr-code font-medium text-slate-900 dark:text-slate-100">
                {statusInfo?.provider || 'Google Gemini'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>مدل:</span>
              <span className="ltr-code font-medium text-slate-900 dark:text-slate-100">
                {statusInfo?.model || 'gemini-helium'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>وضعیت سرور:</span>
              <span
                className={
                  statusInfo?.configured
                    ? 'font-medium text-emerald-700 dark:text-emerald-400'
                    : 'font-medium text-amber-700 dark:text-amber-400'
                }
              >
                {statusInfo === null
                  ? 'در حال بررسی...'
                  : statusInfo.configured
                    ? 'متصل (سمت سرور)'
                    : 'کلید روی سرور تنظیم نشده'}
              </span>
            </div>
            <p className="border-t border-slate-200 pt-2 leading-6 text-slate-500 dark:border-slate-800 dark:text-slate-400">
              اتصال هوش مصنوعی از طریق سرور میانی انجام می‌شود و کلیدها در تنظیمات محیطی سرور نگهداری می‌شوند. امکان اتصال به مدل‌های دیگر در همین لایه سرور قابل توسعه است.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-8">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                مأموریت تخصصی
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                سطح اختیار AI
              </label>
              <select
                value={aiLevel}
                onChange={(e) => setAiLevel(e.target.value as 'AI-1' | 'AI-2' | 'AI-3')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="AI-1">AI-1: پیشنهاد و پیش‌نویس</option>
                <option value="AI-2">AI-2: تحلیل و مقایسه</option>
                <option value="AI-3">AI-3: عملیات محدود</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                مرحله مرجع
              </label>
              <select
                value={stageNumber}
                onChange={(e) => setStageNumber(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {I2E_STAGES.map((s) => (
                  <option key={s.code} value={s.number}>
                    {s.code} — {s.shortTitleFa}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              شرح درخواست از دستیار برای پروژه «{project.title}»
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: علل ریشه‌ای ریزش مخاطبان و ۵ سؤال مصاحبه نیمه‌ساختاریافته پیشنهاد بده..."
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? 'در حال تحلیل...' : 'ارسال به دستیار هوشمند'}
            </button>
          </div>
        </form>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{disclaimer}</span>
              </div>
            </div>
            <div className="mt-4 whitespace-pre-wrap text-sm leading-8 text-slate-800 dark:text-slate-200">
              {result}
            </div>
            <div className="mt-5 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
              {logged ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  تأیید انسانی در تاریخچه ممیزی ثبت شد
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleApproveLog}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  بازبینی انسانی انجام شد — ثبت در Audit Log
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
