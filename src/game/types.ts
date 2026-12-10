export type DragonColor = 'red' | 'green' | 'blue' | 'gold';

export type LocationId =
  | 'palais_jade'
  | 'laverie'
  | 'marche'
  | 'salon_beaute'
  | 'port'
  | 'restaurant'
  | 'temple'
  | 'bijouterie';

export type WitnessKind = 'citizen' | 'sage' | 'spy';

export type SuspectTraitKey =
  | 'hat'
  | 'glasses'
  | 'mustache'
  | 'scar'
  | 'longHair'
  | 'fan';

export type RobeColor = 'rouge' | 'bleu' | 'vert' | 'or';

export interface Suspect {
  id: number; // 1 to 12
  name: string;
  title: string;
  robeColor: RobeColor;
  skinTone: string;
  traits: Record<SuspectTraitKey, boolean>;
}

export interface DetectivePreset {
  id: string;
  name: string;
  colorName: string;
  hex: string;
  accentHex: string;
  hatColor: string;
  tagline: string;
}

export interface WitnessInfo {
  id: LocationId;
  witnessName: string;
  locationName: string;
  kind: WitnessKind;
  decoderType: 'red' | 'mirror' | 'spy';
  roofColor: string;
  trimColor: string;
  roleDescription: string;
}

export interface CitizenCluePayload {
  kind: 'citizen';
  witnessId: LocationId;
  sawCulprit: boolean;
  trait?: SuspectTraitKey;
  traitValue?: boolean;
  rawStatement: string;
}

export interface SageCluePayload {
  kind: 'sage';
  witnessId: 'temple';
  liarIds: LocationId[];
  rawStatement: string;
}

export interface SpyCluePayload {
  kind: 'spy';
  witnessId: 'marche';
  hidingDragon: DragonColor;
  rawStatement: string;
}

export type WitnessClue = CitizenCluePayload | SageCluePayload | SpyCluePayload;

export interface IllustrationSpec {
  palette: 'twilight' | 'crimson' | 'jade' | 'gold';
  landmark: LocationId;
  motif: 'pajama' | 'tea' | 'lantern' | 'scroll' | 'gem' | 'spice' | 'ship' | 'mirror';
  caption: string;
}

export interface Mystery {
  id: string;
  number: number;
  title: string;
  story: string;
  storyHint?: string;
  difficulty: 'Initié' | 'Détective' | 'Maître';
  culpritId: number; // 1..12
  hidingDragon: DragonColor;
  liarIds: LocationId[];
  clues: Record<LocationId, WitnessClue>;
  imagePath?: string;
  illustrationSpec?: IllustrationSpec;
  isCustom?: boolean;
}

export type NodeType = 'center' | 'street' | 'diamond' | 'rickshaw' | 'location';

export interface BoardNode {
  id: string;
  type: NodeType;
  label?: string;
  x: number;
  z: number;
  neighbors: string[];
  locationId?: LocationId;
}

export type IndicEffectType =
  | 'MOVE_DRAGON'
  | 'EXTRA_ROLL'
  | 'STEP_FORWARD'
  | 'STEP_BACK'
  | 'SWAP_DRAGONS'
  | 'RICKSHAW_DASH';

export interface IndicCard {
  id: string;
  title: string;
  description: string;
  effect: IndicEffectType;
  value?: number;
}

export interface RecordedClue {
  witnessId: LocationId;
  witnessName: string;
  locationName: string;
  kind: WitnessKind;
  rawStatement: string;
  decodedByMode: DecryptionMode;
  trait?: SuspectTraitKey;
  traitValue?: boolean;
  sawCulprit?: boolean;
  liarIds?: LocationId[];
  hidingDragon?: DragonColor;
  turnNumber: number;
}

export interface PlayerState {
  id: string;
  presetId: string;
  name: string;
  colorHex: string;
  accentHex: string;
  isAI: boolean;
  isConnected?: boolean;
  nodeId: string;
  previousNodeId: string | null;
  eliminatedSuspectIds: number[];
  knownLiars: LocationId[];
  knownDragon: DragonColor | null;
  clues: RecordedClue[];
  status: 'active' | 'eliminated' | 'winner';
}

export type DecryptionMode = 'classic' | 'tactile';
export type PlayMode = 'solo' | 'pass_and_play' | 'online';

export type TurnPhase =
  | 'PASS_DEVICE'
  | 'ROLL_DICE'
  | 'CHOOSING_PATH'
  | 'ARRIVED_LOCATION_CHOICE'
  | 'PICK_RICKSHAW_TARGET'
  | 'WITNESS_DECRYPT'
  | 'INDIC_CARD_MODAL'
  | 'MOVE_DRAGON_TARGET'
  | 'ACCUSATION_MODAL'
  | 'GAME_OVER';

export interface GameLogEntry {
  id: string;
  turn: number;
  playerName: string;
  colorHex: string;
  message: string;
}

export interface GameState {
  roomCode?: string;
  playMode: PlayMode;
  decryptionMode: DecryptionMode;
  mystery: Mystery;
  players: PlayerState[];
  currentPlayerIndex: number;
  turnNumber: number;
  phase: TurnPhase;
  diceValue: number | null;
  remainingSteps: number;
  indicUsedThisTurn: boolean;
  dragons: Record<DragonColor, string>; // dragonColor -> diamond nodeId
  indicDeck: IndicCard[];
  indicDiscard: IndicCard[];
  activeIndicCard: IndicCard | null;
  activeWitnessId: LocationId | null;
  pendingDragonToMove: DragonColor | null;
  pendingAccusationDragon: DragonColor | null;
  winnerId: string | null;
  lastAccusationResult: {
    playerName: string;
    suspectId: number;
    dragon: DragonColor;
    correct: boolean;
  } | null;
  lastMovePath?: {
    playerId: string;
    waypoints: string[];
    seq: number;
  } | null;
  logs: GameLogEntry[];
}
