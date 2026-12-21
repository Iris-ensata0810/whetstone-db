export type WhetstoneCategory = 'rough' | 'medium' | 'finish' | 'flattening';

export type VerificationStatus = '公式' | '販売店' | '推定' | '不明';

export interface SourceLink {
  type?: string;
  label: string;
  url?: string;
}

export interface WhetstoneItem {
  id: string;
  brand: string;
  series: string;
  name: string;
  model_code: string;
  category: WhetstoneCategory;
  grit_jis: number;
  micron: number | null;
  binder_type: string;
  abrasive_material: string;
  splash_and_go: boolean;
  soak_minutes: number;
  dimensions_mm: string;
  weight_g: number | null;
  base_included: boolean;
  recommended_hrc_min: number;
  recommended_hrc_max: number;
  high_carbide_capable: boolean;
  price_jpy_est: number;
  verification_status: VerificationStatus;
  official_notes: string;
  field_notes: string[];
  pros: string[];
  cons: string[];
  sources: SourceLink[];
  last_verified: string | null;
}

export type SteelGroup = 'ステンレス系' | '炭素鋼（ハガネ）' | '粉末ハイス・超硬系';

export interface SteelItem {
  id: string;
  name: string;
  name_en: string;
  group: SteelGroup;
  hrc_min: number;
  hrc_max: number;
  requires_hard_abrasive?: boolean;
  carbon_pct: string;
  chromium_pct: string;
  rust_resistance: string;
  sharpening_profile: string;
  carbide_note: string;
  recommended_finish_grit: string;
  representative_knives: string[];
}

export type BladeCondition = 'maintenance' | 'dull' | 'chipped';
export type SoakPreference = 'splash_only' | 'any';
