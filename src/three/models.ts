import * as THREE from 'three';
import { BOARD_NODES } from '../game/boardGraph.ts';
import { DRAGON_INFO, WITNESSES } from '../game/constants.ts';
import { DragonColor, LocationId } from '../game/types.ts';
import { addInkOutline, createToonMaterial } from './celMaterials.ts';

/**
 * Generates a high-res procedural board surface texture inspired by the classic MB layout,
 * modernized for twilight Peking with warm parchment avenues, canal water, and center medallion.
 */
export function createBoardSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const toPx = (x: number, z: number) => ({
    px: ((x + 21) / 42) * size,
    py: ((z + 21) / 42) * size,
  });

  // Base warm twilight courtyard ground
  const bgGrad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    120,
    size / 2,
    size / 2,
    size * 0.72,
  );
  bgGrad.addColorStop(0, '#D9C296');
  bgGrad.addColorStop(0.65, '#C4A878');
  bgGrad.addColorStop(1, '#8E734E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle tile grid / cobblestone texture
  ctx.strokeStyle = 'rgba(42, 31, 20, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < size; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Winding Canal running near Bijouterie -> Temple -> Restaurant -> Port -> Salon de Beauté (like original MB board!)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(size * 0.04, size * 0.62);
  ctx.bezierCurveTo(
    size * 0.22,
    size * 0.78,
    size * 0.45,
    size * 0.85,
    size * 0.62,
    size * 0.84,
  );
  ctx.bezierCurveTo(
    size * 0.8,
    size * 0.82,
    size * 0.91,
    size * 0.68,
    size * 0.96,
    size * 0.56,
  );
  ctx.lineWidth = 115;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1D4E7B';
  ctx.stroke();

  ctx.lineWidth = 80;
  ctx.strokeStyle = '#2B6CA3';
  ctx.stroke();

  // Water shimmer lines
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
  ctx.setLineDash([28, 36]);
  ctx.stroke();
  ctx.restore();

  // Draw streets along every edge of BOARD_NODES
  const drawnEdges = new Set<string>();
  ctx.save();
  ctx.lineCap = 'round';
  Object.values(BOARD_NODES).forEach((node) => {
    const p1 = toPx(node.x, node.z);
    node.neighbors.forEach((nId) => {
      const key = [node.id, nId].sort().join('--');
      if (drawnEdges.has(key)) return;
      drawnEdges.add(key);
      const other = BOARD_NODES[nId];
      const p2 = toPx(other.x, other.z);

      // Dark ink border
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.strokeStyle = '#8F211B';
      ctx.lineWidth = 92;
      ctx.stroke();

      // Warm parchment avenue
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.strokeStyle = '#F3E7CC';
      ctx.lineWidth = 76;
      ctx.stroke();
    });
  });
  ctx.restore();

  // Draw central medallion inspired by MB box/board
  const c = toPx(0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.arc(c.px, c.py, 130, 0, Math.PI * 2);
  ctx.fillStyle = '#1B3B8B';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#EAB308';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c.px, c.py, 82, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D93829';
  ctx.stroke();

  ctx.fillStyle = '#B91C1C';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PÉKIN', c.px, c.py);
  ctx.restore();

  // Outer crimson lacquer frame
  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 6;
  ctx.strokeRect(32, 32, size - 64, size - 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a composite 3D cel-shaded Chinese building for each of the 8 witness locations.
 * Each building has 6-9 distinct sub-parts (plinth, columns, warm lantern-lit walls, double curved roof, ridge finial, sign).
 */
export function buildWitnessBuildingMesh(locationId: LocationId): THREE.Group {
  const info = WITNESSES[locationId];
  const group = new THREE.Group();
  group.name = `building_${locationId}`;

  const roofMat = createToonMaterial(info.roofColor);
  const trimMat = createToonMaterial(info.trimColor);
  const wallMat = createToonMaterial(0xf3e8d2);
  const woodMat = createToonMaterial(0x7c2d12);
  const stoneMat = createToonMaterial(0x64748b);
  const windowGlowMat = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
  });

  // 1. Stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.35, 3.5), stoneMat);
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  addInkOutline(plinth, 1.03);
  group.add(plinth);

  const isOctagon = locationId === 'temple' || locationId === 'palais_jade';

  // 2. Main pavilion body
  const bodyGeo = isOctagon
    ? new THREE.CylinderGeometry(1.25, 1.35, 1.7, 8)
    : new THREE.BoxGeometry(2.6, 1.65, 2.3);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 1.15;
  body.castShadow = true;
  body.receiveShadow = true;
  addInkOutline(body, 1.04);
  group.add(body);

  // 3. Red/wood corner columns
  const colPositions: Array<[number, number]> = [
    [-1.25, -1.1],
    [1.25, -1.1],
    [-1.25, 1.1],
    [1.25, 1.1],
  ];
  colPositions.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 1.75, 8),
      woodMat,
    );
    col.position.set(cx, 1.2, cz);
    col.castShadow = true;
    group.add(col);
  });

  // 4. Glowing lantern-lit doorway / lattice windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.15), windowGlowMat);
  door.position.set(0, 0.9, isOctagon ? 1.26 : 1.16);
  group.add(door);

  const sideWinL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.9), windowGlowMat);
  sideWinL.position.set(isOctagon ? -1.24 : -1.32, 1.25, 0);
  group.add(sideWinL);

  const sideWinR = sideWinL.clone();
  sideWinR.position.x = isOctagon ? 1.24 : 1.32;
  group.add(sideWinR);

  // 5. Lower curved roof tier
  const roof1Geo = isOctagon
    ? new THREE.ConeGeometry(2.3, 0.9, 8)
    : new THREE.ConeGeometry(2.45, 0.95, 4);
  const roof1 = new THREE.Mesh(roof1Geo, roofMat);
  roof1.position.y = 2.4;
  if (!isOctagon) roof1.rotation.y = Math.PI / 4;
  roof1.castShadow = true;
  addInkOutline(roof1, 1.045);
  group.add(roof1);

  // 6. Upper pagoda roof tier
  const roof2Geo = isOctagon
    ? new THREE.ConeGeometry(1.55, 0.85, 8)
    : new THREE.ConeGeometry(1.5, 0.75, 4);
  const roof2 = new THREE.Mesh(roof2Geo, roofMat);
  roof2.position.y = 3.05;
  if (!isOctagon) roof2.rotation.y = Math.PI / 4;
  roof2.castShadow = true;
  addInkOutline(roof2, 1.05);
  group.add(roof2);

  // 7. Golden imperial finial spire
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), trimMat);
  finial.position.y = 3.55;
  addInkOutline(finial, 1.1);
  group.add(finial);

  // 8. Two hanging glowing street lanterns at entrance
  const lanternMat = createToonMaterial(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
  });
  [-0.9, 0.9].forEach((lx) => {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), lanternMat);
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(lx, 1.75, 1.48);
    group.add(lantern);
  });

  // 9. Stylized location nameplate plaque floating softly above roof
  const labelTex = createLabelTexture(info.locationName, info.witnessName, info.roofColor);
  const signMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true });
  const sprite = new THREE.Sprite(signMat);
  sprite.position.set(0, 4.45, 0);
  sprite.scale.set(4.1, 1.15, 1);
  group.add(sprite);

  return group;
}

function createLabelTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  // Dark lacquer plaque with gold border
  ctx.fillStyle = 'rgba(18, 22, 36, 0.92)';
  roundRect(ctx, 8, 8, 496, 128, 18);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#EAB308';
  roundRect(ctx, 8, 8, 496, 128, 18);
  ctx.stroke();

  // Accent bar
  ctx.fillStyle = accentHex;
  roundRect(ctx, 22, 24, 14, 96, 7);
  ctx.fill();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 54, 54);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 54, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Builds an articulated cel-shaded Chinese Festival Dragon mesh group (8+ parts).
 */
export function buildChineseDragonMesh(color: DragonColor): THREE.Group {
  const info = DRAGON_INFO[color];
  const group = new THREE.Group();
  group.name = `dragon_${color}`;

  const bodyMat = createToonMaterial(info.hex, {
    emissive: info.hex,
    emissiveIntensity: 0.18,
  });
  const bellyMat = createToonMaterial(0xfef08a);
  const hornMat = createToonMaterial(0xfacc15);
  const eyeMat = createToonMaterial(0xffffff, {
    emissive: 0xfef08a,
    emissiveIntensity: 0.85,
  });

  // 1. Stone / Lacquer festival disc base (like the MB dragon discs!)
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.95, 0.16, 20),
    createToonMaterial(0x1e293b),
  );
  disc.position.y = 0.08;
  disc.receiveShadow = true;
  disc.castShadow = true;
  addInkOutline(disc, 1.04);
  group.add(disc);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.06, 8, 24),
    hornMat,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.17;
  group.add(ring);

  // 2. Sinuous S-curve body segments (animated via userData.segments)
  const segments: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const radius = 0.34 - i * 0.035;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 12), bodyMat);
    seg.position.set(
      Math.sin(i * 0.8) * 0.24,
      0.42 + i * 0.24,
      (i - 2.5) * -0.18,
    );
    seg.castShadow = true;
    addInkOutline(seg, 1.07);
    group.add(seg);
    segments.push(seg);

    // Dorsal fin crest
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), hornMat);
    fin.position.set(0, radius + 0.06, 0);
    seg.add(fin);
  }
  group.userData.segments = segments;

  // 3. Sculpted Dragon Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.82, 0.32);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.68), bodyMat);
  snout.castShadow = true;
  addInkOutline(snout, 1.06);
  headGroup.add(snout);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.56), bellyMat);
  jaw.position.set(0, -0.22, 0.04);
  addInkOutline(jaw, 1.06);
  headGroup.add(jaw);

  // Horns
  [-0.18, 0.18].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), hornMat);
    horn.position.set(hx, 0.34, -0.12);
    horn.rotation.x = -0.35;
    horn.rotation.z = hx > 0 ? -0.22 : 0.22;
    addInkOutline(horn, 1.08);
    headGroup.add(horn);

    // Glowing eyes
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    eye.position.set(hx * 1.35, 0.12, 0.24);
    headGroup.add(eye);
  });

  group.add(headGroup);
  group.userData.head = headGroup;

  return group;
}

