import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Columns3,
  Droplets,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type {
  BladeCondition,
  SoakPreference,
  SteelItem,
  WhetstoneItem,
} from '../types/whetstone';
import {
  CATEGORY_BADGE_CLASSES,
  CATEGORY_LABELS,
  diagnoseProgression,
  formatGrit,
  formatHrcRange,
  formatMicron,
  formatPrice,
  formatSoak,
} from '../lib/whetstone';

interface SteelDiagnosticPanelProps {
  steels: SteelItem[];
  items: WhetstoneItem[];
  onCompareStones: (stoneIds: string[]) => void;
}

const CONDITIONS: { id: BladeCondition; label: string; desc: string }[] = [
  {
    id: 'maintenance',
    label: '日常の切れ味維持',
    desc: 'まだ切れるが引っ掛かりが少し落ちてきた',
  },
  {
    id: 'dull',
    label: 'トマトが切れない・鈍い',
    desc: 'しばらく研いでおらず刃先が丸まっている',
  },
  {
    id: 'chipped',
    label: '刃こぼれ・欠け修正',
    desc: '目に見える小さな欠けや刃の歪みがある',
  },
];

const BUDGET_OPTIONS: { label: string; value: number | null }[] = [
  { label: '〜¥8,000', value: 8000 },
  { label: '〜¥15,000', value: 15000 },
  { label: '〜¥25,000', value: 25000 },
  { label: '上限なし', value: null },
];

