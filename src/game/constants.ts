import {
  DetectivePreset,
  DragonColor,
  IndicCard,
  LocationId,
  Suspect,
  SuspectTraitKey,
  WitnessInfo,
} from './types.ts';

export const DETECTIVE_PRESETS: DetectivePreset[] = [
  {
    id: 'pou_ding',
    name: 'M. Pou-Ding',
    colorName: 'Rouge Laque',
    hex: '#D93829',
    accentHex: '#FCA5A5',
    hatColor: '#991B1B',
    tagline: 'Finesse impériale et flair infaillible',
  },
  {
    id: 'tchin_tchin',
    name: 'M. Tchin-Tchin',
    colorName: 'Bleu Céleste',
    hex: '#2563EB',
    accentHex: '#93C5FD',
    hatColor: '#1E40AF',
    tagline: 'Maître des raccourcis de Pékin',
  },
  {
    id: 'houson_metong',
    name: 'M. Houson-Métong',
    colorName: 'Émeraude',
    hex: '#10B981',
    accentHex: '#6EE7B7',
    hatColor: '#065F46',
    tagline: 'Décodeur patient et méthodique',
  },
  {
    id: 'leepao_li',
    name: 'M. Leepao-Li',
    colorName: 'Or Impérial',
    hex: '#EAB308',
    accentHex: '#FDE047',
    hatColor: '#A16207',
    tagline: 'Toujours premier aux portes du Temple',
  },
  {
    id: 'majonk_tang',
    name: 'M. Majonk-Tang',
    colorName: 'Pourpre Soie',
    hex: '#9333EA',
    accentHex: '#D8B4FE',
    hatColor: '#6B21A8',
    tagline: 'Dénicheur de menteurs chevronné',
  },
  {
    id: 'dore_ming',
    name: 'M. Doré-Ming',
    colorName: 'Mandarine',
    hex: '#EA580C',
    accentHex: '#FDBA74',
    hatColor: '#9A3412',
    tagline: 'As du pousse-pousse crépusculaire',
  },
];

export const SUSPECTS: Suspect[] = [
  {
    id: 1,
    name: 'Sing-Song',
    title: 'Chanteur d’Opéra',
    robeColor: 'rouge',
    skinTone: '#F4C79B',
    traits: { hat: true, glasses: false, mustache: true, scar: false, longHair: false, fan: true },
  },
  {
    id: 2,
    name: 'Dino-Lee',
    title: 'Marchand d’Antiquités',
    robeColor: 'bleu',
    skinTone: '#E8B688',
    traits: { hat: false, glasses: true, mustache: true, scar: true, longHair: false, fan: false },
  },
  {
    id: 3,
    name: 'Hédi-dong',
    title: 'Calligraphe Lettré',
    robeColor: 'vert',
    skinTone: '#F6D1AC',
    traits: { hat: true, glasses: true, mustache: false, scar: false, longHair: true, fan: false },
  },
  {
    id: 4,
    name: 'Haie-Holi',
    title: 'Acrobate du Canal',
    robeColor: 'or',
    skinTone: '#DFAB7A',
    traits: { hat: false, glasses: false, mustache: false, scar: true, longHair: true, fan: true },
  },
  {
    id: 5,
    name: 'Pag-Aïe',
    title: 'Horloger de Jade',
    robeColor: 'vert',
    skinTone: '#F0C090',
    traits: { hat: true, glasses: true, mustache: true, scar: true, longHair: false, fan: true },
  },
  {
    id: 6,
    name: 'So-Mong',
    title: 'Courtisane des Jardins',
    robeColor: 'rouge',
    skinTone: '#F9D6B5',
    traits: { hat: false, glasses: true, mustache: false, scar: false, longHair: false, fan: true },
  },
  {
    id: 7,
    name: 'Tang-Pee',
    title: 'Batelier du Port',
    robeColor: 'bleu',
    skinTone: '#D9A06E',
    traits: { hat: true, glasses: false, mustache: false, scar: true, longHair: true, fan: false },
  },
  {
    id: 8,
    name: 'Ding-Dong',
    title: 'Sonneur de Cloches',
    robeColor: 'or',
    skinTone: '#ECC095',
    traits: { hat: false, glasses: false, mustache: true, scar: false, longHair: true, fan: false },
  },
  {
    id: 9,
    name: 'Pat-Tchouli',
    title: 'Parfumeur du Palais',
    robeColor: 'or',
    skinTone: '#F3C79D',
    traits: { hat: true, glasses: true, mustache: false, scar: true, longHair: false, fan: false },
  },
  {
    id: 10,
    name: 'Lap-Lee',
    title: 'Maître de Thé',
    robeColor: 'vert',
    skinTone: '#E5B283',
    traits: { hat: false, glasses: true, mustache: true, scar: false, longHair: true, fan: true },
  },
  {
    id: 11,
    name: 'Mar-Maïe',
    title: 'Garde de Nuit',
    robeColor: 'bleu',
    skinTone: '#D69D6B',
    traits: { hat: true, glasses: false, mustache: true, scar: true, longHair: true, fan: true },
  },
  {
    id: 12,
    name: 'Ping-Pong',
    title: 'Apprenti Cuisinier',
    robeColor: 'rouge',
    skinTone: '#F7D2AE',
    traits: { hat: false, glasses: false, mustache: false, scar: false, longHair: false, fan: false },
  },
];

