import * as THREE from 'three';
import boardCourtyardUrl from '../assets/images/board_peking_courtyards_1796907500002.jpg';
import boxArtUrl from '../assets/images/box_art_restored_1796894144959.jpg';
import tileRoofUrl from '../assets/images/tile_roof_bd_texture_1796907500852.jpg';
import woodFacadeUrl from '../assets/images/wood_facade_bd_texture_1796907501310.jpg';
import { BOARD_NODES, ROAD_SPLINES } from '../game/boardGraph.ts';
import { DRAGON_INFO, WITNESSES } from '../game/constants.ts';
import { DragonColor, LocationId } from '../game/types.ts';
import { addInkOutline, createToonMaterial } from './celMaterials.ts';

// Shared async BD image loader so textures paint immediately and sharpen once decoded
function loadSharedImage(
  src: string,
  onReady: (img: HTMLImageElement) => void,
): HTMLImageElement {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => onReady(img);
  img.src = src;
  return img;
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
 * Generates a rich 2048x2048 Franco-Belge BD illustrated board surface texture:
 * - Hand-inked Peking courtyard neighborhoods, trees, market stalls & blue canal
 * - Smooth sinuous crimson-outlined ivory street boulevards following ROAD_SPLINES
 * - Red diamond tiles, 4 Pousse-Pousse medallions, central box-art PÉKIN roundel, and Chinese fretwork frame
 */
export function createBoardSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const toPx = (x: number, z: number) => ({
    px: ((x + 21) / 42) * size,
    py: ((z + 21) / 42) * size,
  });

  let bgImgLoaded: HTMLImageElement | null = null;
  let boxArtLoaded: HTMLImageElement | null = null;

  const traceSmoothSpline = (pts: Array<{ px: number; py: number }>) => {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].px, pts[0].py);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].px + pts[i + 1].px) * 0.5;
      const my = (pts[i].py + pts[i + 1].py) * 0.5;
      ctx.quadraticCurveTo(pts[i].px, pts[i].py, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.px, last.py);
  };

  const paintBoard = () => {
    // 1. Warm BD parchment base
    const bgGrad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      140,
      size / 2,
      size / 2,
      size * 0.72,
    );
    bgGrad.addColorStop(0, '#E9D6AE');
    bgGrad.addColorStop(0.65, '#D7BE8D');
    bgGrad.addColorStop(1, '#AE8F5C');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Illustrated BD Peking neighborhoods & canal backdrop
    if (bgImgLoaded) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(bgImgLoaded, 40, 40, size - 80, size - 80);
      ctx.restore();
      ctx.fillStyle = 'rgba(245, 232, 199, 0.14)';
      ctx.fillRect(40, 40, size - 80, size - 80);
    }

    // 3. Sinuous Peking Streets rendered as smooth quadratic splines along ROAD_SPLINES
    const splinePtsList = ROAD_SPLINES.map((chain) =>
      chain.map((id) => toPx(BOARD_NODES[id].x, BOARD_NODES[id].z)),
    );

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer crimson ink casing
    splinePtsList.forEach((pts) => {
      traceSmoothSpline(pts);
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 96;
      ctx.stroke();
    });

    // Warm ivory curved boulevard fill
    splinePtsList.forEach((pts) => {
      traceSmoothSpline(pts);
      ctx.strokeStyle = '#FBF2DC';
      ctx.lineWidth = 80;
      ctx.stroke();
    });

    // Subtle stone step divider ticks halfway between adjacent nodes
    const drawnTicks = new Set<string>();
    Object.values(BOARD_NODES).forEach((node) => {
      const p1 = toPx(node.x, node.z);
      node.neighbors.forEach((nId) => {
        const key = [node.id, nId].sort().join('--');
        if (drawnTicks.has(key)) return;
        drawnTicks.add(key);
        const other = BOARD_NODES[nId];
        const p2 = toPx(other.x, other.z);
        const mx = (p1.px + p2.px) * 0.5;
        const my = (p1.py + p2.py) * 0.5;
        const dx = p2.px - p1.px;
        const dy = p2.py - p1.py;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 34;
        const ny = (dx / len) * 34;
        ctx.beginPath();
        ctx.moveTo(mx - nx, my - ny);
        ctx.lineTo(mx + nx, my + ny);
        ctx.strokeStyle = 'rgba(185, 28, 28, 0.65)';
        ctx.lineWidth = 4;
        ctx.stroke();
      });
    });
    ctx.restore();

    // 5. Draw Node Tiles (Elongated Red Losanges & Illustrated Rickshaw Crossroads)
    Object.values(BOARD_NODES).forEach((node) => {
      const p = toPx(node.x, node.z);
      if (node.type === 'diamond') {
        // Align elongated losange cleanly with the street tangent
        let angle = Math.PI / 4;
        if (node.neighbors.length >= 2) {
          const nA = BOARD_NODES[node.neighbors[0]];
          const nB = BOARD_NODES[node.neighbors[1]];
          if (nA && nB) {
            const pA = toPx(nA.x, nA.z);
            const pB = toPx(nB.x, nB.z);
            angle = Math.atan2(pB.py - pA.py, pB.px - pA.px);
          }
        } else if (node.neighbors.length === 1) {
          const nA = BOARD_NODES[node.neighbors[0]];
          if (nA) {
            const pA = toPx(nA.x, nA.z);
            angle = Math.atan2(pA.py - p.py, pA.px - p.px);
          }
        }

        ctx.save();
        ctx.translate(p.px, p.py);
        ctx.rotate(angle);

        // True elongated diamond (losange) like the classic MB Peking board
        const hw = 28; // along-street half length
        const hh = 15; // cross-street half width
        ctx.beginPath();
        ctx.moveTo(hw, 0);
        ctx.lineTo(0, hh);
        ctx.lineTo(-hw, 0);
        ctx.lineTo(0, -hh);
        ctx.closePath();

        ctx.fillStyle = '#DC2626';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#7F1D1D';
        ctx.stroke();

        // Crisp inner golden-ivory losange fillet
        ctx.beginPath();
        ctx.moveTo(hw - 8, 0);
        ctx.lineTo(0, hh - 4.5);
        ctx.lineTo(-(hw - 8), 0);
        ctx.lineTo(0, -(hh - 4.5));
        ctx.closePath();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#FDE68A';
        ctx.stroke();
        ctx.restore();
      } else if (node.type === 'rickshaw') {
        ctx.save();
        ctx.translate(p.px, p.py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#FEF3C7';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 6;
        ctx.fillRect(-45, -45, 90, 90);
        ctx.strokeRect(-45, -45, 90, 90);
        ctx.strokeStyle = '#15803D';
        ctx.lineWidth = 4;
        ctx.strokeRect(-38, -38, 76, 76);
        ctx.restore();

        // Detailed Franco-Belge BD Pousse-Pousse illustration on tile
        ctx.save();
        ctx.translate(p.px, p.py);
        ctx.rotate(-0.38);

        // Twin wooden pulling shafts pointing forward (+X)
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4, -9);
        ctx.lineTo(29, -8);
        ctx.moveTo(4, 9);
        ctx.lineTo(29, 8);
        ctx.stroke();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Two large spoked wheels flanking the carriage
        [-17, 17].forEach((wy) => {
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-14, wy - 3.5, 22, 7, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-6, wy - 1.8, 6, 3.6);
        });

        // Crimson carriage body & brass footrest
        ctx.fillStyle = '#B91C1C';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-18, -13, 24, 26, 6);
        ctx.fill();
        ctx.stroke();

        // Emerald ribbed canopy hood over seat
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(-9, 0, 14.5, Math.PI * 0.52, Math.PI * 1.48);
        ctx.lineTo(2, -9);
        ctx.lineTo(2, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Canopy ribs
        ctx.strokeStyle = '#065F46';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-22, -6);
        ctx.moveTo(-10, 0);
        ctx.lineTo(-23, 0);
        ctx.moveTo(-10, 0);
        ctx.lineTo(-22, 6);
        ctx.stroke();

        // Driver's conical woven straw hat between the shafts
        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(16, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(16, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    });

    // 6. Central Circular Logo cropped directly from the restored Box Art medallion
    const c = toPx(0, 0);
    const logoRadius = 136;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.px, c.py, logoRadius + 10, 0, Math.PI * 2);
    ctx.fillStyle = '#1E100B';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(c.px, c.py, logoRadius, 0, Math.PI * 2);
    ctx.clip();

    if (boxArtLoaded && boxArtLoaded.width > 0) {
      // Exact circular medallion crop from box_art_restored_1796894144959.jpg
      const cropCx = boxArtLoaded.width * 0.5007;
      const cropCy = boxArtLoaded.height * 0.4765;
      const cropR = boxArtLoaded.height * 0.342;
      ctx.drawImage(
        boxArtLoaded,
        cropCx - cropR,
        cropCy - cropR,
        cropR * 2,
        cropR * 2,
        c.px - logoRadius,
        c.py - logoRadius,
        logoRadius * 2,
        logoRadius * 2,
      );
    } else {
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(
        c.px - logoRadius,
        c.py - logoRadius,
        logoRadius * 2,
        logoRadius * 2,
      );
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LES MYSTÈRES', c.px, c.py - 18);
      ctx.fillText('DE PÉKIN', c.px, c.py + 18);
    }
    ctx.restore();

    // Crisp gilded rim around the circular center logo
    ctx.save();
    ctx.beginPath();
    ctx.arc(c.px, c.py, logoRadius, 0, Math.PI * 2);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.px, c.py, logoRadius + 6, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();
    ctx.restore();

    // 7. Outer Emerald + Crimson Chinese Fretwork Frame
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 38;
    ctx.strokeRect(19, 19, size - 38, size - 38);

    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 16;
    ctx.strokeRect(46, 46, size - 92, size - 92);

    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, size - 72, size - 72);

    texture.needsUpdate = true;
  };

  paintBoard();
  loadSharedImage(boardCourtyardUrl, (img) => {
    bgImgLoaded = img;
    paintBoard();
  });
  loadSharedImage(boxArtUrl, (img) => {
    boxArtLoaded = img;
    paintBoard();
  });

  return texture;
}

