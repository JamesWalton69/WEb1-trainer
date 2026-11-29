/**
 * exerciseCatalog.js
 * Complete biomechanical catalog for all FitTrainer movements across
 * workout-routine.json, progressionLadder.js, and WorkoutBuilder PRESET_EXERCISES.
 *
 * Pure ES module (safe to import under plain Node tests as well as Vite/React).
 */

export const CAMERA_FRAMINGS = {
  standing_3q: {
    label: 'Standing 3/4',
    presets: [
      { name: '3/4 View', pos: [1.98, 1.44, 3.16], target: [0, 0.98, 0] },
      { name: 'Side Profile', pos: [3.52, 1.24, 0.12], target: [0, 0.98, 0] },
      { name: 'Front View', pos: [0, 1.32, 3.55], target: [0, 0.98, 0] },
    ],
  },
  standing_side: {
    label: 'Standing Side',
    presets: [
      { name: '3/4 View', pos: [2.26, 1.32, 2.48], target: [0, 0.94, 0] },
      { name: 'Side Profile', pos: [3.42, 1.16, 0.08], target: [0, 0.94, 0] },
      { name: 'Front View', pos: [0, 1.26, 3.38], target: [0, 0.94, 0] },
    ],
  },
  standing_front: {
    label: 'Standing Front',
    presets: [
      { name: 'Front View', pos: [0.36, 1.34, 3.68], target: [0, 1.04, 0] },
      { name: '3/4 View', pos: [2.08, 1.44, 3.14], target: [0, 1.04, 0] },
      { name: 'Side Profile', pos: [3.58, 1.26, 0.12], target: [0, 1.04, 0] },
    ],
  },
  floor_side: {
    label: 'Floor Low Angle',
    presets: [
      { name: 'Low 3/4', pos: [1.85, 0.84, 1.92], target: [0, 0.40, 0] },
      { name: 'Side Profile', pos: [2.68, 0.64, 0.08], target: [0, 0.40, 0] },
      { name: 'Front View', pos: [0, 0.86, 2.52], target: [0, 0.40, 0] },
    ],
  },
  floor_3q: {
    label: 'Floor 3/4',
    presets: [
      { name: 'Low 3/4', pos: [1.65, 0.96, 2.18], target: [0, 0.40, 0] },
      { name: 'Side Profile', pos: [2.68, 0.64, 0.08], target: [0, 0.40, 0] },
      { name: 'Front View', pos: [0, 0.90, 2.48], target: [0, 0.40, 0] },
    ],
  },
  low_bar: {
    label: 'Low Bar Row',
    presets: [
      { name: 'Low 3/4', pos: [1.98, 1.06, 2.12], target: [0, 0.56, 0] },
      { name: 'Side Profile', pos: [2.90, 0.84, 0.12], target: [0, 0.56, 0] },
      { name: 'Front View', pos: [0, 1.00, 2.80], target: [0, 0.56, 0] },
    ],
  },
  wall_inverted: {
    label: 'Wall Handstand',
    presets: [
      { name: '3/4 View', pos: [2.15, 1.28, 2.68], target: [0, 0.96, -0.06] },
      { name: 'Side Profile', pos: [3.50, 1.12, 0.08], target: [0, 0.96, -0.06] },
      { name: 'Front View', pos: [0, 1.18, 3.50], target: [0, 0.96, -0.06] },
    ],
  },
  elevated_front: {
    label: 'Elevated Bar',
    presets: [
      { name: '3/4 View', pos: [2.08, 1.62, 3.40], target: [0, 1.48, 0] },
      { name: 'Side Profile', pos: [3.68, 1.56, 0.12], target: [0, 1.48, 0] },
      { name: 'Front View', pos: [0, 1.56, 3.68], target: [0, 1.48, 0] },
    ],
  },
};

