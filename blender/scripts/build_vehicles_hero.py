"""
Ember City Phase 3 Overhaul — Hero Futuristic Stylized Vehicles (Blender 5.3.1).
Direct homage to User Reference Image 5:
  Sleek angular-yet-aerodynamic concept coupes, fastback sedans, urban delivery shuttles,
  and compact street hatches with:
    - Sculpted lofted wedge silhouettes & flared wheel arches (ZERO boxy Minecraft cars!)
    - Dark wraparound tinted glass canopies with crisp chamfered ribs
    - Bright razor-thin LED blade headlights & segmented amber/rose taillight bars
    - Matte gunmetal lower aero diffusers, side intakes, rear louvers & wing mirrors
    - Yellow/amber/cyan concept trim accents
    - Separate multi-spoke alloy wheels (`Wheel_FL/FR/RL/RR`) for smooth runtime rotation!

Coordinate Convention (matching DistrictTraffic.ts!):
  Blender -Y = Three.js +Z (VEHICLE FRONT!)
  Blender +Z = Three.js +Y (UP)
Exports: public/models/vehicles/<name>.glb
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\models\vehicles"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)


def mat_pbr(name, rgb, rough=0.30, metal=0.55, emit=None, emit_s=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit and emit_s > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_s
    return m


def add_lofted_part(name, sections, mat, col, smooth=True, cap=True, bevel_amt=0.0):
    """Creates a symmetric sleek lofted body from cross-section vertex loops (ordered CCW looking +Y)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in sec] for sec in sections]
    n = len(rings[0])
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n):
            kn = (k + 1) % n
            bm.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel_amt > 0:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0.0) > 0.35],
                        offset=bevel_amt, segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def add_box(name, center, size, mat, col, rot=(0, 0, 0), bevel=0.015, smooth=False):
    bm = bmesh.new()
    m = Matrix.Translation(Vector(center)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.28),
                        segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def build_spoked_wheel(name, pos, radius, width, m_tire, m_rim, m_accent, col):
    """Low-profile tire + recessed deep dish rim + 6 sleek concept spokes + hub accent."""
    bm_t = bmesh.new()
    bm_r = bmesh.new()
    # Tire torus-like bevelled cylinder along X axis
    segs = 22
    hw = width * 0.5
    r_in = radius * 0.68
    prof = [
        (-hw, r_in), (-hw, radius * 0.90), (-hw * 0.78, radius),
        (hw * 0.78, radius), (hw, radius * 0.90), (hw, r_in),
    ]
    rings = []
    for i in range(segs):
        a = (i / segs) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm_t.verts.new((px, ca * pr, sa * pr)) for (px, pr) in prof])
    np = len(prof)
    for i in range(segs):
        r0, r1 = rings[i], rings[(i + 1) % segs]
        for k in range(np):
            kn = (k + 1) % np
            bm_t.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
    bmesh.ops.recalc_face_normals(bm_t, faces=list(bm_t.faces))
    mt = bpy.data.meshes.new(name + "_Tire")
    bm_t.to_mesh(mt)
    bm_t.free()
    for p in mt.polygons:
        p.use_smooth = True

    # Spoked metallic rim facing outward (+X or -X)
    out_x = 1.0 if pos[0] >= 0 else -1.0
    m_hub = Matrix.Translation((out_x * width * 0.28, 0, 0)) @ Euler((0, math.pi * 0.5, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_r, cap_ends=True, cap_tris=False, segments=12, radius1=radius * 0.22, radius2=radius * 0.18, depth=0.06, matrix=m_hub)
    # Outer rim barrel ring
    rim_rings = []
    for i in range(18):
        a = (i / 18) * math.tau
        ca, sa = math.cos(a), math.sin(a)
        rim_rings.append([
            bm_r.verts.new((out_x * hw * 0.88, ca * radius * 0.69, sa * radius * 0.69)),
            bm_r.verts.new((out_x * hw * 0.88, ca * radius * 0.60, sa * radius * 0.60)),
            bm_r.verts.new((out_x * hw * 0.32, ca * radius * 0.60, sa * radius * 0.60)),
        ])
    for i in range(18):
        r0, r1 = rim_rings[i], rim_rings[(i + 1) % 18]
        bm_r.faces.new([r0[0], r0[1], r1[1], r1[0]])
        bm_r.faces.new([r0[1], r0[2], r1[2], r1[1]])
    # 6 angled concept spokes!
    for s in range(6):
        ang = (s / 6.0) * math.tau
        sp_m = (
            Matrix.Translation((out_x * hw * 0.58, math.cos(ang) * radius * 0.40, math.sin(ang) * radius * 0.40))
            @ Euler((ang, 0, 0), 'XYZ').to_matrix().to_4x4()
            @ Matrix.Diagonal((0.045, radius * 0.50, 0.055, 1.0))
        )
        bmesh.ops.create_cube(bm_r, size=1.0, matrix=sp_m)
    bmesh.ops.recalc_face_normals(bm_r, faces=list(bm_r.faces))
    mr = bpy.data.meshes.new(name + "_Rim")
    bm_r.to_mesh(mr)
    bm_r.free()

    # Combine under an empty parent centered cleanly at wheel hub!
    parent = bpy.data.objects.new(name, None)
    parent.location = pos
    col.objects.link(parent)
    ot = bpy.data.objects.new(name + "_TireObj", mt)
    ot.data.materials.append(m_tire)
    ot.parent = parent
    col.objects.link(ot)
    orim = bpy.data.objects.new(name + "_RimObj", mr)
    orim.data.materials.append(m_rim)
    orim.parent = parent
    col.objects.link(orim)
    # Subtle brake caliper / accent glow ring disc on outer rim
    bm_c = bmesh.new()
    mc = Matrix.Translation((out_x * hw * 0.12, 0, 0)) @ Euler((0, math.pi * 0.5, 0), 'XYZ').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm_c, cap_ends=True, segments=12, radius1=radius * 0.42, radius2=radius * 0.42, depth=0.04, matrix=mc)
    mcal = bpy.data.meshes.new(name + "_Disc")
    bm_c.to_mesh(mcal)
    bm_c.free()
    oc = bpy.data.objects.new(name + "_DiscObj", mcal)
    oc.data.materials.append(m_accent)
    oc.parent = parent
    col.objects.link(oc)
    return parent


