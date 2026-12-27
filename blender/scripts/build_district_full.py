"""
Ember City Phase 3 Overhaul — Tide District (潮汐街区) Full Blender Generator v2 (Blender 5.3.1).
Delivers:
  1. 4 genuinely distinct architectural languages (NO repetitive window grids!)
  2. Hero 2-Story Eastern Timber Ramen Pavilion (direct homage to Reference Image 3!)
  3. 5th hero storefront: Old Book & Vinyl Store ("静雨旧书与黑胶") overlooking Tide Main St!
  4. Intimate layered Tide Alley ("汐影巷" — awnings, izakaya glow, wires, lanterns — Ref 1 & 4!)
  5. Grand Art-Deco Sunken Astrolabe Plaza & open Cathedral Vista (direct homage to Ref 6!):
     - Concentric radiating stone & inlaid brushed-brass rings
     - Wide twin fluted light pylons replacing the axis-blocking gate!
     - Continuous forecourt ground + skyline backdrop so Cathedral NEVER floats!
  6. Leaner GLB footprint (rear hidden faces stripped -> target < 9 MB district_buildings.glb!)
"""
import importlib
import json
import math
import os
import random
import sys
import bpy
from mathutils import Vector, Euler

SCRIPT_DIR = r"E:\01_游戏娱乐\Three\ember-city\blender\scripts"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import district_lib as dl
importlib.reload(dl)

OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\models"
OUT_BLEND = r"E:\01_游戏娱乐\Three\ember-city\blender\ember_city_tide_district.blend"
OUT_META = os.path.join(OUT_DIR, "district_meta.json")
SCREEN_DIR = r"E:\01_游戏娱乐\Three\ember-city\tests\screenshots"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SCREEN_DIR, exist_ok=True)


def build_palette():
    return {
        'deco': dl.make_mat('TD_Wall_Deco', (0.30, 0.30, 0.36), roughness=0.78),
        'brick': dl.make_mat('TD_Wall_Brick', (0.38, 0.22, 0.19), roughness=0.88),
        'terracotta': dl.make_mat('TD_Wall_Terracotta', (0.46, 0.28, 0.22), roughness=0.84),
        'concrete': dl.make_mat('TD_Wall_Concrete', (0.26, 0.29, 0.36), roughness=0.84),
        'concrete_base': dl.make_mat('TD_ConcreteBase', (0.17, 0.19, 0.26), roughness=0.82),
        'modern_glass': dl.make_mat('TD_Wall_Modern', (0.12, 0.17, 0.28), roughness=0.26, metallic=0.45),
        'tenement': dl.make_mat('TD_Wall_Tenement', (0.27, 0.29, 0.34), roughness=0.88),
        'civic': dl.make_mat('TD_Wall_Civic', (0.48, 0.45, 0.42), roughness=0.76),
        'trim_stone': dl.make_mat('TD_Trim_Stone', (0.42, 0.41, 0.43), roughness=0.74),
        'trim_dark': dl.make_mat('TD_Trim_Dark', (0.14, 0.16, 0.22), roughness=0.60, metallic=0.25),
        'metal_dark': dl.make_mat('TD_Metal_Dark', (0.10, 0.12, 0.17), roughness=0.44, metallic=0.70),
        'pipe': dl.make_mat('TD_Pipe', (0.22, 0.25, 0.32), roughness=0.52, metallic=0.62),
        'ac_grey': dl.make_mat('TD_AC_Grey', (0.44, 0.47, 0.52), roughness=0.56, metallic=0.35),
        'brass': dl.make_mat('TD_Brass', (0.78, 0.60, 0.32), roughness=0.30, metallic=0.86),
        'roof_tile': dl.make_mat('TD_Roof_Tile', (0.16, 0.19, 0.25), roughness=0.72, metallic=0.10),

        'asphalt': dl.make_mat('TD_Asphalt', (0.10, 0.12, 0.16), roughness=0.58),
        'sidewalk': dl.make_mat('TD_Sidewalk', (0.24, 0.26, 0.31), roughness=0.78),
        'cobble': dl.make_mat('TD_Cobble', (0.22, 0.22, 0.26), roughness=0.72),
        'plaza_stone': dl.make_mat('TD_PlazaStone', (0.35, 0.37, 0.42), roughness=0.70),
        'water': dl.make_mat('TD_Water', (0.04, 0.10, 0.18), roughness=0.10, metallic=0.18),
        'paint_line': dl.make_mat('TD_RoadLine', (0.58, 0.56, 0.52), roughness=0.82),
        'safety_yellow': dl.make_mat('TD_SafetyYellow', (0.78, 0.60, 0.20), roughness=0.62),

        'wood_oak': dl.make_mat('TD_Wood_Oak', (0.48, 0.32, 0.20), roughness=0.54),
        'wood_walnut': dl.make_mat('TD_Wood_Walnut', (0.24, 0.15, 0.10), roughness=0.50),
        'plaster_warm': dl.make_mat('TD_Plaster_Warm', (0.72, 0.65, 0.56), roughness=0.90),
        'tile_garage': dl.make_mat('TD_Tile_Garage', (0.21, 0.23, 0.28), roughness=0.64),
        'fabric_cream': dl.make_mat('TD_Fabric_Cream', (0.78, 0.72, 0.64), roughness=0.92),
        'fabric_terracotta': dl.make_mat('TD_Fabric_Terra', (0.64, 0.28, 0.20), roughness=0.90),
        'fabric_teal': dl.make_mat('TD_Fabric_Teal', (0.20, 0.42, 0.40), roughness=0.90),

        'glass_clear': dl.make_mat('TD_Glass_Clear', (0.38, 0.54, 0.72), roughness=0.06, metallic=0.14),
        'win_dark': dl.make_mat('TD_Win_Dark', (0.06, 0.09, 0.16), roughness=0.18, metallic=0.55),
        'awning_terracotta': dl.make_mat('TD_Awning_Terra', (0.56, 0.22, 0.18), roughness=0.80),
        'awning_teal': dl.make_mat('TD_Awning_Teal', (0.16, 0.38, 0.40), roughness=0.78),
        'awning_amber': dl.make_mat('TD_Awning_Amber', (0.66, 0.42, 0.18), roughness=0.78),
        'noren_red': dl.make_mat('TD_Noren_Red', (0.14, 0.20, 0.34), roughness=0.90),

        'win_warm': dl.make_mat('TD_Win_Warm', (0.98, 0.74, 0.40), roughness=0.4, emission=(0.98, 0.70, 0.36), emission_strength=1.8),
        'win_soft': dl.make_mat('TD_Win_Soft', (0.96, 0.84, 0.64), roughness=0.4, emission=(0.96, 0.80, 0.58), emission_strength=1.25),
        'win_cool': dl.make_mat('TD_Win_Cool', (0.52, 0.78, 0.94), roughness=0.4, emission=(0.50, 0.76, 0.94), emission_strength=1.25),
        'lantern_amber': dl.make_mat('TD_Lantern_Amber', (1.0, 0.68, 0.28), roughness=0.4, emission=(1.0, 0.64, 0.24), emission_strength=2.8),
        'lantern_red': dl.make_mat('TD_Lantern_Red', (0.96, 0.34, 0.24), roughness=0.4, emission=(0.98, 0.30, 0.20), emission_strength=2.5),
        'neon_cyan': dl.make_mat('TD_Neon_Cyan', (0.30, 0.86, 0.84), roughness=0.3, emission=(0.28, 0.88, 0.86), emission_strength=2.4),
        'neon_rose': dl.make_mat('TD_Neon_Rose', (0.92, 0.40, 0.54), roughness=0.3, emission=(0.92, 0.38, 0.52), emission_strength=2.2),

        'crate_green': dl.make_mat('TD_Crate_Green', (0.20, 0.38, 0.24), roughness=0.72),
        'crate_amber': dl.make_mat('TD_Crate_Amber', (0.58, 0.38, 0.18), roughness=0.76),
        'planter_foliage': dl.make_mat('TD_Foliage', (0.18, 0.34, 0.22), roughness=0.84),
        'sky_facade': dl.make_mat('TD_Sky_Facade', (0.11, 0.14, 0.22), roughness=0.65, metallic=0.25),
        'lamp_glow': dl.make_mat('TD_Lamp_Glow', (1.0, 0.84, 0.56), roughness=0.2, emission=(1.0, 0.82, 0.50), emission_strength=3.4),
        'steam_pipe': dl.make_mat('TD_Grate', (0.16, 0.18, 0.22), roughness=0.55, metallic=0.75),
    }


def export_collection(col, filename):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in col.all_objects:
        obj.select_set(True)
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
    )
    size_kb = os.path.getsize(path) // 1024
    print(f"[EXPORT] {filename} ({size_kb} KB, {len(col.all_objects)} objs)")
    return size_kb


