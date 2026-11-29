"""
Blender 5.3 All-Exercise Animation Baker.
Loads `assets_raw/human_athlete_rigged.blend` and generates lightweight,
anatomically accurate, grounded, prop-aligned animation-only GLB clips in
`public/models/anims/<clipId>.glb`.

Every clip is normalized to 1.0 second (30 frames @ 30fps, frames 0..30):
  t = 0.0 -> Starting / Neutral / Setup pose
  t = 0.5 -> Peak Depth / Peak Contraction pose
  t = 1.0 -> Clean return to Starting pose (seamless loop)

Bilateral exercises that mirror per-rep or split mid-set export TWO actions
inside the same GLB: `<clipId>_L` and `<clipId>_R` (plus `<clipId>` alias to L).

Usage:
  blender --background --python scripts/blender_generate_animations.py -- [clip1 clip2 ...]
"""

import math
import os
import sys
import bpy
from mathutils import Vector, Matrix, Quaternion, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
BLEND_PATH = os.path.join(ROOT, 'assets_raw', 'human_athlete_rigged.blend')
ANIMS_DIR = os.path.join(ROOT, 'public', 'models', 'anims')

FPS = 30
FRAMES = 30  # 0..30 inclusive -> 1.000s exact

# Segment lengths measured directly from human_athlete_rigged.blend:
#   Arm: Shoulder(0.205) -> Arm(0.480) = 0.2752; ForeArm(0.480->0.730) = 0.2507
#   Leg: UpLeg(0.89->0.49) = 0.4017; Leg(0.49->0.10) = 0.3914
L_UPPER_ARM = 0.275
L_FOREARM = 0.251
L_THIGH = 0.402
L_SHIN = 0.391
ANKLE_HEIGHT = 0.100  # ankle bone Z when foot is flat on floor (Z=0)

# Global direction constants in Blender space (+Z up, -Y forward, +X Left, -X Right)
UP = Vector((0.0, 0.0, 1.0))
DOWN = Vector((0.0, 0.0, -1.0))
FWD = Vector((0.0, -1.0, 0.0))
BACK = Vector((0.0, 1.0, 0.0))
LEFT = Vector((1.0, 0.0, 0.0))
RIGHT = Vector((-1.0, 0.0, 0.0))


def smooth01(t):
    """Smoothstep ease in/out on [0, 1]."""
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def pingpong(u):
    """Maps u in [0, 1] -> 0 -> 1 (at 0.5) -> 0 (at 1.0) with smooth inflection."""
    if u <= 0.5:
        return smooth01(u * 2.0)
    return smooth01((1.0 - u) * 2.0)


def vlerp(a, b, t):
    return Vector(a).lerp(Vector(b), t)


def flerp(a, b, t):
    return a + (b - a) * t


def solve_two_bone_ik(root_pos, target_pos, l1, l2, pole_hint):
    """
    Analytical law-of-cosines 2-bone IK solver.
    Returns (mid_joint_pos, clamped_end_pos).
    """
    root = Vector(root_pos)
    target = Vector(target_pos)
    diff = target - root
    dist = diff.length
    max_reach = (l1 + l2) * 0.996
    min_reach = abs(l1 - l2) + 0.02
    if dist < 1e-5:
        fwd_dir = Vector(pole_hint).normalized()
        dist = min_reach
    else:
        fwd_dir = diff / dist
    dist = max(min_reach, min(max_reach, dist))
    end_pos = root + fwd_dir * dist

    cos_a = max(-1.0, min(1.0, (l1 * l1 + dist * dist - l2 * l2) / (2.0 * l1 * dist)))
    sin_a = math.sqrt(max(0.0, 1.0 - cos_a * cos_a))

    # Bend normal perpendicular to limb axis toward pole_hint
    bend = Vector(pole_hint) - fwd_dir * Vector(pole_hint).dot(fwd_dir)
    if bend.length < 1e-5:
        bend = FWD - fwd_dir * FWD.dot(fwd_dir)
    if bend.length < 1e-5:
        bend = UP - fwd_dir * UP.dot(fwd_dir)
    bend.normalize()

    mid_pos = root + fwd_dir * (l1 * cos_a) + bend * (l1 * sin_a)
    return mid_pos, end_pos


def make_frame_mat(y_dir, z_hint):
    """Builds an orthonormal 3x3 rotation matrix with +Y=y_dir and +Z near z_hint."""
    y = Vector(y_dir).normalized()
    z = Vector(z_hint) - y * Vector(z_hint).dot(y)
    if z.length < 1e-5:
        fallback = FWD if abs(y.dot(FWD)) < 0.9 else UP
        z = fallback - y * fallback.dot(y)
    if z.length < 1e-5:
        z = LEFT - y * LEFT.dot(y)
    z.normalize()
    x = y.cross(z).normalized()
    z = x.cross(y).normalized()
    return Matrix((x, y, z)).transposed()


