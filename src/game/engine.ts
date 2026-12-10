import {
  BOARD_NODES,
  DIAMOND_NODE_IDS,
  findShortestPath,
  getDragonAtNode,
  getReachableDestinations,
  getStepOptions,
  isLegalDragonPlacement,
} from './boardGraph.ts';
import {
  createIndicDeck,
  DETECTIVE_PRESETS,
  DRAGON_INFO,
  shuffleCards,
  SUSPECTS,
  WITNESSES,
} from './constants.ts';
import { filterSuspectsByTrait } from './solver.ts';
import {
  DecryptionMode,
  DragonColor,
  GameLogEntry,
  GameState,
  IndicCard,
  LocationId,
  Mystery,
  PlayerState,
  PlayMode,
  RecordedClue,
} from './types.ts';

export interface PlayerSetupConfig {
  presetId: string;
  name: string;
  isAI: boolean;
}

export function createInitialGameState(params: {
  playMode: PlayMode;
  decryptionMode: DecryptionMode;
  mystery: Mystery;
  players: PlayerSetupConfig[];
  roomCode?: string;
}): GameState {
  const players: PlayerState[] = params.players.map((cfg, idx) => {
    const preset =
      DETECTIVE_PRESETS.find((p) => p.id === cfg.presetId) ??
      DETECTIVE_PRESETS[idx % DETECTIVE_PRESETS.length];
    return {
      id: `p_${idx + 1}_${preset.id}`,
      presetId: preset.id,
      name: cfg.name.trim() || preset.name,
      colorHex: preset.hex,
      accentHex: preset.accentHex,
      isAI: cfg.isAI,
      isConnected: true,
      nodeId: 'center',
      previousNodeId: null,
      eliminatedSuspectIds: [],
      knownLiars: [],
      knownDragon: null,
      clues: [],
      status: 'active',
    };
  });

  const dragons: Record<DragonColor, string> = {
    red: DRAGON_INFO.red.startNodeId,
    green: DRAGON_INFO.green.startNodeId,
    blue: DRAGON_INFO.blue.startNodeId,
    gold: DRAGON_INFO.gold.startNodeId,
  };

  const firstPlayer = players[0];
  const needsPassScreen =
    params.playMode === 'pass_and_play' &&
    players.filter((p) => !p.isAI).length > 1 &&
    !firstPlayer.isAI;

  return {
    roomCode: params.roomCode,
    playMode: params.playMode,
    decryptionMode: params.decryptionMode,
    mystery: params.mystery,
    players,
    currentPlayerIndex: 0,
    turnNumber: 1,
    phase: needsPassScreen ? 'PASS_DEVICE' : 'ROLL_DICE',
    diceValue: null,
    remainingSteps: 0,
    indicUsedThisTurn: false,
    dragons,
    indicDeck: createIndicDeck(),
    indicDiscard: [],
    activeIndicCard: null,
    activeWitnessId: null,
    pendingDragonToMove: null,
    pendingAccusationDragon: null,
    winnerId: null,
    lastAccusationResult: null,
    logs: [
      {
        id: 'log_init',
        turn: 1,
        playerName: 'Pékin',
        colorHex: '#EAB308',
        message: `Enquête ouverte : « ${params.mystery.title} ». Tous les détectives partent de la Place Centrale.`,
      },
    ],
  };
}

function addLog(
  state: GameState,
  player: PlayerState,
  message: string,
): GameLogEntry[] {
  const entry: GameLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    turn: state.turnNumber,
    playerName: player.name,
    colorHex: player.colorHex,
    message,
  };
  return [entry, ...state.logs].slice(0, 40);
}

export function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function confirmPassDevice(state: GameState): GameState {
  if (state.phase !== 'PASS_DEVICE') return state;
  return { ...state, phase: 'ROLL_DICE' };
}