/**
 * Generates a tinted BD comic-inked ceramic roof tile texture for any building color.
 */
function createRoofTexture(
  roofColorHex: string,
  ribTintHex: string,
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 1,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;

  let tileImg: HTMLImageElement | null = null;

  const paint = () => {
    ctx.fillStyle = roofColorHex;
    ctx.fillRect(0, 0, size, size);

    if (tileImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.92;
      ctx.drawImage(tileImg, 0, 0, size, size);
      ctx.restore();
    } else {
      // Crisp immediate procedural fallback ribs before image decode completes
      for (let x = 0; x < size; x += 32) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 4, size);
        ctx.fillStyle = ribTintHex;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(x + 6, 0, 8, size);
        ctx.globalAlpha = 1;
      }
      for (let y = 0; y < size; y += 44) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }

    // Gold/ink eave trim band at bottom
    ctx.fillStyle = ribTintHex;
    ctx.fillRect(0, size - 24, size, 18);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, size - 6, size, 6);

    tex.needsUpdate = true;
  };

  paint();
  loadSharedImage(tileRoofUrl, (img) => {
    tileImg = img;
    paint();
  });

  return tex;
}

/**
 * Generates a BD comic wood/plaster shopfront wall texture tailored per landmark.
 */
function createWallFacadeTexture(
  locationId: LocationId,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const info = WITNESSES[locationId];
  let woodImg: HTMLImageElement | null = null;

  const wallTintByLoc: Record<LocationId, string> = {
    palais_jade: '#E7F5EA',
    laverie: '#DCEEFF',
    marche: '#F4DFC0',
    salon_beaute: '#F3DDF5',
    port: '#D2DCE6',
    restaurant: '#F5EAD0',
    temple: '#CFD8E8',
    bijouterie: '#FAF0CA',
  };

  const paint = () => {
    ctx.fillStyle = wallTintByLoc[locationId];
    ctx.fillRect(0, 0, size, size);

    if (woodImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.85;
      ctx.drawImage(woodImg, 0, 0, size, size);
      ctx.restore();
    } else {
      // Immediate timber frame & lattice fallback
      ctx.strokeStyle = '#5C1E12';
      ctx.lineWidth = 18;
      ctx.strokeRect(14, 14, size - 28, size - 28);
      ctx.fillStyle = '#8B2E1B';
      ctx.fillRect(160, 120, 192, 340);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.strokeRect(160, 120, 192, 340);
    }

    // Warm glowing shop doorway interior
    const glowGrad = ctx.createLinearGradient(0, 190, 0, 470);
    glowGrad.addColorStop(0, '#FEF08A');
    glowGrad.addColorStop(1, '#D97706');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(184, 180, 144, 280);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 6;
    ctx.strokeRect(184, 180, 144, 280);

    // Location-specific decorative shop details (laundry, lions, gems, spices, calligraphy)
    if (locationId === 'laverie') {
      // Twin circular guardian lion medallions on bottom corners like screenshot
      [82, 430].forEach((cx) => {
        ctx.fillStyle = '#DBEAFE';
        ctx.beginPath();
        ctx.arc(cx, 395, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1E3A8A';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.fillStyle = '#1E3A8A';
        ctx.beginPath();
        ctx.arc(cx, 395, 16, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (locationId === 'bijouterie' || locationId === 'salon_beaute') {
      // Glowing vitrine display windows
      [68, 368].forEach((vx) => {
        ctx.fillStyle = info.trimColor;
        ctx.fillRect(vx, 220, 76, 130);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5;
        ctx.strokeRect(vx, 220, 76, 130);
      });
    }

    tex.needsUpdate = true;
  };

  paint();
  loadSharedImage(woodFacadeUrl, (img) => {
    woodImg = img;
    paint();
  });

  return tex;
}

/**
 * Generates the architectural fascia signboard CanvasTexture mounted right ON the building.
 */
function createBuildingFriezeTexture(locationId: LocationId): THREE.CanvasTexture {
  const info = WITNESSES[locationId];
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const paletteByLoc: Record<LocationId, { bg: string; border: string; text: string }> = {
    palais_jade: { bg: '#D9F99D', border: '#065F46', text: '#0F172A' },
    laverie: { bg: '#BAE6FD', border: '#1E40AF', text: '#0F172A' },
    marche: { bg: '#B45309', border: '#FDE047', text: '#FEF3C7' },
    salon_beaute: { bg: '#E9D5FF', border: '#831843', text: '#3B0764' },
    port: { bg: '#94A3B8', border: '#1E293B', text: '#0F172A' },
    restaurant: { bg: '#BEF264', border: '#991B1B', text: '#14532D' },
    temple: { bg: '#1D4ED8', border: '#FDE047', text: '#FEF9C3' },
    bijouterie: { bg: '#FDE047', border: '#78350F', text: '#451A03' },
  };
  const pal = paletteByLoc[locationId];

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 100);

  ctx.fillStyle = pal.text;
  ctx.font = 'bold 44px "Fraunces", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.locationName.toUpperCase(), 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an overhead floating witness tooltip sprite texture (kept sleek & secondary to the main building sign).
 */
function createLabelTexture(
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(18, 22, 36, 0.92)';
  roundRect(ctx, 8, 8, 496, 112, 18);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = '#EAB308';
  roundRect(ctx, 8, 8, 496, 112, 18);
  ctx.stroke();

  ctx.fillStyle = accentHex;
  roundRect(ctx, 22, 22, 14, 84, 7);
  ctx.fill();

  ctx.fillStyle = '#FEF3C7';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 54, 46);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 54, 88);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a composite, richly textured 3D cel-shaded Chinese landmark building
 * faithful to the 8 original MB board illustrations, complete with painted roof tiles,
 * timber/lattice facades, architectural sign fascia on the building itself, and distinct silhouette.
 */
export function buildWitnessBuildingMesh(
  locationId: LocationId,
  maxAnisotropy = 4,
): THREE.Group {
  const info = WITNESSES[locationId];
  const group = new THREE.Group();
  group.name = `building_${locationId}`;

  const roofTex = createRoofTexture(info.roofColor, info.trimColor, maxAnisotropy, 2, 1);
  const wallTex = createWallFacadeTexture(locationId, maxAnisotropy);
  const friezeTex = createBuildingFriezeTexture(locationId);

  const roofMat = createToonMaterial(0xffffff, { map: roofTex });
  const wallMat = createToonMaterial(0xffffff, { map: wallTex });
  const trimMat = createToonMaterial(info.trimColor);
  const woodMat = createToonMaterial(0x7c2d12);
  const stoneMat = createToonMaterial(0x94a3b8);
  const friezeMat = new THREE.MeshBasicMaterial({ map: friezeTex });

  // 1. Stone / Granite masonry plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.34, 3.0), stoneMat);
  plinth.position.y = 0.17;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  addInkOutline(plinth, 1.03);
  group.add(plinth);

  const isTemple = locationId === 'temple';
  const isJade = locationId === 'palais_jade';
  const isMarche = locationId === 'marche';

  // 2. Main Textured Pavilion Body
  const bodyGeo = isTemple
    ? new THREE.CylinderGeometry(1.3, 1.4, 1.65, 8)
    : new THREE.BoxGeometry(2.75, 1.65, 2.25);
  const body = new THREE.Mesh(bodyGeo, wallMat);
  body.position.y = 1.12;
  body.castShadow = true;
  body.receiveShadow = true;
  addInkOutline(body, 1.04);
  group.add(body);

  // 3. Red / Dark Lacquer Corner Pillars
  const colPositions: Array<[number, number]> = [
    [-1.32, -1.08],
    [1.32, -1.08],
    [-1.32, 1.08],
    [1.32, 1.08],
  ];
  colPositions.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 1.75, 8),
      woodMat,
    );
    col.position.set(cx, 1.15, cz);
    col.castShadow = true;
    addInkOutline(col, 1.06);
    group.add(col);
  });

  // 4. Textured Roof Tier(s) matching the 8 screenshots
  if (isTemple) {
    // 8-pointed flared dark-indigo Temple canopy roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.35, 8), roofMat);
    roof.position.y = 2.55;
    roof.castShadow = true;
    addInkOutline(roof, 1.045);
    group.add(roof);

    // Upper pagoda crown
    const crown = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.75, 8), roofMat);
    crown.position.y = 3.32;
    crown.castShadow = true;
    addInkOutline(crown, 1.05);
    group.add(crown);
  } else if (isMarche) {
    // Market straw/terracotta courtyard roof with recessed rooftop signboard
    const roofRim = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.48, 2.75), roofMat);
    roofRim.position.y = 2.18;
    roofRim.castShadow = true;
    addInkOutline(roofRim, 1.035);
    group.add(roofRim);

    // Market spice & fruit baskets along front colonnade
    const basketColors = [0xdc2626, 0xfacc15, 0x16a34a];
    [-0.9, 0, 0.9].forEach((bx, idx) => {
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.16, 0.3, 10),
        createToonMaterial(basketColors[idx]),
      );
      basket.position.set(bx, 0.48, 1.32);
      addInkOutline(basket, 1.07);
      group.add(basket);
    });
  } else {
    // Double-tiered curved hipped pagoda roof (Palais de Jade, Laverie, Bijouterie, Restaurant, Port, Salon de Beauté)
    // Pre-rotate pyramid geometry by 45deg BEFORE scaling so eaves stay strictly orthogonal to walls (never skewed)
    const roof1Geo = new THREE.ConeGeometry(2.5, 0.9, 4);
    roof1Geo.rotateY(Math.PI / 4);
    const roof1 = new THREE.Mesh(roof1Geo, roofMat);
    roof1.position.y = 2.35;
    roof1.scale.set(1.12, 1, 0.92);
    roof1.castShadow = true;
    addInkOutline(roof1, 1.045);
    group.add(roof1);

    const roof2Geo = new THREE.ConeGeometry(1.62, 0.8, 4);
    roof2Geo.rotateY(Math.PI / 4);
    const roof2 = new THREE.Mesh(roof2Geo, roofMat);
    roof2.position.y = 3.0;
    roof2.scale.set(1.12, 1, 0.92);
    roof2.castShadow = true;
    addInkOutline(roof2, 1.05);
    group.add(roof2);

    // Upturned golden/trim ridge beam on top (authentic Chinese roof ridge!)
    const ridge = new THREE.Mesh(
      new THREE.BoxGeometry(isJade ? 1.85 : 1.5, 0.14, 0.18),
      trimMat,
    );
    ridge.position.y = 3.42;
    addInkOutline(ridge, 1.07);
    group.add(ridge);
  }

  // 5. Golden Finial Spire
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), trimMat);
  finial.position.y = isMarche ? 2.55 : isTemple ? 3.8 : 3.58;
  addInkOutline(finial, 1.1);
  group.add(finial);

  // 6. BIG ARCHITECTURAL SIGNBOARD ON THE FRONT OF THE ROOF (never clipping through roof geometry!)
  const makeSignFrieze = (width: number, height: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.1), [
      trimMat,
      trimMat,
      trimMat,
      trimMat,
      friezeMat,
      trimMat,
    ]);
    addInkOutline(m, 1.03);
    return m;
  };

  // Mount signboard cleanly on the FRONT face/eave of the roof (+Z outward) so it sits proud of the tiles
  const roofSignGroup = new THREE.Group();
  if (isTemple) {
    const sign = makeSignFrieze(2.35, 0.56);
    sign.position.set(0, 2.38, 1.88);
    sign.rotation.x = -0.82;
    roofSignGroup.add(sign);
  } else if (isMarche) {
    const sign = makeSignFrieze(2.55, 0.54);
    sign.position.set(0, 2.28, 1.54);
    sign.rotation.x = -0.42;
    roofSignGroup.add(sign);
  } else {
    // Two-tier pagoda: front face of roof1 slopes from (y=1.9, z=1.63) to (y=2.8, z=0)
    // Placing sign at (y=2.22, z=1.42) angled at -0.76 sits cleanly OUTSIDE the tiles!
    const sign = makeSignFrieze(2.48, 0.56);
    sign.position.set(0, 2.22, 1.42);
    sign.rotation.x = -0.76;
    roofSignGroup.add(sign);

    // Small wooden support brackets under the front roof signboard
    [-0.78, 0.78].forEach((bx) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.16), woodMat);
      bracket.position.set(bx, 1.98, 1.48);
      roofSignGroup.add(bracket);
    });
  }
  group.add(roofSignGroup);

  // For South-side landmarks (facing North away from the overview camera), mirror a second roof-front signboard
  // on the camera-facing roof slope (-Z outward, rotated Y=PI) so every boutique name is crisp & readable from above!
  if (locationId === 'temple' || locationId === 'restaurant' || locationId === 'port') {
    const southSign = makeSignFrieze(2.42, 0.56);
    if (isTemple) {
      southSign.position.set(0, 2.38, -1.88);
      southSign.rotation.set(0.82, Math.PI, 0);
    } else {
      southSign.position.set(0, 2.22, -1.42);
      southSign.rotation.set(0.76, Math.PI, 0);
    }
    group.add(southSign);
  }

  // 7. Hanging Warm Red Street Lanterns & Shop Lamp Glows (brighten warmly in Twilight)
  const lanternMat = createToonMaterial(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
  });
  [-0.95, 0.95].forEach((lx) => {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), lanternMat);
    lantern.scale.set(1, 1.25, 1);
    lantern.position.set(lx, 1.55, 1.38);
    addInkOutline(lantern, 1.08);
    group.add(lantern);
  });

  // Warm interior doorway/window lantern panels on front wall (subtle by day, cozy glow at dusk)
  const windowGlowMat = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
  });
  [-0.78, 0.78].forEach((wx) => {
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.05), windowGlowMat);
    winPane.position.set(wx, 1.06, 1.14);
    group.add(winPane);
  });
  group.userData.twilightGlowMats = [lanternMat, windowGlowMat];

  // 8. Witness Subtitle Badge floating gently above finial
  const labelTex = createLabelTexture(info.locationName, info.witnessName, info.roofColor);
  const signMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true });
  const sprite = new THREE.Sprite(signMat);
  sprite.position.set(0, 4.35, 0);
  sprite.scale.set(3.6, 0.9, 1);
  group.add(sprite);

  return group;
}

