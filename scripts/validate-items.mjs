import fs from 'node:fs';
import path from 'node:path';

const itemsPath = path.resolve(process.cwd(), 'src/data/items.json');
const steelsPath = path.resolve(process.cwd(), 'src/data/steels.json');

const items = JSON.parse(fs.readFileSync(itemsPath, 'utf8'));
const steels = JSON.parse(fs.readFileSync(steelsPath, 'utf8'));

const VALID_CATEGORIES = new Set(['rough', 'medium', 'finish', 'flattening']);
const VALID_STEEL_GROUPS = new Set(['ステンレス系', '炭素鋼（ハガネ）', '粉末ハイス・超硬系']);
const VALID_VERIFICATION = new Set(['公式', '販売店', '推定', '不明']);
const FORBIDDEN_KEYS = ['rating', 'stars', 'star_rating', 'score', 'sharpness_rating', 'durability_rating'];
const BANNED_FORUM_REGEX = /r\/sharpening|r\/chefknives|5ch|5ちゃん|掲示板/i;

const seenIds = new Set();
const errors = [];

for (const [idx, item] of items.entries()) {
  const prefix = `[item #${idx} ${item.id || 'NO_ID'}]`;
  if (!item.id || typeof item.id !== 'string') errors.push(`${prefix} missing id`);
  if (seenIds.has(item.id)) errors.push(`${prefix} duplicate id`);
  seenIds.add(item.id);

  for (const key of FORBIDDEN_KEYS) {
    if (key in item) errors.push(`${prefix} forbidden subjective key present: ${key}`);
  }

  if (!VALID_CATEGORIES.has(item.category)) errors.push(`${prefix} invalid category: ${item.category}`);
  if (typeof item.grit_jis !== 'number' || item.grit_jis <= 0) errors.push(`${prefix} invalid grit_jis`);
  if (item.micron !== null && (typeof item.micron !== 'number' || item.micron <= 0)) {
    errors.push(`${prefix} invalid micron`);
  }
  if (typeof item.binder_type !== 'string' || !item.binder_type) errors.push(`${prefix} missing binder_type`);
  if (typeof item.abrasive_material !== 'string' || !item.abrasive_material) errors.push(`${prefix} missing abrasive_material`);
  if (typeof item.splash_and_go !== 'boolean') errors.push(`${prefix} invalid splash_and_go`);
  if (typeof item.soak_minutes !== 'number' || item.soak_minutes < 0) errors.push(`${prefix} invalid soak_minutes`);
  if (item.splash_and_go && item.soak_minutes !== 0) {
    errors.push(`${prefix} splash_and_go=true must have soak_minutes=0`);
  }
  if (typeof item.dimensions_mm !== 'string' || !item.dimensions_mm) errors.push(`${prefix} missing dimensions_mm`);
  if (
    typeof item.recommended_hrc_min !== 'number' ||
    typeof item.recommended_hrc_max !== 'number' ||
    item.recommended_hrc_min > item.recommended_hrc_max
  ) {
    errors.push(`${prefix} invalid recommended_hrc range`);
  }
  if (typeof item.high_carbide_capable !== 'boolean') {
    errors.push(`${prefix} missing high_carbide_capable boolean`);
  }
  if (typeof item.price_jpy_est !== 'number' || item.price_jpy_est <= 0) errors.push(`${prefix} invalid price_jpy_est`);
  if (!VALID_VERIFICATION.has(item.verification_status)) {
    errors.push(`${prefix} invalid verification_status: ${item.verification_status}`);
  }
  if (item.last_verified !== null && !/^\d{4}-\d{2}-\d{2}$/.test(item.last_verified)) {
    errors.push(`${prefix} last_verified must be YYYY-MM-DD or null: ${item.last_verified}`);
  }
  if (item.verification_status === '公式') {
    if (!item.last_verified) errors.push(`${prefix} 公式 item must have last_verified`);
    const hasUrl = Array.isArray(item.sources) && item.sources.some((s) => s.url && s.url.startsWith('https://'));
    if (!hasUrl) errors.push(`${prefix} 公式 item must have https:// source url`);
  }
  if (item.verification_status === '不明' && item.last_verified !== null) {
    errors.push(`${prefix} 不明 item must have last_verified: null`);
  }
  if (!item.official_notes || typeof item.official_notes !== 'string') errors.push(`${prefix} missing official_notes`);
  if (!Array.isArray(item.field_notes)) errors.push(`${prefix} missing field_notes array`);
  for (const note of item.field_notes || []) {
    if (BANNED_FORUM_REGEX.test(note)) {
      errors.push(`${prefix} unbacked forum/Reddit reference in field_notes: ${note}`);
    }
  }
  if (!Array.isArray(item.pros) || item.pros.length === 0) errors.push(`${prefix} empty pros`);
  if (!Array.isArray(item.cons) || item.cons.length === 0) errors.push(`${prefix} empty cons`);
  if (!Array.isArray(item.sources)) errors.push(`${prefix} missing sources array`);
}

const seenSteelIds = new Set();
for (const [idx, steel] of steels.entries()) {
  const prefix = `[steel #${idx} ${steel.id || 'NO_ID'}]`;
  if (!steel.id || typeof steel.id !== 'string') errors.push(`${prefix} missing id`);
  if (seenSteelIds.has(steel.id)) errors.push(`${prefix} duplicate id`);
  seenSteelIds.add(steel.id);
  if (!VALID_STEEL_GROUPS.has(steel.group)) errors.push(`${prefix} invalid group: ${steel.group}`);
  if (typeof steel.hrc_min !== 'number' || typeof steel.hrc_max !== 'number' || steel.hrc_min > steel.hrc_max) {
    errors.push(`${prefix} invalid hrc range`);
  }
  if (/\b日立金属\b/.test(steel.name) && !steel.name.includes('プロテリアル')) {
    errors.push(`${prefix} outdated company name 日立金属 without プロテリアル: ${steel.name}`);
  }
  if (!Array.isArray(steel.representative_knives) || steel.representative_knives.length === 0) {
    errors.push(`${prefix} empty representative_knives`);
  }
}

// Sanity check: King Deluxe #1000 must NOT be compatible with SG2/R2
const king = items.find((i) => i.id === 'king-deluxe-1000');
const sg2 = steels.find((s) => s.id === 'sg2-r2');
if (king && sg2 && (!sg2.requires_hard_abrasive || king.high_carbide_capable)) {
  errors.push('Compatibility contradiction: king-deluxe-1000 must not match sg2-r2');
}

if (errors.length > 0) {
  console.error('Validation failed:');
  for (const err of errors) console.error(' -', err);
  process.exit(1);
}

const byVerification = {};
const byBrand = {};
for (const item of items) {
  byVerification[item.verification_status] = (byVerification[item.verification_status] || 0) + 1;
  byBrand[item.brand] = (byBrand[item.brand] || 0) + 1;
}

console.log(`Validated ${items.length} whetstones and ${steels.length} steels successfully.`);
console.log('By verification_status:', byVerification);
console.log('By brand:', byBrand);