export const CLIP_DEFINITIONS = {
  pushup: {
    clipId: 'pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 95 },
    primaryMuscle: 'Pectoralis Major & Triceps Brachii',
    secondaryMuscle: 'Anterior Deltoids, Core Stabilizers',
    steps: [
      { step: 1, title: 'Plank Setup', scrub: 0.0, cue: 'Hands stacked beneath shoulders, body rigid from crown to heels, glutes and abs braced.', muscleTarget: 'Core & scapular stabilization' },
      { step: 2, title: 'Controlled Descent', scrub: 0.25, cue: 'Lower chest smoothly toward the floor with elbows tucked at a 45-degree angle.', muscleTarget: 'Pectoral & anterior deltoid stretch' },
      { step: 3, title: 'Bottom Pause', scrub: 0.50, cue: 'Hover chest an inch off the mat without letting hips sag or lower back arch.', muscleTarget: 'Peak isometric chest tension' },
      { step: 4, title: 'Press to Lockout', scrub: 0.85, cue: 'Drive through the palms evenly until elbows extend and shoulder blades protract slightly.', muscleTarget: 'Pecs & triceps concentric lockout' },
    ],
    mistakes: [
      'Flaring elbows out to 90 degrees, placing stress on shoulder joints.',
      'Letting hips sag toward the mat or piking them upward.',
      'Cutting depth short instead of lowering chest close to the floor.',
    ],
  },
  incline_pushup: {
    clipId: 'incline_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true, chair: 'front_hands' },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 95 },
    primaryMuscle: 'Lower Pectoralis Major & Triceps',
    secondaryMuscle: 'Anterior Deltoids, Serratus Anterior',
    steps: [
      { step: 1, title: 'Elevated Brace', scrub: 0.0, cue: 'Grip sturdy chair or bench edge shoulder-width apart with heels back and spine straight.', muscleTarget: 'Core & shoulder girdle stability' },
      { step: 2, title: 'Controlled Lowering', scrub: 0.30, cue: 'Bend elbows back at 45 degrees until lower chest meets the support edge.', muscleTarget: 'Lower pectoral eccentric tension' },
      { step: 3, title: 'Full Extension Press', scrub: 0.78, cue: 'Push away from the chair cleanly while keeping ribs tucked and neck neutral.', muscleTarget: 'Pectoral & tricep drive' },
    ],
    mistakes: [
      'Shrugging shoulders toward ears as the chest nears the bench.',
      'Bending at the waist instead of keeping a rigid torso line.',
      'Bouncing off the chair edge without controlling the bottom.',
    ],
  },
  decline_pushup: {
    clipId: 'decline_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true, chair: 'rear_foot' },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 98 },
    primaryMuscle: 'Clavicular (Upper) Pectorals & Anterior Deltoids',
    secondaryMuscle: 'Triceps Brachii, Rectus Abdominis',
    steps: [
      { step: 1, title: 'Feet Elevated Plank', scrub: 0.0, cue: 'Place toes securely on chair seat, hands on mat under shoulders, pelvis neutral.', muscleTarget: 'Anterior core & shoulder stability' },
      { step: 2, title: 'Angled Descent', scrub: 0.35, cue: 'Lower chest toward the mat between your hands while tracking elbows at 45 degrees.', muscleTarget: 'Upper chest & front delt load' },
      { step: 3, title: 'Drive & Lockout', scrub: 0.78, cue: 'Press evenly through both hands back to straight arms without lumbar arch.', muscleTarget: 'Upper chest & tricep contraction' },
    ],
    mistakes: [
      'Dropping the head forward so the chin hits early instead of the chest.',
      'Allowing the lower back to collapse under the elevated load.',
      'Placing hands too far forward relative to shoulders.',
    ],
  },
  diamond_pushup: {
    clipId: 'diamond_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 105 },
    primaryMuscle: 'Triceps Brachii & Inner Pectorals',
    secondaryMuscle: 'Anterior Deltoids, Core',
    steps: [
      { step: 1, title: 'Close Diamond Grip', scrub: 0.0, cue: 'Form a narrow triangle with thumbs and index fingers directly under the sternum.', muscleTarget: 'Tricep & sternal pec pre-tension' },
      { step: 2, title: 'Tucked Descent', scrub: 0.40, cue: 'Keep elbows grazing close to your ribs as you lower your chest toward your hands.', muscleTarget: 'Deep tricep & inner chest load' },
      { step: 3, title: 'Tricep Lockout', scrub: 0.80, cue: 'Extend elbows fully to squeeze triceps hard at the top of each rep.', muscleTarget: 'Peak tricep lateral & long head contraction' },
    ],
    mistakes: [
      'Letting elbows flare wide outward instead of tracking backward.',
      'Placing hands up near the face instead of directly beneath the chest.',
      'Rushing the negative before triceps reach full stretch.',
    ],
  },
  archer_pushup: {
    clipId: 'archer_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'floor_3q',
    props: { mat: true },
    jointMetric: { label: 'Elbow flex', minDeg: 12, maxDeg: 105 },
    primaryMuscle: 'Unilateral Pectoralis Major & Triceps',
    secondaryMuscle: 'Obliques, Anterior Deltoids',
    steps: [
      { step: 1, title: 'Wide Stance Base', scrub: 0.0, cue: 'Set hands wider than shoulder width with fingers angled out 30 degrees.', muscleTarget: 'Wide scapular control' },
      { step: 2, title: 'Unilateral Shift', scrub: 0.45, cue: 'Shift bodyweight over one working arm while keeping the assisting arm nearly straight.', muscleTarget: 'Single-side pectoral overload' },
      { step: 3, title: 'Explosive Return', scrub: 0.80, cue: 'Drive cleanly through the bent working arm back to center before alternating.', muscleTarget: 'Unilateral pressing power' },
    ],
    mistakes: [
      'Bending both elbows equally instead of loading one side.',
      'Twisting the hips and lower back to cheat the shift.',
      'Losing tension on the straight assist arm shoulder.',
    ],
  },
  one_arm_pushup: {
    clipId: 'one_arm_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'floor_3q',
    props: { mat: true },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 100 },
    primaryMuscle: 'Unilateral Pectorals, Triceps & Anti-Rotation Core',
    secondaryMuscle: 'Obliques, Serratus, Anterior Deltoid',
    steps: [
      { step: 1, title: 'Wide Foot Base', scrub: 0.0, cue: 'Place working palm under center chest, feet wide for anti-rotation stability.', muscleTarget: 'Full-body anti-rotation brace' },
      { step: 2, title: 'Controlled Negative', scrub: 0.45, cue: 'Lower chest squarely toward the mat with working elbow tucked close to ribs.', muscleTarget: 'Maximal unilateral pressing stretch' },
      { step: 3, title: 'Square Press Up', scrub: 0.80, cue: 'Press straight up without rotating shoulders open; switch sides halfway.', muscleTarget: 'Single-arm lockout strength' },
    ],
    mistakes: [
      'Opening torso sideways instead of keeping shoulders square to the floor.',
      'Setting feet too narrow and tipping laterally.',
      'Using excessive neck crane instead of chest depth.',
    ],
  },
  pike_pushup: {
    clipId: 'pike_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Elbow flex', minDeg: 12, maxDeg: 105 },
    primaryMuscle: 'Anterior & Lateral Deltoids',
    secondaryMuscle: 'Upper Pectorals, Triceps, Upper Traps',
    steps: [
      { step: 1, title: 'Inverted V Pike', scrub: 0.0, cue: 'Hinge hips high into an inverted V, hands shoulder-width, gaze back between ankles.', muscleTarget: 'Vertical shoulder stacking' },
      { step: 2, title: 'Forward Tripod Lower', scrub: 0.45, cue: 'Shift slightly forward as elbows bend so head approaches a point in front of hands.', muscleTarget: 'Deltoid eccentric loading' },
      { step: 3, title: 'Overhead Shrug Press', scrub: 0.82, cue: 'Press back along the same diagonal path and push shoulders tall at lockout.', muscleTarget: 'Deltoid & tricep vertical drive' },
    ],
    mistakes: [
      'Dropping head straight down between hands instead of forward into a tripod.',
      'Flaring elbows out sideways instead of back at 45 degrees.',
      'Dropping hips into a standard push-up midway through the rep.',
    ],
  },
  elevated_pike_pushup: {
    clipId: 'elevated_pike_pushup',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true, chair: 'rear_foot' },
    jointMetric: { label: 'Elbow flex', minDeg: 12, maxDeg: 108 },
    primaryMuscle: 'Anterior Deltoids & Triceps',
    secondaryMuscle: 'Upper Trapezius, Serratus, Core',
    steps: [
      { step: 1, title: 'Vertical Stack on Chair', scrub: 0.0, cue: 'Place toes on chair and walk hands back until torso is nearly vertical.', muscleTarget: 'Overhead shoulder alignment' },
      { step: 2, title: 'Tripod Descent', scrub: 0.45, cue: 'Lower crown forward ahead of the fingertips while keeping hips stacked high.', muscleTarget: 'Heavy deltoid & tricep tension' },
      { step: 3, title: 'Vertical Lockout', scrub: 0.82, cue: 'Drive vertically through palms to full elbow extension.', muscleTarget: 'Overhead pressing power' },
    ],
    mistakes: [
      'Leaving hands too far from the chair, turning it into a flat decline push-up.',
      'Over-arching the lumbar spine at the bottom.',
      'Rushing the head descent onto the mat.',
    ],
  },
  wall_hspu: {
    clipId: 'wall_hspu',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'wall_inverted',
    props: { mat: true, wall: true },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 112 },
    primaryMuscle: 'Deltoids & Triceps Brachii',
    secondaryMuscle: 'Trapezius, Serratus, Deep Core',
    steps: [
      { step: 1, title: 'Stacked Wall Handstand', scrub: 0.0, cue: 'Heels light on the wall, ribs tucked, palms rooted shoulder-width apart.', muscleTarget: 'Full overhead stack & brace' },
      { step: 2, title: 'Slow 3-Second Negative', scrub: 0.48, cue: 'Lower slowly with elbows angled slightly forward until head gently touches the mat.', muscleTarget: 'Maximum vertical eccentric load' },
      { step: 3, title: 'Press & Control', scrub: 0.84, cue: 'Drive back up along a smooth vertical path without banana-back arching.', muscleTarget: 'Overhead pressing lockout' },
    ],
    mistakes: [
      'Ribs flaring out into an extreme lower-back arch.',
      'Dropping quickly instead of owning the 3-second negative.',
      'Elbows flaring straight out to the sides.',
    ],
  },
  pullup: {
    clipId: 'pullup',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'elevated_front',
    props: { pullupBar: true },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 132 },
    primaryMuscle: 'Latissimus Dorsi & Biceps Brachii',
    secondaryMuscle: 'Lower Traps, Rhomboids, Rear Delts',
    steps: [
      { step: 1, title: 'Active Dead Hang', scrub: 0.0, cue: 'Grip bar slightly outside shoulder width. Depress shoulder blades away from ears.', muscleTarget: 'Lat & scapular engagement' },
      { step: 2, title: 'Pull Chest to Bar', scrub: 0.38, cue: 'Drive elbows down toward your hips while keeping hollow-body tension.', muscleTarget: 'Peak latissimus dorsi pull' },
      { step: 3, title: 'Chin Over Bar', scrub: 0.50, cue: 'Hold briefly at the top with chest proud and shoulders down.', muscleTarget: 'Upper-back & bicep contraction' },
      { step: 4, title: 'Controlled Negative', scrub: 0.85, cue: 'Lower with full control over 2–3 seconds back to straight-arm hang.', muscleTarget: 'Eccentric back & forearm strength' },
    ],
    mistakes: [
      'Kipping or swinging knees up to generate momentum.',
      'Cutting the bottom range short instead of reaching full elbow extension.',
      'Rounding shoulders forward at the top to poke the chin over.',
    ],
  },
  archer_pullup: {
    clipId: 'archer_pullup',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'elevated_front',
    props: { pullupBar: true },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 130 },
    primaryMuscle: 'Unilateral Latissimus Dorsi & Biceps',
    secondaryMuscle: 'Rhomboids, Core Anti-Rotation, Forearms',
    steps: [
      { step: 1, title: 'Wide Overhand Hang', scrub: 0.0, cue: 'Take a wide grip on the bar with legs braced in a slight hollow position.', muscleTarget: 'Wide lat stretch' },
      { step: 2, title: 'Pull Toward One Hand', scrub: 0.45, cue: 'Pull chest toward one hand while extending the opposite assist arm straight along the bar.', muscleTarget: 'Single-arm lat overload' },
      { step: 3, title: 'Controlled Center Lower', scrub: 0.85, cue: 'Lower slowly back to center dead hang before switching sides on the next rep.', muscleTarget: 'Unilateral eccentric control' },
    ],
    mistakes: [
      'Bending both arms symmetrically instead of keeping the assist arm long.',
      'Rotating the hips sideways out of alignment.',
      'Dropping fast out of the top contraction.',
    ],
  },
  inverted_row: {
    clipId: 'inverted_row',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'low_bar',
    props: { mat: true, lowBar: true },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 115 },
    primaryMuscle: 'Rhomboids, Mid-Traps & Latissimus Dorsi',
    secondaryMuscle: 'Rear Deltoids, Biceps, Posterior Chain',
    steps: [
      { step: 1, title: 'Inverted Plank Hang', scrub: 0.0, cue: 'Hang under bar with straight body from heels to shoulders, glutes squeezed.', muscleTarget: 'Scapular retraction prep' },
      { step: 2, title: 'Row Chest to Bar', scrub: 0.45, cue: 'Lead with the sternum and pull shoulder blades together until chest meets bar.', muscleTarget: 'Mid-back & rear delt squeeze' },
      { step: 3, title: 'Controlled Lowering', scrub: 0.85, cue: 'Extend elbows smoothly without letting hips drop toward the mat.', muscleTarget: 'Full-range horizontal pull control' },
    ],
    mistakes: [
      'Pushing hips downward or letting the lower back sag.',
      'Rolling shoulders forward at the top instead of pinching shoulder blades.',
      'Pulling with wrists flexed instead of neutral.',
    ],
  },
  inverted_row_elevated: {
    clipId: 'inverted_row_elevated',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'low_bar',
    props: { mat: true, lowBar: true, chair: 'rear_foot' },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 118 },
    primaryMuscle: 'Mid-Back, Lats & Rear Deltoids',
    secondaryMuscle: 'Biceps, Erector Spinae, Glutes',
    steps: [
      { step: 1, title: 'Feet-Elevated Hang', scrub: 0.0, cue: 'Set heels on chair so torso starts parallel to the floor beneath the bar.', muscleTarget: 'Horizontal row full load' },
      { step: 2, title: 'Chest-to-Bar Pull', scrub: 0.45, cue: 'Drive elbows back past the ribs and pause briefly with chest touching the bar.', muscleTarget: 'Peak scapular retraction' },
      { step: 3, title: 'Slow Extension', scrub: 0.85, cue: 'Lower under strict control while maintaining horizontal hip height.', muscleTarget: 'Eccentric mid-back strength' },
    ],
    mistakes: [
      'Jerking the pelvis upward to bridge the last inches.',
      'Stopping short before the chest reaches bar level.',
      'Flaring elbows up near neck height.',
    ],
  },
  archer_row: {
    clipId: 'archer_row',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'low_bar',
    props: { mat: true, lowBar: true },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 118 },
    primaryMuscle: 'Unilateral Lats, Rhomboids & Biceps',
    secondaryMuscle: 'Obliques, Rear Deltoids',
    steps: [
      { step: 1, title: 'Wide Inverted Hang', scrub: 0.0, cue: 'Take a wide grip under the bar with body held rigid from heels to neck.', muscleTarget: 'Wide upper-back stability' },
      { step: 2, title: 'Unilateral Side Row', scrub: 0.45, cue: 'Row chest toward one hand while keeping the opposite arm straight along the bar.', muscleTarget: 'Single-arm horizontal pull' },
      { step: 3, title: 'Alternating Return', scrub: 0.85, cue: 'Lower smoothly back to center hang and mirror to the other side on the next rep.', muscleTarget: 'Anti-rotation back strength' },
    ],
    mistakes: [
      'Letting torso roll sideways instead of keeping shoulders level.',
      'Bending the straight assist arm to take load off.',
      'Dropping hips at the bottom of the rep.',
    ],
  },
  bent_over_row: {
    clipId: 'bent_over_row',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_side',
    props: { mat: true, curlWeights: 'dumbbells' },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 112 },
    primaryMuscle: 'Latissimus Dorsi & Rhomboids',
    secondaryMuscle: 'Erector Spinae, Hamstrings, Biceps',
    steps: [
      { step: 1, title: '45-Degree Hip Hinge', scrub: 0.0, cue: 'Hinge hips back with flat spine, soft knees, weights hanging below shoulders.', muscleTarget: 'Posterior chain & lat stretch' },
      { step: 2, title: 'Drive Elbows to Hips', scrub: 0.45, cue: 'Pull elbows back past your torso and squeeze shoulder blades together.', muscleTarget: 'Mid-back & lat peak contraction' },
      { step: 3, title: 'Slow Lower', scrub: 0.85, cue: 'Lower weights smoothly without losing the flat hip-hinge posture.', muscleTarget: 'Eccentric back control' },
    ],
    mistakes: [
      'Rounding the lower back under load.',
      'Standing upright with torso momentum on every pull.',
      'Shrugging traps upward toward ears instead of pulling toward hips.',
    ],
  },
  chair_dip: {
    clipId: 'chair_dip',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_side',
    props: { mat: true, chair: 'behind_dip' },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 95 },
    primaryMuscle: 'Triceps Brachii & Anterior Deltoids',
    secondaryMuscle: 'Lower Pectorals',
    steps: [
      { step: 1, title: 'Support Lockout', scrub: 0.0, cue: 'Hands gripping front chair edge, shoulders depressed down away from ears, back close to chair.', muscleTarget: 'Tricep & scapular depression' },
      { step: 2, title: 'Vertical Descent', scrub: 0.45, cue: 'Lower straight down until upper arms reach parallel (~90-degree elbow bend).', muscleTarget: 'Tricep eccentric stretch' },
      { step: 3, title: 'Press to Extension', scrub: 0.82, cue: 'Drive through the heels of your palms to full elbow lockout.', muscleTarget: 'Peak tricep contraction' },
    ],
    mistakes: [
      'Drifting hips far forward away from the chair, straining anterior shoulders.',
      'Shrugging shoulders up toward the ears at the bottom.',
      'Dropping deeper than 90 degrees if shoulder mobility limits control.',
    ],
  },
  single_leg_chair_dip: {
    clipId: 'single_leg_chair_dip',
    category: 'Push',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_side',
    props: { mat: true, chair: 'behind_dip' },
    jointMetric: { label: 'Elbow flex', minDeg: 10, maxDeg: 95 },
    primaryMuscle: 'Triceps Brachii & Anterior Deltoids',
    secondaryMuscle: 'Hip Flexors, Core Stabilizers',
    steps: [
      { step: 1, title: 'Elevated Leg Lockout', scrub: 0.0, cue: 'Support on chair edge with one heel planted and opposite leg extended straight off the floor.', muscleTarget: 'Increased tricep load & core brace' },
      { step: 2, title: 'Controlled 90° Dip', scrub: 0.45, cue: 'Lower hips close along the chair front until elbows reach 90 degrees.', muscleTarget: 'Deep tricep tension' },
      { step: 3, title: 'Lockout & Switch Mid-Set', scrub: 0.82, cue: 'Press to full extension and swap the raised leg halfway through the set.', muscleTarget: 'Balanced unilateral stability' },
    ],
    mistakes: [
      'Letting the lifted leg droop or swing for momentum.',
      'Allowing shoulders to roll forward at the bottom.',
      'Pushing with the planted foot instead of the triceps.',
    ],
  },
  bicep_curl: {
    clipId: 'bicep_curl',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true, curlWeights: 'dumbbells' },
    jointMetric: { label: 'Elbow flex', minDeg: 15, maxDeg: 138 },
    primaryMuscle: 'Biceps Brachii (Short & Long Heads)',
    secondaryMuscle: 'Brachialis, Brachioradialis',
    steps: [
      { step: 1, title: 'Setup & Brace', scrub: 0.0, cue: 'Stand tall with shoulders back and elbows pinned tightly beside your ribs.', muscleTarget: 'Bicep passive stretch & core brace' },
      { step: 2, title: 'Concentric Curl', scrub: 0.35, cue: 'Exhale and curl weights smoothly upward without rocking your torso.', muscleTarget: 'Biceps & brachialis drive' },
      { step: 3, title: 'Peak Squeeze', scrub: 0.50, cue: 'Supinate palms upward at ~138 degrees and squeeze hard without drifting elbows forward.', muscleTarget: 'Peak motor unit recruitment' },
      { step: 4, title: 'Controlled Negative', scrub: 0.82, cue: 'Lower slowly over 2–3 seconds, stopping just shy of elbow lockout.', muscleTarget: 'Eccentric bicep overload' },
    ],
    mistakes: [
      'Swinging hips or leaning back to heave the weights up.',
      'Letting elbows drift far forward at the top of the curl.',
      'Dropping the weight fast instead of controlling the negative.',
    ],
  },
  squat: {
    clipId: 'squat',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true },
    jointMetric: { label: 'Knee flex', minDeg: 8, maxDeg: 122 },
    primaryMuscle: 'Quadriceps & Gluteus Maximus',
    secondaryMuscle: 'Adductors, Hamstrings, Erector Spinae',
    steps: [
      { step: 1, title: 'Athletic Stance', scrub: 0.0, cue: 'Feet shoulder-width apart, toes turned out 15–25 degrees, chest proud, ribs stacked.', muscleTarget: 'Balanced midfoot pressure' },
      { step: 2, title: 'Controlled Descent', scrub: 0.35, cue: 'Sit hips back and bend knees forward in line with your toes.', muscleTarget: 'Quad & glute lengthening' },
      { step: 3, title: 'Deep Parallel Bottom', scrub: 0.50, cue: 'Reach hip crease below knee level with heels flat on the floor.', muscleTarget: 'Full lower-chain stretch & tension' },
      { step: 4, title: 'Midfoot Drive', scrub: 0.85, cue: 'Push the floor away evenly through heels and big toes back to full standing.', muscleTarget: 'Quad & glute extension' },
    ],
    mistakes: [
      'Knees caving inward (valgus) during ascent.',
      'Heels lifting off the floor as depth increases.',
      'Rounding the lower back (butt wink) at the bottom.',
    ],
  },
  jump_squat: {
    clipId: 'jump_squat',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true },
    jointMetric: { label: 'Knee flex', minDeg: 10, maxDeg: 105 },
    primaryMuscle: 'Quadriceps, Glutes & Calves',
    secondaryMuscle: 'Hamstrings, Core Power',
    steps: [
      { step: 1, title: 'Countermovement Load', scrub: 0.28, cue: 'Drop rapidly into a 3/4 athletic squat while swinging arms back to coil power.', muscleTarget: 'Elastic quad & glute loading' },
      { step: 2, title: 'Explosive Triple Extension', scrub: 0.55, cue: 'Drive upward off the mat extending ankles, knees, and hips simultaneously.', muscleTarget: 'Fast-twitch lower power' },
      { step: 3, title: 'Soft Quiet Landing', scrub: 0.88, cue: 'Absorb landing smoothly through balls of feet into heels with knees tracking straight.', muscleTarget: 'Deceleration & joint absorption' },
    ],
    mistakes: [
      'Landing stiff-legged with loud impact on knees.',
      'Letting knees collapse inward on takeoff or landing.',
      'Turning it into an extreme back bend mid-air.',
    ],
  },
  box_squat_single: {
    clipId: 'box_squat_single',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_3q',
    props: { mat: true, chair: 'behind_box' },
    jointMetric: { label: 'Knee flex', minDeg: 8, maxDeg: 105 },
    primaryMuscle: 'Unilateral Quadriceps & Glute Medius',
    secondaryMuscle: 'Glute Max, Hamstrings, Ankle Stabilizers',
    steps: [
      { step: 1, title: 'Single-Leg Balance', scrub: 0.0, cue: 'Stand ahead of the chair on one leg with the free heel hovered lightly forward.', muscleTarget: 'Single-leg stability & hip alignment' },
      { step: 2, title: 'Controlled Touchdown', scrub: 0.48, cue: 'Lower slowly under control until glutes tap the chair seat without plopping down.', muscleTarget: 'Eccentric single-leg quad strength' },
      { step: 3, title: 'Stand Without Rocking', scrub: 0.82, cue: 'Drive straight up through the planted midfoot; switch legs halfway through the set.', muscleTarget: 'Unilateral concentric drive' },
    ],
    mistakes: [
      'Collapsing onto the chair on the last few inches.',
      'Rocking forward violently to stand back up.',
      'Letting the working knee cave inward.',
    ],
  },
  pistol_squat: {
    clipId: 'pistol_squat',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_side',
    props: { mat: true },
    jointMetric: { label: 'Knee flex', minDeg: 8, maxDeg: 132 },
    primaryMuscle: 'Unilateral Quadriceps & Glutes',
    secondaryMuscle: 'Hip Flexors, Ankle Mobility, Core',
    steps: [
      { step: 1, title: 'Counterbalance Setup', scrub: 0.0, cue: 'Extend one leg forward and reach arms ahead for counterbalance.', muscleTarget: 'Hip flexor & single-leg brace' },
      { step: 2, title: 'Deep Single-Leg Bottom', scrub: 0.50, cue: 'Lower all the way until hamstring rests against calf while keeping planted heel down.', muscleTarget: 'Maximal single-leg ROM' },
      { step: 3, title: 'Drive & Switch Halfway', scrub: 0.85, cue: 'Press through full foot to standing; switch legs at the halfway rep.', muscleTarget: 'Elite unilateral leg strength' },
    ],
    mistakes: [
      'Lifting the planted heel onto the toes at depth.',
      'Dropping the extended leg onto the mat.',
      'Allowing the working knee to collapse inward.',
    ],
  },
  bulgarian_split_squat: {
    clipId: 'bulgarian_split_squat',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_side',
    props: { mat: true, chair: 'rear_foot' },
    jointMetric: { label: 'Knee flex', minDeg: 10, maxDeg: 112 },
    primaryMuscle: 'Front-Leg Quadriceps & Gluteus Maximus',
    secondaryMuscle: 'Glute Medius, Adductors, Core',
    steps: [
      { step: 1, title: 'Split Stance Setup', scrub: 0.0, cue: 'Rest back laces lightly on chair edge; front foot planted far enough forward for a vertical shin.', muscleTarget: 'Unilateral stance balance' },
      { step: 2, title: 'Drop Back Knee Down', scrub: 0.48, cue: 'Lower rear knee straight down toward mat with slight athletic torso lean.', muscleTarget: 'Deep quad & glute stretch' },
      { step: 3, title: 'Front-Heel Drive', scrub: 0.84, cue: 'Push through the front midfoot to stand; switch legs at the mid-set cue.', muscleTarget: 'Single-leg quad & glute power' },
    ],
    mistakes: [
      'Standing on a tightrope instead of hip-width lateral spacing.',
      'Pushing heavily off the back foot on the chair.',
      'Letting front knee cave inward over the big toe.',
    ],
  },
  reverse_lunge: {
    clipId: 'reverse_lunge',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'standing_side',
    props: { mat: true },
    jointMetric: { label: 'Knee flex', minDeg: 8, maxDeg: 105 },
    primaryMuscle: 'Quadriceps & Gluteus Maximus',
    secondaryMuscle: 'Hamstrings, Calves, Hip Stabilizers',
    steps: [
      { step: 1, title: 'Tall Hip-Width Stance', scrub: 0.0, cue: 'Stand tall with feet hip-width apart and torso upright.', muscleTarget: 'Core & pelvis alignment' },
      { step: 2, title: 'Step Back & Drop', scrub: 0.48, cue: 'Step one foot back onto the ball of the foot and lower until both knees bend ~90 degrees.', muscleTarget: 'Front-leg glute & quad load' },
      { step: 3, title: 'Pull Forward & Alternate', scrub: 0.85, cue: 'Drive through the front heel to return to standing and alternate legs per rep.', muscleTarget: 'Unilateral hip extension' },
    ],
    mistakes: [
      'Slamming the rear knee hard onto the mat.',
      'Stepping straight behind the front foot instead of hip-width.',
      'Collapsing torso forward over the front knee.',
    ],
  },
  rdl: {
    clipId: 'rdl',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_side',
    props: { mat: true, backpack: true },
    jointMetric: { label: 'Hip hinge', minDeg: 5, maxDeg: 85 },
    primaryMuscle: 'Hamstrings & Gluteus Maximus',
    secondaryMuscle: 'Erector Spinae, Lats, Core',
    steps: [
      { step: 1, title: 'Locked Spine Setup', scrub: 0.0, cue: 'Soft knee unlock (15 degrees), shoulders packed back, weight close to thighs.', muscleTarget: 'Lat & spinal brace' },
      { step: 2, title: 'Push Hips Straight Back', scrub: 0.48, cue: 'Hinge hips backward while sliding weight down close to shins until torso nears horizontal.', muscleTarget: 'Deep hamstring eccentric stretch' },
      { step: 3, title: 'Snap Hips Through', scrub: 0.85, cue: 'Drive hips forward by squeezing glutes cleanly back to tall standing.', muscleTarget: 'Posterior chain lockout' },
    ],
    mistakes: [
      'Squatting the knees down instead of pushing hips back.',
      'Rounding the upper or lower back past end hamstring range.',
      'Letting the weight drift forward away from the shins.',
    ],
  },
  single_leg_rdl: {
    clipId: 'single_leg_rdl',
    category: 'Legs',
    motionType: 'eccentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_side',
    props: { mat: true },
    jointMetric: { label: 'Hip hinge', minDeg: 5, maxDeg: 82 },
    primaryMuscle: 'Single-Leg Hamstrings & Gluteus Maximus',
    secondaryMuscle: 'Glute Medius, Erectors, Ankle Stabilizers',
    steps: [
      { step: 1, title: 'Rooted Stance Foot', scrub: 0.0, cue: 'Balance on one slightly bent knee with hips level and square.', muscleTarget: 'Hip stabilizer & foot tripod' },
      { step: 2, title: 'Airplane Hinge', scrub: 0.48, cue: 'Extend rear leg straight behind you as torso tips forward as one rigid plank.', muscleTarget: 'Unilateral hamstring stretch' },
      { step: 3, title: 'Glute Snap & Mid-Set Switch', scrub: 0.84, cue: 'Drive standing hip forward to upright; switch legs at the mid-set cue.', muscleTarget: 'Single-leg posterior chain power' },
    ],
    mistakes: [
      'Rotating the lifted hip open toward the ceiling.',
      'Rounding the spine to reach closer to the floor.',
      'Bending the standing knee into a squat instead of hinging.',
    ],
  },
  glute_bridge: {
    clipId: 'glute_bridge',
    category: 'Legs',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip ext', minDeg: 110, maxDeg: 180 },
    primaryMuscle: 'Gluteus Maximus & Hamstrings',
    secondaryMuscle: 'Core, Lower Back',
    steps: [
      { step: 1, title: 'Supine Heel Plant', scrub: 0.0, cue: 'Lie on mat with knees bent and heels planted near glutes, ribs tucked down.', muscleTarget: 'Pelvic neutral prep' },
      { step: 2, title: 'Drive Hips to Line', scrub: 0.48, cue: 'Press through heels to lift hips until knees, hips, and shoulders form a straight line.', muscleTarget: 'Peak glute contraction' },
      { step: 3, title: 'Controlled Lower', scrub: 0.86, cue: 'Lower hips smoothly toward the mat without letting lumbar spine hyperextend.', muscleTarget: 'Eccentric glute control' },
    ],
    mistakes: [
      'Over-arching the lower back above the straight shoulder-knee line.',
      'Setting feet too far forward so hamstrings cramp instead of glutes.',
      'Pushing through toes instead of driving through heels.',
    ],
  },
  single_leg_glute_bridge: {
    clipId: 'single_leg_glute_bridge',
    category: 'Legs',
    motionType: 'concentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip ext', minDeg: 110, maxDeg: 180 },
    primaryMuscle: 'Unilateral Gluteus Maximus',
    secondaryMuscle: 'Hamstrings, Anti-Rotation Core',
    steps: [
      { step: 1, title: 'Single Heel Plant', scrub: 0.0, cue: 'Plant one heel close to hips; raise the opposite leg straight or bent at 90 degrees.', muscleTarget: 'Unilateral posterior setup' },
      { step: 2, title: 'Level Hip Extension', scrub: 0.48, cue: 'Drive through planted heel keeping both hip bones level to the ceiling.', muscleTarget: 'Single-leg glute squeeze' },
      { step: 3, title: 'Lower & Switch Mid-Set', scrub: 0.86, cue: 'Lower slowly under control and swap sides halfway through the set.', muscleTarget: 'Balanced glute strength' },
    ],
    mistakes: [
      'Allowing the unsupported hip side to drop toward the floor.',
      'Hyperextending the lower back at peak lockout.',
      'Swinging the lifted leg to assist the hip lift.',
    ],
  },
  single_leg_calf_raise: {
    clipId: 'single_leg_calf_raise',
    category: 'Legs',
    motionType: 'concentricFirst',
    bilateralMode: 'splitMidSet',
    framing: 'standing_side',
    props: { mat: true, calfBlock: true },
    jointMetric: { label: 'Ankle ext', minDeg: 75, maxDeg: 135 },
    primaryMuscle: 'Gastrocnemius & Soleus',
    secondaryMuscle: 'Peroneals, Foot Intrinsic Muscles',
    steps: [
      { step: 1, title: 'Full Stretch Bottom', scrub: 0.0, cue: 'Ball of one foot on step block edge, heel lowered into a deep calf stretch.', muscleTarget: 'Full plantarflexion stretch' },
      { step: 2, title: 'High Heel Peak', scrub: 0.48, cue: 'Drive up smoothly onto the big toe mound as high as possible and pause.', muscleTarget: 'Peak calf contraction' },
      { step: 3, title: 'Slow Negative & Switch', scrub: 0.86, cue: 'Lower heel slowly below block level; switch feet at the mid-set cue.', muscleTarget: 'Achilles & gastroc eccentric strength' },
    ],
    mistakes: [
      'Bouncing rapidly at the bottom using Achilles stretch reflex.',
      'Rolling outward onto the pinky toe instead of pressing through the big toe.',
      'Bending the knee instead of keeping the leg straight.',
    ],
  },
  leg_raise_floor: {
    clipId: 'leg_raise_floor',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip flex', minDeg: 8, maxDeg: 90 },
    primaryMuscle: 'Lower Rectus Abdominis & Hip Flexors',
    secondaryMuscle: 'Transverse Abdominis',
    steps: [
      { step: 1, title: 'Hollow Low-Back Lock', scrub: 0.0, cue: 'Lie supine with hands beside hips, lower back pressed firmly flat into the mat.', muscleTarget: 'Posterior pelvic tilt brace' },
      { step: 2, title: 'Raise Straight Legs', scrub: 0.48, cue: 'Lift straight legs smoothly together until perpendicular to the floor.', muscleTarget: 'Lower ab & hip flexor contraction' },
      { step: 3, title: 'Slow Low Hover', scrub: 0.86, cue: 'Lower heels slowly to 2 inches above the mat without letting lower back arch.', muscleTarget: 'Eccentric core anti-extension' },
    ],
    mistakes: [
      'Allowing a gap to open under the lower back as legs descend.',
      'Bending knees or swinging legs up with momentum.',
      'Dropping heels straight onto the floor between reps.',
    ],
  },
  hanging_knee_raise: {
    clipId: 'hanging_knee_raise',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'elevated_front',
    props: { pullupBar: true },
    jointMetric: { label: 'Hip flex', minDeg: 10, maxDeg: 115 },
    primaryMuscle: 'Rectus Abdominis & Hip Flexors',
    secondaryMuscle: 'Forearm Flexors, Lats',
    steps: [
      { step: 1, title: 'Quiet Active Hang', scrub: 0.0, cue: 'Hang from bar with shoulders packed slightly down so body stays still.', muscleTarget: 'Scapular & grip control' },
      { step: 2, title: 'Curl Pelvis Up', scrub: 0.48, cue: 'Tuck knees toward chest while curling the tailbone upward at the top.', muscleTarget: 'Spinal flexion abdominal squeeze' },
      { step: 3, title: 'Dead-Stop Lower', scrub: 0.86, cue: 'Lower legs slowly without swinging backward under the bar.', muscleTarget: 'Anti-swing core control' },
    ],
    mistakes: [
      'Stopping once thighs hit 90 degrees without curling the pelvis.',
      'Swinging torso back and forth like a pendulum.',
      'Hanging passively with relaxed shoulders up around ears.',
    ],
  },
  hanging_leg_raise: {
    clipId: 'hanging_leg_raise',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'elevated_front',
    props: { pullupBar: true },
    jointMetric: { label: 'Hip flex', minDeg: 8, maxDeg: 125 },
    primaryMuscle: 'Rectus Abdominis & Iliopsoas',
    secondaryMuscle: 'Obliques, Lats, Grip Strength',
    steps: [
      { step: 1, title: 'Still Straight-Arm Hang', scrub: 0.0, cue: 'Brace lats lightly to stop any sway, toes pointed and legs straight.', muscleTarget: 'Full-body tension' },
      { step: 2, title: 'Toes-to-Bar Pike', scrub: 0.48, cue: 'Raise straight legs past horizontal and curl hips up toward the bar.', muscleTarget: 'Maximal abdominal flexion' },
      { step: 3, title: 'Controlled Descent', scrub: 0.86, cue: 'Lower straight legs smoothly back to hang without swing.', muscleTarget: 'Eccentric core control' },
    ],
    mistakes: [
      'Bending knees halfway up to make the lever shorter.',
      'Kipping back with shoulders to throw legs upward.',
      'Letting legs drop uncontrollably on the way down.',
    ],
  },
  windshield_wiper: {
    clipId: 'windshield_wiper',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'elevated_front',
    props: { pullupBar: true },
    jointMetric: { label: 'Trunk rot', minDeg: 0, maxDeg: 55 },
    primaryMuscle: 'Internal & External Obliques',
    secondaryMuscle: 'Rectus Abdominis, Lats, Forearms',
    steps: [
      { step: 1, title: 'Tucked L-Hang Top', scrub: 0.0, cue: 'Lift legs high toward the bar with torso slightly leaned back and lats engaged.', muscleTarget: 'Core & lat isometric lock' },
      { step: 2, title: 'Controlled Side Sweep', scrub: 0.48, cue: 'Sweep straight legs smoothly to one side under oblique control, then alternate.', muscleTarget: 'Rotational oblique strength' },
      { step: 3, title: 'Center Reset', scrub: 0.86, cue: 'Return legs cleanly through center before sweeping the opposite side.', muscleTarget: 'Rotational braking control' },
    ],
    mistakes: [
      'Swinging legs rapidly using momentum rather than oblique control.',
      'Dropping hips down while rotating.',
      'Losing grip tension and bending elbows unevenly.',
    ],
  },
  reverse_crunch: {
    clipId: 'reverse_crunch',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip flex', minDeg: 75, maxDeg: 135 },
    primaryMuscle: 'Rectus Abdominis (Lower Fibers)',
    secondaryMuscle: 'External Obliques, Transverse Abdominis',
    steps: [
      { step: 1, title: '90-90 Supine Hover', scrub: 0.0, cue: 'Lie on mat with knees bent ~90 degrees, thighs vertical, lower back flat.', muscleTarget: 'Core pre-brace' },
      { step: 2, title: 'Pelvic Posterior Curl', scrub: 0.48, cue: 'Peel tailbone and lower hips off the mat, curling knees toward ribs.', muscleTarget: 'True spinal flexion contraction' },
      { step: 3, title: 'Slow Unroll', scrub: 0.86, cue: 'Roll spine back down one vertebra at a time without lower-back arch.', muscleTarget: 'Controlled abdominal negative' },
    ],
    mistakes: [
      'Pumping feet up and down using momentum without lifting hips.',
      'Kicking legs straight forward and arching the lower back.',
      'Pulling on the neck or lifting shoulders wildly.',
    ],
  },
  prone_cobra: {
    clipId: 'prone_cobra',
    category: 'Pull',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Spine ext', minDeg: 0, maxDeg: 28 },
    primaryMuscle: 'Lower/Mid Trapezius, Rear Delts & Erectors',
    secondaryMuscle: 'Rhomboids, External Rotators',
    steps: [
      { step: 1, title: 'Prone Overhead Reach', scrub: 0.0, cue: 'Lie face down on mat, forehead hovered, arms overhead with thumbs up.', muscleTarget: 'Posterior shoulder & upper-back setup' },
      { step: 2, title: 'Sweep & Squeeze', scrub: 0.48, cue: 'Lift chest slightly and sweep straight arms wide into a W/cobra beside hips, thumbs rotated out.', muscleTarget: 'Scapular retraction & thoracic extension' },
      { step: 3, title: 'Controlled Return', scrub: 0.86, cue: 'Glide arms slowly back overhead without resting hands on the mat.', muscleTarget: 'Continuous postural endurance' },
    ],
    mistakes: [
      'Cranking the neck backward instead of keeping gaze at the mat.',
      'Hyperextending the lower back while leaving shoulder blades un-pinched.',
      'Dropping arms onto the floor mid-rep.',
    ],
  },
  plank: {
    clipId: 'plank',
    category: 'Core',
    motionType: 'hold',
    bilateralMode: 'symmetric',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Core brace', minDeg: 175, maxDeg: 180 },
    primaryMuscle: 'Transverse & Rectus Abdominis',
    secondaryMuscle: 'Serratus Anterior, Glutes, Quads',
    steps: [
      { step: 1, title: 'Forearm Stack', scrub: 0.0, cue: 'Elbows directly under shoulders, forearms parallel, palms flat or lightly clasped.', muscleTarget: 'Shoulder & serratus lock' },
      { step: 2, title: 'Posterior Pelvic Tuck', scrub: 0.5, cue: 'Squeeze glutes and quads hard, tuck tailbone slightly, and breathe steadily behind the brace.', muscleTarget: 'Full-body anti-extension hold' },
    ],
    mistakes: [
      'Letting hips sag toward the mat and overloading the lower back.',
      'Piking hips high into the air to take tension off abs.',
      'Holding your breath instead of controlled braced breathing.',
    ],
  },
  side_plank: {
    clipId: 'side_plank',
    category: 'Core',
    motionType: 'hold',
    bilateralMode: 'splitMidSet',
    framing: 'floor_3q',
    props: { mat: true },
    jointMetric: { label: 'Core brace', minDeg: 174, maxDeg: 180 },
    primaryMuscle: 'Obliques & Quadratus Lumborum',
    secondaryMuscle: 'Glute Medius, Shoulder Stabilizers',
    steps: [
      { step: 1, title: 'Stacked Side Alignment', scrub: 0.0, cue: 'Elbow directly under shoulder, feet stacked, hips lifted into a crisp diagonal line.', muscleTarget: 'Lateral chain alignment' },
      { step: 2, title: 'Brace & Switch Mid-Hold', scrub: 0.5, cue: 'Keep top hip stacked without rolling forward; switch sides halfway through the timer.', muscleTarget: 'Anti-lateral-flexion endurance' },
    ],
    mistakes: [
      'Letting the bottom hip sink toward the floor.',
      'Rotating the top shoulder forward toward the mat.',
      'Placing the supporting elbow too far away from the ribcage.',
    ],
  },
  wall_sit: {
    clipId: 'wall_sit',
    category: 'Legs',
    motionType: 'hold',
    bilateralMode: 'symmetric',
    framing: 'standing_side',
    props: { mat: true, wall: true },
    jointMetric: { label: 'Knee flex', minDeg: 88, maxDeg: 92 },
    primaryMuscle: 'Quadriceps (Isometric)',
    secondaryMuscle: 'Glutes, Calves, Core',
    steps: [
      { step: 1, title: '90-Degree Wall Lock', scrub: 0.0, cue: 'Slide back flat against wall until thighs are parallel to floor and shins are vertical.', muscleTarget: 'Quad isometric loading' },
      { step: 2, title: 'Steady Braced Hold', scrub: 0.5, cue: 'Press heels evenly into the floor, keep hands off thighs, and breathe rhythmically.', muscleTarget: 'Isometric endurance under load' },
    ],
    mistakes: [
      'Resting hands on thighs to unload the quads.',
      'Setting hips too high (shallow angle) or knees past toes.',
      'Letting knees cave inward together.',
    ],
  },
  bird_dog: {
    clipId: 'bird_dog',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip/Spine', minDeg: 90, maxDeg: 178 },
    primaryMuscle: 'Multifidus, Erector Spinae & Gluteus Maximus',
    secondaryMuscle: 'Transverse Abdominis, Rear Delts',
    steps: [
      { step: 1, title: 'Quadruped Neutral Table', scrub: 0.0, cue: 'Hands under shoulders, knees under hips, spine flat and gaze down at mat.', muscleTarget: 'Neutral spinal alignment' },
      { step: 2, title: 'Opposite Reach & Kick', scrub: 0.48, cue: 'Extend opposite arm forward and leg straight back to hip height without twisting pelvis.', muscleTarget: 'Cross-chain anti-rotation' },
      { step: 3, title: 'Controlled Return & Alternate', scrub: 0.86, cue: 'Bring hand and knee smoothly back to start and mirror on the opposite side.', muscleTarget: 'Pelvic stability control' },
    ],
    mistakes: [
      'Kicking the leg above hip height and arching the lower back.',
      'Shifting weight wildly sideways onto the supporting hip.',
      'Rushing through reps without pausing at full reach.',
    ],
  },
  dead_bug: {
    clipId: 'dead_bug',
    category: 'Core',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Hip/Core', minDeg: 85, maxDeg: 172 },
    primaryMuscle: 'Transverse Abdominis & Rectus Abdominis',
    secondaryMuscle: 'Hip Flexors, Shoulder Stabilizers',
    steps: [
      { step: 1, title: '90-90 Supine Lock', scrub: 0.0, cue: 'Arms straight up, knees bent 90 degrees over hips, lower back pressed tight to mat.', muscleTarget: 'Anterior core & rib-pelvis lock' },
      { step: 2, title: 'Opposite Lower & Reach', scrub: 0.48, cue: 'Slowly extend opposite heel and arm toward the floor while keeping lumbar spine glued down.', muscleTarget: 'Deep anti-extension core challenge' },
      { step: 3, title: 'Return & Mirror', scrub: 0.86, cue: 'Exhale back to 90-90 start before extending the opposite diagonal.', muscleTarget: 'Cross-body coordination' },
    ],
    mistakes: [
      'Lower back peeling off the mat as the leg extends.',
      'Dropping the non-working leg or arm out of position.',
      'Moving too fast to feel abdominal tension.',
    ],
  },
  mountain_climber: {
    clipId: 'mountain_climber',
    category: 'Conditioning',
    motionType: 'concentricFirst',
    bilateralMode: 'mirrorPerRep',
    framing: 'floor_side',
    props: { mat: true },
    jointMetric: { label: 'Knee drive', minDeg: 15, maxDeg: 118 },
    primaryMuscle: 'Hip Flexors, Core & Shoulders',
    secondaryMuscle: 'Quadriceps, Chest, Conditioning',
    steps: [
      { step: 1, title: 'High Plank Stack', scrub: 0.0, cue: 'Shoulders stacked over wrists, body straight, hips low and level.', muscleTarget: 'Shoulder & core stability' },
      { step: 2, title: 'Crisp Knee Drive', scrub: 0.48, cue: 'Drive one knee forcefully toward chest without letting hips bounce upward.', muscleTarget: 'Hip flexor & lower ab speed' },
      { step: 3, title: 'Quick Swap', scrub: 0.86, cue: 'Return foot cleanly to plank and alternate legs smoothly.', muscleTarget: 'Cardio-core cadence' },
    ],
    mistakes: [
      'Bouncing hips high into the air with every step.',
      'Drifting shoulders backward behind the wrists.',
      'Dragging toes or letting the lower back sag.',
    ],
  },
  burpee: {
    clipId: 'burpee',
    category: 'Conditioning',
    motionType: 'eccentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true },
    jointMetric: { label: 'Hip/Knee', minDeg: 10, maxDeg: 120 },
    primaryMuscle: 'Full-Body Conditioning, Quads, Chest & Core',
    secondaryMuscle: 'Shoulders, Triceps, Glutes, Calves',
    steps: [
      { step: 1, title: 'Squat & Plant Hands', scrub: 0.22, cue: 'Drop hips into a squat and plant hands firmly shoulder-width on the mat.', muscleTarget: 'Lower & upper transition' },
      { step: 2, title: 'Plank Kickback', scrub: 0.50, cue: 'Kick feet back cleanly into a tight high plank with zero lower-back sag.', muscleTarget: 'Core & shoulder brace' },
      { step: 3, title: 'Snap & Vertical Jump', scrub: 0.88, cue: 'Hop feet outside hands, stand explosively, and finish with a crisp reach jump.', muscleTarget: 'Full-body triple extension' },
    ],
    mistakes: [
      'Collapsing hips into a hyperextended worm in the plank phase.',
      'Landing on narrow toes instead of flat athletic feet before jumping.',
      'Skipping full hip extension at the top jump.',
    ],
  },
  jumping_jack: {
    clipId: 'jumping_jack',
    category: 'Conditioning',
    motionType: 'concentricFirst',
    bilateralMode: 'symmetric',
    framing: 'standing_front',
    props: { mat: true },
    jointMetric: { label: 'Shoulder', minDeg: 10, maxDeg: 165 },
    primaryMuscle: 'Deltoids, Calves & Hip Abductors',
    secondaryMuscle: 'Cardiovascular Endurance, Core',
    steps: [
      { step: 1, title: 'Tall Ready Stance', scrub: 0.0, cue: 'Stand tall with feet together, arms relaxed at sides, light on the balls of feet.', muscleTarget: 'Elastic calf readiness' },
      { step: 2, title: 'Star Extension', scrub: 0.48, cue: 'Hop feet out past shoulder width while sweeping arms overhead in a full arc.', muscleTarget: 'Full shoulder & hip abduction' },
      { step: 3, title: 'Soft Return', scrub: 0.86, cue: 'Spring lightly back to start with knees soft and core lightly braced.', muscleTarget: 'Rhythmic coordination' },
    ],
    mistakes: [
      'Cutting the arm arc short around shoulder height.',
      'Landing flat and heavy on locked knees.',
      'Dropping head and shoulders forward.',
    ],
  },
  easy_walk: {
    clipId: 'easy_walk',
    category: 'Recovery',
    motionType: 'loop',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true },
    jointMetric: { label: 'Stride', minDeg: 8, maxDeg: 35 },
    primaryMuscle: 'Aerobic Recovery & Hip Mobility',
    secondaryMuscle: 'Calves, Glutes, Postural Spine',
    steps: [
      { step: 1, title: 'Tall Relaxed Posture', scrub: 0.0, cue: 'Walk at an easy conversational pace with shoulders relaxed and natural arm swing.', muscleTarget: 'Active blood flow & recovery' },
      { step: 2, title: 'Heel-to-Toe Stride', scrub: 0.5, cue: 'Roll smoothly from heel through midfoot while breathing deeply.', muscleTarget: 'Low-impact joint flush' },
    ],
    mistakes: [
      'Turning recovery into an intense sprint.',
      'Slouching shoulders forward while staring down.',
      'Overstriding stiffly ahead of the center of mass.',
    ],
  },
  mobility_stretch: {
    clipId: 'mobility_stretch',
    category: 'Recovery',
    motionType: 'loop',
    bilateralMode: 'symmetric',
    framing: 'standing_3q',
    props: { mat: true },
    jointMetric: { label: 'Mobility', minDeg: 10, maxDeg: 120 },
    primaryMuscle: 'Thoracic Spine, Shoulders & Hip Flexors',
    secondaryMuscle: 'Hamstrings, Lower Back',
    steps: [
      { step: 1, title: 'Overhead Reach & Open', scrub: 0.25, cue: 'Inhale tall overhead reaching ribcage long without jamming the lower back.', muscleTarget: 'Thoracic & shoulder decompression' },
      { step: 2, title: 'Controlled Hinge Fold', scrub: 0.72, cue: 'Exhale into a smooth hip hinge stretch to lengthen hamstrings and back.', muscleTarget: 'Posterior chain mobility' },
    ],
    mistakes: [
      'Bouncing aggressively into end-range stretches.',
      'Holding breath instead of exhaling into tension.',
      'Forcing depth by rounding the spine sharply.',
    ],
  },
};

