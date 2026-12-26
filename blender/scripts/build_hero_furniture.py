"""Build Hero Bespoke Furniture & Props for Ember City in Blender 5.3 and export GLB."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_BLEND = r"E:\01_游戏娱乐\Three\ember-city\blender\ember_city_furniture.blend"
OUT_GLB = r"E:\01_游戏娱乐\Three\ember-city\public\models\hero_furniture.glb"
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

def make_collection(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col

def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def make_mat(name, color, roughness=0.55, metallic=0.0, sheen=0.0, emission=None, emission_strength=0.0, coat=0.0):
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
    if "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

def auto_box_uv(obj, scale=1.0):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for li in poly.loop_indices:
            v = mesh.vertices[mesh.loops[li].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer[li].uv = (v.x * scale, v.y * scale)
            elif ax >= ay:
                uv_layer[li].uv = (v.y * scale, v.z * scale)
            else:
                uv_layer[li].uv = (v.x * scale, v.z * scale)

def add_box(name, center, size, mat, col, bevel=0.015, segs=3, rot=(0, 0, 0), uv_scale=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
    if bevel > 0:
        max_b = min(size) * 0.42
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, max_b), segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, uv_scale)
    return obj

def add_cushion(name, center, size, mat, col, puff=0.032, rot=(0, 0, 0)):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=4, use_grid_fill=True)
    for v in bm.verts:
        nx = max(-1.0, min(1.0, v.co.x / (sx * 0.5)))
        ny = max(-1.0, min(1.0, v.co.y / (sy * 0.5)))
        nz = max(-1.0, min(1.0, v.co.z / (sz * 0.5)))
        # Soft pillow rounding
        edge_round = 1.0 - 0.14 * (nx**4 + ny**4)
        dome = (1.0 - nx * nx * 0.85) * (1.0 - ny * ny * 0.85)
        if v.co.z > 0:
            v.co.z = v.co.z * edge_round + puff * dome
        else:
            v.co.z = v.co.z * (0.94 + 0.06 * edge_round)
        # Soften corners horizontally
        corner = 1.0 - 0.055 * (nx * nx * ny * ny)
        v.co.x *= corner
        v.co.y *= corner
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, 1.5)
    return obj

def add_pillow(name, center, size, mat, col, rot=(0, 0, 0)):
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=14, radius=0.5)
    for v in bm.verts:
        x = v.co.x * 2.0
        y = v.co.y * 2.0
        z = v.co.z * 2.0
        # Square-ish plump pillow silhouette with pinched seam corners
        ef = 1.0 - 0.15 * (x*x * z*z)
        x = math.copysign(abs(x)**0.72, x) * ef
        z = math.copysign(abs(z)**0.72, z) * ef
        pinch = max(0.20, 1.0 - 0.45 * max(abs(x), abs(z))**2.1)
        y = y * pinch
        v.co = Vector((x * sx * 0.5, y * sy * 0.5, z * sz * 0.5))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, 2.0)
    return obj

def add_lathe(name, center, profile_rz, mat, col, segs=32, rot=(0, 0, 0)):
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            ring.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new([r0[s], r0[sn], r1[sn], r1[s]])
    # Cap bottom & top if radius > 0.002
    if profile_rz[0][0] > 0.002:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 0.002:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, 2.0)
    return obj

def add_tapered_cyl(name, center, r1, r2, height, mat, col, segs=20, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=height)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, 2.0)
    return obj

def add_beam(name, p0, p1, r0, r1, mat, col, segs=16):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    mid = (v0 + v1) * 0.5
    obj = add_tapered_cyl(name, mid, r0, r1, length, mat, col, segs=segs)
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = quat
    return obj

def add_curved_ribbon(name, pts, width, thickness, mat, col, waves=3.5):
    """Build a sculpted draped throw blanket along control points with organic folds."""
    def catmull(p0, p1, p2, p3, t):
        t2, t3 = t*t, t*t*t
        return 0.5 * ((2*p1) + (-p0 + p2)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t2 + (-p0 + 3*p1 - 3*p2 + p3)*t3)
    ext = [pts[0]] + pts + [pts[-1]]
    samples = []
    segs_u = 28
    for i in range(segs_u + 1):
        f = i / segs_u * (len(pts) - 1)
        idx = min(len(pts) - 2, int(f))
        t = f - idx
        samples.append(catmull(Vector(ext[idx]), Vector(ext[idx+1]), Vector(ext[idx+2]), Vector(ext[idx+3]), t))
    segs_v = 12
    bm = bmesh.new()
    top_rows, bot_rows = [], []
    for i, p in enumerate(samples):
        u = i / segs_u
        trow, brow = [], []
        for j in range(segs_v + 1):
            v = j / segs_v
            ox = (v - 0.5) * width
            fold = math.sin(v * math.pi * waves + u * 1.8) * 0.013 * (0.4 + 0.6 * math.sin(u * math.pi))
            tv = bm.verts.new((p.x + ox, p.y + fold * 0.6, p.z + abs(fold) * 0.6 + thickness * 0.5))
            bv = bm.verts.new((p.x + ox, p.y + fold * 0.6 - thickness * 0.2, p.z - thickness * 0.5))
            trow.append(tv)
            brow.append(bv)
        top_rows.append(trow)
        bot_rows.append(brow)
    for i in range(segs_u):
        for j in range(segs_v):
            bm.faces.new([top_rows[i][j], top_rows[i][j+1], top_rows[i+1][j+1], top_rows[i+1][j]])
            bm.faces.new([bot_rows[i][j], bot_rows[i+1][j], bot_rows[i+1][j+1], bot_rows[i][j+1]])
    for i in range(segs_u):
        bm.faces.new([top_rows[i][0], top_rows[i+1][0], bot_rows[i+1][0], bot_rows[i][0]])
        bm.faces.new([top_rows[i][segs_v], bot_rows[i][segs_v], bot_rows[i+1][segs_v], top_rows[i+1][segs_v]])
    for j in range(segs_v):
        bm.faces.new([top_rows[0][j], bot_rows[0][j], bot_rows[0][j+1], top_rows[0][j+1]])
        bm.faces.new([top_rows[segs_u][j], top_rows[segs_u][j+1], bot_rows[segs_u][j+1], bot_rows[segs_u][j]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, 2.0)
    return obj

def build():
    clear_scene()
    c_sofa = make_collection("LivingSofa")
    c_table = make_collection("CoffeeTable")
    c_desk = make_collection("Workspace")
    c_bed = make_collection("Bedroom")
    c_audio = make_collection("ListeningNook")
    c_kitchen = make_collection("KitchenProps")
    c_lamps = make_collection("Lamps")
    c_entry = make_collection("Entry")

    # Unified stylized warm materials
    m_linen = make_mat("Mat_Linen", (0.82, 0.76, 0.67), roughness=0.90, sheen=0.45)
    m_linen_dark = make_mat("Mat_LinenShade", (0.69, 0.62, 0.52), roughness=0.92, sheen=0.45)
    m_terracotta = make_mat("Mat_Terracotta", (0.66, 0.25, 0.14), roughness=0.88, sheen=0.5)
    m_amber_fab = make_mat("Mat_AmberFabric", (0.76, 0.44, 0.15), roughness=0.88, sheen=0.45)
    m_sage_fab = make_mat("Mat_SageFabric", (0.28, 0.43, 0.40), roughness=0.88, sheen=0.45)
    m_walnut = make_mat("Mat_Walnut", (0.20, 0.11, 0.065), roughness=0.44, coat=0.08)
    m_walnut_warm = make_mat("Mat_WalnutWarm", (0.31, 0.18, 0.10), roughness=0.46, coat=0.08)
    m_oak = make_mat("Mat_OakLight", (0.52, 0.34, 0.20), roughness=0.48)
    m_travertine = make_mat("Mat_Travertine", (0.78, 0.72, 0.64), roughness=0.58)
    m_brass = make_mat("Mat_Brass", (0.72, 0.48, 0.21), roughness=0.28, metallic=0.88)
    m_alu = make_mat("Mat_Aluminum", (0.65, 0.67, 0.70), roughness=0.26, metallic=0.90)
    m_charcoal = make_mat("Mat_Charcoal", (0.08, 0.09, 0.12), roughness=0.45, metallic=0.35)
    m_grille = make_mat("Mat_SpeakerGrille", (0.12, 0.11, 0.10), roughness=0.92)
    m_vinyl = make_mat("Mat_Vinyl", (0.025, 0.025, 0.03), roughness=0.24, coat=0.35)
    m_bulb = make_mat("Mat_WarmBulb", (1.0, 0.76, 0.44), roughness=0.2, emission=(1.0, 0.72, 0.35), emission_strength=8.0)
    m_tube = make_mat("Mat_TubeGlow", (1.0, 0.56, 0.20), roughness=0.15, emission=(1.0, 0.50, 0.16), emission_strength=6.0)
    m_shade = make_mat("Mat_LampShade", (0.94, 0.85, 0.70), roughness=0.85, emission=(1.0, 0.76, 0.42), emission_strength=1.9)
    m_monitor = make_mat("Mat_MonitorScreen", (0.10, 0.16, 0.28), roughness=0.12, emission=(0.35, 0.52, 0.78), emission_strength=1.6)
    m_keyglow = make_mat("Mat_KeycapGlow", (1.0, 0.68, 0.32), roughness=0.4, emission=(1.0, 0.65, 0.28), emission_strength=2.2)
    m_ceramic = make_mat("Mat_CeramicCream", (0.86, 0.81, 0.74), roughness=0.38, coat=0.15)
    m_leather = make_mat("Mat_LeatherWarm", (0.38, 0.21, 0.12), roughness=0.72, coat=0.03)
    m_umbrella = make_mat("Mat_Umbrella", (0.62, 0.20, 0.15), roughness=0.72)

    # ===== 1. HERO MODULAR L-SECTIONAL SOFA (facing +Y -> Three.js -Z panoramic bay!) =====
    # Main bank: X: -1.70..+1.35, Y: -0.84..+0.12
    # Tapered walnut plinth & feet
    add_box("Sofa_Plinth_Main", (-0.18, -0.36, 0.16), (3.06, 0.94, 0.12), m_walnut, c_sofa, bevel=0.015)
    add_box("Sofa_Plinth_Chaise", (-1.20, 0.60, 0.16), (1.02, 1.00, 0.12), m_walnut, c_sofa, bevel=0.015)
    for fx, fy in [(-1.58, -0.72), (-1.58, 0.98), (-0.78, 0.98), (1.22, -0.72), (1.22, -0.02), (-0.18, -0.72), (-0.18, -0.02)]:
        add_tapered_cyl(f"Sofa_Foot_{fx}_{fy}", (fx, fy, 0.05), 0.024, 0.036, 0.10, m_walnut, c_sofa, segs=14)
        add_tapered_cyl(f"Sofa_FootCap_{fx}_{fy}", (fx, fy, 0.012), 0.023, 0.025, 0.024, m_brass, c_sofa, segs=14)
    # Sculpted backrest & armrests
    add_cushion("Sofa_BackFrame", (-0.18, -0.76, 0.48), (3.08, 0.20, 0.56), m_linen_dark, c_sofa, puff=0.018)
    add_cushion("Sofa_Arm_East", (1.26, -0.34, 0.43), (0.24, 0.94, 0.46), m_linen_dark, c_sofa, puff=0.02)
    add_cushion("Sofa_Arm_West", (-1.62, -0.10, 0.43), (0.24, 1.44, 0.46), m_linen_dark, c_sofa, puff=0.02)
    # Three plush seat cushions + chaise seat cushion
    add_cushion("Sofa_Seat_0", (-1.12, -0.25, 0.31), (0.94, 0.84, 0.20), m_linen, c_sofa, puff=0.035)
    add_cushion("Sofa_Seat_1", (-0.16, -0.25, 0.31), (0.94, 0.84, 0.20), m_linen, c_sofa, puff=0.035)
    add_cushion("Sofa_Seat_2", (0.76, -0.25, 0.31), (0.90, 0.84, 0.20), m_linen, c_sofa, puff=0.035)
    add_cushion("Sofa_Seat_Chaise", (-1.12, 0.61, 0.31), (0.94, 0.96, 0.20), m_linen, c_sofa, puff=0.035)
    # Reclined backrest cushions + warm exposed walnut back trim rail (gives gorgeous entrance sightline!)
    add_box("Sofa_BackWoodRail", (-0.18, -0.84, 0.25), (3.10, 0.045, 0.08), m_walnut_warm, c_sofa, bevel=0.008)
    for i, bx in enumerate((-1.12, -0.16, 0.76)):
        add_cushion(f"Sofa_BackCushion_{i}", (bx, -0.57, 0.62), (0.90, 0.20, 0.44), m_linen, c_sofa, puff=0.032, rot=(-0.20, 0, 0))
    # Plump accent pillows
    add_pillow("Sofa_Pillow_Terra", (-1.34, -0.35, 0.56), (0.44, 0.14, 0.42), m_terracotta, c_sofa, rot=(-0.22, 0.12, -0.52))
    add_pillow("Sofa_Pillow_Amber", (-0.98, -0.40, 0.54), (0.38, 0.13, 0.36), m_amber_fab, c_sofa, rot=(-0.28, -0.05, -0.18))
    add_pillow("Sofa_Pillow_Sage", (0.92, -0.36, 0.56), (0.42, 0.14, 0.40), m_sage_fab, c_sofa, rot=(-0.24, -0.10, 0.48))
    add_pillow("Sofa_Pillow_Cream", (0.62, -0.42, 0.53), (0.36, 0.12, 0.34), m_linen, c_sofa, rot=(-0.30, 0.05, 0.22))
    # Draped terracotta throw blanket flowing cleanly over back rail & down front cushion (zero clipping!)
    add_curved_ribbon(
        "Sofa_Throw_Blanket",
        [
            (0.68, -0.94, 0.34),
            (0.68, -0.93, 0.66),
            (0.68, -0.84, 0.805),
            (0.68, -0.66, 0.825),
            (0.68, -0.45, 0.60),
            (0.68, -0.18, 0.455),
            (0.68, 0.12, 0.425),
            (0.68, 0.19, 0.24),
        ],
        width=0.58, thickness=0.018, mat=m_terracotta, col=c_sofa, waves=4.5
    )

    # ===== 2. SCULPTED OVAL WALNUT & TRAVERTINE COFFEE TABLE =====
    cx, cy = 0.20, 1.05
    add_lathe("CoffeeTable_TopEdge", (cx, cy, 0.37), [(0.01, 0.0), (0.40, 0.0), (0.43, 0.022), (0.43, 0.048), (0.40, 0.056), (0.01, 0.056)], m_walnut, c_table, segs=40)
    top_edge = bpy.data.objects["CoffeeTable_TopEdge"]
    top_edge.scale = (1.58, 0.92, 1.0)
    add_lathe("CoffeeTable_StoneInlay", (cx, cy, 0.420), [(0.01, 0.0), (0.39, 0.0), (0.39, 0.012), (0.01, 0.012)], m_travertine, c_table, segs=40)
    bpy.data.objects["CoffeeTable_StoneInlay"].scale = (1.52, 0.86, 1.0)
    # Sculpted curved lower shelf + fluted walnut drum legs
    add_lathe("CoffeeTable_LowerShelf", (cx, cy, 0.13), [(0.01, 0.0), (0.32, 0.0), (0.33, 0.022), (0.01, 0.022)], m_walnut_warm, c_table, segs=32)
    bpy.data.objects["CoffeeTable_LowerShelf"].scale = (1.52, 0.86, 1.0)
    for lx in (-0.36, 0.36):
        add_lathe(f"CoffeeTable_Leg_{lx}", (cx + lx, cy, 0.0), [(0.068, 0.0), (0.075, 0.08), (0.058, 0.22), (0.088, 0.375), (0.01, 0.375)], m_walnut, c_table, segs=22)
    # Brass tray on coffee table
    add_lathe("CoffeeTable_Tray", (cx + 0.12, cy - 0.04, 0.432), [(0.01, 0.0), (0.16, 0.0), (0.175, 0.018), (0.17, 0.022), (0.155, 0.008), (0.01, 0.008)], m_brass, c_table, segs=32)
    # Stacked art books on coffee table
    add_box("CoffeeBook_0", (cx - 0.30, cy + 0.08, 0.448), (0.28, 0.21, 0.032), m_sage_fab, c_table, bevel=0.005, rot=(0, 0, 0.16))
    add_box("CoffeeBook_1", (cx - 0.29, cy + 0.07, 0.478), (0.24, 0.18, 0.026), m_terracotta, c_table, bevel=0.005, rot=(0, 0, 0.04))

    # ===== 3. DESIGNER WORKSPACE DESK (NW Corner facing West panoramic window!) =====
    dx, dy = -4.95, 1.50
    # Beveled walnut slab top (0.76m deep X × 1.72m wide Y)
    add_box("Desk_Top", (dx, dy, 0.745), (0.76, 1.72, 0.038), m_walnut_warm, c_desk, bevel=0.014, segs=3)
    # Recessed walnut drawer apron beneath desktop
    add_box("Desk_Drawer", (dx, dy, 0.67), (0.58, 1.38, 0.11), m_walnut, c_desk, bevel=0.008)
    for py in (dy - 0.38, dy + 0.38):
        add_box(f"Desk_Pull_{py}", (dx + 0.30, py, 0.67), (0.018, 0.14, 0.014), m_brass, c_desk, bevel=0.004)
    # Tapered mid-century angled legs with brass stretcher & tips
    for lx in (-0.28, 0.28):
        for ly in (-0.72, 0.72):
            add_beam(f"Desk_Leg_{lx}_{ly}", (dx + lx * 1.12, dy + ly * 1.05, 0.0), (dx + lx * 0.85, dy + ly * 0.90, 0.72), 0.020, 0.032, m_walnut, c_desk, segs=14)
            add_tapered_cyl(f"Desk_FootCap_{lx}_{ly}", (dx + lx * 1.10, dy + ly * 1.04, 0.035), 0.021, 0.023, 0.07, m_brass, c_desk, segs=14)
    add_beam("Desk_Stretcher", (dx - 0.26, dy - 0.70, 0.22), (dx - 0.26, dy + 0.70, 0.22), 0.011, 0.011, m_brass, c_desk, segs=12)
    # Leather desk mat
    add_box("Desk_Mat", (dx + 0.10, dy, 0.766), (0.38, 0.88, 0.005), m_charcoal, c_desk, bevel=0.002)
    # Curved Ultrawide Monitor (built from segmented arc!)
    mon_cx, mon_cy, mon_cz = dx - 0.22, dy, 1.07
    add_box("Monitor_Base", (dx - 0.25, dy, 0.774), (0.20, 0.26, 0.016), m_alu, c_desk, bevel=0.006)
    add_beam("Monitor_Stand", (dx - 0.28, dy, 0.78), (dx - 0.25, dy, 1.06), 0.022, 0.018, m_alu, c_desk, segs=14)
    segs_m = 10
    radius_m = 1.65
    for i in range(segs_m):
        a = ((i + 0.5) / segs_m - 0.5) * 0.52
        my = mon_cy + math.sin(a) * radius_m
        mx = mon_cx + (1 - math.cos(a)) * radius_m
        add_box(f"Monitor_Back_{i}", (mx - 0.012, my, mon_cz), (0.024, 0.092, 0.34), m_charcoal, c_desk, bevel=0.005, rot=(0, 0, -a))
        add_box(f"Monitor_Screen_{i}", (mx + 0.002, my, mon_cz), (0.006, 0.088, 0.31), m_monitor, c_desk, bevel=0.0, rot=(0, 0, -a))
    # Mechanical keyboard with subtle amber underglow
    add_box("Keyboard_Body", (dx + 0.07, dy, 0.781), (0.145, 0.36, 0.022), m_charcoal, c_desk, bevel=0.006, rot=(0, 0.08, 0))
    add_box("Keyboard_GlowStrip", (dx + 0.07, dy, 0.772), (0.135, 0.35, 0.006), m_keyglow, c_desk, bevel=0.002, rot=(0, 0.08, 0))
    for r in range(4):
        add_box(f"KeyRow_{r}", (dx + 0.03 + r * 0.026, dy, 0.793 - r * 0.002), (0.019, 0.32, 0.010), m_linen, c_desk, bevel=0.003)
    # Wireless sculpted mouse & studio speakers
    add_pillow("Desk_Mouse", (dx + 0.08, dy + 0.28, 0.782), (0.11, 0.035, 0.068), m_charcoal, c_desk, rot=(0, 0, 0.1))
    for sy_off, rotz in [(-0.70, -0.28), (0.70, 0.28)]:
        add_box(f"Desk_Speaker_{sy_off}", (dx - 0.16, dy + sy_off, 0.90), (0.16, 0.13, 0.22), m_walnut, c_desk, bevel=0.012, rot=(0, 0, rotz))
        add_tapered_cyl(f"Desk_SpkCone_{sy_off}", (dx - 0.075, dy + sy_off, 0.87), 0.044, 0.032, 0.016, m_brass, c_desk, segs=18, rot=(0, math.pi/2, rotz))
        add_tapered_cyl(f"Desk_SpkTweeter_{sy_off}", (dx - 0.075, dy + sy_off, 0.96), 0.020, 0.015, 0.012, m_charcoal, c_desk, segs=16, rot=(0, math.pi/2, rotz))
    # Ceramic coffee mug on desk (clean left clearance)
    add_lathe("Desk_Mug", (dx + 0.16, dy - 0.46, 0.768), [(0.038, 0.0), (0.042, 0.015), (0.040, 0.095), (0.035, 0.095), (0.033, 0.012), (0.005, 0.012)], m_ceramic, c_desk, segs=20)
    # Sculpted Mid-Century Ergonomic Swivel Desk Chair (facing desk -X, slightly turned)
    chx, chy = dx + 0.78, dy - 0.08
    add_lathe("DeskChair_Stem", (chx, chy, 0.06), [(0.024, 0.0), (0.024, 0.36)], m_brass, c_desk, segs=16)
    for k in range(5):
        a = (k / 5.0) * math.tau
        px = chx + math.cos(a) * 0.29
        py = chy + math.sin(a) * 0.29
        add_beam(f"DeskChair_Leg_{k}", (chx, chy, 0.09), (px, py, 0.055), 0.014, 0.012, m_brass, c_desk, segs=10)
        add_tapered_cyl(f"DeskChair_Caster_{k}", (px, py, 0.028), 0.028, 0.028, 0.022, m_charcoal, c_desk, segs=14, rot=(math.pi/2, 0, a))
    add_cushion("DeskChair_Seat", (chx, chy, 0.46), (0.50, 0.50, 0.09), m_leather, c_desk, puff=0.022, rot=(0, 0, 0.22))
    add_box("DeskChair_Shell", (chx + 0.03, chy, 0.43), (0.54, 0.54, 0.04), m_walnut, c_desk, bevel=0.014, rot=(0, 0, 0.22))
    add_cushion("DeskChair_Back", (chx + 0.24, chy + 0.04, 0.76), (0.10, 0.48, 0.46), m_leather, c_desk, puff=0.024, rot=(0, 0.16, 0.22))
    add_box("DeskChair_BackShell", (chx + 0.28, chy + 0.05, 0.76), (0.035, 0.52, 0.48), m_walnut, c_desk, bevel=0.012, rot=(0, 0.16, 0.22))

    # ===== 4. COZY PLATFORM BED & NIGHTSTANDS (on +0.20m bedroom platform!) =====
    bz = 0.20
    bx, by = -4.55, -2.20
    # Low upholstered bed base
    add_box("Bed_Base", (bx, by, bz + 0.12), (2.14, 1.88, 0.24), m_walnut, c_bed, bevel=0.018)
    # Padded sculptural linen headboard against West paneled wall
    add_cushion("Bed_Headboard", (-5.58, by, bz + 0.68), (0.14, 1.98, 0.94), m_linen_dark, c_bed, puff=0.030)
    # Plump mattress
    add_cushion("Bed_Mattress", (bx + 0.02, by, bz + 0.34), (2.02, 1.78, 0.24), m_linen, c_bed, puff=0.022)
    # Layered fluffy duvet covering lower 72% of bed
    add_cushion("Bed_Duvet", (bx + 0.32, by, bz + 0.45), (1.46, 1.84, 0.22), m_linen, c_bed, puff=0.048)
    # Folded terracotta throw blanket across foot of bed
    add_cushion("Bed_Throw", (bx + 0.74, by, bz + 0.51), (0.64, 1.90, 0.13), m_terracotta, c_bed, puff=0.030)
    # Four crisp beveled rectangular pillows stacked organically against headboard (no egg overlap!)
    add_cushion("Bed_Pillow_L0", (-5.28, by - 0.46, bz + 0.64), (0.16, 0.66, 0.44), m_linen, c_bed, puff=0.032, rot=(0, -0.26, 0.04))
    add_cushion("Bed_Pillow_R0", (-5.28, by + 0.46, bz + 0.64), (0.16, 0.66, 0.44), m_linen, c_bed, puff=0.032, rot=(0, -0.26, -0.04))
    add_cushion("Bed_Pillow_L1", (-5.03, by - 0.44, bz + 0.58), (0.14, 0.46, 0.30), m_amber_fab, c_bed, puff=0.026, rot=(0, -0.34, 0.09))
    add_cushion("Bed_Pillow_R1", (-5.03, by + 0.44, bz + 0.58), (0.14, 0.46, 0.30), m_sage_fab, c_bed, puff=0.026, rot=(0, -0.34, -0.08))
    # Twin floating walnut nightstands & warm frosted orb lamps
    for sname, ny in (("N", -0.96), ("S", -3.44)):
        add_box(f"Nightstand_{sname}", (-5.35, ny, bz + 0.42), (0.42, 0.46, 0.18), m_walnut, c_bed, bevel=0.012)
        add_box(f"Nightstand_Pull_{sname}", (-5.135, ny, bz + 0.42), (0.016, 0.14, 0.014), m_brass, c_bed, bevel=0.004)
        add_lathe(f"BedLamp_Base_{sname}", (-5.34, ny, bz + 0.51), [(0.08, 0.0), (0.085, 0.016), (0.032, 0.035), (0.025, 0.075)], m_brass, c_bed, segs=22)
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=22, v_segments=16, radius=0.095)
        mesh = bpy.data.meshes.new(f"BedLamp_Orb_{sname}")
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons:
            p.use_smooth = True
        orb = bpy.data.objects.new(f"BedLamp_Orb_{sname}", mesh)
        orb.location = (-5.34, ny, bz + 0.65)
        orb.data.materials.append(m_shade)
        link_obj(orb, c_bed)

    # ===== 5. HERO VINYL CREDENZA, TURNTABLE & TUBE AMP (East Wall NE) =====
    vx, vy = 5.38, 1.15
    add_box("Credenza_Body", (vx, vy, 0.48), (0.50, 1.62, 0.46), m_walnut, c_audio, bevel=0.014)
    add_box("Credenza_Top", (vx, vy, 0.72), (0.53, 1.66, 0.03), m_walnut_warm, c_audio, bevel=0.010)
    # Fluted sliding doors
    for i in range(16):
        fy = vy - 0.72 + i * 0.096
        add_box(f"Credenza_Flute_{i}", (vx - 0.255, fy, 0.48), (0.018, 0.056, 0.39), m_walnut_warm, c_audio, bevel=0.004)
    for lx in (-0.18, 0.18):
        for ly in (-0.68, 0.68):
            add_tapered_cyl(f"Credenza_Leg_{lx}_{ly}", (vx + lx, vy + ly, 0.125), 0.018, 0.026, 0.25, m_walnut, c_audio, segs=12)
            add_tapered_cyl(f"Credenza_Foot_{lx}_{ly}", (vx + lx, vy + ly, 0.025), 0.018, 0.020, 0.05, m_brass, c_audio, segs=12)
    # Hero Vintage-Futuristic Turntable (centered slightly North on credenza)
    tx, ty, tz = vx - 0.02, vy + 0.28, 0.735
    add_box("Turntable_Plinth", (tx, ty, tz + 0.032), (0.38, 0.46, 0.064), m_walnut_warm, c_audio, bevel=0.008)
    for fx in (-0.15, 0.15):
        for fy in (-0.18, 0.18):
            add_tapered_cyl(f"Turntable_Foot_{fx}_{fy}", (tx + fx, ty + fy, tz + 0.008), 0.018, 0.020, 0.016, m_brass, c_audio, segs=12)
    add_lathe("Turntable_Platter", (tx + 0.01, ty - 0.04, tz + 0.064), [(0.158, 0.0), (0.158, 0.014), (0.01, 0.014)], m_alu, c_audio, segs=36)
    # Separate named vinyl record disc so Three.js can spin it smoothly!
    add_lathe("Vinyl_Disc", (tx + 0.01, ty - 0.04, tz + 0.079), [(0.150, 0.0), (0.150, 0.005), (0.052, 0.005), (0.052, 0.007), (0.004, 0.007)], m_vinyl, c_audio, segs=40)
    add_lathe("Vinyl_Label", (tx + 0.01, ty - 0.04, tz + 0.086), [(0.050, 0.0), (0.050, 0.002), (0.006, 0.002)], m_terracotta, c_audio, segs=28)
    add_tapered_cyl("Vinyl_Spindle", (tx + 0.01, ty - 0.04, tz + 0.095), 0.004, 0.003, 0.024, m_brass, c_audio, segs=12)
    # Tonearm assembly
    add_tapered_cyl("Tonearm_Pivot", (tx - 0.11, ty + 0.15, tz + 0.082), 0.026, 0.022, 0.04, m_brass, c_audio, segs=16)
    add_beam("Tonearm_Rod", (tx - 0.11, ty + 0.17, tz + 0.098), (tx + 0.06, ty + 0.03, tz + 0.092), 0.0045, 0.0045, m_alu, c_audio, segs=10)
    add_box("Tonearm_Headshell", (tx + 0.075, ty + 0.015, tz + 0.089), (0.034, 0.018, 0.014), m_charcoal, c_audio, bevel=0.003, rot=(0, 0, -0.7))
    add_tapered_cyl("Turntable_Knob", (tx + 0.13, ty + 0.17, tz + 0.075), 0.016, 0.014, 0.024, m_brass, c_audio, segs=16)
    # Glowing Tube Amplifier (beside turntable)
    ax, ay = vx - 0.02, vy - 0.42
    add_box("TubeAmp_Body", (ax, ay, tz + 0.068), (0.30, 0.34, 0.136), m_charcoal, c_audio, bevel=0.010)
    add_box("TubeAmp_WoodL", (ax, ay - 0.175, tz + 0.068), (0.30, 0.022, 0.138), m_walnut_warm, c_audio, bevel=0.005)
    add_box("TubeAmp_WoodR", (ax, ay + 0.175, tz + 0.068), (0.30, 0.022, 0.138), m_walnut_warm, c_audio, bevel=0.005)
    for k, ky in enumerate((-0.09, -0.03, 0.03, 0.09)):
        add_lathe(f"TubeAmp_Glass_{k}", (ax - 0.04, ay + ky, tz + 0.136), [(0.016, 0.0), (0.017, 0.058), (0.009, 0.072), (0.001, 0.075)], m_tube, c_audio, segs=14)
    for ky in (-0.09, 0.0, 0.09):
        add_tapered_cyl(f"TubeAmp_Knob_{ky}", (ax - 0.158, ay + ky, tz + 0.065), 0.018, 0.016, 0.022, m_brass, c_audio, segs=16, rot=(0, math.pi/2, 0))
    # Pair of Hi-Fi Floor Stand Speakers flanking credenza (cleanly on open floor clear of angled window seat!)
    for sname, sy, sx in (("S", -0.32, 5.12), ("N", 2.15, 4.78)):
        add_lathe(f"SpeakerStand_Base_{sname}", (sx, sy, 0.0), [(0.16, 0.0), (0.15, 0.018), (0.028, 0.032), (0.020, 0.56)], m_brass, c_audio, segs=22)
        add_box(f"Speaker_Cab_{sname}", (sx, sy, 0.76), (0.26, 0.24, 0.40), m_walnut_warm, c_audio, bevel=0.016, rot=(0, 0, -0.22 if sname == "S" else 0.32))
        add_box(f"Speaker_Grille_{sname}", (sx - 0.126, sy, 0.76), (0.018, 0.20, 0.34), m_grille, c_audio, bevel=0.006, rot=(0, 0, -0.22 if sname == "S" else 0.32))

    # ===== 6. SCULPTED BAR STOOLS (at Kitchen Peninsula living side) =====
    for i, sx in enumerate((2.92, 3.88)):
        sy = -0.68
        add_cushion(f"BarStool_Seat_{i}", (sx, sy, 0.65), (0.38, 0.34, 0.065), m_oak, c_kitchen, puff=0.016)
        add_cushion(f"BarStool_Back_{i}", (sx, sy + 0.15, 0.76), (0.34, 0.045, 0.14), m_walnut, c_kitchen, puff=0.010, rot=(-0.18, 0, 0))
        for k in range(4):
            a = (k / 4.0) * math.tau + math.pi * 0.25
            px = sx + math.cos(a) * 0.19
            py = sy + math.sin(a) * 0.17
            add_beam(f"BarStool_Leg_{i}_{k}", (px, py, 0.0), (sx + math.cos(a)*0.12, sy + math.sin(a)*0.10, 0.63), 0.014, 0.022, m_walnut, c_kitchen, segs=12)
        # Circular brass footrest ring
        for k in range(12):
            a0 = (k / 12.0) * math.tau
            a1 = ((k + 1) / 12.0) * math.tau
            add_beam(f"BarStool_Ring_{i}_{k}", (sx + math.cos(a0)*0.165, sy + math.sin(a0)*0.150, 0.22), (sx + math.cos(a1)*0.165, sy + math.sin(a1)*0.150, 0.22), 0.008, 0.008, m_brass, c_kitchen, segs=8)

    # ===== 7. STATEMENT LIGHTING (Brass Arc Floor Lamp + Living Sculpted Pendant) =====
    # Sweeping Brass Arc Floor Lamp rising smoothly via 24-point bezier curve!
    flx, fly = 2.02, -0.35
    add_lathe("FloorLamp_Base", (flx, fly, 0.0), [(0.23, 0.0), (0.22, 0.045), (0.045, 0.058), (0.024, 0.12)], m_travertine, c_lamps, segs=36)
    p0 = Vector((flx, fly, 0.08))
    p1 = Vector((flx, fly, 2.05))
    p2 = Vector((flx - 0.38, fly + 0.26, 2.52))
    p3 = Vector((flx - 1.24, fly + 0.62, 2.18))
    arc_segs = 24
    arc_pts = []
    for i in range(arc_segs + 1):
        t = i / arc_segs
        u = 1.0 - t
        pt = (u**3)*p0 + 3*(u**2)*t*p1 + 3*u*(t**2)*p2 + (t**3)*p3
        arc_pts.append(pt)
    for i in range(arc_segs):
        add_beam(f"FloorLamp_Arc_{i}", arc_pts[i], arc_pts[i+1], 0.015, 0.014, m_brass, c_lamps, segs=14)
    add_beam("FloorLamp_StemDrop", arc_pts[-1], (p3.x, p3.y, 1.98), 0.008, 0.008, m_brass, c_lamps, segs=12)
    shx, shy = p3.x, p3.y
    add_lathe("FloorLamp_Shade", (shx, shy, 1.72), [(0.24, 0.0), (0.235, 0.06), (0.22, 0.13), (0.18, 0.20), (0.12, 0.255), (0.022, 0.275)], m_shade, c_lamps, segs=40)
    add_tapered_cyl("FloorLamp_Bulb", (shx, shy, 1.82), 0.045, 0.045, 0.08, m_bulb, c_lamps, segs=18)

    # Living room sculptural layered pendant hanging cleanly over coffee table
    px, py = 0.20, 1.05
    add_tapered_cyl("Pendant_Canopy", (px, py, 3.42), 0.08, 0.08, 0.04, m_brass, c_lamps, segs=24)
    add_beam("Pendant_Rod", (px, py, 2.38), (px, py, 3.42), 0.007, 0.007, m_brass, c_lamps, segs=12)
    add_lathe("Pendant_OuterDome", (px, py, 2.28), [(0.34, 0.0), (0.31, 0.09), (0.18, 0.17), (0.03, 0.19)], m_charcoal, c_lamps, segs=36)
    add_lathe("Pendant_InnerGlow", (px, py, 2.29), [(0.31, 0.0), (0.27, 0.07), (0.12, 0.12), (0.02, 0.13)], m_shade, c_lamps, segs=32)
    # Kitchen linear brass pendant above peninsula
    add_beam("KitchenPend_RodL", (2.90, -1.28, 2.15), (2.90, -1.28, 3.42), 0.005, 0.005, m_brass, c_lamps, segs=10)
    add_beam("KitchenPend_RodR", (4.10, -1.28, 2.15), (4.10, -1.28, 3.42), 0.005, 0.005, m_brass, c_lamps, segs=10)
    add_box("KitchenPend_Bar", (3.50, -1.28, 2.12), (1.42, 0.055, 0.048), m_brass, c_lamps, bevel=0.014)
    add_box("KitchenPend_Diffuser", (3.50, -1.28, 2.09), (1.36, 0.038, 0.014), m_shade, c_lamps, bevel=0.004)

    # ===== 8. ENTRY FOYER BENCH & UMBRELLA STAND (South near door) =====
    add_box("EntryBench_Top", (-0.55, -3.44, 0.42), (0.98, 0.36, 0.045), m_walnut_warm, c_entry, bevel=0.014)
    add_cushion("EntryBench_Pad", (-0.55, -3.44, 0.465), (0.64, 0.32, 0.05), m_sage_fab, c_entry, puff=0.014)
    for lx in (-0.94, -0.16):
        for ly in (-3.56, -3.32):
            add_beam(f"EntryBench_Leg_{lx}_{ly}", (lx, ly, 0.0), (lx, ly, 0.40), 0.016, 0.022, m_walnut, c_entry, segs=12)
    # Ceramic umbrella stand + stylized folded terracotta umbrella
    add_lathe("Umbrella_Stand", (-0.02, -3.46, 0.0), [(0.11, 0.0), (0.125, 0.30), (0.12, 0.46), (0.105, 0.46), (0.10, 0.03), (0.01, 0.03)], m_ceramic, c_entry, segs=24)
    add_beam("Umbrella_Canopy", (0.0, -3.46, 0.14), (0.04, -3.42, 0.68), 0.018, 0.038, m_umbrella, c_entry, segs=14)
    add_beam("Umbrella_Shaft", (0.04, -3.42, 0.68), (0.055, -3.40, 0.80), 0.009, 0.009, m_walnut, c_entry, segs=10)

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