export function rollDiceAction(state: GameState, forcedRoll?: number): GameState {
  if (state.phase !== 'ROLL_DICE') return state;
  const player = getActivePlayer(state);
  const roll = forcedRoll ?? Math.floor(Math.random() * 6) + 1;

  return {
    ...state,
    diceValue: roll,
    remainingSteps: roll,
    phase: 'CHOOSING_PATH',
    logs: addLog(state, player, `lance le dé et obtient ${roll}.`),
  };
}

/**
 * Steps the active player onto `targetNodeId` (must be an adjacent open neighbor).
 */
export function stepToNodeAction(state: GameState, targetNodeId: string): GameState {
  if (state.phase !== 'CHOOSING_PATH' || state.remainingSteps <= 0) return state;
  const player = getActivePlayer(state);
  const { openNeighbors } = getStepOptions(
    player.nodeId,
    player.previousNodeId,
    state.dragons,
  );
  if (!openNeighbors.includes(targetNodeId)) return state;

  const targetNode = BOARD_NODES[targetNodeId];
  const newRemaining = state.remainingSteps - 1;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? { ...p, previousNodeId: p.nodeId, nodeId: targetNodeId }
      : p,
  );

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    remainingSteps: newRemaining,
    lastMovePath: {
      playerId: player.id,
      waypoints: [player.nodeId, targetNodeId],
      seq: Date.now(),
    },
  };

  // Arrived at a witness location! Player may stop here even if steps remain, or traverse if steps > 0
  if (targetNode.type === 'location' && targetNode.locationId) {
    if (newRemaining > 0) {
      return {
        ...nextState,
        activeWitnessId: targetNode.locationId,
        phase: 'ARRIVED_LOCATION_CHOICE',
      };
    }
    return {
      ...nextState,
      activeWitnessId: targetNode.locationId,
      phase: 'WITNESS_DECRYPT',
      logs: addLog(
        nextState,
        player,
        `entre chez ${WITNESSES[targetNode.locationId].witnessName} (${targetNode.label}).`,
      ),
    };
  }

  if (newRemaining > 0) {
    return nextState;
  }

  return finishMovementOnNode(nextState, targetNodeId);
}

/**
 * Single-click movement to any highlighted destination reachable from the current die roll
 * (exact final street/diamond/rickshaw tile, reachable witness location, or reachable dragon).
 */
export function moveToTargetNodeAction(
  state: GameState,
  targetNodeId: string,
): GameState {
  if (state.phase !== 'CHOOSING_PATH' || state.remainingSteps <= 0) return state;
  const player = getActivePlayer(state);
  const reachable = getReachableDestinations(
    player.nodeId,
    player.previousNodeId,
    state.remainingSteps,
    state.dragons,
  );
  const match = reachable.find((r) => r.nodeId === targetNodeId);
  if (!match || match.path.length === 0) return state;

  const targetNode = BOARD_NODES[targetNodeId];
  const prevNode =
    match.path.length >= 2 ? match.path[match.path.length - 2] : player.nodeId;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? { ...p, previousNodeId: prevNode, nodeId: targetNodeId }
      : p,
  );

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    remainingSteps: 0,
    lastMovePath: {
      playerId: player.id,
      waypoints: [player.nodeId, ...match.path],
      seq: Date.now(),
    },
  };

  if (match.kind === 'dragon' && match.dragon) {
    return {
      ...nextState,
      pendingAccusationDragon: match.dragon,
      phase: 'ACCUSATION_MODAL',
    };
  }

  if (targetNode.type === 'location' && targetNode.locationId) {
    return {
      ...nextState,
      activeWitnessId: targetNode.locationId,
      phase: 'WITNESS_DECRYPT',
      logs: addLog(
        nextState,
        player,
        `entre chez ${WITNESSES[targetNode.locationId].witnessName} (${targetNode.label}).`,
      ),
    };
  }

  return finishMovementOnNode(nextState, targetNodeId);
}

/**
 * When a player lands on a location mid-roll and chooses to either Stop & Question OR Traverse!
 */
