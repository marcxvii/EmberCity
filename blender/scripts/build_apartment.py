"""Build Ember City Penthouse Architectural Shell in Blender 5.3 and export GLB."""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix

OUT_BLEND = r"E:\01_游戏娱乐\Three\ember-city\blender\ember_city_apartment.blend"
OUT_GLB = r"E:\01_游戏娱乐\Three\ember-city\public\models\apartment_shell.glb"
os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

# Coordinate convention (Blender Z-up -> glTF Y-up: (X, Y, Z) -> (X, Z, -Y))
# +Y is North (Panoramic city bay & Cathedral), -Y is South (Entry door)

def clear_scene():
    scene = bpy.context.scene
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

def make_collection(name, parent=None):
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col

def link_obj(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)

def make_mat(name, color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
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
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat

def add_box(name, center, size, mat, col, bevel=0.008, segs=2, rot_z=0.0, uv_scale=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1.0)))
    if bevel > 0:
        max_b = min(size) * 0.35
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=min(bevel, max_b),
            segments=segs,
            profile=0.5,
            affect='EDGES',
            clamp_overlap=True,
        )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    # Smooth shading on beveled edges
    for p in mesh.polygons:
        p.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = (0.0, 0.0, rot_z)
    obj.data.materials.append(mat)
    link_obj(obj, col)
    # Generate box-projected UVs
    auto_box_uv(obj, scale=uv_scale)
    return obj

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

def add_poly_prism(name, pts_2d, z0, z1, mat, col, uv_scale=0.5):
    bm = bmesh.new()
    bottom = [bm.verts.new((x, y, z0)) for (x, y) in pts_2d]
    top = [bm.verts.new((x, y, z1)) for (x, y) in pts_2d]
    bm.faces.new(list(reversed(bottom)))
    bm.faces.new(top)
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom[i], bottom[j], top[j], top[i]])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    link_obj(obj, col)
    auto_box_uv(obj, scale=uv_scale)
    return obj

def add_beam_between(name, p0, p1, thickness_x, thickness_y, mat, col, bevel=0.008):
    v0 = Vector(p0)
    v1 = Vector(p1)
    diff = v1 - v0
    length = diff.length
    mid = (v0 + v1) * 0.5
    obj = add_box(name, mid, (thickness_x, thickness_y, length), mat, col, bevel=bevel, segs=2)
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = quat
    return obj

def add_cyl(name, center, radius, height, mat, col, segs=24, rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius, radius2=radius, depth=height
    )
    if bevel > 0:
        edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 0.001]
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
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
    auto_box_uv(obj, scale=2.0)
    return obj