class RigPoser:
    """Top-down world-space kinematic rig poser for Blender PoseBones."""

    def __init__(self, arm_obj):
        self.arm = arm_obj
        self.bones = arm_obj.data.bones
        self.pb = arm_obj.pose.bones
        self.rest_3 = {b.name: b.matrix_local.to_3x3() for b in self.bones}
        self.rest_pos = {b.name: b.head_local.copy() for b in self.bones}
        self.rest_len = {b.name: b.length for b in self.bones}
        self.world_rot = {}
        self.world_head = {}
        self.world_tail = {}

    def reset(self):
        self.world_rot.clear()
        self.world_head.clear()
        self.world_tail.clear()
        for pb in self.pb:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
            pb.location = Vector((0, 0, 0))
            pb.scale = Vector((1, 1, 1))

    def set_hips(self, pelvis_pos, torso_up, torso_fwd):
        pb = self.pb['Hips']
        R_des = make_frame_mat(torso_up, torso_fwd)
        # Hips rest matrix_local is already (+X, +Z, -Y) == make_frame_mat(UP, FWD)
        R_rel = self.rest_3['Hips'].inverted() @ R_des
        pb.rotation_quaternion = R_rel.to_quaternion()
        # Hips location is in Hips rest-bone local frame: Hips.rest_pos + R_rest * loc = pelvis_pos
        delta_w = Vector(pelvis_pos) - self.rest_pos['Hips']
        pb.location = self.rest_3['Hips'].inverted() @ delta_w

        self.world_rot['Hips'] = R_des
        self.world_head['Hips'] = Vector(pelvis_pos)
        self.world_tail['Hips'] = Vector(pelvis_pos) + R_des.col[1] * self.rest_len['Hips']

    def set_bone_world(self, name, dir_w, z_hint):
        b = self.bones[name]
        pb = self.pb[name]
        parent_name = b.parent.name if b.parent else None
        R_des = make_frame_mat(dir_w, z_hint)

        if parent_name:
            R_parent_w = self.world_rot[parent_name]
            R_parent_rest = self.rest_3[parent_name]
            R_rest_local = R_parent_rest.inverted() @ self.rest_3[name]
            # R_des = R_parent_w @ R_rest_local @ R_basis
            R_basis = (R_parent_w @ R_rest_local).inverted() @ R_des
            offset_rest = self.rest_pos[name] - self.rest_pos[parent_name]
            head_w = self.world_head[parent_name] + R_parent_w @ (R_parent_rest.inverted() @ offset_rest)
        else:
            R_basis = self.rest_3[name].inverted() @ R_des
            head_w = self.rest_pos[name].copy()

        pb.rotation_quaternion = R_basis.to_quaternion()
        self.world_rot[name] = R_des
        self.world_head[name] = head_w
        self.world_tail[name] = head_w + R_des.col[1] * self.rest_len[name]
        return head_w, self.world_tail[name]

    def set_fingers(self, side, curl_factor=0.15, thumb_curl=0.15, spread=0.0):
        """Natural relaxed or gripping finger curl relative to Hand frame."""
        hand_name = f'{side}Hand'
        R_hand = self.world_rot[hand_name]
        hand_fwd = R_hand.col[1]  # along palm -> fingertips
        hand_up = R_hand.col[2]   # back of hand (+Z in T-pose)
        palm_in = -hand_up        # palm side (-Z in T-pose)
        sgn = 1.0 if side == 'Left' else -1.0

        for fname in ['Index', 'Middle', 'Ring', 'Pinky']:
            c = curl_factor
            if fname == 'Pinky':
                c *= 1.08
            elif fname == 'Index':
                c *= 0.94
            angles = [c * 0.75, c * 1.05, c * 0.85]
            cum = 0.0
            for i in range(3):
                cum += angles[i]
                bname = f'{side}Hand{fname}{i+1}'
                # Rotate palmward (around hand X)
                dir_w = (hand_fwd * math.cos(cum) + palm_in * math.sin(cum)).normalized()
                if spread != 0.0 and i == 0:
                    idx_offset = {'Index': -1.0, 'Middle': 0.0, 'Ring': 0.8, 'Pinky': 1.6}[fname]
                    dir_w = (dir_w + R_hand.col[0] * (idx_offset * spread * sgn * 0.15)).normalized()
                z_w = (hand_up * math.cos(cum) + hand_fwd * math.sin(cum)).normalized()
                self.set_bone_world(bname, dir_w, z_w)

        # Thumb: slightly angled forward/inward across palm
        t_dir0 = (hand_fwd * 0.75 + R_hand.col[0] * (-0.55 if side == 'Left' else 0.55) + palm_in * 0.25).normalized()
        for i in range(3):
            bname = f'{side}HandThumb{i+1}'
            ang = thumb_curl * (0.4 + 0.35 * i)
            dir_w = (t_dir0 * math.cos(ang) + palm_in * math.sin(ang)).normalized()
            self.set_bone_world(bname, dir_w, hand_up)

    def pose_from_spec(self, spec):
        """
        Applies a high-level biomechanical pose dictionary:
          pelvis: Vector(x,y,z)
          spine_pitch: float (radians, + = lean forward)
          spine_yaw: float (radians, + = twist left)
          spine_roll: float (radians, + = side bend right)
          neck_pitch: float
          head_pitch: float
          L_hand / R_hand: target world Vector (or None for natural hang)
          L_elbow_pole / R_elbow_pole: Vector
          L_palm_up / R_palm_up: Vector (back-of-hand direction!)
          L_grip / R_grip: float (0.0 open .. 1.1 fist)
          L_foot / R_foot: target ankle world Vector
          L_knee_pole / R_knee_pole: Vector
          L_toe_dir / R_toe_dir: Vector (heel->toe direction)
          L_toe_bend / R_toe_bend: float (radians toe tip curl upward)
          ground_z: optional target min ankle Z (adjusts Hips Z automatically if set)
        """
        self.reset()
        pelvis = Vector(spec.get('pelvis', (0.0, 0.03, 0.90)))
        torso_up = Vector(spec.get('torso_up', UP)).normalized()
        torso_fwd = Vector(spec.get('torso_fwd', FWD)).normalized()
        self.set_hips(pelvis, torso_up, torso_fwd)

        # Build torso basis for incremental spine articulation
        sp_p = spec.get('spine_pitch', 0.0)
        sp_y = spec.get('spine_yaw', 0.0)
        sp_r = spec.get('spine_roll', 0.0)

        R_hips = make_frame_mat(torso_up, torso_fwd)
        cur_up = torso_up
        cur_fwd = torso_fwd
        for i, bname in enumerate(['Spine', 'Spine1', 'Spine2']):
            frac = [0.28, 0.36, 0.36][i]
            # Rotate around current torso X (pitch), Z/Y (yaw), Y/Z (roll)
            R_cur = make_frame_mat(cur_up, cur_fwd)
            rot_local = Euler((sp_p * frac, sp_y * frac, sp_r * frac), 'XYZ').to_matrix()
            R_next = R_cur @ rot_local
            cur_up = R_next.col[1]
            cur_fwd = R_next.col[2]
            self.set_bone_world(bname, cur_up, cur_fwd)

        # Neck & Head
        R_chest = self.world_rot['Spine2']
        neck_p = spec.get('neck_pitch', -sp_p * 0.25)
        head_p = spec.get('head_pitch', -sp_p * 0.35)
        neck_yaw = spec.get('head_yaw', 0.0)
        R_neck = R_chest @ Euler((neck_p, neck_yaw * 0.4, 0.0), 'XYZ').to_matrix()
        self.set_bone_world('Neck', R_neck.col[1], R_neck.col[2])
        R_head = R_neck @ Euler((head_p, neck_yaw * 0.6, 0.0), 'XYZ').to_matrix()
        self.set_bone_world('Head', R_head.col[1], R_head.col[2])

        # Arms (Clavicle -> UpperArm -> ForeArm -> Hand -> Fingers)
        chest_right = -R_chest.col[0]  # R_chest.col[0] points anatomical Left (+X)
        chest_left = R_chest.col[0]
        chest_up = R_chest.col[1]
        chest_fwd = R_chest.col[2]

        for side in ['Left', 'Right']:
            sgn = 1.0 if side == 'Left' else -1.0
            lat = chest_left if side == 'Left' else chest_right
            sh_lift = spec.get(f'{side[0]}_sh_lift', 0.0)
            sh_fwd = spec.get(f'{side[0]}_sh_fwd', 0.0)
            sh_dir = (lat + chest_up * (0.04 + sh_lift) + chest_fwd * (0.08 + sh_fwd)).normalized()
            _, sh_tail = self.set_bone_world(f'{side}Shoulder', sh_dir, chest_up)

            hand_target = spec.get(f'{side[0]}_hand')
            if hand_target is None:
                # Default natural athletic arm hang beside torso
                hand_target = sh_tail + lat * 0.06 - chest_up * 0.46 + chest_fwd * 0.06
            elbow_pole = Vector(spec.get(f'{side[0]}_elbow_pole', (-chest_fwd * 0.8 + lat * 0.5 - chest_up * 0.2)))
            elbow_pos, wrist_pos = solve_two_bone_ik(sh_tail, hand_target, L_UPPER_ARM, L_FOREARM, elbow_pole)

            upper_dir = (elbow_pos - sh_tail).normalized()
            fore_dir = (wrist_pos - elbow_pos).normalized()
            # Keep arm z_hint pointing perpendicular to bend plane (lateral/up) so shoulder doesn't twist wildly
            arm_z = Vector(spec.get(f'{side[0]}_arm_up', (chest_up * 0.6 + lat * 0.4 - chest_fwd * 0.3)))
            self.set_bone_world(f'{side}Arm', upper_dir, arm_z)

            fore_z = Vector(spec.get(f'{side[0]}_palm_up', arm_z))
            self.set_bone_world(f'{side}ForeArm', fore_dir, fore_z)

            hand_dir = Vector(spec.get(f'{side[0]}_hand_dir', fore_dir)).normalized()
            palm_up = Vector(spec.get(f'{side[0]}_palm_up', fore_z))
            self.set_bone_world(f'{side}Hand', hand_dir, palm_up)

            grip = spec.get(f'{side[0]}_grip', 0.18)
            self.set_fingers(side, curl_factor=grip, thumb_curl=grip * 0.85, spread=spec.get(f'{side[0]}_spread', 0.0))

        # Legs (UpLeg -> Leg -> Foot -> ToeBase)
        for side in ['Left', 'Right']:
            sgn = 1.0 if side == 'Left' else -1.0
            hip_head = self.world_head['Hips'] + R_hips @ (self.rest_3['Hips'].inverted() @ (self.rest_pos[f'{side}UpLeg'] - self.rest_pos['Hips']))
            foot_target = Vector(spec.get(f'{side[0]}_foot', (sgn * 0.172, 0.038, ANKLE_HEIGHT)))
            knee_pole = Vector(spec.get(f'{side[0]}_knee_pole', torso_fwd + (LEFT if side == 'Left' else RIGHT) * 0.12))

            knee_pos, ankle_pos = solve_two_bone_ik(hip_head, foot_target, L_THIGH, L_SHIN, knee_pole)
            thigh_dir = (knee_pos - hip_head).normalized()
            shin_dir = (ankle_pos - knee_pos).normalized()

            # Thigh +Z points along knee_pole (anterior thigh)
            self.set_bone_world(f'{side}UpLeg', thigh_dir, knee_pole)
            self.set_bone_world(f'{side}Leg', shin_dir, knee_pole)

            toe_dir = Vector(spec.get(f'{side[0]}_toe_dir', (0.0, -0.82, -0.56))).normalized()
            # Avoid collinearity when toe_dir points nearly vertical (+/-Z):
            # - If toes point UP (supine/inverted), dorsal foot faces FWD (-Y)
            # - If toes point DOWN (hanging/standing), dorsal foot faces FWD (-Y) / UP
            if toe_dir.z > 0.75:
                default_foot_up = FWD
            elif toe_dir.z < -0.75:
                default_foot_up = FWD
            else:
                default_foot_up = UP
            foot_up = Vector(spec.get(f'{side[0]}_foot_up', default_foot_up))
            self.set_bone_world(f'{side}Foot', toe_dir, foot_up)

            toe_flat_dir = Vector(spec.get(f'{side[0]}_toe_tip_dir', (toe_dir.x, toe_dir.y, spec.get(f'{side[0]}_toe_bend', 0.0)))).normalized()
            self.set_bone_world(f'{side}ToeBase', toe_flat_dir, foot_up)

        # Optional automatic height grounding: adjust Hips so lowest ankle/foot/contact matches target Z
        if 'ground_ankle_z' in spec:
            target_z = spec['ground_ankle_z']
            cur_z = min(self.world_head['LeftFoot'].z, self.world_head['RightFoot'].z)
            dz = target_z - cur_z
            if abs(dz) > 1e-4:
                spec2 = dict(spec)
                del spec2['ground_ankle_z']
                spec2['pelvis'] = (pelvis.x, pelvis.y, pelvis.z + dz)
                self.pose_from_spec(spec2)


# ==============================================================================
# EXERCISE CHOREOGRAPHY DEFINITIONS (44 BIOMECHANICALLY DISTINCT CLIPS)
# ==============================================================================

def _standing_base(pelvis_z=0.90, stance_half=0.17):
    return {
        'pelvis': (0.0, 0.03, pelvis_z),
        'torso_up': UP,
        'torso_fwd': FWD,
        'L_foot': (stance_half, 0.035, ANKLE_HEIGHT),
        'R_foot': (-stance_half, 0.035, ANKLE_HEIGHT),
        'L_knee_pole': (0.14, -1.0, 0.0),
        'R_knee_pole': (-0.14, -1.0, 0.0),
        'L_toe_dir': (0.08, -0.82, -0.56),
        'R_toe_dir': (-0.08, -0.82, -0.56),
        'L_toe_tip_dir': (0.08, -0.99, 0.0),
        'R_toe_tip_dir': (-0.08, -0.99, 0.0),
    }


def pose_bicep_curl(u, side='L'):
    p = pingpong(u)
    s = _standing_base()
    s['spine_pitch'] = flerp(0.02, -0.02, p)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        sh_x = sgn * 0.215
        el_pos = Vector((sh_x, 0.05, 1.11))
        ang = flerp(0.28, 2.32, p)  # ~16deg to ~133deg
        fore_dir = Vector((0.0, -math.sin(ang), -math.cos(ang))).normalized()
        hand_pos = el_pos + fore_dir * L_FOREARM
        s[f'{sd}_hand'] = hand_pos
        s[f'{sd}_elbow_pole'] = (sgn * 0.12, 0.90, -0.2)
        # Keep upper arm & forearm +Z aligned so elbow never twists along forearm axis
        s[f'{sd}_arm_up'] = (sgn * 0.95, 0.0, 0.1)
        # Supinated grip: back of hand faces forward/downward so palm faces up/shoulders
        s[f'{sd}_palm_up'] = Vector((0.0, -math.cos(ang), math.sin(ang))).normalized() * -1.0
        s[f'{sd}_hand_dir'] = fore_dir
        s[f'{sd}_grip'] = 1.05
    return s


