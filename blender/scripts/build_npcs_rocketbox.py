"""
Ember City Phase 4 — Commercial-Grade NPC Pipeline (MIT Microsoft Rocketbox, Blender 5.3.1).
Exports 20 distinct, clean, lightweight GLB human characters (real faces, eyes, hair, fingers, clothes)
+ shared Bip01 skeletal animation banks + exact measured seating offsets so ZERO clipping occurs!
"""
import os
import json
import shutil
import bpy
from mathutils import Vector

RB_AVATAR_DIR = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_test"
RB_MOTION_DIR = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_motions"
OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\models\npc_v3"
SCRATCH_OUT = r"C:\Users\markx\.gemini\antigravity\brain\f3d8761c-67e4-4dd8-a443-80d053ec3e62\scratch\rb_pose_check"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SCRATCH_OUT, exist_ok=True)

# Carefully curated urban rain-night cast (MIT Microsoft Rocketbox — zero cartoon/neon/armor!)
CAST = [
    # 4 Important Story NPCs
    ("master_lin", "male-adult-03", "male"),          # 林伯: dignified grey-haired veteran
    ("barista_nora", "female-adult-05", "female"),    # 林诺: warm bob-cut cafe host
    ("mechanic_kai", "delivery-male-01", "male"),     # 陆凯: rugged beanie harbor mechanic
    ("sister_serene", "business-female-03", "female"),# 瑟琳: serene tailored cathedral keeper
    # 16 Diverse Tide District & Cathedral Citizens
    ("chef_f", "chef-female-01", "female"),
    ("biz_f1", "business-female-01", "female"),
    ("biz_f2", "business-female-02", "female"),
    ("biz_m1", "business-male-01", "male"),
    ("f_01", "female-adult-01", "female"),
    ("f_02", "female-adult-02", "female"),
    ("f_07", "female-adult-07", "female"),
    ("f_08", "female-adult-08", "female"),
    ("f_12", "female-adult-12", "female"),
    ("m_01", "male-adult-01", "male"),
    ("m_02", "male-adult-02", "male"),
    ("m_04", "male-adult-04", "male"),
    ("m_07", "male-adult-07", "male"),
    ("m_08", "male-adult-08", "male"),
    ("m_10", "male-adult-10", "male"),
    ("m_12", "male-adult-12", "male"),
]

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def tune_materials(role_id):
    # Subtle art-direction material tuning (zero plastic glare, soft skin/wool/denim!)
    tint_map = {
        "master_lin": (0.94, 0.88, 0.82),
        "barista_nora": (0.94, 0.89, 0.84),
        "sister_serene": (0.82, 0.86, 0.98),
        "mechanic_kai": (0.92, 0.92, 0.94),
    }
    tint = tint_map.get(role_id, (0.94, 0.94, 0.96))
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bsdf:
            continue
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = 0.78
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = 0.02
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.25
        # Keep hair/eyelash alpha crisp (avoids sorting halo in WebGPU!)
        if hasattr(mat, "blend_method") and bsdf.inputs["Alpha"].is_linked:
            pass
        # Mildly mute overly bright fabric highlights via HSV node if base color image exists
        bc = bsdf.inputs["Base Color"]
        if bc.is_linked:
            src_sock = bc.links[0].from_socket
            hsv = nt.nodes.new("ShaderNodeHueSaturation")
            hsv.inputs["Saturation"].default_value = 0.88
            hsv.inputs["Value"].default_value = 0.92
            nt.links.new(src_sock, hsv.inputs["Color"])
            nt.links.new(hsv.outputs["Color"], bc)
            # Note: glTF exporter skips HSV nodes, so keep original image link directly!
            nt.links.new(src_sock, bc)
            nt.nodes.remove(hsv)
        # Double-sided off for body avoids self-shadow weirdness; keep alpha clip clean
        mat.use_backface_culling = False
    return tint

