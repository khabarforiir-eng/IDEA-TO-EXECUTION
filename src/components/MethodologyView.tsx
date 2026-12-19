import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import {
  GOVERNING_PRINCIPLES,
  I2E_MODULES,
  METHODOLOGY_META,
  PROJECT_TYPES,
  REFERENCE_STANDARDS,
} from '../data/i2eMethodology';
import type { MethodologyVersionRecord } from '../types/i2e';

interface MethodologyViewProps {
  versions: MethodologyVersionRecord[];
  onCreateVersion: (input: {
    versionCode: string;
    title: string;
    description: string;
    requireStrictGates: boolean;
    aiMaxLevel: 'AI-1' | 'AI-2' | 'AI-3';
    customNotes: string;
  }) => Promise<void>;
}

export function MethodologyView({ versions, onCreateVersion }: MethodologyViewProps) {
  const [versionCode, setVersionCode] = useState('V1.1');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [aiMaxLevel, setAiMaxLevel] = useState<'AI-1' | 'AI-2' | 'AI-3'>('AI-2');
  const [requireStrictGates, setRequireStrictGates] = useState(true);
  const [customNotes, setCustomNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !versionCode.trim()) return;
    setSaving(true);
    try {
      await onCreateVersion({
        versionCode: versionCode.trim(),
        title: title.trim(),
        description: description.trim(),
        requireStrictGates,
        aiMaxLevel,
        customNotes: customNotes.trim(),
      });
      setTitle('');
      setDescription('');
      setCustomNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Version Management (Ch 10.4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            نسخه‌های متدولوژی (فصل ۱۰.۴)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            هر پروژه به یک نسخه مشخص متدولوژی قفل می‌شود تا ارتقای آینده بدون مهاجرت کنترل‌شده، ساختار پروژه‌های جاری را تغییر ندهد.
          </p>

          <div className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            <div className="p-4">
              <div className="flex items-center justify-between">
                <span className="ltr-code text-xs font-bold text-slate-900 dark:text-slate-100">
                  {METHODOLOGY_META.code} v{METHODOLOGY_META.version}
                </span>
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  نسخه پایه رسمی (قفل‌شده)
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {METHODOLOGY_META.titleFa}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                ۱۰ مرحله · ۸۰ سند · ۸ دروازه تصمیم‌گیری + خاتمه · حداکثر اختیار AI: AI-3
              </p>
            </div>

            {versions.map((v) => (
              <div key={v.id} className="p-4">
                <div className="flex items-center justify-between">
                  <span className="ltr-code text-xs font-bold text-slate-900 dark:text-slate-100">
                    {v.versionCode}
                  </span>
                  <span className="text-xs text-slate-500">
                    سقف AI: <span className="ltr-code">{v.aiMaxLevel}</span> ·{' '}
                    {v.requireStrictGates ? 'دروازه سخت‌گیرانه' : 'دروازه منعطف'}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {v.title}
                </p>
                {v.description && (
                  <p className="mt-0.5 text-xs text-slate-500">{v.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            تعریف نسخه سفارشی جدید متدولوژی
          </h3>
          <div className="mt-4 space-y-3">
            <input
              type="text"
              value={versionCode}
              onChange={(e) => setVersionCode(e.target.value)}
              placeholder="کد نسخه (مثال: I2E-ORG-V1.1)"
              className="ltr-code w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان نسخه سفارشی *"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              required
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="شرح تفاوت یا هدف این نسخه..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={aiMaxLevel}
              onChange={(e) => setAiMaxLevel(e.target.value as 'AI-1' | 'AI-2' | 'AI-3')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="AI-1">سقف اختیار هوش مصنوعی: AI-1</option>
              <option value="AI-2">سقف اختیار هوش مصنوعی: AI-2</option>
              <option value="AI-3">سقف اختیار هوش مصنوعی: AI-3</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={requireStrictGates}
                onChange={(e) => setRequireStrictGates(e.target.checked)}
                className="rounded border-slate-300"
              />
              الزام بررسی کامل تمام معیارها پیش از عبور از دروازه‌ها
            </label>
            <textarea
              rows={2}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="دستورالعمل‌های تکمیلی سازمانی..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-4 w-4" />
              {saving ? 'در حال ثبت...' : 'ایجاد نسخه متدولوژی'}
            </button>
          </div>
        </form>
      </div>

      {/* Reference Grids */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            ۱۰ اصل حاکم متدولوژی (فصل ۱.۳)
          </h3>
          <ol className="mt-3 list-decimal space-y-1.5 pr-5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {GOVERNING_PRINCIPLES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            ۱۷ ماژول نرم‌افزاری (فصل ۱۰.۱)
          </h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {I2E_MODULES.map((m) => (
              <div key={m.code} className="flex items-center justify-between py-1.5">
                <span className="font-medium text-slate-900 dark:text-slate-100">{m.fa}</span>
                <span className="ltr-code text-slate-500">{m.code}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ۱۱ استاندارد مرجع (فصل ۱۱)
            </h3>
            <div className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {REFERENCE_STANDARDS.map((s) => (
                <div key={s.code} className="flex items-center justify-between py-1.5">
                  <span className="ltr-code font-medium text-slate-900 dark:text-slate-100">{s.code}</span>
                  <span className="text-slate-500">{s.area}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              ۸ نوع پروژه قابل تطبیق (فصل ۹)
            </h3>
            <div className="mt-3 space-y-2 text-xs">
              {Object.values(PROJECT_TYPES).map((pt) => (
                <div key={pt.label}>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{pt.label}: </span>
                  <span className="text-slate-500">{pt.focus}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