def sec_profile(y, hw_low, hw_mid, hw_top, z_low, z_mid, z_top):
    """8-point sculpted aerodynamic hull cross-section (CCW)."""
    return [
        (-hw_low, y, z_low),
        (hw_low, y, z_low),
        (hw_mid, y, z_mid),
        (hw_top, y, z_top),
        (-hw_top, y, z_top),
        (-hw_mid, y, z_mid),
    ]


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_materials='EXPORT',
    )
    print(f"[VEH EXPORT] {filename} ({os.path.getsize(path) // 1024} KB)")


def build_wedge_coupe(filename="car_wedge_coupe.glb", paint=(0.74, 0.76, 0.80), accent=(0.94, 0.76, 0.14)):
    """Exact homage to Ref 5 foreground silver/yellow concept cyber hyper-coupe!"""
    clear_scene()
    col = bpy.context.scene.collection
    m_body = mat_pbr("Car_Body", paint, rough=0.22, metal=0.68)
    m_trim = mat_pbr("Car_Trim", (0.09, 0.11, 0.14), rough=0.52, metal=0.35)
    m_glass = mat_pbr("Car_Glass", (0.04, 0.06, 0.11), rough=0.06, metal=0.62)
    m_rim = mat_pbr("Car_Rim", (0.58, 0.62, 0.68), rough=0.24, metal=0.88)
    m_tire = mat_pbr("Car_Tire", (0.07, 0.08, 0.10), rough=0.84, metal=0.05)
    m_accent = mat_pbr("Car_Accent", accent, rough=0.32, metal=0.40)
    m_head = mat_pbr("Car_Head", (0.98, 0.96, 0.88), rough=0.1, emit=(0.96, 0.96, 1.0), emit_s=4.5)
    m_tail = mat_pbr("Car_Tail", (1.0, 0.34, 0.18), rough=0.1, emit=(1.0, 0.38, 0.12), emit_s=4.2)

    # Front = -Y (-2.26), Rear = +Y (+2.24)
    hull_secs = [
        sec_profile(-2.26, 0.70, 0.86, 0.56, 0.16, 0.36, 0.48),  # razor front splitter nose
        sec_profile(-1.82, 0.90, 0.98, 0.78, 0.16, 0.50, 0.66),  # flared front fender peak
        sec_profile(-1.12, 0.92, 0.99, 0.84, 0.16, 0.54, 0.76),  # cowl / A-pillar base
        sec_profile(-0.15, 0.88, 0.94, 0.80, 0.17, 0.54, 0.78),  # pinched aerodynamic waist
        sec_profile(0.95, 0.95, 1.04, 0.86, 0.17, 0.60, 0.92),   # wide muscular rear haunch!
        sec_profile(1.88, 0.92, 0.98, 0.78, 0.22, 0.66, 0.96),   # sculpted rear deck
        sec_profile(2.24, 0.76, 0.84, 0.68, 0.30, 0.64, 0.86),   # Kamm tail diffuser
    ]
    add_lofted_part("Hull", hull_secs, m_body, col, smooth=False, bevel_amt=0.025)

    # Dark wraparound fighter-jet glass canopy sweeping smoothly down nose-to-deck!
    canopy_secs = [
        sec_profile(-1.26, 0.60, 0.66, 0.46, 0.72, 0.78, 0.84),
        sec_profile(-0.52, 0.72, 0.74, 0.54, 0.76, 0.98, 1.13),
        sec_profile(0.32, 0.70, 0.72, 0.52, 0.78, 1.01, 1.15),
        sec_profile(1.18, 0.60, 0.62, 0.40, 0.88, 0.98, 1.04),
    ]
    add_lofted_part("Canopy", canopy_secs, m_glass, col, smooth=True, bevel_amt=0.02)

    # Lower matte gunmetal side skirts + front splitter lip + rear diffuser + side intake blades!
    add_box("Splitter", (0, -2.14, 0.15), (1.72, 0.44, 0.05), m_trim, col, bevel=0.01)
    add_box("Diffuser", (0, 2.08, 0.26), (1.56, 0.42, 0.20), m_trim, col, bevel=0.015)
    for sx in (-1, 1):
        add_box(f"Skirt_{sx}", (sx * 0.91, -0.05, 0.24), (0.14, 2.08, 0.20), m_trim, col, bevel=0.015)
        add_box(f"Intake_{sx}", (sx * 0.95, 0.42, 0.52), (0.10, 0.84, 0.24), m_trim, col, rot=(0, 0, -sx * 0.12))
        add_box(f"Mirror_{sx}", (sx * 0.96, -0.78, 0.84), (0.24, 0.12, 0.06), m_trim, col, rot=(0, 0, sx * 0.2))
        # Crisp bright concept aero winglet & yellow accent stripe along rear louvers (Ref 5!)
        add_box(f"AccentRear_{sx}", (sx * 0.34, 1.48, 0.99), (0.12, 0.88, 0.04), m_accent, col, rot=(0.04, 0, 0))
        add_box(f"FrontBlade_{sx}", (sx * 0.72, -2.26, 0.16), (0.34, 0.08, 0.03), m_accent, col)

    # Rear black cooling louvers between yellow stripes
    for ly in (1.18, 1.38, 1.58, 1.78):
        add_box(f"Louver_{ly}", (0, ly, 0.96), (0.54, 0.10, 0.04), m_trim, col, rot=(-0.22, 0, 0))
    # Rear spoiler wing on sculpted struts
    add_box("Wing", (0, 2.12, 1.08), (1.76, 0.28, 0.05), m_trim, col, rot=(-0.10, 0, 0), bevel=0.012)
    for sx in (-0.48, 0.48):
        add_box(f"WingStrut_{sx}", (sx, 2.04, 0.94), (0.06, 0.18, 0.26), m_trim, col)

    # Signature razor-thin angular LED blade headlights + dark lower intake + segmented taillight bar!
    for sx in (-1, 1):
        add_box(f"HeadBlade_{sx}", (sx * 0.56, -2.26, 0.46), (0.48, 0.12, 0.045), m_head, col, rot=(0.06, sx * -0.14, sx * 0.22), bevel=0.006)
        add_box(f"HeadDRL_{sx}", (sx * 0.26, -2.31, 0.42), (0.34, 0.10, 0.035), m_head, col, rot=(0.06, 0, sx * 0.08), bevel=0.005)
        add_box(f"NoseVent_{sx}", (sx * 0.54, -2.23, 0.28), (0.44, 0.18, 0.14), m_trim, col, rot=(0, 0, sx * 0.18), bevel=0.01)
    for bx in (-0.64, -0.44, -0.24, 0.24, 0.44, 0.64):
        add_box(f"TailSeg_{bx}", (bx, 2.27, 0.66), (0.14, 0.08, 0.08), m_tail, col, bevel=0.006)

    # 4 Deep-Dish Concept Spoked Wheels
    for wn, wx, wy in [("Wheel_FL", -0.92, -1.36), ("Wheel_FR", 0.92, -1.36), ("Wheel_RL", -0.95, 1.32), ("Wheel_RR", 0.95, 1.32)]:
        build_spoked_wheel(wn, (wx, wy, 0.34), 0.34, 0.26, m_tire, m_rim, m_accent, col)

    export_glb(filename)