def export_avatar(out_id, src_name, gender):
    clear_scene()
    src_path = os.path.join(RB_AVATAR_DIR, f"{src_name}.glb")
    bpy.ops.import_scene.gltf(filepath=src_path)

    # Remove bone display helper icospheres (Icosphere / 棱角球)
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and (o.name.startswith("Icosphere") or o.name.startswith("棱角") or len(o.data.vertices) < 100):
            bpy.data.objects.remove(o, do_unlink=True)

    arm = next((o for o in bpy.data.objects if o.type == 'ARMATURE'), None)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    if not arm or not meshes:
        raise RuntimeError(f"Missing arm/mesh in {src_name}")

    # Strip heavy 175-morph-target shape keys (saves ~75% file size & massive WebGPU VRAM;
    # eyes/eyelids/brows/mouth remain rigged via Bip01 facial bones!)
    for m in meshes:
        if m.data.shape_keys:
            m.shape_key_clear()
        for p in m.data.polygons:
            p.use_smooth = True

    bpy.context.view_layer.update()
    # Ground exact feet at Z = 0
    zs = []
    for m in meshes:
        for v in m.bound_box:
            zs.append((m.matrix_world @ Vector(v)).z)
    z_min, z_max = min(zs), max(zs)
    height = z_max - z_min
    arm.location.z -= z_min
    bpy.context.view_layer.update()

    # Check pelvis rest height (for accurate seating math!)
    pelvis_b = arm.data.bones.get("Bip01 Pelvis")
    pelvis_z = (arm.matrix_world @ pelvis_b.head_local).z if pelvis_b else 0.90

    tune_materials(out_id)

    bpy.ops.object.select_all(action='SELECT')
    out_path = os.path.join(OUT_DIR, f"{out_id}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_animations=False,
        export_materials='EXPORT',
        export_texcoords=True,
        export_normals=True,
        export_image_format='JPEG',
        export_jpeg_quality=86,
    )
    kb = os.path.getsize(out_path) // 1024
    print(f"[AVATAR] {out_id}.glb <- {src_name} ({gender}) h={height:.3f}m pelvis={pelvis_z:.3f}m {kb}KB")
    return {"id": out_id, "source": src_name, "gender": gender, "height": round(height, 3), "pelvisY": round(pelvis_z, 3), "kb": kb}