export function resolveLocationArrivalChoice(
  state: GameState,
  stopHere: boolean,
): GameState {
  if (state.phase !== 'ARRIVED_LOCATION_CHOICE') return state;
  const player = getActivePlayer(state);
  const locId = state.activeWitnessId!;
  if (stopHere) {
    return {
      ...state,
      remainingSteps: 0,
      phase: 'WITNESS_DECRYPT',
      logs: addLog(
        state,
        player,
        `s’arrête pour interroger ${WITNESSES[locId].witnessName} (${WITNESSES[locId].locationName}).`,
      ),
    };
  }
  return {
    ...state,
    activeWitnessId: null,
    phase: 'CHOOSING_PATH',
  };
}

function finishMovementOnNode(state: GameState, nodeId: string): GameState {
  const player = getActivePlayer(state);
  const node = BOARD_NODES[nodeId];

  // Rickshaw crossroad: teleport anywhere without worrying about dragons!
  if (node.type === 'rickshaw') {
    return {
      ...state,
      phase: 'PICK_RICKSHAW_TARGET',
      logs: addLog(
        state,
        player,
        `s’arrête sur un Pousse-Pousse ! Choisissez n’importe quelle destination.`,
      ),
    };
  }

  // Red Diamond tile: draw 1 Indic card (max 1 per turn)
  if (node.type === 'diamond' && !state.indicUsedThisTurn) {
    return drawIndicCard(state);
  }

  return advanceToNextTurn(state);
}

export function teleportViaRickshawAction(
  state: GameState,
  targetNodeId: string,
): GameState {
  if (state.phase !== 'PICK_RICKSHAW_TARGET') return state;
  const targetNode = BOARD_NODES[targetNodeId];
  if (!targetNode) return state;

  const player = getActivePlayer(state);
  const dragonOnTarget = getDragonAtNode(targetNodeId, state.dragons);

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? { ...p, previousNodeId: null, nodeId: targetNodeId }
      : p,
  );

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    lastMovePath: {
      playerId: player.id,
      waypoints: [player.nodeId, targetNodeId],
      seq: Date.now(),
    },
    logs: addLog(
      state,
      player,
      `file en pousse-pousse jusqu’à ${targetNode.label ?? 'une ruelle de Pékin'}.`,
    ),
  };

  if (dragonOnTarget) {
    return {
      ...nextState,
      pendingAccusationDragon: dragonOnTarget,
      phase: 'ACCUSATION_MODAL',
    };
  }

  if (targetNode.type === 'location' && targetNode.locationId) {
    return {
      ...nextState,
      activeWitnessId: targetNode.locationId,
      phase: 'WITNESS_DECRYPT',
    };
  }

  if (targetNode.type === 'diamond' && !state.indicUsedThisTurn) {
    return drawIndicCard(nextState);
  }

  return advanceToNextTurn(nextState);
}

function drawIndicCard(state: GameState): GameState {
  let deck = [...state.indicDeck];
  let discard = [...state.indicDiscard];
  if (deck.length === 0) {
    deck = shuffleCards(discard);
    discard = [];
  }
  const card = deck.shift()!;
  const player = getActivePlayer(state);

  return {
    ...state,
    indicDeck: deck,
    indicDiscard: [card, ...discard],
    activeIndicCard: card,
    indicUsedThisTurn: true,
    phase: 'INDIC_CARD_MODAL',
    logs: addLog(state, player, `pioche une carte Indic : « ${card.title} ».`),
  };
}