def pose_squat(u, side='L'):
    p = pingpong(u)
    s = _standing_base(stance_half=0.20)
    hip_z = flerp(0.90, 0.50, p)
    hip_y = flerp(0.03, 0.16, p)
    s['pelvis'] = (0.0, hip_y, hip_z)
    s['spine_pitch'] = flerp(0.04, 0.42, p)
    s['L_knee_pole'] = (0.28, -1.0, 0.1)
    s['R_knee_pole'] = (-0.28, -1.0, 0.1)
    s['L_toe_dir'] = (0.14, -0.80, -0.58)
    s['R_toe_dir'] = (-0.14, -0.80, -0.58)
    # Arms swing forward for counterbalance during descent
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * flerp(0.26, 0.20, p), flerp(0.02, -0.42, p), flerp(0.88, 1.05, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.7, -0.5)
        s[f'{sd}_palm_up'] = (sgn * 0.6, 0.0, 0.7)
        s[f'{sd}_grip'] = 0.25
    return s


def pose_jump_squat(u, side='L'):
    # u=0..0.35 dip, 0.35..0.55 airborne peak, 0.55..1.0 land & stand
    if u < 0.35:
        p = smooth01(u / 0.35)
        air = 0.0
        arm_y = flerp(-0.05, 0.25, p)
        arm_z = flerp(0.90, 0.78, p)
        hip_z = flerp(0.90, 0.58, p)
        hip_y = flerp(0.03, 0.13, p)
        sp_p = flerp(0.04, 0.40, p)
    elif u < 0.60:
        t = (u - 0.35) / 0.25
        # Peak airborne at u=0.50
        air = math.sin(t * math.pi) * 0.34
        arm_y = flerp(0.25, -0.18, smooth01(t))
        arm_z = flerp(0.78, 1.55, smooth01(t))
        hip_z = flerp(0.58, 0.94, smooth01(t)) + air
        hip_y = flerp(0.13, 0.02, smooth01(t))
        sp_p = flerp(0.40, -0.05, smooth01(t))
    else:
        t = (u - 0.60) / 0.40
        # Soft landing bend then recover
        absorb = math.sin(t * math.pi) * 0.75
        air = 0.0
        arm_y = flerp(-0.18, -0.05, smooth01(t))
        arm_z = flerp(1.55, 0.90, smooth01(t))
        hip_z = flerp(0.90, 0.64, absorb)
        hip_y = flerp(0.03, 0.10, absorb)
        sp_p = flerp(0.04, 0.30, absorb)

    s = _standing_base(stance_half=0.19)
    s['pelvis'] = (0.0, hip_y, hip_z)
    s['spine_pitch'] = sp_p
    s['L_foot'] = (0.19, 0.035, ANKLE_HEIGHT + air)
    s['R_foot'] = (-0.19, 0.035, ANKLE_HEIGHT + air)
    if air > 0.03:
        s['L_toe_dir'] = (0.08, -0.45, -0.89)
        s['R_toe_dir'] = (-0.08, -0.45, -0.89)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.25, arm_y, arm_z + air)
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.8, -0.3)
        s[f'{sd}_palm_up'] = (sgn * 0.7, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.2
    return s


def _plank_frame(hip_z, hip_y, body_angle_rad, foot_y=0.82, foot_z=0.10, elbow_z=0.04, hand_y=-0.56):
    """Helper for push-ups & planks: head toward -Y (glTF +Z), feet toward +Y (glTF -Z)."""
    torso_up = Vector((0.0, -math.cos(body_angle_rad), math.sin(body_angle_rad))).normalized()
    # In plank facing floor: chest faces DOWN (-Z), so torso_fwd (anterior chest!) faces DOWN-FORWARD
    torso_fwd = Vector((0.0, -math.sin(body_angle_rad), -math.cos(body_angle_rad))).normalized()
    return torso_up, torso_fwd


def pose_pushup(u, side='L', hand_x=0.26, hand_y=-0.55, hand_z=0.045, foot_z=0.145, foot_y=0.86, diamond=False, decline=False, incline=False):
    p = pingpong(u)
    if incline:
        # Hands planted on front top cushion of chair (Z_three [0.36..0.76], top=0.45m); chest stays outside & above!
        ang_top = 0.58
        ang_bot = 0.38
        hand_x = 0.20
        hand_z = 0.47
        hand_y = -0.45
        foot_y = 0.98
        foot_z = 0.145
        pelvis_top = Vector((0.0, 0.26, 0.48))
        pelvis_bot = Vector((0.0, 0.25, 0.36))
    elif decline:
        # Feet elevated on chair (Z=0.45m top), straight decline plank above mat with toes clear of cushion
        ang_top = -0.05
        ang_bot = -0.24
        foot_z = 0.585
        foot_y = 0.74
        pelvis_top = Vector((0.0, 0.08, 0.51))
        pelvis_bot = Vector((0.0, 0.08, 0.40))
    else:
        ang_top = 0.18
        ang_bot = 0.09
        pelvis_top = Vector((0.0, 0.06, 0.36))
        pelvis_bot = Vector((0.0, 0.06, 0.25))

    ang = flerp(ang_top, ang_bot, p)
    pelvis = vlerp(pelvis_top, pelvis_bot, p)
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, ang)

    if diamond:
        hand_x = 0.065
        hand_y = -0.48

    s = {
        'pelvis': pelvis,
        'torso_up': torso_up,
        'torso_fwd': torso_fwd,
        'spine_pitch': flerp(-0.02, 0.0, p),
        'neck_pitch': -0.45,
        'head_pitch': -0.35,
        'L_foot': (0.11, foot_y, foot_z),
        'R_foot': (-0.11, foot_y, foot_z),
        'L_knee_pole': (0.04, -0.2, -1.0),
        'R_knee_pole': (-0.04, -0.2, -1.0),
        'L_toe_dir': (0.0, -0.25, -0.97),
        'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25),
        'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * hand_x, hand_y, hand_z)
        s[f'{sd}_elbow_pole'] = (sgn * (0.40 if diamond else 0.55), 0.68 if diamond else 0.75, 0.85 if diamond else 0.45)
        s[f'{sd}_arm_up'] = (0.0, 0.0, 1.0)
        s[f'{sd}_hand_dir'] = (-sgn * 0.25 if diamond else 0.0, -0.95, 0.0)
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.05
        s[f'{sd}_spread'] = 0.4
    return s


def pose_archer_pushup(u, side='L'):
    p = pingpong(u)
    sgn_w = 1.0 if side == 'L' else -1.0
    ang = flerp(0.18, 0.09, p)
    lat_shift = sgn_w * flerp(0.0, 0.22, p)
    pelvis = Vector((lat_shift, 0.06, flerp(0.35, 0.25, p)))
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, ang)
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': 0.0, 'neck_pitch': -0.45, 'head_pitch': -0.35,
        'L_foot': (0.14, 0.86, 0.145), 'R_foot': (-0.14, 0.86, 0.145),
        'L_knee_pole': (0.04, -0.2, -1.0), 'R_knee_pole': (-0.04, -0.2, -1.0),
        'L_toe_dir': (0.0, -0.25, -0.97), 'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25), 'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.46, -0.52, 0.045)
        s[f'{sd}_elbow_pole'] = (sgn * 0.5, 0.75, 0.45)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_hand_dir'] = (sgn * 0.4, -0.9, 0.0)
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.05
    return s


def pose_one_arm_pushup(u, side='L'):
    p = pingpong(u)
    w_sd = side
    a_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0
    ang = flerp(0.18, 0.09, p)
    pelvis = Vector((0.0, 0.06, flerp(0.35, 0.25, p)))
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, ang)
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': 0.0, 'neck_pitch': -0.45, 'head_pitch': -0.35,
        'L_foot': (0.30, 0.86, 0.145), 'R_foot': (-0.30, 0.86, 0.145),
        'L_knee_pole': (0.14, -0.2, -1.0), 'R_knee_pole': (-0.14, -0.2, -1.0),
        'L_toe_dir': (0.0, -0.25, -0.97), 'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25), 'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    s[f'{w_sd}_hand'] = (sgn_w * 0.06, -0.48, 0.045)
    s[f'{w_sd}_elbow_pole'] = (sgn_w * 0.40, 0.68, 0.85)
    s[f'{w_sd}_arm_up'] = UP
    s[f'{w_sd}_hand_dir'] = FWD
    s[f'{w_sd}_palm_up'] = UP
    s[f'{w_sd}_grip'] = 0.05

    # Assisting arm tucked cleanly behind hip/back or fingertip wide assist
    s[f'{a_sd}_hand'] = (-sgn_w * 0.36, -0.48, 0.045)
    s[f'{a_sd}_elbow_pole'] = (-sgn_w * 0.5, 0.6, 0.5)
    s[f'{a_sd}_arm_up'] = UP
    s[f'{a_sd}_hand_dir'] = FWD
    s[f'{a_sd}_palm_up'] = UP
    s[f'{a_sd}_grip'] = 0.2
    return s


def pose_pike_pushup(u, side='L', elevated=False):
    p = pingpong(u)
    if elevated:
        pelvis = vlerp((0.0, 0.08, 0.88), (0.0, 0.02, 0.74), p)
        foot_z, foot_y = 0.585, 0.68
        ang = flerp(-0.92, -1.04, p)
        hand_y = -0.44
    else:
        # Keep foot within 0.79m leg reach so toes anchor directly on mat (Z~0.018)!
        pelvis = vlerp((0.0, 0.02, 0.74), (0.0, -0.04, 0.70), p)
        foot_z, foot_y = 0.145, 0.50
        ang = flerp(-0.72, -0.84, p)
        hand_y = -0.46
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, ang)
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': -0.08, 'neck_pitch': 0.25, 'head_pitch': 0.2,
        'L_foot': (0.14, foot_y, foot_z), 'R_foot': (-0.14, foot_y, foot_z),
        'L_knee_pole': (0.05, -0.4, -0.9), 'R_knee_pole': (-0.05, -0.4, -0.9),
        'L_toe_dir': (0.0, -0.25, -0.97), 'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25), 'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, hand_y, 0.045)
        s[f'{sd}_elbow_pole'] = (sgn * 0.5, 0.7, 0.5)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_hand_dir'] = FWD
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.05
    return s