export const SteelDiagnosticPanel: React.FC<SteelDiagnosticPanelProps> = ({
  steels,
  items,
  onCompareStones,
}) => {
  const [selectedSteelId, setSelectedSteelId] = useState<string>('vg10');
  const [condition, setCondition] = useState<BladeCondition>('dull');
  const [soakPref, setSoakPref] = useState<SoakPreference>('splash_only');
  const [budgetCap, setBudgetCap] = useState<number | null>(15000);
  const [includeFlattener, setIncludeFlattener] = useState<boolean>(false);

  const selectedSteel = useMemo(
    () => steels.find((s) => s.id === selectedSteelId) ?? steels[0],
    [steels, selectedSteelId]
  );

  const result = useMemo(
    () =>
      diagnoseProgression({
        steel: selectedSteel,
        condition,
        soakPref,
        budgetCap,
        includeFlattener,
        items,
      }),
    [selectedSteel, condition, soakPref, budgetCap, includeFlattener, items]
  );

  const recommendedIds = result.steps.map((s) => s.stone.id);

  return (
    <section
      id="diagnostic"
      className="rounded-sm border border-slate-300 bg-white shadow-xs overflow-hidden"
    >
      {/* Header Bar */}
      <div className="border-b border-slate-200 bg-slate-900 px-5 py-4 text-white flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-[10px] font-mono font-semibold uppercase tracking-widest text-sky-300">
            INTERACTIVE STEEL × WHETSTONE DIAGNOSTIC
          </div>
          <h2 className="mt-0.5 text-base sm:text-lg font-bold tracking-tight">
            手持ち包丁の鋼材 × 刃の状態 → 最適砥石ステップ診断
          </h2>
        </div>
        <div className="text-[11px] font-mono text-slate-300">
          HRC・炭化物特性・番手倍率から自動算出
        </div>
      </div>

      <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: Input Controls */}
        <div className="lg:col-span-5 p-5 space-y-5 bg-slate-50/60">
          {/* 1. Steel Selector */}
          <div>
            <label
              htmlFor="steel-select"
              className="block text-xs font-bold text-slate-900 mb-2"
            >
              1. 包丁の鋼材を選ぶ（全{steels.length}種）
            </label>
            <select
              id="steel-select"
              value={selectedSteelId}
              onChange={(e) => setSelectedSteelId(e.target.value)}
              className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 focus:border-sky-600 focus:outline-none cursor-pointer"
            >
              {(['ステンレス系', '炭素鋼（ハガネ）', '粉末ハイス・超硬系'] as const).map(
                (group) => (
                  <optgroup key={group} label={group}>
                    {steels
                      .filter((s) => s.group === group)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}（{formatHrcRange(s.hrc_min, s.hrc_max)}）
                        </option>
                      ))}
                  </optgroup>
                )
              )}
            </select>

            {/* Quick Steel Profile Card */}
            <div className="mt-3 rounded-sm border border-slate-200 bg-white p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{selectedSteel.name}</span>
                <span className="rounded-xs bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  {formatHrcRange(selectedSteel.hrc_min, selectedSteel.hrc_max)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] border-t border-slate-100 pt-2">
                <div>
                  <span className="text-slate-500">炭素(C) / クロム(Cr):</span>
                  <div className="font-mono font-semibold text-slate-800">
                    C {selectedSteel.carbon_pct} / Cr {selectedSteel.chromium_pct}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">耐錆性:</span>
                  <div className="font-semibold text-slate-800">
                    {selectedSteel.rust_resistance}
                  </div>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 border-t border-slate-100 pt-2">
                {selectedSteel.carbide_note}
              </p>
              <div className="text-[11px] text-slate-500">
                代表例:{' '}
                <span className="text-slate-700">
                  {selectedSteel.representative_knives.join(' / ')}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Blade Condition */}
          <div>
            <div className="text-xs font-bold text-slate-900 mb-2">
              2. 現在の刃の状態
            </div>
            <div className="grid gap-2">
              {CONDITIONS.map((c) => {
                const active = condition === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCondition(c.id)}
                    className={`text-left rounded-sm border px-3 py-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-700 bg-sky-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{c.label}</span>
                      {active && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{c.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Soak Preference & Budget */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-bold text-slate-900 mb-2">
                3. 浸水の手間
              </div>
              <div className="grid gap-1.5">
                <button
                  type="button"
                  onClick={() => setSoakPref('splash_only')}
                  className={`rounded-sm border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    soakPref === 'splash_only'
                      ? 'border-sky-700 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  水かけ即研ぎのみ
                  <span className="block text-[10px] font-normal text-slate-500">
                    Splash &amp; Go（浸水0分）
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoakPref('any')}
                  className={`rounded-sm border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    soakPref === 'any'
                      ? 'border-sky-700 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  浸水タイプもOK
                  <span className="block text-[10px] font-normal text-slate-500">
                    セラックス・リカ・キング含む
                  </span>
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-900 mb-2">
                4. 予算上限目安
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BUDGET_OPTIONS.map((opt) => {
                  const active = budgetCap === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setBudgetCap(opt.value)}
                      className={`rounded-sm border px-2.5 py-2 text-xs font-mono font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <label className="mt-2.5 flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeFlattener}
                  onChange={(e) => setIncludeFlattener(e.target.checked)}
                  className="h-3.5 w-3.5 rounded-xs border-slate-300 text-sky-700 focus:ring-sky-600"
                />
                面直し用ダイヤ（アトマ）も同時提案
              </label>
            </div>
          </div>
        </div>

        {/* Right: Output Recommendation */}
        <div className="lg:col-span-7 p-5 flex flex-col justify-between bg-white">
          <div>
            {/* Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">
                  推奨番手ステップ（{result.steps.length}アイテム構成）
                </div>
                <div className="mt-1 font-mono text-sm sm:text-base font-bold text-slate-900">
                  {result.gritJumpSummary}
                  {includeFlattener && (
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      ＋ 面直しダイヤ
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-slate-500">合計参考価格</div>
                <div className="flex items-center justify-end gap-2">
                  <span className="font-mono text-lg sm:text-xl font-bold text-slate-900">
                    {formatPrice(result.totalPrice)}
                  </span>
                  {budgetCap !== null && (
                    <span
                      className={`rounded-xs border px-1.5 py-0.5 text-[10px] font-bold ${
                        result.withinBudget
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-amber-300 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {result.withinBudget ? '予算内' : '予算超過'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Grit Jump Explanation */}
            <div className="mt-4 rounded-sm border border-sky-200 bg-sky-50/60 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed">
              <span className="font-bold text-sky-900">番手構成の根拠: </span>
              {result.gritJumpExplanation}
            </div>

            {/* Recommended Stone Cards */}
            <div className="mt-4 space-y-2.5">
              {result.steps.map((step, index) => (
                <div
                  key={step.stone.id}
                  className="rounded-sm border border-slate-200 bg-white p-3.5 hover:border-slate-400 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-xs bg-slate-900 font-mono text-[11px] font-bold text-white">
                        {index + 1}
                      </span>
                      <span className="text-xs font-bold text-sky-800">
                        {step.role}
                      </span>
                      <span
                        className={`inline-flex rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGE_CLASSES[step.stone.category]}`}
                      >
                        {CATEGORY_LABELS[step.stone.category]}
                      </span>
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-900">
                      {formatPrice(step.stone.price_jpy_est)}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                    <a
                      href={`/items/${step.stone.id}`}
                      className="text-sm font-bold text-slate-900 hover:text-sky-700 underline decoration-slate-300 underline-offset-2"
                    >
                      {step.stone.name}
                    </a>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-600">
                      <span className="font-bold text-slate-900">
                        {formatGrit(step.stone.grit_jis)}
                      </span>
                      <span>({formatMicron(step.stone.micron)})</span>
                      <span className="text-slate-300">|</span>
                      <span className="inline-flex items-center gap-1">
                        <Droplets className="h-3 w-3 text-sky-700" />
                        {formatSoak(step.stone)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {step.reason}
                  </p>
                </div>
              ))}
            </div>

            {/* Advisory Notes */}
            {result.advisoryNotes.length > 0 && (
              <div className="mt-4 rounded-sm border border-amber-200 bg-amber-50/50 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  運用・保管上の客観的注意点
                </div>
                <ul className="space-y-1 text-[11px] text-amber-950/90 leading-relaxed list-disc pl-4">
                  {result.advisoryNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-slate-400" />
              推奨仕上帯域（{selectedSteel.name}）:{' '}
              <span className="font-mono font-semibold text-slate-800">
                {selectedSteel.recommended_finish_grit}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onCompareStones(recommendedIds.slice(0, 4))}
              className="inline-flex items-center gap-2 rounded-sm bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-700 transition-colors cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5" />
              おすすめ砥石（{Math.min(recommendedIds.length, 4)}点）を並べて比較する
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
