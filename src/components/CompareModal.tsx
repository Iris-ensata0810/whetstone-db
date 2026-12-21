import React, { useEffect } from 'react';
import { X, ExternalLink, Trash2 } from 'lucide-react';
import type { WhetstoneItem } from '../types/whetstone';
import {
  CATEGORY_BADGE_CLASSES,
  CATEGORY_LABELS,
  formatGrit,
  formatHrcRange,
  formatMicron,
  formatPrice,
  formatSoak,
  formatVerificationBadge,
} from '../lib/whetstone';

interface CompareModalProps {
  items: WhetstoneItem[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  items,
  onClose,
  onRemove,
  onClearAll,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (items.length === 0) return null;

  const minPrice = Math.min(...items.map((i) => i.price_jpy_est));
  const maxHrcCap = Math.max(...items.map((i) => i.recommended_hrc_max));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="砥石スペック横並び比較"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-sm border border-slate-300 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              砥石スペック横並び比較（{items.length} / 4製品）
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              番手・平均粒径・結合剤・浸水時間・適合HRC・参考価格で横断比較
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-300 hover:text-rose-700 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              全解除
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-sm border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="閉じる"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-auto flex-1">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-white border-b border-slate-200">
              <tr>
                <th className="w-36 bg-slate-50 p-3 font-semibold text-slate-500 border-r border-slate-200 align-top">
                  比較項目
                </th>
                {items.map((item) => (
                  <th
                    key={item.id}
                    className="p-3 align-top border-r border-slate-200 last:border-r-0 min-w-[180px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-slate-500">
                          {item.brand} / {item.series}
                        </div>
                        <a
                          href={`/items/${item.id}/`}
                          className="mt-0.5 block text-sm font-bold text-slate-900 hover:text-sky-700 leading-snug"
                        >
                          {item.name}
                        </a>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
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
                          <span className="font-mono text-[10px] text-slate-500">
                            {item.model_code}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        className="rounded-xs p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                        aria-label={`${item.name}を比較から外す`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  番手 (JIS)
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 font-mono text-sm font-bold text-slate-900 border-r border-slate-200 last:border-r-0"
                  >
                    {formatGrit(item.grit_jis)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  平均粒径 (μm)
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 font-mono text-slate-800 border-r border-slate-200 last:border-r-0"
                  >
                    {formatMicron(item.micron)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  浸水要否 / 時間
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 border-r border-slate-200 last:border-r-0"
                  >
                    <span
                      className={`inline-flex rounded-xs border px-2 py-0.5 font-medium ${
                        item.splash_and_go
                          ? 'border-sky-200 bg-sky-50 text-sky-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {formatSoak(item)}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  適合鋼材 HRC 目安
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className={`p-3 font-mono border-r border-slate-200 last:border-r-0 ${
                      item.recommended_hrc_max === maxHrcCap
                        ? 'font-bold text-sky-800 bg-sky-50/40'
                        : 'text-slate-800'
                    }`}
                  >
                    {formatHrcRange(item.recommended_hrc_min, item.recommended_hrc_max)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  結合剤 (製法)
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 text-slate-800 border-r border-slate-200 last:border-r-0"
                  >
                    {item.binder_type}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  砥粒材質
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 text-slate-800 border-r border-slate-200 last:border-r-0"
                  >
                    {item.abrasive_material}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  寸法 (mm) / 重量
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 font-mono text-slate-700 border-r border-slate-200 last:border-r-0"
                  >
                    <div>{item.dimensions_mm}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {item.weight_g ? `約${item.weight_g}g` : '重量非公表'} /{' '}
                      {item.base_included ? '台・ケース付属' : '台別売'}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200">
                  参考価格 (税込目安)
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className={`p-3 font-mono text-sm border-r border-slate-200 last:border-r-0 ${
                      item.price_jpy_est === minPrice
                        ? 'font-bold text-emerald-700 bg-emerald-50/40'
                        : 'font-semibold text-slate-900'
                    }`}
                  >
                    {formatPrice(item.price_jpy_est)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200 align-top">
                  仕様・運用メモ
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 text-slate-700 leading-relaxed align-top border-r border-slate-200 last:border-r-0"
                  >
                    {item.field_notes.length > 0 ? (
                      <ul className="space-y-1.5 list-disc pl-3.5">
                        {item.field_notes.slice(0, 2).map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="bg-slate-50 p-3 font-semibold text-slate-700 border-r border-slate-200 align-top">
                  詳細ページ
                </td>
                {items.map((item) => (
                  <td
                    key={item.id}
                    className="p-3 border-r border-slate-200 last:border-r-0"
                  >
                    <a
                      href={`/items/${item.id}/`}
                      className="inline-flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-slate-900 hover:text-slate-900"
                    >
                      詳細を見る
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