def pose_wall_hspu(u, side='L'):
    p = pingpong(u)
    # Inverted handstand against wall (+Y = wall at Y=0.39):
    pelvis = vlerp((0.0, 0.22, 1.12), (0.0, 0.20, 0.96), p)
    torso_up = DOWN
    torso_fwd = FWD
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': 0.02, 'neck_pitch': -0.15, 'head_pitch': -0.1,
        'L_foot': (-0.14, 0.28, flerp(1.88, 1.72, p)),
        'R_foot': (0.14, 0.28, flerp(1.88, 1.72, p)),
        'L_knee_pole': (-0.05, -1.0, 0.0), 'R_knee_pole': (0.05, -1.0, 0.0),
        'L_toe_dir': (0.0, -0.65, 0.76), 'R_toe_dir': (0.0, -0.65, 0.76),
        'L_foot_up': UP, 'R_foot_up': UP,
        'L_toe_tip_dir': (0.0, -0.92, 0.38), 'R_toe_tip_dir': (0.0, -0.92, 0.38),
    }
    # Left hand is at -X, Right hand is at +X when upside-down facing -Y!
    for sd, sgn_chest in [('L', -1.0), ('R', 1.0)]:
        s[f'{sd}_hand'] = (sgn_chest * 0.26, 0.14, 0.04)
        s[f'{sd}_elbow_pole'] = (sgn_chest * 0.55, 0.85, 0.25)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_hand_dir'] = FWD
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.05
    return s


def pose_pullup(u, side='L', archer=False):
    p = pingpong(u)
    bar_z = 2.10
    sgn_w = 1.0 if side == 'L' else -1.0
    if not archer:
        pelvis_z = flerp(1.06, 1.44, p)
        pelvis_x = 0.0
        grip_x = 0.30
    else:
        pelvis_z = flerp(1.06, 1.42, p)
        pelvis_x = sgn_w * flerp(0.0, 0.26, p)
        grip_x = 0.44
    s = {
        'pelvis': (pelvis_x, 0.04, pelvis_z),
        'torso_up': Vector((0.0, -0.08, 1.0)).normalized(),
        'torso_fwd': FWD,
        'spine_pitch': flerp(0.05, -0.10, p),
        'neck_pitch': -0.15,
        'head_pitch': -0.15,
        'L_foot': (pelvis_x + 0.11, 0.18, pelvis_z - 0.72),
        'R_foot': (pelvis_x - 0.11, 0.18, pelvis_z - 0.72),
        'L_knee_pole': (0.08, -1.0, -0.2),
        'R_knee_pole': (-0.08, -1.0, -0.2),
        'L_toe_dir': (0.04, -0.75, -0.66),
        'R_toe_dir': (-0.04, -0.75, -0.66),
        'L_foot_up': UP, 'R_foot_up': UP,
        'L_toe_tip_dir': (0.04, -0.82, -0.57),
        'R_toe_tip_dir': (-0.04, -0.82, -0.57),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_sh_lift'] = flerp(0.18, -0.05, p)
        s[f'{sd}_hand'] = (sgn * grip_x, 0.0, bar_z)
        s[f'{sd}_elbow_pole'] = (sgn * 0.55, -0.75, -0.2)
        s[f'{sd}_arm_up'] = BACK
        s[f'{sd}_hand_dir'] = Vector((0.0, -0.22, 0.97)).normalized()
        s[f'{sd}_palm_up'] = Vector((0.0, 0.97, 0.22)).normalized()
        s[f'{sd}_grip'] = 1.05
    return s


def pose_inverted_row(u, side='L', elevated=False, archer=False):
    p = pingpong(u)
    bar_z = 0.92
    bar_y = -0.28
    sgn_w = 1.0 if side == 'L' else -1.0
    foot_z = 0.56 if elevated else 0.105
    foot_y = 0.78 if elevated else 0.80

    # Body hangs supine facing UP (+Z), feet at +Y, shoulders under bar at -Y
    ang = flerp(0.32, 0.72, p) if not elevated else flerp(0.0, 0.42, p)
    pelvis_z = flerp(0.28, 0.52, p) if not elevated else flerp(0.49, 0.68, p)
    pelvis_x = sgn_w * flerp(0.0, 0.22, p) if archer else 0.0
    pelvis = Vector((pelvis_x, 0.20, pelvis_z))
    torso_up = Vector((0.0, -math.cos(ang), math.sin(ang))).normalized()
    torso_fwd = Vector((0.0, math.sin(ang), math.cos(ang))).normalized()

    grip_x = 0.44 if archer else 0.28
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': flerp(0.05, -0.04, p), 'neck_pitch': 0.15, 'head_pitch': 0.15,
        'L_foot': (0.12, foot_y, foot_z), 'R_foot': (-0.12, foot_y, foot_z),
        'L_knee_pole': (0.05, 0.2, 1.0), 'R_knee_pole': (-0.05, 0.2, 1.0),
        'L_toe_dir': (0.0, -0.35, 0.94), 'R_toe_dir': (0.0, -0.35, 0.94),
        'L_foot_up': FWD, 'R_foot_up': FWD,
        'L_toe_tip_dir': (0.0, -0.45, 0.89), 'R_toe_tip_dir': (0.0, -0.45, 0.89),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * grip_x, bar_y, bar_z)
        s[f'{sd}_elbow_pole'] = (sgn * 0.5, 0.6, -0.6)
        s[f'{sd}_arm_up'] = FWD
        s[f'{sd}_hand_dir'] = UP
        s[f'{sd}_palm_up'] = FWD
        s[f'{sd}_grip'] = 1.05
    return s


def pose_bent_over_row(u, side='L'):
    p = pingpong(u)
    s = _standing_base(pelvis_z=0.84, stance_half=0.16)
    s['pelvis'] = (0.0, 0.14, 0.84)
    s['spine_pitch'] = 0.78  # ~45 deg hinge
    s['L_knee_pole'] = (0.14, -1.0, 0.05)
    s['R_knee_pole'] = (-0.14, -1.0, 0.05)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * flerp(0.22, 0.26, p), flerp(-0.34, -0.14, p), flerp(0.56, 0.88, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.85, 0.45)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.2, 0.3)
        s[f'{sd}_palm_up'] = (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_hand_dir'] = DOWN
        s[f'{sd}_grip'] = 1.05
    return s


def pose_chair_dip(u, side='L', single_leg=False):
    p = pingpong(u)
    # Chair behind athlete (+Y = 0.28, seat top Z = 0.45). Heels rest cleanly on mat!
    pelvis = Vector((0.0, 0.02, flerp(0.46, 0.24, p)))
    s = {
        'pelvis': pelvis,
        'torso_up': UP,
        'torso_fwd': FWD,
        'spine_pitch': flerp(0.08, 0.15, p),
        'L_foot': (0.12, -0.68, 0.102),
        'R_foot': (-0.12, -0.68, 0.102),
        'L_knee_pole': (0.06, -0.2, 1.0),
        'R_knee_pole': (-0.06, -0.2, 1.0),
        'L_toe_dir': (0.05, -0.38, 0.92),
        'R_toe_dir': (-0.05, -0.38, 0.92),
        'L_foot_up': FWD, 'R_foot_up': FWD,
        'L_toe_tip_dir': (0.05, -0.45, 0.89),
        'R_toe_tip_dir': (-0.05, -0.45, 0.89),
    }
    if single_leg:
        raised = 'L' if side == 'L' else 'R'
        sgn_r = 1.0 if side == 'L' else -1.0
        s[f'{raised}_foot'] = (sgn_r * 0.13, -0.64, flerp(0.50, 0.36, p))
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, 0.18, 0.48)
        s[f'{sd}_elbow_pole'] = (sgn * 0.25, 1.0, 0.1)
        s[f'{sd}_arm_up'] = BACK
        s[f'{sd}_hand_dir'] = FWD
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.55
    return s


def pose_bulgarian_split_squat(u, side='L'):
    # Working (front) leg = `side`, rear foot instep rests atop chair (+Y = 0.62, top Z = 0.45)
    p = pingpong(u)
    w_sd = side
    r_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0

    pelvis = Vector((0.0, flerp(0.0, 0.08, p), flerp(0.86, 0.50, p)))
    s = {
        'pelvis': pelvis,
        'torso_up': UP,
        'torso_fwd': FWD,
        'spine_pitch': flerp(0.08, 0.24, p),
        f'{w_sd}_foot': (sgn_w * 0.16, -0.22, ANKLE_HEIGHT),
        f'{r_sd}_foot': (-sgn_w * 0.16, 0.55, flerp(0.54, 0.52, p)),
        f'{w_sd}_knee_pole': (sgn_w * 0.16, -1.0, 0.05),
        f'{r_sd}_knee_pole': (-sgn_w * 0.16, -0.7, -0.7),
        f'{w_sd}_toe_dir': (sgn_w * 0.04, -0.82, -0.56),
        f'{r_sd}_toe_dir': (0.0, 0.92, -0.38),
        f'{w_sd}_toe_tip_dir': (sgn_w * 0.04, -0.99, 0.0),
        f'{r_sd}_toe_tip_dir': (0.0, 0.96, 0.2),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, flerp(0.0, -0.10, p), pelvis.z - 0.06)
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.9, -0.2)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_palm_up'] = (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_grip'] = 0.35
    return s


def pose_reverse_lunge(u, side='L'):
    # Stepping BACK leg = `side` (opposite is front working leg)
    p = pingpong(u)
    b_sd = side
    f_sd = 'R' if side == 'L' else 'L'
    sgn_b = 1.0 if side == 'L' else -1.0

    pelvis = Vector((0.0, flerp(0.03, 0.14, p), flerp(0.90, 0.56, p)))
    s = {
        'pelvis': pelvis,
        'torso_up': UP,
        'torso_fwd': FWD,
        'spine_pitch': flerp(0.02, 0.14, p),
        f'{f_sd}_foot': (-sgn_b * 0.16, -0.14, ANKLE_HEIGHT),
        f'{b_sd}_foot': (sgn_b * 0.16, flerp(0.04, 0.56, p), flerp(ANKLE_HEIGHT, 0.155, p)),
        f'{f_sd}_knee_pole': (-sgn_b * 0.15, -1.0, 0.05),
        f'{b_sd}_knee_pole': (sgn_b * 0.15, -0.7, -0.7),
        f'{f_sd}_toe_dir': (0.0, -0.82, -0.56),
        f'{b_sd}_toe_dir': (0.0, -0.28, -0.96),
        f'{f_sd}_toe_tip_dir': (0.0, -0.99, 0.0),
        f'{b_sd}_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, flerp(0.02, -0.12, p), pelvis.z - 0.04)
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.85, -0.2)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_palm_up'] = (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_grip'] = 0.25
    return s


