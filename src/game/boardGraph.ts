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

  // 4 Pousse-Pousse crossroads
  addNode({ id: 'pp_nw', type: 'rickshaw', label: 'Pousse-Pousse N.O.', x: -7.2, z: -7.2 });
  addNode({ id: 'pp_ne', type: 'rickshaw', label: 'Pousse-Pousse N.E.', x: 7.2, z: -7.2 });
  addNode({ id: 'pp_se', type: 'rickshaw', label: 'Pousse-Pousse S.E.', x: 7.2, z: 7.2 });
  addNode({ id: 'pp_sw', type: 'rickshaw', label: 'Pousse-Pousse S.O.', x: -7.2, z: 7.2 });

  // 8 Witness Locations (Corners + Top/Bottom edges + Inset Left/Right Bijouterie & Salon de Beauté)
  addNode({ id: 'palais_jade', type: 'location', locationId: 'palais_jade', label: 'Palais de Jade', x: -15.4, z: -15.4 });
  addNode({ id: 'laverie', type: 'location', locationId: 'laverie', label: 'Laverie', x: 0, z: -16.0 });
  addNode({ id: 'marche', type: 'location', locationId: 'marche', label: 'Marché', x: 15.4, z: -15.4 });
  addNode({ id: 'salon_beaute', type: 'location', locationId: 'salon_beaute', label: 'Salon de Beauté', x: 11.8, z: 0 });
  addNode({ id: 'port', type: 'location', locationId: 'port', label: 'Port', x: 15.4, z: 15.4 });
  addNode({ id: 'restaurant', type: 'location', locationId: 'restaurant', label: 'Restaurant', x: 0, z: 16.0 });
  addNode({ id: 'temple', type: 'location', locationId: 'temple', label: 'Temple', x: -15.4, z: 15.4 });
  addNode({ id: 'bijouterie', type: 'location', locationId: 'bijouterie', label: 'Bijouterie', x: -11.8, z: 0 });

  // 4 Diagonal spokes (Center -> Pousse-Pousse -> Dragon Diamond -> Corner Location)
  const corners: Array<{
    pp: string;
    loc: LocationId;
    dragNode: string;
    sx: number;
    sz: number;
  }> = [
    { pp: 'pp_nw', loc: 'palais_jade', dragNode: 'd_palais', sx: -1, sz: -1 },
    { pp: 'pp_ne', loc: 'marche', dragNode: 'd_marche', sx: 1, sz: -1 },
    { pp: 'pp_se', loc: 'port', dragNode: 'd_port', sx: 1, sz: 1 },
    { pp: 'pp_sw', loc: 'temple', dragNode: 'd_temple', sx: -1, sz: 1 },
  ];

  for (const c of corners) {
    const s1 = `diag_${c.pp}_1`;
    const s2 = `diag_${c.pp}_2`;
    const s3 = `diag_${c.pp}_3`;
    const s4 = `diag_${c.pp}_4`;

    addNode({ id: s1, type: 'street', x: c.sx * 2.5, z: c.sz * 2.5 });
    addNode({ id: s2, type: 'diamond', x: c.sx * 4.8, z: c.sz * 4.8 });
    addNode({ id: s3, type: 'street', x: c.sx * 9.3, z: c.sz * 9.3 });
    addNode({ id: s4, type: 'street', x: c.sx * 11.3, z: c.sz * 11.3 });
    addNode({ id: c.dragNode, type: 'diamond', x: c.sx * 13.3, z: c.sz * 13.3 });

    connect('center', s1);
    connect(s1, s2);
    connect(s2, c.pp);
    connect(c.pp, s3);
    connect(s3, s4);
    connect(s4, c.dragNode);
    connect(c.dragNode, c.loc);
  }

  // 4 Inner curved boulevards: pp_nw -> laverie -> pp_ne -> salon_beaute -> pp_se -> restaurant -> pp_sw -> bijouterie -> pp_nw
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
        { x: -5.2, z: -10.8 },
        { x: -2.8, z: -13.6, diamond: true },
        { x: 2.8, z: -13.6, diamond: true },
        { x: 5.2, z: -10.8 },
      ],
    },
    {
      from: 'pp_ne',
      mid: 'salon_beaute',
      to: 'pp_se',
      pts: [
        { x: 9.2, z: -4.8 },
        { x: 11.2, z: -2.5, diamond: true },
        { x: 11.2, z: 2.5, diamond: true },
        { x: 9.2, z: 4.8 },
      ],
    },
    {
      from: 'pp_se',
      mid: 'restaurant',
      to: 'pp_sw',
      pts: [
        { x: 5.2, z: 10.8 },
        { x: 2.8, z: 13.6, diamond: true },
        { x: -2.8, z: 13.6, diamond: true },
        { x: -5.2, z: 10.8 },
      ],
    },
    {
      from: 'pp_sw',
      mid: 'bijouterie',
      to: 'pp_nw',
      pts: [
        { x: -9.2, z: 4.8 },
        { x: -11.2, z: 2.5, diamond: true },
        { x: -11.2, z: -2.5, diamond: true },
        { x: -9.2, z: -4.8 },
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

  // Outer perimeter ring:
  // Top: Palais de Jade -> Laverie -> Marché
  // Right: Marché -> passes BEHIND Salon de Beauté along outer margin -> Port
  // Bottom: Port -> Restaurant -> Temple
  // Left: Temple -> passes BEHIND Bijouterie along outer margin -> Palais de Jade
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
    { x: -11.4, z: -17.0 },
    { x: -7.6, z: -17.3, diamond: true },
    { x: -3.8, z: -16.9 },
  ]);
  addOuterChain('laverie', 'marche', 'out_tr', [
    { x: 3.8, z: -16.9 },
    { x: 7.6, z: -17.3, diamond: true },
    { x: 11.4, z: -17.0 },
  ]);

  // Right outer avenue passing BEHIND Salon de Beauté (Marché -> Port)
  addOuterChain('marche', 'port', 'out_right', [
    { x: 17.5, z: -10.8 },
    { x: 18.0, z: -5.4 },
    { x: 18.2, z: 0, diamond: true },
    { x: 18.0, z: 5.4 },
    { x: 17.5, z: 10.8 },
  ]);

  // Bottom edge (Port -> Restaurant -> Temple)
  addOuterChain('port', 'restaurant', 'out_br', [
    { x: 11.4, z: 17.0 },
    { x: 7.6, z: 17.3, diamond: true },
    { x: 3.8, z: 16.9 },
  ]);
  addOuterChain('restaurant', 'temple', 'out_bl', [
    { x: -3.8, z: 16.9 },
    { x: -7.6, z: 17.3, diamond: true },
    { x: -11.4, z: 17.0 },
  ]);

  // Left outer avenue passing BEHIND Bijouterie (Temple -> Palais de Jade)
  addOuterChain('temple', 'palais_jade', 'out_left', [
    { x: -17.5, z: 10.8 },
    { x: -18.0, z: 5.4 },
    { x: -18.2, z: 0, diamond: true },
    { x: -18.0, z: -5.4 },
    { x: -17.5, z: -10.8 },
  ]);

  return nodes;
}

export const BOARD_NODES: Record<string, BoardNode> = buildBoardNodes();

export const ALL_NODE_IDS = Object.keys(BOARD_NODES);

export const DIAMOND_NODE_IDS = ALL_NODE_IDS.filter(
  (id) => BOARD_NODES[id].type === 'diamond',
);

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
