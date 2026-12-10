import { BoardNode, DragonColor, LocationId } from './types.ts';

function buildBoardNodes(): Record<string, BoardNode> {
  const nodes: Record<string, BoardNode> = {};

  const addNode = (node: Omit<BoardNode, 'neighbors'>) => {
    nodes[node.id] = { ...node, neighbors: [] };
  };

  const connect = (a: string, b: string) => {
    if (!nodes[a] || !nodes[b]) {
      throw new Error(`Invalid board edge ${a} <-> ${b}`);
    }
    if (!nodes[a].neighbors.includes(b)) nodes[a].neighbors.push(b);
    if (!nodes[b].neighbors.includes(a)) nodes[b].neighbors.push(a);
  };

  // Center Hub
  addNode({ id: 'center', type: 'center', label: 'Place Centrale', x: 0, z: 0 });

  // 4 Pousse-Pousse crossroads (gently organic asymmetric placement like the classic board)
  addNode({ id: 'pp_nw', type: 'rickshaw', label: 'Pousse-Pousse N.O.', x: -7.1, z: -7.4 });
  addNode({ id: 'pp_ne', type: 'rickshaw', label: 'Pousse-Pousse N.E.', x: 7.4, z: -7.0 });
  addNode({ id: 'pp_se', type: 'rickshaw', label: 'Pousse-Pousse S.E.', x: 7.0, z: 7.4 });
  addNode({ id: 'pp_sw', type: 'rickshaw', label: 'Pousse-Pousse S.O.', x: -7.4, z: 7.0 });

  // 8 Witness Locations (Corners + Top/Bottom edges + Inset Left/Right Bijouterie & Salon de Beauté)
  addNode({ id: 'palais_jade', type: 'location', locationId: 'palais_jade', label: 'Palais de Jade', x: -15.4, z: -15.4 });
  addNode({ id: 'laverie', type: 'location', locationId: 'laverie', label: 'Laverie', x: 0, z: -16.0 });
  addNode({ id: 'marche', type: 'location', locationId: 'marche', label: 'Marché', x: 15.4, z: -15.4 });
  addNode({ id: 'salon_beaute', type: 'location', locationId: 'salon_beaute', label: 'Salon de Beauté', x: 11.8, z: 0 });
  addNode({ id: 'port', type: 'location', locationId: 'port', label: 'Port', x: 15.4, z: 15.4 });
  addNode({ id: 'restaurant', type: 'location', locationId: 'restaurant', label: 'Restaurant', x: 0, z: 16.0 });
  addNode({ id: 'temple', type: 'location', locationId: 'temple', label: 'Temple', x: -15.4, z: 15.4 });
  addNode({ id: 'bijouterie', type: 'location', locationId: 'bijouterie', label: 'Bijouterie', x: -11.8, z: 0 });

  // 4 Sinuous Diagonal Spokes (gentle S-curves so alleys feel hand-drawn)
  const corners: Array<{
    pp: string;
    loc: LocationId;
    dragNode: string;
    pts: Array<{ x: number; z: number }>;
  }> = [
    {
      pp: 'pp_nw',
      loc: 'palais_jade',
      dragNode: 'd_palais',
      pts: [
        { x: -2.2, z: -2.9 },
        { x: -5.1, z: -4.5 },
        { x: -8.9, z: -9.8 },
        { x: -11.7, z: -10.9 },
        { x: -13.1, z: -13.7 },
      ],
    },
    {
      pp: 'pp_ne',
      loc: 'marche',
      dragNode: 'd_marche',
      pts: [
        { x: 2.9, z: -2.2 },
        { x: 4.5, z: -5.1 },
        { x: 9.8, z: -8.9 },
        { x: 10.9, z: -11.7 },
        { x: 13.7, z: -13.1 },
      ],
    },
    {
      pp: 'pp_se',
      loc: 'port',
      dragNode: 'd_port',
      pts: [
        { x: 2.2, z: 2.9 },
        { x: 5.1, z: 4.5 },
        { x: 8.9, z: 9.8 },
        { x: 11.7, z: 10.9 },
        { x: 13.1, z: 13.7 },
      ],
    },
    {
      pp: 'pp_sw',
      loc: 'temple',
      dragNode: 'd_temple',
      pts: [
        { x: -2.9, z: 2.2 },
        { x: -4.5, z: 5.1 },
        { x: -9.8, z: 8.9 },
        { x: -10.9, z: 11.7 },
        { x: -13.7, z: 13.1 },
      ],
    },
  ];

  for (const c of corners) {
    const s1 = `diag_${c.pp}_1`;
    const s2 = `diag_${c.pp}_2`;
    const s3 = `diag_${c.pp}_3`;
    const s4 = `diag_${c.pp}_4`;

    addNode({ id: s1, type: 'street', x: c.pts[0].x, z: c.pts[0].z });
    addNode({ id: s2, type: 'diamond', x: c.pts[1].x, z: c.pts[1].z });
    addNode({ id: s3, type: 'street', x: c.pts[2].x, z: c.pts[2].z });
    addNode({ id: s4, type: 'street', x: c.pts[3].x, z: c.pts[3].z });
    addNode({ id: c.dragNode, type: 'diamond', x: c.pts[4].x, z: c.pts[4].z });

    connect('center', s1);
    connect(s1, s2);
    connect(s2, c.pp);
    connect(c.pp, s3);
    connect(s3, s4);
    connect(s4, c.dragNode);
    connect(c.dragNode, c.loc);
  }

  // 4 Inner sinuous curved boulevards
  const innerSegments: Array<{
    from: string;
    mid: LocationId;
    to: string;
    pts: Array<{ x: number; z: number; diamond?: boolean }>;
  }> = [
    {
      from: 'pp_nw',
      mid: 'laverie',
      to: 'pp_ne',
      pts: [
        { x: -5.4, z: -11.4 },
        { x: -2.9, z: -13.1, diamond: true },
        { x: 2.6, z: -14.1, diamond: true },
        { x: 5.7, z: -10.4 },
      ],
    },
    {
      from: 'pp_ne',
      mid: 'salon_beaute',
      to: 'pp_se',
      pts: [
        { x: 9.8, z: -5.1 },
        { x: 10.9, z: -2.4, diamond: true },
        { x: 11.7, z: 2.7, diamond: true },
        { x: 8.8, z: 5.3 },
      ],
    },
    {
      from: 'pp_se',
      mid: 'restaurant',
      to: 'pp_sw',
      pts: [
        { x: 5.4, z: 11.4 },
        { x: 2.9, z: 13.1, diamond: true },
        { x: -2.6, z: 14.1, diamond: true },
        { x: -5.7, z: 10.4 },
      ],
    },
    {
      from: 'pp_sw',
      mid: 'bijouterie',
      to: 'pp_nw',
      pts: [
        { x: -9.8, z: 5.1 },
        { x: -10.9, z: 2.4, diamond: true },
        { x: -11.7, z: -2.7, diamond: true },
        { x: -8.8, z: -5.3 },
      ],
    },
  ];

  innerSegments.forEach((seg, idx) => {
    const n1 = `in_${idx}_1`;
    const n2 = `in_${idx}_2`;
    const n3 = `in_${idx}_3`;
    const n4 = `in_${idx}_4`;
    addNode({ id: n1, type: seg.pts[0].diamond ? 'diamond' : 'street', x: seg.pts[0].x, z: seg.pts[0].z });
    addNode({ id: n2, type: seg.pts[1].diamond ? 'diamond' : 'street', x: seg.pts[1].x, z: seg.pts[1].z });
    addNode({ id: n3, type: seg.pts[2].diamond ? 'diamond' : 'street', x: seg.pts[2].x, z: seg.pts[2].z });
    addNode({ id: n4, type: seg.pts[3].diamond ? 'diamond' : 'street', x: seg.pts[3].x, z: seg.pts[3].z });

    connect(seg.from, n1);
    connect(n1, n2);
    connect(n2, seg.mid);
    connect(seg.mid, n3);
    connect(n3, n4);
    connect(n4, seg.to);
  });

  // Outer sinuous perimeter ring (passing behind Salon de Beauté & Bijouterie)
  const addOuterChain = (
    fromId: string,
    toId: string,
    prefix: string,
    coords: Array<{ x: number; z: number; diamond?: boolean }>,
  ) => {
    let prev = fromId;
    coords.forEach((pt, idx) => {
      const id = `${prefix}_${idx + 1}`;
      addNode({
        id,
        type: pt.diamond ? 'diamond' : 'street',
        x: pt.x,
        z: pt.z,
      });
      connect(prev, id);
      prev = id;
    });
    connect(prev, toId);
  };

  // Top edge (Palais de Jade -> Laverie -> Marché)
  addOuterChain('palais_jade', 'laverie', 'out_tl', [
    { x: -11.4, z: -17.3 },
    { x: -7.5, z: -18.0, diamond: true },
    { x: -3.7, z: -16.7 },
  ]);
  addOuterChain('laverie', 'marche', 'out_tr', [
    { x: 3.9, z: -16.8 },
    { x: 7.8, z: -17.9, diamond: true },
    { x: 11.6, z: -17.1 },
  ]);

  // Right outer sinuous avenue passing BEHIND Salon de Beauté (Marché -> Port)
  addOuterChain('marche', 'port', 'out_right', [
    { x: 17.7, z: -10.8 },
    { x: 18.4, z: -5.3 },
    { x: 17.4, z: 0, diamond: true },
    { x: 18.4, z: 5.5 },
    { x: 17.6, z: 10.9 },
  ]);

  // Bottom edge (Port -> Restaurant -> Temple)
  addOuterChain('port', 'restaurant', 'out_br', [
    { x: 11.4, z: 17.3 },
    { x: 7.5, z: 18.0, diamond: true },
    { x: 3.7, z: 16.7 },
  ]);
  addOuterChain('restaurant', 'temple', 'out_bl', [
    { x: -3.9, z: 16.8 },
    { x: -7.8, z: 17.9, diamond: true },
    { x: -11.6, z: 17.1 },
  ]);

  // Left outer sinuous avenue passing BEHIND Bijouterie (Temple -> Palais de Jade)
  addOuterChain('temple', 'palais_jade', 'out_left', [
    { x: -17.7, z: 10.8 },
    { x: -18.4, z: 5.3 },
    { x: -17.4, z: 0, diamond: true },
    { x: -18.4, z: -5.5 },
    { x: -17.6, z: -10.9 },
  ]);

  return nodes;
}