/**
 * Generates a painted Chinese dragon scale + golden cloud texture.
 */
function createDragonScaleTexture(colorHex: string, glowHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, size, size);

  // Overlapping scalloped dragon scales with ink outlines & gold highlights
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 9; col++) {
      const cx = col * 32 + (row % 2 === 0 ? 0 : 16);
      const cy = row * 32 + 12;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI);
      ctx.fillStyle = (row + col) % 3 === 0 ? glowHex : colorHex;
      ctx.globalAlpha = (row + col) % 3 === 0 ? 0.38 : 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an articulated cel-shaded Chinese Festival Dragon mesh group with scale textures & gilded disc.
 */
export function buildChineseDragonMesh(color: DragonColor): THREE.Group {
  const info = DRAGON_INFO[color];
  const group = new THREE.Group();
  group.name = `dragon_${color}`;

  const scaleTex = createDragonScaleTexture(info.hex, info.glowHex);
  const bodyMat = createToonMaterial(0xffffff, {
    map: scaleTex,
    emissive: info.hex,
    emissiveIntensity: 0.14,
  });
  const bellyMat = createToonMaterial(0xfef08a);
  const hornMat = createToonMaterial(0xfacc15);
  const eyeMat = createToonMaterial(0xffffff, {
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });

  // 1. Lacquer & Gold Dragon Disc Base
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.96, 0.16, 20),
    createToonMaterial(0x1e293b),
  );
  disc.position.y = 0.08;
  disc.receiveShadow = true;
  disc.castShadow = true;
  addInkOutline(disc, 1.04);
  group.add(disc);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.06, 8, 24),
    hornMat,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.17;
  group.add(ring);

  // 2. Textured Sinuous Body Segments
  const segments: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const radius = 0.35 - i * 0.035;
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

  [-0.18, 0.18].forEach((hx) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), hornMat);
    horn.position.set(hx, 0.34, -0.12);
    horn.rotation.x = -0.35;
    horn.rotation.z = hx > 0 ? -0.22 : 0.22;
    addInkOutline(horn, 1.08);
    headGroup.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    eye.position.set(hx * 1.35, 0.12, 0.24);
    headGroup.add(eye);
  });

  group.add(headGroup);
  group.userData.head = headGroup;

  return group;
}

