import React, { useState, useEffect } from 'react';
import { X, Play, Pause, ShieldCheck, AlertCircle } from 'lucide-react';
import ExerciseCanvas3D from './ExerciseCanvas3D';
import { resolveExerciseConfig, STUDIO_EXERCISE_GROUPS } from './exerciseCatalog';

export default function FormPreviewModal({
  isOpen,
  onClose,
  initialExercise = 'Backpack curls',
  videoClipUrl = null,
}) {
  const [prevInitial, setPrevInitial] = useState(initialExercise);
  const [selectedExercise, setSelectedExercise] = useState(initialExercise);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isDemoPlaying, setIsDemoPlaying] = useState(true);
  const [demoPhase, setDemoPhase] = useState('GET READY');
  const [demoCountdown, setDemoCountdown] = useState(0);
  const [demoCountdownMax, setDemoCountdownMax] = useState(0);
  const [liveHudStats, setLiveHudStats] = useState(null);

  if (initialExercise !== prevInitial) {
    setPrevInitial(initialExercise);
    setSelectedExercise(initialExercise);
    setActiveStepIdx(0);
    setIsDemoPlaying(true);
    setDemoPhase('GET READY');
    setDemoCountdown(0);
    setDemoCountdownMax(0);
    setLiveHudStats(null);
  }

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const config = resolveExerciseConfig(selectedExercise);
  const stepGuide = config.steps || [];
  const mistakes = config.mistakes || [];

  // Build flat option list and inject custom exercise name if not in curated list
  const allCuratedNames = STUDIO_EXERCISE_GROUPS.flatMap((g) => g.items);
  const hasSelectedInList = allCuratedNames.includes(selectedExercise);

  if (!isOpen) return null;

  const effectivePhase = isDemoPlaying ? 'GET READY' : demoPhase;
  const effectiveCountdown = isDemoPlaying ? 0 : demoCountdown;
  const effectiveCountdownMax = isDemoPlaying ? 0 : demoCountdownMax;

  const liveStepIdx = isDemoPlaying && liveHudStats?.activeStep
    ? stepGuide.findIndex((s) => s.title === liveHudStats.activeStep)
    : -1;
  const displayStepIdx = isDemoPlaying
    ? (liveStepIdx >= 0 ? liveStepIdx : 0)
    : activeStepIdx;
  const currentStep = stepGuide[displayStepIdx] || stepGuide[0];

  const handleExerciseChange = (nextName) => {
    setSelectedExercise(nextName);
    setActiveStepIdx(0);
    setIsDemoPlaying(true);
    setDemoPhase('GET READY');
    setDemoCountdown(0);
    setDemoCountdownMax(0);
    setLiveHudStats(null);
  };

  const handleStepSelect = (idx) => {
    const st = stepGuide[idx];
    if (!st) return;
    setActiveStepIdx(idx);
    setIsDemoPlaying(false);

    // Scrub directly to the step's exact clip progress using phase + countdown
    const scrub = st.scrub ?? 0;
    const isPullConcentric = [
      'bicep_curl', 'pullup', 'archer_pullup', 'inverted_row',
      'inverted_row_elevated', 'archer_row', 'bent_over_row',
    ].includes(config.clipId);

    if (scrub <= 0.5) {
      const p = scrub / 0.5;
      setDemoPhase(isPullConcentric ? 'UP' : 'REP 1 — DOWN');
      setDemoCountdownMax(1);
      setDemoCountdown(1 - p);
    } else {
      const p = (scrub - 0.5) / 0.5;
      setDemoPhase(isPullConcentric ? 'REP 1 — DOWN' : 'UP');
      setDemoCountdownMax(1);
      setDemoCountdown(1 - p);
    }
  };

  return (
    <div className="exercise3d-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${selectedExercise} form guide`}>
      <div
        className="exercise3d-modal-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Exercise Switcher */}
        <div className="exercise3d-modal-header">
          <div className="exercise3d-modal-title-group">
            <h2 className="exercise3d-modal-title">{selectedExercise}</h2>
            <span className="exercise3d-modal-category">{config.category}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn btn-icon"
            aria-label="Close form guide"
          >
            <X size={20} />
          </button>
        </div>

        {/* Exercise Switcher Strip */}
        <div className="exercise3d-switcher-bar">
          <label className="exercise3d-switcher-label" htmlFor="studio-exercise-select">
            Movement
          </label>
          <select
            id="studio-exercise-select"
            className="input exercise3d-switcher-select"
            value={selectedExercise}
            onChange={(e) => handleExerciseChange(e.target.value)}
            aria-label="Switch exercise demonstration"
          >
            {!hasSelectedInList && (
              <option value={selectedExercise}>{selectedExercise}</option>
            )}
            {STUDIO_EXERCISE_GROUPS.map((grp) => (
              <optgroup key={grp.group} label={grp.group}>
                {grp.items.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Modal Body */}
        <div className="exercise3d-modal-body">
          {/* Main 3D Viewport */}
          <div className="exercise3d-modal-canvas-wrap">
            <ExerciseCanvas3D
              exerciseName={selectedExercise}
              phase={effectivePhase}
              countdown={effectiveCountdown}
              countdownMax={effectiveCountdownMax}
              paused={!isDemoPlaying}
              videoClipUrl={videoClipUrl}
              height="var(--e3d-modal-canvas-h, clamp(205px, 31dvh, 270px))"
              showCueCard={false}
              onStatsChange={setLiveHudStats}
            />

            <div className="exercise3d-modal-playback-bar">
              <button
                type="button"
                className="btn btn-ghost exercise3d-playback-btn"
                onClick={() => setIsDemoPlaying((v) => !v)}
              >
                {isDemoPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span>{isDemoPlaying ? 'Pause Demo' : 'Resume Demo'}</span>
              </button>

              <span className="exercise3d-modal-drag-tip only-pointer">
                Drag · Scroll to zoom
              </span>
              <span className="exercise3d-modal-drag-tip only-touch">
                Swipe · Pinch to zoom
              </span>
            </div>
          </div>

          {/* Interactive Step-by-Step Breakdown */}
          <div className="exercise3d-steps-container">
            <div className="exercise3d-steps-header">
              <span className="exercise3d-section-label">Movement breakdown</span>
              <span className="exercise3d-step-counter">
                Step {displayStepIdx + 1} of {stepGuide.length}
              </span>
            </div>

            <div className="exercise3d-step-pills">
              {stepGuide.map((step, idx) => (
                <button
                  key={step.step}
                  type="button"
                  onClick={() => handleStepSelect(idx)}
                  className={`exercise3d-step-pill ${displayStepIdx === idx ? 'active' : ''}`}
                >
                  <span className="exercise3d-step-num">{step.step}</span>
                  <span className="exercise3d-step-name">{step.title}</span>
                </button>
              ))}
            </div>

            {currentStep && (
              <div className="exercise3d-step-detail-card">
                <div className="exercise3d-step-detail-header">
                  <ShieldCheck size={18} className="text-accent" />
                  <h4 className="exercise3d-step-detail-title">{currentStep.title}</h4>
                </div>
                <p className="exercise3d-step-detail-cue">{currentStep.cue}</p>
                <div className="exercise3d-step-detail-meta">
                  <span className="exercise3d-detail-target">
                    <span className="text-muted">Target:</span> {currentStep.muscleTarget}
                  </span>
                </div>
              </div>
            )}

            {mistakes.length > 0 && (
              <div className="exercise3d-mistakes-card">
                <div className="exercise3d-mistakes-header">
                  <AlertCircle size={16} className="text-warning" />
                  <span>Mistakes to avoid</span>
                </div>
                <ul className="exercise3d-mistakes-list">
                  {mistakes.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="exercise3d-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-primary exercise3d-modal-close-btn"
          >
            Close guide
          </button>
        </div>
      </div>
    </div>
  );
}