export const BOARD_NODES: Record<string, BoardNode> = buildBoardNodes();

export const ALL_NODE_IDS = Object.keys(BOARD_NODES);

export const DIAMOND_NODE_IDS = ALL_NODE_IDS.filter(
  (id) => BOARD_NODES[id].type === 'diamond',
);

/**
 * Continuous ordered street chains used by the renderer to draw smooth, hand-crafted
 * sinuous avenues and crossroads rather than segmented straight sticks.
 */
export const ROAD_SPLINES: string[][] = [
  // NW <-> SE diagonal boulevard across Place Centrale
  [
    'palais_jade',
    'd_palais',
    'diag_pp_nw_4',
    'diag_pp_nw_3',
    'pp_nw',
    'diag_pp_nw_2',
    'diag_pp_nw_1',
    'center',
    'diag_pp_se_1',
    'diag_pp_se_2',
    'pp_se',
    'diag_pp_se_3',
    'diag_pp_se_4',
    'd_port',
    'port',
  ],
  // NE <-> SW diagonal boulevard across Place Centrale
  [
    'marche',
    'd_marche',
    'diag_pp_ne_4',
    'diag_pp_ne_3',
    'pp_ne',
    'diag_pp_ne_2',
    'diag_pp_ne_1',
    'center',
    'diag_pp_sw_1',
    'diag_pp_sw_2',
    'pp_sw',
    'diag_pp_sw_3',
    'diag_pp_sw_4',
    'd_temple',
    'temple',
  ],
  // Inner Peking ring connecting the 4 Pousse-Pousse hubs and inner landmarks
  [
    'pp_nw',
    'in_0_1',
    'in_0_2',
    'laverie',
    'in_0_3',
    'in_0_4',
    'pp_ne',
    'in_1_1',
    'in_1_2',
    'salon_beaute',
    'in_1_3',
    'in_1_4',
    'pp_se',
    'in_2_1',
    'in_2_2',
    'restaurant',
    'in_2_3',
    'in_2_4',
    'pp_sw',
    'in_3_1',
    'in_3_2',
    'bijouterie',
    'in_3_3',
    'in_3_4',
    'pp_nw',
  ],
  // Outer Peking avenue ring
  [
    'palais_jade',
    'out_tl_1',
    'out_tl_2',
    'out_tl_3',
    'laverie',
    'out_tr_1',
    'out_tr_2',
    'out_tr_3',
    'marche',
    'out_right_1',
    'out_right_2',
    'out_right_3',
    'out_right_4',
    'out_right_5',
    'port',
    'out_br_1',
    'out_br_2',
    'out_br_3',
    'restaurant',
    'out_bl_1',
    'out_bl_2',
    'out_bl_3',
    'temple',
    'out_left_1',
    'out_left_2',
    'out_left_3',
    'out_left_4',
    'out_left_5',
    'palais_jade',
  ],
];

