"""
Exact World-Space Delta-Rotation Retargeter for Quaternius CC0 Humanoids + UAL Animations.
Handles 100x armature scale differences AND arbitrary bone roll / rest-axis offsets cleanly:
  R_dst_target_world = (R_src_pose_world @ R_src_rest_world^-1) @ R_dst_rest_world
Restyles outfits to dreamy low-saturation Cathedral palette and exports public/models/npc/animated/<role>.glb.
Also renders blender_npc_poses.png (Idle / Walk / Sit / Pray) for visual verification!
"""
import math
import os
import bpy
from mathutils import Vector, Matrix, Quaternion

NPC_SRC = r"E:\01_游戏娱乐\Three\ember-city\public\models\npc"
UAL_PATH = os.path.join(NPC_SRC, "ual", "AnimationLibrary_Godot_Standard.gltf")
OUT_DIR = os.path.join(NPC_SRC, "animated")
SCREEN_DIR = r"E:\01_游戏娱乐\Three\ember-city\tests\screenshots"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SCREEN_DIR, exist_ok=True)

# Top-down topological order matters so parent pose matrices update cleanly!
BONE_PAIRS = [
    ("Hips", "DEF-hips"),
    ("Abdomen", "DEF-spine.001"),
    ("Torso", "DEF-spine.002"),
    ("Chest", "DEF-spine.003"),
    ("Neck", "DEF-neck"),
    ("Head", "DEF-head"),
    ("UpperArm.L", "DEF-upper_arm.L"),
    ("LowerArm.L", "DEF-forearm.L"),
    ("Hand.L", "DEF-hand.L"),
    ("UpperArm.R", "DEF-upper_arm.R"),
    ("LowerArm.R", "DEF-forearm.R"),
    ("Hand.R", "DEF-hand.R"),
    ("UpperLeg.L", "DEF-thigh.L"),
    ("LowerLeg.L", "DEF-shin.L"),
    ("Foot.L", "DEF-foot.L"),
    ("UpperLeg.R", "DEF-thigh.R"),
    ("LowerLeg.R", "DEF-shin.R"),
    ("Foot.R", "DEF-foot.R"),
]

TARGET_CLIPS = [
    ("Idle_Loop", "Idle"),
    ("Walk_Formal_Loop", "Walk"),
    ("Sitting_Idle_Loop", "Sit"),
    ("Idle_Talking_Loop", "Talk"),
    ("Fixing_Kneeling", "Pray"),
    ("Interact", "Interact"),
]

ROLES = [
    ("sister_serene.glb", "women_medieval.glb", {
        "Black": (0.14, 0.20, 0.32),
        "DarkBrown": (0.19, 0.23, 0.35),
        "LightBrown": (0.80, 0.74, 0.64),
        "White": (0.90, 0.85, 0.76),
        "Gold": (0.80, 0.64, 0.34),
        "Brown": (0.30, 0.21, 0.16),
    }),
    ("caretaker.glb", "men_suit.glb", {
        "Suit": (0.16, 0.20, 0.28),
        "Tie": (0.54, 0.22, 0.25),
        "White": (0.86, 0.82, 0.76),
        "Black": (0.11, 0.12, 0.16),
    }),
    ("visitor_man_a.glb", "men_casual.glb", {
        "Purple": (0.30, 0.37, 0.48),
        "LightBlue": (0.48, 0.52, 0.58),
        "White": (0.84, 0.80, 0.74),
    }),
    ("visitor_man_b.glb", "men_casual2.glb", {
        "LightBrown": (0.58, 0.45, 0.34),
        "Red_Dark": (0.44, 0.22, 0.25),
        "LightBlue": (0.28, 0.34, 0.44),
        "White": (0.84, 0.80, 0.74),
    }),
    ("visitor_woman_a.glb", "women_casual.glb", {
        "Orange": (0.68, 0.46, 0.32),
        "Grey": (0.34, 0.39, 0.46),
        "White": (0.86, 0.82, 0.76),
    }),
    ("visitor_woman_b.glb", "women_formal.glb", {
        "LimeGreen": (0.26, 0.40, 0.38),
        "Red": (0.50, 0.22, 0.28),
        "Gold": (0.78, 0.64, 0.36),
    }),
    ("visitor_woman_c.glb", "women_suit.glb", {
        "Black": (0.20, 0.23, 0.31),
        "White": (0.86, 0.82, 0.76),
    }),
]


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    for arm in list(bpy.data.armatures):
        bpy.data.armatures.remove(arm)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def restyle_materials(overrides):
    for mat in bpy.data.materials:
        nt = mat.node_tree
        if not nt:
            continue
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        bsdf.inputs["Roughness"].default_value = max(0.72, bsdf.inputs["Roughness"].default_value)
        for k, rgb in overrides.items():
            if mat.name == k or mat.name.startswith(k + "."):
                bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)


