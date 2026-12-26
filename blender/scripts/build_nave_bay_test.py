"""
Phase A Representative Nave Bay Verification Script.
Builds 2 full vaulted nave bays + side aisles + stained glass + pews + chandelier
and renders interior eye-level + upward vault inspection PNGs from Blender!
"""
import math
import os
import sys
import bpy
from mathutils import Vector

SCRIPT_DIR = r"E:\01_游戏娱乐\Three\ember-city\blender\scripts"
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import importlib
import cathedral_lib as cl
importlib.reload(cl)

OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\tests\screenshots"
os.makedirs(OUT_DIR, exist_ok=True)

def build_nave_bay_test():
    cl.clear_scene_keep_addon()
    col = cl.ensure_collection("NaveTest")

    # Palette matching CATHEDRAL_ART_DIRECTION.md
    m_stone = cl.make_mat("Stone_WarmGrey", (0.58, 0.54, 0.49), roughness=0.78)
    m_ivory = cl.make_mat("Stone_Ivory", (0.84, 0.79, 0.71), roughness=0.72)
    m_slate = cl.make_mat("Floor_Slate", (0.20, 0.24, 0.30), roughness=0.38)
    m_gold = cl.make_mat("Accent_Gold", (0.80, 0.62, 0.32), roughness=0.34, metallic=0.82)
    m_iron = cl.make_mat("Accent_Iron", (0.12, 0.13, 0.16), roughness=0.52, metallic=0.78)
    m_wood = cl.make_mat("Wood_Walnut", (0.26, 0.16, 0.10), roughness=0.58)
    m_cushion = cl.make_mat("Fabric_MutedBlue", (0.20, 0.26, 0.38), roughness=0.92)
    m_glow = cl.make_mat("Emissive_WarmGold", (1.0, 0.86, 0.62), emission=(1.0, 0.80, 0.48), emission_strength=4.5)
    m_glass_warm = cl.make_mat("Glass_WarmAmber", (1.0, 0.68, 0.28), emission=(1.0, 0.56, 0.22), emission_strength=4.2)
    m_glass_cool = cl.make_mat("Glass_CoolAqua", (0.34, 0.72, 0.96), emission=(0.28, 0.64, 0.96), emission_strength=4.2)
    m_glass_violet = cl.make_mat("Glass_RoseViolet", (0.82, 0.44, 0.84), emission=(0.76, 0.38, 0.82), emission_strength=3.6)

    b = cl.MeshBatcher(col, prefix="NaveTest", uv_scale=0.22)

    # Checkered diamond/grid floor (ivory + slate + inlaid brass strips!)
    for ix in range(-8, 8):
        for iy in range(-6, 14):
            x0, y0 = ix * 2.0, iy * 2.0
            mat_f = m_ivory if (ix + iy) % 2 == 0 else m_slate
            b.add_box((x0 + 1.0, y0 + 1.0, -0.05), (1.98, 1.98, 0.10), mat_f)
    # Brass central aisle runner trim
    for sx in (-2.4, 2.4):
        b.add_box((sx, 8.0, 0.006), (0.14, 38.0, 0.012), m_gold)

    # 3 rows of Sagrada tree columns (2 full bays: y=0..8, y=8..16, y=16..24!)
    x_half = 8.0
    for by in (0.0, 8.0, 16.0, 24.0):
        for sx in (-x_half, x_half):
            cl.add_sagrada_tree_column(b, sx, by, 0.0, 14.6, 0.88, 0.66, m_stone, m_ivory, m_gold, m_glow)
        # Side aisle outer wall pilasters
        for sx in (-15.0, 15.0):
            b.add_box((sx, by, 6.8), (1.1, 1.2, 13.6), m_stone)
            b.add_box((sx * 0.96, by, 13.6), (1.3, 1.4, 0.6), m_ivory)

    for by in (0.0, 8.0, 16.0):
        cl.add_star_vault_bay(b, x_half, by, by + 8.0, 14.6, 11.8, 31.6, 27.8, m_stone, m_ivory, m_gold, m_glow)
        ym = by + 4.0
        # Side aisle roof ceiling slabs + pointed nave arcade archways
        for s in (-1, 1):
            b.add_box((s * 11.5, ym, 13.8), (7.6, 8.2, 0.6), m_stone)
            # Pointed arcade arch framing nave <-> side aisle
            arch = cl.gothic_arch_curve((s * x_half, by + 0.4), (s * x_half, by + 7.6), 7.8, 13.0, steps=10)
            b.add_swept_tube(arch, 0.42, 6, m_ivory, smooth=False)
            b.add_swept_tube([Vector((p.x, p.y, p.z - 0.35)) for p in arch], 0.14, 5, m_gold, smooth=False)
            # Triforium balustrade gallery at y=13.9..15.2
            b.add_box((s * x_half, ym, 14.0), (0.65, 6.6, 0.45), m_ivory)
            for k in range(7):
                b.add_cylinder((s * x_half, by + 1.1 + k * 0.96, 14.22), (s * x_half, by + 1.1 + k * 0.96, 15.65),
                               0.09, 0.08, 6, m_stone)
            b.add_box((s * x_half, ym, 15.72), (0.55, 6.8, 0.25), m_gold)
            # Side aisle wrought-iron low railing
            b.add_box((s * 8.15, ym, 0.98), (0.08, 5.4, 0.06), m_iron)
            for k in range(9):
                b.add_cylinder((s * 8.15, by + 1.4 + k * 0.65, 0.0), (s * 8.15, by + 1.4 + k * 0.65, 0.98), 0.025, 0.025, 5, m_iron)
            # Side aisle stained glass (Left warm amber/violet, Right cool aqua!)
            gm_aisle = m_glass_warm if s < 0 else m_glass_cool
            gm_clere = m_glass_violet if s < 0 else m_glass_cool
            b.add_box((s * 15.2, ym, 2.0), (0.9, 8.2, 4.0), m_stone)
            b.add_box((s * 15.2, ym, 12.6), (0.9, 8.2, 2.4), m_stone)
            cl.add_pointed_lancet_window(b, (s * 14.85, ym, 7.6), (-s, 0, 0), 4.8, 8.8, m_stone, m_gold, gm_aisle, mullions=2)
            # Soaring clerestory stained-glass windows (Y = 16.5..26.5)
            cl.add_pointed_lancet_window(b, (s * (x_half - 0.1), ym, 21.6), (-s, 0, 0), 5.6, 10.6, m_stone, m_gold, gm_clere, mullions=3)
            # Pews inside nave
            cl.add_gothic_pew(b, s * 4.55, by + 2.6, 0.0, width=4.4, m_wood=m_wood, m_gold=m_gold, m_cushion=m_cushion)
            cl.add_gothic_pew(b, s * 4.55, by + 5.6, 0.0, width=4.4, m_wood=m_wood, m_gold=m_gold, m_cushion=m_cushion)
        # Hanging sanctuary braziers down the arcade!
        cl.add_hanging_brazier(b, -6.2, ym, 13.5, 6.2, m_iron, m_gold, m_glow, radius=0.58)
        cl.add_hanging_brazier(b, 6.2, ym, 13.5, 6.2, m_iron, m_gold, m_glow, radius=0.58)

    # Back wall closure with rose window so test render feels enclosed
    b.add_box((0, 26.0, 16.0), (32.0, 1.4, 34.0), m_stone)
    cl.add_rose_window(b, (0, 25.1, 17.5), (0, -1, 0), 6.2, m_stone, m_gold, m_glass_cool, m_glow)
    cl.add_sculpted_angel_altar(b, 0, 21.5, 0.0, m_stone, m_ivory, m_gold, m_glow)

    b.finalize()

    # Setup soft atmospheric EEVEE render test lighting
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys() else 'BLENDER_EEVEE'
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0.25

    world = bpy.data.worlds.new("CathedralWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.04, 0.06, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 0.8

    # Warm sun shafts cutting from left + cool blue fill from right
    l_data = bpy.data.lights.new("SunLeft", type='SUN')
    l_data.energy = 3.2
    l_data.color = (1.0, 0.82, 0.56)
    l_obj = bpy.data.objects.new("SunLeft", l_data)
    l_obj.rotation_euler = (math.radians(52), 0, math.radians(-68))
    col.objects.link(l_obj)

    for px, py, pz, en, col_rgb in [
        (-4.5, 10.0, 11.0, 1600, (1.0, 0.68, 0.34)),
        (4.5, 10.0, 11.0, 1400, (0.38, 0.68, 1.0)),
        (0.0, 19.5, 6.0, 2200, (1.0, 0.84, 0.58)),
    ]:
        pd = bpy.data.lights.new("Pt", type='POINT')
        pd.energy = en
        pd.color = col_rgb
        pd.shadow_soft_size = 1.6
        po = bpy.data.objects.new("Pt", pd)
        po.location = (px, py, pz)
        col.objects.link(po)

    cam_d = bpy.data.cameras.new("TestCam")
    cam_d.lens = 19.0
    cam = bpy.data.objects.new("TestCam", cam_d)
    col.objects.link(cam)
    scene.camera = cam

    def render_view(pos, target, fname):
        cam.location = Vector(pos)
        direction = Vector(target) - Vector(pos)
        cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(OUT_DIR, fname)
        bpy.ops.render.render(write_still=True)

    render_view((0.0, -3.5, 2.1), (0.0, 22.0, 10.5), "blender_nave_test_eye.png")
    render_view((0.0, 0.5, 2.0), (0.0, 16.0, 29.0), "blender_nave_test_vault.png")

    return {"objects": len(bpy.data.objects), "eye": "blender_nave_test_eye.png", "vault": "blender_nave_test_vault.png"}

result = build_nave_bay_test()
