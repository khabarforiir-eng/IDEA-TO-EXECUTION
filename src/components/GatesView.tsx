import { useState } from 'react';
import { CheckCircle2, Clock, PauseCircle, XCircle, RotateCcw } from 'lucide-react';
import { GATE_DECISION_LABELS, I2E_GATES } from '../data/i2eMethodology';
import type { ProjectWorkspaceBundle } from '../lib/i2eService';
import type {
  GateCode,
  GateDecisionRecord,
  GateDecisionValue,
  ProjectRecord,
} from '../types/i2e';

interface GatesViewProps {
  project: ProjectRecord;
  bundle: ProjectWorkspaceBundle;
  onSaveGate: (
    gateCode: GateCode,
    decision: GateDecisionValue,
    decidedBy: string,
    rationale: string,
    criteriaChecked: string[],
    exists: boolean,
  ) => Promise<void>;
}

export function GatesView({ project, bundle, onSaveGate }: GatesViewProps) {
  const [selectedGate, setSelectedGate] = useState<GateCode>(I2E_GATES[0].code);
  const gateDef = I2E_GATES.find((g) => g.code === selectedGate) ?? I2E_GATES[0];
  const existing = bundle.gates.find((g) => g.gateCode === selectedGate);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-2 lg:col-span-4">
        <div className="mb-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            دروازه‌های تصمیم‌گیری (G0 تا G7 و خاتمه)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ماژول M10 · تصمیم‌گیری مبتنی بر شواهد و معیار توسط مرجع انسانی
          </p>
        </div>

        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {I2E_GATES.map((g) => {
            const rec = bundle.gates.find((r) => r.gateCode === g.code);
            const dec = rec?.decision || 'pending';
            const active = g.code === selectedGate;
            return (
              <button
                key={g.code}
                type="button"
                onClick={() => setSelectedGate(g.code)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right transition-colors ${
                  active ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {g.titleFa}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {g.decisionTitle}
                  </div>
                </div>
                <span className="shrink-0 flex items-center gap-1.5 text-xs font-medium">
                  <GateIcon decision={dec} />
                  <span
                    className={
                      dec === 'go'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : dec === 'kill'
                          ? 'text-rose-700 dark:text-rose-400'
                          : dec === 'revise' || dec === 'hold'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500'
                    }
                  >
                    {GATE_DECISION_LABELS[dec]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-8">
        <GateReviewPanel
          key={`${gateDef.code}-${existing?.decision || 'pending'}-${existing?.criteriaChecked.length || 0}`}
          project={project}
          gateDef={gateDef}
          existing={existing}
          onSave={onSaveGate}
        />
      </div>
    </div>
  );
}

function GateIcon({ decision }: { decision: GateDecisionValue }) {
  switch (decision) {
    case 'go':
      return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    case 'revise':
      return <RotateCcw className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
    case 'hold':
      return <PauseCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
    case 'kill':
      return <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
    default:
      return <Clock className="h-4 w-4 text-slate-400" />;
  }
}

function GateReviewPanel({
  project,
  gateDef,
  existing,
  onSave,
}: {
  project: ProjectRecord;
  gateDef: (typeof I2E_GATES)[number];
  existing?: GateDecisionRecord;
  onSave: GatesViewProps['onSaveGate'];
}) {
  const [decision, setDecision] = useState<GateDecisionValue>(existing?.decision || 'pending');
  const [decidedBy, setDecidedBy] = useState(existing?.decidedBy || project.sponsorName || '');
  const [rationale, setRationale] = useState(existing?.rationale || '');
  const [checked, setChecked] = useState<string[]>(existing?.criteriaChecked || []);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const toggleCriterion = (c: string) => {
    setChecked((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const handleSave = async () => {
    if (decision === 'go' && checked.length < gateDef.criteria.length) {
      setError('برای تصویب نهایی (Go)، ابتدا تمام معیارهای عبور دروازه را بررسی و تأیید کنید.');
      return;
    }
    if (!rationale.trim() && decision !== 'pending') {
      setError('ثبت استدلال تصمیم‌گیرنده در I2E الزامی است (اصل ۳: مستندسازی تمام تصمیم‌های مهم).');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await onSave(gateDef.code, decision, decidedBy, rationale, checked, Boolean(existing));
      setMessage(`تصمیم دروازه ${gateDef.code} با موفقیت ثبت و در سابقه ممیزی درج شد.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت تصمیم با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {gateDef.decisionTitle} · پروژه: {project.title}
        </div>
        <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100">
          {gateDef.titleFa}
        </h3>
      </div>

      {message && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="mt-5">
        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          معیارهای عبور از دروازه ({checked.length} از {gateDef.criteria.length})
        </h4>
        <div className="mt-3 space-y-2.5">
          {gateDef.criteria.map((c) => {
            const isChecked = checked.includes(c);
            return (
              <label
                key={c}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-4 py-3 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleCriterion(c)}
                  className="mt-1 rounded border-slate-300"
                />
                <span className="text-sm text-slate-800 dark:text-slate-200">{c}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            تصمیم نهایی دروازه
          </label>
          <select
            value={decision}
            onChange={(e) => setDecision(e.target.value as GateDecisionValue)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="pending">در انتظار تصمیم</option>
            {gateDef.possibleDecisions.map((d) => (
              <option key={d} value={d}>
                {GATE_DECISION_LABELS[d]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            نام مرجع تصمیم‌گیرنده (انسانی)
          </label>
          <input
            type="text"
            value={decidedBy}
            onChange={(e) => setDecidedBy(e.target.value)}
            placeholder="مثال: کمیته راهبری / حامی پروژه"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
          استدلال، شواهد مستند و مصوبات دروازه *
        </label>
        <textarea
          rows={4}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          placeholder="دلایل تأیید، شروط اصلاحی یا علت توقف/تعلیق را ثبت کنید..."
          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </div>

      <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
        >
          {saving ? 'در حال ثبت...' : 'ثبت تصمیم رسمی دروازه'}
        </button>
      </div>
    </div>
  );
}