def build_aero_sedan(filename="car_aero_sedan.glb", paint=(0.14, 0.20, 0.30), accent=(0.30, 0.86, 0.84)):
    """Sleek near-future electric fastback sedan (clean sculpted arches, full-width light bars!)."""
    clear_scene()
    col = bpy.context.scene.collection
    m_body = mat_pbr("Car_Body", paint, rough=0.20, metal=0.64)
    m_trim = mat_pbr("Car_Trim", (0.09, 0.11, 0.15), rough=0.50, metal=0.38)
    m_glass = mat_pbr("Car_Glass", (0.04, 0.07, 0.13), rough=0.06, metal=0.60)
    m_rim = mat_pbr("Car_Rim", (0.64, 0.68, 0.74), rough=0.24, metal=0.88)
    m_tire = mat_pbr("Car_Tire", (0.08, 0.08, 0.10), rough=0.84, metal=0.05)
    m_accent = mat_pbr("Car_Accent", accent, rough=0.28, metal=0.35, emit=accent, emit_s=1.2)
    m_head = mat_pbr("Car_Head", (1.0, 0.94, 0.82), rough=0.1, emit=(1.0, 0.92, 0.74), emit_s=4.2)
    m_tail = mat_pbr("Car_Tail", (1.0, 0.28, 0.36), rough=0.1, emit=(1.0, 0.24, 0.32), emit_s=4.0)

    hull_secs = [
        sec_profile(-2.30, 0.68, 0.82, 0.60, 0.20, 0.44, 0.58),
        sec_profile(-1.85, 0.88, 0.94, 0.80, 0.18, 0.56, 0.74),
        sec_profile(-1.05, 0.90, 0.95, 0.84, 0.18, 0.60, 0.84),
        sec_profile(0.10, 0.88, 0.94, 0.84, 0.18, 0.62, 0.88),
        sec_profile(1.20, 0.90, 0.95, 0.82, 0.19, 0.64, 0.92),
        sec_profile(1.98, 0.86, 0.90, 0.76, 0.24, 0.66, 0.90),
        sec_profile(2.30, 0.74, 0.80, 0.68, 0.28, 0.64, 0.80),
    ]
    add_lofted_part("Hull", hull_secs, m_body, col, smooth=True, bevel_amt=0.03)

    # Fastback glass greenhouse
    canopy_secs = [
        sec_profile(-1.22, 0.66, 0.70, 0.54, 0.82, 0.90, 0.92),
        sec_profile(-0.46, 0.74, 0.74, 0.58, 0.84, 1.18, 1.34),
        sec_profile(0.56, 0.74, 0.74, 0.56, 0.86, 1.18, 1.34),
        sec_profile(1.48, 0.66, 0.66, 0.48, 0.90, 1.02, 1.06),
    ]
    add_lofted_part("Canopy", canopy_secs, m_glass, col, smooth=True, bevel_amt=0.025)
    # Brushed roof spine arc blended flush + dark front grille intake + continuous LED light bars
    add_box("RoofCap", (0, 0.06, 1.32), (1.02, 1.04, 0.035), m_body, col, bevel=0.015)
    add_box("Splitter", (0, -2.24, 0.20), (1.60, 0.28, 0.07), m_trim, col)
    add_box("FrontGrille", (0, -2.28, 0.36), (1.28, 0.12, 0.16), m_trim, col, bevel=0.01)
    add_box("Diffuser", (0, 2.24, 0.28), (1.56, 0.26, 0.18), m_trim, col)
    for sx in (-1, 1):
        add_box(f"Skirt_{sx}", (sx * 0.88, 0.0, 0.24), (0.12, 2.15, 0.16), m_trim, col)
        add_box(f"SideLight_{sx}", (sx * 0.93, 0.0, 0.30), (0.04, 1.42, 0.03), m_accent, col)
        add_box(f"Mirror_{sx}", (sx * 0.95, -0.78, 0.92), (0.22, 0.12, 0.06), m_body, col)
    add_box("HeadBar", (0, -2.32, 0.58), (1.38, 0.09, 0.055), m_head, col, bevel=0.008)
    add_box("TailBar", (0, 2.32, 0.72), (1.46, 0.09, 0.065), m_tail, col, bevel=0.008)
    for wn, wx, wy in [("Wheel_FL", -0.88, -1.42), ("Wheel_FR", 0.88, -1.42), ("Wheel_RL", -0.88, 1.38), ("Wheel_RR", 0.88, 1.38)]:
        build_spoked_wheel(wn, (wx, wy, 0.34), 0.34, 0.24, m_tire, m_rim, m_accent, col)

    export_glb(filename)