export function resolveIndicCardAction(
  state: GameState,
  chosenDragon?: DragonColor,
): GameState {
  if (state.phase !== 'INDIC_CARD_MODAL' || !state.activeIndicCard) return state;
  const card = state.activeIndicCard;
  const player = getActivePlayer(state);

  if (card.effect === 'EXTRA_ROLL') {
    return {
      ...state,
      activeIndicCard: null,
      diceValue: null,
      remainingSteps: 0,
      phase: 'ROLL_DICE',
    };
  }

  if (card.effect === 'STEP_FORWARD') {
    return {
      ...state,
      activeIndicCard: null,
      remainingSteps: card.value ?? 2,
      phase: 'CHOOSING_PATH',
    };
  }

  if (card.effect === 'RICKSHAW_DASH') {
    return {
      ...state,
      activeIndicCard: null,
      phase: 'PICK_RICKSHAW_TARGET',
    };
  }

  if (card.effect === 'SWAP_DRAGONS') {
    const colors: DragonColor[] = ['red', 'green', 'blue', 'gold'];
    const a = colors[Math.floor(Math.random() * colors.length)];
    const others = colors.filter((c) => c !== a);
    const b = others[Math.floor(Math.random() * others.length)];
    const swappedDragons = {
      ...state.dragons,
      [a]: state.dragons[b],
      [b]: state.dragons[a],
    };
    return advanceToNextTurn({
      ...state,
      activeIndicCard: null,
      dragons: swappedDragons,
      logs: addLog(
        state,
        player,
        `échange les positions du ${DRAGON_INFO[a].name} et du ${DRAGON_INFO[b].name}.`,
      ),
    });
  }

  // MOVE_DRAGON
  return {
    ...state,
    activeIndicCard: null,
    pendingDragonToMove: chosenDragon ?? 'red',
    phase: 'MOVE_DRAGON_TARGET',
  };
}

export function selectDragonToMoveAction(
  state: GameState,
  dragon: DragonColor,
): GameState {
  if (state.phase !== 'MOVE_DRAGON_TARGET') return state;
  return { ...state, pendingDragonToMove: dragon };
}

export function moveDragonToNodeAction(
  state: GameState,
  targetDiamondNodeId: string,
): GameState {
  if (state.phase !== 'MOVE_DRAGON_TARGET' || !state.pendingDragonToMove) {
    return state;
  }
  const activePlayerNodes = state.players
    .filter((p) => p.status === 'active')
    .map((p) => p.nodeId);

  if (
    !isLegalDragonPlacement(
      targetDiamondNodeId,
      state.pendingDragonToMove,
      state.dragons,
      activePlayerNodes,
    )
  ) {
    return state;
  }

  const player = getActivePlayer(state);
  const dragonColor = state.pendingDragonToMove;

  return advanceToNextTurn({
    ...state,
    pendingDragonToMove: null,
    dragons: {
      ...state.dragons,
      [dragonColor]: targetDiamondNodeId,
    },
    logs: addLog(
      state,
      player,
      `déplace le ${DRAGON_INFO[dragonColor].name} sur une autre rue.`,
    ),
  });
}