/**
 * Generates bamboo lacquer carriage texture & woven straw hat texture for Rickshaw pawns.
 */
function createRickshawCarriageTexture(
  colorHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, size, size);

  // Lacquered wood slats
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 4;
  for (let y = 0; y < size; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Gold/accent BD panel frame + Chinese diamond emblem
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(-26, -26, 52, 52);
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStrawHatTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 0, size, size);

  // Woven straw bands
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#FDE047' : '#D97706';
    ctx.fillRect(0, y, size, 10);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(0, y + 10, size, 3);
  }
  for (let x = 0; x < size; x += 24) {
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an animated, richly textured 3D cel-shaded Rickshaw (Pousse-Pousse) pawn
 * with spoked spinning wheels, lacquered patterned cabin, woven straw hat, and warm brass lantern.
 */
export function buildRickshawPawnMesh(
  colorHex: string,
  accentHex: string,
): THREE.Group {
  const group = new THREE.Group();

  const carriageTex = createRickshawCarriageTexture(colorHex, accentHex);
  const hatTex = createStrawHatTexture();

  const bodyMat = createToonMaterial(0xffffff, { map: carriageTex });
  const trimMat = createToonMaterial(accentHex);
  const darkMat = createToonMaterial(0x1e293b);
  const woodMat = createToonMaterial(0x78350f);
  const hatMat = createToonMaterial(0xffffff, { map: hatTex });
  const skinMat = createToonMaterial(0xf3c79d);
  const lanternMat = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  // 1. Two Spoked Wheels (kept in userData.wheels so they spin during movement!)
  const wheels: THREE.Mesh[] = [];
  [-0.46, 0.46].forEach((wx) => {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 8, 18),
      darkMat,
    );
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 0.3, -0.05);
    wheel.castShadow = true;
    addInkOutline(wheel, 1.08);
    group.add(wheel);

    // 4 crossing wooden spokes inside each wheel!
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6),
        woodMat,
      );
      spoke.rotation.z = (s * Math.PI) / 4;
      wheel.add(spoke);
    }

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8),
      trimMat,
    );
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    wheels.push(wheel);
  });
  group.userData.wheels = wheels;

  // 2. Textured Lacquered Rickshaw Carriage Cabin
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.4, 0.68), bodyMat);
  seat.position.set(0, 0.44, -0.08);
  seat.castShadow = true;
  addInkOutline(seat, 1.05);
  group.add(seat);

  // 3. Curved Striped Hood Canopy
  const hood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.78, 12, 1, false, 0, Math.PI),
    bodyMat,
  );
  hood.rotation.z = Math.PI / 2;
  hood.rotation.y = Math.PI / 2;
  hood.position.set(0, 0.85, -0.2);
  hood.castShadow = true;
  addInkOutline(hood, 1.045);
  group.add(hood);

  // 4. Wooden Pulling Shafts (+Z)
  [-0.24, 0.24].forEach((sx) => {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.76, 6),
      woodMat,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(sx, 0.32, 0.48);
    group.add(shaft);
  });

  // 5. Detective Figure + Woven Conical Bamboo Hat
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.23, 0.44, 10),
    trimMat,
  );
  torso.position.set(0, 0.74, -0.02);
  addInkOutline(torso, 1.06);
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
  head.position.set(0, 1.04, 0.02);
  addInkOutline(head, 1.07);
  group.add(head);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.17, 14), hatMat);
  hat.position.set(0, 1.19, 0.02);
  hat.castShadow = true;
  addInkOutline(hat, 1.06);
  group.add(hat);

  // 6. Curved Brass Front Bracket & Articulated Swinging Paper Lantern
  const armBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.28, 6),
    darkMat,
  );
  armBase.position.set(0.32, 0.62, 0.22);
  armBase.rotation.x = 0.55;
  group.add(armBase);

  const hangingLanternGroup = new THREE.Group();
  hangingLanternGroup.position.set(0.32, 0.72, 0.34);

  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6),
    darkMat,
  );
  cord.position.y = -0.07;
  hangingLanternGroup.add(cord);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), lanternMat);
  bulb.scale.set(1, 1.22, 1);
  bulb.position.y = -0.22;
  addInkOutline(bulb, 1.08);
  hangingLanternGroup.add(bulb);

  const capTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8),
    darkMat,
  );
  capTop.position.y = -0.11;
  hangingLanternGroup.add(capTop);

  const capBot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8),
    darkMat,
  );
  capBot.position.y = -0.34;
  hangingLanternGroup.add(capBot);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const lanternHalo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), haloMat);
  lanternHalo.position.y = -0.22;
  hangingLanternGroup.add(lanternHalo);

  group.add(hangingLanternGroup);
  group.userData.hangingLantern = hangingLanternGroup;
  group.userData.lanternMat = lanternMat;
  group.userData.lanternHaloMat = haloMat;

  return group;
}

/**
 * Generates a 2D-board-inspired courtyard townhouse facade texture by blending
 * real illustrated crops from the 2D board neighborhood sheet with BD plaster/windows.
 */
