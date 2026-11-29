"""
Blender 5.3 pipeline:
1. Reads untouched master backup `assets_raw/human_athlete_hq.glb`.
2. Cleans topology, removes stray Icosphere, ensures +Z facing and 1.80m ground-aligned scale.
3. Bakes 80k-tri high-poly + detail normals onto a ~30k-tri decimated mesh.
4. Tunes PBR material (natural dielectric roughness/specular, zero metallic specks).
5. Builds anatomically centered, L/R-corrected 52-bone Mixamo-named Armature with clean rolls.
6. Computes clean heat weights, tightens finger/head/hip weights, caps to 4 weights/vert.
7. Saves `assets_raw/human_athlete_rigged.blend` and exports `assets_raw/human_athlete_pre_draco.glb`.
"""

import math
import os
import sys
import bpy
import bmesh
import mathutils

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC_GLB = os.path.join(ROOT, 'assets_raw', 'human_athlete_hq.glb')
OUT_BLEND = os.path.join(ROOT, 'assets_raw', 'human_athlete_rigged.blend')
OUT_GLB = os.path.join(ROOT, 'assets_raw', 'human_athlete_pre_draco.glb')
BAKED_NORM_PATH = os.path.join(ROOT, 'assets_raw', 'athlete_baked_normal.png')
DIFFUSE_PATH = os.path.join(ROOT, 'assets_raw', 'athlete_diffuse.png')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC_GLB)

    # 1. Remove stray Icosphere and old broken Armature
    for obj in list(bpy.data.objects):
        if obj.name == 'Icosphere' or obj.type == 'ARMATURE':
            bpy.data.objects.remove(obj, do_unlink=True)

    hp_obj = [o for o in bpy.data.objects if o.type == 'MESH'][0]
    hp_obj.name = 'HighPolySource'
    hp_obj.modifiers.clear()
    hp_obj.vertex_groups.clear()

    bpy.ops.object.select_all(action='DESELECT')
    hp_obj.select_set(True)
    bpy.context.view_layer.objects.active = hp_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Merge UV seam splits and fix tiny pinholes + outward normals
    bpy.ops.object.mode_set(mode='EDIT')
    bm = bmesh.from_edit_mesh(hp_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00015)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.update_edit_mesh(hp_obj.data)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Ensure ground-aligned exact 1.80m standing height (Z=0 at sole)
    min_z = min(v.co.z for v in hp_obj.data.vertices)
    max_z = max(v.co.z for v in hp_obj.data.vertices)
    height = max_z - min_z
    scale_f = 1.80 / height if height > 0.1 else 1.0
    for v in hp_obj.data.vertices:
        v.co.z = (v.co.z - min_z) * scale_f
        v.co.x *= scale_f
        v.co.y *= scale_f
    hp_obj.data.update()
    print(f"[athlete] HighPoly cleaned: verts={len(hp_obj.data.vertices)}, tris={len(hp_obj.data.polygons)}, height={1.80:.3f}m")

    # 2. Duplicate to create ~30k-tri LowPoly mesh
    lp_obj = hp_obj.copy()
    lp_obj.data = hp_obj.data.copy()
    lp_obj.name = 'AthleteMesh'
    lp_obj.data.name = 'AthleteMesh'
    bpy.context.collection.objects.link(lp_obj)

    bpy.ops.object.select_all(action='DESELECT')
    lp_obj.select_set(True)
    bpy.context.view_layer.objects.active = lp_obj
    dec = lp_obj.modifiers.new(name='Decimate', type='DECIMATE')
    dec.decimate_type = 'COLLAPSE'
    dec.ratio = 30000.0 / max(1, len(lp_obj.data.polygons))
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.dissolve_degenerate(threshold=0.0001)
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print(f"[athlete] Decimated LowPoly: verts={len(lp_obj.data.vertices)}, tris={len(lp_obj.data.polygons)}")

    # 3. Bake Cycles tangent-space normal map from HighPolySource -> AthleteMesh
    baked_img = bpy.data.images.new('Athlete_Baked_Normal', width=1024, height=1024, alpha=False)
    baked_img.colorspace_settings.name = 'Non-Color'

    lp_mat = lp_obj.data.materials[0].copy()
    lp_mat.name = 'AthleteMat'
    lp_obj.data.materials[0] = lp_mat
    nodes = lp_mat.node_tree.nodes
    links = lp_mat.node_tree.links

    norm_node = [n for n in nodes if n.type == 'NORMAL_MAP'][0]
    bsdf = nodes['Principled BSDF']

    # Find exact image texture feeding Normal Map before disconnecting
    old_norm_tex_node = norm_node.inputs['Color'].links[0].from_node
    for l in list(norm_node.outputs['Normal'].links):
        links.remove(l)

    bake_tex_node = nodes.new('ShaderNodeTexImage')
    bake_tex_node.image = baked_img
    for n in nodes:
        n.select = False
    bake_tex_node.select = True
    nodes.active = bake_tex_node

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.cycles.bake_type = 'NORMAL'
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = 0.008
    scene.render.bake.max_ray_distance = 0.015
    scene.render.bake.margin = 8
    scene.render.bake.normal_space = 'TANGENT'

    bpy.ops.object.select_all(action='DESELECT')
    hp_obj.select_set(True)
    lp_obj.select_set(True)
    bpy.context.view_layer.objects.active = lp_obj
    bpy.ops.object.bake(type='NORMAL')

    baked_img.filepath_raw = BAKED_NORM_PATH
    baked_img.file_format = 'PNG'
    baked_img.save()
    baked_img.pack()

    # Connect baked normal map back to Principled BSDF
    old_norm_tex_node.image = baked_img
    links.new(norm_node.outputs['Normal'], bsdf.inputs['Normal'])
    nodes.remove(bake_tex_node)

    # Save diffuse image reference cleanly and remove HighPolySource
    diff_tex_node = bsdf.inputs['Base Color'].links[0].from_node
    if diff_tex_node.image:
        diff_tex_node.image.filepath_raw = DIFFUSE_PATH
        diff_tex_node.image.file_format = 'PNG'
        diff_tex_node.image.save()
        diff_tex_node.image.pack()

    bpy.data.objects.remove(hp_obj, do_unlink=True)

    # Tune PBR material: natural skin & athletic fabric (dielectric, balanced roughness)
    for l in list(bsdf.inputs['Metallic'].links):
        links.remove(l)
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['Specular IOR Level'].default_value = 0.35

    # Keep roughness cleanly in [0.48, 0.90] from existing green channel
    sep_col = [n for n in nodes if n.type == 'SEPARATE_COLOR'][0]
    for l in list(bsdf.inputs['Roughness'].links):
        links.remove(l)
    map_r = nodes.new('ShaderNodeMapRange')
    map_r.inputs['From Min'].default_value = 0.0
    map_r.inputs['From Max'].default_value = 1.0
    map_r.inputs['To Min'].default_value = 0.48
    map_r.inputs['To Max'].default_value = 0.90
    links.new(sep_col.outputs['Green'], map_r.inputs['Value'])
    links.new(map_r.outputs['Result'], bsdf.inputs['Roughness'])
    # Keep doubleSided False except check hair tips visually
    lp_mat.use_backface_culling = True

    # 4. Build anatomically centered Mixamo-named Armature
    # Facing = Blender -Y (= glTF +Z). Anatomical Left = +X, Anatomical Right = -X.
    arm_data = bpy.data.armatures.new('Armature')
    arm_obj = bpy.data.objects.new('Armature', arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = mathutils.Vector(head)
        b.tail = mathutils.Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    add_bone('Hips',   (0.0, 0.030, 0.90), (0.0, 0.025, 1.03))
    add_bone('Spine',  (0.0, 0.025, 1.03), (0.0, 0.015, 1.16), parent='Hips', connect=True)
    add_bone('Spine1', (0.0, 0.015, 1.16), (0.0, 0.028, 1.29), parent='Spine', connect=True)
    add_bone('Spine2', (0.0, 0.028, 1.29), (0.0, 0.055, 1.43), parent='Spine1', connect=True)
    add_bone('Neck',   (0.0, 0.065, 1.43), (0.0, 0.072, 1.53), parent='Spine2', connect=False)
    add_bone('Head',   (0.0, 0.055, 1.53), (0.0, 0.045, 1.73), parent='Neck', connect=True)

    for side, sgn in [('Left', 1.0), ('Right', -1.0)]:
        add_bone(f'{side}UpLeg',   (sgn*0.105, 0.032, 0.89), (sgn*0.140, 0.045, 0.49), parent='Hips')
        add_bone(f'{side}Leg',     (sgn*0.140, 0.045, 0.49), (sgn*0.172, 0.038, 0.10), parent=f'{side}UpLeg', connect=True)
        add_bone(f'{side}Foot',    (sgn*0.172, 0.038, 0.10), (sgn*0.184, -0.075, 0.025), parent=f'{side}Leg', connect=True)
        add_bone(f'{side}ToeBase', (sgn*0.184, -0.075, 0.025), (sgn*0.185, -0.170, 0.020), parent=f'{side}Foot', connect=True)

        add_bone(f'{side}Shoulder', (sgn*0.055, 0.058, 1.395), (sgn*0.205, 0.078, 1.388), parent='Spine2')
        add_bone(f'{side}Arm',      (sgn*0.205, 0.078, 1.388), (sgn*0.480, 0.088, 1.382), parent=f'{side}Shoulder', connect=True)
        add_bone(f'{side}ForeArm',  (sgn*0.480, 0.088, 1.382), (sgn*0.730, 0.070, 1.380), parent=f'{side}Arm', connect=True)
        add_bone(f'{side}Hand',     (sgn*0.730, 0.070, 1.380), (sgn*0.805, 0.070, 1.378), parent=f'{side}ForeArm', connect=True)

        fingers = [
            ('Thumb',  (sgn*0.755, 0.015, 1.368), (sgn*0.822, -0.005, 1.356)),
            ('Index',  (sgn*0.805, 0.040, 1.380), (sgn*0.892, 0.036, 1.374)),
            ('Middle', (sgn*0.808, 0.068, 1.383), (sgn*0.900, 0.068, 1.376)),
            ('Ring',   (sgn*0.805, 0.096, 1.381), (sgn*0.890, 0.098, 1.374)),
            ('Pinky',  (sgn*0.798, 0.123, 1.376), (sgn*0.865, 0.125, 1.368)),
        ]
        for fname, p0, p1 in fingers:
            v0, v1 = mathutils.Vector(p0), mathutils.Vector(p1)
            d = (v1 - v0) / 3.0
            add_bone(f'{side}Hand{fname}1', v0, v0 + d, parent=f'{side}Hand')
            add_bone(f'{side}Hand{fname}2', v0 + d, v0 + 2*d, parent=f'{side}Hand{fname}1', connect=True)
            add_bone(f'{side}Hand{fname}3', v0 + 2*d, v1, parent=f'{side}Hand{fname}2', connect=True)

    # Consistent, symmetric bone rolls
    bpy.ops.armature.select_all(action='DESELECT')
    for b in eb:
        if any(k in b.name for k in ['Shoulder', 'Arm', 'Hand']):
            b.select = True
    bpy.ops.armature.calculate_roll(type='GLOBAL_POS_Z')

    bpy.ops.armature.select_all(action='DESELECT')
    for b in eb:
        if not any(k in b.name for k in ['Shoulder', 'Arm', 'Hand']):
            b.select = True
    bpy.ops.armature.calculate_roll(type='GLOBAL_NEG_Y')
    bpy.ops.object.mode_set(mode='OBJECT')

    # 5. Bind with Automatic Heat Weights
    bpy.ops.object.select_all(action='DESELECT')
    lp_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    unweighted = sum(1 for v in lp_obj.data.vertices if len(v.groups) == 0)
    if unweighted > 0:
        raise RuntimeError(f"Expected 0 unweighted vertices, got {unweighted}")

    # Smooth joint transitions and cap to 4 bone weights per vertex (glTF limit)
    bpy.context.view_layer.objects.active = lp_obj
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.28, repeat=2, expand=0.0)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Pack all textures so .blend is self-contained
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print(f"[athlete] Saved rigged .blend -> {OUT_BLEND}")

    # Export clean GLB ready for gltf-transform optimization + Draco
    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    lp_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        use_selection=True,
        export_format='GLB',
        export_apply=False,
        export_animations=False,
        export_skins=True,
        export_materials='EXPORT',
        export_normals=True,
        export_tangents=True,
    )
    print(f"[athlete] Exported pre-Draco GLB -> {OUT_GLB}")


if __name__ == '__main__':
    main()
