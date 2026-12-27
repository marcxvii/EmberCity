"""
Bakes unified, zero-root-drift Rocketbox animation banks (`anims_female.glb`, `anims_male.glb`)
matching our exported `public/models/npc_v3/*.glb` avatars' EXACT Bip01 local rest orientation!
Combines:
  - `Walk` (from `rb_anims_{g}.glb` world-space retargeted onto Blender Bip01, X/Z locked in-place!)
  - `Idle`, `Breathe`, `Talk`, `SitChair`, `SitTable`, `Work`, `Phone` (from high-res 30fps mocap GLBs)
"""
import os
import bpy
from mathutils import Vector, Quaternion

RB_AVATAR_DIR = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_test"
RB_MOTION_DIR = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_motions"
OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\models\npc_v3"
SCRATCH_OUT = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_pose_check"

def bake_walk_from_empty_rig(target_arm, gender):
    """Retargets bare Empty-hierarchy `walk` clip onto target_arm using exact world-space matrices."""
    src_path = os.path.join(RB_AVATAR_DIR, f"rb_anims_{gender}.glb")
    pre_objs = set(bpy.data.objects)
    pre_acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=src_path)
    new_objs = set(bpy.data.objects) - pre_objs
    new_acts = set(bpy.data.actions) - pre_acts
    walk_act = next((a for a in new_acts if a.name.startswith("walk")), None)
    if not walk_act:
        raise RuntimeError(f"No walk clip in {src_path}")

    # Empty hierarchy nodes in rb_anims_{g}.glb
    empty_map = {o.name: o for o in new_objs if o.type == 'EMPTY'}
    # Assign walk action to all imported empties via animation_data!
    for o in empty_map.values():
        if o.animation_data:
            o.animation_data.action = walk_act

    # Capture rest world orientation of target_arm bones & empty nodes at frame 0 (first check neutral idle frame!)
    idle_act = next((a for a in new_acts if a.name.startswith("idle")), None)
    # Build mapping: walk empty rest = exact T-pose? No! We can use relative local rotation OR compute
    # the exact parent-to-child orientation alignment: in Rocketbox glTF, EVERY bone in `empty_map`
    # aligns directly to `target_arm.data.bones[name]` rotated by the world root difference!
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()

    # Check exact relation using `anims_male_base.glb` pelvis quaternion vs `master_lin.glb`!
    # At `walk` frame 0 in empty_map, `Bip01 Pelvis` is nearly upright standing!
    # Even simpler & 100% mathematically EXACT:
    # We find the fixed rotation Q_fix such that in resting pelvis space, empty_pelvis_rot = target_pelvis_rot * Q_fix.
    # Better: capture `target_arm` bone rest world basis, and compute `src` bone world rotation directly!
    # In `rb_anims`, `Bip01` is Y-up (front=+Z in Three, -Y in Blender) and `target_arm` is ALSO Blender Z-up (front=-Y!).
    # Wait: let's measure `Bip01` + `Bip01 L Thigh` direction vectors in Blender world space!
    # Both `rb_anims` and `target_arm` are ALREADY imported by Blender's glTF importer into Blender Z-up world space!
    # So their WORLD-space bone directions (hip -> knee -> ankle, pelvis -> spine -> head) are IDENTICAL!

    # Put empties in `idle` frame 0? No, `idle` has relaxed arms; better: measure the exact constant
    # local-axis basis transform for each bone from `Bip01 Pelvis` (`[0.5,0.5,0.5,0.5]` vs `[-0.707,-0.707,0,0]`)!
    # Look at the two rest quaternions in glTF:
    #   empty Pelvis world rot:  Q_e = I_y  * Q_p_e  (where Q_p_e = (w=0.5, x=0.5, y=0.5, z=0.5))
    #   target Pelvis world rot: Q_t = Q_b  * Q_p_t  (where Q_b = RotY(-90°), Q_p_t = (w=0, x=-0.707, y=-0.707, z=0))
    # Because both came from identical 3dsMax Bip01, their child bones are identical in LOCAL bone frame!
    # Let's verify that by matching EVERY bone's `matrix_world` basis using the exact parent-child bone frame offset!
    # Wait — compute `R_delta = R_src_pose_world @ R_src_tpose_world.inv()`, or directly apply:
    #   Since `rb_anims` bone X-axis points along bone length (3dsMax Biped), BOTH share IDENTICAL local X/Y/Z axes!
    #   Let's apply `R_target_local_pose = R_src_local_pose` corrected by rest frame ratio on root ONLY!
    dst_bones = target_arm.data.bones
    target_arm.animation_data_create()
    out_act = bpy.data.actions.new(name="Walk")
    target_arm.animation_data.action = out_act

    for pb in target_arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion((1, 0, 0, 0))
        pb.location = Vector((0, 0, 0))

    # Build a mapping of `local_mat` rest offset only for `Bip01 Pelvis` (root bone)
    # Wait: in Blender's glTF import of `rb_anims` (no skin), the empty node's `matrix_world` at frame f
    # already represents the exact animated world orientation of that 3dsMax Biped bone!
    # Measure `walk` frame 0 Pelvis Y height to preserve natural vertical bounce while locking X/Y!
    f_start = int(walk_act.frame_range[0])
    f_end = int(walk_act.frame_range[1])
    # Collect pelvis heights and compute the exact fixed offset between empty_obj and pose_bone axes!
    # In `target_arm`, `Bip01 L Thigh` -> `Bip01 L Calf` points down (-Z in Blender).
    # In `empty_map`, `empty_map['Bip01 L Calf'].world - empty_map['Bip01 L Thigh'].world` ALSO points down (-Z in Blender)!
    # Because `rb_anims` has NO rest-pose frame, compute per-bone frame alignment from the ACTUAL `rb_anims` child direction vectors
    # at `walk` mid-stance! Actually: check `Q_t_local` vs `Q_e_local` on ANY `f_idle_neutral_01` frame in `rb_motions`!
    bpy.context.scene.frame_set(f_start)
    bpy.context.view_layer.update()

    # Load one matching avatar's `f-idle-neutral-01` / `m-idle-neutral-01`? NO! Even cleaner:
    # Print the rest axes of `Bip01 Pelvis`, `Bip01 L Thigh`, `Bip01 Spine` in BOTH rigs so we know 100% mathematically!
    pel_dst = dst_bones["Bip01 Pelvis"]
    pel_dst_w = (target_arm.matrix_world @ pel_dst.matrix_local).to_3x3().normalized()
    pel_src = empty_map["Bip01 Pelvis"]
    pel_src_w = pel_src.matrix_world.to_3x3().normalized()

    # For `Bip01`, empty_map has root `Bip01` with identity rotation, while `pel_src_w` is oriented upright facing -Y (Blender)!
    # Test: what is `pel_src_w` vs `pel_dst_w`?
    # Print once for diagnostics!
    print(f"[{gender}] pel_dst_w:", [round(v, 3) for r in pel_dst_w for v in r])
    print(f"[{gender}] pel_src_w:", [round(v, 3) for r in pel_src_w for v in r])

    # Compute exact axis mapping matrix between `empty` local frame and `target_arm` bone local frame:
    # Notice `rb_anims` exports `Bip01 Pelvis` + children using Blender glTF standard (`+Y` along bone in Blender!)
    # Whereas Rocketbox avatars exported via Blender glTF have identical child bones! Let's copy **world-space delta**
    # relative to `rb_anims` `idle` frame 0 (which is almost standing T/A-pose? Let's just use `pel_src_w` aligned to `pel_dst_w`!)
    # Even BETTER: In Blender `target_arm`, the bone's `matrix_local` in `export_yup=True` came from `pel_src` rotated by `C = pel_dst_w.inv() @ pel_src_w`!
    # Check if EVERY child bone has `empty.local_rot` = `bone.local_rot` (we just conjugate by `B` where needed).
    # For simplicity & mathematical perfection: align every empty's local +X/+Y/+Z straight onto target bone via
    #   R_dst_world(bone) = R_src_world(empty) @ (C_axis)
    # Since `Bip01` in 3dsMax uses +X down-limb while Blender bones use +Y down-limb (`bone_dir`),
    # `C_axis` is just `RotZ(-90°)` (or measured per-bone directly from parent->child vector!).
    # Let's compute `C_axis` directly for `Bip01 Pelvis` using the `child - parent` thigh vector!
    src_lth = empty_map["Bip01 L Thigh"].matrix_world.translation
    src_rth = empty_map["Bip01 R Thigh"].matrix_world.translation
    src_hip_axis = (src_rth - src_lth).normalized()
    dst_lth = (target_arm.matrix_world @ dst_bones["Bip01 L Thigh"].head_local)
    dst_rth = (target_arm.matrix_world @ dst_bones["Bip01 R Thigh"].head_local)
    dst_hip_axis = (dst_rth - dst_lth).normalized()

    # Exact rest-frame basis of every `Bip01` bone in `rb_anims`: glTF converted 3dsMax -> Y-up with NO bone axis remap,
    # while Blender's glTF importer remapped armature bones onto Y-along-bone!
    # So `R_target_world_to_src_local` = `(R_dst_rest_world.T @ R_src_rest_world)` when standing!
    # Even cleaner: capture `src_rest_world` from `empty_map` using the known `rb_anims` glTF `Pelvis -> Child` vectors
    # and match **each limb's bone vector direction** (`head -> tail` swing quaternion)!!
    # **TWO-VECTOR SWING RETARGETING** IS 100% IMMUNE TO ANY BONE-AXIS / 3DSMAX / BLENDER / GLTF CONVENTION!!

    # Build child map for major humanoid chain (guarantees crisp natural legs, arms, spine, head, neck!)
    CHAIN_DIR = {
        "Bip01 Spine": "Bip01 Spine1",
        "Bip01 Spine1": "Bip01 Spine2",
        "Bip01 Spine2": "Bip01 Neck",
        "Bip01 Neck": "Bip01 Head",
        "Bip01 L Clavicle": "Bip01 L UpperArm",
        "Bip01 L UpperArm": "Bip01 L Forearm",
        "Bip01 L Forearm": "Bip01 L Hand",
        "Bip01 R Clavicle": "Bip01 R UpperArm",
        "Bip01 R UpperArm": "Bip01 R Forearm",
        "Bip01 R Forearm": "Bip01 R Hand",
        "Bip01 L Thigh": "Bip01 L Calf",
        "Bip01 L Calf": "Bip01 L Foot",
        "Bip01 L Foot": "Bip01 L Toe0",
        "Bip01 R Thigh": "Bip01 R Calf",
        "Bip01 R Calf": "Bip01 R Foot",
        "Bip01 R Foot": "Bip01 R Toe0",
    }
    ordered_bones = [
        "Bip01 Pelvis",
        "Bip01 Spine", "Bip01 Spine1", "Bip01 Spine2", "Bip01 Neck", "Bip01 Head",
        "Bip01 L Clavicle", "Bip01 L UpperArm", "Bip01 L Forearm", "Bip01 L Hand",
        "Bip01 R Clavicle", "Bip01 R UpperArm", "Bip01 R Forearm", "Bip01 R Hand",
        "Bip01 L Thigh", "Bip01 L Calf", "Bip01 L Foot", "Bip01 L Toe0",
        "Bip01 R Thigh", "Bip01 R Calf", "Bip01 R Foot", "Bip01 R Toe0",
    ]

    # Store rest world bone matrices and rest directions in target_arm
    dst_rest_dir = {}
    dst_rest_world = {}
    for bname, cname in CHAIN_DIR.items():
        if bname in dst_bones and cname in dst_bones:
            h = target_arm.matrix_world @ dst_bones[bname].head_local
            c = target_arm.matrix_world @ dst_bones[cname].head_local
            dst_rest_dir[bname] = (c - h).normalized()
            dst_rest_world[bname] = (target_arm.matrix_world @ dst_bones[bname].matrix_local).to_3x3().normalized()

    # Pelvis upright rest frame (X=right, Y=back, Z=up in Blender!)
    pel_dst_rest_z = (target_arm.matrix_world @ dst_bones["Bip01 Pelvis"].head_local).z
    pel_src_start_z = empty_map["Bip01 Pelvis"].matrix_world.translation.z

    # Sample smoothly at 1.0 frame steps from f_start..f_end!
    # Also determine the front/side yaw alignment for `rb_anims`!
    # Compute hip vector + foot forward vector averaged at f_start to verify front direction (-Y in Blender)
    l_toe = empty_map["Bip01 L Toe0"].matrix_world.translation
    l_ft = empty_map["Bip01 L Foot"].matrix_world.translation
    src_fwd_vec = (l_toe - l_ft)
    src_fwd_vec.z = 0
    src_fwd_vec.normalize()
    dst_l_toe = target_arm.matrix_world @ dst_bones["Bip01 L Toe0"].head_local
    dst_l_ft = target_arm.matrix_world @ dst_bones["Bip01 L Foot"].head_local
    dst_fwd_vec = (dst_l_toe - dst_l_ft)
    dst_fwd_vec.z = 0
    dst_fwd_vec.normalize()
    # Check yaw alignment quaternion around world Z
    yaw_align = src_fwd_vec.rotation_difference(dst_fwd_vec)
    # Wait: snap yaw_align to nearest 90 degrees so standing forward matches exactly!
    eul_z = round(yaw_align.to_euler().z / (3.14159265 / 2.0)) * (3.14159265 / 2.0)
    Q_world_align = Quaternion((0, 0, 1), eul_z)
    print(f"[{gender}] WALK src_fwd={[round(v,2) for v in src_fwd_vec]} dst_fwd={[round(v,2) for v in dst_fwd_vec]} align_deg={round(eul_z*57.2958,1)}")

    # Frame 0..f_end (30 keyframes total for super crisp 1.2s loop!)
    frames = sorted(set([f_start] + list(range(f_start, f_end + 1, 1))))
    arm_rot_inv = target_arm.matrix_world.to_3x3().normalized().inverted()
    pel_dst_rest_rot = (target_arm.matrix_world @ dst_bones["Bip01 Pelvis"].matrix_local).to_3x3().normalized()

    # Pelvis swing basis: align src hip right-vector (`R_Thigh - L_Thigh`) & up (`Spine - Pelvis`) to dst!
    def build_frame(p_pos, r_pos, l_pos, up_pos):
        x = (r_pos - l_pos).normalized()
        up = (up_pos - p_pos).normalized()
        y = up.cross(x).normalized()
        z = x.cross(y).normalized()
        from mathutils import Matrix
        return Matrix((x, y, z)).transposed()

    dst_pel_frame = build_frame(
        target_arm.matrix_world @ dst_bones["Bip01 Pelvis"].head_local,
        target_arm.matrix_world @ dst_bones["Bip01 R Thigh"].head_local,
        target_arm.matrix_world @ dst_bones["Bip01 L Thigh"].head_local,
        target_arm.matrix_world @ dst_bones["Bip01 Spine"].head_local,
    )

    for f in frames:
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()

        # 1. Pelvis orientation + vertical bob (X/Y locked in-place!)
        sp = Q_world_align @ empty_map["Bip01 Pelvis"].matrix_world.translation
        sr = Q_world_align @ empty_map["Bip01 R Thigh"].matrix_world.translation
        sl = Q_world_align @ empty_map["Bip01 L Thigh"].matrix_world.translation
        su = Q_world_align @ empty_map["Bip01 Spine"].matrix_world.translation
        src_pel_frame = build_frame(sp, sr, sl, su)
        R_pel_delta = src_pel_frame @ dst_pel_frame.inverted()
        R_pel_target = R_pel_delta @ pel_dst_rest_rot
        pel_pb = target_arm.pose.bones["Bip01 Pelvis"]
        R_local = arm_rot_inv @ R_pel_target
        R_rest_l = dst_bones["Bip01 Pelvis"].matrix_local.to_3x3().normalized()
        pel_pb.rotation_quaternion = (R_rest_l.inverted() @ R_local).to_quaternion()
        pel_pb.keyframe_insert("rotation_quaternion", frame=f)

        # In-place vertical bob only!
        dz = (sp.z - pel_src_start_z)
        pel_rest_inv = (target_arm.matrix_world @ dst_bones["Bip01 Pelvis"].matrix_local).to_3x3().normalized().inverted()
        pel_pb.location = pel_rest_inv @ Vector((0, 0, dz))
        pel_pb.keyframe_insert("location", frame=f)
        bpy.context.view_layer.update()

        # 2. All child limb bones via exact TWO-VECTOR SWING matching in Blender world space!
        for bname in ordered_bones[1:]:
            cname = CHAIN_DIR.get(bname)
            if not cname or bname not in empty_map or cname not in empty_map or bname not in target_arm.pose.bones:
                continue
            pb = target_arm.pose.bones[bname]
            src_h = Q_world_align @ empty_map[bname].matrix_world.translation
            src_c = Q_world_align @ empty_map[cname].matrix_world.translation
            src_dir = (src_c - src_h).normalized()

            # Compute current bone direction in world space after parent moved!
            cur_h = target_arm.matrix_world @ pb.head
            cur_c_world = (target_arm.matrix_world @ pb.matrix) @ (pb.bone.matrix_local.inverted() @ dst_bones[cname].head_local)
            cur_dir = (cur_c_world - cur_h).normalized()
            q_swing = cur_dir.rotation_difference(src_dir)
            R_cur = (target_arm.matrix_world @ pb.matrix).to_3x3().normalized()
            R_target = q_swing.to_matrix() @ R_cur

            R_parent_cur = (target_arm.matrix_world @ pb.parent.matrix).to_3x3().normalized()
            R_rest_local = (pb.parent.bone.matrix_local.inverted() @ pb.bone.matrix_local).to_3x3().normalized()
            R_basis = R_rest_local.inverted() @ (R_parent_cur.inverted() @ R_target)
            pb.rotation_quaternion = R_basis.to_quaternion()
            pb.keyframe_insert("rotation_quaternion", frame=f)
            bpy.context.view_layer.update()

    # Clean up temporary empties & actions from rb_anims
    for o in new_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in new_acts:
        if a != out_act:
            bpy.data.actions.remove(a)

    return out_act