function create2DBoardHouseFacadeTexture(
  patchIdx: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const tints = ['#F6E6C2', '#F3D9B1', '#EED8BA', '#E6DEC8'];
  const timberColors = ['#7C2D12', '#5C1E12', '#3F2E26', '#6B2118'];
  let boardImg: HTMLImageElement | null = null;
  let woodImg: HTMLImageElement | null = null;

  const paint = () => {
    ctx.fillStyle = tints[patchIdx % tints.length];
    ctx.fillRect(0, 0, size, size);

    if (boardImg) {
      // Sample distinct courtyard neighborhood blocks from the 2D board illustration
      const sx = ((patchIdx * 230) % Math.max(1, boardImg.width - 280));
      const sy = ((patchIdx * 170) % Math.max(1, boardImg.height - 280));
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(boardImg, sx, sy, 260, 260, 0, 0, size, size);
      ctx.restore();
    }

    if (woodImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(woodImg, 0, 0, size, size);
      ctx.restore();
    }

    // Crisp BD timber framing & warm lantern-lit paper windows
    const timber = timberColors[patchIdx % timberColors.length];
    ctx.strokeStyle = timber;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, size - 14, size - 14);

    // Timber crossbeam
    ctx.fillStyle = timber;
    ctx.fillRect(0, 96, size, 12);

    // Warm lit BD shoji/lattice windows
    [34, 166].forEach((wx) => {
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(wx, 126, 56, 76);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, 126, 56, 76);
      ctx.beginPath();
      ctx.moveTo(wx + 28, 126);
      ctx.lineTo(wx + 28, 202);
      ctx.moveTo(wx, 164);
      ctx.lineTo(wx + 56, 164);
      ctx.stroke();
    });

    // Vermilion center door
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(102, 128, 52, 118);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 4;
    ctx.strokeRect(102, 128, 52, 118);

    tex.needsUpdate = true;
  };

  paint();
  loadSharedImage(boardCourtyardUrl, (img) => {
    boardImg = img;
    paint();
  });
  loadSharedImage(woodFacadeUrl, (img) => {
    woodImg = img;
    paint();
  });

  return tex;
}

/**
 * Builds a charming 3D cel-shaded Peking courtyard village strictly BETWEEN the circuits
 * (every coordinate verified >= 2.35 units clear of every street edge and boutique),
 * textured after the 2D BD neighborhood houses illustrated on the board.
 */
export function buildMiniCityHouses(maxAnisotropy = 4): THREE.Group {
  const group = new THREE.Group();

  const wallMats = [0, 1, 2, 3].map((idx) =>
    createToonMaterial(0xffffff, {
      map: create2DBoardHouseFacadeTexture(idx, maxAnisotropy),
    }),
  );

  const roofPalette: Array<[string, string]> = [
    ['#64748B', '#FDE047'], // Classic Peking grey ceramic tiles
    ['#9A3412', '#FDBA74'], // Warm terracotta clay tiles
    ['#166534', '#BBF7D0'], // Jade courtyard roof
    ['#1E3A8A', '#93C5FD'], // Cobalt scholar house roof
  ];
  const roofMats = roofPalette.map(([c, t]) =>
    createToonMaterial(0xffffff, {
      map: createRoofTexture(c, t, maxAnisotropy, 1, 1),
    }),
  );

  const stoneBaseMat = createToonMaterial(0xd6c7a7);
  const courtyardWallMat = createToonMaterial(0xe7d8b6);
  const treeMat = createToonMaterial(0x15803d);
  const trunkMat = createToonMaterial(0x78350f);
  const miniLanternMat = createToonMaterial(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.75,
  });
  const houseWindowMat = createToonMaterial(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
  });

  // Mathematically verified courtyard blocks strictly BETWEEN streets (minDistToRoad >= 2.37, road half-width = 0.82)
  const spots: Array<{
    x: number;
    z: number;
    rot: number;
    scale: number;
    compound?: boolean;
    hasTree?: boolean;
  }> = [
    // Inner North Courtyard Triangle (pp_nw -> center -> pp_ne & pp_nw -> laverie -> pp_ne)
    { x: 0, z: -7.8, rot: 0, scale: 1.08, compound: true, hasTree: true },
    { x: -2.1, z: -9.8, rot: 0.15, scale: 0.92, hasTree: false },
    { x: 2.1, z: -9.8, rot: -0.18, scale: 0.95, hasTree: true },
    { x: 0, z: -4.6, rot: 0, scale: 0.82, hasTree: false },

    // Inner South Courtyard Triangle
    { x: 0, z: 7.8, rot: Math.PI, scale: 1.08, compound: true, hasTree: true },
    { x: -2.1, z: 9.8, rot: Math.PI - 0.15, scale: 0.94, hasTree: true },
    { x: 2.1, z: 9.8, rot: Math.PI + 0.15, scale: 0.9, hasTree: false },
    { x: 0, z: 4.6, rot: Math.PI, scale: 0.82, hasTree: false },

    // Inner East Courtyard (between center diagonals & Salon de Beauté)
    { x: 7.0, z: 0, rot: -Math.PI / 2, scale: 1.05, compound: true, hasTree: true },
    { x: 8.5, z: -2.0, rot: -1.35, scale: 0.88, hasTree: false },
    { x: 8.5, z: 2.0, rot: -1.78, scale: 0.9, hasTree: true },
    { x: 4.4, z: 0, rot: -Math.PI / 2, scale: 0.8, hasTree: false },

    // Inner West Courtyard (between center diagonals & Bijouterie)
    { x: -7.0, z: 0, rot: Math.PI / 2, scale: 1.05, compound: true, hasTree: true },
    { x: -8.5, z: -2.0, rot: 1.35, scale: 0.9, hasTree: true },
    { x: -8.5, z: 2.0, rot: 1.78, scale: 0.88, hasTree: false },
    { x: -4.4, z: 0, rot: Math.PI / 2, scale: 0.8, hasTree: false },

    // Outer Quarters strictly between the inner circuit and outer perimeter roads
    { x: -8.2, z: -14.5, rot: 0.12, scale: 0.95, hasTree: true },
    { x: 8.2, z: -14.5, rot: -0.12, scale: 0.95, hasTree: true },
    { x: 14.5, z: -8.5, rot: -Math.PI / 2, scale: 0.98, compound: true, hasTree: true },
    { x: 14.6, z: -5.2, rot: -1.45, scale: 0.9, hasTree: false },
    { x: 14.6, z: 5.2, rot: -1.68, scale: 0.9, hasTree: true },
    { x: 14.5, z: 8.5, rot: -Math.PI / 2, scale: 0.98, compound: true, hasTree: false },
    { x: 8.2, z: 14.5, rot: Math.PI + 0.12, scale: 0.95, hasTree: true },
    { x: -8.2, z: 14.5, rot: Math.PI - 0.12, scale: 0.95, hasTree: true },
    { x: -14.5, z: 8.5, rot: Math.PI / 2, scale: 0.98, compound: true, hasTree: true },
    { x: -14.6, z: 5.2, rot: 1.68, scale: 0.9, hasTree: false },
    { x: -14.6, z: -5.2, rot: 1.45, scale: 0.9, hasTree: true },
    { x: -14.5, z: -8.5, rot: Math.PI / 2, scale: 0.98, compound: true, hasTree: false },
  ];

  const sharedPadCompoundGeo = new THREE.BoxGeometry(1.85, 0.1, 1.6);
  const sharedPadSimpleGeo = new THREE.BoxGeometry(1.35, 0.1, 1.15);
  const sharedBodyCompoundGeo = new THREE.BoxGeometry(1.35, 0.72, 0.85);
  const sharedBodySimpleGeo = new THREE.BoxGeometry(1.08, 0.72, 0.85);
  const sharedWindowGeo = new THREE.BoxGeometry(0.18, 0.24, 0.03);
  const sharedRoofCompoundGeo = new THREE.ConeGeometry(1.04, 0.56, 4);
  sharedRoofCompoundGeo.rotateY(Math.PI / 4);
  const sharedRoofSimpleGeo = new THREE.ConeGeometry(0.86, 0.56, 4);
  sharedRoofSimpleGeo.rotateY(Math.PI / 4);
  const sharedSideWingGeo = new THREE.BoxGeometry(0.42, 0.52, 0.82);
  const sharedWingRoofGeo = new THREE.ConeGeometry(0.48, 0.34, 4);
  sharedWingRoofGeo.rotateY(Math.PI / 4);
  const sharedCourtyardWallGeo = new THREE.BoxGeometry(1.1, 0.26, 0.1);
  const sharedMiniLanternGeo = new THREE.SphereGeometry(0.08, 8, 8);
  const sharedMiniTrunkGeo = new THREE.CylinderGeometry(0.045, 0.065, 0.32, 6);
  const sharedMiniFoliageGeo = new THREE.SphereGeometry(0.18, 8, 8);

  spots.forEach((spot, idx) => {
    const cluster = new THREE.Group();
    const wMat = wallMats[idx % wallMats.length];
    const rMat = roofMats[idx % roofMats.length];

    // 1. Stone courtyard pad flush with board
    const pad = new THREE.Mesh(
      spot.compound ? sharedPadCompoundGeo : sharedPadSimpleGeo,
      stoneBaseMat,
    );
    pad.position.y = 0.05;
    pad.receiveShadow = true;
    addInkOutline(pad, 1.03);
    cluster.add(pad);

    // 2. Main 2D-textured Peking house pavilion
    const houseW = spot.compound ? 1.35 : 1.08;
    const houseH = 0.72;
    const houseD = 0.85;
    const bodyZ = spot.compound ? -0.22 : 0;
    const body = new THREE.Mesh(
      spot.compound ? sharedBodyCompoundGeo : sharedBodySimpleGeo,
      wMat,
    );
    body.position.set(0, 0.1 + houseH / 2, bodyZ);
    body.castShadow = true;
    body.receiveShadow = true;
    addInkOutline(body, 1.045);
    cluster.add(body);

    // Warm paper shoji window bars that light up warmly at Twilight
    [-houseW * 0.28, houseW * 0.28].forEach((wx) => {
      const win = new THREE.Mesh(sharedWindowGeo, houseWindowMat);
      win.position.set(wx, 0.48, bodyZ + houseD / 2 + 0.015);
      cluster.add(win);
    });

    const roof = new THREE.Mesh(
      spot.compound ? sharedRoofCompoundGeo : sharedRoofSimpleGeo,
      rMat,
    );
    roof.position.set(0, 0.1 + houseH + 0.25, bodyZ);
    roof.scale.set(1.08, 1, 0.84);
    roof.castShadow = true;
    addInkOutline(roof, 1.05);
    cluster.add(roof);

    // 3. Optional Siheyuan courtyard wing & perimeter wall for larger inner blocks
    if (spot.compound) {
      const sideWing = new THREE.Mesh(sharedSideWingGeo, wMat);
      sideWing.position.set(-0.68, 0.36, 0.28);
      addInkOutline(sideWing, 1.05);
      cluster.add(sideWing);

      const wingRoof = new THREE.Mesh(sharedWingRoofGeo, rMat);
      wingRoof.position.set(-0.68, 0.76, 0.28);
      wingRoof.scale.set(0.84, 1, 1.18);
      addInkOutline(wingRoof, 1.06);
      cluster.add(wingRoof);

      // Front courtyard garden wall + tiny warm lantern
      const wall = new THREE.Mesh(sharedCourtyardWallGeo, courtyardWallMat);
      wall.position.set(0.24, 0.22, 0.68);
      addInkOutline(wall, 1.04);
      cluster.add(wall);

      const miniLantern = new THREE.Mesh(sharedMiniLanternGeo, miniLanternMat);
      miniLantern.position.set(0.42, 0.58, 0.52);
      cluster.add(miniLantern);
    }

    // 4. Miniature courtyard tree placed well clear of roof eaves (compound courtyards only)
    if (spot.hasTree && spot.compound) {
      const tx = 0.84;
      const tz = 0.62;
      const trunk = new THREE.Mesh(sharedMiniTrunkGeo, trunkMat);
      trunk.position.set(tx, 0.24, tz);
      cluster.add(trunk);

      const foliage = new THREE.Mesh(sharedMiniFoliageGeo, treeMat);
      foliage.position.set(tx, 0.48, tz);
      addInkOutline(foliage, 1.07);
      cluster.add(foliage);
    }

    cluster.position.set(spot.x, 0, spot.z);
    cluster.rotation.y = spot.rot;
    cluster.scale.setScalar(spot.scale);
    group.add(cluster);
  });

  group.userData.miniLanternMat = miniLanternMat;
  group.userData.houseWindowMat = houseWindowMat;

  return group;
}

