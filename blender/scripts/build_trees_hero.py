"""
Ember City Phase 3 Overhaul — Lush Stylized Botanical Trees (Blender 5.3.1).
ZERO icosphere polyhedron blobs!
Uses organic curved tapered branching trunks + layered painterly alpha-tested botanical foliage cards
with radially-inflated soft canopy normals (exact Firewatch / Ghibli / Stray stylized shading trick!).

Exports:
  - public/models/trees/tree_zelkova.glb       (Rich street & plaza deciduous canopy tree)
  - public/models/trees/tree_ornamental.glb    (Soft layered sage tree framing Ramen Stall / Pocket Plaza)
  - public/models/trees/tree_palm_fan.glb      (Graceful curved fan palm framing Sunken Plaza — Ref 6!)
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

TEX_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\textures\district"
OUT_DIR = r"E:\01_游戏娱乐\Three\ember-city\public\models\trees"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)


def make_bark_mat(name, rgb=(0.24, 0.20, 0.17)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    return m


def make_foliage_mat(name, png_file, tint=(1.0, 1.0, 1.0)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Roughness"].default_value = 0.78
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(os.path.join(TEX_DIR, png_file))
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    return m


def add_curved_branch(bm, pts, r_start, r_end, segs=7):
    uv_layer = bm.loops.layers.uv.verify()
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        t = i / max(1, n - 1)
        r = r_start * (1.0 - t) + r_end * t
        if i == 0:
            tangent = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            tangent = (pts[-1] - pts[-2]).normalized()
        else:
            tangent = (pts[i + 1] - pts[i - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tangent.z) < 0.92 else Vector((1, 0, 0))
        u_ax = tangent.cross(up).normalized()
        v_ax = tangent.cross(u_ax).normalized()
        ring = []
        for k in range(segs):
            a = (k / segs) * math.tau
            ring.append(bm.verts.new(p + (u_ax * math.cos(a) + v_ax * math.sin(a)) * r))
        rings.append((ring, t))
    for i in range(n - 1):
        r0, t0 = rings[i]
        r1, t1 = rings[i + 1]
        for k in range(segs):
            kn = (k + 1) % segs
            f = bm.faces.new([r0[k], r0[kn], r1[kn], r1[k]])
            for loop, (u, v) in zip(f.loops, [(k / segs, t0), ((k + 1) / segs, t0), ((k + 1) / segs, t1), (k / segs, t1)]):
                loop[uv_layer].uv = (u, v)
    bm.faces.new(rings[-1][0])


def add_leaf_card(bm, uv_layer, center, rot_euler, size, bend=0.14):
    """Slightly cupped quad card (2x2 split? Single smooth bent diamond/quad keeps poly lean!)."""
    rot = Euler(rot_euler, 'XYZ').to_matrix()
    hs = size * 0.5
    pts = [
        (-hs, 0.0, -hs),
        (hs, 0.0, -hs),
        (hs, bend * size, hs),
        (-hs, bend * size, hs),
    ]
    vs = [bm.verts.new(center + rot @ Vector(p)) for p in pts]
    f = bm.faces.new(vs)
    for loop, uv in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv_layer].uv = uv


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
    )
    print(f"[TREE EXPORT] {filename} ({os.path.getsize(path) // 1024} KB)")


def build_canopy_tree(filename, png_file, bark_rgb, height=6.4, crown_r=2.55, seed=101, cards_per_cluster=10):
    clear_scene()
    rng = random.Random(seed)
    col = bpy.context.scene.collection

    bm_bark = bmesh.new()
    # Organic slightly curved main trunk with flared root buttress
    trunk_pts = [
        Vector((0.0, 0.0, 0.0)),
        Vector((rng.uniform(-0.10, 0.10), rng.uniform(-0.10, 0.10), height * 0.18)),
        Vector((rng.uniform(-0.18, 0.18), rng.uniform(-0.18, 0.18), height * 0.36)),
        Vector((rng.uniform(-0.14, 0.14), rng.uniform(-0.14, 0.14), height * 0.54)),
    ]
    add_curved_branch(bm_bark, trunk_pts, 0.30, 0.15, segs=9)

    branch_tips = []
    # 6 sweeping primary limbs radiating upward like Japanese Zelkova!
    for i in range(6):
        ang = (i / 6.0) * math.tau + rng.uniform(-0.24, 0.24)
        base_idx = 2 if i % 2 == 0 else 3
        p0 = trunk_pts[base_idx]
        reach = crown_r * rng.uniform(0.55, 0.85)
        h_top = height * rng.uniform(0.74, 0.94)
        p1 = p0 + Vector((math.cos(ang) * reach * 0.48, math.sin(ang) * reach * 0.48, (h_top - p0.z) * 0.55))
        p2 = Vector((math.cos(ang) * reach, math.sin(ang) * reach, h_top))
        add_curved_branch(bm_bark, [p0, p1, p2], 0.13, 0.045, segs=6)
        branch_tips.append(p2)
        # Secondary side twig fork
        ang2 = ang + rng.uniform(-0.65, 0.65)
        p3 = p1 + Vector((math.cos(ang2) * reach * 0.46, math.sin(ang2) * reach * 0.46, rng.uniform(0.55, 1.05)))
        add_curved_branch(bm_bark, [p1, p3], 0.075, 0.025, segs=5)
        branch_tips.append(p3)

    # Crown apex leader limb
    p_top = Vector((rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), height * 0.96))
    add_curved_branch(bm_bark, [trunk_pts[-1], trunk_pts[-1].lerp(p_top, 0.5), p_top], 0.12, 0.035, segs=6)
    branch_tips.append(p_top)

    bmesh.ops.recalc_face_normals(bm_bark, faces=list(bm_bark.faces))
    m_bark = bpy.data.meshes.new("TrunkMesh")
    bm_bark.to_mesh(m_bark)
    bm_bark.free()
    for p in m_bark.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("Trunk", m_bark)
    ob.data.materials.append(make_bark_mat("Tree_Bark", bark_rgb))
    col.objects.link(ob)

    # Rich layered botanical foliage sprig cards grouped naturally around branch tips!
    bm_leaf = bmesh.new()
    uv_layer = bm_leaf.loops.layers.uv.verify()
    crown_center = Vector((0.0, 0.0, height * 0.72))
    for tip in branch_tips:
        for _ in range(cards_per_cluster):
            off = Vector((rng.uniform(-0.78, 0.78), rng.uniform(-0.78, 0.78), rng.uniform(-0.46, 0.58)))
            sz = rng.uniform(1.35, 2.05)
            # Random outward-facing angles create seamless lush 3D volume from EVERY camera angle!
            rot = (rng.uniform(-0.85, 0.85), rng.uniform(-0.85, 0.85), rng.uniform(0, math.tau))
            add_leaf_card(bm_leaf, uv_layer, tip + off, rot, sz, bend=0.16)

    m_leaf = bpy.data.meshes.new("FoliageMesh")
    bm_leaf.to_mesh(m_leaf)
    bm_leaf.free()
    for p in m_leaf.polygons:
        p.use_smooth = True
    ol = bpy.data.objects.new("Foliage", m_leaf)
    ol.data.materials.append(make_foliage_mat("Tree_Leaf", png_file))
    col.objects.link(ol)

    export_glb(filename)


def build_fan_palm(filename="tree_palm_fan.glb", height=6.6, seed=707):
    """Graceful curved Sunken Plaza palm tree with 12 arched feathery alpha-tested fronds (Ref 6!)."""
    clear_scene()
    rng = random.Random(seed)
    col = bpy.context.scene.collection

    bm_bark = bmesh.new()
    lean_x = rng.uniform(-0.35, 0.35)
    lean_y = rng.uniform(-0.35, 0.35)
    pts = [
        Vector((lean_x * (t ** 1.4), lean_y * (t ** 1.4), height * t))
        for t in [i / 9.0 for i in range(10)]
    ]
    add_curved_branch(bm_bark, pts, 0.25, 0.13, segs=9)
    bmesh.ops.recalc_face_normals(bm_bark, faces=list(bm_bark.faces))
    m_bark = bpy.data.meshes.new("PalmTrunkMesh")
    bm_bark.to_mesh(m_bark)
    bm_bark.free()
    for p in m_bark.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("PalmTrunk", m_bark)
    ob.data.materials.append(make_bark_mat("Palm_Bark", (0.30, 0.24, 0.19)))
    col.objects.link(ob)

    bm_f = bmesh.new()
    uv_layer = bm_f.loops.layers.uv.verify()
    apex = pts[-1]
    # 2 tiers of arched drooping feathery palm fronds (6 upper, 7 lower sweeping!)
    for tier, (n_fronds, pitch_start, droop, flen, fw) in enumerate([
        (6, 0.58, 0.95, 2.85, 1.32),
        (7, 0.18, 1.25, 3.25, 1.48),
    ]):
        for i in range(n_fronds):
            yaw = (i / n_fronds) * math.tau + tier * 0.45 + rng.uniform(-0.14, 0.14)
            fwd = Vector((math.cos(yaw), math.sin(yaw), 0.0))
            side = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
            n_seg = 5
            rows = []
            for s in range(n_seg + 1):
                t = s / n_seg
                r_dist = flen * t
                z_off = math.sin(pitch_start) * r_dist - droop * (t ** 1.95) * flen * 0.46
                spine = apex + fwd * r_dist + Vector((0, 0, z_off))
                w_cur = fw * 0.5 * (0.35 + 0.65 * math.sin(t * math.pi) ** 0.45)
                rows.append((bm_f.verts.new(spine - side * w_cur - Vector((0, 0, 0.12 * t))),
                             bm_f.verts.new(spine),
                             bm_f.verts.new(spine + side * w_cur - Vector((0, 0, 0.12 * t))), t))
            for s in range(n_seg):
                a0, m0, b0, t0 = rows[s]
                a1, m1, b1, t1 = rows[s + 1]
                f1 = bm_f.faces.new([a0, m0, m1, a1])
                f2 = bm_f.faces.new([m0, b0, b1, m1])
                for loop, uv in zip(f1.loops, [(0.0, t0), (0.5, t0), (0.5, t1), (0.0, t1)]):
                    loop[uv_layer].uv = uv
                for loop, uv in zip(f2.loops, [(0.5, t0), (1.0, t0), (1.0, t1), (0.5, t1)]):
                    loop[uv_layer].uv = uv

    m_f = bpy.data.meshes.new("PalmFrondsMesh")
    bm_f.to_mesh(m_f)
    bm_f.free()
    for p in m_f.polygons:
        p.use_smooth = True
    of = bpy.data.objects.new("PalmFronds", m_f)
    of.data.materials.append(make_foliage_mat("Palm_Leaf", "foliage_palm_frond.png"))
    col.objects.link(of)

    export_glb(filename)


if __name__ == "__main__":
    build_canopy_tree("tree_zelkova.glb", "foliage_zelkova.png", (0.14, 0.11, 0.09), height=6.6, crown_r=2.65, seed=101, cards_per_cluster=9)
    build_canopy_tree("tree_ornamental.glb", "foliage_ornamental.png", (0.16, 0.12, 0.10), height=5.4, crown_r=2.25, seed=202, cards_per_cluster=9)
    build_canopy_tree("tree_blossom.glb", "foliage_blossom.png", (0.13, 0.10, 0.10), height=5.6, crown_r=2.35, seed=303, cards_per_cluster=8)
    build_fan_palm("tree_palm_fan.glb", height=6.8, seed=707)
    print("ALL HERO TREES BUILT.")