def pose_box_squat_single(u, side='L'):
    p = pingpong(u)
    w_sd = side
    f_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0
    pelvis = Vector((0.0, flerp(0.03, 0.20, p), flerp(0.90, 0.54, p)))
    s = {
        'pelvis': pelvis, 'torso_up': UP, 'torso_fwd': FWD,
        'spine_pitch': flerp(0.04, 0.36, p),
        f'{w_sd}_foot': (sgn_w * 0.13, -0.04, ANKLE_HEIGHT),
        f'{f_sd}_foot': (-sgn_w * 0.14, flerp(-0.14, -0.44, p), flerp(0.18, 0.30, p)),
        f'{w_sd}_knee_pole': (sgn_w * 0.14, -1.0, 0.05),
        f'{f_sd}_knee_pole': (-sgn_w * 0.14, -0.8, 0.6),
        f'{w_sd}_toe_dir': (0.0, -0.82, -0.56),
        f'{f_sd}_toe_dir': (0.0, -0.5, 0.86),
        f'{w_sd}_toe_tip_dir': (0.0, -0.99, 0.0),
        f'{f_sd}_toe_tip_dir': (0.0, -0.5, 0.86),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.20, flerp(-0.08, -0.45, p), flerp(0.92, 0.96, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.7, -0.4)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = (sgn * 0.7, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.2
    return s


def pose_pistol_squat(u, side='L'):
    p = pingpong(u)
    w_sd = side
    f_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0
    pelvis = Vector((0.0, flerp(0.03, 0.18, p), flerp(0.90, 0.36, p)))
    s = {
        'pelvis': pelvis, 'torso_up': UP, 'torso_fwd': FWD,
        'spine_pitch': flerp(0.04, 0.44, p),
        f'{w_sd}_foot': (sgn_w * 0.12, 0.0, ANKLE_HEIGHT),
        f'{f_sd}_foot': (-sgn_w * 0.15, flerp(-0.22, -0.64, p), flerp(0.22, 0.28, p)),
        f'{w_sd}_knee_pole': (sgn_w * 0.14, -1.0, 0.05),
        f'{f_sd}_knee_pole': (-sgn_w * 0.15, -0.3, 0.95),
        f'{w_sd}_toe_dir': (0.0, -0.82, -0.56),
        f'{f_sd}_toe_dir': (0.0, -0.3, 0.95),
        f'{w_sd}_toe_tip_dir': (0.0, -0.99, 0.0),
        f'{f_sd}_toe_tip_dir': (0.0, -0.3, 0.95),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.22, flerp(-0.15, -0.52, p), flerp(0.95, 0.72, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.7, -0.4)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = (sgn * 0.7, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.25
    return s


def pose_rdl(u, side='L', single_leg=False):
    p = pingpong(u)
    w_sd = side
    f_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0
    hip_y = flerp(0.03, 0.18, p)
    hip_z = flerp(0.90, 0.84, p)
    hinge = flerp(0.06, 1.32, p)  # hinge forward ~75 deg
    torso_up = Vector((0.0, -math.sin(hinge), math.cos(hinge))).normalized()
    torso_fwd = Vector((0.0, -math.cos(hinge), -math.sin(hinge))).normalized()

    s = {
        'pelvis': (0.0, hip_y, hip_z),
        'torso_up': torso_up,
        'torso_fwd': torso_fwd,
        'spine_pitch': 0.02,
        'neck_pitch': -hinge * 0.45,
        'head_pitch': -hinge * 0.25,
        'L_foot': (0.15, 0.02, ANKLE_HEIGHT),
        'R_foot': (-0.15, 0.02, ANKLE_HEIGHT),
        'L_knee_pole': (0.14, -1.0, 0.0),
        'R_knee_pole': (-0.14, -1.0, 0.0),
        'L_toe_dir': (0.04, -0.82, -0.56),
        'R_toe_dir': (-0.04, -0.82, -0.56),
        'L_toe_tip_dir': (0.04, -0.99, 0.0),
        'R_toe_tip_dir': (-0.04, -0.99, 0.0),
    }
    if single_leg:
        s[f'{w_sd}_foot'] = (sgn_w * 0.12, 0.02, ANKLE_HEIGHT)
        # Rear leg extends horizontally back in line with torso!
        s[f'{f_sd}_foot'] = (-sgn_w * 0.12, flerp(0.04, 0.92, p), flerp(ANKLE_HEIGHT + 0.02, 0.80, p))
        s[f'{f_sd}_knee_pole'] = (-sgn_w * 0.12, -0.1, -1.0)
        s[f'{f_sd}_toe_dir'] = (0.0, 0.2, -0.98)
        s[f'{f_sd}_toe_tip_dir'] = (0.0, 0.2, -0.98)

    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        # Hands hang vertically close to shins
        s[f'{sd}_hand'] = (sgn * 0.20, flerp(-0.10, -0.26, p), flerp(0.84, 0.44, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.8, 0.3)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_palm_up'] = FWD if not single_leg else (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_hand_dir'] = DOWN
        s[f'{sd}_grip'] = 1.0 if not single_leg else 0.3
    return s


def pose_glute_bridge(u, side='L', single_leg=False):
    p = pingpong(u)
    # Supine on mat: shoulder blades grounded cleanly on mat (Z=0.13..0.14) while pelvis bridges up!
    hip_z = flerp(0.14, 0.39, p)
    sh_y, sh_z = 0.48, flerp(0.14, 0.13, p)
    t_dir = Vector((0.0, sh_y - 0.05, sh_z - hip_z)).normalized()
    t_fwd = Vector((0.0, -t_dir.z, t_dir.y)).normalized()  # chest faces UP (+Z)!

    s = {
        'pelvis': (0.0, 0.05, hip_z),
        'torso_up': t_dir,
        'torso_fwd': t_fwd,
        'spine_pitch': 0.12,
        'neck_pitch': 0.22,
        'head_pitch': 0.20,
        'L_foot': (0.16, -0.44, ANKLE_HEIGHT),
        'R_foot': (-0.16, -0.44, ANKLE_HEIGHT),
        'L_knee_pole': (0.16, -0.5, 0.85),
        'R_knee_pole': (-0.16, -0.5, 0.85),
        'L_toe_dir': (0.04, -0.82, -0.56),
        'R_toe_dir': (-0.04, -0.82, -0.56),
        'L_toe_tip_dir': (0.04, -0.99, 0.0),
        'R_toe_tip_dir': (-0.04, -0.99, 0.0),
    }
    if single_leg:
        free_sd = 'R' if side == 'L' else 'L'
        sgn_f = -1.0 if side == 'L' else 1.0
        s[f'{free_sd}_foot'] = (sgn_f * 0.16, -0.52, flerp(0.48, 0.78, p))
        s[f'{free_sd}_knee_pole'] = (sgn_f * 0.16, -0.4, 0.9)
        s[f'{free_sd}_toe_dir'] = (0.0, -0.5, 0.86)
        s[f'{free_sd}_foot_up'] = FWD
        s[f'{free_sd}_toe_tip_dir'] = (0.0, -0.4, 0.9)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.30, 0.04, 0.055)
        s[f'{sd}_elbow_pole'] = (sgn * 0.45, -0.05, 0.05)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.15
    return s


def pose_single_leg_calf_raise(u, side='L'):
    p = pingpong(u)
    w_sd = side
    f_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0

    # Ball of standing foot sits on calf block (top Z=0.08m); heel dips to 0.02 and rises to 0.19!
    ankle_z = flerp(0.11, 0.24, p)
    pelvis_z = 0.90 + (ankle_z - 0.10)
    s = _standing_base(pelvis_z=pelvis_z)
    s[f'{w_sd}_foot'] = (sgn_w * 0.14, 0.02, ankle_z)
    s[f'{w_sd}_toe_dir'] = (0.0, -0.85, flerp(-0.20, -0.85, p))
    s[f'{w_sd}_toe_tip_dir'] = (0.0, -0.98, 0.08)

    # Free leg tucked neatly behind ankle
    s[f'{f_sd}_foot'] = (-sgn_w * 0.16, 0.24, pelvis_z - 0.65)
    s[f'{f_sd}_knee_pole'] = (-sgn_w * 0.16, -1.0, 0.0)
    s[f'{f_sd}_toe_dir'] = (0.0, -0.3, -0.95)
    s[f'{f_sd}_toe_tip_dir'] = (0.0, -0.3, -0.95)

    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, 0.0, pelvis_z - 0.04)
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.85, -0.2)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_palm_up'] = (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_grip'] = 0.2
    return s


def pose_leg_raise_floor(u, side='L', reverse_crunch=False):
    p = pingpong(u)
    t_dir = Vector((0.0, 0.996, 0.07)).normalized()
    t_fwd = Vector((0.0, -0.07, 0.996)).normalized()
    pelvis_z = flerp(0.125, 0.24 if reverse_crunch else 0.13, p)
    s = {
        'pelvis': (0.0, 0.08, pelvis_z),
        'torso_up': t_dir,
        'torso_fwd': t_fwd,
        'spine_pitch': flerp(0.03, 0.22 if reverse_crunch else 0.06, p),
        'neck_pitch': 0.18,
        'head_pitch': 0.15,
    }
    if reverse_crunch:
        s['L_foot'] = (0.14, -0.30 + 0.42 * p, flerp(0.48, 0.65, p))
        s['R_foot'] = (-0.14, -0.30 + 0.42 * p, flerp(0.48, 0.65, p))
        s['L_knee_pole'] = (0.14, -0.1 + 0.35 * p, 1.0)
        s['R_knee_pole'] = (-0.14, -0.1 + 0.35 * p, 1.0)
    else:
        ang = flerp(0.16, 1.52, p)
        fy = 0.08 - 0.78 * math.cos(ang)
        fz = 0.14 + 0.78 * math.sin(ang)
        s['L_foot'] = (0.13, fy, fz)
        s['R_foot'] = (-0.13, fy, fz)
        s['L_knee_pole'] = (0.13, -0.2, 1.0)
        s['R_knee_pole'] = (-0.13, -0.2, 1.0)

    s['L_toe_dir'] = (0.0, -0.35, 0.94)
    s['R_toe_dir'] = (0.0, -0.35, 0.94)
    s['L_foot_up'] = BACK
    s['R_foot_up'] = BACK
    s['L_toe_tip_dir'] = (0.0, -0.45, 0.89)
    s['R_toe_tip_dir'] = (0.0, -0.45, 0.89)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.26, 0.12 if reverse_crunch else 0.02, 0.045)
        s[f'{sd}_elbow_pole'] = (sgn * 0.4, 0.0, -0.4)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.1
    return s


