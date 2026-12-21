import type {
  BladeCondition,
  SoakPreference,
  SteelItem,
  VerificationStatus,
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

export function formatVerificationBadge(status: VerificationStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case '公式':
      return {
        label: '公式',
        className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
      };
    case '販売店':
      return {
        label: '販売店',
        className: 'bg-sky-50 text-sky-800 border border-sky-200',
      };
    case '推定':
      return {
        label: '推定',
        className: 'bg-amber-50 text-amber-800 border border-amber-200',
      };
    case '不明':
    default:
      return {
        label: '未確認',
        className: 'bg-slate-100 text-slate-600 border border-slate-200',
      };
  }
}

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

export function isStoneCompatibleWithSteel(
  stone: WhetstoneItem,
  steel: SteelItem
): boolean {
  const hrcOverlap =
    steel.hrc_max >= stone.recommended_hrc_min &&
    steel.hrc_min <= stone.recommended_hrc_max;
  if (!hrcOverlap) return false;
  if (steel.requires_hard_abrasive && !stone.high_carbide_capable) return false;
  return true;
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
    label: '高硬度・粉末鋼 (SG2/HAP40+) 対応',
    shortDesc: '硬質炭化物の多い粉末ハイス・高硬度鋼向けモデル',
    ruleText: '抽出条件: recommended_hrc_max >= 64 && high_carbide_capable === true',
    predicate: (item) => item.recommended_hrc_max >= 64 && item.high_carbide_capable,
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

  const isUltraHard = Boolean(steel.requires_hard_abrasive) || steel.hrc_max >= 64;
  const isSoftStainless = steel.hrc_max <= 59;
  const isCarbon = steel.group === '炭素鋼（ハガネ）';

  const compatibleItems = items.filter((item) => isStoneCompatibleWithSteel(item, steel));
  const pool = compatibleItems.filter((item) => {
    if (soakPref === 'splash_only' && !item.splash_and_go) return false;
    return true;
  });

  const findById = (id: string) =>
    pool.find((i) => i.id === id) ?? compatibleItems.find((i) => i.id === id);

  const pickBest = (
    candidates: WhetstoneItem[],
    targetMaxPrice: number | null
  ): WhetstoneItem | undefined => {
    if (candidates.length === 0) return undefined;
    const strictFit = candidates.filter((c) => c.recommended_hrc_max >= steel.hrc_max);
    const working = strictFit.length > 0 ? strictFit : candidates;

    if (targetMaxPrice !== null) {
      const affordable = working.filter((c) => c.price_jpy_est <= targetMaxPrice);
      if (affordable.length > 0) {
        return affordable[0];
      }
      return [...working].sort((a, b) => a.price_jpy_est - b.price_jpy_est)[0];
    }
    return working[0];
  };

  const steps: DiagnosticStep[] = [];
  const advisoryNotes: string[] = [];

  const tightBudget = budgetCap !== null && budgetCap <= 8000;
  const mediumBudget = budgetCap !== null && budgetCap <= 15000;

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

  let mediumIds: string[];
  if (condition === 'maintenance' && isSoftStainless) {
    mediumIds =
      soakPref === 'splash_only'
        ? ['shapton-kuromaku-1500', 'shapton-kuromaku-2000', 'naniwa-goken-kagayaki-1000', 'shapton-kuromaku-1000']
        : ['shapton-kuromaku-1500', 'suehiro-cerax-1000', 'king-deluxe-1000', 'shapton-kuromaku-1000'];
  } else if (isUltraHard) {
    mediumIds = ['shapton-rockstar-1000', 'shapton-kuromaku-1000', 'naniwa-chosera-800', 'naniwa-chosera-1000', 'suehiro-debado-md100'];
  } else if (isCarbon && soakPref === 'any') {
    mediumIds = ['suehiro-cerax-1000', 'shapton-kuromaku-1000', 'naniwa-chosera-1000', 'king-deluxe-1000'];
  } else {
    mediumIds =
      soakPref === 'splash_only'
        ? ['shapton-kuromaku-1000', 'naniwa-goken-kagayaki-1000', 'naniwa-chosera-800', 'shapton-rockstar-1000']
        : ['shapton-kuromaku-1000', 'suehiro-cerax-1000', 'naniwa-goken-kagayaki-1000', 'king-deluxe-1000'];
  }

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
    pickBest(
      mediumCandidates,
      tightBudget ? remainingForMedium : mediumBudget ? Math.min(remainingForMedium ?? 99999, 6000) : null
    ) ?? findById('shapton-kuromaku-1000');

  if (pickedMedium) {
    steps.push({
      role: '中砥（ベース刃付け）',
      stone: pickedMedium,
      reason: isUltraHard
        ? `高硬度（${formatHrcRange(steel.hrc_min, steel.hrc_max)}）でも空滑りしにくいセラミック中砥で確実にカエリを出す。`
        : condition === 'maintenance'
          ? `日常の切れ味回復の主軸。過度な摩耗を抑えつつ実用的な食い付き刃を素早く復元。`
          : `鈍った刃先を再形成し、食材にスッと入る実用エッジの基準を作る。`,
    });
  }

  const spentSoFar = steps.reduce((s, x) => s + x.stone.price_jpy_est, 0);
  const canAffordFinish = budgetCap === null || budgetCap - spentSoFar >= 3500;
  const shouldAddFinish =
    canAffordFinish &&
    !(condition === 'maintenance' && isSoftStainless && tightBudget) &&
    !(pickedMedium && pickedMedium.grit_jis >= 2000 && isSoftStainless);

  if (shouldAddFinish) {
    let finishIds: string[];
    if (isSoftStainless) {
      finishIds = ['shapton-kuromaku-2000', 'shapton-rockstar-3000', 'naniwa-chosera-3000'];
    } else if (isUltraHard) {
      finishIds = ['shapton-rockstar-3000', 'shapton-kuromaku-2000', 'shapton-kuromaku-5000', 'naniwa-chosera-3000'];
    } else if (isCarbon) {
      finishIds =
        soakPref === 'splash_only'
          ? ['shapton-kuromaku-5000', 'shapton-rockstar-3000', 'naniwa-chosera-3000', 'shapton-kuromaku-8000']
          : ['suehiro-rika-5000', 'shapton-kuromaku-5000', 'king-s1-6000', 'naniwa-chosera-3000'];
    } else {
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
          ? `HRC56〜59帯のステンレスは#2000〜#3000止まりにすると微細ギザ刃が残り、食材への掛かりと刃持ちを両立しやすい。`
          : isCarbon
            ? `${steel.name}の組織を活かし、中砥の傷を消して押し切り性能と滑らかな断面を引き出す。`
            : `中砥のカエリを除去しつつ、${steel.name}のエッジを滑らかかつ持続性の高い刃先へ整える。`,
      });
    }
  }

  if (includeFlattener) {
    const flattenerId =
      steps.some((s) => s.stone.category === 'rough') || isUltraHard
        ? 'tsuboman-atoma-140'
        : 'tsuboman-atoma-400';
    const flattener = items.find((i) => i.id === flattenerId);
    if (flattener && !steps.some((s) => s.stone.id === flattener.id)) {
      steps.push({
        role: '面直し（平面維持）',
        stone: flattener,
        reason:
          flattener.id === 'tsuboman-atoma-140'
            ? '荒砥〜中砥の凹み修正まで一括対応できる電着ダイヤプレート。'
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
    gritJumpExplanation = `単一ステップ（${formatGrit(sharpeningSteps[0].stone.grit_jis)}）構成。準備と作業時間を抑えつつ実用刃を維持できます。`;
  } else if (sharpeningSteps.length === 2) {
    const [a, b] = sharpeningSteps;
    const ratio = (b.stone.grit_jis / a.stone.grit_jis).toFixed(1);
    gritJumpExplanation = `番手倍率 約${ratio}倍（${formatGrit(a.stone.grit_jis)} → ${formatGrit(b.stone.grit_jis)}）。前工程の研ぎ傷を消しやすいジャンプ幅です。`;
  } else {
    gritJumpExplanation = `3段階ステップ構成（荒砥→中砥→仕上砥）。欠け修正の深い傷を中砥でリセットしてから仕上砥へ繋ぎます。`;
  }

  if (isCarbon) {
    advisoryNotes.push(
      '炭素鋼（ハガネ）は研ぎ中の水分で赤錆が出やすいため、作業後は速やかに洗浄・水気拭き取り・乾燥を行ってください。'
    );
  }
  if (steel.requires_hard_abrasive) {
    advisoryNotes.push(
      `${steel.name}（${formatHrcRange(steel.hrc_min, steel.hrc_max)}）は硬質炭化物を多く含むため、軟口レジノイド砥石（キングデラックス等）は適合候補から除外し、高密度セラミック・ダイヤ系のみを抽出しています。`
    );
  }
  if (steps.some((s) => s.stone.binder_type.includes('マグネシア'))) {
    advisoryNotes.push(
      'マグネシア系砥石（シャプトン・チョセラ等）は、長時間の水没保管や急乾燥がヒビ割れ原因になります。使用後は水洗いして自然陰干ししてください。'
    );
  }
  if (steps.some((s) => !s.stone.base_included)) {
    advisoryNotes.push(
      '砥石台・ケース非付属モデル（ロックスター標準品・キングデラックス等）が含まれています。市販の砥石ホルダー（研ぎ台）の併用を推奨します。'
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
