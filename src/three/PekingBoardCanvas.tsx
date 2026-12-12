import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BOARD_NODES,
  findShortestPath,
  getReachableDestinations,
} from '../game/boardGraph.ts';
import { DRAGON_INFO } from '../game/constants.ts';
import {
  getActivePlayer,
  getLegalDragonTargets,
  getReachableRickshawTargets,
} from '../game/engine.ts';
import { DragonColor, GameState, LocationId } from '../game/types.ts';
import { createToonMaterial } from './celMaterials.ts';
import {
  buildBoardLifeProps,
  buildCherryBlossomTrees,
  buildChineseDragonMesh,
  buildGuideDragonMesh,
  buildMiniCityHouses,
  buildRickshawPawnMesh,
  buildWitnessBuildingMesh,
  buildWoodenDieMesh,
  createBoardSurfaceTexture,
} from './models.ts';

export type CameraPreset = 'overview' | 'orbit' | 'zenith' | 'follow';
export type LightingMode = 'auto' | 'twilight' | 'day';

interface PekingBoardCanvasProps {
  gameState: GameState;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  autoFollowCamera: boolean;
  lightingMode: LightingMode;
  guideTargetLocationId: LocationId | null;
  guideTrigger: number;
  boardIntroTrigger?: number;
  getBoardIntroAudioTime?: () => number | null;
  canLocalInteract: boolean;
  onPresetAutoChange?: (preset: CameraPreset) => void;
  onBoardIntroComplete?: () => void;
  onRollDiceClick: () => void;
  onSelectTargetNode: (nodeId: string) => void;
  onSelectAccuseDragon: (nodeId: string) => void;
  onSelectRickshawTarget: (nodeId: string) => void;
  onSelectDragonTarget: (nodeId: string) => void;
  onSelectDragonToMove: (dragon: DragonColor) => void;
}

const _targetCamPos = new THREE.Vector3();
const _targetControlsLook = new THREE.Vector3();
const _guidePos = new THREE.Vector3();
const _guideLook = new THREE.Vector3();
const _guideTangent = new THREE.Vector3();
const _guidePerp = new THREE.Vector3();
const _guideSegPos = new THREE.Vector3();
const _guideSegLook = new THREE.Vector3();
const _petalDummy = new THREE.Object3D();
const _colTwilightBg = new THREE.Color(0x0b0f1d);
const _colDayBg = new THREE.Color(0x87bce8);
const _colTwilightTerrain = new THREE.Color(0x13182b);
const _colDayTerrain = new THREE.Color(0x94c578);
const _colHemiSkyTwilight = new THREE.Color(0x9cb4eb);
const _colHemiSkyDay = new THREE.Color(0xf0f9ff);
const _colHemiGroundTwilight = new THREE.Color(0x3a261c);
const _colHemiGroundDay = new THREE.Color(0x7c5d3a);
const _colKeyTwilight = new THREE.Color(0xa6bcf0);
const _colKeyDay = new THREE.Color(0xfff7e6);
const _colRimTwilight = new THREE.Color(0x7ca6f7);
const _colRimDay = new THREE.Color(0xe0f2fe);