def pose_hanging_core(u, side='L', mode='knee'):
    p = pingpong(u)
    bar_z = 2.10
    sgn_w = 1.0 if side == 'L' else -1.0
    pelvis_z = 1.06
    s = {
        'pelvis': (0.0, 0.04, pelvis_z),
        'torso_up': Vector((0.0, 0.12 * p, 1.0)).normalized(),
        'torso_fwd': FWD,
        'spine_pitch': flerp(0.02, 0.28, p),
    }
    if mode == 'knee':
        s['L_foot'] = (0.12, flerp(0.06, -0.28, p), flerp(0.32, 0.92, p))
        s['R_foot'] = (-0.12, flerp(0.06, -0.28, p), flerp(0.32, 0.92, p))
        s['L_knee_pole'] = (0.12, -1.0, flerp(0.0, 0.65, p))
        s['R_knee_pole'] = (-0.12, -1.0, flerp(0.0, 0.65, p))
    elif mode == 'leg':
        ang = flerp(0.0, 1.65, p)
        fy = -0.78 * math.sin(ang)
        fz = pelvis_z - 0.78 * math.cos(ang)
        s['L_foot'] = (0.12, fy, fz)
        s['R_foot'] = (-0.12, fy, fz)
        s['L_knee_pole'] = (0.12, -1.0, 0.3)
        s['R_knee_pole'] = (-0.12, -1.0, 0.3)
    else:  # windshield_wiper
        # Legs held raised in L/pike, sweeping laterally +/- 50 deg
        sweep = flerp(0.0, sgn_w * 0.75, p)
        s['spine_yaw'] = sweep * 0.45
        s['spine_roll'] = sweep * 0.35
        fx = math.sin(sweep) * 0.72
        fz = pelvis_z + 0.18 + (1 - abs(math.sin(sweep))) * 0.28
        s['L_foot'] = (fx + 0.10, -0.58, fz)
        s['R_foot'] = (fx - 0.10, -0.58, fz)
        s['L_knee_pole'] = (fx + 0.10, -0.5, 1.0)
        s['R_knee_pole'] = (fx - 0.10, -0.5, 1.0)

    s['L_toe_dir'] = (0.0, -0.5, -0.86)
    s['R_toe_dir'] = (0.0, -0.5, -0.86)
    s['L_toe_tip_dir'] = (0.0, -0.5, -0.86)
    s['R_toe_tip_dir'] = (0.0, -0.5, -0.86)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_sh_lift'] = 0.20
        s[f'{sd}_hand'] = (sgn * 0.28, 0.0, bar_z)
        s[f'{sd}_elbow_pole'] = (sgn * 0.5, -0.7, -0.2)
        s[f'{sd}_arm_up'] = BACK
        s[f'{sd}_hand_dir'] = UP
        s[f'{sd}_palm_up'] = BACK
        s[f'{sd}_grip'] = 1.05
    return s


def pose_prone_cobra(u, side='L'):
    p = pingpong(u)
    # Lying face down on mat: head toward -Y, feet toward +Y, legs straight clear off mat
    ang = flerp(0.05, 0.26, p)
    torso_up = Vector((0.0, -math.cos(ang), math.sin(ang))).normalized()
    torso_fwd = Vector((0.0, -math.sin(ang), -math.cos(ang))).normalized()
    s = {
        'pelvis': (0.0, 0.05, 0.145),
        'torso_up': torso_up,
        'torso_fwd': torso_fwd,
        'spine_pitch': flerp(0.0, -0.25, p),
        'neck_pitch': -0.25,
        'head_pitch': -0.15,
        'L_foot': (0.14, 0.87, 0.125),
        'R_foot': (-0.14, 0.87, 0.125),
        'L_knee_pole': (0.08, 0.0, -1.0),
        'R_knee_pole': (-0.08, 0.0, -1.0),
        'L_toe_dir': (0.0, 0.92, -0.38),
        'R_toe_dir': (0.0, 0.92, -0.38),
        'L_toe_tip_dir': (0.0, 0.98, 0.15),
        'R_toe_tip_dir': (0.0, 0.98, 0.15),
    }
    # Reverse snow angels: sweep arms from overhead (-Y) wide out to sides (+X/-X) and back to hips (+Y)!
    sweep_ang = flerp(0.2, 2.5, p)  # 0=overhead, pi/2=T, 2.5=beside hips
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        hx = sgn * (0.18 + 0.44 * math.sin(sweep_ang))
        hy = -0.45 - 0.46 * math.cos(sweep_ang)
        hz = flerp(0.11, 0.23, p)
        s[f'{sd}_hand'] = (hx, hy, hz)
        s[f'{sd}_elbow_pole'] = (sgn * 0.5, 0.5, 0.5)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.2
    return s


def pose_plank(u, side='L'):
    # Braced breathing hold: ultra-subtle chest/rib breath oscillation
    b = (math.sin(u * 2.0 * math.pi) + 1.0) * 0.5
    ang = 0.16 + 0.012 * b
    pelvis = Vector((0.0, 0.06, 0.34 + 0.008 * b))
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, ang)
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': -0.02 + 0.02 * b, 'neck_pitch': -0.42, 'head_pitch': -0.35,
        'L_foot': (0.12, 0.86, 0.145), 'R_foot': (-0.12, 0.86, 0.145),
        'L_knee_pole': (0.05, -0.2, -1.0), 'R_knee_pole': (-0.05, -0.2, -1.0),
        'L_toe_dir': (0.0, -0.25, -0.97), 'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25), 'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    # Forearm plank: elbows/forearms planted comfortably on mat!
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.14, -0.68, 0.06)
        s[f'{sd}_elbow_pole'] = (sgn * 0.2, 0.3, -0.55)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_hand_dir'] = FWD
        s[f'{sd}_palm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.65
    return s


def pose_side_plank(u, side='L'):
    b = (math.sin(u * 2.0 * math.pi) + 1.0) * 0.5
    sgn = 1.0 if side == 'L' else -1.0
    torso_up = Vector((sgn * 0.96, 0.0, 0.28 + 0.012 * b)).normalized()
    torso_fwd = FWD
    pelvis = Vector((0.0, 0.04, 0.38 + 0.008 * b))
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': 0.0, 'neck_pitch': 0.0, 'head_pitch': 0.0,
        f'{side}_foot': (-sgn * 0.74, 0.04, 0.14),
        f'{"R" if side == "L" else "L"}_foot': (-sgn * 0.74, 0.03, 0.21),
        'L_knee_pole': FWD, 'R_knee_pole': FWD,
        'L_toe_dir': Vector((0.0, -0.85, -0.4)),
        'R_toe_dir': Vector((0.0, -0.85, -0.4)),
        'L_toe_tip_dir': FWD, 'R_toe_tip_dir': FWD,
    }
    s[f'{side}_hand'] = (sgn * 0.44, -0.22, 0.08)
    s[f'{side}_elbow_pole'] = (sgn * 0.2, 0.2, -0.55)
    s[f'{side}_arm_up'] = BACK
    s[f'{side}_hand_dir'] = FWD
    s[f'{side}_palm_up'] = UP
    s[f'{side}_grip'] = 0.5

    top_sd = 'R' if side == 'L' else 'L'
    s[f'{top_sd}_hand'] = (0.04 * sgn, 0.04, 0.46 + 0.01 * b)
    s[f'{top_sd}_elbow_pole'] = (sgn * 0.1, 0.7, 0.7)
    s[f'{top_sd}_arm_up'] = UP
    s[f'{top_sd}_palm_up'] = UP
    s[f'{top_sd}_grip'] = 0.2
    return s


def pose_wall_sit(u, side='L'):
    b = (math.sin(u * 2.0 * math.pi) + 1.0) * 0.5
    s = _standing_base(pelvis_z=0.50 + 0.005 * b, stance_half=0.17)
    s['pelvis'] = (0.0, 0.22, 0.50 + 0.005 * b)
    s['spine_pitch'] = -0.02 + 0.015 * b
    s['L_foot'] = (0.17, -0.26, ANKLE_HEIGHT)
    s['R_foot'] = (-0.17, -0.26, ANKLE_HEIGHT)
    s['L_knee_pole'] = (0.17, -1.0, 0.1)
    s['R_knee_pole'] = (-0.17, -1.0, 0.1)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        # Hands kept slightly clear of thighs
        s[f'{sd}_hand'] = (sgn * 0.27, 0.04, 0.59)
        s[f'{sd}_elbow_pole'] = (sgn * 0.2, 0.9, -0.2)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_palm_up'] = (sgn * 0.9, 0.0, 0.3)
        s[f'{sd}_grip'] = 0.2
    return s