/**
 * Builds an animated 3D cel-shaded Rickshaw (Pousse-Pousse) pawn with spinning wheels,
 * bamboo canopy, warm side lantern, and conical-hatted detective figure.
 */
export function buildRickshawPawnMesh(
  colorHex: string,
  accentHex: string,
): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = createToonMaterial(colorHex);
  const trimMat = createToonMaterial(accentHex);
  const darkMat = createToonMaterial(0x1e293b);
  const woodMat = createToonMaterial(0x78350f);
  const hatMat = createToonMaterial(0xfde047);
  const skinMat = createToonMaterial(0xf3c79d);
  const lanternMat = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  // 1. Two spoked wheels (kept in userData.wheels so they spin during movement!)
  const wheels: THREE.Mesh[] = [];
  [-0.46, 0.46].forEach((wx) => {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 8, 16),
      darkMat,
    );
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.3, -0.05);
    wheel.castShadow = true;
    addInkOutline(wheel, 1.08);
    group.add(wheel);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8),
      trimMat,
    );
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    wheels.push(wheel);
  });
  group.userData.wheels = wheels;

  // 2. Rickshaw carriage cabin
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.65), bodyMat);
  seat.position.set(0, 0.44, -0.08);
  seat.castShadow = true;
  addInkOutline(seat, 1.05);
  group.add(seat);

  // 3. Curved hood canopy
  const hood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.76, 12, 1, false, 0, Math.PI),
    bodyMat,
  );
  hood.rotation.z = Math.PI / 2;
  hood.rotation.y = Math.PI / 2;
  hood.position.set(0, 0.85, -0.2);
  hood.castShadow = true;
  addInkOutline(hood, 1.045);
  group.add(hood);

  // 4. Pulling shafts extending forward (+Z)
  [-0.24, 0.24].forEach((sx) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6),
      woodMat,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(sx, 0.32, 0.46);
    group.add(shaft);
  });

  // 5. Detective passenger inside carriage + conical bamboo hat!
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.42, 10),
    trimMat,
  );
  torso.position.set(0, 0.74, -0.02);
  addInkOutline(torso, 1.06);
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
  head.position.set(0, 1.04, 0.02);
  addInkOutline(head, 1.07);
  group.add(head);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 12), hatMat);
  hat.position.set(0, 1.18, 0.02);
  hat.castShadow = true;
  addInkOutline(hat, 1.06);
  group.add(hat);

  // 6. Front warm brass lantern
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lanternMat);
  lantern.position.set(0.32, 0.62, 0.25);
  group.add(lantern);

  return group;
}

/**
 * Builds a small cel-shaded neighborhood courtyard house to fill Peking's blocks cleanly.
 */
export function buildMiniCityHouses(): THREE.Group {
  const group = new THREE.Group();
  const wallMat = createToonMaterial(0xe7d9be);
  const roofColors = [0x9a3412, 0x475569, 0x78350f, 0x1e3a8a, 0x166534];
  const roofMats = roofColors.map((c) => createToonMaterial(c));

  const spots: Array<[number, number, number]> = [
    [-2.8, 3.0, 0.2],
    [3.1, -2.9, -0.3],
    [-3.3, -2.5, 0.5],
    [2.6, 3.4, -0.4],
    [-8.5, -1.8, 0.1],
    [8.7, 1.6, -0.2],
    [1.8, -8.8, 0.3],
    [-1.9, 8.8, -0.15],
    [-10.2, 10.1, 0.6],
    [10.2, -10.1, -0.5],
    [-11.8, -6.5, 0.2],
    [11.8, 6.5, -0.3],
  ];

  spots.forEach(([x, z, rot], idx) => {
    const house = new THREE.Group();
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.9), wallMat);
    w.position.y = 0.375;
    w.castShadow = true;
    w.receiveShadow = true;
    addInkOutline(w, 1.04);
    house.add(w);

    const r = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 0.55, 4),
      roofMats[idx % roofMats.length],
    );
    r.position.y = 0.98;
    r.rotation.y = Math.PI / 4;
    r.castShadow = true;
    addInkOutline(r, 1.05);
    house.add(r);

    house.position.set(x, 0, z);
    house.rotation.y = rot;
    group.add(house);
  });

  return group;
}