def build_delivery_shuttle(filename="car_delivery_shuttle.glb", paint=(0.76, 0.74, 0.68), lower=(0.24, 0.42, 0.44)):
    """Stylish chamfered East-Asian near-future urban electric shuttle / kei van!"""
    clear_scene()
    col = bpy.context.scene.collection
    m_body = mat_pbr("Car_Body", paint, rough=0.34, metal=0.22)
    m_lower = mat_pbr("Car_Lower", lower, rough=0.36, metal=0.34)
    m_trim = mat_pbr("Car_Trim", (0.11, 0.13, 0.17), rough=0.58, metal=0.32)
    m_glass = mat_pbr("Car_Glass", (0.04, 0.07, 0.12), rough=0.08, metal=0.58)
    m_rim = mat_pbr("Car_Rim", (0.64, 0.68, 0.72), rough=0.28, metal=0.82)
    m_tire = mat_pbr("Car_Tire", (0.08, 0.08, 0.10), rough=0.84, metal=0.05)
    m_amber = mat_pbr("Car_Accent", (0.98, 0.68, 0.22), rough=0.2, emit=(0.98, 0.64, 0.18), emit_s=2.6)
    m_head = mat_pbr("Car_Head", (1.0, 0.92, 0.76), rough=0.1, emit=(1.0, 0.90, 0.72), emit_s=4.0)
    m_tail = mat_pbr("Car_Tail", (1.0, 0.30, 0.30), rough=0.1, emit=(1.0, 0.26, 0.26), emit_s=3.8)

    # Lower two-tone aero pod skirt
    bot_secs = [
        sec_profile(-1.92, 0.76, 0.86, 0.84, 0.24, 0.56, 0.92),
        sec_profile(-1.42, 0.86, 0.92, 0.90, 0.22, 0.58, 0.96),
        sec_profile(1.42, 0.86, 0.92, 0.90, 0.22, 0.58, 0.96),
        sec_profile(1.92, 0.76, 0.86, 0.84, 0.26, 0.58, 0.92),
    ]
    add_lofted_part("HullLower", bot_secs, m_lower, col, smooth=True, bevel_amt=0.04)

    # Sculpted chamfered ivory passenger cabin crown
    top_secs = [
        sec_profile(-1.72, 0.80, 0.72, 0.66, 0.94, 1.48, 1.72),
        sec_profile(-1.05, 0.88, 0.82, 0.74, 0.94, 1.62, 1.84),
        sec_profile(1.45, 0.88, 0.82, 0.74, 0.94, 1.62, 1.84),
        sec_profile(1.88, 0.80, 0.74, 0.68, 0.92, 1.48, 1.72),
    ]
    add_lofted_part("HullUpper", top_secs, m_body, col, smooth=True, bevel_amt=0.04)

    # Panoramic taller tinted windshield + side glass + pillars + flush roof pod + grille
    add_box("GlassFront", (0, -1.66, 1.34), (1.54, 0.26, 0.58), m_glass, col, rot=(-0.22, 0, 0), bevel=0.03, smooth=True)
    add_box("GlassSide", (0, 0.08, 1.34), (1.76, 2.86, 0.48), m_glass, col, bevel=0.02)
    add_box("GlassRear", (0, 1.84, 1.34), (1.44, 0.16, 0.50), m_glass, col, bevel=0.02)
    for py in (-0.82, 0.36):
        add_box(f"Pillar_{py}", (0, py, 1.34), (1.79, 0.12, 0.50), m_lower, col)
    add_box("FrontGrille", (0, -1.94, 0.50), (1.16, 0.12, 0.18), m_trim, col, bevel=0.01)
    add_box("RoofPod", (0, 0.22, 1.85), (1.12, 1.80, 0.07), m_trim, col, bevel=0.02)
    add_box("RoofAmber", (0, -0.70, 1.86), (0.86, 0.09, 0.05), m_amber, col)
    add_box("HeadBar", (0, -1.95, 0.72), (1.40, 0.08, 0.07), m_head, col, bevel=0.01)
    add_box("TailBar", (0, 1.95, 0.74), (1.44, 0.08, 0.08), m_tail, col, bevel=0.01)
    add_box("BumpF", (0, -1.95, 0.36), (1.66, 0.12, 0.14), m_trim, col, bevel=0.02)
    add_box("BumpR", (0, 1.95, 0.36), (1.66, 0.12, 0.14), m_trim, col, bevel=0.02)
    for wn, wx, wy in [("Wheel_FL", -0.84, -1.16), ("Wheel_FR", 0.84, -1.16), ("Wheel_RL", -0.84, 1.16), ("Wheel_RR", 0.84, 1.16)]:
        build_spoked_wheel(wn, (wx, wy, 0.33), 0.33, 0.23, m_tire, m_rim, m_amber, col)

    export_glb(filename)


if __name__ == "__main__":
    build_wedge_coupe("car_wedge_silver.glb", (0.76, 0.78, 0.82), (0.96, 0.78, 0.14))
    build_wedge_coupe("car_wedge_copper.glb", (0.48, 0.20, 0.18), (0.96, 0.64, 0.22))
    build_aero_sedan("car_aero_indigo.glb", (0.14, 0.21, 0.34), (0.30, 0.86, 0.84))
    build_delivery_shuttle("car_shuttle_ivory.glb", (0.78, 0.75, 0.68), (0.24, 0.42, 0.44))
    print("ALL HERO VEHICLES BUILT.")