export const TRAIT_LABELS: Record<
  SuspectTraitKey,
  { label: string; trueText: string; falseText: string }
> = {
  hat: {
    label: 'Chapeau',
    trueText: 'Le coupable porte un chapeau',
    falseText: 'Le coupable ne porte pas de chapeau',
  },
  glasses: {
    label: 'Lunettes',
    trueText: 'Le coupable porte des lunettes',
    falseText: 'Le coupable ne porte pas de lunettes',
  },
  mustache: {
    label: 'Moustache',
    trueText: 'Le coupable a une moustache',
    falseText: 'Le coupable n’a pas de moustache',
  },
  scar: {
    label: 'Cicatrice',
    trueText: 'Le coupable a une cicatrice',
    falseText: 'Le coupable n’a pas de cicatrice',
  },
  longHair: {
    label: 'Cheveux longs',
    trueText: 'Le coupable a les cheveux longs',
    falseText: 'Le coupable a les cheveux courts',
  },
  fan: {
    label: 'Éventail',
    trueText: 'Le coupable tient un éventail',
    falseText: 'Le coupable n’a pas d’éventail',
  },
};

export const WITNESSES: Record<LocationId, WitnessInfo> = {
  palais_jade: {
    id: 'palais_jade',
    witnessName: 'Lady Shar-Ming',
    locationName: 'Palais de Jade',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#1B8A6B',
    trimColor: '#FACC15',
    roleDescription: 'Citoyenne · Décodeur Rouge (peut mentir)',
  },
  laverie: {
    id: 'laverie',
    witnessName: "M. Lee Pres'Hing",
    locationName: 'Laverie',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#2563EB',
    trimColor: '#E0F2FE',
    roleDescription: 'Citoyen · Décodeur Rouge (peut mentir)',
  },
  marche: {
    id: 'marche',
    witnessName: "L'Espion",
    locationName: 'Marché',
    kind: 'spy',
    decoderType: 'spy',
    roofColor: '#D97706',
    trimColor: '#FEF3C7',
    roleDescription: 'Espion · Grille SPY · Révèle le Dragon où se cache le coupable',
  },
  salon_beaute: {
    id: 'salon_beaute',
    witnessName: "Miss Fong-d'Ting",
    locationName: 'Salon de Beauté',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#9D174D',
    trimColor: '#FBCFE8',
    roleDescription: 'Citoyenne · Décodeur Rouge (peut mentir)',
  },
  port: {
    id: 'port',
    witnessName: 'M. Tchang-Pabong',
    locationName: 'Port',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#475569',
    trimColor: '#93C5FD',
    roleDescription: 'Citoyen · Décodeur Rouge (peut mentir)',
  },
  restaurant: {
    id: 'restaurant',
    witnessName: "M. Ri-Al'O",
    locationName: 'Restaurant',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#15803D',
    trimColor: '#FCA5A5',
    roleDescription: 'Citoyen · Décodeur Rouge (peut mentir)',
  },
  temple: {
    id: 'temple',
    witnessName: 'Le Sage',
    locationName: 'Temple',
    kind: 'sage',
    decoderType: 'mirror',
    roofColor: '#312E81',
    trimColor: '#FDE047',
    roleDescription: 'Le Sage · Miroir · Dit toujours la vérité et dénonce les menteurs',
  },
  bijouterie: {
    id: 'bijouterie',
    witnessName: 'Mme Dia-Mang',
    locationName: 'Bijouterie',
    kind: 'citizen',
    decoderType: 'red',
    roofColor: '#CA8A04',
    trimColor: '#FEF08A',
    roleDescription: 'Citoyenne · Décodeur Rouge (peut mentir)',
  },
};

