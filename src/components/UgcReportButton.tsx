import React, { useState } from 'react';
import { Flag, Scale, X, Copy, Check, ExternalLink } from 'lucide-react';
import { buildPrefilledUgcUrl } from '../config/site';

interface UgcReportButtonProps {
  itemId: string;
  itemName: string;
}

const REPORT_TYPES = [
  '仕様変更・番手/粒径データの誤り指摘',
  '実測寸法・重量・減りやすさの提供',
  '鋼材別（VG10/青紙/SG2等）の研ぎ感レポート',
  '廃盤・モデルチェンジ・後継品情報',
] as const;

export const UgcReportButton: React.FC<UgcReportButtonProps> = ({
  itemId,
  itemName,
}) => {
  const [open, setOpen] = useState(false);
  const [reportType, setReportType] = useState<string>(REPORT_TYPES[0]);
  const [detail, setDetail] = useState('');
  const [copied, setCopied] = useState(false);

  const prefilledCorrectionUrl = buildPrefilledUgcUrl({
    itemId,
    itemName,
    reportType: REPORT_TYPES[0],
  });

  const prefilledMeasureUrl = buildPrefilledUgcUrl({
    itemId,
    itemName,
    reportType: REPORT_TYPES[1],
  });

  const formattedText = [
    `【対象ID】${itemId}`,
    `【製品名】${itemName}`,
    `【報告種別】${reportType}`,
    `【内容】${detail || '（ここに実測寸法・使用鋼材での研ぎ感・仕様変更情報などを記入）'}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  return (
    <div className="rounded-sm border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-sky-800">
            UGC / データベース精度向上にご協力ください
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
            実測重量・型番改定・特定鋼材（ZDP-189 / 青紙スーパー等）での研ぎ感や保管時の注意点など、現場知見の提供を受け付けています。
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {prefilledCorrectionUrl ? (
            <>
              <a
                href={prefilledCorrectionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors"
              >
                <Flag className="h-3.5 w-3.5" />
                誤り・仕様変更を指摘
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
              <a
                href={prefilledMeasureUrl ?? prefilledCorrectionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 hover:border-sky-700 transition-colors"
              >
                <Scale className="h-3.5 w-3.5" />
                実測・研ぎ感を提供
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setReportType(REPORT_TYPES[0]);
                  setOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-sm border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" />
                誤り・仕様変更を指摘
              </button>
              <button
                type="button"
                onClick={() => {
                  setReportType(REPORT_TYPES[1]);
                  setOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-sm border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 hover:border-sky-700 transition-colors cursor-pointer"
              >
                <Scale className="h-3.5 w-3.5" />
                実測・研ぎ感を提供
              </button>
            </>
          )}
        </div>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-sm border border-slate-300 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  誤り指摘・実測データ報告テンプレート
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  対象: <span className="text-sky-700 font-semibold">{itemName}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-sm border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="閉じる"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                  報告種別
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {REPORT_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setReportType(t)}
                      className={`rounded-xs border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                        reportType === t
                          ? 'border-sky-600 bg-sky-50 text-sky-800 font-medium'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  詳細メモ（例：SG2牛刀での研ぎ感、実測重量、価格改定情報など）
                </label>
                <textarea
                  rows={4}
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="確認した仕様・実測値・参照URLなどを入力..."
                  className="w-full rounded-sm border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-[11px] text-slate-500">
                  ※ <code className="text-slate-700">src/config/site.ts</code> にGoogleフォームURLを設定すると事前入力リンクへ切り替わります
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-sm bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'コピーしました' : '報告文をコピー'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