/**
 * Generates a warm hand-carved teak/oak wooden die face CanvasTexture (1..6).
 */
function createWoodenDieFaceTexture(
  value: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm lacquered oak wood base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#B46927');
  grad.addColorStop(0.5, '#9A541C');
  grad.addColorStop(1, '#783B0E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle hand-carved woodgrain lines
  ctx.strokeStyle = 'rgba(67, 20, 7, 0.28)';
  ctx.lineWidth = 3;
  for (let y = 14; y < size; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.35,
      y + ((y % 36 === 0) ? 7 : -6),
      size * 0.7,
      y + ((y % 36 === 0) ? -5 : 7),
      size,
      y,
    );
    ctx.stroke();
  }

  // Carved wood bevel & dark ink outline
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, size - 24, size - 24);
  ctx.strokeStyle = '#1E100B';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const pipCoords: Record<number, Array<[number, number]>> = {
    1: [[0.5, 0.5]],
    2: [
      [0.28, 0.28],
      [0.72, 0.72],
    ],
    3: [
      [0.27, 0.27],
      [0.5, 0.5],
      [0.73, 0.73],
    ],
    4: [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.28, 0.72],
      [0.72, 0.72],
    ],
    5: [
      [0.27, 0.27],
      [0.73, 0.27],
      [0.5, 0.5],
      [0.27, 0.73],
      [0.73, 0.73],
    ],
    6: [
      [0.28, 0.24],
      [0.72, 0.24],
      [0.28, 0.5],
      [0.72, 0.5],
      [0.28, 0.76],
      [0.72, 0.76],
    ],
  };

  const radius = value === 1 ? 34 : 21;
  (pipCoords[value] ?? pipCoords[1]).forEach(([nx, ny]) => {
    const px = nx * size;
    const py = ny * size;

    // Carved shadow rim
    ctx.beginPath();
    ctx.arc(px + 2, py + 3, radius + 3, 0, Math.PI * 2);
    ctx.fillStyle = '#3B1606';
    ctx.fill();

    // Main pip fill (1 = Imperial crimson lacquer; 2..6 = warm ivory/gold)
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = value === 1 ? '#DC2626' : '#FEF3C7';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = value === 1 ? '#FDE047' : '#78350F';
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Builds the carved wooden 3D die displayed above the central Peking plaza.
 * Face layout: +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5.
 */
export function buildWoodenDieMesh(maxAnisotropy = 4): THREE.Group {
  const group = new THREE.Group();
  group.name = 'wooden_die';

  const faceOrder = [3, 4, 1, 6, 2, 5];
  const materials = faceOrder.map(
    (v) =>
      new THREE.MeshToonMaterial({
        color: 0xffffff,
        map: createWoodenDieFaceTexture(v, maxAnisotropy),
      }),
  );

  const dieCube = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 1.36, 1.36),
    materials,
  );
  dieCube.castShadow = true;
  dieCube.receiveShadow = true;
  addInkOutline(dieCube, 1.055);
  group.add(dieCube);

  return group;
}

/**
 * Builds blooming 3D Chinese cherry blossom trees (Cerisiers de Pékin)
 * with uniform monochrome sakura foliage, positioned strictly clear of all buildings and roads.
 */
export const CHERRY_TREE_SPOTS: Array<{ x: number; z: number; scale: number; rot: number }> = [
  { x: -11.2, z: -14.2, scale: 0.96, rot: 1.2 },
  { x: 11.2, z: -14.2, scale: 0.96, rot: 2.8 },
  { x: -11.2, z: 14.2, scale: 0.96, rot: 0.6 },
  { x: 11.2, z: 14.2, scale: 0.96, rot: 1.9 },
  { x: -5.2, z: -15.0, scale: 0.92, rot: 0.4 },
  { x: 5.2, z: -15.0, scale: 0.92, rot: 1.8 },
  { x: -5.2, z: 15.0, scale: 0.92, rot: 2.3 },
  { x: 5.2, z: 15.0, scale: 0.92, rot: 0.9 },
  { x: -3.4, z: -7.2, scale: 0.85, rot: 2.1 },
  { x: 3.4, z: 7.2, scale: 0.85, rot: 0.3 },
];

