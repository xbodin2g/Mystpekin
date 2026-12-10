import { SUSPECTS, TRAIT_LABELS, WITNESSES } from './constants.ts';
import {
  CitizenCluePayload,
  LocationId,
  Mystery,
  Suspect,
  SuspectTraitKey,
} from './types.ts';

const CITIZEN_LOCATIONS: LocationId[] = [
  'palais_jade',
  'laverie',
  'salon_beaute',
  'port',
  'restaurant',
  'bijouterie',
];

export function filterSuspectsByTrait(
  suspects: Suspect[],
  trait: SuspectTraitKey,
  expectedValue: boolean,
): Suspect[] {
  return suspects.filter((s) => s.traits[trait] === expectedValue);
}

/**
 * Verifies that a mystery is 100% logically consistent and uniquely identifies `mystery.culpritId`
 * once citizen clues are adjusted for the Sage's liar list!
 */
export function validateMysterySolvable(mystery: Mystery): {
  valid: boolean;
  remainingIds: number[];
  reason?: string;
} {
  const culprit = SUSPECTS.find((s) => s.id === mystery.culpritId);
  if (!culprit) {
    return { valid: false, remainingIds: [], reason: 'Coupable introuvable' };
  }

  let candidates = [...SUSPECTS];

  for (const loc of CITIZEN_LOCATIONS) {
    const clue = mystery.clues[loc];
    if (!clue || clue.kind !== 'citizen') {
      return { valid: false, remainingIds: [], reason: `Indice citoyen manquant pour ${loc}` };
    }
    if (!clue.sawCulprit || !clue.trait || clue.traitValue === undefined) {
      continue;
    }
    const isLiar = mystery.liarIds.includes(loc);
    // Honest citizen tells truth; liar tells exact opposite!
    const effectiveValue = isLiar ? !clue.traitValue : clue.traitValue;

    if (culprit.traits[clue.trait] !== effectiveValue) {
      return {
        valid: false,
        remainingIds: [],
        reason: `Contradiction logique sur ${loc} (${clue.trait})`,
      };
    }
    candidates = filterSuspectsByTrait(candidates, clue.trait, effectiveValue);
  }

  const remainingIds = candidates.map((s) => s.id);
  if (remainingIds.length !== 1 || remainingIds[0] !== mystery.culpritId) {
    return {
      valid: false,
      remainingIds,
      reason: `Solution non unique (${remainingIds.length} suspects restants)`,
    };
  }

  return { valid: true, remainingIds };
}

/**
 * Builds deterministic, mathematically guaranteed citizen/sage/spy clues for any culprit + liar config.
 */
export function buildConsistentClues(params: {
  culpritId: number;
  hidingDragon: Mystery['hidingDragon'];
  liarIds: LocationId[];
  notSeenLocation?: LocationId;
}): Mystery['clues'] {
  const culprit = SUSPECTS.find((s) => s.id === params.culpritId)!;
  const traitKeys: SuspectTraitKey[] = [
    'hat',
    'glasses',
    'mustache',
    'scar',
    'longHair',
    'fan',
  ];

  // Assign each trait to one citizen location; if one citizen didn't see the culprit, pick 5 traits that still uniquely identify culprit!
  let selectedTraits = [...traitKeys];
  const availableCitizens = CITIZEN_LOCATIONS.filter(
    (loc) => loc !== params.notSeenLocation,
  );

  if (params.notSeenLocation) {
    // Find a subset of 5 traits that uniquely distinguishes culprit among all 12 suspects
    for (let omit = 0; omit < traitKeys.length; omit++) {
      const subset = traitKeys.filter((_, idx) => idx !== omit);
      const matches = SUSPECTS.filter((s) =>
        subset.every((t) => s.traits[t] === culprit.traits[t]),
      );
      if (matches.length === 1 && matches[0].id === culprit.id) {
        selectedTraits = subset;
        break;
      }
    }
  }

  const clues: Partial<Mystery['clues']> = {};

  availableCitizens.forEach((loc, idx) => {
    const trait = selectedTraits[idx % selectedTraits.length];
    const truthVal = culprit.traits[trait];
    const isLiar = params.liarIds.includes(loc);
    const spokenVal = isLiar ? !truthVal : truthVal;
    const rawStatement = spokenVal
      ? TRAIT_LABELS[trait].trueText + '.'
      : TRAIT_LABELS[trait].falseText + '.';

    const payload: CitizenCluePayload = {
      kind: 'citizen',
      witnessId: loc,
      sawCulprit: true,
      trait,
      traitValue: spokenVal,
      rawStatement,
    };
    clues[loc] = payload;
  });

  if (params.notSeenLocation) {
    clues[params.notSeenLocation] = {
      kind: 'citizen',
      witnessId: params.notSeenLocation,
      sawCulprit: false,
      rawStatement: "Je n'ai pas vu le coupable !",
    };
  }

  const liarNames = params.liarIds.map((id) => WITNESSES[id].witnessName);
  clues.temple = {
    kind: 'sage',
    witnessId: 'temple',
    liarIds: params.liarIds,
    rawStatement:
      liarNames.length === 0
        ? 'Tous les citoyens disent la vérité ce soir.'
        : liarNames.length === 1
          ? `Méfiez-vous : ${liarNames[0]} vous ment effrontément !`
          : `Attention : ${liarNames.join(' et ')} ne disent pas la vérité !`,
  };

  const dragonNames: Record<Mystery['hidingDragon'], string> = {
    red: 'le Dragon Rouge',
    green: 'le Dragon Vert',
    blue: 'le Dragon Bleu',
    gold: 'le Dragon Or',
  };

  clues.marche = {
    kind: 'spy',
    witnessId: 'marche',
    hidingDragon: params.hidingDragon,
    rawStatement: `D'après mes informateurs, le coupable se cache sous ${dragonNames[params.hidingDragon]}.`,
  };

  return clues as Mystery['clues'];
}
