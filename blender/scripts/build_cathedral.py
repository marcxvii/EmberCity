"""Build Monumental Gothic Cathedral Distant Landmark Silhouette in Blender 5.3."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_BLEND = r"E:\01_游戏娱乐\Three\ember-city\blender\ember_city_cathedral.blend"
OUT_GLB = r"E:\01_游戏娱乐\Three\ember-city\public\models\gothic_cathedral.glb"
os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    bpy.context.scene.unit_settings.system = 'METRIC'

def make_mat(name, color, roughness=0.75, metallic=0.0, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf is None:
        nt.nodes.clear()
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

def add_box(name, center, size, mat, col, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj

def add_cone_spire(name, center_base, r_bot, r_top, height, mat, col, segs=8, rot_z=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r_bot, radius2=r_top, depth=height
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector((center_base[0], center_base[1], center_base[2] + height * 0.5))
    obj.rotation_euler = (0, 0, rot_z)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj

def add_beam(name, p0, p1, w, d, mat, col):
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    length = diff.length
    mid = (v0 + v1) * 0.5
    obj = add_box(name, mid, (w, d, length), mat, col)
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = quat
    return obj

def add_pitched_roof(name, center_y, length_y, width_x, z_base, peak_h, mat, col):
    hw = width_x * 0.5
    hl = length_y * 0.5
    bm = bmesh.new()
    verts = [
        bm.verts.new((-hw, center_y - hl, z_base)),
        bm.verts.new((hw, center_y - hl, z_base)),
        bm.verts.new((0, center_y - hl, z_base + peak_h)),
        bm.verts.new((-hw, center_y + hl, z_base)),
        bm.verts.new((hw, center_y + hl, z_base)),
        bm.verts.new((0, center_y + hl, z_base + peak_h)),
    ]
    bm.faces.new([verts[0], verts[2], verts[1]])
    bm.faces.new([verts[3], verts[4], verts[5]])
    bm.faces.new([verts[0], verts[3], verts[5], verts[2]])
    bm.faces.new([verts[1], verts[2], verts[5], verts[4]])
    bm.faces.new([verts[0], verts[1], verts[4], verts[3]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj

def build():
    clear_scene()
    col = bpy.data.collections.new("Cathedral")
    bpy.context.scene.collection.children.link(col)

    m_stone = make_mat("Cathedral_Stone", (0.09, 0.13, 0.22), roughness=0.82)
    m_trim = make_mat("Cathedral_Trim", (0.14, 0.20, 0.32), roughness=0.72)
    m_rose = make_mat("Cathedral_RoseGlow", (1.0, 0.78, 0.45), roughness=0.25, emission=(1.0, 0.74, 0.40), emission_strength=6.5)
    m_lancet = make_mat("Cathedral_LancetGlow", (0.98, 0.76, 0.48), roughness=0.30, emission=(0.95, 0.72, 0.42), emission_strength=3.8)
    m_beacon = make_mat("Cathedral_CrownGlow", (0.68, 0.84, 1.0), roughness=0.2, emission=(0.68, 0.84, 1.0), emission_strength=5.5)

    # Facade faces -Y in Blender (which becomes +Z in Three.js, directly facing the apartment!)
    # Grand terraced plinth pedestal rising out of the misty lower city
    add_box("Cath_BasePlinth", (0, 26, 12), (96, 128, 24), m_stone, col)
    add_box("Cath_BaseSteps", (0, -34, 14), (62, 18, 28), m_trim, col)

    # Main Nave & Side Aisles
    add_box("Cath_Nave", (0, 22, 46), (28, 108, 48), m_stone, col)
    add_pitched_roof("Cath_NaveRoof", 22, 106, 29, 70, 20, m_trim, col)
    # Side aisles
    for sx in (-20, 20):
        add_box(f"Cath_Aisle_{sx}", (sx, 22, 34), (16, 102, 26), m_stone, col)
        add_box(f"Cath_AisleRoof_{sx}", (sx, 22, 48), (17, 102, 4), m_trim, col)

    # Grand Transept crossing arms
    add_box("Cath_Transept", (0, 32, 48), (82, 24, 52), m_stone, col)
    for sx in (-41, 41):
        add_cone_spire(f"Cath_TransPinnacle_{sx}", (sx, 32, 74), 4.0, 0.25, 22, m_trim, col, segs=6)

    # Central soaring Crossing Spire (Flèche)
    add_cone_spire("Cath_CrossingBase", (0, 32, 74), 8.2, 5.2, 22, m_trim, col, segs=8)
    add_cone_spire("Cath_CrossingSpire", (0, 32, 96), 4.8, 0.25, 48, m_trim, col, segs=8)
    add_cone_spire("Cath_CrossingFinial", (0, 32, 144), 0.7, 0.08, 10, m_beacon, col, segs=6)

    # Flying Buttresses + Pinnacles flanking nave (8 bays each side!)
    for i in range(7):
        by = -14 + i * 13.5
        for side in (-1, 1):
            # Outer pier
            add_box(f"Cath_Pier_{side}_{i}", (side * 31, by, 40), (4.2, 4.2, 38), m_trim, col)
            add_cone_spire(f"Cath_Pinnacle_{side}_{i}", (side * 31, by, 59), 2.2, 0.18, 15, m_trim, col, segs=6)
            # Upper & lower flying buttress struts
            add_beam(f"Cath_FlyHi_{side}_{i}", (side * 30, by, 55), (side * 14, by, 68), 2.1, 2.2, m_trim, col)
            add_beam(f"Cath_FlyLo_{side}_{i}", (side * 30, by, 42), (side * 14, by, 52), 2.1, 2.2, m_trim, col)
            # Subtle glowing stained-glass lancet slit between buttresses
            if i < 6:
                add_box(f"Cath_Lancet_{side}_{i}", (side * 14.3, by + 6.75, 58), (0.8, 2.8, 13.0), m_lancet, col)

    # ===== WEST FACADE (Hero Silhouette facing apartment!) =====
    fy = -28
    # Central facade bridge & pointed gable
    add_box("Cath_Facade_Center", (0, fy, 46), (26, 12, 48), m_stone, col)
    # Gallery of Kings horizontal cornice bands
    for cz in (42, 62, 74):
        add_box(f"Cath_Cornice_{cz}", (0, fy - 4.5, cz), (60, 4.5, 3.0), m_trim, col)

    # Giant Glowing Rose Window with Radial Stone Tracery!
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=32, radius1=8.6, radius2=8.6, depth=1.6)
    mesh = bpy.data.meshes.new("Cath_RoseWindowGlow")
    bm.to_mesh(mesh)
    bm.free()
    rose = bpy.data.objects.new("Cath_RoseWindowGlow", mesh)
    rose.location = (0, fy - 6.1, 52.5)
    rose.rotation_euler = (math.pi / 2, 0, 0)
    rose.data.materials.append(m_rose)
    col.objects.link(rose)
    # Stone outer ring + radial spokes creating iconic Gothic lacework silhouette
    for k in range(12):
        a = (k / 12.0) * math.tau
        p0 = (0, fy - 6.95, 52.5)
        p1 = (math.cos(a) * 8.6, fy - 6.95, 52.5 + math.sin(a) * 8.6)
        add_beam(f"Cath_RoseSpoke_{k}", p0, p1, 0.55, 0.65, m_stone, col)
    # Concentric tracery rims (outer + inner Gothic wheel!)
    for k in range(24):
        a0 = (k / 24.0) * math.tau
        a1 = ((k + 1) / 24.0) * math.tau
        add_beam(f"Cath_RoseRim_{k}", (math.cos(a0)*8.8, fy - 7.0, 52.5 + math.sin(a0)*8.8), (math.cos(a1)*8.8, fy - 7.0, 52.5 + math.sin(a1)*8.8), 1.45, 1.45, m_stone, col)
        add_beam(f"Cath_RoseInnerRim_{k}", (math.cos(a0)*4.6, fy - 6.98, 52.5 + math.sin(a0)*4.6), (math.cos(a1)*4.6, fy - 6.98, 52.5 + math.sin(a1)*4.6), 0.55, 0.65, m_stone, col)

    # Triple recessed Gothic portals glowing softly warm inside
    for px, pw, ph in [(-16, 6.2, 14), (0, 8.8, 18), (16, 6.2, 14)]:
        add_box(f"Cath_PortalFrame_{px}", (px, fy - 6.4, 24 + ph * 0.5), (pw + 2.4, 3.0, ph + 2.0), m_trim, col)
        add_box(f"Cath_PortalGlow_{px}", (px, fy - 6.9, 24 + ph * 0.45), (pw * 0.72, 0.8, ph * 0.82), m_lancet, col)

    # Central facade pointed gable above rose window
    add_cone_spire("Cath_CenterGable", (0, fy - 2.0, 72), 11.5, 0.4, 18, m_trim, col, segs=4, rot_z=math.pi/4)

    # TWIN SOARING WEST BELL TOWERS & OPENWORK GOTHIC SPIRES (Reaching Z = 152m!)
    for side in (-1, 1):
        tx = side * 21.5
        # Lower solid tower shaft
        add_box(f"Cath_TowerLow_{side}", (tx, fy + 2, 54), (16.5, 18.0, 62), m_stone, col)
        # Corner stepped buttress turrets
        for cx_o in (-8.4, 8.4):
            for cy_o in (-8.8, 8.8):
                add_box(f"Cath_Turret_{side}_{cx_o}_{cy_o}", (tx + cx_o, fy + 2 + cy_o, 62), (3.4, 3.4, 78), m_trim, col)
                add_cone_spire(f"Cath_TurretCap_{side}_{cx_o}_{cy_o}", (tx + cx_o, fy + 2 + cy_o, 101), 2.1, 0.16, 16, m_trim, col, segs=6)
        # Belfry pointed Gothic lancet arch openings + stone hood molding
        for ox in (-3.2, 3.2):
            add_box(f"Cath_BelfryGlow_{side}_{ox}", (tx + ox, fy - 7.1, 72.5), (2.2, 0.8, 13.5), m_lancet, col)
            add_cone_spire(f"Cath_BelfryArch_{side}_{ox}", (tx + ox, fy - 7.1, 79.2), 1.35, 0.12, 4.2, m_lancet, col, segs=4, rot_z=math.pi/4)
            add_beam(f"Cath_BelfryMullion_{side}_{ox}", (tx + ox, fy - 7.45, 65.8), (tx + ox, fy - 7.45, 81.2), 0.42, 0.55, m_stone, col)
            add_box(f"Cath_BelfryHoodL_{side}_{ox}", (tx + ox - 1.5, fy - 7.25, 73.0), (0.8, 1.4, 15.0), m_trim, col)
            add_box(f"Cath_BelfryHoodR_{side}_{ox}", (tx + ox + 1.5, fy - 7.25, 73.0), (0.8, 1.4, 15.0), m_trim, col)
        # Octagonal lantern transition + ornate horizontal crocket rings on spire
        add_cone_spire(f"Cath_Lantern_{side}", (tx, fy + 2, 85), 8.2, 6.2, 22, m_stone, col, segs=8)
        for rz, rr in [(94, 7.6), (105, 6.3), (118, 4.6), (130, 3.1), (141, 1.8)]:
            add_cone_spire(f"Cath_SpireBand_{side}_{rz}", (tx, fy + 2, rz), rr, rr * 0.94, 1.6, m_trim, col, segs=8)
        # Soaring openwork ribbed spire
        add_cone_spire(f"Cath_Spire_{side}", (tx, fy + 2, 107), 5.6, 0.35, 45, m_trim, col, segs=8)
        # Delicate crown finial light
        add_cone_spire(f"Cath_Finial_{side}", (tx, fy + 2, 152), 0.75, 0.08, 7.5, m_beacon, col, segs=6)

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
    )
    return {
        "blend": OUT_BLEND,
        "glb": OUT_GLB,
        "size_bytes": os.path.getsize(OUT_GLB),
        "objects": len(bpy.data.objects),
    }

result = build()