// Exact YXZ Euler angles so face N points straight UP (+Y) on buildWoodenDieMesh
const DIE_TOP_EULER: Record<number, [number, number]> = {
  1: [0, 0], // +Y up
  2: [-Math.PI / 2, 0], // +Z up
  3: [0, Math.PI / 2], // +X up
  4: [0, -Math.PI / 2], // -X up
  5: [Math.PI / 2, 0], // -Z up
  6: [Math.PI, 0], // -Y up
};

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
  autoFollowCamera,
  lightingMode,
  guideTargetLocationId,
  guideTrigger,
  boardIntroTrigger = 0,
  getBoardIntroAudioTime,
  canLocalInteract,
  onPresetAutoChange,
  onBoardIntroComplete,
  onRollDiceClick,
  onSelectTargetNode,
  onSelectAccuseDragon,
  onSelectRickshawTarget,
  onSelectDragonTarget,
  onSelectDragonToMove,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const stateRef = useRef(gameState);
  const interactRef = useRef(canLocalInteract);
  const autoFollowRef = useRef(autoFollowCamera);
  const lightingModeRef = useRef<LightingMode>(lightingMode);
  const presetRef = useRef<{ preset: CameraPreset; recentering: boolean }>({
    preset: cameraPreset,
    recentering: true,
  });
  const guideRequestRef = useRef<{ locId: LocationId | null; seq: number }>({
    locId: guideTargetLocationId,
    seq: guideTrigger,
  });
  const introRequestRef = useRef<number>(boardIntroTrigger);

  const callbacksRef = useRef({
    getBoardIntroAudioTime,
    onPresetAutoChange,
    onBoardIntroComplete,
    onRollDiceClick,
    onSelectTargetNode,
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
    lightingModeRef.current = lightingMode;
  }, [lightingMode]);

  useEffect(() => {
    autoFollowRef.current = autoFollowCamera;
  }, [autoFollowCamera]);

  useEffect(() => {
    callbacksRef.current = {
      getBoardIntroAudioTime,
      onPresetAutoChange,
      onBoardIntroComplete,
      onRollDiceClick,
      onSelectTargetNode,
      onSelectAccuseDragon,
      onSelectRickshawTarget,
      onSelectDragonTarget,
      onSelectDragonToMove,
    };
  }, [
    getBoardIntroAudioTime,
    onPresetAutoChange,
    onBoardIntroComplete,
    onRollDiceClick,
    onSelectTargetNode,
    onSelectAccuseDragon,
    onSelectRickshawTarget,
    onSelectDragonTarget,
    onSelectDragonToMove,
  ]);

  useEffect(() => {
    presetRef.current = { preset: cameraPreset, recentering: true };
  }, [cameraPreset, cameraTrigger]);

  useEffect(() => {
    guideRequestRef.current = { locId: guideTargetLocationId, seq: guideTrigger };
  }, [guideTargetLocationId, guideTrigger]);

  useEffect(() => {
    introRequestRef.current = boardIntroTrigger;
  }, [boardIntroTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f1d);
    scene.fog = new THREE.FogExp2(0x0b0f1d, 0.01);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 175);
    camera.position.set(0, 26, 25);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 6;
    controls.maxDistance = 62;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minPolarAngle = 0.04;
    controls.target.set(0, 0, 0);

    // Cancel automatic angle snapping immediately whenever the user orbits/zooms/pans manually
    controls.addEventListener('start', () => {
      presetRef.current.recentering = false;
    });

    // Dynamic Daylight / Twilight 3-point lighting
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x7c5d3a, 1.4);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e6, 2.1);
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

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Real warm non-shadow PointLights that bathe streets, eaves, and pawns in warm amber light in Twilight!
    const lanternPointSpecs: Array<[number, number, number, number]> = [
      [0, 1.9, -3.2, 0xff9436],
      [0, 1.9, 3.2, 0xff9436],
      [-9.5, 2.3, -9.5, 0xffa64d],
      [9.5, 2.3, 9.5, 0xffa64d],
    ];
    const streetPointLights = lanternPointSpecs.map(([x, y, z, color]) => {
      const pt = new THREE.PointLight(color, 0, 19, 1.4);
      pt.position.set(x, y, z);
      scene.add(pt);
      return pt;
    });

    // Dedicated warm brass lantern light attached to the active rickshaw
    const activePawnLight = new THREE.PointLight(0xffb84d, 0, 11.5, 1.5);
    activePawnLight.position.set(0, 1.5, 0);
    scene.add(activePawnLight);

    // Outer terrace extending seamlessly into fog
    const outerTerrain = new THREE.Mesh(
      new THREE.CylinderGeometry(84, 84, 0.6, 36),
      createToonMaterial(0x13182b),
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

    // Mini neighborhood courtyard houses, monochrome cherry blossoms & street lanterns
    const cityHouses = buildMiniCityHouses(maxAniso);
    scene.add(cityHouses);

    const cherryTrees = buildCherryBlossomTrees();
    scene.add(cherryTrees);

    const lifeProps = buildBoardLifeProps();
    scene.add(lifeProps.root);

    // Flying Emerald Guide Dragon (initially hidden until user picks a location in the witness memo)
    const guideDragon = buildGuideDragonMesh();
    guideDragon.visible = false;
    scene.add(guideDragon);

    // Interactive Node Hit Pads & Glowing Destination Halos
    const clickableTargets: THREE.Object3D[] = [];
    const nodeRings = new Map<string, THREE.Mesh>();
    const nodeInnerRings = new Map<string, THREE.Mesh>();
    const witnessBuildings: THREE.Group[] = [];

    // 8 Witness Locations (clickable directly on building facade/roof too!)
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
      building.lookAt(0, 0, 0);
      building.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.layers.enable(1);
          child.userData = { clickKind: 'node', nodeId: locId };
          clickableTargets.push(child);
        }
      });
      scene.add(building);
      witnessBuildings.push(building);
    });

    const hitPadMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.05,
      depthWrite: false,
    });
    const generousHitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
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
        padGeo = new THREE.CylinderGeometry(0.75, 0.8, 0.06, 4);
      } else if (node.type === 'rickshaw') {
        padGeo = new THREE.CylinderGeometry(0.96, 1.0, 0.06, 16);
      } else if (node.type === 'location') {
        padGeo = new THREE.CylinderGeometry(0.95, 1.02, 0.1, 16);
        padMat = locPadMat;
      } else if (node.type === 'center') {
        padGeo = new THREE.CylinderGeometry(1.75, 1.8, 0.06, 24);
      } else {
        padGeo = new THREE.CylinderGeometry(0.72, 0.76, 0.05, 14);
      }

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.receiveShadow = true;
      if (node.type === 'diamond') pad.rotation.y = Math.PI / 4;
      pad.userData = { clickKind: 'node', nodeId: node.id };
      pad.layers.enable(1);
      tileGroup.add(pad);
      clickableTargets.push(pad);

      const hitCylinder = new THREE.Mesh(
        new THREE.CylinderGeometry(1.28, 1.28, 0.26, 16),
        generousHitMat,
      );
      hitCylinder.position.y = 0.08;
      hitCylinder.userData = { clickKind: 'node', nodeId: node.id };
      hitCylinder.layers.enable(1);
      tileGroup.add(hitCylinder);
      clickableTargets.push(hitCylinder);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 1.18, 28),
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

      const innerRing = new THREE.Mesh(
        new THREE.CircleGeometry(0.74, 24),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.24,
        }),
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.075;
      innerRing.visible = false;
      tileGroup.add(innerRing);
      nodeInnerRings.set(node.id, innerRing);

      scene.add(tileGroup);
    });

    // 3D Carved Wooden Die floating over Place Centrale / active view
    const woodenDie = buildWoodenDieMesh(maxAniso);
    woodenDie.rotation.order = 'YXZ';
    woodenDie.position.set(0, 3.05, 0);
    woodenDie.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.layers.enable(1);
        child.userData = { clickKind: 'die' };
        clickableTargets.push(child);
      }
    });
    scene.add(woodenDie);

    const dieShadowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      }),
    );
    dieShadowRing.rotation.x = -Math.PI / 2;
    dieShadowRing.position.set(0, 0.08, 0);
    scene.add(dieShadowRing);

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

    // Rickshaw Player Pawns + Waypoint Movement Queues
    const pawnMeshes = new Map<string, THREE.Group>();
    const pawnWaypointQueues = new Map<string, string[]>();
    let lastHandledMoveSeq = stateRef.current.lastMovePath?.seq ?? 0;

    stateRef.current.players.forEach((p) => {
      const pawn = buildRickshawPawnMesh(p.colorHex, p.accentHex);
      const n = BOARD_NODES[p.nodeId];
      pawn.position.set(n.x, 0.05, n.z);
      scene.add(pawn);
      pawnMeshes.set(p.id, pawn);
      pawnWaypointQueues.set(p.id, []);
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
    let dieTumbleTimer = 0;
    let dieRevealTimer = 0;

    const isVisibleChain = (obj: THREE.Object3D): boolean => {
      let curr: THREE.Object3D | null = obj;
      while (curr) {
        if (!curr.visible) return false;
        curr = curr.parent;
      }
      return true;
    };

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
      const hits = raycaster
        .intersectObjects(clickableTargets, false)
        .filter((h) => isVisibleChain(h.object));
      hoveredTarget = hits.length > 0 ? hits[0].object : null;

      const st = stateRef.current;
      let pointerAction = false;
      if (hoveredTarget) {
        const ud = hoveredTarget.userData;
        if (ud.clickKind === 'die' && st.phase === 'ROLL_DICE') {
          pointerAction = true;
        } else if (st.phase === 'CHOOSING_PATH' && dieTumbleTimer <= 0) {
          const active = getActivePlayer(st);
          const reachable = getReachableDestinations(
            active.nodeId,
            active.previousNodeId,
            st.remainingSteps,
            st.dragons,
          );
          if (ud.clickKind === 'node') {
            pointerAction = reachable.some((r) => r.nodeId === ud.nodeId);
          } else if (ud.clickKind === 'dragon') {
            pointerAction = reachable.some(
              (r) => r.kind === 'dragon' && r.dragon === ud.dragonColor,
            );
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
      if (moved > 14 || !interactRef.current) return;

      getCanvasPointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster
        .intersectObjects(clickableTargets, false)
        .filter((h) => isVisibleChain(h.object));
      if (hits.length === 0) return;

      const ud = hits[0].object.userData;
      const st = stateRef.current;

      if (ud.clickKind === 'die' && st.phase === 'ROLL_DICE') {
        callbacksRef.current.onRollDiceClick();
        return;
      }

      if (st.phase === 'CHOOSING_PATH' && dieTumbleTimer <= 0) {
        const active = getActivePlayer(st);
        const reachable = getReachableDestinations(
          active.nodeId,
          active.previousNodeId,
          st.remainingSteps,
          st.dragons,
        );
        if (ud.clickKind === 'node') {
          const match = reachable.find((r) => r.nodeId === ud.nodeId);
          if (match) {
            if (match.kind === 'dragon') {
              callbacksRef.current.onSelectAccuseDragon(match.nodeId);
            } else {
              callbacksRef.current.onSelectTargetNode(match.nodeId);
            }
          }
        } else if (ud.clickKind === 'dragon') {
          const match = reachable.find(
            (r) => r.kind === 'dragon' && r.dragon === ud.dragonColor,
          );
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

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Animation tracking state
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastDiceRollKey = `${stateRef.current.turnNumber}:${stateRef.current.currentPlayerIndex}:${stateRef.current.diceValue ?? 'null'}`;
    let prevPhase = stateRef.current.phase;
    let preDragonPreset: CameraPreset = 'orbit';
    let lastGuideSeq = guideRequestRef.current.seq;
    let lastIntroSeq = 0;

    let wasDieVisible = true;
    let twilightFactor = lightingModeRef.current === 'twilight' ? 1 : 0;

    // Track active player displacement to follow smoothly WITHOUT locking user camera rotation/zoom
    const initialActiveNode = BOARD_NODES[getActivePlayer(stateRef.current).nodeId];
    let trackedPlayerX = initialActiveNode.x;
    let trackedPlayerZ = initialActiveNode.z;

    // Jingle-synced Board Entrance Dragon state:
    // Uses the exact same CatmullRomCurve3 arc-length spline & sculpted proportions as guideFlight,
    // circling Place Centrale then lunging toward the camera on the 3.35s crescendo and vanishing on the 4.80s last note.
    const introCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 1.05, -4.8),
        new THREE.Vector3(4.5, 1.65, -2.6),
        new THREE.Vector3(5.0, 2.2, 2.2),
        new THREE.Vector3(1.4, 2.7, 4.8),
        new THREE.Vector3(-3.8, 3.1, 3.2),
        new THREE.Vector3(-4.6, 3.4, -1.6),
        new THREE.Vector3(-1.6, 3.7, -4.3),
        new THREE.Vector3(3.0, 4.05, -2.0),
        new THREE.Vector3(2.8, 4.35, 2.6),
        new THREE.Vector3(0.6, 4.95, 7.0),
        new THREE.Vector3(0.0, 5.75, 11.0),
        new THREE.Vector3(0.15, 6.45, 11.7),
      ],
      false,
      'catmullrom',
      0.45,
    );
    const introSegStepU = Math.min(0.022, 0.46 / Math.max(12, introCurve.getLength()));
    const introFlight = {
      active: false,
      elapsed: 0,
      emergeDuration: 0.36,
      flyDuration: 3.94,
      vanishDuration: 0.5,
      duration: 4.8,
    };

    // Guide Dragon road-following spline flight state
    let guideFlight: {
      active: boolean;
      elapsed: number;
      emergeDuration: number;
      flyDuration: number;
      vanishDuration: number;
      curve: THREE.CatmullRomCurve3 | null;
      pathNodes: string[];
      targetLocId: LocationId | null;
    } = {
      active: false,
      elapsed: 0,
      emergeDuration: 0.48,
      flyDuration: 3.4,
      vanishDuration: 0.58,
      curve: null,
      pathNodes: [],
      targetLocId: null,
    };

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
          frameId = window.setTimeout(cb, 24);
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

      // Enqueue waypoint paths whenever engine records a new movement
      if (st.lastMovePath && st.lastMovePath.seq !== lastHandledMoveSeq) {
        lastHandledMoveSeq = st.lastMovePath.seq;
        const pts = st.lastMovePath.waypoints.slice(1);
        if (pts.length > 0) {
          pawnWaypointQueues.set(st.lastMovePath.playerId, [...pts]);
        }
      }

      // Detect dice roll changes to launch 3D wooden die tumble & FOV reveal window
      const diceKey = `${st.turnNumber}:${st.currentPlayerIndex}:${st.diceValue ?? 'null'}`;
      if (diceKey !== lastDiceRollKey) {
        lastDiceRollKey = diceKey;
        if (st.diceValue !== null) {
          dieTumbleTimer = 0.85;
          dieRevealTimer = 1.65;
        } else {
          dieTumbleTimer = 0;
          dieRevealTimer = 0;
        }
      }

      // Auto-switch to Zenith when choosing a Dragon target, then back to Orbit/prior preset
      if (st.phase !== prevPhase) {
        if (st.phase === 'MOVE_DRAGON_TARGET') {
          preDragonPreset = presetRef.current.preset === 'zenith' ? 'orbit' : presetRef.current.preset;
          presetRef.current = { preset: 'zenith', recentering: true };
          callbacksRef.current.onPresetAutoChange?.('zenith');
        } else if (prevPhase === 'MOVE_DRAGON_TARGET') {
          const restore = preDragonPreset || 'orbit';
          presetRef.current = { preset: restore, recentering: true };
          callbacksRef.current.onPresetAutoChange?.(restore);
        }
        prevPhase = st.phase;
      }

      // Trigger 6-second Board Entrance Dragon Animation around Place Centrale -> Attack Lunge
      if (introRequestRef.current > 0 && introRequestRef.current !== lastIntroSeq) {
        lastIntroSeq = introRequestRef.current;
        introFlight.active = true;
        introFlight.elapsed = 0;
        guideFlight.active = false;
        guideDragon.position.set(0, 0, 0);
        guideDragon.rotation.set(0, 0, 0);
        guideDragon.visible = true;
        camera.position.set(0, 12.8, 21.5);
        controls.target.set(0, 1.3, 0);
      } else if (introRequestRef.current === 0 && introFlight.active) {
        // Skipped externally
        introFlight.active = false;
        guideDragon.visible = false;
        const headGroup = guideDragon.userData.head as THREE.Group | undefined;
        const jawPivot = headGroup?.userData.jawPivot as THREE.Group | undefined;
        if (jawPivot) jawPivot.rotation.x = 0;
        presetRef.current = { preset: 'orbit', recentering: true };
        callbacksRef.current.onPresetAutoChange?.('orbit');
      }

      // Trigger Emerald Guide Dragon Flight along Peking roads from active player -> witness in Orbit tracking view
      if (
        !introFlight.active &&
        guideRequestRef.current.seq !== lastGuideSeq &&
        guideRequestRef.current.locId
      ) {
        lastGuideSeq = guideRequestRef.current.seq;
        const targetLocId = guideRequestRef.current.locId;
        // Pass empty blocker map so the flying air-serpent always traces the real Peking street network
        const pathIds =
          findShortestPath(
            activePlayer.nodeId,
            targetLocId,
            { red: '', green: '', blue: '', gold: '' },
            true,
          ) ?? [
            activePlayer.nodeId,
            targetLocId,
          ];
        const curvePts: THREE.Vector3[] = [];
        pathIds.forEach((nId, i) => {
          const bn = BOARD_NODES[nId];
          const progress = pathIds.length > 1 ? i / (pathIds.length - 1) : 1;
          const arcY =
            i === 0
              ? 1.15
              : i === pathIds.length - 1
                ? 2.25
                : 1.9 + Math.sin(progress * Math.PI) * 1.45;
          curvePts.push(new THREE.Vector3(bn.x, arcY, bn.z));
        });
        if (curvePts.length === 1) {
          curvePts.push(curvePts[0].clone().add(new THREE.Vector3(0.4, 1.5, 0.4)));
        }
        guideFlight = {
          active: true,
          elapsed: 0,
          emergeDuration: 0.48,
          flyDuration: Math.max(2.6, Math.min(4.6, pathIds.length * 0.45)),
          vanishDuration: 0.58,
          curve: new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.45),
          pathNodes: pathIds,
          targetLocId,
        };
        guideDragon.position.set(0, 0, 0);
        guideDragon.rotation.set(0, 0, 0);
        guideDragon.visible = true;
        presetRef.current = { preset: 'orbit', recentering: true };
        callbacksRef.current.onPresetAutoChange?.('orbit');
      }

      // 0. Smooth Day <-> Twilight Ambience Transition (Manual or Automatic Cycle)
      const targetTwilight =
        lightingModeRef.current === 'twilight'
          ? 1
          : lightingModeRef.current === 'day'
            ? 0
            : 0.5 - 0.5 * Math.cos(elapsed * 0.13);

      twilightFactor = THREE.MathUtils.damp(twilightFactor, targetTwilight, 3.2, delta);
      const bgCol = scene.background as THREE.Color;
      bgCol.lerpColors(_colDayBg, _colTwilightBg, twilightFactor);
      const fog = scene.fog as THREE.FogExp2;
      fog.color.copy(bgCol);
      fog.density = THREE.MathUtils.lerp(0.0055, 0.0115, twilightFactor);
      (outerTerrain.material as THREE.MeshToonMaterial).color.lerpColors(
        _colDayTerrain,
        _colTwilightTerrain,
        twilightFactor,
      );
      hemiLight.color.lerpColors(_colHemiSkyDay, _colHemiSkyTwilight, twilightFactor);
      hemiLight.groundColor.lerpColors(
        _colHemiGroundDay,
        _colHemiGroundTwilight,
        twilightFactor,
      );
      hemiLight.intensity = THREE.MathUtils.lerp(1.48, 0.58, twilightFactor);
      keyLight.color.lerpColors(_colKeyDay, _colKeyTwilight, twilightFactor);
      keyLight.intensity = THREE.MathUtils.lerp(2.15, 0.88, twilightFactor);
      rimLight.color.lerpColors(_colRimDay, _colRimTwilight, twilightFactor);
      rimLight.intensity = THREE.MathUtils.lerp(0.55, 0.72, twilightFactor);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.16, 0.98, twilightFactor);

      // Real PointLights cast warm pools across nearby eaves, cobblestones, and pawns in Twilight
      const streetLampIntensity = THREE.MathUtils.lerp(0, 4.4, twilightFactor);
      for (let i = 0; i < streetPointLights.length; i++) {
        streetPointLights[i].intensity = streetLampIntensity;
      }
      activePawnLight.intensity = THREE.MathUtils.lerp(0, 5.2, twilightFactor);

      witnessBuildings.forEach((b) => {
        const mats = b.userData.twilightGlowMats as THREE.MeshToonMaterial[] | undefined;
        mats?.forEach((m, idx) => {
          m.emissiveIntensity = THREE.MathUtils.lerp(
            idx === 0 ? 0.14 : 0.08,
            idx === 0 ? 1.45 : 1.05,
            twilightFactor,
          );
        });
      });
      const miniLanternMat = cityHouses.userData.miniLanternMat as
        | THREE.MeshToonMaterial
        | undefined;
      if (miniLanternMat) {
        miniLanternMat.emissiveIntensity = THREE.MathUtils.lerp(0.14, 1.2, twilightFactor);
      }
      const houseWindowMat = cityHouses.userData.houseWindowMat as
        | THREE.MeshToonMaterial
        | undefined;
      if (houseWindowMat) {
        houseWindowMat.emissiveIntensity = THREE.MathUtils.lerp(0.1, 0.9, twilightFactor);
      }
      const blossomMats = cherryTrees.userData.blossomMats as
        | THREE.MeshToonMaterial[]
        | undefined;
      blossomMats?.forEach((m) => {
        m.emissiveIntensity = THREE.MathUtils.lerp(0.02, 0.09, twilightFactor);
      });
      lifeProps.streetLanternMat.emissiveIntensity = THREE.MathUtils.lerp(
        0.18,
        1.55,
        twilightFactor,
      );
      lifeProps.streetLanternHalos.forEach((h) => {
        h.opacity = THREE.MathUtils.lerp(0.02, 0.44, twilightFactor);
      });

      // Animate falling monochrome sakura blossom petals
      for (let i = 0; i < lifeProps.petalSeeds.length; i++) {
        const seed = lifeProps.petalSeeds[i];
        const py = (((seed.y - elapsed * seed.speedY) % 7.5) + 7.5) % 7.5 + 0.25;
        const px = seed.x + Math.sin(elapsed * seed.swayFreq + seed.phase) * seed.swayAmp;
        const pz =
          seed.z + Math.cos(elapsed * seed.swayFreq * 0.8 + seed.phase) * seed.swayAmp;
        _petalDummy.position.set(px, py, pz);
        _petalDummy.rotation.set(
          elapsed * 1.4 + seed.phase,
          elapsed * 0.9 + seed.phase,
          Math.sin(elapsed * 1.8 + seed.phase) * 0.7,
        );
        _petalDummy.scale.setScalar(seed.scale);
        _petalDummy.updateMatrix();
        lifeProps.sakuraPetals.setMatrixAt(i, _petalDummy.matrix);
      }
      lifeProps.sakuraPetals.instanceMatrix.needsUpdate = true;

      // 1. Update Destination Halo Rings
      nodeRings.forEach((ring) => {
        ring.visible = false;
      });
      nodeInnerRings.forEach((ir) => {
        ir.visible = false;
      });

      const pulseScale = 1 + Math.sin(elapsed * 4.5) * 0.08;

      if (interactRef.current && st.phase === 'CHOOSING_PATH' && dieTumbleTimer <= 0) {
        const reachable = getReachableDestinations(
          activePlayer.nodeId,
          activePlayer.previousNodeId,
          st.remainingSteps,
          st.dragons,
        );
        reachable.forEach((target) => {
          const ring = nodeRings.get(target.nodeId);
          const inner = nodeInnerRings.get(target.nodeId);
          const hex =
            target.kind === 'witness'
              ? 0x2dd4bf
              : target.kind === 'dragon'
                ? 0xef4444
                : 0xfacc15;
          if (ring) {
            ring.visible = true;
            ring.scale.setScalar(pulseScale);
            (ring.material as THREE.MeshBasicMaterial).color.setHex(hex);
          }
          if (inner) {
            inner.visible = true;
            (inner.material as THREE.MeshBasicMaterial).color.setHex(hex);
          }
        });
      } else if (interactRef.current && st.phase === 'PICK_RICKSHAW_TARGET') {
        const targets = getReachableRickshawTargets(st);
        targets.forEach((id) => {
          const ring = nodeRings.get(id);
          const inner = nodeInnerRings.get(id);
          if (ring) {
            ring.visible = true;
            ring.scale.setScalar(pulseScale);
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
          }
          if (inner) {
            inner.visible = true;
            (inner.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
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
          const inner = nodeInnerRings.get(id);
          if (ring) {
            ring.visible = true;
            ring.scale.setScalar(pulseScale);
            (ring.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
          }
          if (inner) {
            inner.visible = true;
            (inner.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
          }
        });
      }

      // Jingle-synced Board Entrance Dragon Animation (same spline aesthetic as guide dragon, finishing on the last note at 4.80s)
      if (introFlight.active) {
        const audioTime = callbacksRef.current.getBoardIntroAudioTime?.() ?? null;
        if (audioTime !== null && audioTime >= 0) {
          introFlight.elapsed = Math.max(introFlight.elapsed + delta * 0.25, audioTime);
        } else {
          introFlight.elapsed += delta;
        }

        const tSec = introFlight.elapsed;
        const emergeP = THREE.MathUtils.clamp(tSec / introFlight.emergeDuration, 0, 1);
        const flyRaw =
          (tSec - introFlight.emergeDuration) / introFlight.flyDuration;
        const flyP = THREE.MathUtils.clamp(flyRaw, 0, 1);
        const uHead =
          flyP < 0.5
            ? 2 * flyP * flyP
            : 1 - Math.pow(-2 * flyP + 2, 2) / 2;
        const vanishStart = introFlight.emergeDuration + introFlight.flyDuration;
        const vanishP =
          tSec > vanishStart
            ? THREE.MathUtils.clamp((tSec - vanishStart) / introFlight.vanishDuration, 0, 1)
            : 0;

        introCurve.getPointAt(uHead, _guidePos);
        introCurve.getTangentAt(uHead, _guideTangent);
        _guidePerp.set(-_guideTangent.z, 0, _guideTangent.x);
        if (_guidePerp.lengthSq() > 0.0001) {
          _guidePerp.normalize();
        } else {
          _guidePerp.set(1, 0, 0);
        }

        const lungeP =
          tSec > 3.15 ? THREE.MathUtils.clamp((tSec - 3.15) / 1.15, 0, 1) : 0;
        const flyEnvelope = Math.sin(uHead * Math.PI);
        const headSway =
          Math.sin(elapsed * 7.6) * 0.52 * (1 - lungeP * 0.7) * Math.max(0.25, flyEnvelope);
        const headBob =
          Math.cos(elapsed * 5.2) * 0.28 * (1 - lungeP * 0.65) +
          (emergeP < 1 ? (1 - emergeP) * -0.55 : 0) +
          vanishP * 2.3;
        const vanishSwirl =
          vanishP * Math.sin(vanishP * Math.PI * 4) * (1 - vanishP) * 0.85;

        _guidePos.addScaledVector(_guidePerp, headSway + vanishSwirl);
        _guidePos.y += headBob;

        const jawOpen =
          tSec < 3.1
            ? 0.06 + Math.sin(elapsed * 5.0) * 0.03
            : vanishP <= 0
              ? THREE.MathUtils.clamp((tSec - 3.1) / 0.45, 0, 1) * 0.78 +
                Math.sin(elapsed * 16) * 0.04
              : THREE.MathUtils.lerp(0.78, 0, vanishP);

        const headGroup = guideDragon.userData.head as THREE.Group | undefined;
        if (headGroup) {
          const jawPivot = headGroup.userData.jawPivot as THREE.Group | undefined;
          if (jawPivot) jawPivot.rotation.x = jawOpen;
          headGroup.position.copy(_guidePos);
          const emergeScale =
            emergeP < 1 ? Math.max(0.04, emergeP * (1.15 - 0.15 * emergeP)) : 1;
          const vanishScale = Math.max(0.001, 1 - vanishP);
          headGroup.scale.setScalar(emergeScale * vanishScale);

          if (vanishP > 0.04) {
            headGroup.rotation.y += delta * 6.5;
            headGroup.rotation.x = -0.35;
          } else if (lungeP > 0.2) {
            _guideLook.copy(_guidePos).add(_guideTangent);
            _guideLook.lerp(
              camera.position,
              THREE.MathUtils.clamp((lungeP - 0.2) / 0.45, 0, 1),
            );
            headGroup.lookAt(_guideLook);
            headGroup.rotateZ(Math.sin(elapsed * 7.6) * 0.12 * (1 - lungeP * 0.5));
          } else {
            _guideLook.copy(_guidePos).add(_guideTangent);
            headGroup.lookAt(_guideLook);
            headGroup.rotateZ(Math.sin(elapsed * 7.6) * 0.24 * flyEnvelope);
          }
        }

        const dragonSegs = guideDragon.userData.bodySegments as THREE.Group[] | undefined;
        const segTotal = dragonSegs?.length ?? 20;
        dragonSegs?.forEach((seg, sIdx) => {
          const uSeg = Math.max(0, uHead - (sIdx + 1) * introSegStepU);
          introCurve.getPointAt(uSeg, _guideSegPos);
          introCurve.getTangentAt(uSeg, _guideSegLook);
          _guidePerp.set(-_guideSegLook.z, 0, _guideSegLook.x);
          if (_guidePerp.lengthSq() > 0.0001) {
            _guidePerp.normalize();
          } else {
            _guidePerp.set(1, 0, 0);
          }

          const segEnv = 0.22 + 0.78 * Math.sin(uSeg * Math.PI);
          const segSway =
            Math.sin(elapsed * 7.6 - (sIdx + 1) * 0.44) * 0.56 * segEnv;
          const segBob =
            Math.cos(elapsed * 5.2 - (sIdx + 1) * 0.4) * 0.3 * segEnv;
          _guideSegPos.addScaledVector(_guidePerp, segSway);
          _guideSegPos.y += segBob + vanishP * 2.0;

          const segEmerge = THREE.MathUtils.clamp(
            (tSec - sIdx * 0.018) / 0.24,
            0,
            1,
          );
          const segVanish = THREE.MathUtils.clamp(
            1 - Math.max(0, vanishP * 1.25 - (segTotal - 1 - sIdx) * 0.018),
            0,
            1,
          );
          seg.position.copy(_guideSegPos);
          seg.scale.setScalar(Math.max(0.001, segEmerge * segVanish));
          _guideSegLook.add(_guideSegPos);
          seg.lookAt(_guideSegLook);
        });

        if (tSec >= introFlight.duration) {
          introFlight.active = false;
          guideDragon.visible = false;
          const jawPivot = headGroup?.userData.jawPivot as THREE.Group | undefined;
          if (jawPivot) jawPivot.rotation.x = 0;
          presetRef.current = { preset: 'orbit', recentering: true };
          callbacksRef.current.onPresetAutoChange?.('orbit');
          callbacksRef.current.onBoardIntroComplete?.();
        }
      } else if (guideFlight.active && guideFlight.curve) {
        // Highlight Guided Dragon path & animate elusive road-following serpentine Emerald Guide Dragon
        guideFlight.elapsed += delta;
        const emergeP = THREE.MathUtils.clamp(
          guideFlight.elapsed / guideFlight.emergeDuration,
          0,
          1,
        );
        const flyRaw =
          (guideFlight.elapsed - guideFlight.emergeDuration) /
          guideFlight.flyDuration;
        const flyP = THREE.MathUtils.clamp(flyRaw, 0, 1);
        const uHead =
          flyP < 0.5
            ? 2 * flyP * flyP
            : 1 - Math.pow(-2 * flyP + 2, 2) / 2;
        const vanishStart = guideFlight.emergeDuration + guideFlight.flyDuration;
        const vanishP =
          guideFlight.elapsed > vanishStart
            ? THREE.MathUtils.clamp(
                (guideFlight.elapsed - vanishStart) / guideFlight.vanishDuration,
                0,
                1,
              )
            : 0;

        // Pulse emerald breadcrumbs along shortest walkable street route
        guideFlight.pathNodes.forEach((nId, idx) => {
          const isTarget = idx === guideFlight.pathNodes.length - 1;
          const ring = nodeRings.get(nId);
          const inner = nodeInnerRings.get(nId);
          if (ring && !ring.visible) {
            ring.visible = true;
            ring.scale.setScalar(isTarget ? pulseScale * 1.18 : 0.72);
            (ring.material as THREE.MeshBasicMaterial).color.setHex(
              isTarget ? 0x10b981 : 0x6ee7b7,
            );
          }
          if (inner && !inner.visible) {
            inner.visible = true;
            (inner.material as THREE.MeshBasicMaterial).color.setHex(
              isTarget ? 0x34d399 : 0xa7f3d0,
            );
          }
        });

        guideFlight.curve.getPointAt(uHead, _guidePos);
        guideFlight.curve.getTangentAt(uHead, _guideTangent);
        _guidePerp.set(-_guideTangent.z, 0, _guideTangent.x);
        if (_guidePerp.lengthSq() > 0.0001) {
          _guidePerp.normalize();
        } else {
          _guidePerp.set(1, 0, 0);
        }

        const flyEnvelope = Math.sin(uHead * Math.PI);
        const headSway =
          Math.sin(elapsed * 7.8) * 0.62 * flyEnvelope +
          (1 - emergeP) * Math.cos(emergeP * Math.PI * 2.5) * 0.45;
        const headBob =
          Math.cos(elapsed * 5.2) * 0.34 * flyEnvelope +
          (emergeP < 1 ? (1 - emergeP) * -0.6 : 0) +
          vanishP * 2.4;
        const vanishSwirl = vanishP * Math.sin(vanishP * Math.PI * 4) * (1 - vanishP) * 0.85;

        _guidePos.addScaledVector(_guidePerp, headSway + vanishSwirl);
        _guidePos.y += headBob;

        const headGroup = guideDragon.userData.head as THREE.Group | undefined;
        if (headGroup) {
          const jawPivot = headGroup.userData.jawPivot as THREE.Group | undefined;
          if (jawPivot) jawPivot.rotation.x = 0.06;
          headGroup.position.copy(_guidePos);
          const emergeScale =
            emergeP < 1 ? Math.max(0.04, emergeP * (1.15 - 0.15 * emergeP)) : 1;
          const vanishScale = Math.max(0.001, 1 - vanishP);
          headGroup.scale.setScalar(emergeScale * vanishScale);

          if (vanishP > 0.02) {
            headGroup.rotation.y += delta * 6.5;
            headGroup.rotation.x = -0.35;
          } else {
            _guideLook.copy(_guidePos).add(_guideTangent);
            headGroup.lookAt(_guideLook);
            headGroup.rotateZ(Math.sin(elapsed * 7.8) * 0.24 * flyEnvelope);
          }
        }

        const dragonSegs = guideDragon.userData.bodySegments as THREE.Group[] | undefined;
        const segTotal = dragonSegs?.length ?? 20;
        dragonSegs?.forEach((seg, sIdx) => {
          const uSeg = Math.max(0, uHead - (sIdx + 1) * 0.017);
          guideFlight.curve!.getPointAt(uSeg, _guideSegPos);
          guideFlight.curve!.getTangentAt(uSeg, _guideSegLook);
          _guidePerp.set(-_guideSegLook.z, 0, _guideSegLook.x);
          if (_guidePerp.lengthSq() > 0.0001) {
            _guidePerp.normalize();
          } else {
            _guidePerp.set(1, 0, 0);
          }

          const segEnv = 0.22 + 0.78 * Math.sin(uSeg * Math.PI);
          const segSway = Math.sin(elapsed * 7.8 - (sIdx + 1) * 0.44) * 0.64 * segEnv;
          const segBob = Math.cos(elapsed * 5.2 - (sIdx + 1) * 0.4) * 0.34 * segEnv;
          _guideSegPos.addScaledVector(_guidePerp, segSway);
          _guideSegPos.y += segBob + vanishP * 2.1;

          const segEmerge = THREE.MathUtils.clamp(
            (guideFlight.elapsed - sIdx * 0.022) / 0.26,
            0,
            1,
          );
          const segVanish = THREE.MathUtils.clamp(
            1 - Math.max(0, vanishP * 1.25 - (segTotal - 1 - sIdx) * 0.018),
            0,
            1,
          );
          seg.position.copy(_guideSegPos);
          seg.scale.setScalar(Math.max(0.001, segEmerge * segVanish));
          _guideSegLook.add(_guideSegPos);
          seg.lookAt(_guideSegLook);
        });

        if (vanishP >= 1) {
          guideFlight.active = false;
          guideDragon.visible = false;
          presetRef.current = { preset: 'orbit', recentering: true };
          callbacksRef.current.onPresetAutoChange?.('orbit');
        }
      }

      // Compute active player position for both FOV die placement & camera tracking
      const activePawnPre = pawnMeshes.get(activePlayer.id);
      const prePx = activePawnPre
        ? activePawnPre.position.x
        : BOARD_NODES[activePlayer.nodeId].x;
      const prePz = activePawnPre
        ? activePawnPre.position.z
        : BOARD_NODES[activePlayer.nodeId].z;
      const prePyaw = activePawnPre ? activePawnPre.rotation.y : 0;

      // Keep active rickshaw brass PointLight right over the active player
      activePawnLight.position.set(prePx, 1.55, prePz);

      // 2. Animate 3D Wooden Die in the Active Player's Field of View, then hide smoothly
      if (dieRevealTimer > 0) {
        dieRevealTimer = Math.max(0, dieRevealTimer - delta);
      }

      const showDieForPhase =
        !(introFlight.active && introFlight.elapsed < 4.3) &&
        (st.phase === 'ROLL_DICE' ||
          st.diceValue === null ||
          ((st.phase === 'CHOOSING_PATH' || st.phase === 'ARRIVED_LOCATION_CHOICE') &&
            (dieTumbleTimer > 0 || dieRevealTimer > 0)));

      let targetDieX = 0;
      let targetDieZ = 0;
      if (presetRef.current.preset === 'follow') {
        targetDieX = THREE.MathUtils.clamp(prePx + Math.sin(prePyaw) * 2.1, -15, 15);
        targetDieZ = THREE.MathUtils.clamp(prePz + Math.cos(prePyaw) * 2.1, -15, 15);
      } else if (presetRef.current.preset === 'orbit') {
        targetDieX = THREE.MathUtils.clamp(prePx + (prePx > 0 ? -1.4 : 1.4), -15, 15);
        targetDieZ = THREE.MathUtils.clamp(prePz + (prePz > 0 ? -1.4 : 1.4), -15, 15);
      }

      if (showDieForPhase) {
        if (!wasDieVisible) {
          woodenDie.position.x = targetDieX;
          woodenDie.position.z = targetDieZ;
          woodenDie.visible = true;
        }
        wasDieVisible = true;
        const s = THREE.MathUtils.damp(woodenDie.scale.x, 1, 10, delta);
        woodenDie.scale.setScalar(s);
        woodenDie.position.x = THREE.MathUtils.damp(woodenDie.position.x, targetDieX, 9, delta);
        woodenDie.position.z = THREE.MathUtils.damp(woodenDie.position.z, targetDieZ, 9, delta);
        dieShadowRing.position.set(woodenDie.position.x, 0.08, woodenDie.position.z);

        if (st.phase === 'ROLL_DICE' || st.diceValue === null) {
          woodenDie.position.y = 2.85 + Math.sin(elapsed * 2.8) * 0.22;
          woodenDie.rotation.x += delta * 1.1;
          woodenDie.rotation.y += delta * 1.65;
          woodenDie.rotation.z += delta * 0.7;
          dieShadowRing.visible = interactRef.current && st.phase === 'ROLL_DICE';
          (dieShadowRing.material as THREE.MeshBasicMaterial).opacity =
            0.35 + Math.sin(elapsed * 4) * 0.2;
        } else if (dieTumbleTimer > 0) {
          dieTumbleTimer = Math.max(0, dieTumbleTimer - delta);
          const progress = 1 - dieTumbleTimer / 0.85;
          woodenDie.position.y = 2.85 + Math.sin(progress * Math.PI) * 2.2;
          woodenDie.rotation.x += delta * 15;
          woodenDie.rotation.y += delta * 19;
          woodenDie.rotation.z += delta * 11;
          dieShadowRing.visible = false;
        } else {
          const [targetRx, targetRz] = DIE_TOP_EULER[st.diceValue] ?? [0, 0];
          woodenDie.position.y = THREE.MathUtils.damp(
            woodenDie.position.y,
            2.55 + Math.sin(elapsed * 2.0) * 0.08,
            8,
            delta,
          );
          woodenDie.rotation.x = THREE.MathUtils.damp(woodenDie.rotation.x, targetRx, 10, delta);
          woodenDie.rotation.z = THREE.MathUtils.damp(woodenDie.rotation.z, targetRz, 10, delta);
          woodenDie.rotation.y += delta * 0.45;
          dieShadowRing.visible = false;
        }
      } else {
        wasDieVisible = false;
        dieShadowRing.visible = false;
        const s = THREE.MathUtils.damp(woodenDie.scale.x, 0.001, 11, delta);
        woodenDie.scale.setScalar(s);
        if (s < 0.03) {
          woodenDie.visible = false;
        }
      }

      // 3. Group players sharing the same node
      const nodeOccupants = new Map<string, string[]>();
      st.players.forEach((p) => {
        if (p.status === 'eliminated') return;
        const arr = nodeOccupants.get(p.nodeId) ?? [];
        arr.push(p.id);
        nodeOccupants.set(p.nodeId, arr);
      });

      // 4. Move Rickshaw Pawns along queued waypoints & swing hanging lanterns
      st.players.forEach((p, pIdx) => {
        const pawn = pawnMeshes.get(p.id);
        if (!pawn) return;
        pawn.visible = p.status !== 'eliminated';
        if (!pawn.visible) return;

        const queue = pawnWaypointQueues.get(p.id) ?? [];
        let tx: number;
        let tz: number;

        if (queue.length > 0) {
          const nextWaypoint = BOARD_NODES[queue[0]];
          tx = nextWaypoint.x;
          tz = nextWaypoint.z;
          const distToWp = Math.hypot(tx - pawn.position.x, tz - pawn.position.z);
          if (distToWp < 0.35) {
            queue.shift();
          }
          const speed = Math.max(8.5, queue.length * 4.5);
          pawn.position.x = THREE.MathUtils.damp(pawn.position.x, tx, speed, delta);
          pawn.position.z = THREE.MathUtils.damp(pawn.position.z, tz, speed, delta);
        } else {
          const node = BOARD_NODES[p.nodeId];
          const occupants = nodeOccupants.get(p.nodeId) ?? [p.id];
          const slotIdx = occupants.indexOf(p.id);
          const spreadRadius = occupants.length > 1 ? 0.62 : 0;
          const angleOffset = (slotIdx / Math.max(occupants.length, 1)) * Math.PI * 2;
          tx = node.x + Math.cos(angleOffset) * spreadRadius;
          tz = node.z + Math.sin(angleOffset) * spreadRadius;

          pawn.position.x = THREE.MathUtils.damp(pawn.position.x, tx, 8.5, delta);
          pawn.position.z = THREE.MathUtils.damp(pawn.position.z, tz, 8.5, delta);
        }

        const dx = tx - pawn.position.x;
        const dz = tz - pawn.position.z;
        const dist = Math.hypot(dx, dz);
        const isMoving = dist > 0.08 || queue.length > 0;

        const bounce = isMoving
          ? Math.abs(Math.sin(elapsed * 14)) * 0.14
          : p.id === activePlayer.id
            ? Math.sin(elapsed * 3.5) * 0.05
            : 0;
        pawn.position.y = 0.05 + bounce;

        const hangingLantern = pawn.userData.hangingLantern as THREE.Group | undefined;
        if (hangingLantern) {
          hangingLantern.rotation.z =
            Math.sin(elapsed * 2.8 + pIdx) * (isMoving ? 0.24 : 0.07);
          hangingLantern.rotation.x = isMoving
            ? -0.18 + Math.cos(elapsed * 5.2) * 0.08
            : Math.cos(elapsed * 2.1 + pIdx) * 0.04;
        }
        const pLanternMat = pawn.userData.lanternMat as
          | THREE.MeshToonMaterial
          | undefined;
        if (pLanternMat) {
          pLanternMat.emissiveIntensity = THREE.MathUtils.lerp(
            0.22,
            1.4,
            twilightFactor,
          );
        }
        const pHaloMat = pawn.userData.lanternHaloMat as
          | THREE.MeshBasicMaterial
          | undefined;
        if (pHaloMat) {
          pHaloMat.opacity = THREE.MathUtils.lerp(0.04, 0.45, twilightFactor);
        }

        if (dist > 0.06) {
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
      });

      // 5. Animate the 4 Chinese Dragons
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

      // 6. Camera Modes (free orbit angle/zoom preserved + smooth recenter only when requested)
      const activePawn = pawnMeshes.get(activePlayer.id);
      const px = activePawn ? activePawn.position.x : BOARD_NODES[activePlayer.nodeId].x;
      const pz = activePawn ? activePawn.position.z : BOARD_NODES[activePlayer.nodeId].z;
      const pyaw = activePawn ? activePawn.rotation.y : 0;

      controls.minPolarAngle = presetRef.current.preset === 'zenith' ? 0.04 : 0.12;
      controls.maxPolarAngle = Math.PI / 2.1;

      if (introFlight.active) {
        const lungeCameraP =
          introFlight.elapsed > 2.95
            ? THREE.MathUtils.clamp((introFlight.elapsed - 2.95) / 1.35, 0, 1)
            : 0;
        _targetCamPos.set(
          0,
          THREE.MathUtils.lerp(13.2, 7.6, lungeCameraP),
          THREE.MathUtils.lerp(21.5, 18.2, lungeCameraP),
        );
        _targetControlsLook.set(
          0,
          THREE.MathUtils.lerp(1.6, 4.4, lungeCameraP),
          THREE.MathUtils.lerp(0, 7.0, lungeCameraP),
        );
        const introLerp = 1 - Math.exp(-3.8 * delta);
        camera.position.lerp(_targetCamPos, introLerp);
        controls.target.lerp(_targetControlsLook, introLerp);
        trackedPlayerX = px;
        trackedPlayerZ = pz;
      } else if (guideFlight.active) {
        // Track the flying Emerald Dragon in an elevated, wide Orbit view so streets & destination stay clear
        _targetControlsLook.set(_guidePos.x, 1.3, _guidePos.z);
        const gOffX = _guidePos.x > 4 ? -9.5 : _guidePos.x < -4 ? 9.5 : 3.5;
        const gOffZ = _guidePos.z > 6 ? 19.5 : 22.0;
        _targetCamPos.set(_guidePos.x + gOffX, 22.5, _guidePos.z + gOffZ);
        const guideLerp = 1 - Math.exp(-3.6 * delta);
        camera.position.lerp(_targetCamPos, guideLerp);
        controls.target.lerp(_targetControlsLook, guideLerp);
        trackedPlayerX = px;
        trackedPlayerZ = pz;
      } else if (presetRef.current.recentering) {
        if (presetRef.current.preset === 'overview') {
          _targetControlsLook.set(0, 0, 0);
          _targetCamPos.set(0, 27, 25);
        } else if (presetRef.current.preset === 'orbit') {
          _targetControlsLook.set(px, 0.7, pz);
          const offX = px > 4 ? -7.5 : px < -4 ? 7.5 : 0;
          const offZ = pz > 6 ? 14.5 : 16.5;
          _targetCamPos.set(px + offX, 17.5, pz + offZ);
        } else if (presetRef.current.preset === 'zenith') {
          _targetControlsLook.set(0, 0, 0);
          _targetCamPos.set(0, 42.5, 2.2);
        } else {
          const fwdX = Math.sin(pyaw);
          const fwdZ = Math.cos(pyaw);
          _targetControlsLook.set(px + fwdX * 3.8, 1.0, pz + fwdZ * 3.8);
          _targetCamPos.set(
            THREE.MathUtils.clamp(px - fwdX * 10.2, -26, 26),
            8.4,
            THREE.MathUtils.clamp(pz - fwdZ * 10.2, -26, 26),
          );
        }

        const camLerp = 1 - Math.exp(-5.2 * delta);
        camera.position.lerp(_targetCamPos, camLerp);
        controls.target.lerp(_targetControlsLook, camLerp);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.14 &&
          controls.target.distanceTo(_targetControlsLook) < 0.14
        ) {
          presetRef.current.recentering = false;
        }
        trackedPlayerX = px;
        trackedPlayerZ = pz;
      } else if (
        autoFollowRef.current &&
        (presetRef.current.preset === 'orbit' || presetRef.current.preset === 'follow')
      ) {
        // Translate BOTH controls.target AND camera.position by player movement delta:
        // keeps player followed while preserving user's custom orbit angle & zoom level!
        const dpx = px - trackedPlayerX;
        const dpz = pz - trackedPlayerZ;
        if (Math.abs(dpx) > 0.001 || Math.abs(dpz) > 0.001) {
          const stepLerp = 1 - Math.exp(-7.5 * delta);
          const shiftX = dpx * stepLerp;
          const shiftZ = dpz * stepLerp;
          controls.target.x += shiftX;
          controls.target.z += shiftZ;
          camera.position.x += shiftX;
          camera.position.z += shiftZ;
          trackedPlayerX += shiftX;
          trackedPlayerZ += shiftZ;
        }
      } else {
        trackedPlayerX = px;
        trackedPlayerZ = pz;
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

  return (
    <div ref={mountRef} className="w-full h-full relative">
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#22110E] p-6 text-center">
          <div className="max-w-md rounded-2xl border-2 border-amber-400/50 bg-[#2D1611] p-6 space-y-3 shadow-2xl">
            <h2 className="font-display text-xl font-bold text-amber-300">
              Accélération graphique indisponible
            </h2>
            <p className="text-sm text-amber-100/90">
              Votre navigateur PC bloque WebGL. Activez l’accélération matérielle dans les paramètres du navigateur puis rechargez la page.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