def pose_bird_dog(u, side='L'):
    # Extending `side` ARM forward + OPPOSITE leg backward!
    p = pingpong(u)
    arm_sd = side
    leg_sd = 'R' if side == 'L' else 'L'
    opp_arm = 'R' if side == 'L' else 'L'
    opp_leg = side
    sgn_a = 1.0 if arm_sd == 'L' else -1.0
    sgn_l = 1.0 if leg_sd == 'L' else -1.0

    # Quadruped table: torso horizontal at Z=0.52
    s = {
        'pelvis': (0.0, 0.18, 0.52),
        'torso_up': Vector((0.0, -0.99, 0.05)).normalized(),
        'torso_fwd': DOWN,
        'spine_pitch': 0.02, 'neck_pitch': -0.35, 'head_pitch': -0.25,
        # Grounded kneeling leg (knee hovering above mat, instep resting squarely on mat)
        f'{opp_leg}_foot': (-sgn_l * 0.14, 0.56, 0.115),
        f'{opp_leg}_knee_pole': (-sgn_l * 0.14, -0.2, -1.0),
        f'{opp_leg}_toe_dir': (0.0, 0.86, -0.50),
        f'{opp_leg}_toe_tip_dir': (0.0, 0.98, 0.18),
        # Working extending leg: tucked under -> kicked straight back!
        f'{leg_sd}_foot': (sgn_l * 0.14, flerp(0.56, 0.96, p), flerp(0.115, 0.52, p)),
        f'{leg_sd}_knee_pole': (sgn_l * 0.14, -0.2, -1.0),
        f'{leg_sd}_toe_dir': (0.0, flerp(0.86, 0.85, p), flerp(-0.50, -0.5, p)),
        f'{leg_sd}_toe_tip_dir': (0.0, 0.98, 0.18),
    }
    # Grounded supporting arm
    s[f'{opp_arm}_hand'] = (-sgn_a * 0.17, -0.30, 0.04)
    s[f'{opp_arm}_elbow_pole'] = (-sgn_a * 0.25, 0.9, 0.2)
    s[f'{opp_arm}_arm_up'] = UP
    s[f'{opp_arm}_hand_dir'] = FWD
    s[f'{opp_arm}_palm_up'] = UP
    s[f'{opp_arm}_grip'] = 0.05

    # Extending working arm reaching straight ahead (-Y)!
    s[f'{arm_sd}_hand'] = (sgn_a * 0.17, flerp(-0.30, -0.82, p), flerp(0.04, 0.56, p))
    s[f'{arm_sd}_elbow_pole'] = (sgn_a * 0.2, 0.4, -0.9)
    s[f'{arm_sd}_arm_up'] = UP
    s[f'{arm_sd}_hand_dir'] = FWD
    s[f'{arm_sd}_palm_up'] = (-sgn_a * 0.8, 0.0, 0.5)
    s[f'{arm_sd}_grip'] = 0.1
    return s


def pose_dead_bug(u, side='L'):
    p = pingpong(u)
    arm_sd = side
    leg_sd = 'R' if side == 'L' else 'L'
    opp_arm = 'R' if side == 'L' else 'L'
    opp_leg = side
    sgn_a = 1.0 if arm_sd == 'L' else -1.0
    sgn_l = 1.0 if leg_sd == 'L' else -1.0

    # Supine 90-90 on mat: torso on floor, arms vertical (+Z), legs 90-90
    s = {
        'pelvis': (0.0, 0.08, 0.14),
        'torso_up': Vector((0.0, 0.99, 0.12)).normalized(),
        'torso_fwd': UP,
        'spine_pitch': 0.06, 'neck_pitch': 0.22, 'head_pitch': 0.20,
        # Stationary 90-90 leg
        f'{opp_leg}_foot': (-sgn_l * 0.14, -0.32, 0.48),
        f'{opp_leg}_knee_pole': (-sgn_l * 0.14, -0.2, 1.0),
        f'{opp_leg}_toe_dir': (0.0, -0.35, 0.94),
        f'{opp_leg}_foot_up': BACK,
        f'{opp_leg}_toe_tip_dir': (0.0, -0.45, 0.89),
        # Working leg extends down toward hover above floor!
        f'{leg_sd}_foot': (sgn_l * 0.14, flerp(-0.32, -0.70, p), flerp(0.48, 0.16, p)),
        f'{leg_sd}_knee_pole': (sgn_l * 0.14, -0.2, 1.0),
        f'{leg_sd}_toe_dir': (0.0, -0.35, 0.94),
        f'{leg_sd}_foot_up': BACK,
        f'{leg_sd}_toe_tip_dir': (0.0, -0.45, 0.89),
    }
    # Stationary vertical arm
    s[f'{opp_arm}_hand'] = (-sgn_a * 0.20, 0.44, 0.66)
    s[f'{opp_arm}_elbow_pole'] = (-sgn_a * 0.25, -0.8, 0.2)
    s[f'{opp_arm}_arm_up'] = BACK
    s[f'{opp_arm}_palm_up'] = (-sgn_a * 1.0, 0.0, 0.0)
    s[f'{opp_arm}_grip'] = 0.15

    # Working arm lowers overhead (+Y toward floor)
    s[f'{arm_sd}_hand'] = (sgn_a * 0.20, flerp(0.44, 0.92, p), flerp(0.66, 0.18, p))
    s[f'{arm_sd}_elbow_pole'] = (sgn_a * 0.25, -0.8, 0.2)
    s[f'{arm_sd}_arm_up'] = BACK
    s[f'{arm_sd}_palm_up'] = (sgn_a * 1.0, 0.0, 0.0)
    s[f'{arm_sd}_grip'] = 0.15
    return s


def pose_mountain_climber(u, side='L'):
    p = pingpong(u)
    w_sd = side
    s_sd = 'R' if side == 'L' else 'L'
    sgn_w = 1.0 if side == 'L' else -1.0
    pelvis = Vector((0.0, 0.06, 0.38))
    torso_up, torso_fwd = _plank_frame(pelvis.z, pelvis.y, 0.22)
    s = {
        'pelvis': pelvis, 'torso_up': torso_up, 'torso_fwd': torso_fwd,
        'spine_pitch': flerp(0.0, 0.06, p), 'neck_pitch': -0.45, 'head_pitch': -0.35,
        f'{s_sd}_foot': (-sgn_w * 0.13, 0.86, 0.145),
        f'{w_sd}_foot': (sgn_w * 0.13, flerp(0.86, 0.14, p), flerp(0.145, 0.26, p)),
        f'{s_sd}_knee_pole': (-sgn_w * 0.06, -0.2, -1.0),
        f'{w_sd}_knee_pole': (sgn_w * 0.10, -0.8, -0.55),
        'L_toe_dir': (0.0, -0.25, -0.97), 'R_toe_dir': (0.0, -0.25, -0.97),
        'L_toe_tip_dir': (0.0, -0.95, 0.25), 'R_toe_tip_dir': (0.0, -0.95, 0.25),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.22, -0.54, 0.045)
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.85, 0.35)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_hand_dir'] = FWD
        s[f'{sd}_palm_up'] = UP
        s[f'{sd}_grip'] = 0.05
    return s


def pose_burpee(u, side='L'):
    # Multi-phase full burpee: 0.0 standing -> 0.25 squat-plant -> 0.50 plank -> 0.75 snap-squat -> 0.88 jump -> 1.0 standing
    if u < 0.25:
        t = smooth01(u / 0.25)
        hip_z = flerp(0.90, 0.44, t)
        hip_y = flerp(0.03, 0.12, t)
        ang = flerp(math.pi / 2, 0.8, t)
        foot_y = flerp(0.04, 0.06, t)
        foot_z = ANKLE_HEIGHT
        hand_y = flerp(-0.04, -0.40, t)
        hand_z = flerp(0.86, 0.045, t)
    elif u < 0.52:
        t = smooth01((u - 0.25) / 0.27)
        hip_z = flerp(0.44, 0.35, t)
        hip_y = flerp(0.12, 0.06, t)
        ang = flerp(0.8, 0.18, t)
        foot_y = flerp(0.06, 0.86, t)
        foot_z = flerp(ANKLE_HEIGHT, 0.145, t)
        hand_y = flerp(-0.40, -0.54, t)
        hand_z = 0.045
    elif u < 0.76:
        t = smooth01((u - 0.52) / 0.24)
        hip_z = flerp(0.35, 0.46, t)
        hip_y = flerp(0.06, 0.12, t)
        ang = flerp(0.18, 0.85, t)
        foot_y = flerp(0.86, 0.04, t)
        foot_z = flerp(0.145, ANKLE_HEIGHT, t)
        hand_y = flerp(-0.54, -0.36, t)
        hand_z = flerp(0.045, 0.20, t)
    else:
        t = (u - 0.76) / 0.24
        jump = math.sin(t * math.pi)
        hip_z = flerp(0.46, 0.90, smooth01(min(1.0, t * 1.4))) + jump * 0.22
        hip_y = flerp(0.12, 0.03, smooth01(t))
        ang = flerp(0.85, math.pi / 2, smooth01(min(1.0, t * 1.5)))
        foot_y = 0.04
        foot_z = ANKLE_HEIGHT + jump * 0.22
        hand_y = flerp(-0.36, -0.06, smooth01(t))
        hand_z = flerp(0.20, 1.85, jump) if t < 0.65 else flerp(1.85, 0.88, smooth01((t - 0.65) / 0.35))

    torso_up, torso_fwd = _plank_frame(hip_z, hip_y, ang)
    in_plank = ang < 0.5
    s = {
        'pelvis': (0.0, hip_y, hip_z),
        'torso_up': torso_up,
        'torso_fwd': torso_fwd,
        'spine_pitch': 0.06 if ang < 1.2 else 0.0,
        'neck_pitch': -0.35 if ang < 0.8 else 0.0,
        'head_pitch': -0.25 if ang < 0.8 else 0.0,
        'L_foot': (0.16, foot_y, foot_z),
        'R_foot': (-0.16, foot_y, foot_z),
        'L_knee_pole': (0.12, -1.0, -0.2 if in_plank else 0.0),
        'R_knee_pole': (-0.12, -1.0, -0.2 if in_plank else 0.0),
        'L_toe_dir': (0.0, -0.25 if in_plank else -0.82, -0.97 if in_plank else -0.56),
        'R_toe_dir': (0.0, -0.25 if in_plank else -0.82, -0.97 if in_plank else -0.56),
        'L_toe_tip_dir': (0.0, -0.95, 0.25 if in_plank else 0.0),
        'R_toe_tip_dir': (0.0, -0.95, 0.25 if in_plank else 0.0),
    }
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.24, hand_y, hand_z)
        s[f'{sd}_elbow_pole'] = (sgn * 0.35, 0.85, 0.2)
        s[f'{sd}_arm_up'] = UP
        s[f'{sd}_palm_up'] = UP if hand_z < 0.2 else (sgn * 0.9, 0.0, 0.3)
        s[f'{sd}_grip'] = 0.1
    return s


def pose_jumping_jack(u, side='L'):
    p = pingpong(u)
    air = math.sin(p * math.pi) * 0.06
    s = _standing_base(pelvis_z=0.90 + air, stance_half=flerp(0.11, 0.36, p))
    s['L_foot'] = (flerp(0.11, 0.36, p), 0.035, ANKLE_HEIGHT + air)
    s['R_foot'] = (-flerp(0.11, 0.36, p), 0.035, ANKLE_HEIGHT + air)
    # Full overhead star arm arc
    arc = flerp(0.15, 2.85, p)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        hx = sgn * (0.20 + 0.50 * math.sin(arc))
        hz = 1.40 - 0.52 * math.cos(arc) + air
        s[f'{sd}_hand'] = (hx, -0.04, hz)
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.9, -0.2)
        s[f'{sd}_arm_up'] = BACK
        s[f'{sd}_palm_up'] = (sgn * 0.5, 0.0, 0.8)
        s[f'{sd}_grip'] = 0.1
    return s


