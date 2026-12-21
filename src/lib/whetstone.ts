import type {
  BladeCondition,
  SoakPreference,
  SteelItem,
  WhetstoneCategory,
  WhetstoneItem,
} from '../types/whetstone';

export const CATEGORY_LABELS: Record<WhetstoneCategory, string> = {
  rough: '荒砥',
  medium: '中砥',
  finish: '仕上砥',
  flattening: '面直し・ダイヤ',
};

export const CATEGORY_BADGE_CLASSES: Record<WhetstoneCategory, string> = {
  rough: 'bg-amber-50 text-amber-800 border-amber-200',
  medium: 'bg-sky-50 text-sky-800 border-sky-200',
  finish: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  flattening: 'bg-slate-100 text-slate-800 border-slate-300',
};

export function formatPrice(price: number): string {
  return `¥${price.toLocaleString('ja-JP')}`;
}

export function formatGrit(grit: number): string {
  return `#${grit.toLocaleString('ja-JP')}`;
}

export function formatMicron(micron: number | null): string {
  if (micron === null) return '非公表';
  return `${micron}μm`;
}

export function formatSoak(item: Pick<WhetstoneItem, 'splash_and_go' | 'soak_minutes'>): string {
  if (item.splash_and_go || item.soak_minutes === 0) {
    return '水かけ即研ぎ (0分)';
  }
  return `要浸水 (約${item.soak_minutes}分)`;
}

export function formatHrcRange(min: number, max: number): string {
  return `HRC ${min}〜${max}`;
}

export interface ObjectivePreset {
  id: string;
  label: string;
  shortDesc: string;
  ruleText: string;
  predicate: (item: WhetstoneItem) => boolean;
}

export const OBJECTIVE_PRESETS: ObjectivePreset[] = [
  {
    id: 'splash_and_go',
    label: '水かけ即研ぎ (Splash & Go)',
    shortDesc: '浸水0分・すぐ研げて片付けも速い',
    ruleText: '抽出条件: splash_and_go === true（浸水時間 0分）',
    predicate: (item) => item.splash_and_go === true,
  },
  {
    id: 'high_hrc',
    label: '高硬度鋼 (HRC62+) 対応',
    shortDesc: '青紙・SG2・HAP40・ZDP-189向け高研削モデル',
    ruleText: '抽出条件: recommended_hrc_max >= 64',
    predicate: (item) => item.recommended_hrc_max >= 64,
  },
  {
    id: 'medium_standard',
    label: '中砥石の基準 (#800〜#2000)',
    shortDesc: '最初の1本・日常メンテナンスの主軸帯域',
    ruleText: '抽出条件: grit_jis >= 800 && grit_jis <= 2000',
    predicate: (item) => item.grit_jis >= 800 && item.grit_jis <= 2000,
  },
  {
    id: 'diamond_flattening',
    label: '面直し・荒研ぎダイヤ',
    shortDesc: '砥石の平面維持＆超硬鋼の欠け修正',
    ruleText: '抽出条件: category === "flattening" || abrasive_material に "ダイヤモンド" を含む',
    predicate: (item) =>
      item.category === 'flattening' || item.abrasive_material.includes('ダイヤモンド'),
  },
];

export interface DiagnosticStep {
  role: '荒砥（欠け修正・刃形成）' | '中砥（ベース刃付け）' | '仕上砥（切れ味向上・仕上げ）' | '面直し（平面維持）';
  stone: WhetstoneItem;
  reason: string;
}

export interface DiagnosticResult {
  steel: SteelItem;
  steps: DiagnosticStep[];
  totalPrice: number;
  withinBudget: boolean;
  gritJumpSummary: string;
  gritJumpExplanation: string;
  advisoryNotes: string[];
}