export function getDragonAtNode(
  nodeId: string,
  dragons: Record<DragonColor, string>,
): DragonColor | null {
  for (const [color, dNodeId] of Object.entries(dragons) as Array<[DragonColor, string]>) {
    if (dNodeId === nodeId) return color;
  }
  return null;
}

/**
 * Valid next steps from currentNodeId while respecting:
 * - No backtracking to previousNodeId in the same turn (unless completely cornered)
 * - Cannot pass *through* a Dragon, EXCEPT if the player wants to step onto a Dragon to make an Accusation!
 */
export function getStepOptions(
  currentNodeId: string,
  previousNodeId: string | null,
  dragons: Record<DragonColor, string>,
): { openNeighbors: string[]; dragonNeighbors: Array<{ nodeId: string; dragon: DragonColor }> } {
  const node = BOARD_NODES[currentNodeId];
  if (!node) return { openNeighbors: [], dragonNeighbors: [] };

  const openNeighbors: string[] = [];
  const dragonNeighbors: Array<{ nodeId: string; dragon: DragonColor }> = [];

  for (const neighborId of node.neighbors) {
    const dragon = getDragonAtNode(neighborId, dragons);
    if (dragon) {
      dragonNeighbors.push({ nodeId: neighborId, dragon });
    } else if (neighborId !== previousNodeId) {
      openNeighbors.push(neighborId);
    }
  }

  // Fallback if completely cornered by dragons and backtracking rule
  if (openNeighbors.length === 0 && previousNodeId && node.neighbors.includes(previousNodeId)) {
    if (!getDragonAtNode(previousNodeId, dragons)) {
      openNeighbors.push(previousNodeId);
    }
  }

  return { openNeighbors, dragonNeighbors };
}