def pose_easy_walk(u, side='L'):
    # Smooth rhythmic stride over u in [0, 1]
    ph = u * 2.0 * math.pi
    bob = abs(math.sin(ph)) * 0.025
    s = _standing_base(pelvis_z=0.89 + bob, stance_half=0.14)
    stride_L = math.sin(ph) * 0.26
    stride_R = -stride_L
    lift_L = max(0.0, -math.cos(ph)) * 0.07
    lift_R = max(0.0, math.cos(ph)) * 0.07
    s['L_foot'] = (0.14, stride_L, ANKLE_HEIGHT + lift_L)
    s['R_foot'] = (-0.14, stride_R, ANKLE_HEIGHT + lift_R)
    s['spine_yaw'] = -math.sin(ph) * 0.08
    for sd, sgn, swing in [('L', 1.0, -stride_L), ('R', -1.0, -stride_R)]:
        s[f'{sd}_hand'] = (sgn * 0.24, swing * 0.9, 0.88 + bob)
        s[f'{sd}_elbow_pole'] = (sgn * 0.2, 0.9, -0.2)
        s[f'{sd}_arm_up'] = (sgn * 0.8, 0.0, 0.4)
        s[f'{sd}_palm_up'] = (sgn * 1.0, 0.0, 0.0)
        s[f'{sd}_grip'] = 0.2
    return s


def pose_mobility_stretch(u, side='L'):
    p = pingpong(u)
    s = _standing_base(pelvis_z=flerp(0.90, 0.86, p), stance_half=0.18)
    s['spine_pitch'] = flerp(-0.08, 0.65, p)
    for sd, sgn in [('L', 1.0), ('R', -1.0)]:
        s[f'{sd}_hand'] = (sgn * 0.22, flerp(-0.08, -0.35, p), flerp(1.86, 0.62, p))
        s[f'{sd}_elbow_pole'] = (sgn * 0.3, 0.8, 0.2)
        s[f'{sd}_arm_up'] = BACK
        s[f'{sd}_palm_up'] = (sgn * 0.8, 0.0, 0.5)
        s[f'{sd}_grip'] = 0.1
    return s


CLIP_SPECS = {
    'pushup':                 {'fn': lambda u, s: pose_pushup(u, s), 'bilateral': False},
    'incline_pushup':         {'fn': lambda u, s: pose_pushup(u, s, incline=True), 'bilateral': False},
    'decline_pushup':         {'fn': lambda u, s: pose_pushup(u, s, decline=True), 'bilateral': False},
    'diamond_pushup':         {'fn': lambda u, s: pose_pushup(u, s, diamond=True), 'bilateral': False},
    'archer_pushup':          {'fn': pose_archer_pushup, 'bilateral': True},
    'one_arm_pushup':         {'fn': pose_one_arm_pushup, 'bilateral': True},
    'pike_pushup':            {'fn': lambda u, s: pose_pike_pushup(u, s, elevated=False), 'bilateral': False},
    'elevated_pike_pushup':   {'fn': lambda u, s: pose_pike_pushup(u, s, elevated=True), 'bilateral': False},
    'wall_hspu':              {'fn': pose_wall_hspu, 'bilateral': False},
    'pullup':                 {'fn': lambda u, s: pose_pullup(u, s, archer=False), 'bilateral': False},
    'archer_pullup':          {'fn': lambda u, s: pose_pullup(u, s, archer=True), 'bilateral': True},
    'inverted_row':           {'fn': lambda u, s: pose_inverted_row(u, s, elevated=False, archer=False), 'bilateral': False},
    'inverted_row_elevated':  {'fn': lambda u, s: pose_inverted_row(u, s, elevated=True, archer=False), 'bilateral': False},
    'archer_row':             {'fn': lambda u, s: pose_inverted_row(u, s, elevated=False, archer=True), 'bilateral': True},
    'bent_over_row':          {'fn': pose_bent_over_row, 'bilateral': False},
    'chair_dip':              {'fn': lambda u, s: pose_chair_dip(u, s, single_leg=False), 'bilateral': False},
    'single_leg_chair_dip':   {'fn': lambda u, s: pose_chair_dip(u, s, single_leg=True), 'bilateral': True},
    'bicep_curl':             {'fn': pose_bicep_curl, 'bilateral': False},
    'squat':                  {'fn': pose_squat, 'bilateral': False},
    'jump_squat':             {'fn': pose_jump_squat, 'bilateral': False},
    'box_squat_single':       {'fn': pose_box_squat_single, 'bilateral': True},
    'pistol_squat':           {'fn': pose_pistol_squat, 'bilateral': True},
    'bulgarian_split_squat':  {'fn': pose_bulgarian_split_squat, 'bilateral': True},
    'reverse_lunge':          {'fn': pose_reverse_lunge, 'bilateral': True},
    'rdl':                    {'fn': lambda u, s: pose_rdl(u, s, single_leg=False), 'bilateral': False},
    'single_leg_rdl':         {'fn': lambda u, s: pose_rdl(u, s, single_leg=True), 'bilateral': True},
    'glute_bridge':           {'fn': lambda u, s: pose_glute_bridge(u, s, single_leg=False), 'bilateral': False},
    'single_leg_glute_bridge':{'fn': lambda u, s: pose_glute_bridge(u, s, single_leg=True), 'bilateral': True},
    'single_leg_calf_raise':  {'fn': pose_single_leg_calf_raise, 'bilateral': True},
    'leg_raise_floor':        {'fn': lambda u, s: pose_leg_raise_floor(u, s, reverse_crunch=False), 'bilateral': False},
    'hanging_knee_raise':     {'fn': lambda u, s: pose_hanging_core(u, s, mode='knee'), 'bilateral': False},
    'hanging_leg_raise':      {'fn': lambda u, s: pose_hanging_core(u, s, mode='leg'), 'bilateral': False},
    'windshield_wiper':       {'fn': lambda u, s: pose_hanging_core(u, s, mode='wiper'), 'bilateral': True},
    'reverse_crunch':         {'fn': lambda u, s: pose_leg_raise_floor(u, s, reverse_crunch=True), 'bilateral': False},
    'prone_cobra':            {'fn': pose_prone_cobra, 'bilateral': False},
    'plank':                  {'fn': pose_plank, 'bilateral': False},
    'side_plank':             {'fn': pose_side_plank, 'bilateral': True},
    'wall_sit':               {'fn': pose_wall_sit, 'bilateral': False},
    'bird_dog':               {'fn': pose_bird_dog, 'bilateral': True},
    'dead_bug':               {'fn': pose_dead_bug, 'bilateral': True},
    'mountain_climber':       {'fn': pose_mountain_climber, 'bilateral': True},
    'burpee':                 {'fn': pose_burpee, 'bilateral': False},
    'jumping_jack':           {'fn': pose_jumping_jack, 'bilateral': False},
    'easy_walk':              {'fn': pose_easy_walk, 'bilateral': False},
    'mobility_stretch':       {'fn': pose_mobility_stretch, 'bilateral': False},
}


def bake_action(poser, action_name, pose_fn, side):
    arm_obj = poser.arm
    act = bpy.data.actions.new(action_name)
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    for frame in range(FRAMES + 1):
        u = frame / float(FRAMES)
        spec = pose_fn(u, side)
        poser.pose_from_spec(spec)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path='rotation_quaternion', frame=frame)
            if pb.name == 'Hips':
                pb.keyframe_insert(data_path='location', frame=frame)

    return act


def export_clip_glb(arm_obj, clip_id, cfg):
    """Exports an animation-only GLB (Armature + Actions, ZERO mesh/textures)."""
    spec = CLIP_SPECS[clip_id]
    poser = RigPoser(arm_obj)

    # Clear existing actions cleanly
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)

    actions = []
    if spec['bilateral']:
        actions.append(bake_action(poser, f'{clip_id}_L', spec['fn'], 'L'))
        actions.append(bake_action(poser, f'{clip_id}_R', spec['fn'], 'R'))
    else:
        actions.append(bake_action(poser, clip_id, spec['fn'], 'L'))

    # Push into NLA tracks so Blender glTF exporter outputs every action cleanly
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    for tr in list(arm_obj.animation_data.nla_tracks):
        arm_obj.animation_data.nla_tracks.remove(tr)
    arm_obj.animation_data.action = None
    for act in actions:
        tr = arm_obj.animation_data.nla_tracks.new()
        tr.name = act.name
        st = tr.strips.new(act.name, 0, act)
        st.action_frame_start = 0
        st.action_frame_end = FRAMES

    out_path = os.path.join(ANIMS_DIR, f'{clip_id}.glb')
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        use_selection=True,
        export_format='GLB',
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_nla_strips=True,
        export_frame_range=True,
        export_frame_step=1,
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_skins=False,
        export_materials='NONE',
    )
    bpy.ops.object.mode_set(mode='POSE')
    size_kb = os.path.getsize(out_path) / 1024.0
    print(f"[anim] {clip_id}.glb ({len(actions)} clip(s)) -> {size_kb:.1f} KB")


def main():
    os.makedirs(ANIMS_DIR, exist_ok=True)
    argv = sys.argv
    targets = argv[argv.index('--') + 1:] if '--' in argv else []
    if not targets:
        targets = list(CLIP_SPECS.keys())

    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    bpy.context.scene.render.fps = FPS

    arm_obj = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    mesh_obj = [o for o in bpy.data.objects if o.type == 'MESH'][0]

    # Remove mesh before exporting animation-only GLBs!
    bpy.data.objects.remove(mesh_obj, do_unlink=True)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')

    for cid in targets:
        if cid not in CLIP_SPECS:
            raise ValueError(f"Unknown clip id: {cid}")
        export_clip_glb(arm_obj, cid, CLIP_SPECS[cid])


if __name__ == '__main__':
    main()
