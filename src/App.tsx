import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Dice5,
  Eye,
  HelpCircle,
  Home,
  MapPin,
  Moon,
  Navigation,
  Sparkles,
  Sun,
  SunMoon,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine.ts';
import { voiceService } from './audio/voiceService.ts';
import { AccusationModal } from './components/AccusationModal.tsx';
import { BoxIntroOverlay } from './components/BoxIntroOverlay.tsx';
import { ChineseFireworksCanvas } from './components/ChineseFireworksCanvas.tsx';
import { DeductionDrawer } from './components/DeductionDrawer.tsx';
import { LobbySetup, OnlineLobbyState } from './components/LobbySetup.tsx';
import { MysteryIllustration } from './components/MysteryIllustration.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SuspectPortrait } from './components/SuspectPortrait.tsx';
import { WitnessDecryptModal } from './components/WitnessDecryptModal.tsx';
import {
  pickAiAccusationSuspect,
  pickAiDragonMove,
  pickAiLocationArrivalDecision,
  pickAiNextStep,
  pickAiRickshawTarget,
} from './game/aiAgent.ts';
import { getReachableDestinations } from './game/boardGraph.ts';
import { DETECTIVE_PRESETS, DRAGON_INFO, SUSPECTS, WITNESSES } from './game/constants.ts';
import {
  completeWitnessDecryptionAction,
  confirmPassDevice,
  createInitialGameState,
  getActivePlayer,
  moveDragonToNodeAction,
  moveToTargetNodeAction,
  PlayerSetupConfig,
  resolveIndicCardAction,
  resolveLocationArrivalChoice,
  rollDiceAction,
  selectDragonToMoveAction,
  startAccusationAtDragonAction,
  stepToNodeAction,
  submitAccusationAction,
  teleportViaRickshawAction,
  toggleSuspectEliminatedAction,
} from './game/engine.ts';
import { CURATED_MYSTERIES } from './game/mysteries.ts';
import {
  DecryptionMode,
  DragonColor,
  GameState,
  LocationId,
  Mystery,
  PlayMode,
} from './game/types.ts';
import {
  CameraPreset,
  LightingMode,
  PekingBoardCanvas,
} from './three/PekingBoardCanvas.tsx';

const ALL_MEMO_LOCATIONS: LocationId[] = [
  'palais_jade',
  'laverie',
  'marche',
  'salon_beaute',
  'port',
  'restaurant',
  'temple',
  'bijouterie',
];