export interface ReachableTarget {
  nodeId: string;
  /** Path EXCLUDING startId, INCLUDING target nodeId */
  path: string[];
  kind: 'exact' | 'witness' | 'dragon';
  dragon?: DragonColor;
}

/**
 * Computes ALL direct clickable destinations for a die roll `steps` without forcing
 * tedious tile-by-tile stepping:
 * - Any witness location reachable in 1..steps moves (can stop even with spare steps)
 * - Any Dragon reachable in 1..steps moves (can step onto the Dragon to accuse)
 * - Any open street / diamond / rickshaw tile reachable at EXACT `steps` moves
 * Falls back cleanly if a cornered player can't reach `steps` exact moves.
 */
export function getReachableDestinations(
  startId: string,
  previousId: string | null,
  steps: number,
  dragons: Record<DragonColor, string>,
): ReachableTarget[] {
  if (steps <= 0 || !BOARD_NODES[startId]) return [];

  const exactOpen = new Map<string, string[]>();
  const witnesses = new Map<string, string[]>();
  const dragonTargets = new Map<string, { path: string[]; dragon: DragonColor }>();
  const fallbackFarthest = new Map<string, string[]>();
  let maxDepthOpen = 0;

  const walk = (curr: string, prev: string | null, depth: number, path: string[]) => {
    if (depth >= steps) return;

    const { openNeighbors, dragonNeighbors } = getStepOptions(curr, prev, dragons);

    // Adjacent Dragons can be entered directly to formulate an Accusation!
    for (const d of dragonNeighbors) {
      const nextPath = [...path, d.nodeId];
      const existing = dragonTargets.get(d.nodeId);
      if (!existing || nextPath.length < existing.path.length) {
        dragonTargets.set(d.nodeId, { path: nextPath, dragon: d.dragon });
      }
    }

    for (const nextId of openNeighbors) {
      // Prevent looping onto an already-visited node within the same roll
      if (path.includes(nextId) || nextId === startId) continue;

      const nextPath = [...path, nextId];
      const nextDepth = depth + 1;
      const nextNode = BOARD_NODES[nextId];

      if (nextDepth > maxDepthOpen) {
        maxDepthOpen = nextDepth;
        fallbackFarthest.clear();
      }
      if (nextDepth === maxDepthOpen && !fallbackFarthest.has(nextId)) {
        fallbackFarthest.set(nextId, nextPath);
      }

      if (nextNode.type === 'location') {
        const existingW = witnesses.get(nextId);
        if (!existingW || nextPath.length < existingW.length) {
          witnesses.set(nextId, nextPath);
        }
      }

      if (nextDepth === steps) {
        if (nextNode.type !== 'location' && !exactOpen.has(nextId)) {
          exactOpen.set(nextId, nextPath);
        }
      } else {
        walk(nextId, curr, nextDepth, nextPath);
      }
    }
  };

  walk(startId, previousId, 0, []);

  const results: ReachableTarget[] = [];

  witnesses.forEach((path, nodeId) => {
    results.push({ nodeId, path, kind: 'witness' });
  });

  dragonTargets.forEach(({ path, dragon }, nodeId) => {
    results.push({ nodeId, path, kind: 'dragon', dragon });
  });

  exactOpen.forEach((path, nodeId) => {
    results.push({ nodeId, path, kind: 'exact' });
  });

  // Safety fallback if completely boxed in short of `steps`
  if (results.length === 0) {
    fallbackFarthest.forEach((path, nodeId) => {
      results.push({ nodeId, path, kind: 'exact' });
    });
  }

  return results;
}