function hasWord(norm, ...words) {
  return words.some((w) => norm.includes(w));
}

/**
 * Resolves any exercise name (from workout-routine.json, progressionLadder.js,
 * WorkoutBuilder.jsx PRESET_EXERCISES, or custom input) to a complete
 * biomechanical animation, prop, camera, and form-guide configuration.
 */
export function resolveExerciseConfig(exerciseName = '') {
  const raw = String(exerciseName || '').trim();
  const norm = raw.toLowerCase();
  const isWeighted = norm.includes('backpack') || norm.includes('weighted');
  const isBottles = norm.includes('bottle');

  let clipId = 'bicep_curl';

  // Conditioning & Recovery
  if (hasWord(norm, 'easy walk', 'walk')) clipId = 'easy_walk';
  else if (hasWord(norm, 'mobility', 'stretch')) clipId = 'mobility_stretch';
  else if (hasWord(norm, 'jumping jack')) clipId = 'jumping_jack';
  else if (hasWord(norm, 'burpee')) clipId = 'burpee';
  else if (hasWord(norm, 'mountain climber')) clipId = 'mountain_climber';

  // Core & Floor Holds
  else if (hasWord(norm, 'bird dog')) clipId = 'bird_dog';
  else if (hasWord(norm, 'dead bug')) clipId = 'dead_bug';
  else if (hasWord(norm, 'side plank')) clipId = 'side_plank';
  else if (hasWord(norm, 'plank')) clipId = 'plank';
  else if (hasWord(norm, 'wall sit')) clipId = 'wall_sit';
  else if (hasWord(norm, 'windshield wiper')) clipId = 'windshield_wiper';
  else if (hasWord(norm, 'hanging knee raise')) clipId = 'hanging_knee_raise';
  else if (hasWord(norm, 'hanging leg raise')) clipId = 'hanging_leg_raise';
  else if (hasWord(norm, 'leg raise')) clipId = 'leg_raise_floor';
  else if (hasWord(norm, 'reverse crunch')) clipId = 'reverse_crunch';
  else if (hasWord(norm, 'prone cobra', 'snow angel', 'superman')) clipId = 'prone_cobra';

  // Pull & Arms
  else if (hasWord(norm, 'curl', 'bicep')) clipId = 'bicep_curl';
  else if (hasWord(norm, 'archer pull')) clipId = 'archer_pullup';
  else if (hasWord(norm, 'pull-up', 'pullup', 'pull up', 'chin-up', 'chinup')) clipId = 'pullup';
  else if (hasWord(norm, 'archer inverted row', 'archer row')) clipId = 'archer_row';
  else if (hasWord(norm, 'inverted row') && hasWord(norm, 'elevated', 'chair')) clipId = 'inverted_row_elevated';
  else if (hasWord(norm, 'inverted row')) clipId = 'inverted_row';
  else if (hasWord(norm, 'row')) clipId = 'bent_over_row';

  // Push Variants
  else if (hasWord(norm, 'wall handstand', 'handstand push')) clipId = 'wall_hspu';
  else if (hasWord(norm, 'elevated pike', 'feet-elevated pike')) clipId = 'elevated_pike_pushup';
  else if (hasWord(norm, 'pike')) clipId = 'pike_pushup';
  else if (hasWord(norm, 'diamond')) clipId = 'diamond_pushup';
  else if (hasWord(norm, 'archer push')) clipId = 'archer_pushup';
  else if (hasWord(norm, 'one-arm')) clipId = 'one_arm_pushup';
  else if (hasWord(norm, 'decline push')) clipId = 'decline_pushup';
  else if (hasWord(norm, 'incline push')) clipId = 'incline_pushup';
  else if (hasWord(norm, 'push-up', 'pushup', 'push up')) clipId = 'pushup';
  else if (hasWord(norm, 'single-leg chair dip')) clipId = 'single_leg_chair_dip';
  else if (hasWord(norm, 'dip')) clipId = 'chair_dip';

  // Lower Body
  else if (hasWord(norm, 'bulgarian', 'split squat')) clipId = 'bulgarian_split_squat';
  else if (hasWord(norm, 'pistol')) clipId = 'pistol_squat';
  else if (hasWord(norm, 'box squat')) clipId = 'box_squat_single';
  else if (hasWord(norm, 'jump squat')) clipId = 'jump_squat';
  else if (hasWord(norm, 'squat')) clipId = 'squat';
  else if (hasWord(norm, 'lunge')) clipId = 'reverse_lunge';
  else if (hasWord(norm, 'single-leg rdl')) clipId = 'single_leg_rdl';
  else if (hasWord(norm, 'rdl', 'deadlift')) clipId = 'rdl';
  else if (hasWord(norm, 'single-leg glute bridge')) clipId = 'single_leg_glute_bridge';
  else if (hasWord(norm, 'glute bridge', 'bridge')) clipId = 'glute_bridge';
  else if (hasWord(norm, 'calf raise')) clipId = 'single_leg_calf_raise';

  const base = CLIP_DEFINITIONS[clipId] || CLIP_DEFINITIONS.bicep_curl;

  // Dynamic prop overrides for weighted / bottle tiers
  const props = { ...base.props };
  if (clipId === 'bicep_curl') {
    props.curlWeights = isBottles ? 'bottles' : 'dumbbells';
    props.backpack = false;
  } else if (clipId === 'rdl' || clipId === 'bent_over_row') {
    props.backpack = false;
    props.curlWeights = 'dumbbells';
  } else if (isWeighted && !props.pullupBar) {
    props.backpack = true;
  } else if (isWeighted && props.pullupBar) {
    props.backpack = true;
  }

  return {
    ...base,
    exerciseName: raw || 'Backpack curls',
    props,
    clipUrl: `/models/anims/${base.clipId}.glb`,
    cameraFraming: CAMERA_FRAMINGS[base.framing] || CAMERA_FRAMINGS.standing_3q,
  };
}