export function buildCherryBlossomTrees(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cherry_blossoms';

  const barkMat = createToonMaterial(0x5c2e14);
  // Uniform monochrome sakura pink foliage across all trees
  const blossomUniformMat = createToonMaterial(0xf472b6, {
    emissive: 0xdb2777,
    emissiveIntensity: 0.06,
  });

  const sharedTrunkGeo = new THREE.CylinderGeometry(0.11, 0.19, 1.35, 7);
  const sharedBranchGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.72, 6);
  const puffs: Array<{ x: number; y: number; z: number; geo: THREE.DodecahedronGeometry }> = [
    { x: 0, y: 1.56, z: 0, geo: new THREE.DodecahedronGeometry(0.56, 1) },
    { x: -0.36, y: 1.4, z: 0.22, geo: new THREE.DodecahedronGeometry(0.42, 1) },
    { x: 0.38, y: 1.44, z: -0.18, geo: new THREE.DodecahedronGeometry(0.44, 1) },
    { x: 0.1, y: 1.72, z: 0.26, geo: new THREE.DodecahedronGeometry(0.34, 1) },
    { x: -0.18, y: 1.66, z: -0.26, geo: new THREE.DodecahedronGeometry(0.35, 1) },
  ];

  CHERRY_TREE_SPOTS.forEach((sp, idx) => {
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(sharedTrunkGeo, barkMat);
    trunk.position.y = 0.67;
    trunk.rotation.z = idx % 2 === 0 ? 0.07 : -0.07;
    trunk.castShadow = true;
    addInkOutline(trunk, 1.07);
    tree.add(trunk);

    const branch1 = new THREE.Mesh(sharedBranchGeo, barkMat);
    branch1.position.set(0.24, 1.25, 0.05);
    branch1.rotation.z = -0.58;
    tree.add(branch1);

    puffs.forEach((pf) => {
      const puff = new THREE.Mesh(pf.geo, blossomUniformMat);
      puff.position.set(pf.x, pf.y, pf.z);
      puff.castShadow = true;
      addInkOutline(puff, 1.055);
      tree.add(puff);
    });

    tree.position.set(sp.x, 0, sp.z);
    tree.rotation.y = sp.rot;
    tree.scale.setScalar(sp.scale);
    group.add(tree);
  });

  group.userData.blossomMats = [blossomUniformMat];
  return group;
}

/**
 * Builds the flying emerald-jade serpentine Chinese guide dragon (style of the intro animation)
 * that leads the player from their pawn to any selected witness location.
 */
export function buildGuideDragonMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'guide_emerald_dragon';

  const scaleTex = createDragonScaleTexture('#059669', '#6EE7B7');
  const jadeMat = createToonMaterial(0xffffff, {
    map: scaleTex,
    emissive: 0x047857,
    emissiveIntensity: 0.42,
  });
  const emeraldLightMat = createToonMaterial(0x34d399, {
    emissive: 0x10b981,
    emissiveIntensity: 0.35,
  });
  const goldMat = createToonMaterial(0xfacc15, {
    emissive: 0xd97706,
    emissiveIntensity: 0.32,
  });
  const crimsonMat = createToonMaterial(0xdc2626, {
    emissive: 0x991b1b,
    emissiveIntensity: 0.2,
  });
  const ivoryMat = createToonMaterial(0xfffbeb);
  const bellyMat = createToonMaterial(0xfde68a);
  const eyeMat = createToonMaterial(0xffffff, {
    emissive: 0xfef08a,
    emissiveIntensity: 1.0,
  });
  const pupilMat = createToonMaterial(0x111827);

  // Extruded flame-shaped dorsal spine geometry (reused across body)
  const spineShape = new THREE.Shape();
  spineShape.moveTo(0, 0);
  spineShape.quadraticCurveTo(0.05, 0.14, -0.08, 0.27);
  spineShape.quadraticCurveTo(-0.04, 0.12, -0.14, 0.02);
  spineShape.closePath();
  const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  spineGeo.translate(0, 0, -0.018);
  // Orient blade along Y-Z plane (extrude X thickness)
  spineGeo.rotateY(Math.PI / 2);

  // Sweeping feathered fin geometry for shoulders & tail
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(0.24, 0.18, 0.46, -0.08);
  finShape.quadraticCurveTo(0.22, -0.1, 0.05, -0.18);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.006,
    bevelThickness: 0.006,
  });
  finGeo.translate(0, 0, -0.012);

  // Sculpted Imperial Chinese Dragon Head (+Z forward)
  const headGroup = new THREE.Group();

  // Cranium + tapered sculpted snout bridge
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), jadeMat);
  cranium.scale.set(1.06, 0.92, 1.28);
  cranium.position.set(0, 0.04, -0.04);
  addInkOutline(cranium, 1.06);
  headGroup.add(cranium);

  const snoutBridge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.22, 0.48, 8),
    jadeMat,
  );
  snoutBridge.rotation.x = Math.PI / 2;
  snoutBridge.scale.set(1.12, 1, 0.72);
  snoutBridge.position.set(0, 0.02, 0.26);
  addInkOutline(snoutBridge, 1.06);
  headGroup.add(snoutBridge);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), emeraldLightMat);
  noseTip.scale.set(1.18, 0.78, 0.95);
  noseTip.position.set(0, 0.025, 0.49);
  addInkOutline(noseTip, 1.06);
  headGroup.add(noseTip);

  // Articulated jaw hinge (positive rotation.x swings +Z jaw downward to open wide!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.04, 0.02);

  const lowerJaw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.18, 0.46, 8),
    bellyMat,
  );
  lowerJaw.rotation.x = Math.PI / 2 + 0.14;
  lowerJaw.scale.set(1.04, 1, 0.45);
  lowerJaw.position.set(0, -0.1, 0.22);
  addInkOutline(lowerJaw, 1.06);
  jawPivot.add(lowerJaw);

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.26), crimsonMat);
  tongue.position.set(0, -0.035, 0.26);
  tongue.rotation.x = 0.14;
  jawPivot.add(tongue);

  headGroup.add(jawPivot);
  headGroup.userData.jawPivot = jawPivot;

  [-0.085, 0.085].forEach((fx) => {
    const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 5), ivoryMat);
    upperFang.position.set(fx, -0.055, 0.43);
    upperFang.rotation.x = Math.PI;
    headGroup.add(upperFang);

    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 5), ivoryMat);
    lowerFang.position.set(fx * 0.85, -0.055, 0.37);
    jawPivot.add(lowerFang);

    // Flared imperial nostrils
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 7), goldMat);
    nostril.position.set(fx * 1.25, 0.09, 0.47);
    headGroup.add(nostril);
  });

  // Flowing golden mane ruff around back of head
  for (let m = 0; m < 7; m++) {
    const ang = -Math.PI * 0.55 + (m / 6) * Math.PI * 1.1;
    const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 5), m % 2 === 0 ? goldMat : crimsonMat);
    ruff.position.set(Math.sin(ang) * 0.24, Math.cos(ang) * 0.21 + 0.04, -0.22);
    ruff.rotation.x = -0.82;
    ruff.rotation.z = -ang;
    addInkOutline(ruff, 1.07);
    headGroup.add(ruff);
  }

  // Branching golden antlers, brow ridges, glowing eyes & sweeping whiskers
  [-1, 1].forEach((side) => {
    // Expressive emerald-gold brow ridge
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.22), goldMat);
    brow.position.set(side * 0.17, 0.17, 0.17);
    brow.rotation.z = side * -0.28;
    brow.rotation.y = side * 0.22;
    addInkOutline(brow, 1.06);
    headGroup.add(brow);

    // Glowing eye + slit pupil
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 9, 9), eyeMat);
    eye.position.set(side * 0.175, 0.105, 0.2);
    headGroup.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), pupilMat);
    pupil.scale.set(0.5, 1.2, 0.6);
    pupil.position.set(side * 0.215, 0.105, 0.23);
    headGroup.add(pupil);

    // Main curved antler + side tine
    const antlerStem = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.56, 6), goldMat);
    antlerStem.position.set(side * 0.13, 0.33, -0.18);
    antlerStem.rotation.x = -0.78;
    antlerStem.rotation.z = side * -0.24;
    addInkOutline(antlerStem, 1.07);
    headGroup.add(antlerStem);

    const antlerTine = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.24, 5), goldMat);
    antlerTine.position.set(side * 0.19, 0.35, -0.14);
    antlerTine.rotation.x = -0.3;
    antlerTine.rotation.z = side * -0.58;
    addInkOutline(antlerTine, 1.07);
    headGroup.add(antlerTine);

    // Sinuous swept-back golden whisker ribbon
    const whisker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.005, 0.72, 6),
      goldMat,
    );
    whisker.position.set(side * 0.34, -0.02, 0.15);
    whisker.rotation.z = side * -1.24;
    whisker.rotation.y = side * -0.62;
    whisker.rotation.x = 0.18;
    headGroup.add(whisker);
  });

  group.add(headGroup);
  group.userData.head = headGroup;

  // Continuous overlapping serpentine body segments (20 segments -> fluid S-curve ribbon)
  const bodySegments: THREE.Group[] = [];
  const segCount = 20;
  for (let i = 0; i < segCount; i++) {
    const segGroup = new THREE.Group();
    const t = i / (segCount - 1);
    const r = THREE.MathUtils.lerp(0.285, 0.075, Math.pow(t, 0.92));

    // Elongated overlapping scale torso
    const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), jadeMat);
    bodyMesh.scale.set(0.95, 0.92, 1.58);
    addInkOutline(bodyMesh, 1.06);
    segGroup.add(bodyMesh);

    // Golden plated underbelly ridge
    const belly = new THREE.Mesh(new THREE.SphereGeometry(r * 0.76, 10, 8), bellyMat);
    belly.scale.set(0.86, 0.45, 1.48);
    belly.position.set(0, -r * 0.56, 0);
    segGroup.add(belly);

    // Swept flame-shaped dorsal spine
    const dorsalScale = THREE.MathUtils.lerp(1.18, 0.45, t);
    const spine = new THREE.Mesh(spineGeo, i % 3 === 0 ? crimsonMat : goldMat);
    spine.scale.setScalar(dorsalScale);
    spine.position.set(0, r * 0.85, 0);
    addInkOutline(spine, 1.06);
    segGroup.add(spine);

    // Sweeping feathered shoulder/hip cloud fins
    if (i === 2 || i === 11) {
      const finScale = i === 2 ? 1.15 : 0.82;
      [-1, 1].forEach((side) => {
        const fin = new THREE.Mesh(finGeo, emeraldLightMat);
        fin.scale.set(side * finScale, finScale, finScale);
        fin.position.set(side * r * 0.72, 0.04, 0.05);
        fin.rotation.y = side * -0.58;
        fin.rotation.z = side * 0.25;
        addInkOutline(fin, 1.07);
        segGroup.add(fin);
      });
    }

    // 4 articulated dragon limbs with golden claws tucked in flight
    if (i === 4 || i === 13) {
      const legScale = i === 4 ? 1.0 : 0.82;
      [-1, 1].forEach((side) => {
        const leg = new THREE.Group();
        const thigh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055 * legScale, 0.04 * legScale, 0.28 * legScale, 6),
          jadeMat,
        );
        thigh.rotation.z = side * 0.72;
        thigh.rotation.x = 0.45;
        addInkOutline(thigh, 1.07);
        leg.add(thigh);

        const claw = new THREE.Mesh(
          new THREE.ConeGeometry(0.048 * legScale, 0.16 * legScale, 4),
          goldMat,
        );
        claw.position.set(side * 0.11 * legScale, -0.13 * legScale, -0.09 * legScale);
        claw.rotation.x = -1.2;
        addInkOutline(claw, 1.07);
        leg.add(claw);

        leg.position.set(side * (r * 0.78), -r * 0.28, 0);
        segGroup.add(leg);
      });
    }

    // Ornate fanned flame tail plume on final segment
    if (i === segCount - 1) {
      [-0.28, 0, 0.28].forEach((ang, fIdx) => {
        const plume = new THREE.Mesh(
          new THREE.ConeGeometry(0.07, 0.48 - Math.abs(ang) * 0.35, 5),
          fIdx === 1 ? crimsonMat : goldMat,
        );
        plume.position.set(Math.sin(ang) * 0.06, 0.03, -0.22);
        plume.rotation.x = -Math.PI / 2 - 0.18;
        plume.rotation.z = -ang;
        addInkOutline(plume, 1.07);
        segGroup.add(plume);
      });
    }

    segGroup.position.set(0, 0, -(i + 1) * 0.28);
    group.add(segGroup);
    bodySegments.push(segGroup);
  }
  group.userData.bodySegments = bodySegments;

  return group;
}

