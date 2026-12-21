/**
 * サイト全体設定 & Googleフォーム（UGC：実測データ提供・誤り指摘）連携設定
 */
export const UGC_FORM_CONFIG = {
  /** 例: "https://docs.google.com/forms/d/e/1FAIpQLSc.../viewform" */
  formBaseUrl: '',
  entryIds: {
    itemId: 'entry.100000001',
    itemName: 'entry.100000002',
    reportType: 'entry.100000003',
  },
};

export function buildPrefilledUgcUrl(params: {
  itemId: string;
  itemName: string;
  reportType?: string;
}): string | null {
  if (!UGC_FORM_CONFIG.formBaseUrl) return null;

  const url = new URL(UGC_FORM_CONFIG.formBaseUrl);
  url.searchParams.set('usp', 'pp_url');
  url.searchParams.set(UGC_FORM_CONFIG.entryIds.itemId, params.itemId);
  url.searchParams.set(UGC_FORM_CONFIG.entryIds.itemName, params.itemName);
  if (params.reportType) {
    url.searchParams.set(UGC_FORM_CONFIG.entryIds.reportType, params.reportType);
  }
  return url.toString();
}
