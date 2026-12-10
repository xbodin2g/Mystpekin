import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOARD_NODES, getStepOptions } from '../game/boardGraph.ts';
import { DRAGON_INFO } from '../game/constants.ts';
import { getActivePlayer, getLegalDragonTargets, getReachableRickshawTargets } from '../game/engine.ts';
import { DragonColor, GameState, LocationId } from '../game/types.ts';
import { createToonMaterial } from './celMaterials.ts';
import {
  buildChineseDragonMesh,
  buildMiniCityHouses,
  buildRickshawPawnMesh,
  buildWitnessBuildingMesh,
  createBoardSurfaceTexture,
} from './models.ts';

export type CameraPreset = 'overview' | 'follow' | 'witness';

interface PekingBoardCanvasProps {
  gameState: GameState;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  canLocalInteract: boolean;
  onSelectNextNode: (nodeId: string) => void;
  onSelectAccuseDragon: (nodeId: string) => void;
  onSelectRickshawTarget: (nodeId: string) => void;
  onSelectDragonTarget: (nodeId: string) => void;
  onSelectDragonToMove: (dragon: DragonColor) => void;
}

const _vec3 = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetControlsLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const PekingBoardCanvas: React.FC<PekingBoardCanvasProps> = ({
  gameState,
  cameraPreset,
  cameraTrigger,
  canLocalInteract,
  onSelectNextNode,
  onSelectAccuseDragon,
  onSelectRickshawTarget,
  onSelectDragonTarget,
  onSelectDragonToMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef(gameState);
  const interactRef = useRef(canLocalInteract);
  const presetRef = useRef<{ preset: CameraPreset; active: boolean }>({
    preset: cameraPreset,
    active: true,
  });

  const callbacksRef = useRef({
    onSelectNextNode,
    onSelectAccuseDragon,
    onSelectRickshawTarget,
    onSelectDragonTarget,
    onSelectDragonToMove,
  });

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    interactRef.current = canLocalInteract;
  }, [canLocalInteract]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectNextNode,
      onSelectAccuseDragon,
      onSelectRickshawTarget,
      onSelectDragonTarget,
      onSelectDragonToMove,
    };
  }, [
    onSelectNextNode,
    onSelectAccuseDragon,
    onSelectRickshawTarget,
    onSelectDragonTarget,
    onSelectDragonToMove,
  ]);

  useEffect(() => {
    presetRef.current = { preset: cameraPreset, active: true };
  }, [cameraPreset, cameraTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x121624);
    scene.fog = new THREE.FogExp2(0x121624, 0.0115);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 160);
    camera.position.set(0, 26, 26);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 12;
    controls.maxDistance = 46;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.28;
    controls.target.set(0, 0, 0);

    controls.addEventListener('start', () => {
      presetRef.current.active = false;
    });

    // Warm Twilight Peking 3-point lighting so BD gouache textures & ink lines pop vibrantly
    const hemiLight = new THREE.HemisphereLight(0xbcd0ff, 0x4b3528, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 1.95);
    keyLight.position.set(16, 28, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -24;
      keyLight.shadow.camera.right = 24;
      keyLight.shadow.camera.top = 24;
      keyLight.shadow.camera.bottom = -24;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Outer twilight terrace extending seamlessly into fog
    const outerTerrain = new THREE.Mesh(
      new THREE.CylinderGeometry(80, 80, 0.6, 36),
      createToonMaterial(0x192036),
    );
    outerTerrain.position.y = -0.65;
    scene.add(outerTerrain);

    // Board slab
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const boardTexture = createBoardSurfaceTexture(maxAniso);
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(42, 0.6, 42),
      [
        createToonMaterial(0x7f1d1d),
        createToonMaterial(0x7f1d1d),
        new THREE.MeshToonMaterial({ map: boardTexture }),
        createToonMaterial(0x450a0a),
        createToonMaterial(0x7f1d1d),
        createToonMaterial(0x7f1d1d),
      ],
    );
    boardMesh.position.y = -0.3;
    boardMesh.receiveShadow = true;
    scene.add(boardMesh);

    // Mini neighborhood courtyard houses
    const cityHouses = buildMiniCityHouses(maxAniso);
    scene.add(cityHouses);

    // 8 Witness Locations
    // Bijouterie & Salon de Beauté sit INSET between their inner entrance node (±11.8) and the outer road (±18.2)
    const locationIds: LocationId[] = [
      'palais_jade',
      'laverie',
      'marche',
      'salon_beaute',
      'port',
      'restaurant',
      'temple',
      'bijouterie',
    ];
    locationIds.forEach((locId) => {
      const node = BOARD_NODES[locId];
      const building = buildWitnessBuildingMesh(locId, maxAniso);
      if (locId === 'bijouterie') {
        building.position.set(-14.7, 0, 0);
      } else if (locId === 'salon_beaute') {
        building.position.set(14.7, 0, 0);
      } else {
        const len = Math.hypot(node.x, node.z) || 1;
        const offsetX = (node.x / len) * 2.65;
        const offsetZ = (node.z / len) * 2.65;
        building.position.set(node.x + offsetX, 0, node.z + offsetZ);
      }
      // Face toward center of Peking
      building.lookAt(0, 0, 0);
      scene.add(building);
    });

    // Interactive Node Hit Pads & Highlight Rings (transparent pads let the painted BD board tiles shine!)
    const clickableTargets: THREE.Object3D[] = [];
    const nodeRings = new Map<string, THREE.Mesh>();

    const hitPadMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    });
    const locPadMat = createToonMaterial(0xfacc15, {
      transparent: true,
      opacity: 0.85,
    });

    Object.values(BOARD_NODES).forEach((node) => {
      const tileGroup = new THREE.Group();
      tileGroup.position.set(node.x, 0.02, node.z);

      let padGeo: THREE.BufferGeometry;
      let padMat: THREE.Material = hitPadMat;
      if (node.type === 'diamond') {
        padGeo = new THREE.CylinderGeometry(0.7, 0.75, 0.06, 4);
      } else if (node.type === 'rickshaw') {
        padGeo = new THREE.CylinderGeometry(0.92, 0.96, 0.06, 16);
      } else if (node.type === 'location') {
        padGeo = new THREE.CylinderGeometry(0.88, 0.94, 0.09, 16);
        padMat = locPadMat;
      } else if (node.type === 'center') {
        padGeo = new THREE.CylinderGeometry(1.75, 1.8, 0.06, 24);
      } else {
        padGeo = new THREE.CylinderGeometry(0.62, 0.66, 0.05, 14);
      }

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.receiveShadow = true;
      if (node.type === 'diamond') pad.rotation.y = Math.PI / 4;
      pad.userData = { clickKind: 'node', nodeId: node.id };
      pad.layers.enable(1);
      tileGroup.add(pad);
      clickableTargets.push(pad);

      // Highlight ring for valid choices
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.05, 24),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.92,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      ring.visible = false;
      tileGroup.add(ring);
      nodeRings.set(node.id, ring);

      scene.add(tileGroup);
    });

    // Direction Arrow Indicators (up to 6 reusable 3D arrows shown at intersections!)
    const arrowPool: THREE.Group[] = [];
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.6);
    arrowShape.lineTo(-0.42, -0.15);
    arrowShape.lineTo(-0.18, -0.15);
    arrowShape.lineTo(-0.18, -0.55);
    arrowShape.lineTo(0.18, -0.55);
    arrowShape.lineTo(0.18, -0.15);
    arrowShape.lineTo(0.42, -0.15);
    arrowShape.closePath();

    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    arrowGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 6; i++) {
      const arrowGroup = new THREE.Group();
      const mat = createToonMaterial(0xfacc15, {
        emissive: 0xeab308,
        emissiveIntensity: 0.5,
      });
      const mesh = new THREE.Mesh(arrowGeo, mat);
      mesh.layers.enable(1);
      arrowGroup.add(mesh);
      arrowGroup.visible = false;
      scene.add(arrowGroup);
      arrowPool.push(arrowGroup);
      clickableTargets.push(mesh);
    }

    // 4 Chinese Dragons
    const dragonMeshes = new Map<DragonColor, THREE.Group>();
    const dragonTargetPos = new Map<DragonColor, THREE.Vector3>();
    (['red', 'green', 'blue', 'gold'] as DragonColor[]).forEach((color) => {
      const mesh = buildChineseDragonMesh(color);
      const startNode = BOARD_NODES[stateRef.current.dragons[color]];
      mesh.position.set(startNode.x, 0.04, startNode.z);
      mesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.layers.enable(1);
          child.userData = { clickKind: 'dragon', dragonColor: color };
          clickableTargets.push(child);
        }
      });
      scene.add(mesh);
      dragonMeshes.set(color, mesh);
      dragonTargetPos.set(color, new THREE.Vector3(startNode.x, 0.04, startNode.z));
    });

    // Rickshaw Player Pawns
    const pawnMeshes = new Map<string, THREE.Group>();
    const pawnLastPos = new Map<string, THREE.Vector3>();
    stateRef.current.players.forEach((p) => {
      const pawn = buildRickshawPawnMesh(p.colorHex, p.accentHex);
      const n = BOARD_NODES[p.nodeId];
      pawn.position.set(n.x, 0.05, n.z);
      scene.add(pawn);
      pawnMeshes.set(p.id, pawn);
      pawnLastPos.set(p.id, new THREE.Vector3(n.x, 0.05, n.z));
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting setup (Layer 1)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let hoveredTarget: THREE.Object3D | null = null;
    let lastMoveCheck = 0;

    const getCanvasPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveCheck < 50) return;
      lastMoveCheck = now;
      if (!interactRef.current) {
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      getCanvasPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      hoveredTarget = hits.length > 0 ? hits[0].object : null;

      const st = stateRef.current;
      let pointerAction = false;
      if (hoveredTarget) {
        const ud = hoveredTarget.userData;
        if (st.phase === 'CHOOSING_PATH') {
          const active = getActivePlayer(st);
          const { openNeighbors, dragonNeighbors } = getStepOptions(
            active.nodeId,
            active.previousNodeId,
            st.dragons,
          );
          if (ud.clickKind === 'arrow' && openNeighbors.includes(ud.nodeId)) {
            pointerAction = true;
          } else if (ud.clickKind === 'node' && openNeighbors.includes(ud.nodeId)) {
            pointerAction = true;
          } else if (
            ud.clickKind === 'dragon' &&
            dragonNeighbors.some((d) => d.dragon === ud.dragonColor)
          ) {
            pointerAction = true;
          }
        } else if (st.phase === 'PICK_RICKSHAW_TARGET' && ud.clickKind === 'node') {
          pointerAction = getReachableRickshawTargets(st).includes(ud.nodeId);
        } else if (st.phase === 'MOVE_DRAGON_TARGET') {
          if (ud.clickKind === 'dragon') pointerAction = true;
          if (ud.clickKind === 'node' && st.pendingDragonToMove) {
            pointerAction = getLegalDragonTargets(st, st.pendingDragonToMove).includes(
              ud.nodeId,
            );
          }
        }
      }
      renderer.domElement.style.cursor = pointerAction ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (moved > 8 || !interactRef.current) return;

      getCanvasPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length === 0) return;

      const ud = hits[0].object.userData;
      const st = stateRef.current;

      if (st.phase === 'CHOOSING_PATH') {
        const active = getActivePlayer(st);
        const { openNeighbors, dragonNeighbors } = getStepOptions(
          active.nodeId,
          active.previousNodeId,
          st.dragons,
        );
        if (
          (ud.clickKind === 'arrow' || ud.clickKind === 'node') &&
          openNeighbors.includes(ud.nodeId)
        ) {
          callbacksRef.current.onSelectNextNode(ud.nodeId);
        } else if (ud.clickKind === 'dragon') {
          const match = dragonNeighbors.find((d) => d.dragon === ud.dragonColor);
          if (match) {
            callbacksRef.current.onSelectAccuseDragon(match.nodeId);
          }
        }
      } else if (st.phase === 'PICK_RICKSHAW_TARGET' && ud.clickKind === 'node') {
        if (getReachableRickshawTargets(st).includes(ud.nodeId)) {
          callbacksRef.current.onSelectRickshawTarget(ud.nodeId);
        }
      } else if (st.phase === 'MOVE_DRAGON_TARGET') {
        if (ud.clickKind === 'dragon') {
          callbacksRef.current.onSelectDragonToMove(ud.dragonColor);
        } else if (ud.clickKind === 'node' && st.pendingDragonToMove) {
          if (
            getLegalDragonTargets(st, st.pendingDragonToMove).includes(ud.nodeId)
          ) {
            callbacksRef.current.onSelectDragonTarget(ud.nodeId);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Animation loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const st = stateRef.current;
      const activePlayer = getActivePlayer(st);

      // 1. Update node highlights & directional 3D arrows
      nodeRings.forEach((ring) => {
        ring.visible = false;
      });
      arrowPool.forEach((a) => {
        a.visible = false;
      });

      if (interactRef.current && st.phase === 'CHOOSING_PATH') {
        const { openNeighbors, dragonNeighbors } = getStepOptions(
          activePlayer.nodeId,
          activePlayer.previousNodeId,
          st.dragons,
        );
        const curNode = BOARD_NODES[activePlayer.nodeId];

        openNeighbors.forEach((nId, idx) => {
          const ring = nodeRings.get(nId);
          if (ring) {
            ring.visible = true;
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
          }
          if (idx < arrowPool.length) {
            const targetNode = BOARD_NODES[nId];
            const arrow = arrowPool[idx];
            arrow.visible = true;
            const mx = (curNode.x + targetNode.x) * 0.5;
            const mz = (curNode.z + targetNode.z) * 0.5;
            arrow.position.set(
              mx,
              0.42 + Math.sin(elapsed * 4.5 + idx) * 0.08,
              mz,
            );
            const angle = Math.atan2(
              targetNode.x - curNode.x,
              targetNode.z - curNode.z,
            );
            arrow.rotation.set(0, angle + Math.PI, 0);
            const arrowMesh = arrow.children[0] as THREE.Mesh;
            arrowMesh.userData = { clickKind: 'arrow', nodeId: nId };
          }
        });

        dragonNeighbors.forEach((dn) => {
          const ring = nodeRings.get(dn.nodeId);
          if (ring) {
            ring.visible = true;
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
          }
        });
      } else if (interactRef.current && st.phase === 'PICK_RICKSHAW_TARGET') {
        const targets = getReachableRickshawTargets(st);
        targets.forEach((id) => {
          const ring = nodeRings.get(id);
          if (ring) {
            ring.visible = true;
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
          }
        });
      } else if (
        interactRef.current &&
        st.phase === 'MOVE_DRAGON_TARGET' &&
        st.pendingDragonToMove
      ) {
        const targets = getLegalDragonTargets(st, st.pendingDragonToMove);
        targets.forEach((id) => {
          const ring = nodeRings.get(id);
          if (ring) {
            ring.visible = true;
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
          }
        });
      }

      // 2. Group players sharing the same node so pawns arrange around the plaza cleanly
      const nodeOccupants = new Map<string, string[]>();
      st.players.forEach((p) => {
        if (p.status === 'eliminated') return;
        const arr = nodeOccupants.get(p.nodeId) ?? [];
        arr.push(p.id);
        nodeOccupants.set(p.nodeId, arr);
      });

      // 3. Smoothly damp Rickshaw Pawn positions, yaw & spinning wheels
      st.players.forEach((p) => {
        const pawn = pawnMeshes.get(p.id);
        if (!pawn) return;
        pawn.visible = p.status !== 'eliminated';
        if (!pawn.visible) return;

        const node = BOARD_NODES[p.nodeId];
        const occupants = nodeOccupants.get(p.nodeId) ?? [p.id];
        const slotIdx = occupants.indexOf(p.id);
        const spreadRadius = occupants.length > 1 ? 0.62 : 0;
        const angleOffset = (slotIdx / Math.max(occupants.length, 1)) * Math.PI * 2;
        const tx = node.x + Math.cos(angleOffset) * spreadRadius;
        const tz = node.z + Math.sin(angleOffset) * spreadRadius;

        const prevPos = pawnLastPos.get(p.id)!;
        const dx = tx - pawn.position.x;
        const dz = tz - pawn.position.z;
        const dist = Math.hypot(dx, dz);

        pawn.position.x = THREE.MathUtils.damp(pawn.position.x, tx, 9, delta);
        pawn.position.z = THREE.MathUtils.damp(pawn.position.z, tz, 9, delta);

        // Bounce subtly when moving or if active turn
        const isMoving = dist > 0.08;
        const bounce = isMoving
          ? Math.abs(Math.sin(elapsed * 14)) * 0.14
          : p.id === activePlayer.id
            ? Math.sin(elapsed * 3.5) * 0.05
            : 0;
        pawn.position.y = 0.05 + bounce;

        if (isMoving) {
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - pawn.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pawn.rotation.y += diff * Math.min(1, delta * 12);

          const wheels = pawn.userData.wheels as THREE.Mesh[] | undefined;
          wheels?.forEach((w) => {
            w.rotation.x += dist * 2.5 * delta * 6;
          });
        }
        prevPos.copy(pawn.position);
      });

      // 4. Animate the 4 Chinese Dragons (festival dance + smooth relocation)
      (['red', 'green', 'blue', 'gold'] as DragonColor[]).forEach((color, idx) => {
        const dMesh = dragonMeshes.get(color);
        if (!dMesh) return;
        const dNode = BOARD_NODES[st.dragons[color]];
        const tPos = dragonTargetPos.get(color)!;
        tPos.set(dNode.x, 0.04, dNode.z);

        dMesh.position.x = THREE.MathUtils.damp(dMesh.position.x, tPos.x, 8, delta);
        dMesh.position.z = THREE.MathUtils.damp(dMesh.position.z, tPos.z, 8, delta);
        dMesh.rotation.y = Math.sin(elapsed * 1.1 + idx * 1.6) * 0.35;

        const segs = dMesh.userData.segments as THREE.Mesh[] | undefined;
        segs?.forEach((seg, sIdx) => {
          seg.position.x = Math.sin(elapsed * 3 + sIdx * 0.8 + idx) * 0.22;
        });
        const head = dMesh.userData.head as THREE.Group | undefined;
        if (head) {
          head.position.y = 1.82 + Math.sin(elapsed * 3.4 + idx) * 0.08;
        }
      });

      // 5. Camera Preset Damping
      if (presetRef.current.active) {
        if (presetRef.current.preset === 'overview') {
          _targetCamPos.set(0, 27, 25);
          _targetControlsLook.set(0, 0, 0);
        } else if (presetRef.current.preset === 'follow') {
          const pNode = BOARD_NODES[activePlayer.nodeId];
          _targetControlsLook.set(pNode.x, 0.8, pNode.z);
          _targetCamPos.set(pNode.x * 0.72, 13.5, pNode.z * 0.72 + 12.5);
        } else {
          const pNode = BOARD_NODES[activePlayer.nodeId];
          _targetControlsLook.set(pNode.x, 1.5, pNode.z);
          _targetCamPos.set(pNode.x * 0.55, 8.5, pNode.z * 0.55 + 8.5);
        }

        camera.position.lerp(_targetCamPos, 1 - Math.exp(-4.5 * delta));
        controls.target.lerp(_targetControlsLook, 1 - Math.exp(-5.5 * delta));

        if (
          camera.position.distanceTo(_targetCamPos) < 0.08 &&
          controls.target.distanceTo(_targetControlsLook) < 0.08
        ) {
          presetRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      boardTexture.dispose();
      scene.environment?.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            const anyMat = m as THREE.MeshBasicMaterial;
            anyMat.map?.dispose();
            m.dispose();
          });
        } else if (mat) {
          const anyMat = mat as THREE.MeshBasicMaterial;
          anyMat.map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full relative" />;
};
