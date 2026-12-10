import {
  BOARD_NODES,
  findShortestPath,
  getStepOptions,
} from './boardGraph.ts';
import { SUSPECTS } from './constants.ts';
import {
  getActivePlayer,
  getLegalDragonTargets,
  getReachableRickshawTargets,
} from './engine.ts';
import { filterSuspectsByTrait } from './solver.ts';
import { DragonColor, GameState, LocationId, PlayerState } from './types.ts';

function computeAiCandidates(player: PlayerState): number[] {
  const hasSage = player.clues.some((c) => c.kind === 'sage');
  if (!hasSage) {
    // Before visiting Sage, keep track without hard-eliminating potentially lying info unless many clues gathered
    return SUSPECTS.map((s) => s.id);
  }
  let candidates = [...SUSPECTS];
  for (const c of player.clues) {
    if (c.kind === 'citizen' && c.sawCulprit && c.trait && c.traitValue !== undefined) {
      const effectiveVal = player.knownLiars.includes(c.witnessId)
        ? !c.traitValue
        : c.traitValue;
      candidates = filterSuspectsByTrait(candidates, c.trait, effectiveVal);
    }
  }
  return candidates.map((s) => s.id);
}

export function pickAiGoalNode(state: GameState): {
  targetNodeId: string;
  wantAccuseDragon: DragonColor | null;
  candidateSuspectId: number | null;
} {
  const player = getActivePlayer(state);
  const candidates = computeAiCandidates(player);
  const visited = new Set(player.clues.map((c) => c.witnessId));

  // If AI knows the unique culprit AND knows the dragon from Spy -> head straight to that Dragon!
  if (candidates.length === 1 && player.knownDragon) {
    return {
      targetNodeId: state.dragons[player.knownDragon],
      wantAccuseDragon: player.knownDragon,
      candidateSuspectId: candidates[0],
    };
  }

  const citizenLocs: LocationId[] = [
    'palais_jade',
    'laverie',
    'salon_beaute',
    'port',
    'restaurant',
    'bijouterie',
  ];
  const unvisitedCitizens = citizenLocs.filter((loc) => !visited.has(loc));

  // Visit Sage after 3+ citizen clues (or if all citizens visited)
  if (!visited.has('temple') && (visited.size >= 3 || unvisitedCitizens.length === 0)) {
    return { targetNodeId: 'temple', wantAccuseDragon: null, candidateSuspectId: null };
  }

  // Visit Spy once Sage is visited or >= 4 clues
  if (!player.knownDragon && (visited.has('temple') || visited.size >= 4)) {
    return { targetNodeId: 'marche', wantAccuseDragon: null, candidateSuspectId: null };
  }

  // Pick closest unvisited citizen (preferring path through Rickshaws naturally via BFS)
  const pool: string[] =
    unvisitedCitizens.length > 0
      ? unvisitedCitizens
      : !visited.has('temple')
        ? ['temple']
        : ['marche'];

  let bestNode = pool[0];
  let bestLen = Infinity;
  for (const loc of pool) {
    const p = findShortestPath(player.nodeId, loc, state.dragons);
    if (p && p.length < bestLen) {
      bestLen = p.length;
      bestNode = loc;
    }
  }

  return {
    targetNodeId: bestNode,
    wantAccuseDragon: null,
    candidateSuspectId: candidates[0] ?? null,
  };
}

export function pickAiNextStep(state: GameState): {
  type: 'step' | 'accuse_dragon';
  nodeId: string;
} {
  const player = getActivePlayer(state);
  const goal = pickAiGoalNode(state);
  const { openNeighbors, dragonNeighbors } = getStepOptions(
    player.nodeId,
    player.previousNodeId,
    state.dragons,
  );

  // If AI wants to accuse and the target dragon is right next to us: accuse!
  if (goal.wantAccuseDragon) {
    const adjacentDragon = dragonNeighbors.find(
      (d) => d.dragon === goal.wantAccuseDragon,
    );
    if (adjacentDragon) {
      return { type: 'accuse_dragon', nodeId: adjacentDragon.nodeId };
    }
  }

  const path = findShortestPath(
    player.nodeId,
    goal.targetNodeId,
    state.dragons,
    Boolean(goal.wantAccuseDragon),
  );
  if (path && path.length >= 2 && openNeighbors.includes(path[1])) {
    return { type: 'step', nodeId: path[1] };
  }

  // Fallback: pick open neighbor closest to goal
  let best = openNeighbors[0] ?? player.nodeId;
  let bestScore = Infinity;
  for (const n of openNeighbors) {
    const p = findShortestPath(n, goal.targetNodeId, state.dragons);
    const len = p ? p.length : 99;
    if (len < bestScore) {
      bestScore = len;
      best = n;
    }
  }
  return { type: 'step', nodeId: best };
}

export function pickAiLocationArrivalDecision(state: GameState): boolean {
  const player = getActivePlayer(state);
  const loc = state.activeWitnessId;
  if (!loc) return false;
  const alreadyVisited = player.clues.some((c) => c.witnessId === loc);
  // Stop if we haven't interrogated this witness yet!
  return !alreadyVisited;
}

export function pickAiRickshawTarget(state: GameState): string {
  const goal = pickAiGoalNode(state);
  const legal = getReachableRickshawTargets(state);
  if (legal.includes(goal.targetNodeId)) return goal.targetNodeId;
  return legal[0] ?? 'temple';
}

export function pickAiDragonMove(state: GameState): {
  dragon: DragonColor;
  targetNodeId: string;
} {
  const colors: DragonColor[] = ['red', 'green', 'blue', 'gold'];
  for (const c of colors) {
    const legal = getLegalDragonTargets(state, c);
    if (legal.length > 0) {
      // Pick one close to an opponent if possible, otherwise random legal diamond
      const activeOthers = state.players.filter(
        (p, idx) => idx !== state.currentPlayerIndex && p.status === 'active',
      );
      if (activeOthers.length > 0) {
        const opp = activeOthers[0];
        const oppNode = BOARD_NODES[opp.nodeId];
        let bestTarget = legal[0];
        let bestDist = Infinity;
        for (const t of legal) {
          const n = BOARD_NODES[t];
          const d = Math.hypot(n.x - oppNode.x, n.z - oppNode.z);
          if (d < bestDist && d > 1.5) {
            bestDist = d;
            bestTarget = t;
          }
        }
        return { dragon: c, targetNodeId: bestTarget };
      }
      return { dragon: c, targetNodeId: legal[0] };
    }
  }
  return { dragon: 'red', targetNodeId: state.dragons.red };
}

export function pickAiAccusationSuspect(state: GameState): number {
  const player = getActivePlayer(state);
  const candidates = computeAiCandidates(player);
  return candidates[0] ?? SUSPECTS[0].id;
}