def build_all():
    rng = random.Random(20261227)
    dl.clear_scene_keep_addon()
    mats = build_palette()

    col_ground = dl.ensure_collection('District_Ground')
    col_build = dl.ensure_collection('District_Buildings')
    col_int = dl.ensure_collection('District_Interiors')
    col_props = dl.ensure_collection('District_Props')
    col_sky = dl.ensure_collection('District_Skyline')

    bg = dl.MeshBatcher(col_ground, 'Ground', uv_scale=0.18)
    bb = dl.MeshBatcher(col_build, 'Bldg', uv_scale=0.22)
    bi = dl.MeshBatcher(col_int, 'Int', uv_scale=0.35)
    bp = dl.MeshBatcher(col_props, 'Prop', uv_scale=0.45)
    bs = dl.MeshBatcher(col_sky, 'Sky', uv_scale=0.12)

    meta = {
        'spawnFromApartment': [0.0, 1.78, 60.4],
        'spawnFromApartmentTarget': [0.0, 4.2, -40.0],
        'spawnFromCathedral': [0.0, 1.78, -51.5],
        'spawnFromCathedralTarget': [0.0, 3.0, 18.0],
        'elevatorTrigger': [0.0, 0.16, 70.8],
        'cathedralGateTrigger': [0.0, 0.16, -55.0],
        'skywalkLiftGround': [17.8, 0.16, 11.2],
        'skywalkLiftTop': [17.8, 6.40, 11.2],
        'signs': [],
        'streetLamps': [],
        'lanternPositions': [],
        'steamVents': [],
        'seats': [],
        'shops': {},
        'npcs': {},
        'plazaSculpture': [17.6, 0.16, -4.0],
        'astrolabeCenter': [0.0, -1.20, -40.0],
        'trees': [],
        'palmTrees': [],
        'blossomTrees': [],
        'skywalkCurve': [],
        'trafficLanes': [],
        'colliders': [],
        'presets': [],
    }

    # =========================================================================
    # 1. GROUND, MAIN STREET, ALLEYS, POCKET PLAZA, SUNKEN PLAZA, SKYWALK
    # =========================================================================
    bg.add_box((0, 0, -2.1), (460, 480, 0.4), mats['concrete_base'])

    # Tide Main Street Wet Asphalt Roadway (X: -3.6..+3.6, Blender Y: -64..+26)
    bg.add_box((0, -19.0, -0.05), (7.6, 92.0, 0.10), mats['asphalt'])
    for by in range(-58, 22, 6):
        bg.add_box((0.0, by, 0.012), (0.14, 2.8, 0.012), mats['paint_line'])
    for c_by in (-48.0, -14.0, 22.0):
        for sx in range(-3, 4):
            bg.add_box((sx * 0.92, c_by, 0.013), (0.48, 2.6, 0.014), mats['paint_line'])

    # Raised Sidewalks (Z = +0.16 top!)
    bg.add_box((-6.2, -19.0, 0.08), (5.2, 92.0, 0.16), mats['sidewalk'])
    bg.add_box((6.2, -19.0, 0.08), (5.2, 92.0, 0.16), mats['sidewalk'])
    bg.add_box((-3.62, -19.0, 0.095), (0.24, 92.0, 0.19), mats['trim_stone'])
    bg.add_box((3.62, -19.0, 0.095), (0.24, 92.0, 0.19), mats['trim_stone'])

    for gy in (-52, -32, -8, 12):
        for sx in (-3.25, 3.25):
            bp.add_box((sx, gy, 0.015), (0.48, 0.85, 0.03), mats['steam_pipe'])
    for my in (-38, -2, 16):
        mx = 0.8 if my != -2 else -1.1
        bp.add_cylinder((mx, my, 0.01), (mx, my, 0.03), 0.42, 0.42, 12, mats['steam_pipe'])
        meta['steamVents'].append(dl.b2t(mx, my, 0.10))

    bg.add_box((0, -63.0, 0.08), (48.0, 14.0, 0.16), mats['plaza_stone'])
    bg.add_box((-26.4, -19.0, 0.08), (35.2, 92.0, 0.16), mats['cobble'])
    bg.add_box((31.4, -19.0, 0.08), (45.2, 92.0, 0.16), mats['cobble'])

    # --- Pocket Rest Plaza ("雨息庭院") ---
    bg.add_box((18.4, 3.75, 0.09), (19.6, 20.6, 0.16), mats['plaza_stone'])
    bp.add_box((17.6, 4.0, 0.34), (5.8, 5.8, 0.36), mats['trim_dark'], bevel=0.04)
    bp.add_box((17.6, 4.0, 0.44), (5.1, 5.1, 0.12), mats['water'])
    sc_cx, sc_cy = 17.6, 4.0
    bp.add_cylinder((sc_cx, sc_cy, 0.44), (sc_cx, sc_cy, 1.28), 0.78, 0.52, 16, mats['trim_dark'])
    bp.add_cylinder((sc_cx, sc_cy, 1.28), (sc_cx, sc_cy, 1.46), 0.62, 0.62, 16, mats['brass'])
    bp.add_cylinder((sc_cx, sc_cy, 1.46), (sc_cx, sc_cy, 4.86), 0.095, 0.095, 10, mats['brass'])
    bp.add_sphere((sc_cx, sc_cy, 4.92), 0.14, mats['brass'], segs=10, rings=8)
    for ang in (0.0, 1.05):
        n_seg, rr, prev = 32, (1.65 if ang == 0 else 1.25), None
        for i in range(n_seg + 1):
            t = (i / n_seg) * math.tau
            v = Euler((0.28, ang, 0.6), 'XYZ').to_matrix() @ Vector((math.cos(t) * rr, 0.0, math.sin(t) * rr)) + Vector((sc_cx, sc_cy, 3.2))
            if prev is not None:
                bp.add_cylinder(prev, v, 0.075, 0.075, 8, mats['brass'])
            prev = v
    for bx, by, bw, bd in [(12.2, 4.0, 1.1, 4.4), (23.0, 4.0, 1.1, 4.4), (17.6, 9.6, 4.4, 1.1), (17.6, -1.6, 4.4, 1.1)]:
        bp.add_box((bx, by, 0.34), (bw, bd, 0.36), mats['trim_stone'])
        bp.add_box((bx, by, 0.55), (bw - 0.12, bd - 0.12, 0.08), mats['wood_oak'])
    meta['seats'].extend([
        {'id': 'pocket_bench_w', 'label': '雨息庭院木椅', 'pos': dl.b2t(12.2, 4.0, 0.56), 'eye': dl.b2t(12.2, 4.0, 1.22), 'look': dl.b2t(17.6, 4.0, 2.4)},
        {'id': 'pocket_bench_e', 'label': '雨息庭院木椅', 'pos': dl.b2t(23.0, 4.0, 0.56), 'eye': dl.b2t(23.0, 4.0, 1.22), 'look': dl.b2t(17.6, 4.0, 2.4)},
        {'id': 'pocket_bench_s', 'label': '雨息庭院石凳', 'pos': dl.b2t(17.6, -1.6, 0.56), 'eye': dl.b2t(17.6, -1.6, 1.22), 'look': dl.b2t(17.6, 4.0, 2.6)},
    ])
    for idx_t, (tx, ty) in enumerate([(11.8, 9.8), (23.6, 9.8), (11.8, -1.8), (23.6, -1.8)]):
        bp.add_box((tx, ty, 0.36), (2.2, 2.2, 0.42), mats['trim_stone'], bevel=0.03)
        bp.add_box((tx, ty, 0.56), (1.85, 1.85, 0.08), mats['planter_foliage'])
        if idx_t % 2 == 0:
            meta['blossomTrees'].append(dl.b2t(tx, ty, 0.56))
        else:
            meta['trees'].append(dl.b2t(tx, ty, 0.56))

    # --- Sunken Art-Deco Astrolabe Plaza (DIRECT HOMAGE TO REFERENCE IMAGE 6!!) ---
    bg.add_box((0, 40.0, -1.30), (36.0, 30.0, 0.20), mats['plaza_stone'])
    # Concentric radiating Art-Deco inlaid brass & stone paving rings on sunken plaza floor!
    for r_ring, rw, mat_r in [(10.8, 0.26, mats['brass']), (12.6, 0.90, mats['trim_stone']), (13.3, 0.16, mats['neon_cyan'])]:
        n_r = 40
        for i in range(n_r):
            a = (i / n_r) * math.tau
            seg_l = 2.0 * r_ring * math.sin(math.pi / n_r) + 0.06
            bg.add_box((math.cos(a) * r_ring, 40.0 + math.sin(a) * r_ring, -1.19), (rw, seg_l, 0.04), mat_r, rot_euler=(0, 0, a))
    # 8 Radiating brass/stone walkways from circular pool edge across sunken terrace
    for i in range(8):
        a = (i / 8.0) * math.tau
        bg.add_box((math.cos(a) * 11.4, 40.0 + math.sin(a) * 11.4, -1.185), (4.2, 0.22, 0.04), mats['brass'], rot_euler=(0, 0, a))

    # Circular reflecting pool + hollow granite coping ring + subtle glowing teal inner lip!
    bg.add_cylinder((0, 40.0, -1.24), (0, 40.0, -1.16), 9.2, 9.2, 40, mats['trim_dark'])
    bg.add_cylinder((0, 40.0, -1.20), (0, 40.0, -1.12), 8.8, 8.8, 40, mats['water'])
    n_cop = 36
    for i in range(n_cop):
        am = ((i + 0.5) / n_cop) * math.tau
        seg_l = 2.0 * 9.35 * math.sin(math.pi / n_cop) + 0.06
        bg.add_box((math.cos(am) * 9.35, 40.0 + math.sin(am) * 9.35, -1.10), (0.95, seg_l, 0.24), mats['trim_stone'], rot_euler=(0, 0, am))
        bg.add_box((math.cos(am) * 8.86, 40.0 + math.sin(am) * 8.86, -1.07), (0.10, seg_l * 0.96, 0.04), mats['neon_cyan'], rot_euler=(0, 0, am))
    bg.add_cylinder((0, 40.0, -1.18), (0, 40.0, -0.96), 3.6, 3.6, 28, mats['trim_stone'])
    bg.add_cylinder((0, 40.0, -0.96), (0, 40.0, -0.90), 3.1, 3.1, 24, mats['brass'])
    # Grand Astrolabe Clock Sculpture + interlocking outer brass celestial meridian ring!
    bp.add_cylinder((0, 40.0, -0.90), (0, 40.0, 0.35), 1.95, 1.40, 16, mats['trim_dark'])
    bp.add_cylinder((0, 40.0, 0.35), (0, 40.0, 0.55), 1.48, 1.48, 16, mats['brass'])
    bp.add_cylinder((0, 40.0, 0.55), (0, 40.0, 1.08), 1.02, 0.84, 16, mats['trim_stone'])
    bp.add_cylinder((0, 40.0, 1.08), (0, 40.0, 1.24), 0.90, 0.90, 16, mats['brass'])
    bp.add_cylinder((0, 40.0, 1.24), (0, 40.0, 3.10), 0.36, 0.28, 10, mats['trim_dark'])
    bp.add_cylinder((0, 39.88, 3.95), (0, 40.12, 3.95), 1.75, 1.75, 32, mats['brass'])
    bp.add_cylinder((0, 39.82, 3.95), (0, 40.18, 3.95), 1.38, 1.38, 32, mats['win_soft'])
    bp.add_sphere((0, 40.0, 6.20), 0.28, mats['lamp_glow'], segs=12, rings=8)
    for tilt in (0.45, -0.45):
        n_ring, prev = 28, None
        for i in range(n_ring + 1):
            t = (i / n_ring) * math.tau
            v = Euler((0.18, tilt, 0.0), 'XYZ').to_matrix() @ Vector((math.cos(t) * 2.15, 0.0, math.sin(t) * 2.15)) + Vector((0, 40.0, 3.95))
            if prev is not None:
                bp.add_cylinder(prev, v, 0.06, 0.06, 6, mats['brass'])
            prev = v

    # Upper surrounding terrace promenades around sunken basin (Z = +0.16!)
    bg.add_box((-23.0, 41.0, 0.08), (12.0, 32.0, 0.16), mats['plaza_stone'])
    bg.add_box((23.0, 41.0, 0.08), (12.0, 32.0, 0.16), mats['plaza_stone'])
    bg.add_box((0.0, 56.5, 0.08), (58.0, 6.0, 0.16), mats['plaza_stone'])
    # Grand illuminated South/North stone staircases with subtle warm riser accents!
    for st in range(6):
        sz_top = 0.16 - (st + 1) * 0.227
        bg.add_box((0.0, 26.0 + (st + 0.5) * 0.58, (sz_top - 1.25) * 0.5), (12.6, 0.62, sz_top + 1.25), mats['trim_stone'])
        bg.add_box((0.0, 54.0 - (st + 0.5) * 0.58, (sz_top - 1.25) * 0.5), (12.6, 0.62, sz_top + 1.25), mats['trim_stone'])
        if st in (1, 3, 5):
            bg.add_box((0.0, 26.0 + (st + 1.0) * 0.58, sz_top - 0.04), (12.4, 0.06, 0.04), mats['win_warm'])
            bg.add_box((0.0, 54.0 - (st + 1.0) * 0.58, sz_top - 0.04), (12.4, 0.06, 0.04), mats['win_warm'])

    # Symmetrical Basin Stone Balustrades overlooking Astrolabe Pool
    for sx in (-17.2, 17.2):
        bg.add_box((sx, 40.0, -0.52), (0.65, 29.0, 1.36), mats['trim_stone'])
        bg.add_box((sx, 40.0, 1.12), (0.50, 29.0, 0.16), mats['trim_stone'])
        for py in range(27, 55, 3):
            bg.add_box((sx, py, 0.62), (0.32, 0.32, 0.96), mats['trim_stone'])
    for side in (-1, 1):
        for edge_y in (26.0, 53.8):
            bg.add_box((side * 11.8, edge_y, 0.62), (10.8, 0.44, 0.96), mats['trim_stone'])
            bg.add_box((side * 11.8, edge_y, 1.14), (11.0, 0.54, 0.14), mats['trim_stone'])

    # Elegant Fan Palms framing Sunken Astrolabe Plaza corners (DIRECT HOMAGE TO REF 6!!)
    for px, py in [(-19.8, 29.5), (19.8, 29.5), (-19.8, 40.0), (19.8, 40.0), (-19.8, 50.5), (19.8, 50.5)]:
        bp.add_box((px, py, 0.48), (2.4, 2.4, 0.64), mats['trim_stone'], bevel=0.04)
        bp.add_box((px, py, 0.78), (2.0, 2.0, 0.08), mats['planter_foliage'])
        meta['palmTrees'].append(dl.b2t(px, py, 0.80))

    # --- Monumental Open Twin Art-Deco Cathedral Light Pylons (ZERO axis blocking! Ref 6!) ---
    for sx in (-9.6, 9.6):
        bb.add_box((sx, 57.2, 5.4), (2.1, 2.1, 10.6), mats['civic'], bevel=0.08)
        bb.add_box((sx, 57.2, 5.4), (0.18, 2.24, 8.8), mats['brass'])
        bb.add_box((sx, 56.10, 5.4), (0.12, 0.14, 8.2), mats['neon_cyan'])
        bb.add_box((sx, 57.2, 10.9), (2.5, 2.5, 0.48), mats['brass'])
        bp.add_sphere((sx, 57.2, 11.55), 0.36, mats['lamp_glow'])
    # Low side guide sign mounted neatly beside West pylon — Cathedral axis stays 100% OPEN & SOARING!
    meta['signs'].append({'id': 'cathedral_gate', 'label': '圣光大教堂', 'sub': 'CATHEDRAL PLAZA', 'pos': dl.b2t(-9.6, 56.0, 3.6), 'rotY': 0.0, 'size': [2.6, 1.05], 'color': '#f4cf8e', 'bg': '#151c2e'})

    # --- Elevated Curved Glass Skywalk (Focal Point #2) ---
    sky_pts_2d = [(17.8, -11.2), (15.2, -3.5), (11.0, 5.2), (5.5, 13.0), (0.0, 16.5), (-6.0, 18.0), (-12.5, 19.8)]
    sky_z, sky_w = 6.40, 4.2
    meta['skywalkCurve'] = [dl.b2t(p[0], p[1], sky_z) for p in sky_pts_2d]
    dense_pts = []
    for i in range(len(sky_pts_2d) - 1):
        p0, p1 = Vector(sky_pts_2d[i]), Vector(sky_pts_2d[i + 1])
        for s in range(6):
            dense_pts.append(p0.lerp(p1, s / 6.0))
    dense_pts.append(Vector(sky_pts_2d[-1]))
    for i in range(len(dense_pts) - 1):
        a, c = dense_pts[i], dense_pts[i + 1]
        mid, seg = (a + c) * 0.5, c - a
        yaw = math.atan2(seg.y, seg.x) - math.pi * 0.5
        seg_len = seg.length + 0.14
        bg.add_box((mid.x, mid.y, sky_z - 0.18), (sky_w, seg_len, 0.36), mats['trim_dark'], rot_euler=(0, 0, yaw))
        n_side = Vector((-seg.y, seg.x)).normalized()
        for side in (-1, 1):
            rp = mid + n_side * (side * (sky_w * 0.5 - 0.08))
            bg.add_box((rp.x, rp.y, sky_z + 0.04), (0.09, seg_len, 0.07), mats['neon_cyan'], rot_euler=(0, 0, yaw))
            gp = mid + n_side * (side * (sky_w * 0.5 - 0.05))
            bg.add_box((gp.x, gp.y, sky_z + 0.56), (0.06, seg_len, 0.98), mats['glass_clear'], rot_euler=(0, 0, yaw))
            bg.add_box((gp.x, gp.y, sky_z + 1.08), (0.14, seg_len, 0.09), mats['metal_dark'], rot_euler=(0, 0, yaw))
    for px, py in [(17.2, -10.5), (10.8, 5.4), (-10.2, 24.6)]:
        bg.add_cylinder((px, py, 0.0), (px, py, sky_z - 0.25), 0.58, 0.44, 10, mats['trim_dark'])
        bg.add_cylinder((px, py, sky_z - 0.65), (px, py, sky_z - 0.22), 0.95, 1.35, 10, mats['metal_dark'])
    bb.add_box((17.8, -11.2, 4.1), (3.4, 3.4, 8.2), mats['metal_dark'], bevel=0.05)
    bb.add_box((17.8, -11.2, 4.1), (2.7, 2.7, 7.6), mats['glass_clear'])
    bb.add_box((17.8, -11.2, 8.4), (3.8, 3.8, 0.36), mats['trim_dark'])
    bb.add_box((17.8, -9.46, 1.25), (1.3, 0.14, 2.35), mats['brass'])
    bb.add_box((17.8, -12.92, 7.55), (1.4, 0.12, 2.3), mats['brass'])

    mono_z = 14.2
    bg.add_box((0.0, -46.0, mono_z - 0.55), (124.0, 3.8, 1.15), mats['trim_dark'])
    for side in (-1, 1):
        bg.add_box((0.0, -46.0 + side * 1.92, mono_z + 0.15), (124.0, 0.16, 0.18), mats['neon_cyan'])
    for sx in (-31.6, 28.0):
        bg.add_box((sx, -46.0, mono_z * 0.5 - 0.5), (2.2, 2.4, mono_z), mats['concrete_base'])

    # =========================================================================
    # 2. DIVERSE 4-LANGUAGE ARCHITECTURAL BUILDINGS (Leaner front_dirs only!)
    # =========================================================================
    bb.add_box((-12.4, -75.0, 3.0), (11.2, 22.0, 6.0), mats['concrete_base'])
    bb.add_box((12.4, -75.0, 3.0), (11.2, 22.0, 6.0), mats['concrete_base'])
    bb.add_box((0.0, -79.6, 3.0), (13.6, 12.8, 6.0), mats['concrete_base'])
    dl.add_skyline_tower(bb, 0.0, -75.0, 36.0, 22.0, 56.0, 'deco', mats, rng, z_base=6.0)
    bb.add_box((0.0, -61.8, 4.95), (14.4, 4.6, 0.34), mats['trim_dark'], bevel=0.05)
    bb.add_box((0.0, -61.8, 4.76), (13.6, 3.8, 0.08), mats['win_warm'])
    for sx in (-5.8, 5.8):
        bb.add_cylinder((sx, -60.2, 0.16), (sx, -60.2, 4.82), 0.16, 0.16, 10, mats['brass'])
    meta['signs'].append({'id': 'residence_sign', 'label': '星烬寓所', 'sub': 'EMBER RESIDENCE · 58F', 'pos': dl.b2t(0.0, -59.45, 5.2), 'rotY': math.pi, 'size': [5.4, 1.15], 'color': '#ffd699', 'bg': '#151b2a'})

    # 1F Residence Lobby
    bi.add_box((0.0, -68.6, 0.14), (13.6, 9.2, 0.08), mats['plaza_stone'])
    bi.add_box((0.0, -68.6, 5.75), (13.6, 9.2, 0.18), mats['wood_walnut'])
    bi.add_box((-6.65, -68.6, 3.0), (0.3, 9.2, 5.8), mats['wood_walnut'])
    bi.add_box((6.65, -68.6, 3.0), (0.3, 9.2, 5.8), mats['wood_walnut'])
    bi.add_box((0.0, -73.05, 3.0), (13.6, 0.3, 5.8), mats['plaster_warm'])
    bi.add_box((0.0, -72.80, 1.45), (2.7, 0.28, 2.75), mats['brass'])
    bi.add_box((-0.56, -72.68, 1.32), (1.06, 0.10, 2.40), mats['metal_dark'])
    bi.add_box((0.56, -72.68, 1.32), (1.06, 0.10, 2.40), mats['metal_dark'])
    bi.add_box((0.0, -72.65, 2.72), (0.95, 0.12, 0.34), mats['win_warm'])
    bi.add_box((-3.8, -68.8, 0.65), (2.8, 0.85, 1.02), mats['wood_oak'], bevel=0.03)
    bi.add_box((4.2, -68.8, 0.36), (2.6, 0.90, 0.42), mats['fabric_terracotta'], bevel=0.05)

    # Deliberately alternated 4 architectural languages so neighboring buildings NEVER look cloned!
    buildings = [
        # West Main St: Terracotta Eastern -> Tech/Tenement above Mart -> Historic Brick above Cafe -> Modern/Deco Bookshop corner!
        (-14.6, -52.0, 11.6, 15.0, 25.0, 'terracotta', ('E', 'W', 'N'), True),
        (-14.6, -34.0, 11.6, 14.0, 21.0, 'concrete', ('E', 'W', 'S', 'N'), False),         # W2 Above StarTide Mart (Near-Future Tech!)
        (-14.6, -5.0, 11.6, 14.0, 22.0, 'brick', ('E', 'W', 'S', 'N'), False),             # W3 Above Ember Cafe (Eastern Residential!)
        (-15.0, 15.0, 12.4, 17.5, 28.0, 'deco', ('E', 'W', 'S', 'N'), False),              # W4 Above Old Book & Vinyl Store (Historic Masonry!)

        # West Alley ("汐影巷") Back Wall — varied warm brick, concrete tech & lived-in terracotta!
        (-36.5, -52.0, 12.0, 16.0, 24.0, 'brick', ('E', 'N'), True),
        (-36.5, -34.0, 12.0, 18.0, 29.0, 'tenement', ('E',), True),
        (-36.5, -14.0, 12.0, 19.0, 21.0, 'terracotta', ('E',), True),
        (-36.5, 6.0, 12.0, 18.0, 31.0, 'modern_glass', ('E', 'S'), True),
        (-36.5, 24.0, 12.0, 16.0, 25.0, 'brick', ('E', 'S'), True),

        # East Main St — Stark contrast across the street (Modern Commercial <-> Near-Future Tech <-> Historic Civic!)
        (16.0, -54.5, 14.4, 14.0, 30.0, 'modern_glass', ('W', 'N'), True),
        (16.0, -24.5, 14.4, 14.5, 20.0, 'concrete', ('W', 'E', 'S', 'N'), False),          # E2 Above Repair Bay (Near-Future Tech!)
        (36.0, -55.0, 16.0, 15.0, 27.0, 'deco', ('W', 'N'), True),
        (36.0, -24.5, 16.0, 18.0, 23.0, 'brick', ('W', 'S'), True),
        (36.0, 3.5, 15.0, 24.0, 25.0, 'terracotta', ('W',), True),
        (26.0, 22.0, 14.0, 12.0, 18.0, 'modern_glass', ('W', 'S'), True),
        (50.0, -42.0, 14.0, 20.0, 20.0, 'tenement', ('W',), True),

        # Sunken Plaza Symmetrical Colonnade Terrace Wings (Ref 6!)
        (-28.5, 41.0, 14.0, 30.0, 21.0, 'civic', ('E', 'S'), True),
        (28.5, 41.0, 14.0, 30.0, 21.0, 'civic', ('W', 'S'), True),
        (-29.0, 74.0, 15.0, 28.0, 22.0, 'deco', ('E', 'S'), True),
        (29.0, 74.0, 15.0, 28.0, 22.0, 'deco', ('W', 'S'), True),
        (-31.0, 106.0, 16.0, 28.0, 26.0, 'modern_glass', ('E', 'S'), True),
        (31.0, 106.0, 16.0, 28.0, 26.0, 'modern_glass', ('W', 'S'), True),
    ]
    for idx, (cx, by, w, d, h, style, fdirs, gshop) in enumerate(buildings):
        z_start, build_h = 0.0, h
        if idx in (1, 2, 3, 10):
            z_start, build_h = 4.65, h - 4.65
        dl.add_sculpted_building(bb, cx, by, w, d, build_h, style, mats, rng, front_dirs=fdirs, z_base=z_start, has_ground_shop=gshop)
        meta['colliders'].append({'cx': cx, 'cy': 0.0, 'cz': -by, 'wx': w, 'wz': d, 'h': h, 'hollow': idx in (1, 2, 3, 10)})

    # =========================================================================
    # 3. FIVE HERO SHOPS (Cafe, Repair Bay, StarTide Mart, Old Book & Vinyl, Hero Ramen!)
    # =========================================================================
    # A. Ember Cafe (under W3)
    cf_x0, cf_x1, cf_y0, cf_y1 = -20.4, -8.8, -12.0, 2.0
    cf_cx, cf_cy = (cf_x0 + cf_x1) * 0.5, (cf_y0 + cf_y1) * 0.5
    bi.add_box((cf_cx, cf_cy, 0.14), (cf_x1 - cf_x0, cf_y1 - cf_y0, 0.12), mats['wood_oak'])
    bi.add_box((cf_cx, cf_cy, 4.58), (cf_x1 - cf_x0, cf_y1 - cf_y0, 0.18), mats['wood_walnut'])
    for beam_y in (-9.6, -5.0, -0.4):
        bi.add_box((cf_cx, beam_y, 4.35), (cf_x1 - cf_x0 - 0.3, 0.28, 0.30), mats['wood_walnut'])
    for lx, ly in [(-12.2, -8.5), (-12.2, -3.5), (-16.8, -6.2), (-16.8, -1.8)]:
        bi.add_cylinder((lx, ly, 3.25), (lx, ly, 4.50), 0.02, 0.02, 6, mats['metal_dark'])
        bi.add_cylinder((lx, ly, 3.05), (lx, ly, 3.28), 0.26, 0.14, 10, mats['brass'])
        bi.add_sphere((lx, ly, 2.98), 0.16, mats['lamp_glow'])
    bi.add_box((cf_x0 + 0.18, cf_cy, 2.4), (0.36, cf_y1 - cf_y0, 4.5), mats['plaster_warm'])
    bi.add_box((cf_x0 + 0.02, cf_cy, 2.4), (0.10, cf_y1 - cf_y0, 4.5), mats['brick'])
    bi.add_box((cf_x0 + 0.36, cf_cy, 0.72), (0.08, cf_y1 - cf_y0 - 0.4, 1.15), mats['wood_walnut'])
    bi.add_box((cf_cx, cf_y0 + 0.18, 2.4), (cf_x1 - cf_x0, 0.36, 4.5), mats['plaster_warm'])
    bi.add_box((cf_cx, cf_y0 + 0.02, 2.4), (cf_x1 - cf_x0, 0.10, 4.5), mats['brick'])
    bi.add_box((cf_cx, cf_y0 + 0.36, 0.72), (cf_x1 - cf_x0 - 0.4, 0.08, 1.15), mats['wood_walnut'])
    for seg_y, seg_l in [(-10.2, 3.6), (-1.8, 7.6)]:
        bi.add_box((cf_x1 - 0.12, seg_y, 0.42), (0.28, seg_l, 0.56), mats['trim_dark'])
        bi.add_box((cf_x1 - 0.12, seg_y, 2.55), (0.08, seg_l, 3.70), mats['glass_clear'])
        bi.add_box((cf_x1 - 0.12, seg_y, 4.30), (0.26, seg_l, 0.28), mats['trim_dark'])
    for dy in (-8.4, -5.6):
        bi.add_box((cf_x1 - 0.10, dy, 2.4), (0.26, 0.22, 4.4), mats['wood_walnut'])
    bi.add_box((cf_x1 + 1.05, cf_cy, 3.55), (2.2, 13.8, 0.14), mats['awning_teal'], rot_euler=(0, 0.18, 0))
    bi.add_box((cf_cx, cf_y1 - 0.12, 0.42), (cf_x1 - cf_x0, 0.28, 0.56), mats['trim_dark'])
    bi.add_box((cf_cx, cf_y1 - 0.12, 2.55), (cf_x1 - cf_x0 - 0.4, 0.08, 3.70), mats['glass_clear'])
    bi.add_box((-16.2, -5.0, 0.68), (1.05, 6.8, 1.02), mats['wood_walnut'], bevel=0.03)
    bi.add_box((-16.2, -5.0, 1.21), (1.16, 6.9, 0.08), mats['plaza_stone'], bevel=0.015)
    bi.add_box((-16.15, -3.1, 1.44), (0.54, 1.15, 0.40), mats['glass_clear'])
    bi.add_box((-16.15, -3.1, 1.28), (0.48, 1.06, 0.08), mats['wood_oak'])
    bi.add_box((-19.98, -5.0, 1.95), (0.06, 8.2, 2.2), mats['wood_walnut'])
    for sz in (1.75, 2.35, 2.95):
        bi.add_box((-19.72, -5.0, sz), (0.45, 7.6, 0.07), mats['wood_oak'])
    for ty in (-9.6, -2.6, 0.0):
        bi.add_cylinder((-11.6, ty, 0.18), (-11.6, ty, 0.90), 0.08, 0.06, 8, mats['metal_dark'])
        bi.add_cylinder((-11.6, ty, 0.90), (-11.6, ty, 0.96), 0.62, 0.62, 16, mats['wood_oak'])
        for cy_off in (-0.88, 0.88):
            bi.add_box((-11.6, ty + cy_off, 0.64), (0.48, 0.46, 0.07), mats['fabric_cream'], bevel=0.02)
            bi.add_box((-11.6, ty + cy_off + (0.20 if cy_off > 0 else -0.20), 0.92), (0.48, 0.07, 0.52), mats['wood_walnut'])
            for lx in (-0.18, 0.18):
                for ly in (-0.16, 0.16):
                    bi.add_cylinder((-11.6 + lx, ty + cy_off + ly, 0.18), (-11.6 + lx, ty + cy_off + ly, 0.64), 0.022, 0.022, 5, mats['wood_walnut'])
    meta['seats'].append({'id': 'cafe_window_seat', 'label': '微光咖啡馆靠窗座', 'pos': dl.b2t(-11.6, -3.48, 0.64), 'eye': dl.b2t(-11.6, -3.48, 1.24), 'look': dl.b2t(-2.0, -3.0, 2.2)})
    meta['seats'].append({'id': 'cafe_corner_seat', 'label': '咖啡馆观景角座', 'pos': dl.b2t(-11.6, -0.88, 0.64), 'eye': dl.b2t(-11.6, -0.88, 1.24), 'look': dl.b2t(0.0, 40.0, 8.0)})
    meta['shops']['cafe'] = {'name': '微光咖啡馆 · Ember Cafe', 'pos': dl.b2t(-15.0, -5.0, 1.2), 'npcPos': dl.b2t(-17.8, -5.0, 0.18), 'items': [{'name': '琥珀手冲咖啡', 'price': 18}, {'name': '燕麦暖拿铁', 'price': 15}, {'name': '肉桂可颂', 'price': 10}]}
    meta['signs'].append({'id': 'cafe_sign', 'label': '微光咖啡', 'sub': 'THE EMBER CAFE', 'pos': dl.b2t(-7.55, -7.0, 4.15), 'rotY': math.pi * 0.5, 'size': [4.2, 1.15], 'color': '#ffd08e', 'bg': '#192230'})
    meta['signs'].append({'id': 'cafe_blade', 'label': '珈琲', 'sub': 'OPEN 24H', 'pos': dl.b2t(-7.8, -1.6, 5.4), 'rotY': 0.0, 'size': [1.05, 3.0], 'color': '#67dfd8', 'bg': '#141e2f', 'vertical': True})

    # B. Old Book & Vinyl Store ("静雨旧书与黑胶" under W4: X:-21.2..-8.8, Blender Y:+6.25..+23.75!)
    bk_x0, bk_x1, bk_y0, bk_y1 = -21.2, -8.8, 6.25, 23.75
    bk_cx, bk_cy = (bk_x0 + bk_x1) * 0.5, (bk_y0 + bk_y1) * 0.5
    bi.add_box((bk_cx, bk_cy, 0.14), (bk_x1 - bk_x0, bk_y1 - bk_y0, 0.12), mats['wood_oak'])
    bi.add_box((bk_cx, bk_cy, 4.58), (bk_x1 - bk_x0, bk_y1 - bk_y0, 0.18), mats['wood_walnut'])
    bi.add_box((bk_x0 + 0.18, bk_cy, 2.4), (0.36, bk_y1 - bk_y0, 4.5), mats['wood_walnut'])
    bi.add_box((bk_cx, bk_y0 + 0.18, 2.4), (bk_x1 - bk_x0, 0.36, 4.5), mats['brick'])
    bi.add_box((bk_cx, bk_y1 - 0.18, 2.4), (bk_x1 - bk_x0, 0.36, 4.5), mats['brick'])
    # Wide framed timber shopfront overlooking Tide Main St!
    for my in (7.0, 11.2, 15.0, 18.8, 23.0):
        bi.add_box((bk_x1 - 0.12, my, 2.25), (0.20, 0.20, 4.10), mats['wood_walnut'])
    bi.add_box((bk_x1 - 0.12, bk_cy, 0.42), (0.28, bk_y1 - bk_y0 - 0.4, 0.56), mats['wood_walnut'])
    bi.add_box((bk_x1 - 0.12, bk_cy, 2.45), (0.06, bk_y1 - bk_y0 - 0.6, 3.60), mats['glass_clear'])
    bi.add_box((bk_x1 - 0.12, bk_cy, 4.25), (0.30, bk_y1 - bk_y0, 0.34), mats['wood_walnut'])
    # Push eave strictly OUTSIDE shopfront wall so rafters never pierce ceiling inside!
    dl.add_curved_eave(bi, Vector((bk_x1 + 0.14, bk_cy, 0.16)), Vector((1, 0, 0)), Vector((0, 1, 0)), bk_y1 - bk_y0 - 0.4, 1.85, 3.30, mats['roof_tile'], mats['wood_walnut'], mats['trim_dark'])
    # Warm glowing bay windows & wooden awning on South Bookshop exterior (seen from Ember Cafe North window!)
    for wx in (-17.2, -13.0):
        bi.add_box((wx, bk_y0 - 0.04, 2.05), (2.7, 0.12, 2.55), mats['wood_walnut'])
        bi.add_box((wx, bk_y0 - 0.10, 2.05), (2.4, 0.08, 2.25), mats['win_warm'])
    dl.add_curved_eave(bi, Vector((-15.0, bk_y0 - 0.06, 0.16)), Vector((0, -1, 0)), Vector((1, 0, 0)), 8.6, 1.35, 3.25, mats['roof_tile'], mats['wood_walnut'], mats['trim_dark'])
    # Warm reading pendant lamps inside bookshop!
    for ly in (9.5, 15.0, 20.5):
        bi.add_cylinder((-12.5, ly, 3.15), (-12.5, ly, 4.50), 0.02, 0.02, 6, mats['metal_dark'])
        bi.add_cylinder((-12.5, ly, 2.95), (-12.5, ly, 3.18), 0.28, 0.14, 10, mats['brass'])
        bi.add_sphere((-12.5, ly, 2.90), 0.15, mats['lamp_glow'])
    # Listening counter & warm display table visible from street
    bi.add_box((-12.8, 12.2, 0.65), (1.0, 4.8, 0.96), mats['wood_walnut'], bevel=0.02)
    bi.add_box((-12.8, 18.2, 0.58), (1.1, 3.2, 0.80), mats['wood_oak'], bevel=0.02)
    meta['signs'].append({'id': 'bookshop_sign', 'label': '静雨书店·唱片', 'sub': 'BOOKS & VINYL', 'pos': dl.b2t(-7.55, 15.0, 4.35), 'rotY': math.pi * 0.5, 'size': [4.8, 1.1], 'color': '#f4a2b4', 'bg': '#221524'})

    # C. Repair Station ("余烬工坊" under E2)
    rp_x0, rp_x1, rp_y0, rp_y1 = 8.8, 22.8, -31.5, -17.5
    rp_cx, rp_cy = (rp_x0 + rp_x1) * 0.5, (rp_y0 + rp_y1) * 0.5
    bi.add_box((rp_cx, rp_cy, 0.14), (rp_x1 - rp_x0, rp_y1 - rp_y0, 0.12), mats['tile_garage'])
    bi.add_box((rp_cx, rp_cy, 4.58), (rp_x1 - rp_x0, rp_y1 - rp_y0, 0.18), mats['trim_dark'])
    for sy in (-27.8, -21.2):
        bi.add_box((12.4, sy, 0.21), (6.4, 0.16, 0.02), mats['safety_yellow'])
    bi.add_box((rp_x1 - 0.18, rp_cy, 2.4), (0.36, rp_y1 - rp_y0, 4.5), mats['concrete'])
    bi.add_box((rp_cx, rp_y0 + 0.18, 2.4), (rp_x1 - rp_x0, 0.36, 4.5), mats['concrete'])
    bi.add_box((rp_cx, rp_y1 - 0.18, 2.4), (rp_x1 - rp_x0, 0.36, 4.5), mats['concrete'])
    bi.add_box((rp_x0 + 0.18, -29.6, 2.4), (0.36, 3.8, 4.5), mats['concrete'])
    bi.add_box((rp_x0 + 0.18, -19.4, 2.4), (0.36, 3.8, 4.5), mats['concrete'])
    bi.add_box((rp_x0 + 0.14, -24.5, 4.02), (0.34, 6.4, 0.90), mats['ac_grey'])
    bi.add_box((rp_x0 - 1.0, -24.5, 3.65), (2.2, 13.6, 0.16), mats['trim_dark'])
    bi.add_box((20.4, -24.5, 0.68), (1.45, 7.6, 0.98), mats['metal_dark'], bevel=0.02)
    bi.add_box((20.4, -24.5, 1.20), (1.58, 7.8, 0.08), mats['wood_oak'])
    bi.add_box((22.42, -24.5, 2.35), (0.12, 6.8, 1.85), mats['trim_dark'])
    for lx, ly in [(13.5, -24.5), (18.2, -24.5), (16.0, -20.5)]:
        bi.add_cylinder((lx, ly, 3.55), (lx, ly, 4.50), 0.025, 0.025, 6, mats['metal_dark'])
        bi.add_cylinder((lx, ly, 3.35), (lx, ly, 3.60), 0.34, 0.18, 8, mats['safety_yellow'])
        bi.add_sphere((lx, ly, 3.25), 0.16, mats['lamp_glow'])
    meta['shops']['repair'] = {'name': '余烬工坊 · Tide Repair Bay', 'pos': dl.b2t(18.0, -24.5, 1.2), 'npcPos': dl.b2t(18.2, -24.5, 0.18), 'items': [{'name': '检查街区维修单', 'price': 0}, {'name': '补充防水润滑油', 'price': 12}]}
    meta['signs'].append({'id': 'repair_sign', 'label': '余烬工坊', 'sub': 'CITY REPAIR & COURIER', 'pos': dl.b2t(7.55, -24.5, 4.35), 'rotY': -math.pi * 0.5, 'size': [4.6, 1.15], 'color': '#6ee2da', 'bg': '#15202e'})

    # D. StarTide Mart 24H (under W2)
    cm_cx, cm_cy = -13.8, -34.0
    bi.add_box((cm_cx, cm_cy, 0.14), (10.0, 14.0, 0.12), mats['tile_garage'])
    bi.add_box((cm_cx, cm_cy, 4.58), (10.0, 14.0, 0.18), mats['trim_dark'])
    bi.add_box((-18.6, cm_cy, 2.4), (0.36, 14.0, 4.5), mats['tenement'])
    bi.add_box((cm_cx, -40.8, 2.4), (10.0, 0.36, 4.5), mats['tenement'])
    bi.add_box((cm_cx, -27.2, 2.4), (10.0, 0.36, 4.5), mats['tenement'])
    for lx in (-16.2, -13.4, -10.8):
        bi.add_box((lx, cm_cy, 4.44), (0.22, 11.4, 0.06), mats['win_soft'])
    bi.add_box((-17.85, -34.0, 1.55), (0.72, 11.6, 2.55), mats['metal_dark'])
    for cy_d in (-38.0, -35.4, -32.6, -30.0):
        bi.add_box((-17.46, cy_d, 1.52), (0.06, 2.32, 2.15), mats['win_cool'])
    prod_mats = [mats['awning_amber'], mats['awning_terracotta'], mats['awning_teal'], mats['fabric_cream'], mats['crate_green']]
    for ay in (-37.6, -34.0, -30.4):
        bi.add_box((-13.4, ay, 0.92), (3.8, 0.62, 1.48), mats['ac_grey'])
        for sh_z in (0.48, 0.88, 1.28, 1.66):
            bi.add_box((-13.4, ay, sh_z), (3.9, 0.72, 0.05), mats['trim_dark'])
            for pi in range(6):
                pm = prod_mats[(pi + int(abs(ay)) + int(sh_z * 10)) % len(prod_mats)]
                bi.add_box((-14.9 + pi * 0.60, ay + 0.24, sh_z + 0.14), (0.36, 0.18, 0.22), pm)
                bi.add_box((-14.9 + pi * 0.60, ay - 0.24, sh_z + 0.14), (0.36, 0.18, 0.22), pm)
    bi.add_box((-10.5, -38.8, 0.66), (1.0, 3.2, 1.02), mats['wood_oak'])
    bi.add_box((-10.5, -38.8, 1.18), (1.08, 3.3, 0.07), mats['trim_dark'])
    bi.add_box((-10.4, -38.0, 1.40), (0.38, 0.42, 0.34), mats['metal_dark'])
    for my in (-40.6, -37.2, -33.8, -30.4, -27.4):
        bi.add_box((-8.92, my, 2.25), (0.18, 0.16, 4.10), mats['trim_dark'])
    bi.add_box((-8.92, -34.0, 0.38), (0.24, 13.6, 0.44), mats['concrete_base'])
    bi.add_box((-8.92, -34.0, 2.38), (0.06, 13.2, 3.60), mats['glass_clear'])
    bi.add_box((-8.92, -34.0, 4.25), (0.32, 13.8, 0.34), mats['trim_dark'])
    bi.add_box((-7.75, -34.0, 3.48), (2.3, 13.8, 0.14), mats['awning_amber'], rot_euler=(0, 0.18, 0))
    bi.add_box((-8.10, -34.0, 3.26), (0.18, 12.6, 0.06), mats['win_soft'])
    meta['signs'].append({'id': 'mart_sign', 'label': '星潮便利 24H', 'sub': 'STARTIDE MART', 'pos': dl.b2t(-7.4, -34.0, 4.10), 'rotY': math.pi * 0.5, 'size': [5.2, 1.1], 'color': '#ffcb7a', 'bg': '#152532'})

    # =========================================================================
    # 4. HERO 2-STORY RAMEN PAVILION (REF 3!) + STREET PROPS + ALLEY LAYERING (REF 1 & 4!)
    # =========================================================================
    rs_x, rs_y = -8.4, -16.2
    dl.add_hero_ramen_pavilion(bp, rs_x, rs_y, 0.16, mats, meta)
    for ky in (rs_y - 1.25, rs_y - 0.45):
        meta['steamVents'].append(dl.b2t(rs_x - 0.35, ky, 1.72))
    stool_ys = [-17.9, -16.8, -15.6, -14.5]
    for idx, sy in enumerate(stool_ys):
        bp.add_cylinder((rs_x + 1.42, sy, 0.76), (rs_x + 1.42, sy, 0.84), 0.22, 0.22, 12, mats['wood_oak'])
        for a in (0, 2.094, 4.188):
            bp.add_cylinder((rs_x + 1.42 + math.cos(a) * 0.16, sy + math.sin(a) * 0.16, 0.16),
                            (rs_x + 1.42 + math.cos(a) * 0.12, sy + math.sin(a) * 0.12, 0.76), 0.024, 0.024, 6, mats['metal_dark'])
        if idx in (1, 3):
            meta['seats'].append({'id': f'ramen_stool_{idx}', 'label': '深夜面摊高脚凳', 'pos': dl.b2t(rs_x + 1.42, sy, 0.84), 'eye': dl.b2t(rs_x + 1.42, sy, 1.42), 'look': dl.b2t(rs_x - 0.5, sy, 1.45)})
    meta['shops']['ramen'] = {'name': '潮汐深夜面屋', 'pos': dl.b2t(rs_x + 0.6, rs_y, 1.4), 'npcPos': dl.b2t(rs_x - 0.75, rs_y - 0.2, 0.16), 'items': [{'name': '潮汐浓汤拉面', 'price': 12}, {'name': '热柚子蜂蜜茶', 'price': 6}, {'name': '溏心卤蛋', 'price': 4}]}
    meta['signs'].append({'id': 'ramen_sign', 'label': '潮汐面屋', 'sub': 'LATE NIGHT RAMEN', 'pos': dl.b2t(rs_x + 0.68, rs_y, 5.10), 'rotY': math.pi * 0.5, 'size': [3.4, 0.86], 'color': '#ffd588', 'bg': '#241416'})

    # Bus Stop Shelter
    bs_x, bs_y = 5.6, -36.0
    bp.add_box((bs_x, bs_y, 2.75), (2.2, 4.8, 0.14), mats['metal_dark'], bevel=0.02)
    bp.add_box((bs_x + 0.96, bs_y, 1.45), (0.08, 4.4, 2.55), mats['glass_clear'])
    for py in (-2.2, 2.2):
        bp.add_cylinder((bs_x + 0.95, bs_y + py, 0.16), (bs_x + 0.95, bs_y + py, 2.72), 0.06, 0.06, 8, mats['metal_dark'])
    bp.add_box((bs_x + 0.38, bs_y, 0.62), (0.52, 2.6, 0.08), mats['wood_oak'])
    bp.add_box((bs_x + 0.94, bs_y - 2.22, 1.65), (0.14, 0.82, 1.45), mats['win_cool'])
    meta['seats'].append({'id': 'bus_bench', 'label': '公交站座椅', 'pos': dl.b2t(bs_x + 0.38, bs_y, 0.64), 'eye': dl.b2t(bs_x + 0.38, bs_y, 1.24), 'look': dl.b2t(-4.0, bs_y + 4.0, 2.0)})

    # Commuter Bicycles with hollow spokes & wire front baskets!
    dl.add_bicycle(bp, -7.2, -36.8, 0.16, 0.12, mats['awning_teal'], mats['metal_dark'], True)
    dl.add_bicycle(bp, -7.3, -12.4, 0.16, -0.18, mats['awning_terracotta'], mats['metal_dark'], True)
    dl.add_bicycle(bp, -22.2, -16.5, 0.16, 0.35, mats['brass'], mats['metal_dark'], True)
    dl.add_bicycle(bp, -28.0, -24.5, 0.16, -0.22, mats['awning_teal'], mats['metal_dark'], True)

    # Tide Alley Layered Overhanging Awnings & Cozy Back-Alley Izakaya Warm Doorway (Ref 1 & 4!!)
    for ay_aw, aw_z, aw_m, aw_w in [(-32.0, 3.35, mats['awning_teal'], 7.6), (-14.5, 3.65, mats['awning_terracotta'], 8.2), (3.5, 3.45, mats['awning_amber'], 7.0)]:
        bp.add_box((-29.2, ay_aw, aw_z), (2.5, aw_w, 0.10), aw_m, rot_euler=(0, 0.24, 0))
    for ay_aw, aw_z, aw_m in [(-30.0, 3.45, mats['awning_amber']), (-6.0, 3.30, mats['awning_teal'])]:
        bp.add_box((-21.6, ay_aw, aw_z), (2.0, 6.2, 0.10), aw_m, rot_euler=(0, -0.24, 0))
    # Alley cozy izakaya lantern counter niche on West wall pulling player eye down 汐影巷!
    bp.add_box((-29.8, -14.5, 1.55), (0.95, 5.2, 2.75), mats['wood_walnut'])
    bp.add_box((-29.2, -14.5, 1.80), (0.06, 4.2, 1.95), mats['win_warm'])
    for ly_iz in (-16.0, -14.5, -13.0):
        dl.add_lantern(bp, -28.4, ly_iz, 2.55, 0.21, 0.44, mats['lantern_red'], mats['metal_dark'])
        meta['lanternPositions'].append(dl.b2t(-28.4, ly_iz, 2.55))

    # Sign wall bracket arms + curb bollards
    for sx_b, sy_b, sz_b, arm_dx in [(-8.8, -45.5, 10.6, -0.45), (-8.8, -45.5, 6.6, -0.45), (8.8, -10.5, 11.2, 0.45), (8.8, -10.5, 7.2, 0.45), (-28.8, -8.0, 7.6, -1.2), (-28.8, -8.0, 4.8, -1.2)]:
        bp.add_cylinder((sx_b, sy_b, sz_b), (sx_b + arm_dx, sy_b, sz_b), 0.045, 0.045, 6, mats['metal_dark'])
    bp.add_cylinder((-21.75, -26.8, 5.4), (-20.4, -26.8, 5.4), 0.045, 0.045, 6, mats['metal_dark'])
    bp.add_cylinder((-21.75, -26.8, 3.8), (-20.4, -26.8, 3.8), 0.045, 0.045, 6, mats['metal_dark'])
    for bx in (-3.95, 3.95):
        for by in (-46.2, -49.8, -12.2, -15.8, 20.2, 23.8):
            bp.add_cylinder((bx, by, 0.16), (bx, by, 0.96), 0.085, 0.072, 8, mats['metal_dark'])
            bp.add_cylinder((bx, by, 0.80), (bx, by, 0.88), 0.088, 0.088, 8, mats['brass'])

    # Main St Curved Streetlamps
    for ly in (-50.0, -34.0, -18.0, -2.0, 14.0):
        dl.add_street_lamp(bp, -4.35, ly, 0.16, 1.0, mats['metal_dark'], mats['brass'], mats['lamp_glow'])
        dl.add_street_lamp(bp, 4.35, ly, 0.16, -1.0, mats['metal_dark'], mats['brass'], mats['lamp_glow'])
        meta['streetLamps'].append(dl.b2t(-3.2, ly, 5.55))
        meta['streetLamps'].append(dl.b2t(3.2, ly, 5.55))

    # Overhead Cables & Ribbed Paper Lantern Festoons (Main St, East Lane & Dense 汐影巷!)
    for fy in (-52.0, -42.0, -32.0, -26.0, -14.0, -6.0, 8.0, 18.0):
        bp.add_cable((-8.6, fy, 6.2), (8.6, fy + 1.0, 6.2), 0.65, 0.018, mats['metal_dark'])
        if fy in (-52.0, -32.0, -14.0, 18.0):
            bp.add_cable((-8.6, fy + 1.4, 8.8), (8.6, fy - 0.8, 9.2), 0.85, 0.014, mats['metal_dark'])
            continue
        for k in range(1, 6):
            t = k / 6.0
            lx, ly = -8.6 + 17.2 * t, fy + 1.0 * t
            lz = 6.2 - 0.65 * 4.0 * t * (1.0 - t) - 0.44
            dl.add_lantern(bp, lx, ly, lz, 0.19, 0.44, mats['lantern_amber'] if k % 2 == 1 else mats['lantern_red'], mats['metal_dark'])
            if k in (2, 4):
                meta['lanternPositions'].append(dl.b2t(lx, ly, lz))

    for ex_a in (13.0, 21.0, 29.0, 37.0):
        bp.add_cable((ex_a, -33.5, 5.2), (ex_a + 1.8, -47.5, 5.4), 0.68, 0.016, mats['metal_dark'])
        for k in range(1, 4):
            t = k / 4.0
            lx, ly = ex_a + 1.8 * t, -33.5 - 14.0 * t
            lz = 5.2 - 0.68 * 4.0 * t * (1.0 - t) - 0.36
            dl.add_lantern(bp, lx, ly, lz, 0.19, 0.42, mats['lantern_amber'] if k % 2 == 1 else mats['lantern_red'], mats['metal_dark'])
            if k == 2:
                meta['lanternPositions'].append(dl.b2t(lx, ly, lz))

    for ay in (-46.0, -34.0, -26.0, -18.0, -10.0, -2.0, 6.0, 14.0):
        bp.add_cable((-30.4, ay, 5.6), (-20.4, ay + 2.2, 5.2), 0.72, 0.02, mats['metal_dark'])
        bp.add_cable((-30.4, ay + 2.6, 6.9), (-20.4, ay - 1.4, 6.5), 0.58, 0.015, mats['metal_dark'])
        for k in range(1, 4):
            t = k / 4.0
            lx, ly = -30.4 + 10.0 * t, ay + 2.2 * t
            lz = 5.4 - 0.72 * 4.0 * t * (1.0 - t) - 0.38
            dl.add_lantern(bp, lx, ly, lz, 0.21, 0.48, mats['lantern_amber'] if (k + int(ay)) % 2 == 0 else mats['lantern_red'], mats['metal_dark'])
            if k == 2:
                meta['lanternPositions'].append(dl.b2t(lx, ly, lz))

    meta['signs'].extend([
        {'id': 'sign_tidal', 'label': '潮汐街', 'sub': 'TIDE DISTRICT', 'pos': dl.b2t(-8.0, -45.5, 8.6), 'rotY': math.pi * 0.5, 'size': [1.6, 5.2], 'color': '#ffcb74', 'bg': '#151c2e', 'vertical': True},
        {'id': 'sign_rain', 'label': '听雨茶社', 'sub': 'RAIN TEA', 'pos': dl.b2t(8.0, -10.5, 9.2), 'rotY': -math.pi * 0.5, 'size': [1.5, 4.8], 'color': '#74e0da', 'bg': '#12202c', 'vertical': True},
        {'id': 'sign_book', 'label': '旧书店', 'sub': 'BOOKS', 'pos': dl.b2t(-7.8, 12.0, 10.2), 'rotY': 0.0, 'size': [1.5, 4.6], 'color': '#f0869e', 'bg': '#1f1628', 'vertical': True},
        {'id': 'sign_inn', 'label': '夜航旅馆', 'sub': 'INN', 'pos': dl.b2t(8.0, -49.5, 11.4), 'rotY': 0.0, 'size': [1.6, 5.4], 'color': '#ffca78', 'bg': '#181e30', 'vertical': True},
        {'id': 'sign_alley1', 'label': '汐影巷', 'sub': 'ALLEY', 'pos': dl.b2t(-22.4, -26.8, 4.6), 'rotY': math.pi, 'size': [1.2, 3.8], 'color': '#f28ca0', 'bg': '#1e162a', 'vertical': True},
        {'id': 'sign_alley2', 'label': '酒场', 'sub': 'BAR', 'pos': dl.b2t(-28.8, -8.0, 6.2), 'rotY': math.pi * 0.5, 'size': [1.3, 3.8], 'color': '#67dfd8', 'bg': '#12222c', 'vertical': True},
        {'id': 'sign_skywalk', 'label': '观景天桥', 'sub': 'SKYWALK ↑', 'pos': dl.b2t(17.8, -9.2, 3.8), 'rotY': 0.0, 'size': [3.4, 0.95], 'color': '#6ce3dc', 'bg': '#111d2c'},
        {'id': 'sign_vinyl', 'label': '唱片', 'sub': 'VINYL', 'pos': dl.b2t(-8.0, -10.2, 7.6), 'rotY': math.pi * 0.5, 'size': [1.25, 3.6], 'color': '#f0869e', 'bg': '#221426', 'vertical': True},
        {'id': 'sign_bakery', 'label': '麦浪烘培', 'sub': 'BAKERY', 'pos': dl.b2t(-8.0, -56.0, 7.8), 'rotY': math.pi * 0.5, 'size': [1.35, 4.0], 'color': '#ffd08e', 'bg': '#261a14', 'vertical': True},
        {'id': 'sign_pharmacy', 'label': '潮汐药局', 'sub': 'PHARMACY', 'pos': dl.b2t(8.0, -29.0, 8.2), 'rotY': -math.pi * 0.5, 'size': [1.3, 4.2], 'color': '#68e2d8', 'bg': '#10242a', 'vertical': True},
        {'id': 'sign_east_lane', 'label': '听雨巷', 'sub': 'RAIN LANE', 'pos': dl.b2t(10.6, -42.0, 5.8), 'rotY': math.pi * 0.5, 'size': [1.15, 3.4], 'color': '#ffcb74', 'bg': '#1c1824', 'vertical': True},
        {'id': 'sign_alley3', 'label': '深夜食堂', 'sub': 'DINER', 'pos': dl.b2t(-28.8, -32.0, 6.4), 'rotY': math.pi * 0.5, 'size': [1.25, 4.0], 'color': '#ff9a72', 'bg': '#261616', 'vertical': True},
        {'id': 'sign_alley4', 'label': '花影', 'sub': 'FLOWERS', 'pos': dl.b2t(-22.2, 6.0, 6.6), 'rotY': math.pi * 0.5, 'size': [1.15, 3.4], 'color': '#9ae4b8', 'bg': '#142420', 'vertical': True},
    ])

    # Flanking lush trees along Tide Boulevard & Cathedral Approach (ZERO icospheres!)
    for cy_blv in (66.0, 82.0, 98.0, 114.0):
        for sx_b in (-19.2, 19.2):
            dl.add_street_lamp(bp, sx_b, cy_blv, 0.16, 1.0 if sx_b < 0 else -1.0, mats['metal_dark'], mats['brass'], mats['lamp_glow'])
            bp.add_box((sx_b + (2.0 if sx_b < 0 else -2.0), cy_blv, 0.42), (2.0, 2.0, 0.54), mats['trim_stone'], bevel=0.03)
            if cy_blv in (66.0, 98.0):
                meta['palmTrees'].append(dl.b2t(sx_b + (2.0 if sx_b < 0 else -2.0), cy_blv, 0.69))
            else:
                meta['trees'].append(dl.b2t(sx_b + (2.0 if sx_b < 0 else -2.0), cy_blv, 0.69))
    # Lush flanking ornamental tree framing the Ramen Pavilion & Cafe corner (Ref 3!)
    meta['blossomTrees'].append(dl.b2t(-7.4, -12.6, 0.16))
    meta['trees'].append(dl.b2t(-7.6, -20.2, 0.16))

    # Background skyline towers
    sky_rng = random.Random(7741)
    for i in range(40):
        angle = (i / 40.0) * math.tau + sky_rng.uniform(-0.08, 0.08)
        dist = 74.0 + sky_rng.uniform(0.0, 62.0)
        sx, sy = math.cos(angle) * dist * 1.15, math.sin(angle) * dist + 4.0
        if sy > 36.0 and abs(sx) < 38.0:
            continue
        if -48 < sx < 58 and -94 < sy < 56:
            continue
        bw, bd, bh = sky_rng.uniform(14.0, 24.0), sky_rng.uniform(14.0, 22.0), sky_rng.uniform(34.0, 86.0)
        dl.add_skyline_tower(bs, sx, sy, bw, bd, bh, sky_rng.choice(['deco', 'modern_glass', 'concrete', 'terracotta']), mats, sky_rng, z_base=-2.0)

    meta['trafficLanes'] = [
        {'id': 'northbound', 'x': 1.85, 'y': 0.0, 'zStart': 58.0, 'zEnd': -23.0, 'speed': 5.8, 'dir': -1},
        {'id': 'southbound', 'x': -1.85, 'y': 0.0, 'zStart': -23.0, 'zEnd': 58.0, 'speed': 5.4, 'dir': 1},
    ]

    bg.flush()
    bb.flush()
    bi.flush()
    bp.flush()
    bs.flush()
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    sizes = {
        'ground_kb': export_collection(col_ground, 'district_ground.glb'),
        'buildings_kb': export_collection(col_build, 'district_buildings.glb'),
        'interiors_kb': export_collection(col_int, 'district_interiors.glb'),
        'props_kb': export_collection(col_props, 'district_props.glb'),
        'skyline_kb': export_collection(col_sky, 'district_skyline.glb'),
    }
    with open(OUT_META, 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print("DISTRICT V2 BUILD DONE:", json.dumps(sizes))
    return sizes


if __name__ == "__main__":
    build_all()
