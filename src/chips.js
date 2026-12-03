export const CHIP_CATALOG = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Blaster',
    category: 'weapon',
    color: '#00f5d4',
    icon: '◈',
    cost: 10,
    desc: 'Bắn đạn plasma liên thanh vào mục tiêu gần nhất.',
    baseDmg: 14,
    baseCd: 0.42,
    projSpeed: 640
  },
  saw: {
    id: 'saw',
    name: 'Orbit Saw',
    category: 'weapon',
    color: '#ff007f',
    icon: '⚙',
    cost: 12,
    desc: 'Lưỡi cưa laser quay quanh lõi, nghiền nát virus áp sát.',
    baseDmg: 22,
    baseCd: 0.25,
    orbitRadius: 68
  },
  tesla: {
    id: 'tesla',
    name: 'Tesla Arc',
    category: 'weapon',
    color: '#fee440',
    icon: '⚡',
    cost: 13,
    desc: 'Phóng hồ quang điện giật lan tối đa 3 mục tiêu.',
    baseDmg: 16,
    baseCd: 0.72,
    range: 230
  },
  rail: {
    id: 'rail',
    name: 'Rail Lance',
    category: 'weapon',
    color: '#9b5de5',
    icon: '⇶',
    cost: 15,
    desc: 'Tia xuyên phá tầm xa gây sát thương chí mạng theo đường thẳng.',
    baseDmg: 42,
    baseCd: 1.25,
    range: 460
  },
  overclock: {
    id: 'overclock',
    name: 'Overclock Node',
    category: 'mod',
    color: '#00ff87',
    icon: '⏩',
    cost: 11,
    desc: '+35% Tốc độ bắn cho các Chip Vũ Khí nằm cạnh (trên/dưới/trái/phải).',
    rateBonus: 0.35
  },
  prism: {
    id: 'prism',
    name: 'Split Prism',
    category: 'mod',
    color: '#38bdf8',
    icon: '❖',
    cost: 14,
    desc: '+1 Tia đạn / +1 Lưỡi cưa / +1 Mục tiêu giật lan cho Vũ Khí liền kề.',
    multiBonus: 1
  },
  nova: {
    id: 'nova',
    name: 'Nova Coil',
    category: 'mod',
    color: '#fb923c',
    icon: '✹',
    cost: 12,
    desc: '+35% Sát thương & kích thước đạn cho các Chip Vũ Khí liền kề.',
    dmgBonus: 0.35
  },
  vamp: {
    id: 'vamp',
    name: 'Vamp Drain',
    category: 'mod',
    color: '#ff2a55',
    icon: '♥',
    cost: 13,
    desc: 'Vũ khí liền kề có 12% tỉ lệ hồi +1 HP khi tiêu diệt virus.',
    vampChance: 0.12
  }
};

export const ALL_CHIP_KEYS = Object.keys(CHIP_CATALOG);