export function completeWitnessDecryptionAction(
  state: GameState,
  autoEliminate = true,
): GameState {
  if (state.phase !== 'WITNESS_DECRYPT' || !state.activeWitnessId) return state;
  const witnessId = state.activeWitnessId;
  const witnessInfo = WITNESSES[witnessId];
  const clue = state.mystery.clues[witnessId];
  const player = getActivePlayer(state);

  const recorded: RecordedClue = {
    witnessId,
    witnessName: witnessInfo.witnessName,
    locationName: witnessInfo.locationName,
    kind: clue.kind,
    rawStatement: clue.rawStatement,
    decodedByMode: state.decryptionMode,
    trait: clue.kind === 'citizen' ? clue.trait : undefined,
    traitValue: clue.kind === 'citizen' ? clue.traitValue : undefined,
    sawCulprit: clue.kind === 'citizen' ? clue.sawCulprit : undefined,
    liarIds: clue.kind === 'sage' ? clue.liarIds : undefined,
    hidingDragon: clue.kind === 'spy' ? clue.hidingDragon : undefined,
    turnNumber: state.turnNumber,
  };

  const existingWithoutSame = player.clues.filter(
    (c) => c.witnessId !== witnessId,
  );
  const updatedClues = [...existingWithoutSame, recorded];

  let knownLiars = [...player.knownLiars];
  if (clue.kind === 'sage') {
    knownLiars = [...clue.liarIds];
  }

  let knownDragon = player.knownDragon;
  if (clue.kind === 'spy') {
    knownDragon = clue.hidingDragon;
  }

  let eliminated = new Set(player.eliminatedSuspectIds);
  if (autoEliminate && clue.kind === 'citizen' && clue.sawCulprit && clue.trait) {
    // Only auto-eliminate if player already knows whether witness lied, OR if human chooses later;
    // Wait: if Sage hasn't been visited yet, auto-eliminating a liar's clue could mislead!
    // So if player knows liars OR clue is confirmed honest via Sage, apply cleanly;
    // Actually: let's ONLY auto-apply when Sage is already visited, or let player toggle in Grid + auto-recompute option!
    if (updatedClues.some((c) => c.kind === 'sage')) {
      const effectiveVal = knownLiars.includes(witnessId)
        ? !clue.traitValue!
        : clue.traitValue!;
      const matching = filterSuspectsByTrait(SUSPECTS, clue.trait, effectiveVal);
      const matchIds = new Set(matching.map((s) => s.id));
      SUSPECTS.forEach((s) => {
        if (!matchIds.has(s.id)) eliminated.add(s.id);
      });
    }
  }

  // If player just visited Sage, re-evaluate all previously heard citizen clues cleanly if autoEliminate is enabled!
  if (autoEliminate && clue.kind === 'sage') {
    eliminated = new Set<number>();
    for (const c of updatedClues) {
      if (c.kind === 'citizen' && c.sawCulprit && c.trait && c.traitValue !== undefined) {
        const effectiveVal = knownLiars.includes(c.witnessId)
          ? !c.traitValue
          : c.traitValue;
        const matching = filterSuspectsByTrait(SUSPECTS, c.trait, effectiveVal);
        const matchIds = new Set(matching.map((s) => s.id));
        SUSPECTS.forEach((s) => {
          if (!matchIds.has(s.id)) eliminated.add(s.id);
        });
      }
    }
  }

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? {
          ...p,
          clues: updatedClues,
          knownLiars,
          knownDragon,
          eliminatedSuspectIds: Array.from(eliminated),
        }
      : p,
  );

  return advanceToNextTurn({
    ...state,
    players: updatedPlayers,
    activeWitnessId: null,
    logs: addLog(
      state,
      player,
      `a décodé le témoignage de ${witnessInfo.witnessName} (${witnessInfo.locationName}).`,
    ),
  });
}

export function toggleSuspectEliminatedAction(
  state: GameState,
  playerId: string,
  suspectId: number,
): GameState {
  return {
    ...state,
    players: state.players.map((p) => {
      if (p.id !== playerId) return p;
      const exists = p.eliminatedSuspectIds.includes(suspectId);
      return {
        ...p,
        eliminatedSuspectIds: exists
          ? p.eliminatedSuspectIds.filter((id) => id !== suspectId)
          : [...p.eliminatedSuspectIds, suspectId],
      };
    }),
  };
}

export function startAccusationAtDragonAction(
  state: GameState,
  dragonNodeId: string,
): GameState {
  if (state.phase !== 'CHOOSING_PATH' || state.remainingSteps <= 0) return state;
  const player = getActivePlayer(state);
  const reachableDragons = getReachableDestinations(
    player.nodeId,
    player.previousNodeId,
    state.remainingSteps,
    state.dragons,
  ).filter((r) => r.kind === 'dragon');
  const match = reachableDragons.find((d) => d.nodeId === dragonNodeId);
  if (!match || !match.dragon) return state;

  const prevNode =
    match.path.length >= 2 ? match.path[match.path.length - 2] : player.nodeId;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? { ...p, nodeId: dragonNodeId, previousNodeId: prevNode }
      : p,
  );

  return {
    ...state,
    players: updatedPlayers,
    remainingSteps: 0,
    lastMovePath: {
      playerId: player.id,
      waypoints: [player.nodeId, ...match.path],
      seq: Date.now(),
    },
    pendingAccusationDragon: match.dragon,
    phase: 'ACCUSATION_MODAL',
  };
}