def build():
    clear_scene()
    col_shell = make_collection("Shell")
    col_win = make_collection("PanoramicWindows")
    col_kitchen = make_collection("Kitchen")
    col_bedroom = make_collection("BedroomArch")
    col_ext = make_collection("ExteriorTerrace")
    col_books = make_collection("BuiltInShelving")

    # Palette-matched materials (Three.js upgrades key surfaces with PBR textures & TSL)
    m_plaster = make_mat("Mat_Plaster", (0.76, 0.67, 0.57), roughness=0.90)
    m_ceiling = make_mat("Mat_Ceiling", (0.68, 0.60, 0.51), roughness=0.92)
    m_oak = make_mat("Mat_OakFloor", (0.50, 0.30, 0.16), roughness=0.48)
    m_walnut = make_mat("Mat_Walnut", (0.20, 0.11, 0.065), roughness=0.44)
    m_walnut_warm = make_mat("Mat_WalnutWarm", (0.30, 0.17, 0.095), roughness=0.46)
    m_steel = make_mat("Mat_MullionSteel", (0.045, 0.055, 0.085), roughness=0.38, metallic=0.72)
    m_brass = make_mat("Mat_Brass", (0.72, 0.48, 0.21), roughness=0.30, metallic=0.88)
    m_sage = make_mat("Mat_SageTeal", (0.14, 0.28, 0.26), roughness=0.52)
    m_sage_fridge = make_mat("Mat_SageFridge", (0.19, 0.36, 0.34), roughness=0.34, metallic=0.05)
    m_terrazzo = make_mat("Mat_Terrazzo", (0.78, 0.72, 0.64), roughness=0.34)
    m_dark_glass = make_mat("Mat_HobGlass", (0.03, 0.032, 0.04), roughness=0.14, metallic=0.1)
    m_cove = make_mat("Mat_CoveLED", (1.0, 0.74, 0.40), roughness=0.2, emission=(1.0, 0.68, 0.32), emission_strength=4.5)
    m_glass_win = make_mat("Mat_PanoramicGlass", (0.55, 0.68, 0.88), roughness=0.06, alpha=0.18)
    m_rail_glass = make_mat("Mat_RailGlass", (0.45, 0.58, 0.78), roughness=0.08, alpha=0.22)
    m_wet_stone = make_mat("Mat_WetTerrace", (0.09, 0.11, 0.16), roughness=0.22)
    m_door = make_mat("Mat_EntryDoor", (0.23, 0.13, 0.075), roughness=0.45)

    H = 3.45
    SOFFIT = 3.05

    # Floor footprint polygon (chamfered penthouse prow facing +Y)
    floor_pts = [
        (-5.85, -3.85),
        (5.85, -3.85),
        (5.85, 2.55),
        (3.25, 3.85),
        (-3.25, 3.85),
        (-5.85, 2.55),
    ]
    add_poly_prism("Floor_Main", floor_pts, -0.22, 0.0, m_oak, col_shell, uv_scale=0.35)
    add_poly_prism("Ceiling_Main", floor_pts, H, H + 0.25, m_ceiling, col_shell, uv_scale=0.25)

    # Dropped walnut soffit perimeter & architectural ceiling beams (gives cozy framing like Ref 1 & Ref 3!)
    add_box("Soffit_South", (0.0, -3.45, 3.24), (11.7, 0.80, 0.42), m_plaster, col_shell, bevel=0.012)
    add_box("Soffit_East", (5.42, -0.65, 3.24), (0.86, 6.40, 0.42), m_plaster, col_shell, bevel=0.012)
    add_box("Soffit_West", (-5.42, -1.60, 3.24), (0.86, 4.50, 0.42), m_plaster, col_shell, bevel=0.012)
    # Recessed ceiling timber slats above living room center bay
    for i in range(9):
        bx = -2.8 + i * 0.70
        add_box(f"Ceiling_Beam_{i}", (bx, 1.35, 3.36), (0.07, 4.30, 0.16), m_walnut, col_shell, bevel=0.008)
    # Glowing cove light strip along window header
    add_box("Cove_North", (0.0, 3.68, 3.30), (6.10, 0.08, 0.04), m_cove, col_shell, bevel=0.004)
    add_beam_between("Cove_NW", (-5.65, 2.48, 3.30), (-3.25, 3.68, 3.30), 0.08, 0.04, m_cove, col_shell, bevel=0.004)
    add_beam_between("Cove_NE", (3.25, 3.68, 3.30), (5.65, 2.48, 3.30), 0.08, 0.04, m_cove, col_shell, bevel=0.004)
    # South & East cove strip
    add_box("Cove_South", (0.0, -3.02, 3.07), (10.2, 0.06, 0.03), m_cove, col_shell, bevel=0.003)
    add_box("Cove_East", (4.96, -0.50, 3.07), (0.06, 5.20, 0.03), m_cove, col_shell, bevel=0.003)

    # Outer solid walls (West south section, East wall, South wall with recessed doorway)
    t = 0.24
    # West wall: solid from Y=-3.85 to Y=0.45, then panoramic wrap window Y=0.45..2.55!
    add_box("Wall_West_Solid", (-5.8 - t/2, -1.70, H/2), (t, 4.35, H), m_plaster, col_shell, bevel=0.005, uv_scale=0.35)
    # Low knee wall & lintel under west side window
    add_box("Wall_West_Knee", (-5.8 - t/2, 1.50, 0.20), (t, 2.15, 0.40), m_plaster, col_shell, bevel=0.005)
    add_box("Wall_West_Header", (-5.8 - t/2, 1.50, 3.25), (t, 2.15, 0.40), m_plaster, col_shell, bevel=0.005)
    # Baseboard West
    add_box("Baseboard_West", (-5.78, -1.70, 0.06), (0.035, 4.32, 0.12), m_walnut, col_shell, bevel=0.005)

    # East wall: solid from Y=-3.85 to Y=2.55
    add_box("Wall_East", (5.8 + t/2, -0.65, H/2), (t, 6.45, H), m_plaster, col_shell, bevel=0.005, uv_scale=0.35)
    add_box("Baseboard_East", (5.78, -0.65, 0.06), (0.035, 6.40, 0.12), m_walnut, col_shell, bevel=0.005)

    # South wall with doorway opening at X: 0.20..1.30, Z: 0..2.32
    add_box("Wall_South_Left", (-2.825, -3.8 - t/2, H/2), (6.05, t, H), m_plaster, col_shell, bevel=0.005, uv_scale=0.35)
    add_box("Wall_South_Right", (3.575, -3.8 - t/2, H/2), (4.55, t, H), m_plaster, col_shell, bevel=0.005, uv_scale=0.35)
    add_box("Wall_South_Header", (0.75, -3.8 - t/2, 2.885), (1.14, t, 1.13), m_plaster, col_shell, bevel=0.005, uv_scale=0.35)
    add_box("Baseboard_South_L", (-2.85, -3.78, 0.06), (6.0, 0.035, 0.12), m_walnut, col_shell, bevel=0.005)
    add_box("Baseboard_South_R", (3.58, -3.78, 0.06), (4.5, 0.035, 0.12), m_walnut, col_shell, bevel=0.005)

    # Entry door & walnut frame + brass lever handle + smart intercom pad
    add_box("Entry_Frame_L", (0.18, -3.78, 1.16), (0.09, 0.22, 2.34), m_walnut, col_shell, bevel=0.008)
    add_box("Entry_Frame_R", (1.32, -3.78, 1.16), (0.09, 0.22, 2.34), m_walnut, col_shell, bevel=0.008)
    add_box("Entry_Frame_Top", (0.75, -3.78, 2.34), (1.23, 0.22, 0.09), m_walnut, col_shell, bevel=0.008)
    add_box("Entry_Door_Leaf", (0.75, -3.86, 1.15), (1.06, 0.06, 2.30), m_door, col_shell, bevel=0.01)
    # Recessed horizontal door trim accents
    for dz in (0.45, 0.90, 1.35, 1.80):
        add_box(f"Entry_Door_Inlay_{dz}", (0.75, -3.825, dz), (0.82, 0.012, 0.018), m_brass, col_shell, bevel=0.003)
    add_box("Entry_Handle_Plate", (0.34, -3.81, 1.02), (0.045, 0.015, 0.18), m_brass, col_shell, bevel=0.005)
    add_box("Entry_Handle_Lever", (0.40, -3.765, 1.04), (0.13, 0.02, 0.022), m_brass, col_shell, bevel=0.006)
    # Subtle glowing future intercom keypad beside door
    add_box("Intercom_Body", (1.55, -3.775, 1.28), (0.14, 0.028, 0.22), m_steel, col_shell, bevel=0.008)
    add_box("Intercom_Screen", (1.55, -3.758, 1.31), (0.095, 0.008, 0.11), m_cove, col_shell, bevel=0.002)

    # Architectural fluted wood feature accent wall strip along South entry foyer
    for i in range(10):
        fx = 1.78 + i * 0.068
        add_box(f"Entry_Slat_{i}", (fx, -3.765, 1.52), (0.032, 0.045, 3.04), m_walnut_warm, col_shell, bevel=0.005)

    # ===== PANORAMIC BAY WINDOWS & STRUCTURAL MULLIONS (Ref 3 inspired!) =====
    # Low warm oak window seat sill running seamlessly around the prow
    seat_h = 0.36
    seat_d = 0.56
    # Center seat
    add_box("WindowSeat_Center", (0.0, 3.85 - seat_d/2, seat_h - 0.03), (6.55, seat_d, 0.06), m_walnut_warm, col_win, bevel=0.012)
    add_box("WindowSeat_Base_C", (0.0, 3.85 - seat_d/2 + 0.05, (seat_h - 0.06)/2), (6.45, seat_d - 0.10, seat_h - 0.06), m_walnut, col_win, bevel=0.006)
    # Recessed brass ventilation grilles along window seat front
    for vx in (-2.0, 0.0, 2.0):
        add_box(f"Seat_Vent_{vx}", (vx, 3.85 - seat_d + 0.03, 0.12), (0.55, 0.02, 0.06), m_brass, col_win, bevel=0.003)

    # Angled wing window sills
    ang_nw = math.atan2(3.85 - 2.55, -3.25 - (-5.80))
    len_wing = math.hypot(2.55, 1.30)
    add_box("WindowSeat_NW", (-4.42, 3.02, seat_h - 0.03), (len_wing + 0.12, seat_d, 0.06), m_walnut_warm, col_win, bevel=0.012, rot_z=ang_nw)
    add_box("WindowSeat_NW_Base", (-4.42, 3.07, (seat_h - 0.06)/2), (len_wing + 0.02, seat_d - 0.12, seat_h - 0.06), m_walnut, col_win, bevel=0.006, rot_z=ang_nw)

    ang_ne = math.atan2(2.55 - 3.85, 5.80 - 3.25)
    add_box("WindowSeat_NE", (4.42, 3.02, seat_h - 0.03), (len_wing + 0.12, seat_d, 0.06), m_walnut_warm, col_win, bevel=0.012, rot_z=ang_ne)
    add_box("WindowSeat_NE_Base", (4.42, 3.07, (seat_h - 0.06)/2), (len_wing + 0.02, seat_d - 0.12, seat_h - 0.06), m_walnut, col_win, bevel=0.006, rot_z=ang_ne)

    # Structural angled steel columns (Ref 3 futuristic silhouette framing the skyline!)
    add_beam_between("Prow_Col_NW_Outer", (-5.80, 2.55, 0.0), (-5.50, 2.40, H), 0.18, 0.18, m_steel, col_win, bevel=0.012)
    add_beam_between("Prow_Col_NW_Inner", (-3.25, 3.85, 0.0), (-3.15, 3.70, H), 0.15, 0.15, m_steel, col_win, bevel=0.012)
    add_beam_between("Prow_Col_NE_Inner", (3.25, 3.85, 0.0), (3.15, 3.70, H), 0.15, 0.15, m_steel, col_win, bevel=0.012)
    add_beam_between("Prow_Col_NE_Outer", (5.80, 2.55, 0.0), (5.50, 2.40, H), 0.18, 0.18, m_steel, col_win, bevel=0.012)
    # Slim intermediate vertical mullions keeping center cathedral view wide and unobstructed!
    add_box("Mullion_C_L", (-1.85, 3.85, 1.90), (0.06, 0.10, 3.12), m_steel, col_win, bevel=0.006)
    add_box("Mullion_C_R", (1.85, 3.85, 1.90), (0.06, 0.10, 3.12), m_steel, col_win, bevel=0.006)
    # Top/bottom header rails along bay
    add_box("Mullion_Top_C", (0.0, 3.82, 3.22), (6.58, 0.16, 0.14), m_steel, col_win, bevel=0.008)
    add_box("Mullion_Bot_C", (0.0, 3.85, seat_h + 0.03), (6.56, 0.14, 0.08), m_steel, col_win, bevel=0.006)
    # Transom bar near top (2.78m) for architectural scale
    add_box("Mullion_Transom_C", (0.0, 3.85, 2.86), (6.52, 0.07, 0.055), m_steel, col_win, bevel=0.005)
    # Angled headers/transoms
    add_beam_between("Mullion_Top_NW", (-5.78, 2.55, 3.22), (-3.25, 3.85, 3.22), 0.14, 0.14, m_steel, col_win, bevel=0.008)
    add_beam_between("Mullion_Top_NE", (3.25, 3.85, 3.22), (5.78, 2.55, 3.22), 0.14, 0.14, m_steel, col_win, bevel=0.008)
    add_beam_between("Mullion_Transom_NW", (-5.78, 2.55, 2.86), (-3.25, 3.85, 2.86), 0.06, 0.05, m_steel, col_win, bevel=0.005)
    add_beam_between("Mullion_Transom_NE", (3.25, 3.85, 2.86), (5.78, 2.55, 2.86), 0.06, 0.05, m_steel, col_win, bevel=0.005)
    # West corner window mullions
    add_box("Mullion_West_M", (-5.80, 1.50, 1.88), (0.09, 0.05, 2.95), m_steel, col_win, bevel=0.005)
    add_box("Mullion_West_Top", (-5.80, 1.50, 3.05), (0.14, 2.12, 0.10), m_steel, col_win, bevel=0.006)
    add_box("Mullion_West_Bot", (-5.80, 1.50, 0.42), (0.14, 2.12, 0.06), m_steel, col_win, bevel=0.005)
    add_box("West_Window_Sill", (-5.68, 1.50, 0.40), (0.30, 2.16, 0.04), m_walnut_warm, col_win, bevel=0.008)

    # Glass panes (named clearly so Three.js replaces their material with custom TSL rainy-glass shader!)
    add_box("Glass_Panoramic_Center", (0.0, 3.86, 1.80), (6.50, 0.02, 2.88), m_glass_win, col_win, bevel=0.0)
    add_box("Glass_Panoramic_NW", (-4.525, 3.20, 1.80), (len_wing, 0.02, 2.88), m_glass_win, col_win, bevel=0.0, rot_z=ang_nw)
    add_box("Glass_Panoramic_NE", (4.525, 3.20, 1.80), (len_wing, 0.02, 2.88), m_glass_win, col_win, bevel=0.0, rot_z=ang_ne)
    add_box("Glass_West_Side", (-5.80, 1.50, 1.74), (0.02, 2.10, 2.66), m_glass_win, col_win, bevel=0.0)

    # ===== EXTERIOR WET TERRACE & GLASS BALUSTRADE =====
    terrace_pts = [
        (-7.1, 2.2),
        (-6.2, 2.55),
        (-3.5, 5.45),
        (3.5, 5.45),
        (6.2, 2.55),
        (7.1, 2.2),
        (7.1, 3.3),
        (3.8, 5.85),
        (-3.8, 5.85),
        (-7.1, 3.3),
    ]
    # Solid lower ledge spanning right outside the window prow
    deck_pts = [
        (-6.8, 0.2),
        (-6.8, 3.25),
        (-3.75, 5.65),
        (3.75, 5.65),
        (6.8, 3.25),
        (6.8, 0.2),
    ]
    add_poly_prism("Exterior_Terrace_Deck", deck_pts, -0.55, -0.05, m_wet_stone, col_ext, uv_scale=0.45)
    # Railing along outer perimeter
    rail_segs = [
        ((-6.65, 3.20), (-3.68, 5.55)),
        ((-3.68, 5.55), (3.68, 5.55)),
        ((3.68, 5.55), (6.65, 3.20)),
    ]
    for idx, (a, b) in enumerate(rail_segs):
        mid = ((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)
        length = math.hypot(b[0] - a[0], b[1] - a[1])
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        add_box(f"Rail_Curb_{idx}", (mid[0], mid[1], 0.04), (length, 0.14, 0.18), m_steel, col_ext, bevel=0.01, rot_z=ang)
        add_box(f"Rail_Glass_{idx}", (mid[0], mid[1], 0.56), (length, 0.02, 0.88), m_rail_glass, col_ext, bevel=0.0, rot_z=ang)
        add_box(f"Rail_Top_{idx}", (mid[0], mid[1], 1.01), (length, 0.07, 0.04), m_steel, col_ext, bevel=0.008, rot_z=ang)
        # Subtle warm perimeter uplight strips on terrace floor
        add_box(f"Terrace_Strip_{idx}", (mid[0], mid[1] - 0.18 if idx == 1 else mid[1], -0.045), (length * 0.82, 0.04, 0.015), m_cove, col_ext, bevel=0.002, rot_z=ang)

    # ===== BEDROOM ARCHITECTURAL PLATFORM & FLUTED SCREEN =====
    # Raised +0.20m warm oak platform in SW corner
    add_box("Bedroom_Platform", (-4.02, -2.18, 0.115), (3.56, 3.26, 0.17), m_oak, col_bedroom, bevel=0.012, uv_scale=0.45)
    add_box("Bedroom_ToeKick", (-4.06, -2.22, 0.015), (3.42, 3.12, 0.03), m_walnut, col_bedroom, bevel=0.004)
    # Recessed warm step LED glow along front & right edges of bedroom platform
    add_box("Bedroom_StepLED_East", (-2.28, -2.18, 0.042), (0.025, 3.10, 0.02), m_cove, col_bedroom, bevel=0.002)
    add_box("Bedroom_StepLED_North", (-4.02, -0.58, 0.042), (3.40, 0.025, 0.02), m_cove, col_bedroom, bevel=0.002)

    # Fluted walnut privacy divider along South-East edge of bedroom (leaves open entrance North side!)
    add_box("Divider_TopRail", (-2.28, -2.92, 3.04), (0.09, 1.72, 0.06), m_walnut, col_bedroom, bevel=0.008)
    add_box("Divider_BotRail", (-2.28, -2.92, 0.22), (0.09, 1.72, 0.04), m_walnut, col_bedroom, bevel=0.006)
    for i in range(18):
        sy = -3.72 + i * 0.092
        add_box(f"Divider_Slat_{i}", (-2.28, sy, 1.63), (0.045, 0.042, 2.78), m_walnut_warm, col_bedroom, bevel=0.008)

    # Cozy horizontal headboard wood-paneling backdrop on West bedroom wall
    add_box("Bedroom_Headboard_Panel", (-5.75, -2.20, 1.40), (0.06, 3.10, 2.40), m_walnut, col_bedroom, bevel=0.01)
    for i in range(12):
        by = -3.62 + i * 0.258
        add_box(f"Bedroom_WallStrip_{i}", (-5.71, by, 1.40), (0.022, 0.14, 2.28), m_walnut_warm, col_bedroom, bevel=0.006)

    # ===== OPEN KITCHEN (SE corner, inspired by Ref 2 muted teal & warm wood!) =====
    # Peninsula island (X: 2.35..4.65, Y: -1.35)
    add_box("Kitchen_Island_Body", (3.50, -1.35, 0.42), (2.28, 0.72, 0.84), m_sage, col_kitchen, bevel=0.012)
    add_box("Kitchen_Island_Toe", (3.50, -1.35, 0.04), (2.22, 0.62, 0.08), m_steel, col_kitchen, bevel=0.004)
    # Cabinet door reveals on kitchen-facing side (-Y) & fluted panels on living-facing side (+Y)
    for i in range(18):
        fx = 2.45 + i * 0.122
        add_box(f"Island_Flute_{i}", (fx, -0.985, 0.44), (0.06, 0.025, 0.76), m_sage, col_kitchen, bevel=0.006)
    # Thick chamfered terrazzo countertop with slight seating overhang on +Y side
    add_box("Kitchen_Island_Top", (3.50, -1.28, 0.875), (2.38, 0.90, 0.06), m_terrazzo, col_kitchen, bevel=0.012, uv_scale=0.6)
    # Undermount dark sink basin & brushed brass gooseneck faucet
    add_box("Kitchen_Sink_Rim", (3.25, -1.35, 0.902), (0.58, 0.42, 0.012), m_steel, col_kitchen, bevel=0.004)
    add_box("Kitchen_Sink_Basin", (3.25, -1.35, 0.855), (0.50, 0.34, 0.09), m_steel, col_kitchen, bevel=0.004)
    add_cyl("Faucet_Base", (3.25, -1.58, 0.94), 0.026, 0.08, m_brass, col_kitchen, segs=20, bevel=0.004)
    add_cyl("Faucet_Stem", (3.25, -1.58, 1.07), 0.012, 0.22, m_brass, col_kitchen, segs=18)
    # Curved faucet spout arc using smooth overlapping cylinders + sphere joints
    arc_n = 24
    for k in range(arc_n):
        t0 = (k / arc_n) * math.pi
        t1 = ((k + 1) / arc_n) * math.pi
        p0 = (3.25, -1.58 + (1 - math.cos(t0)) * 0.095, 1.17 + math.sin(t0) * 0.095)
        p1 = (3.25, -1.58 + (1 - math.cos(t1)) * 0.095, 1.17 + math.sin(t1) * 0.095)
        add_cyl(f"Faucet_Seg_{k}", ((p0[0]+p1[0])*0.5, (p0[1]+p1[1])*0.5, (p0[2]+p1[2])*0.5), 0.0115, 0.018, m_brass, col_kitchen, segs=16, rot=(t0 - math.pi*0.5, 0, 0))
        if k > 0:
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.0115)
            jm = bpy.data.meshes.new(f"Faucet_J_{k}")
            bm.to_mesh(jm); bm.free()
            for p in jm.polygons: p.use_smooth = True
            jo = bpy.data.objects.new(f"Faucet_J_{k}", jm)
            jo.location = p0; jo.data.materials.append(m_brass); link_obj(jo, col_kitchen)
    add_cyl("Faucet_Handle", (3.31, -1.58, 0.96), 0.007, 0.09, m_brass, col_kitchen, segs=12, rot=(0, math.pi * 0.45, 0))

    # Back counter run along East wall (X: 5.10..5.78, Y: -1.35..-2.88)
    add_box("Kitchen_Back_Body", (5.42, -2.14, 0.42), (0.68, 1.56, 0.84), m_sage, col_kitchen, bevel=0.012)
    add_box("Kitchen_Back_Toe", (5.46, -2.14, 0.04), (0.60, 1.50, 0.08), m_steel, col_kitchen, bevel=0.004)
    add_box("Kitchen_Back_Top", (5.41, -2.14, 0.875), (0.72, 1.60, 0.06), m_terrazzo, col_kitchen, bevel=0.012, uv_scale=0.6)
    # Cabinet drawer panels & brass pulls
    for i, dy in enumerate((-1.68, -2.14, -2.60)):
        add_box(f"Kitchen_DrawerTop_{i}", (5.07, dy, 0.70), (0.025, 0.42, 0.16), m_sage, col_kitchen, bevel=0.006)
        add_box(f"Kitchen_DrawerBot_{i}", (5.07, dy, 0.36), (0.025, 0.42, 0.46), m_sage, col_kitchen, bevel=0.006)
        add_box(f"Kitchen_PullTop_{i}", (5.045, dy, 0.70), (0.015, 0.12, 0.016), m_brass, col_kitchen, bevel=0.004)
        add_box(f"Kitchen_PullBot_{i}", (5.045, dy, 0.50), (0.015, 0.12, 0.016), m_brass, col_kitchen, bevel=0.004)
    # Recessed ceramic tile backsplash behind back counter
    add_box("Kitchen_Backsplash", (5.76, -2.14, 1.24), (0.03, 1.62, 0.68), m_terrazzo, col_kitchen, bevel=0.004, uv_scale=1.2)
    # Flush induction cooktop
    add_box("Kitchen_Cooktop", (5.38, -2.16, 0.908), (0.48, 0.62, 0.012), m_dark_glass, col_kitchen, bevel=0.004)
    for r_y in (-2.00, -2.32):
        add_cyl(f"Hob_Ring_{r_y}", (5.38, r_y, 0.916), 0.10, 0.004, m_brass, col_kitchen, segs=24)
    # Two floating oak wall shelves with warm under-shelf LED strips
    for idx, sz in enumerate((1.58, 2.02)):
        add_box(f"Kitchen_Shelf_{idx}", (5.60, -2.08, sz), (0.30, 1.48, 0.045), m_walnut_warm, col_kitchen, bevel=0.008)
        add_box(f"Kitchen_ShelfLED_{idx}", (5.62, -2.08, sz - 0.025), (0.03, 1.38, 0.012), m_cove, col_kitchen, bevel=0.002)

    # Retro-futuristic rounded muted-teal refrigerator (Ref 2 homage!)
    add_box("Fridge_Body", (5.34, -3.32, 0.98), (0.72, 0.78, 1.92), m_sage_fridge, col_kitchen, bevel=0.065, segs=4)
    add_box("Fridge_Seam", (4.975, -3.32, 1.22), (0.02, 0.74, 0.016), m_steel, col_kitchen, bevel=0.002)
    add_box("Fridge_Handle_Top", (4.94, -3.02, 1.48), (0.035, 0.028, 0.30), m_brass, col_kitchen, bevel=0.01)
    add_box("Fridge_Handle_Bot", (4.94, -3.02, 0.92), (0.035, 0.028, 0.34), m_brass, col_kitchen, bevel=0.01)
    add_box("Fridge_LogoStrip", (4.975, -3.32, 1.72), (0.012, 0.16, 0.024), m_brass, col_kitchen, bevel=0.005)
    # Fridge feet
    for fx in (5.08, 5.58):
        for fy in (-3.04, -3.60):
            add_cyl(f"Fridge_Foot_{fx}_{fy}", (fx, fy, 0.02), 0.03, 0.04, m_steel, col_kitchen, segs=12)

    # ===== BUILT-IN ARCHITECTURAL HOLLOW BOOKSHELVES & ALCOVE (East Wall NE) =====
    # Hollow open cabinet bays (left cheek, right cheek, back panel, top cap, plinth + open lit shelves!)
    for side, yc in (("S", 0.12), ("N", 2.18)):
        add_box(f"Bookcase_Back_{side}", (5.74, yc, 1.52), (0.04, 0.58, 3.04), m_walnut, col_books, bevel=0.005)
        add_box(f"Bookcase_SideL_{side}", (5.56, yc - 0.275, 1.52), (0.38, 0.032, 3.04), m_walnut, col_books, bevel=0.006)
        add_box(f"Bookcase_SideR_{side}", (5.56, yc + 0.275, 1.52), (0.38, 0.032, 3.04), m_walnut, col_books, bevel=0.006)
        add_box(f"Bookcase_Base_{side}", (5.56, yc, 0.08), (0.36, 0.56, 0.16), m_walnut, col_books, bevel=0.006)
        add_box(f"Bookcase_Top_{side}", (5.56, yc, 3.02), (0.38, 0.58, 0.04), m_walnut, col_books, bevel=0.006)
        for sz in (0.48, 0.94, 1.40, 1.88, 2.36, 2.78):
            add_box(f"Bookcase_Shelf_{side}_{sz}", (5.56, yc, sz), (0.35, 0.53, 0.030), m_walnut_warm, col_books, bevel=0.005)
            add_box(f"Bookcase_LED_{side}_{sz}", (5.43, yc, sz - 0.017), (0.018, 0.48, 0.008), m_cove, col_books, bevel=0.002)
    # Upper floating display shelves spanning the central turntable alcove
    for sz in (1.96, 2.42):
        add_box(f"Alcove_Shelf_{sz}", (5.56, 1.15, sz), (0.30, 1.50, 0.036), m_walnut_warm, col_books, bevel=0.006)
        add_box(f"Alcove_LED_{sz}", (5.46, 1.15, sz - 0.020), (0.02, 1.42, 0.009), m_cove, col_books, bevel=0.002)
    # Warm paneled alcove backing
    add_box("Alcove_BackPanel", (5.74, 1.15, 1.52), (0.04, 1.54, 3.04), m_walnut, col_books, bevel=0.006)

    # Save blend & export GLB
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