const CUSTOM_MYSTERIES_STORAGE_KEY = 'pekin_custom_mysteries_v1';
const CUSTOM_WS_URL_STORAGE_KEY = 'pekin_ws_server_url_v1';

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [customMysteries, setCustomMysteries] = useState<Mystery[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_MYSTERIES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const allMysteries = useMemo(
    () => [...customMysteries, ...CURATED_MYSTERIES],
    [customMysteries],
  );

  const [selectedMystery, setSelectedMystery] = useState<Mystery>(
    CURATED_MYSTERIES[0],
  );
  const [playMode, setPlayMode] = useState<PlayMode>('solo');
  const [decryptionMode, setDecryptionMode] = useState<DecryptionMode>('tactile');
  const [setupPlayers, setSetupPlayers] = useState<PlayerSetupConfig[]>([
    { presetId: DETECTIVE_PRESETS[0].id, name: DETECTIVE_PRESETS[0].name, isAI: false },
    { presetId: DETECTIVE_PRESETS[1].id, name: `${DETECTIVE_PRESETS[1].name} (IA)`, isAI: true },
    { presetId: DETECTIVE_PRESETS[2].id, name: `${DETECTIVE_PRESETS[2].name} (IA)`, isAI: true },
  ]);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('orbit');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [autoFollowCamera, setAutoFollowCamera] = useState(true);
  const [lightingMode, setLightingMode] = useState<LightingMode>('auto');
  const [cameraBubbleOpen, setCameraBubbleOpen] = useState(false);
  const [memoBubbleOpen, setMemoBubbleOpen] = useState(false);
  const [guideTargetLocationId, setGuideTargetLocationId] = useState<LocationId | null>(null);
  const [guideTrigger, setGuideTrigger] = useState(0);
  const [boardIntroTrigger, setBoardIntroTrigger] = useState(0);
  const [boardIntroPlaying, setBoardIntroPlaying] = useState(false);
  const boardJingleRef = useRef<HTMLAudioElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [requestedNotebookTab, setRequestedNotebookTab] = useState<'grid' | 'notes' | 'story'>('grid');
  const [notebookTabSeq, setNotebookTabSeq] = useState(0);
  const [pendingDecodedWitnessId, setPendingDecodedWitnessId] = useState<LocationId | null>(null);
  const [diceSpinning, setDiceSpinning] = useState(false);
  const lastDiceSpinKeyRef = useRef<string>('');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [confirmDragonAccuseNode, setConfirmDragonAccuseNode] = useState<string | null>(null);
  const [customWsUrl, setCustomWsUrl] = useState<string>(() => {
    try {
      return (
        localStorage.getItem(CUSTOM_WS_URL_STORAGE_KEY) ||
        ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_SERVER_URL ?? '')
      );
    } catch {
      return '';
    }
  });

  // Online WebSocket state + resilient reconnect refs
  const clientIdRef = useRef<string>(
    `cli_${Math.random().toString(36).slice(2, 9)}`,
  );
  const wsRef = useRef<WebSocket | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const onlinePlayerRef = useRef<{ playerName: string; presetId: string } | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);

  const [onlineState, setOnlineState] = useState<OnlineLobbyState>({
    connected: false,
    roomCode: null,
    hostClientId: null,
    clientId: clientIdRef.current,
    members: [],
    error: null,
  });

  const handleChangeWsUrl = (val: string) => {
    setCustomWsUrl(val);
    try {
      localStorage.setItem(CUSTOM_WS_URL_STORAGE_KEY, val);
    } catch {
      // ignore
    }
  };

  const connectWebSocket = useCallback((): Promise<WebSocket> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        resolve(wsRef.current);
        return;
      }
      const trimmed = customWsUrl.trim();
      const wsEndpoint = trimmed
        ? trimmed.startsWith('ws://') || trimmed.startsWith('wss://')
          ? trimmed
          : `${trimmed.replace(/^http/, 'ws').replace(/\/$/, '')}/ws`
        : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`;

      const ws = new WebSocket(wsEndpoint);
      let settled = false;
      ws.onopen = () => {
        wsRef.current = ws;
        settled = true;
        setOnlineState((prev) => ({ ...prev, connected: true, error: null }));
        resolve(ws);
      };
      ws.onerror = () => {
        setOnlineState((prev) => ({
          ...prev,
          error:
            'Serveur multijoueur injoignable. Renseignez l’adresse WebSocket d’un serveur Node actif ou jouez en Partie Locale.',
        }));
        if (!settled) {
          settled = true;
          reject(new Error('WS error'));
        }
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room:error') {
            setOnlineState((prev) => ({ ...prev, error: msg.error }));
          } else if (msg.type === 'room:state') {
            roomCodeRef.current = msg.room.code;
            setOnlineState((prev) => ({
              ...prev,
              connected: true,
              roomCode: msg.room.code,
              hostClientId: msg.room.hostClientId,
              members: msg.room.members,
              error: null,
            }));
            if (msg.room.gameState) {
              setGameState((prev) => {
                if (!prev) {
                  setBoardIntroPlaying(true);
                  setBoardIntroTrigger((t) => t + 1);
                }
                return msg.room.gameState;
              });
            }
          }
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        setOnlineState((prev) => ({ ...prev, connected: false }));
        if (!settled) {
          settled = true;
          reject(new Error('WS closed before opening'));
        }
        if (roomCodeRef.current && !intentionalLeaveRef.current) {
          if (reconnectTimerRef.current !== null) {
            window.clearTimeout(reconnectTimerRef.current);
          }
          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;
            if (!roomCodeRef.current || intentionalLeaveRef.current) return;
            void connectWebSocket()
              .then((newWs) => {
                if (!roomCodeRef.current) return;
                newWs.send(
                  JSON.stringify({
                    type: 'room:join',
                    code: roomCodeRef.current,
                    clientId: clientIdRef.current,
                    playerName: onlinePlayerRef.current?.playerName ?? 'Détective',
                    presetId:
                      onlinePlayerRef.current?.presetId ?? DETECTIVE_PRESETS[0].id,
                  }),
                );
              })
              .catch(() => {
                // ignore; retry on next user action if needed
              });
          }, 1000);
        }
      };
    });
  }, [customWsUrl]);

  useEffect(() => {
    return () => {
      intentionalLeaveRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, []);

  const leaveOnlineRoom = useCallback(() => {
    intentionalLeaveRef.current = true;
    roomCodeRef.current = null;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setOnlineState({
      connected: false,
      roomCode: null,
      hostClientId: null,
      clientId: clientIdRef.current,
      members: [],
      error: null,
    });
  }, []);

  const handleMysteryGenerated = (m: Mystery) => {
    const updated = [m, ...customMysteries];
    setCustomMysteries(updated);
    setSelectedMystery(m);
    try {
      localStorage.setItem(CUSTOM_MYSTERIES_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }
  };

  const stopBoardJingle = useCallback(() => {
    if (boardJingleRef.current) {
      boardJingleRef.current.pause();
      boardJingleRef.current.currentTime = 0;
      boardJingleRef.current = null;
    }
  }, []);

  const startBoardEntrance = useCallback(() => {
    stopBoardJingle();
    setBoardIntroPlaying(true);
    setBoardIntroTrigger((t) => t + 1);
    if (!soundEngine.muted) {
      try {
        const audio = new Audio(`${import.meta.env.BASE_URL}assets/aistudio/jingle_b2e2bd3d.mp3`);
        audio.volume = 0.85;
        audio.onended = () => {
          if (boardJingleRef.current === audio) {
            boardJingleRef.current = null;
          }
        };
        boardJingleRef.current = audio;
        void audio.play().catch(() => {});
      } catch {
        // ignore audio decode restrictions
      }
    }
  }, [stopBoardJingle]);

  const skipBoardEntrance = useCallback(() => {
    stopBoardJingle();
    setBoardIntroPlaying(false);
    setBoardIntroTrigger(0);
  }, [stopBoardJingle]);

  useEffect(() => {
    return () => {
      stopBoardJingle();
    };
  }, [stopBoardJingle]);

  const handleStartLocalGame = () => {
    const initial = createInitialGameState({
      playMode,
      decryptionMode,
      mystery: selectedMystery,
      players: setupPlayers,
    });
    setGameState(initial);
    setCameraPreset('orbit');
    setAutoFollowCamera(true);
    setCameraTrigger((t) => t + 1);
    startBoardEntrance();
  };

  const handleCreateOnlineRoom = async (playerName: string, presetId: string) => {
    intentionalLeaveRef.current = false;
    onlinePlayerRef.current = { playerName, presetId };
    try {
      const ws = await connectWebSocket();
      ws.send(
        JSON.stringify({
          type: 'room:create',
          clientId: clientIdRef.current,
          playerName,
          presetId,
          decryptionMode,
          mystery: selectedMystery,
        }),
      );
    } catch {
      // error already stored in onlineState
    }
  };

  const handleJoinOnlineRoom = async (
    code: string,
    playerName: string,
    presetId: string,
  ) => {
    intentionalLeaveRef.current = false;
    onlinePlayerRef.current = { playerName, presetId };
    try {
      const ws = await connectWebSocket();
      ws.send(
        JSON.stringify({
          type: 'room:join',
          code,
          clientId: clientIdRef.current,
          playerName,
          presetId,
        }),
      );
    } catch {
      // error already stored in onlineState
    }
  };

  const sendOnlineAction = async (
    action: string,
    payload: Record<string, unknown> = {},
  ) => {
    try {
      let ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        ws = await connectWebSocket();
        if (roomCodeRef.current) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              code: roomCodeRef.current,
              clientId: clientIdRef.current,
              playerName: onlinePlayerRef.current?.playerName ?? 'Détective',
              presetId: onlinePlayerRef.current?.presetId ?? DETECTIVE_PRESETS[0].id,
            }),
          );
        }
      }
      ws.send(JSON.stringify({ type: 'game:action', action, ...payload }));
    } catch {
      // error stored in onlineState
    }
  };

  // Determine whether the local user controls the current active player
  const activePlayer = gameState ? getActivePlayer(gameState) : null;
  const canLocalInteract = Boolean(
    gameState &&
      activePlayer &&
      !activePlayer.isAI &&
      (gameState.playMode !== 'online' || activePlayer.id === clientIdRef.current),
  );

  // Offline / Local AI Bot Runner
  useEffect(() => {
    if (!gameState || gameState.playMode === 'online') return;
    if (gameState.phase === 'GAME_OVER') return;
    const active = getActivePlayer(gameState);
    if (!active.isAI) return;

    const timer = window.setTimeout(() => {
      setGameState((curr) => {
        if (!curr || curr.phase === 'GAME_OVER') return curr;
        const currActive = getActivePlayer(curr);
        if (!currActive.isAI) return curr;

        switch (curr.phase) {
          case 'ROLL_DICE':
            soundEngine.playDiceRoll();
            return rollDiceAction(curr);
          case 'CHOOSING_PATH': {
            const decision = pickAiNextStep(curr);
            if (decision.type === 'accuse_dragon') {
              return startAccusationAtDragonAction(curr, decision.nodeId);
            }
            soundEngine.playRickshawBell();
            return stepToNodeAction(curr, decision.nodeId);
          }
          case 'ARRIVED_LOCATION_CHOICE':
            return resolveLocationArrivalChoice(
              curr,
              pickAiLocationArrivalDecision(curr),
            );
          case 'PICK_RICKSHAW_TARGET':
            soundEngine.playRickshawBell();
            return teleportViaRickshawAction(curr, pickAiRickshawTarget(curr));
          case 'WITNESS_DECRYPT':
            return completeWitnessDecryptionAction(curr, true);
          case 'INDIC_CARD_MODAL': {
            const move = pickAiDragonMove(curr);
            return resolveIndicCardAction(curr, move.dragon);
          }
          case 'MOVE_DRAGON_TARGET': {
            const move = pickAiDragonMove(curr);
            return moveDragonToNodeAction(
              selectDragonToMoveAction(curr, move.dragon),
              move.targetNodeId,
            );
          }
          case 'ACCUSATION_MODAL': {
            const suspectId = pickAiAccusationSuspect(curr);
            const res = submitAccusationAction(curr, suspectId);
            soundEngine.playGong(res.phase === 'GAME_OVER' && res.winnerId !== null);
            return res;
          }
          default:
            return curr;
        }
      });
    }, 680);

    return () => clearTimeout(timer);
  }, [gameState]);

  // Dispatch helpers (handle both Local and Online cleanly!)
  const dispatchRollDice = () => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playDiceRoll();
    if (gameState.playMode === 'online') {
      sendOnlineAction('rollDice');
    } else {
      setGameState((s) => (s ? rollDiceAction(s) : s));
    }
  };

  const dispatchMoveToTarget = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playRickshawBell();
    if (gameState.playMode === 'online') {
      sendOnlineAction('moveToTargetNode', { nodeId });
    } else {
      setGameState((s) => (s ? moveToTargetNodeAction(s, nodeId) : s));
    }
  };

  const dispatchResolveLocation = (stopHere: boolean) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playCardFlip();
    if (gameState.playMode === 'online') {
      sendOnlineAction('resolveLocation', { stopHere });
    } else {
      setGameState((s) => (s ? resolveLocationArrivalChoice(s, stopHere) : s));
    }
  };

  const dispatchRickshawTeleport = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playRickshawBell();
    if (gameState.playMode === 'online') {
      sendOnlineAction('teleportRickshaw', { nodeId });
    } else {
      setGameState((s) => (s ? teleportViaRickshawAction(s, nodeId) : s));
    }
  };

  const dispatchResolveIndic = () => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playCardFlip();
    if (gameState.playMode === 'online') {
      sendOnlineAction('resolveIndic');
    } else {
      setGameState((s) => (s ? resolveIndicCardAction(s) : s));
    }
  };

  const dispatchSelectDragonToMove = (dragon: DragonColor) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('selectDragonToMove', { dragon });
    } else {
      setGameState((s) => (s ? selectDragonToMoveAction(s, dragon) : s));
    }
  };

  const dispatchMoveDragonToNode = (nodeId: string) => {
    if (!gameState || !canLocalInteract) return;
    soundEngine.playStepTick();
    if (gameState.playMode === 'online') {
      sendOnlineAction('moveDragonToNode', { nodeId });
    } else {
      setGameState((s) => (s ? moveDragonToNodeAction(s, nodeId) : s));
    }
  };

  const dispatchCompleteDecrypt = (autoApply: boolean) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('completeDecrypt', { autoApply });
    } else {
      setGameState((s) => (s ? completeWitnessDecryptionAction(s, autoApply) : s));
    }
  };

  const dispatchConfirmDragonAccuse = (dragonNodeId: string) => {
    setConfirmDragonAccuseNode(null);
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('startAccuse', { nodeId: dragonNodeId });
    } else {
      setGameState((s) => (s ? startAccusationAtDragonAction(s, dragonNodeId) : s));
    }
  };

  const dispatchSubmitAccusation = (suspectId: number) => {
    if (!gameState || !canLocalInteract) return;
    if (gameState.playMode === 'online') {
      sendOnlineAction('submitAccuse', { suspectId });
    } else {
      setGameState((s) => {
        if (!s) return s;
        const next = submitAccusationAction(s, suspectId);
        soundEngine.playGong(next.winnerId !== null);
        return next;
      });
    }
  };

  // Reset pending decoded witness preview whenever leaving WITNESS_DECRYPT or switching witness
  useEffect(() => {
    if (!gameState || gameState.phase !== 'WITNESS_DECRYPT') {
      setPendingDecodedWitnessId(null);
    }
  }, [gameState?.phase, gameState?.activeWitnessId]);

  // Synchronize 850ms 3D wooden die spin window so dock & halos reveal together when die lands
  useEffect(() => {
    if (!gameState) {
      lastDiceSpinKeyRef.current = '';
      setDiceSpinning(false);
      return;
    }
    const key = `${gameState.turnNumber}:${gameState.currentPlayerIndex}:${gameState.diceValue ?? 'null'}`;
    if (key !== lastDiceSpinKeyRef.current) {
      lastDiceSpinKeyRef.current = key;
      if (gameState.diceValue !== null && gameState.phase === 'CHOOSING_PATH') {
        setDiceSpinning(true);
        const timer = window.setTimeout(() => setDiceSpinning(false), 850);
        return () => window.clearTimeout(timer);
      }
      setDiceSpinning(false);
    }
  }, [gameState?.turnNumber, gameState?.currentPlayerIndex, gameState?.diceValue, gameState?.phase]);

  const localNotebookPlayer = useMemo(() => {
    if (!gameState) return null;
    if (gameState.playMode === 'online') {
      return (
        gameState.players.find((p) => p.id === clientIdRef.current) ??
        gameState.players[0]
      );
    }
    if (gameState.playMode === 'solo') {
      return gameState.players.find((p) => !p.isAI) ?? gameState.players[0];
    }
    return getActivePlayer(gameState);
  }, [gameState]);

  // Show the current witness's decoded statement inside Carnet ONLY if the enigma is already solved
  const effectiveNotebookPlayer = useMemo(() => {
    if (!localNotebookPlayer || !gameState) return localNotebookPlayer;
    if (
      gameState.phase !== 'WITNESS_DECRYPT' ||
      !gameState.activeWitnessId ||
      pendingDecodedWitnessId !== gameState.activeWitnessId
    ) {
      return localNotebookPlayer;
    }
    const wId = gameState.activeWitnessId;
    const clue = gameState.mystery.clues[wId];
    const wInfo = WITNESSES[wId];
    if (!clue || !wInfo) return localNotebookPlayer;

    const alreadyHas = localNotebookPlayer.clues.some((c) => c.witnessId === wId);
    const previewClue = {
      witnessId: wId,
      witnessName: wInfo.witnessName,
      locationName: wInfo.locationName,
      kind: clue.kind,
      rawStatement: clue.rawStatement,
      decodedByMode: gameState.decryptionMode,
      trait: clue.kind === 'citizen' ? clue.trait : undefined,
      traitValue: clue.kind === 'citizen' ? clue.traitValue : undefined,
      sawCulprit: clue.kind === 'citizen' ? clue.sawCulprit : undefined,
      liarIds: clue.kind === 'sage' ? clue.liarIds : undefined,
      hidingDragon: clue.kind === 'spy' ? clue.hidingDragon : undefined,
      turnNumber: gameState.turnNumber,
    };

    return {
      ...localNotebookPlayer,
      clues: alreadyHas
        ? localNotebookPlayer.clues
        : [...localNotebookPlayer.clues, previewClue],
      knownLiars:
        clue.kind === 'sage' ? [...clue.liarIds] : localNotebookPlayer.knownLiars,
      knownDragon:
        clue.kind === 'spy' ? clue.hidingDragon : localNotebookPlayer.knownDragon,
    };
  }, [localNotebookPlayer, gameState, pendingDecodedWitnessId]);

  const reachableTargets = useMemo(() => {
    if (!gameState || gameState.phase !== 'CHOOSING_PATH' || !activePlayer) {
      return [];
    }
    return getReachableDestinations(
      activePlayer.nodeId,
      activePlayer.previousNodeId,
      gameState.remainingSteps,
      gameState.dragons,
    );
  }, [gameState, activePlayer]);

  // PC keyboard shortcuts for quick gameplay & camera control
  useEffect(() => {
    if (showIntro || !gameState) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (boardIntroPlaying) {
          skipBoardEntrance();
        } else if (rulesOpen) {
          setRulesOpen(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        } else if (confirmDragonAccuseNode) {
          setConfirmDragonAccuseNode(null);
        } else if (memoBubbleOpen) {
          setMemoBubbleOpen(false);
        } else if (cameraBubbleOpen) {
          setCameraBubbleOpen(false);
        }
        return;
      }

      if (key === 'h' || e.key === '?') {
        e.preventDefault();
        setRulesOpen((o) => !o);
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        soundEngine.muted = !muted;
        if (!muted) {
          voiceService.stop();
          stopBoardJingle();
        }
        setMuted(!muted);
        return;
      }

      if (boardIntroPlaying) {
        return;
      }

      // Avoid interfering when pass-device privacy screen is active (except Space/Enter)
      if (gameState.phase === 'PASS_DEVICE') {
        if ((e.key === ' ' || e.key === 'Enter') && target?.tagName !== 'BUTTON') {
          e.preventDefault();
          setGameState((s) => (s ? confirmPassDevice(s) : s));
        }
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        setDrawerOpen((o) => !o);
        return;
      }

      // Keep puzzle/accusation modals focused without accidental board shortcuts
      if (
        drawerOpen ||
        rulesOpen ||
        gameState.phase === 'WITNESS_DECRYPT' ||
        gameState.phase === 'ACCUSATION_MODAL' ||
        gameState.phase === 'GAME_OVER'
      ) {
        return;
      }

      if (key === 'v') {
        e.preventDefault();
        const order: CameraPreset[] = ['orbit', 'zenith', 'follow', 'overview'];
        setCameraPreset((cur) => order[(order.indexOf(cur) + 1) % order.length]);
        setCameraTrigger((t) => t + 1);
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        setCameraTrigger((t) => t + 1);
        return;
      }

      if (key === 'l') {
        e.preventDefault();
        setMemoBubbleOpen((o) => !o);
        setCameraBubbleOpen(false);
        return;
      }

      if (key === 'e') {
        e.preventDefault();
        setLightingMode((m) =>
          m === 'auto' ? 'twilight' : m === 'twilight' ? 'day' : 'auto',
        );
        return;
      }

      if ((e.key === ' ' || e.key === 'Enter') && target?.tagName !== 'BUTTON') {
        if (canLocalInteract && gameState.phase === 'ROLL_DICE') {
          e.preventDefault();
          dispatchRollDice();
          return;
        }
        if (canLocalInteract && gameState.phase === 'INDIC_CARD_MODAL') {
          e.preventDefault();
          dispatchResolveIndic();
          return;
        }
        if (confirmDragonAccuseNode && e.key === 'Enter') {
          e.preventDefault();
          dispatchConfirmDragonAccuse(confirmDragonAccuseNode);
          return;
        }
      }

      // Quick numeric actions (1-9)
      if (/^[1-9]$/.test(e.key) && canLocalInteract) {
        const idx = Number(e.key) - 1;
        if (gameState.phase === 'CHOOSING_PATH' && !diceSpinning) {
          const wTargets = reachableTargets.filter((t) => t.kind === 'witness');
          const dTargets = reachableTargets.filter((t) => t.kind === 'dragon');
          const combined = [
            ...wTargets.map((t) => ({ kind: 'witness' as const, nodeId: t.nodeId })),
            ...dTargets.map((t) => ({ kind: 'dragon' as const, nodeId: t.nodeId })),
          ];
          const picked = combined[idx];
          if (picked) {
            e.preventDefault();
            if (picked.kind === 'witness') {
              dispatchMoveToTarget(picked.nodeId);
            } else {
              setConfirmDragonAccuseNode(picked.nodeId);
            }
          }
        } else if (gameState.phase === 'MOVE_DRAGON_TARGET') {
          const dragons: DragonColor[] = ['red', 'green', 'blue', 'gold'];
          if (dragons[idx]) {
            e.preventDefault();
            dispatchSelectDragonToMove(dragons[idx]);
          }
        } else if (gameState.phase === 'ARRIVED_LOCATION_CHOICE') {
          if (idx === 0) {
            e.preventDefault();
            dispatchResolveLocation(true);
          } else if (idx === 1) {
            e.preventDefault();
            dispatchResolveLocation(false);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showIntro,
    gameState,
    boardIntroPlaying,
    skipBoardEntrance,
    stopBoardJingle,
    rulesOpen,
    drawerOpen,
    confirmDragonAccuseNode,
    memoBubbleOpen,
    cameraBubbleOpen,
    muted,
    canLocalInteract,
    diceSpinning,
    reachableTargets,
    dispatchRollDice,
    dispatchResolveIndic,
    dispatchConfirmDragonAccuse,
    dispatchMoveToTarget,
    dispatchSelectDragonToMove,
    dispatchResolveLocation,
  ]);

  if (showIntro) {
    return (
      <>
        <BoxIntroOverlay onFinish={() => setShowIntro(false)} />
        <OfflineIndicator />
      </>
    );
  }

  if (!gameState) {
    return (
      <>
        <LobbySetup
          mysteries={allMysteries}
          selectedMystery={selectedMystery}
          onSelectMystery={setSelectedMystery}
          onMysteryGenerated={handleMysteryGenerated}
          playMode={playMode}
          onChangePlayMode={setPlayMode}
          decryptionMode={decryptionMode}
          onChangeDecryptionMode={setDecryptionMode}
          players={setupPlayers}
          onChangePlayers={setSetupPlayers}
          onStartLocalGame={handleStartLocalGame}
          onlineState={onlineState}
          customWsUrl={customWsUrl}
          onChangeCustomWsUrl={handleChangeWsUrl}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onOnlineAddBot={() =>
            wsRef.current?.send(JSON.stringify({ type: 'room:add_bot' }))
          }
          onOnlineRemoveBot={(botId) =>
            wsRef.current?.send(JSON.stringify({ type: 'room:remove_bot', botId }))
          }
          onOnlineStartGame={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  type: 'room:start',
                  mystery: selectedMystery,
                  decryptionMode,
                }),
              );
            }
          }}
          onReplayIntro={() => setShowIntro(true)}
        />
        <OfflineIndicator />
      </>
    );
  }

  const toggleMute = () => {
    soundEngine.muted = !muted;
    if (!muted) {
      voiceService.stop();
      stopBoardJingle();
    }
    setMuted(!muted);
  };

  const handleReturnToMenu = () => {
    voiceService.stop();
    stopBoardJingle();
    setBoardIntroPlaying(false);
    setBoardIntroTrigger(0);
    if (gameState.playMode === 'online') {
      leaveOnlineRoom();
    }
    setGameState(null);
    setDrawerOpen(false);
  };

  const remainingForLocal =
    localNotebookPlayer
      ? SUSPECTS.length - localNotebookPlayer.eliminatedSuspectIds.length
      : 12;

  const cameraLabels: Record<CameraPreset, string> = {
    orbit: 'Orbite',
    zenith: 'Zénith',
    follow: 'Suivi',
    overview: 'Ensemble',
  };

  const cycleLightingMode = () => {
    setLightingMode((m) => (m === 'auto' ? 'twilight' : m === 'twilight' ? 'day' : 'auto'));
  };

  const lightingLabels: Record<LightingMode, string> = {
    auto: 'AUTO · JOUR/NUIT',
    twilight: 'CRÉPUSCULE',
    day: 'JOUR',
  };

  const handleGuideToWitness = (locId: LocationId) => {
    soundEngine.playStepTick();
    setMemoBubbleOpen(false);
    setCameraBubbleOpen(false);
    setGuideTargetLocationId(locId);
    setGuideTrigger((t) => t + 1);
  };

  const witnessTargets = reachableTargets.filter((t) => t.kind === 'witness');
  const dragonTargets = reachableTargets.filter((t) => t.kind === 'dragon');
  const exactCount = reachableTargets.filter((t) => t.kind === 'exact').length;

  const humanWinner =
    gameState.phase === 'GAME_OVER' && gameState.winnerId
      ? gameState.players.find((p) => p.id === gameState.winnerId && !p.isAI) ?? null
      : null;

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#22110E] select-none">
      {/* FULLSCREEN 3D BOARD CANVAS */}
      <PekingBoardCanvas
        gameState={gameState}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        autoFollowCamera={autoFollowCamera}
        lightingMode={lightingMode}
        guideTargetLocationId={guideTargetLocationId}
        guideTrigger={guideTrigger}
        boardIntroTrigger={boardIntroTrigger}
        getBoardIntroAudioTime={() =>
          boardJingleRef.current && !boardJingleRef.current.paused
            ? boardJingleRef.current.currentTime
            : null
        }
        canLocalInteract={canLocalInteract && !boardIntroPlaying}
        onPresetAutoChange={(preset) => setCameraPreset(preset)}
        onBoardIntroComplete={() => {
          setBoardIntroPlaying(false);
          const audio = boardJingleRef.current;
          if (audio) {
            const fadeStep = window.setInterval(() => {
              if (boardJingleRef.current !== audio || audio.paused) {
                window.clearInterval(fadeStep);
                return;
              }
              if (audio.volume <= 0.08) {
                window.clearInterval(fadeStep);
                stopBoardJingle();
              } else {
                audio.volume = Math.max(0, audio.volume - 0.12);
              }
            }, 50);
          }
        }}
        onRollDiceClick={dispatchRollDice}
        onSelectTargetNode={dispatchMoveToTarget}
        onSelectAccuseDragon={(dNodeId) => setConfirmDragonAccuseNode(dNodeId)}
        onSelectRickshawTarget={dispatchRickshawTeleport}
        onSelectDragonTarget={dispatchMoveDragonToNode}
        onSelectDragonToMove={dispatchSelectDragonToMove}
      />

      {/* UNIFIED ERGONOMIC TOP HUD (Zero overlap in portrait & landscape) */}
      <div className="fixed top-2.5 sm:top-3 left-2.5 right-2.5 sm:left-4 sm:right-4 z-20 flex flex-col gap-2 pointer-events-none">
        <header className="flex items-center justify-between gap-2">
          {/* Left: Home + Mystery Title */}
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#2D1611]/95 border-2 border-amber-400/45 shadow-xl min-w-0">
            <button
              type="button"
              onClick={handleReturnToMenu}
              className="p-1.5 rounded-lg text-amber-200/85 hover:text-white hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
              title="Retour au menu"
            >
              <Home className="w-4 h-4" />
            </button>
            <div className="h-5 w-px bg-amber-300/25 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-bold text-amber-300 flex items-center gap-1.5 whitespace-nowrap">
                <span>Énigme N°{gameState.mystery.number}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums">Tour {gameState.turnNumber}</span>
                {gameState.roomCode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-nums">Salon {gameState.roomCode}</span>
                  </>
                )}
              </div>
              <div className="font-display text-xs sm:text-sm font-bold text-[#FFF3D6] truncate max-w-[140px] sm:max-w-xs md:max-w-sm">
                {gameState.mystery.title}
              </div>
            </div>
          </div>

          {/* Right: Players Strip (Desktop) + Compact Utility Controls */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#2D1611]/95 border-2 border-amber-400/35 shadow-xl shrink-0">
            <div className="hidden lg:flex items-center gap-2 pr-2 border-r border-amber-300/20">
              {gameState.players.map((p, idx) => {
                const isTurn = idx === gameState.currentPlayerIndex;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                      p.status === 'eliminated'
                        ? 'opacity-40 line-through'
                        : isTurn
                          ? 'bg-amber-500/25 border border-amber-300/70 text-[#FFF3D6] font-bold'
                          : 'text-amber-100/80'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.colorHex }}
                    />
                    <span className="truncate max-w-[95px]">{p.name}</span>
                  </div>
                );
              })}
            </div>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={cycleLightingMode}
              className="p-1.5 rounded-lg text-amber-200/85 hover:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
              title={`Éclairage (${lightingLabels[lightingMode]}) — cliquer pour changer`}
            >
              {lightingMode === 'auto' ? (
                <SunMoon className="w-4 h-4 text-amber-300" />
              ) : lightingMode === 'twilight' ? (
                <Moon className="w-4 h-4 text-amber-300" />
              ) : (
                <Sun className="w-4 h-4 text-yellow-300" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="p-1.5 rounded-lg text-amber-200/85 hover:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
              title="Règles rapides"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg text-amber-200/85 hover:text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
              title={muted ? 'Activer le son' : 'Couper le son'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Secondary Aligned HUD Row: Active Player Chip (Mobile) + Lieux & Témoins + Vue Caméra */}
        <div className="flex flex-col items-end gap-2">
          <div className="w-full flex items-center justify-between lg:justify-end gap-2">
            {activePlayer && (
              <div className="pointer-events-auto lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#2D1611]/92 border border-amber-400/40 text-[11px] font-bold text-[#FFF3D6] shadow-lg max-w-[44vw]">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/50"
                  style={{ backgroundColor: activePlayer.colorHex }}
                />
                <span className="truncate">{activePlayer.name}</span>
              </div>
            )}

            <div className="pointer-events-auto flex items-center justify-end gap-1.5 sm:gap-2 ml-auto">
              <button
                type="button"
                onClick={() => {
                  setMemoBubbleOpen((o) => !o);
                  setCameraBubbleOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full border-2 text-[11px] sm:text-xs font-bold shadow-xl transition-colors cursor-pointer whitespace-nowrap ${
                  memoBubbleOpen
                    ? 'bg-emerald-700 border-emerald-300 text-white'
                    : 'bg-[#102E27]/95 hover:bg-[#144036] border-emerald-400/55 text-[#ECFDF5]'
                }`}
                title="Mémo des 8 lieux & guidage par le Dragon Vert"
              >
                <Navigation className="w-3.5 h-3.5 text-emerald-300" />
                <span>Lieux & Témoins</span>
                {memoBubbleOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-emerald-200" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-300" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCameraBubbleOpen((o) => !o);
                  setMemoBubbleOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full border-2 text-[11px] sm:text-xs font-bold shadow-xl transition-colors cursor-pointer whitespace-nowrap ${
                  cameraBubbleOpen
                    ? 'bg-amber-500 border-amber-200 text-[#291410]'
                    : 'bg-[#2D1611]/95 hover:bg-[#3B1D16] border-amber-400/50 text-[#FFF3D6]'
                }`}
                title="Paramètres de vue 3D"
              >
                <Camera className={`w-3.5 h-3.5 ${cameraBubbleOpen ? 'text-[#291410]' : 'text-amber-300'}`} />
                <span>Vue · {cameraLabels[cameraPreset]}</span>
                {cameraBubbleOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-amber-300" />
                )}
              </button>
            </div>
          </div>

          {memoBubbleOpen && (
            <div className="pointer-events-auto w-[min(20rem,calc(100vw-1.25rem))] max-h-[calc(100dvh-7rem)] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-emerald-400/55 bg-[#201310]/96 p-3 sm:p-3.5 shadow-2xl space-y-2 sm:space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Lieux & Témoins (Dragon Guide)
                </div>
                <button
                  type="button"
                  onClick={() => setMemoBubbleOpen(false)}
                  className="p-1 rounded-lg text-emerald-200/75 hover:text-white cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-amber-100/80 leading-snug">
                Touchez un lieu : le menu se ferme et la caméra suit le Dragon Émeraude le long des rues jusqu’au témoin avant de revenir sur vous.
              </p>
              <div className="space-y-1.5">
                {ALL_MEMO_LOCATIONS.map((locId) => {
                  const info = WITNESSES[locId];
                  const visited = Boolean(
                    localNotebookPlayer?.clues.some((c) => c.witnessId === locId),
                  );
                  const roleTag =
                    info.kind === 'sage'
                      ? 'Sage (Vérité)'
                      : info.kind === 'spy'
                        ? 'Espion (Dragon)'
                        : 'Citoyen';
                  return (
                    <button
                      key={locId}
                      type="button"
                      onClick={() => handleGuideToWitness(locId)}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        guideTargetLocationId === locId
                          ? 'bg-emerald-900/50 border-emerald-300 text-white'
                          : 'bg-[#170B08]/90 hover:bg-[#311A13] border-amber-500/25 text-amber-100'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/60 shadow"
                        style={{ backgroundColor: info.roofColor }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display font-bold text-xs text-[#FFF3D6] truncate">
                            {info.locationName}
                          </span>
                          {visited && (
                            <span className="text-[10px] font-bold text-emerald-300 shrink-0">
                              ✓ Vu
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-amber-200/80 truncate">
                          {info.witnessName} · {roleTag}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {cameraBubbleOpen && (
            <div className="pointer-events-auto w-[min(15.5rem,calc(100vw-1.25rem))] max-h-[calc(100dvh-7rem)] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/55 bg-[#2D1611]/96 p-2.5 sm:p-3.5 shadow-2xl space-y-2 sm:space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Mode de Caméra
                </div>
                <button
                  type="button"
                  onClick={() => setCameraBubbleOpen(false)}
                  className="p-1 rounded-lg text-amber-200/75 hover:text-white cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['orbit', 'zenith', 'follow', 'overview'] as CameraPreset[]).map(
                  (preset) => {
                    const active = cameraPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setCameraPreset(preset);
                          setCameraTrigger((t) => t + 1);
                        }}
                        className={`py-1.5 sm:py-2 px-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-400 text-[#291410] border-amber-200 shadow'
                            : 'bg-[#1D0C08]/80 text-amber-100/85 border-amber-500/25 hover:border-amber-400/60'
                        }`}
                      >
                        {cameraLabels[preset]}
                      </button>
                    );
                  },
                )}
              </div>

              <div className="pt-1.5 sm:pt-2 border-t border-amber-500/20 space-y-1.5 sm:space-y-2">
                <button
                  type="button"
                  onClick={cycleLightingMode}
                  className={`w-full flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    lightingMode === 'auto'
                      ? 'bg-amber-700/35 border-amber-400/65 text-amber-100'
                      : lightingMode === 'twilight'
                        ? 'bg-indigo-950/60 border-amber-400/60 text-amber-200'
                        : 'bg-sky-800/45 border-sky-300/60 text-sky-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {lightingMode === 'auto' ? (
                      <SunMoon className="w-3.5 h-3.5 text-amber-300" />
                    ) : lightingMode === 'twilight' ? (
                      <Moon className="w-3.5 h-3.5 text-amber-300" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-yellow-300" />
                    )}
                    <span>Lumière</span>
                  </span>
                  <span className="text-[10px]">{lightingLabels[lightingMode]}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoFollowCamera((a) => !a);
                    setCameraTrigger((t) => t + 1);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 sm:py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    autoFollowCamera
                      ? 'bg-emerald-700/35 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#1D0C08]/80 border-amber-500/25 text-amber-100/70'
                  }`}
                >
                  <span>Recentrage auto</span>
                  <span>{autoFollowCamera ? 'ACTIF' : 'MANUEL'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCameraTrigger((t) => t + 1)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 sm:py-2 rounded-lg bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white text-xs font-bold cursor-pointer shadow"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Recentrer maintenant</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <OfflineIndicator />

      {/* 6-SECOND DRAGON ENTRANCE BANNER (unobstructed center for dragon spiral & lunge) */}
      {boardIntroPlaying && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={skipBoardEntrance}
            className="px-4 py-2 rounded-xl bg-[#2D1611]/92 hover:bg-[#3F1F18] border-2 border-amber-400/60 text-xs font-bold text-[#FFF3D6] shadow-xl cursor-pointer transition-colors"
          >
            Passer l’entrée du Dragon
          </button>
        </div>
      )}

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK */}
      {!boardIntroPlaying && (
        <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(920px,95vw)] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#2D1611]/95 border-2 border-b-0 border-amber-400/45 text-[11px] font-bold text-amber-200 hover:text-white cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Afficher les commandes</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Masquer les commandes</span>
            </>
          )}
        </button>

        {!dockCollapsed && activePlayer && (
          <div className="pointer-events-auto w-full rounded-2xl bd-panel bg-[#2D1611]/96 border-amber-400/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            {/* Left: Active Turn Info + Roll / Direct Reachable Targets */}
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
              <div className="flex items-center gap-2.5 pr-3 border-r border-amber-300/20">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0"
                  style={{ backgroundColor: activePlayer.colorHex }}
                />
                <div>
                  <div className="text-xs font-bold text-[#FFF3D6]">
                    {activePlayer.name}
                  </div>
                  <div className="text-[11px] text-amber-300">
                    {activePlayer.isAI
                      ? 'Détective IA en action...'
                      : !canLocalInteract
                        ? 'Tour d’un autre joueur...'
                        : gameState.phase === 'ROLL_DICE'
                          ? 'Cliquez sur le dé en bois ou le bouton'
                          : gameState.phase === 'CHOOSING_PATH'
                            ? diceSpinning
                              ? 'Le dé en bois roule...'
                              : 'Touchez une case haloée pour vous y rendre'
                            : gameState.phase === 'PICK_RICKSHAW_TARGET'
                              ? 'Touchez une destination verte sur le plateau'
                              : gameState.phase === 'MOVE_DRAGON_TARGET'
                                ? 'Sélectionnez un Dragon puis un Carreau orange'
                                : 'Enquête en cours'}
                  </div>
                </div>
              </div>

              {/* Roll Dice Button */}
              {canLocalInteract && gameState.phase === 'ROLL_DICE' && (
                <button
                  type="button"
                  onClick={dispatchRollDice}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white text-sm font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Dice5 className="w-4 h-4" />
                  <span>Lancer le Dé</span>
                  <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] rounded bg-black/25 border border-white/25 font-mono">
                    Espace
                  </kbd>
                </button>
              )}

              {/* Reachable Summary + Direct Tap Shortcuts (after 3D die stops tumbling) */}
              {canLocalInteract && gameState.phase === 'CHOOSING_PATH' && !diceSpinning && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-nums text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 mr-1">
                    Dé : {gameState.diceValue} · {exactCount} cases
                  </span>
                  {witnessTargets.map((t, wIdx) => (
                    <button
                      key={t.nodeId}
                      type="button"
                      onClick={() => dispatchMoveToTarget(t.nodeId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-400 hover:bg-teal-300 text-[#0B2926] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>
                        {WITNESSES[t.nodeId as keyof typeof WITNESSES]?.locationName ?? t.nodeId}
                      </span>
                      {wIdx < 9 && (
                        <kbd className="hidden lg:inline px-1 text-[10px] rounded bg-black/15 font-mono">
                          {wIdx + 1}
                        </kbd>
                      )}
                    </button>
                  ))}
                  {dragonTargets.map((dn, dIdx) => {
                    const shortcutNum = witnessTargets.length + dIdx + 1;
                    return (
                      <button
                        key={dn.nodeId}
                        type="button"
                        onClick={() => setConfirmDragonAccuseNode(dn.nodeId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Accuser ({dn.dragon ? DRAGON_INFO[dn.dragon].name : 'Dragon'})</span>
                        {shortcutNum <= 9 && (
                          <kbd className="hidden lg:inline px-1 text-[10px] rounded bg-black/25 font-mono">
                            {shortcutNum}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Dragon Selector Buttons when Moving a Dragon */}
              {canLocalInteract && gameState.phase === 'MOVE_DRAGON_TARGET' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['red', 'green', 'blue', 'gold'] as DragonColor[]).map((c, dIdx) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => dispatchSelectDragonToMove(c)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        gameState.pendingDragonToMove === c
                          ? 'border-amber-300 bg-amber-500/30 text-[#FFF3D6]'
                          : 'border-amber-500/25 bg-[#1B0C09]/60 text-amber-100/80'
                      }`}
                    >
                      <span>{DRAGON_INFO[c].name}</span>
                      <kbd className="hidden lg:inline px-1 text-[10px] rounded bg-black/25 font-mono text-amber-200/80">
                        {dIdx + 1}
                      </kbd>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Deduction Notebook Toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border-2 border-amber-400/50 text-xs font-bold text-[#FFF3D6] transition-colors cursor-pointer whitespace-nowrap shadow"
              >
                <BookOpen className="w-4 h-4 text-amber-300" />
                <span>Carnet ({remainingForLocal}/12)</span>
                <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] rounded bg-black/25 border border-amber-300/25 font-mono text-amber-200">
                  C
                </kbd>
              </button>
            </div>
          </div>
        )}
        </div>
      )}

      {/* PASS-THE-DEVICE PRIVACY SCREEN (Passe-manette local, waits for 6s dragon entrance) */}
      {!boardIntroPlaying && gameState.phase === 'PASS_DEVICE' && activePlayer && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#1A0B08]/95 p-4 overflow-y-auto pekin-scroll">
          <div className="max-w-md w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/55 bg-[#291410] p-6 sm:p-7 text-center space-y-4 my-auto">
            <div
              className="w-12 h-12 rounded-full mx-auto flex items-center justify-center border-2 border-amber-200/70 shadow-lg"
              style={{ backgroundColor: activePlayer.colorHex }}
            >
              <Eye className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
              « Motus et bouche cousue ! »
            </h2>
            <p className="text-sm text-amber-100/85">
              Passez l’écran à{' '}
              <strong className="text-amber-300">{activePlayer.name}</strong> pour
              préserver le secret de ses indices.
            </p>
            <button
              type="button"
              onClick={() =>
                setGameState((s) => (s ? confirmPassDevice(s) : s))
              }
              className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white font-bold text-sm cursor-pointer shadow-lg"
            >
              Je suis {activePlayer.name}, commencer mon tour
            </button>
          </div>
        </div>
      )}

      {/* LOCATION ARRIVAL CHOICE (Stop to interrogate OR Traverse) */}
      {canLocalInteract &&
        gameState.phase === 'ARRIVED_LOCATION_CHOICE' &&
        gameState.activeWitnessId && (
          <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-[#1A0B08]/75 p-3 sm:p-4 overflow-y-auto pekin-scroll">
            <div className="max-w-md w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/55 bg-[#291410] p-6 space-y-4 my-auto">
              <div className="text-xs font-bold text-amber-300">
                Étape à {WITNESSES[gameState.activeWitnessId].locationName} ·{' '}
                <span className="font-mono-nums">
                  {gameState.remainingSteps} pas restant{gameState.remainingSteps > 1 ? 's' : ''}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-[#FFF3D6]">
                Interroger {WITNESSES[gameState.activeWitnessId].witnessName} ?
              </h2>
              <p className="text-sm text-amber-100/85">
                Conformément à la règle, vous pouvez vous arrêter dès maintenant pour
                interroger ce témoin, ou traverser le lieu et poursuivre votre route.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => dispatchResolveLocation(true)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/40 text-white text-sm font-bold cursor-pointer"
                >
                  S’arrêter & Interroger
                </button>
                <button
                  type="button"
                  onClick={() => dispatchResolveLocation(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/35 text-[#FFF3D6] text-sm font-bold cursor-pointer"
                >
                  Traverser ({gameState.remainingSteps} pas)
                </button>
              </div>
            </div>
          </div>
        )}

      {/* INDIC CARD MODAL WITH 3D FLIP ENTRANCE ANIMATION */}
      {canLocalInteract &&
        gameState.phase === 'INDIC_CARD_MODAL' &&
        gameState.activeIndicCard && (
          <div
            className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-[#1A0B08]/80 p-3 sm:p-4 overflow-y-auto pekin-scroll"
            style={{ perspective: '1200px' }}
          >
            <motion.div
              key={`${gameState.turnNumber}-${gameState.activeIndicCard.id}`}
              initial={{ opacity: 0, rotateY: -95, y: 24, scale: 0.84 }}
              animate={{ opacity: 1, rotateY: 0, y: 0, scale: 1 }}
              transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-md w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-red-400/80 bg-[#3B1312] p-4 shadow-[0_24px_60px_rgba(0,0,0,0.75)] text-center space-y-4 my-auto"
            >
              <div className="bd-paper rounded-xl p-6 space-y-3 relative overflow-hidden">
                <motion.div
                  initial={{ x: '-120%' }}
                  animate={{ x: '220%' }}
                  transition={{ duration: 0.9, delay: 0.2 }}
                  className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent -skew-x-12 pointer-events-none"
                />
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#D93829] text-white text-xs font-bold tracking-wide">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>CARTE INDIC · CARREAU ROUGE</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#4A180E]">
                  {gameState.activeIndicCard.title}
                </h2>
                <p className="text-sm font-semibold text-[#5C2A1A] leading-relaxed">
                  {gameState.activeIndicCard.description}
                </p>
              </div>
              <button
                type="button"
                onClick={dispatchResolveIndic}
                className="w-full py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/45 text-white font-bold text-sm cursor-pointer shadow-lg"
              >
                Appliquer la carte Indic
              </button>
            </motion.div>
          </div>
        )}

      {/* CONFIRM DRAGON ACCUSATION DIALOG */}
      {confirmDragonAccuseNode && (
        <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-[#1A0B08]/80 p-3 sm:p-4 overflow-y-auto pekin-scroll">
          <div className="max-w-sm w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-red-400/60 bg-[#291410] p-6 space-y-4 my-auto">
            <h3 className="font-display text-xl font-bold text-[#FFF3D6]">
              Tenter l’accusation finale ?
            </h3>
            <p className="text-sm text-amber-100/85">
              Vous entrez sur un Dragon chinois pour dénoncer le coupable. Si vous vous
              trompez de suspect ou de Dragon, vous serez éliminé de la partie !
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => dispatchConfirmDragonAccuse(confirmDragonAccuseNode)}
                className="flex-1 py-2.5 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer"
              >
                Accuser ici
              </button>
              <button
                type="button"
                onClick={() => setConfirmDragonAccuseNode(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/30 text-[#FFF3D6] text-sm font-bold cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WITNESS DECRYPTION WORKSHOP (2 MODES + DIRECT CARNET ACCESS) */}
      {canLocalInteract &&
        gameState.phase === 'WITNESS_DECRYPT' &&
        gameState.activeWitnessId && (
          <WitnessDecryptModal
            witnessId={gameState.activeWitnessId}
            clue={gameState.mystery.clues[gameState.activeWitnessId]}
            initialMode={gameState.decryptionMode}
            onSwitchMode={(mode) => {
              if (gameState.playMode === 'online') {
                void sendOnlineAction('switchDecryptMode', { mode });
              } else {
                setGameState((s) => (s ? { ...s, decryptionMode: mode } : s));
              }
            }}
            onDecodedChange={(isDecoded) => {
              setPendingDecodedWitnessId(isDecoded ? gameState.activeWitnessId : null);
            }}
            onOpenNotebook={(preferredTab) => {
              if (preferredTab) {
                setRequestedNotebookTab(preferredTab);
                setNotebookTabSeq((q) => q + 1);
              }
              setDrawerOpen(true);
            }}
            onComplete={dispatchCompleteDecrypt}
          />
        )}

      {/* ACCUSATION MODAL */}
      {canLocalInteract &&
        gameState.phase === 'ACCUSATION_MODAL' &&
        gameState.pendingAccusationDragon && (
          <AccusationModal
            dragon={gameState.pendingAccusationDragon}
            mysteryTitle={gameState.mystery.title}
            eliminatedIds={activePlayer?.eliminatedSuspectIds ?? []}
            culpritId={gameState.mystery.culpritId}
            onConfirmAccusation={dispatchSubmitAccusation}
          />
        )}

      {/* SECRET NOTEBOOK & SUSPECTS DRAWER */}
      {effectiveNotebookPlayer && (
        <DeductionDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          player={effectiveNotebookPlayer}
          mystery={gameState.mystery}
          logs={gameState.logs}
          requestedTab={requestedNotebookTab}
          tabRequestSeq={notebookTabSeq}
          canEditGrid={
            !effectiveNotebookPlayer.isAI &&
            (gameState.playMode !== 'online' ||
              effectiveNotebookPlayer.id === clientIdRef.current)
          }
          onToggleSuspect={(suspectId) => {
            if (gameState.playMode === 'online') {
              sendOnlineAction('toggleSuspect', { suspectId });
            } else {
              setGameState((s) =>
                s
                  ? toggleSuspectEliminatedAction(
                      s,
                      effectiveNotebookPlayer.id,
                      suspectId,
                    )
                  : s,
              );
            }
          }}
        />
      )}

      {/* QUICK RULES MODAL */}
      {rulesOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-[#1A0B08]/85 p-3 sm:p-4 overflow-y-auto pekin-scroll">
          <div className="max-w-xl w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/50 bg-[#291410] p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#FFF3D6] flex items-center gap-2">
                <Compass className="w-5 h-5 text-amber-400" />
                <span>Règles de Pékin</span>
              </h2>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="p-1.5 rounded-lg text-amber-200/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2 text-sm text-amber-100/90 list-disc pl-5">
              <li>
                <strong>Déplacement direct en pousse-pousse</strong> : Lancez le dé en bois et
                touchez directement n’importe quelle case illuminée d’un halo doré, bleu-jade
                (témoin) ou rouge (dragon) pour vous y rendre.
              </li>
              <li>
                <strong>8 Témoins</strong> : 6 Citoyens donnent un indice physique (mais
                certains mentent !). <strong>Le Sage (Temple)</strong> dit toujours la
                vérité et dénonce les menteurs. <strong>L’Espion (Marché)</strong> révèle
                sous quel Dragon se cache le coupable.
              </li>
              <li>
                <strong>Carreaux Rouges & Pousse-Pousse</strong> : S’arrêter sur un
                carreau tire une carte <em>Indic</em> ; s’arrêter sur un Pousse-Pousse
                téléporte sur n’importe quelle case libre.
              </li>
              <li>
                <strong>Dragons chinois</strong> : Ils bloquent le passage. Pour gagner,
                rejoignez le Dragon où se cache le coupable (sans jet exact requis) et
                accusez le bon suspect !
              </li>
            </ul>

            <div className="pt-3 border-t border-amber-500/25 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Raccourcis clavier (PC)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-amber-100/90">
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Lancer le dé / Valider</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    Espace
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Ouvrir / fermer le Carnet</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    C
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Changer de vue caméra</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    V
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Recentrer la caméra</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    R
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Lieux & Témoins (Guide)</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    L
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20">
                  <span>Éclairage / Son / Règles</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    E / M / H
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1C0D0A]/80 border border-amber-500/20 sm:col-span-2">
                  <span>Choisir un témoin, dragon ou étape rapide</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-[11px] text-amber-200">
                    1 – 9 · Échap (fermer)
                  </kbd>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER SUMMARY MODAL (+ CHINESE FIREWORKS WHEN A HUMAN WINS) */}
      {gameState.phase === 'GAME_OVER' && (
        <>
          {humanWinner && (
            <ChineseFireworksCanvas
              primaryColor={humanWinner.colorHex}
              accentColor={humanWinner.accentHex}
            />
          )}
          <div
            className={`fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto pekin-scroll ${
              humanWinner ? 'bg-[#1A0B08]/72' : 'bg-[#1A0B08]/92'
            }`}
          >
            <div className="max-w-lg w-full max-h-[92dvh] overflow-y-auto pekin-scroll rounded-2xl bd-panel border-amber-400/60 bg-[#291410]/96 p-6 space-y-5 my-auto">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl border-2 flex items-center justify-center shadow-lg shrink-0"
                  style={
                    humanWinner
                      ? {
                          backgroundColor: `${humanWinner.colorHex}33`,
                          borderColor: humanWinner.colorHex,
                        }
                      : undefined
                  }
                >
                  <Trophy
                    className="w-6 h-6"
                    style={humanWinner ? { color: humanWinner.accentHex } : { color: '#FCD34D' }}
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-2">
                    <span>Fin de l’Enquête</span>
                    {humanWinner && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white border border-white/25"
                        style={{ backgroundColor: humanWinner.colorHex }}
                      >
                        Pousse-pousse vainqueur
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#FFF3D6]">
                    {gameState.winnerId
                      ? `${
                          gameState.players.find((p) => p.id === gameState.winnerId)
                            ?.name
                        } triomphe !`
                      : 'Tous les détectives ont été éliminés'}
                  </h2>
                </div>
              </div>

            <MysteryIllustration mystery={gameState.mystery} className="h-40 w-full" />

            {(() => {
              const culprit = SUSPECTS.find(
                (s) => s.id === gameState.mystery.culpritId,
              )!;
              const dragon = DRAGON_INFO[gameState.mystery.hidingDragon];
              return (
                <div className="flex items-center gap-4 p-4 rounded-xl bd-paper">
                  <SuspectPortrait suspect={culprit} size="md" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#B91C1C]">
                      Le véritable coupable était :
                    </div>
                    <div className="font-display text-lg font-bold text-[#3A1810]">
                      N°{culprit.id} · {culprit.name}
                    </div>
                    <div className="text-xs font-semibold text-[#6D3219]">
                      Caché sous le <strong>{dragon.name}</strong> · Menteurs :{' '}
                      {gameState.mystery.liarIds
                        .map((id) => WITNESSES[id].witnessName)
                        .join(', ')}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap gap-3">
              {gameState.playMode !== 'online' && (
                <button
                  type="button"
                  onClick={handleStartLocalGame}
                  className="flex-1 py-3 rounded-xl bg-[#D93829] hover:bg-[#B91C1C] border border-amber-300/45 text-white font-bold text-sm cursor-pointer"
                >
                  Rejouer cette énigme
                </button>
              )}
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="flex-1 py-3 rounded-xl bg-[#4B2318] hover:bg-[#5E2C1E] border border-amber-400/35 text-[#FFF3D6] font-bold text-sm cursor-pointer"
              >
                Choisir une autre énigme
              </button>
            </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