export const DRAGON_INFO: Record<
  DragonColor,
  { name: string; hex: string; glowHex: string; startNodeId: string }
> = {
  red: {
    name: 'Dragon Rouge',
    hex: '#DC2626',
    glowHex: '#FCA5A5',
    startNodeId: 'd_palais',
  },
  green: {
    name: 'Dragon Vert',
    hex: '#16A34A',
    glowHex: '#86EFAC',
    startNodeId: 'd_marche',
  },
  blue: {
    name: 'Dragon Bleu',
    hex: '#2563EB',
    glowHex: '#93C5FD',
    startNodeId: 'd_port',
  },
  gold: {
    name: 'Dragon Or',
    hex: '#EAB308',
    glowHex: '#FEF08A',
    startNodeId: 'd_temple',
  },
};

export function createIndicDeck(): IndicCard[] {
  const cards: IndicCard[] = [];
  for (let i = 1; i <= 8; i++) {
    cards.push({
      id: `indic_dragon_${i}`,
      title: 'Danse du Dragon',
      description:
        'Déplacez l’un des 4 Dragons chinois sur une autre case Carreau libre (sans bloquer totalement un joueur ni condamner l’accès à un témoin).',
      effect: 'MOVE_DRAGON',
    });
  }
  for (let i = 1; i <= 4; i++) {
    cards.push({
      id: `indic_extra_roll_${i}`,
      title: 'Souffle Favorable',
      description: 'Les lanternes éclairent votre piste : relancez immédiatement le dé pour un tour bonus !',
      effect: 'EXTRA_ROLL',
    });
  }
  for (let i = 1; i <= 4; i++) {
    cards.push({
      id: `indic_forward_${i}`,
      title: 'Raccourci des Ruelles',
      description: 'Un porteur vous ouvre un passage : avancez encore de 2 cases dans la direction de votre choix.',
      effect: 'STEP_FORWARD',
      value: 2,
    });
  }
  for (let i = 1; i <= 4; i++) {
    cards.push({
      id: `indic_rickshaw_${i}`,
      title: 'Pousse-Pousse Express',
      description: 'Réquisitionnez un pousse-pousse ! Rendez-vous immédiatement sur n’importe quelle case libre ou témoin.',
      effect: 'RICKSHAW_DASH',
    });
  }
  for (let i = 1; i <= 4; i++) {
    cards.push({
      id: `indic_swap_${i}`,
      title: 'Parade des Dragons',
      description: 'Deux Dragons chinois échangent instantanément leurs positions sur les rues de Pékin.',
      effect: 'SWAP_DRAGONS',
    });
  }
  return shuffleCards(cards);
}

export function shuffleCards<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