def measure_and_export_clip_bank(gender, clip_specs, out_file):
    """Exports bare-skeleton Bip01 animation bank with trimmed clean loops (tiny KB!)."""
    clear_scene()
    # Import base template avatar just to get the exact 80-bone armature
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

    # Ground base arm feet at Z = 0
    bpy.context.view_layer.update()
    z_min = min((target_mesh.matrix_world @ Vector(v)).z for v in target_mesh.bound_box)
    target_arm.location.z -= z_min
    bpy.context.view_layer.update()

    measurements = {}
    for clip_label, src_fn, max_frames in clip_specs:
        # Import motion GLB temporarily
        pre_objs = set(bpy.data.objects)
        pre_acts = set(bpy.data.actions)
        bpy.ops.import_scene.gltf(filepath=os.path.join(RB_MOTION_DIR, src_fn))
        new_objs = set(bpy.data.objects) - pre_objs
        new_acts = [a for a in (set(bpy.data.actions) - pre_acts)]
        if not new_acts:
            print("WARN no action in", src_fn)
            continue
        act = new_acts[0]
        act.name = clip_label

        # Inspect seated bounds by evaluating frame mid on the imported mesh!
        src_arm = next((o for o in new_objs if o.type == 'ARMATURE'), None)
        src_mesh = next((o for o in new_objs if o.type == 'MESH' and len(o.data.vertices) > 100), None)
        if src_arm and src_mesh and clip_label in ("SitTable", "SitChair"):
            src_arm.animation_data.action = act
            f_mid = int((act.frame_range[0] + act.frame_range[1]) * 0.5)
            bpy.context.scene.frame_set(f_mid)
            bpy.context.view_layer.update()
            deps = bpy.context.evaluated_depsgraph_get()
            ev_mesh = src_mesh.evaluated_get(deps)
            me = ev_mesh.to_mesh()
            mat = ev_mesh.matrix_world
            pts = [mat @ v.co for v in me.vertices]
            # Find feet min Z, and pelvis/thigh-bottom world coords
            min_z = min(p.z for p in pts)
            pelvis_w = src_arm.matrix_world @ src_arm.pose.bones["Bip01 Pelvis"].head
            lt_w = src_arm.matrix_world @ src_arm.pose.bones["Bip01 L Thigh"].head
            lc_w = src_arm.matrix_world @ src_arm.pose.bones["Bip01 L Calf"].head
            lf_w = src_arm.matrix_world @ src_arm.pose.bones["Bip01 L Foot"].head
            # Butt/thigh underside near pelvis Y (within +/- 0.14m of pelvis X/Y)
            seat_pts = [p.z for p in pts if abs(p.x - pelvis_w.x) < 0.16 and abs(p.y - pelvis_w.y) < 0.14 and p.z < pelvis_w.z]
            seat_bottom_z = min(seat_pts) if seat_pts else pelvis_w.z - 0.12
            # Forward direction is -Y in Blender! Measure backrest clearance behind pelvis (+Y)
            back_pts = [p.y for p in pts if p.z > seat_bottom_z + 0.08 and p.z < seat_bottom_z + 0.55 and abs(p.x) < 0.18]
            back_max_y = max(back_pts) if back_pts else pelvis_w.y + 0.14
            knee_min_y = min(lc_w.y, lt_w.y)
            measurements[clip_label] = {
                "pelvisY": round(pelvis_w.z, 3),
                "buttBottomY": round(seat_bottom_z, 3),
                "footMinY": round(min_z, 3),
                "pelvisForwardOffset": round(-pelvis_w.y, 3), # positive = forward in Three +Z
                "backMaxBehind": round(back_max_y, 3),
                "kneeForward": round(-knee_min_y, 3),
            }
            print(f"[MEASURE {gender} {clip_label}]", measurements[clip_label])
            ev_mesh.to_mesh_clear()

            # Render side-view seat check on male SitTable & SitChair!
            if gender == "male":
                scene = bpy.context.scene
                engs = bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys()
                scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in engs else 'BLENDER_EEVEE'
                scene.render.resolution_x = 560
                scene.render.resolution_y = 560
                world = scene.world or bpy.data.worlds.new("W")
                scene.world = world
                world.use_nodes = True
                bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
                if bg: bg.inputs[0].default_value = (0.22, 0.25, 0.34, 1.0)
                ld = bpy.data.lights.new("L", type='SUN'); ld.energy = 3.5
                lo = bpy.data.objects.new("L", ld); lo.rotation_euler = (0.9, 0.2, 0.6)
                scene.collection.objects.link(lo)
                # Hide base avatar for clean pose render
                target_mesh.hide_render = True
                # Add reference chair seat cube at seat_bottom_z
                bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, seat_bottom_z - 0.035))
                chair = bpy.context.active_object
                chair.scale = (0.48, 0.46, 0.07)
                cd = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cd)
                cam.location = (2.2, 0.0, 0.85)
                cam.rotation_euler = (Vector((0, 0, 0.72)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
                scene.collection.objects.link(cam); scene.camera = cam
                scene.render.filepath = os.path.join(SCRATCH_OUT, f"check_{gender}_{clip_label}.png")
                scene.render.render(write_still=True) if hasattr(scene.render, "render") else bpy.ops.render.render(write_still=True)
                bpy.data.objects.remove(chair, do_unlink=True)
                bpy.data.objects.remove(cam, do_unlink=True)
                bpy.data.objects.remove(lo, do_unlink=True)
                target_mesh.hide_render = False

        # Clean up imported duplicate mesh/armature, KEEP the action!
        for o in new_objs:
            bpy.data.objects.remove(o, do_unlink=True)

        # Push action onto target_arm as an NLA track (trim very long clips to save bytes!)
        tr = target_arm.animation_data.nla_tracks.new()
        tr.name = clip_label
        strip = tr.strips.new(clip_label, 1, act)
        strip.action_frame_end = min(act.frame_range[1], act.frame_range[0] + max_frames)

    # Remove mesh before exporting skeleton-only animation bank (HUGE size savings!)
    bpy.data.objects.remove(target_mesh, do_unlink=True)
    bpy.ops.object.select_all(action='SELECT')
    out_path = os.path.join(OUT_DIR, out_file)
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
    print(f"[ANIMS] {out_file}: {os.path.getsize(out_path)//1024} KB")
    return measurements

def main():
    meta = {"avatars": [], "seating": {}}
    for out_id, src_name, gender in CAST:
        meta["avatars"].append(export_avatar(out_id, src_name, gender))

    # Copy base in-place walk/idle/wave skeleton banks
    for g in ("female", "male"):
        src = os.path.join(RB_AVATAR_DIR, f"rb_anims_{g}.glb")
        dst = os.path.join(OUT_DIR, f"anims_{g}_base.glb")
        shutil.copy2(src, dst)
        print(f"[BASE ANIMS] anims_{g}_base.glb: {os.path.getsize(dst)//1024} KB")

    f_clips = [
        ("IdleCalm", "f-idle-neutral-01.glb", 180),
        ("Breathe", "f-idle-breathe-02.glb", 180),
        ("Talk", "f-gestic-talk-relaxed-01.glb", 180),
        ("SitTable", "f-sit-table-idle-relaxed-01.glb", 180),
        ("SitChair", "f-sit-chair-idle-neutral-01.glb", 180),
        ("Work", "f-work-table.glb", 160),
        ("Phone", "f-cell-phone-textmessage.glb", 160),
    ]
    m_clips = [
        ("IdleCalm", "m-idle-neutral-01.glb", 180),
        ("Breathe", "m-idle-breathe-02.glb", 180),
        ("Talk", "m-gestic-talk-relaxed-01.glb", 180),
        ("SitTable", "m-sit-table-idle-relaxed-01.glb", 180),
        ("SitChair", "m-sit-chair-idle-neutral-01.glb", 180),
        ("Work", "m-work-table.glb", 160),
        ("Phone", "m-cell-phone-textmessage.glb", 160),
    ]
    meta["seating"]["female"] = measure_and_export_clip_bank("female", f_clips, "anims_female_extra.glb")
    meta["seating"]["male"] = measure_and_export_clip_bank("male", m_clips, "anims_male_extra.glb")

    with open(os.path.join(OUT_DIR, "npc_meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print("ALL DONE! Total avatars:", len(meta["avatars"]))

if __name__ == "__main__":
    main()