def orthonormal_rot3(mat4):
    return mat4.to_3x3().normalized()


def retarget_one(out_name, src_file, mat_overrides, render_preview=False):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(NPC_SRC, src_file))
    dst_arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    char_objs = set(bpy.data.objects)
    restyle_materials(mat_overrides)

    # IMPORTANT: Reset dst_arm pose cleanly & capture rest world-space orientations
    dst_arm.animation_data_create()
    for pb in dst_arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()

    # Capture destination TRUE visual rest orientations (normalized 3x3 world rotation!)
    dst_bone_names = {b.name for b in dst_arm.data.bones}
    dst_rest_world = {}
    dst_arm_rot_w = orthonormal_rot3(dst_arm.matrix_world)
    for dname, _ in BONE_PAIRS:
        if dname in dst_bone_names:
            dst_rest_world[dname] = orthonormal_rot3(dst_arm.matrix_world @ dst_arm.data.bones[dname].matrix_local)

    # Import UAL armature & capture its true rest world orientations
    bpy.ops.import_scene.gltf(filepath=UAL_PATH)
    src_arm = [o for o in bpy.data.objects if o.type == 'ARMATURE' and o != dst_arm][0]
    src_arm.animation_data_create()
    src_arm.animation_data.action = None
    for pb in src_arm.pose.bones:
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))
    bpy.context.view_layer.update()

    src_bone_names = {b.name for b in src_arm.data.bones}
    src_rest_world = {}
    for _, sname in BONE_PAIRS:
        if sname in src_bone_names:
            src_rest_world[sname] = orthonormal_rot3(src_arm.matrix_world @ src_arm.data.bones[sname].matrix_local)

    valid_pairs = [(d, s) for (d, s) in BONE_PAIRS if d in dst_bone_names and s in src_bone_names]
    all_actions = list(bpy.data.actions)

    # Clean existing NLA tracks on dst_arm
    for tr in list(dst_arm.animation_data.nla_tracks):
        dst_arm.animation_data.nla_tracks.remove(tr)

    # Check if UAL rest pose vs character rest pose are facing SAME direction (both -Y forward):
    # Compute hip Y height ratio for optional vertical sit drop offset
    src_hip_rest_z = (src_arm.matrix_world @ src_arm.data.bones["DEF-hips"].matrix_local).translation.z
    dst_hip_rest_z = (dst_arm.matrix_world @ dst_arm.data.bones["Hips"].matrix_local).translation.z
    z_ratio = dst_hip_rest_z / max(0.05, src_hip_rest_z)
    dst_hip_scale = dst_arm.matrix_world.to_scale().z

    # MUTE ALL 46 imported NLA tracks on src_arm so ONLY src_act evaluates!
    if src_arm.animation_data.nla_tracks:
        for tr in src_arm.animation_data.nla_tracks:
            tr.mute = True

    baked_labels = []
    preview_frames = {}
    for src_key, label in TARGET_CLIPS:
        src_act = next((a for a in all_actions if a.name == src_key), None)
        if not src_act:
            src_act = next((a for a in all_actions if a.name.startswith(src_key)), None)
        if not src_act:
            continue
        src_arm.animation_data.action = src_act
        f_start = int(src_act.frame_range[0])
        f_end = max(f_start + 2, min(int(src_act.frame_range[1]), f_start + 72))

        dst_act = bpy.data.actions.new(name=label)
        dst_arm.animation_data.action = dst_act

        # Step every 3 frames (silky smooth linear/bezier interpolation in glTF & tiny file size!)
        frames = list(range(f_start, f_end + 1, 3))
        if frames[-1] != f_end:
            frames.append(f_end)

        for f in frames:
            bpy.context.scene.frame_set(f)
            bpy.context.view_layer.update()

            # Apply delta rotations top-down along hierarchy!
            for dname, sname in valid_pairs:
                src_pb = src_arm.pose.bones[sname]
                dst_pb = dst_arm.pose.bones[dname]

                R_src_pose = orthonormal_rot3(src_arm.matrix_world @ src_pb.matrix)
                R_delta = R_src_pose @ src_rest_world[sname].inverted()
                # Convert pure world-space delta cleanly onto target bone's rest frame!
                # Keep full orientation upright — note if UAL is Z-up matching dst Z-up, R_delta is exact!
                R_dst_target = R_delta @ dst_rest_world[dname]

                # Compute target bone local matrix relative to its CURRENT parent pose matrix
                if dst_pb.parent:
                    R_parent_cur = orthonormal_rot3(dst_arm.matrix_world @ dst_pb.parent.matrix)
                    R_parent_rest_rel = dst_rest_world[dst_pb.parent.name] if dst_pb.parent.name in dst_rest_world else orthonormal_rot3(dst_arm.matrix_world @ dst_pb.parent.bone.matrix_local)
                    # Convert into dst_pb's pose-space basis matrix (matrix_basis = rest_local^-1 @ parent^-1 @ pose)
                    M_rest_local = dst_pb.parent.bone.matrix_local.inverted() @ dst_pb.bone.matrix_local
                    R_rest_local = orthonormal_rot3(M_rest_local)
                    R_local = R_parent_cur.inverted() @ R_dst_target
                    R_basis = R_rest_local.inverted() @ R_local
                else:
                    R_local = dst_arm_rot_w.inverted() @ R_dst_target
                    R_rest_local = orthonormal_rot3(dst_pb.bone.matrix_local)
                    R_basis = R_rest_local.inverted() @ R_local

                dst_pb.rotation_quaternion = R_basis.to_quaternion()
                dst_pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
                bpy.context.view_layer.update()

            # Update hips vertical drop subtly for Sit / Pray ONLY (prevent floating/sinking!)
            if label == "Sit":
                src_hip_z = (src_arm.matrix_world @ src_arm.pose.bones["DEF-hips"].matrix).translation.z
                dz_world = (src_hip_z - src_hip_rest_z) * z_ratio
                # Clamp reasonable sitting drop (-0.40m to -0.10m)
                dz_world = max(-0.42, min(-0.08, dz_world))
                hips_pb = dst_arm.pose.bones["Hips"]
                hips_rest_inv = orthonormal_rot3(dst_arm.matrix_world @ hips_pb.bone.matrix_local).inverted()
                # world Z offset -> bone local translation scaled by inverse armature scale
                hips_pb.location = (hips_rest_inv @ Vector((0, 0, dz_world))) / max(1e-4, dst_hip_scale)
                hips_pb.keyframe_insert(data_path="location", frame=f)

            bpy.context.view_layer.update()

        # Push baked action into NLA track so glTF exports ALL clips cleanly!
        tr = dst_arm.animation_data.nla_tracks.new()
        tr.name = label
        tr.strips.new(label, f_start, dst_act)
        baked_labels.append(label)
        dst_arm.animation_data.action = None

    # Optional visual verification render in Blender before exporting!
    if render_preview:
        scene = bpy.context.scene
        scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
        scene.render.resolution_x = 640
        scene.render.resolution_y = 640
        l_d = bpy.data.lights.new("Key", type='SUN')
        l_d.energy = 4.2
        l_o = bpy.data.objects.new("Key", l_d)
        l_o.rotation_euler = (1.1, 0.2, 0.4)
        scene.collection.objects.link(l_o)
        cam_d = bpy.data.cameras.new("Cam")
        cam_d.lens = 42
        cam = bpy.data.objects.new("Cam", cam_d)
        cam.location = (1.6, -3.4, 1.1)
        cam.rotation_euler = (Vector((0, 0, 0.90)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(cam)
        scene.camera = cam
        # Render Idle, Walk, Sit (with UAL mannequin hidden so we inspect ONLY sister_serene!)
        src_arm.hide_render = True
        for o in bpy.data.objects:
            if o not in char_objs:
                o.hide_render = True
        for tr in dst_arm.animation_data.nla_tracks:
            if tr.name in ("Idle", "Walk", "Sit", "Pray"):
                for t2 in dst_arm.animation_data.nla_tracks:
                    t2.mute = (t2 != tr)
                scene.frame_set(int(tr.strips[0].frame_start) + 6)
                scene.render.filepath = os.path.join(SCREEN_DIR, f"npc_check_{tr.name}.png")
                bpy.ops.render.render(write_still=True)
        for t2 in dst_arm.animation_data.nla_tracks:
            t2.mute = False
        bpy.data.objects.remove(cam, do_unlink=True)
        bpy.data.objects.remove(l_o, do_unlink=True)

    # Remove UAL helper objects cleanly
    for o in list(bpy.data.objects):
        if o not in char_objs:
            bpy.data.objects.remove(o, do_unlink=True)

    bpy.ops.object.select_all(action='SELECT')
    out_path = os.path.join(OUT_DIR, out_name)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_skins=True,
        export_materials='EXPORT',
    )
    return {"file": out_name, "kb": os.path.getsize(out_path) // 1024, "clips": baked_labels}


def run_all():
    reps = []
    for idx, (out_name, src_file, ov) in enumerate(ROLES):
        reps.append(retarget_one(out_name, src_file, ov, render_preview=(idx == 0)))
    return {"npcs": reps}


result = run_all()