export function submitAccusationAction(
  state: GameState,
  suspectId: number,
): GameState {
  if (state.phase !== 'ACCUSATION_MODAL' || !state.pendingAccusationDragon) {
    return state;
  }
  const player = getActivePlayer(state);
  const dragon = state.pendingAccusationDragon;
  const suspect = SUSPECTS.find((s) => s.id === suspectId)!;

  const correct =
    suspectId === state.mystery.culpritId &&
    dragon === state.mystery.hidingDragon;

  if (correct) {
    const updatedPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex ? { ...p, status: 'winner' as const } : p,
    );
    return {
      ...state,
      players: updatedPlayers,
      pendingAccusationDragon: null,
      winnerId: player.id,
      phase: 'GAME_OVER',
      lastAccusationResult: {
        playerName: player.name,
        suspectId,
        dragon,
        correct: true,
      },
      logs: addLog(
        state,
        player,
        `accuse ${suspect.name} sous le ${DRAGON_INFO[dragon].name} — ENQUÊTE RÉSOLUE !`,
      ),
    };
  }

  // Wrong accusation: player is eliminated from the game per MB rules!
  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex ? { ...p, status: 'eliminated' as const } : p,
  );
  const activeCount = updatedPlayers.filter((p) => p.status === 'active').length;

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    pendingAccusationDragon: null,
    lastAccusationResult: {
      playerName: player.name,
      suspectId,
      dragon,
      correct: false,
    },
    logs: addLog(
      state,
      player,
      `s’est trompé en accusant ${suspect.name} sous le ${DRAGON_INFO[dragon].name} et quitte l’enquête !`,
    ),
  };

  if (activeCount === 0) {
    return {
      ...nextState,
      phase: 'GAME_OVER',
    };
  }

  return advanceToNextTurn(nextState);
}

export function advanceToNextTurn(state: GameState): GameState {
  const total = state.players.length;
  let nextIdx = (state.currentPlayerIndex + 1) % total;
  let safety = 0;
  while (state.players[nextIdx].status !== 'active' && safety < total) {
    nextIdx = (nextIdx + 1) % total;
    safety++;
  }

  if (state.players[nextIdx].status !== 'active') {
    return { ...state, phase: 'GAME_OVER' };
  }

  const nextTurnNumber =
    nextIdx <= state.currentPlayerIndex ? state.turnNumber + 1 : state.turnNumber;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex ? { ...p, previousNodeId: null } : p,
  );

  const nextPlayer = updatedPlayers[nextIdx];
  const humanCount = updatedPlayers.filter(
    (p) => !p.isAI && p.status === 'active',
  ).length;
  const needsPassScreen =
    state.playMode === 'pass_and_play' && humanCount > 1 && !nextPlayer.isAI;

  return {
    ...state,
    players: updatedPlayers,
    currentPlayerIndex: nextIdx,
    turnNumber: nextTurnNumber,
    diceValue: null,
    remainingSteps: 0,
    indicUsedThisTurn: false,
    activeIndicCard: null,
    activeWitnessId: null,
    pendingDragonToMove: null,
    pendingAccusationDragon: null,
    phase: needsPassScreen ? 'PASS_DEVICE' : 'ROLL_DICE',
  };
}

export function getLegalDragonTargets(
  state: GameState,
  dragon: DragonColor,
): string[] {
  const activePlayerNodes = state.players
    .filter((p) => p.status === 'active')
    .map((p) => p.nodeId);
  return DIAMOND_NODE_IDS.filter((nodeId) =>
    isLegalDragonPlacement(nodeId, dragon, state.dragons, activePlayerNodes),
  );
}

export function getReachableRickshawTargets(state: GameState): string[] {
  const blocked = new Set(Object.values(state.dragons));
  const player = getActivePlayer(state);
  // Rickshaw lets player go to any tile or location, or directly onto a dragon if ready to accuse!
  return Object.keys(BOARD_NODES).filter(
    (id) => id !== player.nodeId && (!blocked.has(id) || player.clues.length >= 2),
  );
}

export function getShortestDistanceHint(
  fromId: string,
  toId: string,
  dragons: Record<DragonColor, string>,
): number {
  const path = findShortestPath(fromId, toId, dragons);
  return path ? path.length - 1 : 99;
}