/**
 * Curated grouped list for the 3D Form Studio exercise switcher, covering every
 * biomechanically distinct movement and plan variation.
 */
export const STUDIO_EXERCISE_GROUPS = [
  {
    group: 'Push & Chest / Shoulders / Triceps',
    items: [
      'Weighted push-ups (backpack)',
      'Incline push-ups',
      'Decline push-ups (feet on chair)',
      'Diamond push-ups',
      'Archer push-ups',
      'One-arm assisted push-ups',
      'Pike push-ups',
      'Feet-elevated pike push-ups',
      'Wall handstand push-up negatives',
      'Chair dips',
      'Single-leg chair dips',
    ],
  },
  {
    group: 'Pull & Back / Biceps',
    items: [
      'Pull-ups',
      'Archer pull-ups',
      'Inverted rows (feet on floor)',
      'Inverted rows (feet elevated on chair)',
      'Archer inverted rows',
      'Backpack rows',
      'Backpack curls',
      'Water-bottle curls',
    ],
  },
  {
    group: 'Lower Body',
    items: [
      'Deep squats',
      'Jump squats',
      'Single-leg box squats (chair)',
      'Pistol squat progression',
      'Bulgarian split squats',
      'Reverse lunges',
      'Backpack Romanian deadlifts',
      'Single-leg RDLs',
      'Glute bridges',
      'Single-leg glute bridges',
      'Single-leg calf raises',
    ],
  },
  {
    group: 'Core, Holds & Conditioning',
    items: [
      'Leg raises',
      'Hanging knee raises',
      'Hanging leg raises',
      'Windshield wipers',
      'Reverse crunches',
      'Prone cobra / reverse snow angels',
      'Plank',
      'Side plank',
      'Wall sit',
      'Bird dogs',
      'Dead bugs',
      'Mountain climbers',
      'Burpees',
      'Jumping jacks',
    ],
  },
];
