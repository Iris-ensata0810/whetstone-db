import React, { useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  X,
  Columns3,
  LayoutGrid,
  Table2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ExternalLink,
  Info,
} from 'lucide-react';
import type {
  SteelItem,
  WhetstoneCategory,
  WhetstoneItem,
} from '../types/whetstone';
import {
  CATEGORY_BADGE_CLASSES,
  CATEGORY_LABELS,
  OBJECTIVE_PRESETS,
  formatGrit,
  formatHrcRange,
  formatMicron,
  formatPrice,
  formatSoak,
  formatVerificationBadge,
} from '../lib/whetstone';
import { SteelDiagnosticPanel } from './SteelDiagnosticPanel';
import { CompareModal } from './CompareModal';

interface WhetstoneExplorerProps {
  items: WhetstoneItem[];
  steels: SteelItem[];
}

type SortKey =
  | 'grit_asc'
  | 'grit_desc'
  | 'price_asc'
  | 'price_desc'
  | 'hrc_desc';

const MOBILE_CATEGORY_LABELS: Record<WhetstoneCategory, string> = {
  rough: '荒砥',
  medium: '中砥',
  finish: '仕上',
  flattening: '面直し',
};

export const WhetstoneExplorer: React.FC<WhetstoneExplorerProps> = ({
  items,
  steels,
}) => {
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Advanced filter states (collapsed by default)
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<WhetstoneCategory | 'all'>('all');
  const [splashOnly, setSplashOnly] = useState<boolean>(false);
  const [baseIncludedOnly, setBaseIncludedOnly] = useState<boolean>(false);
  const [minHrcCap, setMinHrcCap] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(20000);

  const [sortBy, setSortBy] = useState<SortKey>('grit_asc');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Compare state (max 4)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState<boolean>(false);

  const brands = useMemo(
    () => Array.from(new Set(items.map((i) => i.brand))),
    [items]
  );

  const presetCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const preset of OBJECTIVE_PRESETS) {
      map[preset.id] = items.filter(preset.predicate).length;
    }
    return map;
  }, [items]);

  const activePreset = useMemo(
    () => OBJECTIVE_PRESETS.find((p) => p.id === activePresetId) ?? null,
    [activePresetId]
  );

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (brandFilter !== 'all') count++;
    if (categoryFilter !== 'all') count++;
    if (splashOnly) count++;
    if (baseIncludedOnly) count++;
    if (minHrcCap > 0) count++;
    if (maxPrice < 20000) count++;
    return count;
  }, [brandFilter, categoryFilter, splashOnly, baseIncludedOnly, minHrcCap, maxPrice]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = items.filter((item) => {
      if (activePreset && !activePreset.predicate(item)) return false;
      if (brandFilter !== 'all' && item.brand !== brandFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (splashOnly && !item.splash_and_go) return false;
      if (baseIncludedOnly && !item.base_included) return false;
      if (minHrcCap > 0 && item.recommended_hrc_max < minHrcCap) return false;
      if (item.price_jpy_est > maxPrice) return false;

      if (q) {
        const haystack = [
          item.name,
          item.brand,
          item.series,
          item.model_code,
          item.binder_type,
          item.abrasive_material,
          `#${item.grit_jis}`,
          item.official_notes,
          ...item.field_notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'grit_asc':
          return a.grit_jis - b.grit_jis || a.price_jpy_est - b.price_jpy_est;
        case 'grit_desc':
          return b.grit_jis - a.grit_jis || a.price_jpy_est - b.price_jpy_est;
        case 'price_asc':
          return a.price_jpy_est - b.price_jpy_est;
        case 'price_desc':
          return b.price_jpy_est - a.price_jpy_est;
        case 'hrc_desc':
          return b.recommended_hrc_max - a.recommended_hrc_max || a.grit_jis - b.grit_jis;
        default:
          return 0;
      }
    });
  }, [
    items,
    activePreset,
    brandFilter,
    categoryFilter,
    splashOnly,
    baseIncludedOnly,
    minHrcCap,
    maxPrice,
    searchQuery,
    sortBy,
  ]);

  const compareItems = useMemo(
    () =>
      compareIds
        .map((id) => items.find((i) => i.id === id))
        .filter((x): x is WhetstoneItem => Boolean(x)),
    [compareIds, items]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleDiagnosticCompare = (stoneIds: string[]) => {
    setCompareIds(stoneIds.slice(0, 4));
    setCompareOpen(true);
  };

  const toggleSort = (field: 'grit' | 'price') => {
    setSortBy((prev) => {
      if (field === 'grit') return prev === 'grit_asc' ? 'grit_desc' : 'grit_asc';
      return prev === 'price_asc' ? 'price_desc' : 'price_asc';
    });
  };

  const gritLogMin = Math.log10(100);
  const gritLogMax = useMemo(
    () =>
      Math.max(
        ...filteredItems.map((i) => Math.log10(Math.max(i.grit_jis, 100))),
        Math.log10(8000)
      ),
    [filteredItems]
  );

  const resetAllFilters = () => {
    setActivePresetId(null);
    setSearchQuery('');
    setBrandFilter('all');
    setCategoryFilter('all');
    setSplashOnly(false);
    setBaseIncludedOnly(false);
    setMinHrcCap(0);
    setMaxPrice(20000);
  };

  return (
    <div className="space-y-8">
      {/* 1. Headline Interactive Steel x Whetstone Diagnostic */}
      <SteelDiagnosticPanel
        steels={steels}
        items={items}
        onCompareStones={handleDiagnosticCompare}
      />

      {/* 2. 4-Card One-Click Presets */}
      <section aria-label="条件プリセット抽出">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">
            条件ワンクリック抽出（全{items.length}製品）
          </h2>
          {activePreset && (
            <button
              type="button"
              onClick={() => setActivePresetId(null)}
              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
            >
              プリセット解除
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OBJECTIVE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setActivePresetId((prev) => (prev === preset.id ? null : preset.id))
                }
                className={`text-left rounded-sm border p-4 transition-all cursor-pointer ${
                  active
                    ? 'border-sky-700 bg-sky-50/70 ring-1 ring-sky-700'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {preset.label}
                  </span>
                  <span
                    className={`shrink-0 rounded-xs px-1.5 py-0.5 font-mono text-xs font-bold ${
                      active
                        ? 'bg-sky-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {presetCounts[preset.id]}件
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                  {preset.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Transparent Rule Banner when Preset is Active */}
        {activePreset && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-950">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-sky-700 shrink-0" />
              <span>
                <strong className="font-bold">{activePreset.label}</strong> 適用中 —{' '}
                <code className="font-mono text-[11px] bg-white/80 px-1.5 py-0.5 rounded-xs border border-sky-200">
                  {activePreset.ruleText}
                </code>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActivePresetId(null)}
              className="inline-flex items-center gap-1 rounded-xs border border-sky-300 bg-white px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
            >
              <X className="h-3 w-3" />
              解除
            </button>
          </div>
        )}
      </section>

      {/* 3. Toolbar: Search, Sort, Collapsed Filter Toggle, View Toggle */}
      <section aria-label="砥石スペック一覧">
        <div className="rounded-sm border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="製品名・ブランド・番手(#1000)・結合剤で検索..."
                className="w-full rounded-sm border border-slate-300 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="検索クリア"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  filtersOpen || activeAdvancedFilterCount > 0
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                詳細フィルタ
                {activeAdvancedFilterCount > 0 && (
                  <span className="rounded-xs bg-sky-500 px-1.5 py-0.2 font-mono text-[10px] text-white">
                    {activeAdvancedFilterCount}
                  </span>
                )}
                {filtersOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="並び替え"
                className="rounded-sm border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none cursor-pointer"
              >
                <option value="grit_asc">番手：荒い順 (#140→#8000)</option>
                <option value="grit_desc">番手：細かい順 (#8000→#140)</option>
                <option value="price_asc">価格：安い順</option>
                <option value="price_desc">価格：高い順</option>
                <option value="hrc_desc">適合HRC上限：高い順</option>
              </select>

              <div className="inline-flex rounded-sm border border-slate-300 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1 rounded-xs px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  表
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`inline-flex items-center gap-1 rounded-xs px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  カード
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Advanced Filter Drawer (Collapsed by default) */}
          {filtersOpen && (
            <div className="mt-4 border-t border-slate-200 pt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  メーカー
                </label>
                <select
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                  className="w-full rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="all">すべて</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  カテゴリ
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) =>
                    setCategoryFilter(e.target.value as WhetstoneCategory | 'all')
                  }
                  className="w-full rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value="all">すべて</option>
                  <option value="rough">荒砥</option>
                  <option value="medium">中砥</option>
                  <option value="finish">仕上砥</option>
                  <option value="flattening">面直し・ダイヤ</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  適合鋼材HRC上限（下限指定）
                </label>
                <select
                  value={minHrcCap}
                  onChange={(e) => setMinHrcCap(Number(e.target.value))}
                  className="w-full rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                >
                  <option value={0}>指定なし</option>
                  <option value={64}>HRC 64+ 対応（SG2 / 青紙スーパー）</option>
                  <option value={66}>HRC 66+ 対応（HAP40 / 高硬度）</option>
                  <option value={67}>HRC 67+ 対応（ZDP-189）</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  参考価格上限: <span className="font-mono text-slate-900">{formatPrice(maxPrice)}</span>
                </label>
                <input
                  type="range"
                  min={3000}
                  max={20000}
                  step={500}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-sky-700 mt-1"
                />
              </div>

              <div className="flex flex-col justify-center gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={splashOnly}
                    onChange={(e) => setSplashOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded-xs border-slate-300 text-sky-700"
                  />
                  <span>水かけ即研ぎのみ</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={baseIncludedOnly}
                    onChange={(e) => setBaseIncludedOnly(e.target.checked)}
                    className="h-3.5 w-3.5 rounded-xs border-slate-300 text-sky-700"
                  />
                  <span>砥石台・ケース付属のみ</span>
                </label>
              </div>
            </div>
          )}

          {/* Status Bar */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div>
              表示件数:{' '}
              <span className="font-mono font-bold text-slate-900">
                {filteredItems.length}
              </span>{' '}
              / {items.length} 製品
              <span className="ml-3 hidden sm:inline text-[11px]">
                ※ 各行のチェックボックスで最大4製品を横並び比較可能
              </span>
            </div>
            {(activePresetId || searchQuery || activeAdvancedFilterCount > 0) && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                条件をリセット
              </button>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredItems.length === 0 ? (
          <div className="mt-4 rounded-sm border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              該当する砥石が見つかりませんでした
            </p>
            <p className="mt-1 text-xs text-slate-500">
              条件を緩めるか、フィルタをリセットしてください。
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-sm bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              全フィルタをリセット
            </button>
          </div>
        ) : viewMode === 'table' ? (
          /* Table View */
          <div className="mt-4">
            {/* Mobile Compact 4-Column Spec Table (no horizontal scroll) */}
            <div className="md:hidden rounded-sm border border-slate-200 bg-white overflow-hidden">
              <table className="table-fixed w-full border-collapse text-[11px]">
                <colgroup>
                  <col className="w-[46%]" />
                  <col className="w-[18%]" />
                  <col className="w-[16%]" />
                  <col className="w-[20%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-600">
                    <th className="px-2 py-2 text-left">砥石名</th>
                    <th className="px-1.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('grit')}
                        className="inline-flex items-center justify-end gap-0.5 font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        番手
                        {sortBy === 'grit_asc' && <span className="text-[9px]">▲</span>}
                        {sortBy === 'grit_desc' && <span className="text-[9px]">▼</span>}
                      </button>
                    </th>
                    <th className="px-1 py-2 text-center whitespace-nowrap">即研ぎ</th>
                    <th className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('price')}
                        className="inline-flex items-center justify-end gap-0.5 font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                      >
                        価格
                        {sortBy === 'price_asc' && <span className="text-[9px]">▲</span>}
                        {sortBy === 'price_desc' && <span className="text-[9px]">▼</span>}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredItems.map((item) => {
                    const gritPct = Math.max(
                      12,
                      Math.min(
                        100,
                        Math.round(
                          ((Math.log10(Math.max(item.grit_jis, 100)) - gritLogMin) /
                            Math.max(gritLogMax - gritLogMin, 0.1)) *
                            100
                        )
                      )
                    );
                    const hasHrc =
                      typeof item.recommended_hrc_min === 'number' &&
                      typeof item.recommended_hrc_max === 'number' &&
                      item.recommended_hrc_max > 0;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-2 py-2 align-top">
                          <a
                            href={`/items/${item.id}/`}
                            className="block font-bold text-slate-900 hover:text-sky-700 leading-tight break-words"
                          >
                            {item.name}
                          </a>
                          <div className="mt-0.5 text-[9.5px] text-slate-500 leading-tight break-words">
                            {item.brand}・{MOBILE_CATEGORY_LABELS[item.category]}
                            {hasHrc && (
                              <span className="ml-1 font-mono text-slate-400">
                                {formatHrcRange(
                                  item.recommended_hrc_min,
                                  item.recommended_hrc_max
                                )}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="relative px-1.5 py-2 text-right align-middle whitespace-nowrap">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-1.5 left-0.5 rounded-xs"
                            style={{
                              width: `calc(${gritPct}% - 4px)`,
                              backgroundColor: 'rgba(250, 204, 21, 0.35)',
                            }}
                          />
                          <span className="relative z-10 font-mono font-bold text-slate-900">
                            {formatGrit(item.grit_jis)}
                          </span>
                        </td>
                        <td className="px-1 py-2 text-center align-middle whitespace-nowrap">
                          {item.splash_and_go ? (
                            <span className="font-bold text-sky-700">〇</span>
                          ) : (
                            <span className="text-[10px] font-medium text-amber-700">
                              浸水
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right align-middle font-mono font-bold text-slate-900 whitespace-nowrap">
                          {formatPrice(item.price_jpy_est)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Desktop Full Spec Table */}
            <div className="hidden md:block overflow-x-auto rounded-sm border border-slate-200 bg-white">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="w-10 px-3 py-2.5 text-center">比較</th>
                    <th className="px-3 py-2.5">製品名 / メーカー</th>
                    <th className="px-3 py-2.5">区分</th>
                    <th className="px-3 py-2.5 text-right">番手 (JIS)</th>
                    <th className="px-3 py-2.5 text-right">平均粒径</th>
                    <th className="px-3 py-2.5">浸水要否</th>
                    <th className="px-3 py-2.5">結合剤 / 砥粒</th>
                    <th className="px-3 py-2.5">適合HRC目安</th>
                    <th className="px-3 py-2.5 text-right">参考価格</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredItems.map((item) => {
                    const selected = compareIds.includes(item.id);
                    const disabled = !selected && compareIds.length >= 4;
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          selected ? 'bg-sky-50/40' : ''
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={selected}
                            disabled={disabled}
                            onChange={() => toggleCompare(item.id)}
                            aria-label={`${item.name}を比較に追加`}
                            className="h-4 w-4 rounded-xs border-slate-300 text-sky-700 focus:ring-sky-600 cursor-pointer disabled:opacity-40"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                            <span>{item.brand} / {item.series}</span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {item.model_code}
                            </span>
                            <span
                              className={`rounded-xs px-1.5 py-0.2 text-[10px] font-semibold ${formatVerificationBadge(item.verification_status).className}`}
                            >
                              {formatVerificationBadge(item.verification_status).label}
                            </span>
                          </div>
                          <a
                            href={`/items/${item.id}/`}
                            className="font-bold text-slate-900 hover:text-sky-700 inline-flex items-center gap-1"
                          >
                            {item.name}
                            <ExternalLink className="h-3 w-3 opacity-40" />
                          </a>
                          <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                            {item.dimensions_mm}mm ・ {item.base_included ? '台/ケース付' : '台別売'}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGE_CLASSES[item.category]}`}
                          >
                            {CATEGORY_LABELS[item.category]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 text-sm">
                          {formatGrit(item.grit_jis)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700">
                          {formatMicron(item.micron)}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-xs border px-1.5 py-0.5 text-[11px] font-medium ${
                              item.splash_and_go
                                ? 'border-sky-200 bg-sky-50 text-sky-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {item.splash_and_go ? '即研ぎ (0分)' : `浸水 ${item.soak_minutes}分`}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-slate-700">
                          <div>{item.binder_type}</div>
                          <div className="text-[11px] text-slate-500">
                            {item.abrasive_material}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-slate-800">
                          {formatHrcRange(item.recommended_hrc_min, item.recommended_hrc_max)}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-slate-900">
                          {formatPrice(item.price_jpy_est)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Card Grid View */
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const selected = compareIds.includes(item.id);
              const disabled = !selected && compareIds.length >= 4;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-sm border bg-white p-4 transition-colors ${
                    selected ? 'border-sky-600 ring-1 ring-sky-600' : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex rounded-xs border px-1.5 py-0.5 text-[10px] font-semibold ${CATEGORY_BADGE_CLASSES[item.category]}`}
                        >
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        <span
                          className={`inline-flex rounded-xs px-1.5 py-0.5 text-[10px] font-semibold ${formatVerificationBadge(item.verification_status).className}`}
                        >
                          {formatVerificationBadge(item.verification_status).label}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {item.brand}
                        </span>
                      </div>
                      <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={disabled}
                          onChange={() => toggleCompare(item.id)}
                          className="h-3.5 w-3.5 rounded-xs border-slate-300 text-sky-700"
                        />
                        比較
                      </label>
                    </div>

                    <a
                      href={`/items/${item.id}/`}
                      className="mt-2 block text-sm font-bold text-slate-900 hover:text-sky-700 leading-snug"
                    >
                      {item.name}
                    </a>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xs bg-slate-50 p-2.5 border border-slate-100 text-center">
                      <div>
                        <div className="text-[10px] text-slate-500">番手</div>
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {formatGrit(item.grit_jis)}
                        </div>
                      </div>
                      <div className="border-x border-slate-200">
                        <div className="text-[10px] text-slate-500">平均粒径</div>
                        <div className="font-mono text-xs font-semibold text-slate-800 mt-0.5">
                          {formatMicron(item.micron)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">参考価格</div>
                        <div className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                          {formatPrice(item.price_jpy_est)}
                        </div>
                      </div>
                    </div>

                    <dl className="mt-3 space-y-1 text-[11px] text-slate-600">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">浸水要否</dt>
                        <dd className="font-semibold text-slate-800">{formatSoak(item)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">結合剤</dt>
                        <dd className="text-slate-800 text-right">{item.binder_type}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">適合HRC</dt>
                        <dd className="font-mono font-semibold text-slate-800">
                          {formatHrcRange(item.recommended_hrc_min, item.recommended_hrc_max)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">寸法</dt>
                        <dd className="font-mono text-slate-700">{item.dimensions_mm}mm</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-slate-400">
                      {item.model_code}
                    </span>
                    <a
                      href={`/items/${item.id}/`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline"
                    >
                      詳細スペック
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Floating Bottom Compare Bar */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 rounded-sm border border-slate-800 bg-slate-900 px-4 py-3 text-white shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-mono font-bold text-sky-300">
                比較選択 ({compareIds.length}/4)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {compareItems.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 rounded-xs bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px]"
                  >
                    {item.brand} {formatGrit(item.grit_jis)}
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.id)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                      aria-label={`${item.name}を解除`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="rounded-sm border border-slate-600 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                クリア
              </button>
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-sm bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
              >
                <Columns3 className="h-3.5 w-3.5" />
                横並びで比較する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-side Compare Modal */}
      {compareOpen && (
        <CompareModal
          items={compareItems}
          onClose={() => setCompareOpen(false)}
          onRemove={(id) => {
            const next = compareIds.filter((x) => x !== id);
            setCompareIds(next);
            if (next.length === 0) setCompareOpen(false);
          }}
          onClearAll={() => {
            setCompareIds([]);
            setCompareOpen(false);
          }}
        />
      )}
    </div>
  );
};
