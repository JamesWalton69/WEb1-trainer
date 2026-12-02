import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createAnatomicalMannequin,
  loadRiggedHumanAthlete,
  loadExerciseClips,
  updateRigProps,
} from './AnatomicalMannequin';
import { updateKinematics } from './kinematics';
import { resolveExerciseConfig } from './exerciseCatalog';
import FormOverlayHUD from './FormOverlayHUD';

export default function ExerciseCanvas3D({
  exerciseName = 'Backpack curls',
  phase = 'GET READY',
  countdown = 0,
  countdownMax = 0,
  paused = false,
  repIndex = null,
  totalReps = 1,
  videoClipUrl = null,
  onExpand = null,
  height = '240px',
  compact = false,
  showCueCard = !compact,
  onStatsChange = null,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const config = resolveExerciseConfig(exerciseName);
  const activeVideoUrl = videoClipUrl || config.videoClipUrl || null;
  const framingPresets = config.cameraFraming.presets;

  const [hudStats, setHudStats] = useState(null);
  const [viewIndex, setViewIndex] = useState(0);

  const threeRefs = useRef({
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    rig: null,
    loadedClips: [],
    reqId: null,
    clock: new THREE.Clock(),
    lastFramingKey: null,
  });

  const stateRef = useRef({
    exerciseName,
    phase,
    countdown,
    countdownMax,
    paused,
    repIndex,
    totalReps,
  });
  const onStatsChangeRef = useRef(onStatsChange);

  useEffect(() => {
    onStatsChangeRef.current = onStatsChange;
  }, [onStatsChange]);

  useEffect(() => {
    stateRef.current = {
      exerciseName,
      phase,
      countdown,
      countdownMax,
      paused,
      repIndex,
      totalReps,
    };
  }, [exerciseName, phase, countdown, countdownMax, paused, repIndex, totalReps]);

  const setCameraView = useCallback((preset) => {
    const { camera, controls } = threeRefs.current;
    if (!camera || !controls || !preset) return;
    camera.position.set(...preset.pos);
    controls.target.set(...preset.target);
    controls.update();
  }, []);

  const handleToggleView = useCallback(() => {
    setViewIndex((prev) => {
      const next = (prev + 1) % framingPresets.length;
      setCameraView(framingPresets[next]);
      return next;
    });
  }, [framingPresets, setCameraView]);

  const handleResetCamera = useCallback(() => {
    setCameraView(framingPresets[viewIndex] || framingPresets[0]);
  }, [framingPresets, setCameraView, viewIndex]);

  // Swap props, load movement animation clip, and auto-frame camera whenever exercise changes
  useEffect(() => {
    if (activeVideoUrl) return;
    let cancelled = false;
    const cfg = resolveExerciseConfig(exerciseName);

    const { rig, lastFramingKey } = threeRefs.current;
    if (rig) {
      updateRigProps(rig, cfg.props, cfg.clipId);
    }

    if (lastFramingKey !== cfg.framing) {
      threeRefs.current.lastFramingKey = cfg.framing;
      setViewIndex(0);
      setCameraView(cfg.cameraFraming.presets[0]);
    }

    loadExerciseClips(cfg.clipUrl)
      .then((clips) => {
        if (!cancelled) {
          threeRefs.current.loadedClips = clips || [];
          if (threeRefs.current.rig) {
            threeRefs.current.rig.loadedClipId = cfg.clipId;
          }
        }
      })
      .catch((err) => {
        console.warn(`Animation clip load deferred (${cfg.clipId}):`, err);
      });

    return () => {
      cancelled = true;
    };
  }, [exerciseName, activeVideoUrl, setCameraView]);

  useEffect(() => {
    if (activeVideoUrl) return undefined;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const width = container.clientWidth || 340;
    const heightPx = container.clientHeight || 240;
    const initCfg = resolveExerciseConfig(stateRef.current.exerciseName);
    const initialPreset = initCfg.cameraFraming.presets[0];
    threeRefs.current.lastFramingKey = initCfg.framing;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0c1222, 0.075);

    const camera = new THREE.PerspectiveCamera(42, width / heightPx, 0.1, 20);
    camera.position.set(...initialPreset.pos);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const dprCap = width < 480 ? 1.5 : 2;
    renderer.setSize(width, heightPx, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.target.set(...initialPreset.target);
    controls.minDistance = 1.05;
    controls.maxDistance = 4.8;
    controls.maxPolarAngle = Math.PI / 2 + 0.04;
    controls.minPolarAngle = 0.18;
    controls.update();

    // High-contrast 3-point + cool rim studio lighting for clear edge separation
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x243047, 1.08);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.05);
    keyLight.position.set(2.3, 4.0, 2.9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.95);
    fillLight.position.set(-2.5, 2.2, 1.9);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.25);
    rimLight.position.set(-1.4, 2.9, -2.6);
    scene.add(rimLight);

    const backKickLight = new THREE.DirectionalLight(0x99f6e4, 0.42);
    backKickLight.position.set(1.8, 1.5, -2.2);
    scene.add(backKickLight);

    const initialRig = createAnatomicalMannequin();
    updateRigProps(initialRig, initCfg.props, initCfg.clipId);
    scene.add(initialRig.root);

    const refs = threeRefs.current;
    refs.scene = scene;
    refs.camera = camera;
    refs.renderer = renderer;
    refs.controls = controls;
    refs.rig = initialRig;
    refs.clock = new THREE.Clock();
    refs.reqId = null;

    let isDisposed = false;
    const syncRigKinematics = (targetRig, elapsedSec, clips) => {
      const {
        exerciseName: exName,
        phase: curPhase,
        countdown: curCd,
        countdownMax: curMax,
        paused: isPaused,
        repIndex: curRep,
        totalReps: curTotalReps,
      } = stateRef.current;
      const progress = curMax > 0
        ? Math.min(Math.max((curMax - curCd) / curMax, 0), 1)
        : 0;
      return updateKinematics(
        targetRig,
        exName,
        {
          phase: curPhase,
          progress,
          paused: isPaused,
          repIndex: curRep,
          totalReps: curTotalReps,
          countdownMax: curMax,
        },
        elapsedSec,
        clips,
      );
    };

    const initialClipsPromise = loadExerciseClips(initCfg.clipUrl)
      .then((clips) => {
        if (!isDisposed) {
          refs.loadedClips = clips || [];
          if (refs.rig) {
            refs.rig.loadedClipId = initCfg.clipId;
          }
        }
        return clips || [];
      })
      .catch(() => []);

    Promise.all([loadRiggedHumanAthlete('/models/human_athlete.glb'), initialClipsPromise])
      .then(([realAthleteRig]) => {
        if (isDisposed || !refs.scene) return;
        const latestCfg = resolveExerciseConfig(stateRef.current.exerciseName);
        updateRigProps(realAthleteRig, latestCfg.props, latestCfg.clipId);
        realAthleteRig.loadedClipId = latestCfg.clipId;
        // Pose the rigged athlete cleanly before adding it to the scene so the
        // raw bind-pose frame never flashes while clips finish wiring up.
        if (Array.isArray(refs.loadedClips) && refs.loadedClips.length > 0) {
          syncRigKinematics(realAthleteRig, refs.clock.getElapsedTime(), refs.loadedClips);
        }
        scene.remove(initialRig.root);
        scene.add(realAthleteRig.root);
        refs.rig = realAthleteRig;
        window.__athleteRig = realAthleteRig;
      })
      .catch((err) => {
        console.warn('Real human model load deferred to procedural rig:', err);
      });

    let lastHudUpdate = 0;

    const animate = () => {
      const {
        clock,
        rig: activeRig,
        controls: activeControls,
        renderer: activeRenderer,
        scene: activeScene,
        camera: activeCamera,
        loadedClips,
      } = refs;
      if (!activeRenderer || !activeScene || !activeCamera) return;

      const elapsed = clock.getElapsedTime();
      activeControls.update();

      const stats = syncRigKinematics(activeRig, elapsed, loadedClips);

      if (stats && elapsed - lastHudUpdate > 0.065) {
        lastHudUpdate = elapsed;
        setHudStats(stats);
        if (typeof onStatsChangeRef.current === 'function') {
          onStatsChangeRef.current(stats);
        }
      }

      activeRenderer.render(activeScene, activeCamera);
      refs.reqId = requestAnimationFrame(animate);
    };

    refs.reqId = requestAnimationFrame(animate);

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries.length || !refs.renderer) return;
      const { width: newW, height: newH } = entries[0].contentRect;
      if (newW > 0 && newH > 0) {
        refs.camera.aspect = newW / newH;
        refs.camera.updateProjectionMatrix();
        refs.renderer.setSize(newW, newH, false);
      }
    });

    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      resizeObserver.disconnect();
      if (refs.reqId) {
        cancelAnimationFrame(refs.reqId);
      }
      if (typeof window !== 'undefined' && window.__athleteRig === refs.rig) {
        window.__athleteRig = null;
      }
      if (refs.rig?.mixer) {
        refs.rig.mixer.stopAllAction();
      }
      if (refs.controls) {
        refs.controls.dispose();
      }
      if (refs.renderer) {
        refs.renderer.dispose();
      }
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    };
  }, [activeVideoUrl]);

  // Fallback HUD stats when rendering optional pre-rendered videoClipUrl hook
  const videoHudStats = activeVideoUrl
    ? {
        angleDeg: config.jointMetric.maxDeg,
        angleLabel: config.jointMetric.label,
        muscleActivation: 78,
        activeStep: config.steps[0]?.title || exerciseName,
        formCue: config.steps[0]?.cue || '',
        primaryMuscle: config.primaryMuscle,
      }
    : null;

  const activePreset = framingPresets[viewIndex] || framingPresets[0];

  return (
    <div
      ref={containerRef}
      className="exercise3d-container"
      style={{ height, position: 'relative' }}
    >
      {activeVideoUrl ? (
        <video
          src={activeVideoUrl}
          className="exercise3d-canvas"
          style={{ objectFit: 'cover' }}
          autoPlay
          loop
          muted
          playsInline
          aria-label={`${exerciseName} demonstration video`}
        />
      ) : (
        <canvas
          ref={canvasRef}
          className="exercise3d-canvas"
          aria-label="3D biomechanical exercise demonstration"
        />
      )}

      <FormOverlayHUD
        stats={activeVideoUrl ? videoHudStats : hudStats}
        exerciseName={exerciseName}
        onResetCamera={activeVideoUrl ? null : handleResetCamera}
        onToggleView={activeVideoUrl ? null : handleToggleView}
        viewAngle={activePreset.name}
        onExpand={onExpand}
        compact={compact}
        showCueCard={showCueCard}
      />
    </div>
  );
}