/**
 * Validates whether moving `dragonToMove` to `targetDiamondNodeId` is legal per MB rules:
 * - Target must be a free diamond node (no other dragon, no player standing on it)
 * - Every active player must still be able to move & reach all 8 witness locations!
 */
export function isLegalDragonPlacement(
  targetDiamondNodeId: string,
  dragonToMove: DragonColor,
  dragons: Record<DragonColor, string>,
  playerNodeIds: string[],
): boolean {
  const targetNode = BOARD_NODES[targetDiamondNodeId];
  if (!targetNode || targetNode.type !== 'diamond') return false;
  if (playerNodeIds.includes(targetDiamondNodeId)) return false;

  for (const [color, nId] of Object.entries(dragons) as Array<[DragonColor, string]>) {
    if (color !== dragonToMove && nId === targetDiamondNodeId) return false;
    if (color === dragonToMove && nId === targetDiamondNodeId) return false;
  }

  const simulatedDragons = { ...dragons, [dragonToMove]: targetDiamondNodeId };
  const blocked = new Set(Object.values(simulatedDragons));

  const requiredLocations: LocationId[] = [
    'palais_jade',
    'laverie',
    'marche',
    'salon_beaute',
    'port',
    'restaurant',
    'temple',
    'bijouterie',
  ];

  // BFS from each active player's position must reach at least 1 neighbor and all 8 witness locations
  for (const startId of playerNodeIds) {
    const visited = new Set<string>([startId]);
    const queue: string[] = [startId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of BOARD_NODES[curr].neighbors) {
        if (!visited.has(next) && !blocked.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    if (visited.size <= 1) return false;
    for (const loc of requiredLocations) {
      if (!visited.has(loc)) return false;
    }
  }

  return true;
}

/**
 * Shortest path (BFS) avoiding dragons for AI bot navigation.
 */
export function findShortestPath(
  startId: string,
  targetId: string,
  dragons: Record<DragonColor, string>,
  allowEndOnDragon = false,
): string[] | null {
  if (startId === targetId) return [startId];
  const blocked = new Set(Object.values(dragons));
  if (allowEndOnDragon) blocked.delete(targetId);

  const visited = new Set<string>([startId]);
  const parent = new Map<string, string>();
  const queue: string[] = [startId];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === targetId) {
      const path: string[] = [];
      let p: string | undefined = targetId;
      while (p) {
        path.unshift(p);
        p = parent.get(p);
      }
      return path;
    }
    for (const next of BOARD_NODES[curr].neighbors) {
      if (!visited.has(next) && !blocked.has(next)) {
        visited.add(next);
        parent.set(next, curr);
        queue.push(next);
      }
    }
  }
  return null;
}
