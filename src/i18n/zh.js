// 简体中文界面文案映射。
// 注意：选项的 value 仍保持上游英文标识，确保已有工程 JSON 与卡面样式逻辑兼容；
// 仅用于界面显示与卡面显示的文字在这里翻译。

export const LEVEL_LABELS = {
    Common: '普通',
    Uncommon: '非凡',
    Rare: '稀有',
    Epic: '史诗',
    Legendary: '传说',
    Mythic: '神话',
    Ancient: '远古',
    Masterwork: '杰作',
    Ethernal: '永恒',
    Secret: '秘密',
    SR: '超稀有',
    SSR: '超超稀有',
    UR: '极稀有',
    Extra: '额外',
    Unique: '唯一',
};

export const ROLE_LABELS = {
    Attack: '攻击',
    Defense: '防御',
    Effect: '效果',
    Support: '支援',
    Area: '范围',
};

export const TYPE_LABELS = {
    Electric: '电',
    Ice: '冰',
    Fire: '火',
    Water: '水',
    Grass: '草',
    Poison: '毒',
    Psycho: '超能',
    Earth: '大地',
    Normal: '普通',
    Light: '光',
    Dark: '暗',
    Cosmic: '宇宙',
};

export const CATEGORY_LABELS = {
    Human: '人类',
    Mutant: '变异体',
    Slayer: '猎手',
    Demon: '恶魔',
    Angel: '天使',
    Alien: '外星',
    Cyborg: '赛博格',
    Undead: '亡灵',
    Creature: '生物',
};

export const LAYOUT_LABELS = {
    Standard: '标准（边框）',
    'Full Art': '全画幅（VMAX）',
};

export const RARITY_LABELS = {
    Standard: '标准',
    Classic: '经典全息',
    Gold: '烫金',
    Rainbow: '彩虹全息',
    Radiant: 'Radiant（交叉网纹）',
    Galaxy: '星云',
    Cosmos: '宇宙',
    VMAX: 'VMAX（全画幅）',
    VSTAR: 'VSTAR',
    'Amazing Rare': '惊奇稀有',
};

export const PATTERN_LABELS = {
    none: '无',
    cosmos: '星河',
    galaxy: '星系',
    ancient: '远古纹',
    angular: '棱角',
    geometric: '几何',
    crossover: '交错',
    illusion: '幻象',
    illusion2: '幻象 2',
    stylish: '时尚',
    stylish2: '时尚 2',
    wave: '波浪',
    metal: '金属',
    grain: '颗粒',
    glitter: '闪粉',
    trainerbg: '训练家背景',
    vmaxbg: 'VMAX 背景',
    rainbow: '彩虹',
};

export const STICKER_LAYER_LABELS = {
    over_effect: '特效之上（最顶层）',
    under_effect: '特效之下（中层）',
    back: '立绘之后（底层）',
};

export const IMAGE_LAYER_LABELS = {
    bottom: '底层（纹理之下）',
    top: '顶层（纹理之上）',
};

export const FONT_OPTIONS = [
    { value: 'Arial', label: 'Arial（无衬线）' },
    { value: 'Itim', label: 'Itim（手写体）' },
    { value: 'Sriracha', label: 'Sriracha（手写体）' },
    { value: 'Charm', label: 'Charm（衬线体）' },
    { value: 'Microsoft YaHei', label: '微软雅黑（中文）' },
];

// 为卡面字体追加中文回退，避免中文缺字时回落到不可控字体。
const CJK_FALLBACK = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', 'Source Han Sans SC'";

export const FONT_STACKS = {
    Arial: `Arial, ${CJK_FALLBACK}, sans-serif`,
    Itim: `Itim, ${CJK_FALLBACK}, cursive, sans-serif`,
    Sriracha: `Sriracha, ${CJK_FALLBACK}, cursive, sans-serif`,
    Charm: `Charm, ${CJK_FALLBACK}, serif, sans-serif`,
    'Microsoft YaHei': `${CJK_FALLBACK}, Arial, sans-serif`,
};

export function getFontStack(fontFamily) {
    return FONT_STACKS[fontFamily] || FONT_STACKS.Itim;
}

export function displayLabel(map, value, fallback = '') {
    return map[value] ?? (value || fallback);
}