export interface BoardLifeProps {
  root: THREE.Group;
  sakuraPetals: THREE.InstancedMesh;
  petalSeeds: Array<{
    x: number;
    y: number;
    z: number;
    speedY: number;
    swayAmp: number;
    swayFreq: number;
    phase: number;
    scale: number;
  }>;
  streetLanternMat: THREE.MeshToonMaterial;
  streetLanternHalos: THREE.MeshBasicMaterial[];
  lanternPositions: Array<[number, number, number]>;
}

/**
 * Builds living Peking twilight accents:
 * - Ornate crimson street lantern posts lining the plazas
 * - Instanced fluttering monochrome sakura blossom petals
 */
export function buildBoardLifeProps(): BoardLifeProps {
  const root = new THREE.Group();
  root.name = 'board_life_props';

  // Ornate Street Lantern Posts cleanly clear of avenues
  const streetLanternMat = createToonMaterial(0xef4444, {
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
  });
  const streetLanternHalos: THREE.MeshBasicMaterial[] = [];
  const poleMat = createToonMaterial(0x7f1d1d);
  const goldMat = createToonMaterial(0xfacc15);

  const lanternPositions: Array<[number, number, number]> = [
    [0, -2.55, 0],
    [0, 2.55, Math.PI],
    [-2.55, 0, Math.PI / 2],
    [2.55, 0, -Math.PI / 2],
    [-6.5, -2.8, 0.8],
    [6.5, -2.8, -0.8],
    [-6.5, 2.8, 2.3],
    [6.5, 2.8, -2.3],
  ];

  lanternPositions.forEach(([lx, lz, rotY]) => {
    const post = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 1.38, 8), poleMat);
    pole.position.y = 0.69;
    pole.castShadow = true;
    addInkOutline(pole, 1.07);
    post.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.32), goldMat);
    arm.position.set(0, 1.34, 0.14);
    post.add(arm);

    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), streetLanternMat);
    globe.scale.set(1, 1.25, 1);
    globe.position.set(0, 1.16, 0.26);
    addInkOutline(globe, 1.07);
    post.add(globe);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), haloMat);
    halo.position.set(0, 1.16, 0.26);
    post.add(halo);
    streetLanternHalos.push(haloMat);

    post.position.set(lx, 0, lz);
    post.rotation.y = rotY;
    root.add(post);
  });

  // Instanced Fluttering Sakura Blossom Petals (uniform monochrome sakura pink)
  const petalCount = 85;
  const petalGeo = new THREE.PlaneGeometry(0.18, 0.13);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xf9a8d4,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const sakuraPetals = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  sakuraPetals.frustumCulled = false;

  const petalSeeds: BoardLifeProps['petalSeeds'] = [];
  for (let i = 0; i < petalCount; i++) {
    const s = ((i * 7919) % 1000) / 1000;
    const s2 = ((i * 3571) % 1000) / 1000;
    petalSeeds.push({
      x: -18 + s * 36,
      y: 0.6 + s2 * 7.5,
      z: -18 + (((i * 6263) % 1000) / 1000) * 36,
      speedY: 0.32 + (i % 5) * 0.08,
      swayAmp: 0.45 + (i % 4) * 0.18,
      swayFreq: 0.8 + (i % 3) * 0.35,
      phase: i * 0.73,
      scale: 0.7 + (i % 4) * 0.22,
    });
  }
  root.add(sakuraPetals);

  return {
    root,
    sakuraPetals,
    petalSeeds,
    streetLanternMat,
    streetLanternHalos,
    lanternPositions,
  };
}