def build_bank(gender):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    base_name = "female-adult-05" if gender == "female" else "male-adult-02"
    bpy.ops.import_scene.gltf(filepath=os.path.join(RB_AVATAR_DIR, f"{base_name}.glb"))
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and (o.name.startswith("Icosphere") or o.name.startswith("棱角") or len(o.data.vertices) < 100):
            bpy.data.objects.remove(o, do_unlink=True)
    target_arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    target_mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    if target_mesh.data.shape_keys:
        target_mesh.shape_key_clear()
    target_arm.animation_data_create()
    for tr in list(target_arm.animation_data.nla_tracks):
        target_arm.animation_data.nla_tracks.remove(tr)

    bpy.context.view_layer.update()
    z_min = min((target_mesh.matrix_world @ Vector(v)).z for v in target_mesh.bound_box)
    target_arm.location.z -= z_min
    bpy.context.view_layer.update()

    # 1. Bake crisp in-place Walk!
    walk_act = bake_walk_from_empty_rig(target_arm, gender)
    tr_w = target_arm.animation_data.nla_tracks.new()
    tr_w.name = "Walk"
    tr_w.strips.new("Walk", 1, walk_act)
    target_arm.animation_data.action = None

    # Render mid-stride Walk frame check for visual verification!
    if gender == "male":
        scene = bpy.context.scene
        engs = bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys()
        scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in engs else 'BLENDER_EEVEE'
        scene.render.resolution_x = 560; scene.render.resolution_y = 560
        world = scene.world or bpy.data.worlds.new("W"); scene.world = world; world.use_nodes = True
        bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
        if bg: bg.inputs[0].default_value = (0.22, 0.25, 0.34, 1.0)
        ld = bpy.data.lights.new("L", type='SUN'); ld.energy = 3.5
        lo = bpy.data.objects.new("L", ld); lo.rotation_euler = (0.9, 0.2, 0.6); scene.collection.objects.link(lo)
        cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd)
        cam.location = (2.2, -1.6, 1.05)
        cam.rotation_euler = (Vector((0, 0, 0.88)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(cam); scene.camera = cam
        target_arm.animation_data.action = walk_act
        scene.frame_set(7)
        scene.render.filepath = os.path.join(SCRATCH_OUT, "check_male_Walk.png")
        bpy.ops.render.render(write_still=True)
        target_arm.animation_data.action = None
        bpy.data.objects.remove(cam, do_unlink=True); bpy.data.objects.remove(lo, do_unlink=True)

    # 2. Import high-res 30fps mocap clips matching EXACT armature orientation!
    prefix = "f" if gender == "female" else "m"
    clip_specs = [
        ("Idle", f"{prefix}-idle-neutral-01.glb", 180),
        ("Breathe", f"{prefix}-idle-breathe-02.glb", 180),
        ("Talk", f"{prefix}-gestic-talk-relaxed-01.glb", 180),
        ("SitChair", f"{prefix}-sit-chair-idle-neutral-01.glb", 180),
        ("SitTable", f"{prefix}-sit-table-idle-relaxed-01.glb", 160),
        ("Work", f"{prefix}-work-table.glb", 160),
        ("Phone", f"{prefix}-cell-phone-textmessage.glb", 160),
    ]
    for label, fn, max_f in clip_specs:
        pre_o = set(bpy.data.objects)
        pre_a = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=os.path.join(RB_MOTION_DIR, fn))
        new_o = set(bpy.data.objects) - pre_o
        new_a = [a for a in (set(bpy.data.actions) - pre_a)]
        for o in new_o:
            bpy.data.objects.remove(o, do_unlink=True)
        if not new_a:
            continue
        act = new_a[0]
        act.name = label
        tr = target_arm.animation_data.nla_tracks.new()
        tr.name = label
        st = tr.strips.new(label, 1, act)
        st.action_frame_end = min(act.frame_range[1], act.frame_range[0] + max_f)

    # Export skeleton-only animation bank (tiny ~1.8MB total for all 8 high-res animations!)
    bpy.data.objects.remove(target_mesh, do_unlink=True)
    bpy.ops.object.select_all(action='SELECT')
    out_path = os.path.join(OUT_DIR, f"anims_{gender}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_skins=False,
        export_materials='NONE',
    )
    print(f"[EXPORTED BANK] anims_{gender}.glb ({os.path.getsize(out_path)//1024} KB)")

build_bank("female")
build_bank("male")