export function diagnoseProgression(params: {
  steel: SteelItem;
  condition: BladeCondition;
  soakPref: SoakPreference;
  budgetCap: number | null;
  includeFlattener: boolean;
  items: WhetstoneItem[];
}): DiagnosticResult {
  const { steel, condition, soakPref, budgetCap, includeFlattener, items } = params;

  const isUltraHard = steel.hrc_max >= 64; // 青紙スーパー, SG2, HAP40, ZDP-189
  const isSoftStainless = steel.hrc_max <= 59; // モリブデン, AUS-8
  const isCarbon = steel.group === '炭素鋼（ハガネ）';

  const pool = items.filter((item) => {
    if (soakPref === 'splash_only' && !item.splash_and_go) return false;
    // Ensure stone can handle the steel's hardness
    return item.recommended_hrc_max >= steel.hrc_min;
  });

  const findById = (id: string) => pool.find((i) => i.id === id) ?? items.find((i) => i.id === id);

  const pickBest = (
    candidates: WhetstoneItem[],
    targetMaxPrice: number | null
  ): WhetstoneItem | undefined => {
    if (candidates.length === 0) return undefined;
    // Prefer stones whose recommended_hrc_max covers steel.hrc_max
    const strictFit = candidates.filter((c) => c.recommended_hrc_max >= steel.hrc_max);
    const working = strictFit.length > 0 ? strictFit : candidates;

    if (targetMaxPrice !== null) {
      const affordable = working.filter((c) => c.price_jpy_est <= targetMaxPrice);
      if (affordable.length > 0) {
        return affordable[0];
      }
      // fallback to cheapest
      return [...working].sort((a, b) => a.price_jpy_est - b.price_jpy_est)[0];
    }
    return working[0];
  };

  const steps: DiagnosticStep[] = [];
  const advisoryNotes: string[] = [];

  // Determine how many stones to recommend based on condition & budget
  const tightBudget = budgetCap !== null && budgetCap <= 8000;
  const mediumBudget = budgetCap !== null && budgetCap <= 15000;

  // 1. ROUGH STONE (only when chipped, or dull + ultra-hard steel with enough budget)
  if (condition === 'chipped') {
    const roughIds = isUltraHard
      ? ['shapton-rockstar-500', 'tsuboman-atoma-400', 'shapton-kuromaku-320', 'naniwa-chosera-400', 'shapton-kuromaku-220']
      : ['shapton-kuromaku-320', 'shapton-rockstar-500', 'naniwa-chosera-400', 'shapton-kuromaku-220'];
    const roughCandidates = roughIds
      .map((id) => pool.find((i) => i.id === id))
      .filter((x): x is WhetstoneItem => Boolean(x));

    const roughBudget = budgetCap ? Math.floor(budgetCap * 0.4) : null;
    const pickedRough = pickBest(roughCandidates, roughBudget) ?? findById('shapton-kuromaku-320');
    if (pickedRough) {
      steps.push({
        role: '荒砥（欠け修正・刃形成）',
        stone: pickedRough,
        reason: isUltraHard
          ? `${steel.name}（${formatHrcRange(steel.hrc_min, steel.hrc_max)}）の欠けを効率良く削り落とす高研削・高密度レンジ。`
          : `欠けや歪んだ刃先を短時間でリセットし、中砥へ繋ぎやすい傷深さで下地を作成。`,
      });
    }
  }

  // 2. MEDIUM STONE (always core)
  let mediumIds: string[];
  if (condition === 'maintenance' && isSoftStainless) {
    mediumIds =
      soakPref === 'splash_only'
        ? ['shapton-kuromaku-1500', 'shapton-kuromaku-2000', 'shapton-kuromaku-1000', 'naniwa-goken-kagayaki-1000']
        : ['shapton-kuromaku-1500', 'suehiro-cerax-1000', 'king-deluxe-1000', 'shapton-kuromaku-1000'];
  } else if (isUltraHard) {
    mediumIds =
      soakPref === 'splash_only'
        ? ['shapton-rockstar-1000', 'shapton-kuromaku-1000', 'naniwa-chosera-800', 'naniwa-chosera-1000', 'suehiro-debado-md100']
        : ['shapton-rockstar-1000', 'shapton-kuromaku-1000', 'naniwa-chosera-800', 'suehiro-debado-md100'];
  } else if (isCarbon && soakPref === 'any') {
    mediumIds = ['suehiro-cerax-1000', 'shapton-kuromaku-1000', 'naniwa-chosera-1000', 'king-deluxe-1000'];
  } else {
    mediumIds =
      soakPref === 'splash_only'
        ? ['shapton-kuromaku-1000', 'naniwa-goken-kagayaki-1000', 'naniwa-chosera-800', 'shapton-rockstar-1000']
        : ['shapton-kuromaku-1000', 'suehiro-cerax-1000', 'naniwa-goken-kagayaki-1000', 'king-deluxe-1000'];
  }

  // If maintenance on higher-HRC steel and tight budget, #1500 or #2000 can serve as single-stone touchup
  if (condition === 'maintenance' && !isSoftStainless && tightBudget) {
    mediumIds = ['shapton-kuromaku-1500', 'shapton-kuromaku-2000', ...mediumIds];
  }

  const mediumCandidates = mediumIds
    .map((id) => pool.find((i) => i.id === id))
    .filter((x): x is WhetstoneItem => Boolean(x));

  const remainingForMedium =
    budgetCap !== null
      ? Math.max(2500, budgetCap - steps.reduce((s, x) => s + x.stone.price_jpy_est, 0))
      : null;

  const pickedMedium =
    pickBest(mediumCandidates, tightBudget ? remainingForMedium : mediumBudget ? Math.min(remainingForMedium ?? 99999, 6000) : null) ??
    findById('shapton-kuromaku-1000');

  if (pickedMedium) {
    steps.push({
      role: '中砥（ベース刃付け）',
      stone: pickedMedium,
      reason: isUltraHard
        ? `高硬度（${formatHrcRange(steel.hrc_min, steel.hrc_max)}）でも空滑りしにくい高密度セラミック中砥で確実にカエリを出す。`
        : condition === 'maintenance'
          ? `日常の切れ味回復の主軸。過度な摩耗を抑えつつ実用的な食い付き刃を素早く復元。`
          : `鈍った刃先を再形成し、トマトの皮にもスッと入る実用エッジの基準を作る。`,
    });
  }

  // 3. FINISH STONE (when budget permits, or when steel benefits significantly)
  const spentSoFar = steps.reduce((s, x) => s + x.stone.price_jpy_est, 0);
  const canAffordFinish = budgetCap === null || budgetCap - spentSoFar >= 3500;
  const shouldAddFinish =
    canAffordFinish &&
    !(condition === 'maintenance' && isSoftStainless && tightBudget) &&
    !(pickedMedium && pickedMedium.grit_jis >= 2000 && isSoftStainless);

  if (shouldAddFinish) {
    let finishIds: string[];
    if (isSoftStainless) {
      // Soft stainless: #2000-#3000 max so it keeps toothy bite
      finishIds = ['shapton-kuromaku-2000', 'shapton-rockstar-3000', 'naniwa-chosera-3000'];
    } else if (isUltraHard) {
      // Powder steels: #3000-#5000 high-density ceramic
      finishIds = ['shapton-rockstar-3000', 'shapton-kuromaku-2000', 'shapton-kuromaku-5000', 'naniwa-chosera-3000'];
    } else if (isCarbon) {
      // White/Blue carbon steels: #3000-#6000 shine
      finishIds =
        soakPref === 'splash_only'
          ? ['shapton-kuromaku-5000', 'shapton-rockstar-3000', 'naniwa-chosera-3000', 'shapton-kuromaku-8000']
          : ['suehiro-rika-5000', 'shapton-kuromaku-5000', 'king-s1-6000', 'naniwa-chosera-3000'];
    } else {
      // VG10 / Ginsan
      finishIds =
        soakPref === 'splash_only'
          ? ['shapton-rockstar-3000', 'shapton-kuromaku-2000', 'shapton-kuromaku-5000', 'naniwa-chosera-3000']
          : ['shapton-rockstar-3000', 'suehiro-rika-5000', 'shapton-kuromaku-2000', 'king-s1-6000'];
    }

    const finishCandidates = finishIds
      .map((id) => pool.find((i) => i.id === id))
      .filter((x): x is WhetstoneItem => Boolean(x))
      .filter((x) => !steps.some((st) => st.stone.id === x.id));

    const finishBudget = budgetCap !== null ? budgetCap - spentSoFar : null;
    const pickedFinish = pickBest(finishCandidates, finishBudget);
    if (pickedFinish) {
      steps.push({
        role: '仕上砥（切れ味向上・仕上げ）',
        stone: pickedFinish,
        reason: isSoftStainless
          ? `HRC56〜59帯のステンレスは#2000〜#3000止まりにすると微細ギザ刃が残り、トマトや鶏皮への掛かりと刃持ちが最適化される。`
          : isCarbon
            ? `${steel.name}の微細組織を活かし、中砥の傷を消して押し切り性能と滑らかな断面を引き出す。`
            : `中砥のカエリを徹底除去しつつ、${steel.name}の高硬度エッジを滑らかかつ持続性の高い刃先へ整える。`,
      });
    }
  }

  // 4. OPTIONAL FLATTENER
  if (includeFlattener) {
    const flattenerId =
      steps.some((s) => s.stone.category === 'rough') || isUltraHard
        ? 'tsuboman-atoma-140'
        : 'tsuboman-atoma-400';
    const flattener = findById(flattenerId);
    if (flattener && !steps.some((s) => s.stone.id === flattener.id)) {
      steps.push({
        role: '面直し（平面維持）',
        stone: flattener,
        reason:
          flattener.id === 'tsuboman-atoma-140'
            ? '全番手の砥石を数秒で平面維持できる定番ダイヤプレート。荒砥〜中砥の凹み修正まで一括対応。'
            : '中砥〜仕上砥の表面を荒らしすぎずに平面維持でき、高硬度鋼の軽い修正にも兼用可能。',
      });
    }
  }

  const sharpeningSteps = steps.filter((s) => s.role !== '面直し（平面維持）');
  const gritJumpSummary = sharpeningSteps
    .map((s) => `${formatGrit(s.stone.grit_jis)}（${formatMicron(s.stone.micron)}）`)
    .join(' → ');

  let gritJumpExplanation = '';
  if (sharpeningSteps.length === 1) {
    gritJumpExplanation = `単一ステップ（${formatGrit(sharpeningSteps[0].stone.grit_jis)}）構成。準備と作業時間を最小化しつつ、日常調理で困らない実用刃を維持できます。`;
  } else if (sharpeningSteps.length === 2) {
    const [a, b] = sharpeningSteps;
    const ratio = (b.stone.grit_jis / a.stone.grit_jis).toFixed(1);
    gritJumpExplanation = `番手倍率 約${ratio}倍（${formatGrit(a.stone.grit_jis)} → ${formatGrit(b.stone.grit_jis)}）。前工程の研ぎ傷を無理なく消し切れる適正ジャンプ幅です。`;
  } else {
    gritJumpExplanation = `3段階フルステップ構成（荒砥→中砥→仕上砥）。欠け修正の深い傷を中砥で完全にリセットしてから仕上砥へ繋ぐため、最終エッジに粗傷が残りません。`;
  }

  // Contextual objective advisories
  if (isCarbon) {
    advisoryNotes.push(
      '炭素鋼（ハガネ）は研ぎ中の砥泥・水分で数分以内に赤錆が出ることがあります。研ぎ終わったら即座に洗剤洗い→乾拭き→薄く椿油または完全乾燥を行ってください。'
    );
  }
  if (isUltraHard) {
    advisoryNotes.push(
      `${steel.name}（${formatHrcRange(steel.hrc_min, steel.hrc_max)}）は硬質炭化物が多く、軟口レジノイド（キング等）では空滑りしやすい帯域です。高密度セラミックまたはダイヤ系を推奨します。`
    );
  }
  if (steps.some((s) => s.stone.binder_type.includes('マグネシア'))) {
    advisoryNotes.push(
      '提案に含まれるマグネシア系砥石（シャプトン・チョセラ等）は、長時間の水没保管やドライヤー・直射日光での急乾燥がヒビ割れ原因になります。使用後は水洗いして自然陰干ししてください。'
    );
  }
  if (steps.some((s) => !s.stone.base_included)) {
    advisoryNotes.push(
      '提案内に砥石台・ケース非付属モデル（ロックスター・キング等）が含まれています。安定した角度維持のため、市販の砥石ホルダー（研ぎ台）の併用を推奨します。'
    );
  }

  const totalPrice = steps.reduce((sum, s) => sum + s.stone.price_jpy_est, 0);
  const withinBudget = budgetCap === null || totalPrice <= budgetCap;

  return {
    steel,
    steps,
    totalPrice,
    withinBudget,
    gritJumpSummary,
    gritJumpExplanation,
    advisoryNotes,
  };
}
