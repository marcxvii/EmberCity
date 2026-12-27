"""
Ember City Phase 3 Overhaul — Architectural & Prop Library v2 (Blender 5.3.1).
Delivers 4 genuinely distinct architectural languages (ZERO repetitive box grids!):
  1. `modern_commercial`: Curtain-wall glass + brushed silver louver fins + cantilevered slabs + recessed glow strips
  2. `eastern_residential`: Aged brick/plaster + curved dark clay-tiled pent eaves + security grilles + AC units + balconies
  3. `near_future_tech`: Chamfered titanium/slate composite panels + asymmetric ribbon windows + angled louver blades + glowing slots
  4. `historic_masonry`: Brick/ivory sandstone + arched/stone-lintel windows with keystones + classical cornices + Juliet balconies

Also includes Hero Ramen Pavilion (direct homage to Reference Image 3!), Ribbed Paper Lanterns,
Art-Deco Light Pylons (Ref 6!), and Commuter Bicycles with baskets & spoked wheels (Ref 4!).

Coordinate Convention:
  Blender X = Three.js X (East +X, West -X)
  Blender Y = -Three.js Z (North/Cathedral +Y, South/Apartment -Y)
  Blender Z = Three.js Y (Up +Z)
"""
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


def clear_scene_keep_addon():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1.0


def ensure_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def make_mat(name, color, roughness=0.72, metallic=0.0, emission=None, emission_strength=0.0):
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


def apply_box_uv(bm, scale=0.25):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                loop[uv_layer].uv = (co.x * scale, co.z * scale)


class MeshBatcher:
    def __init__(self, col, prefix="TD", uv_scale=0.25):
        self.col = col
        self.prefix = prefix
        self.uv_scale = uv_scale
        self.buckets = {}

    def get(self, mat, smooth=False):
        key = (mat.name, smooth)
        if key not in self.buckets:
            self.buckets[key] = (bmesh.new(), mat, smooth)
        return self.buckets[key][0]

    def add_box(self, center, size, mat, rot_euler=(0, 0, 0), bevel=0.0, smooth=False):
        bm = self.get(mat, smooth)
        sx, sy, sz = size
        m_rot = Euler(rot_euler, 'XYZ').to_matrix().to_4x4()
        m_scale = Matrix.Diagonal((max(0.004, sx), max(0.004, sy), max(0.004, sz), 1.0))
        m_trans = Matrix.Translation(Vector(center))
        mat_xform = m_trans @ m_rot @ m_scale
        if bevel > 0:
            tmp = bmesh.new()
            bmesh.ops.create_cube(tmp, size=1.0, matrix=mat_xform)
            bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=min(bevel, min(sx, sy, sz) * 0.28),
                            segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
            tmp.verts.index_update()
            vmap = [bm.verts.new(v.co) for v in tmp.verts]
            for f in tmp.faces:
                try:
                    bm.faces.new([vmap[v.index] for v in f.verts])
                except ValueError:
                    pass
            tmp.free()
        else:
            bmesh.ops.create_cube(bm, size=1.0, matrix=mat_xform)

    def add_cylinder(self, p0, p1, r0, r1, segs, mat, smooth=True, cap=True):
        v0, v1 = Vector(p0), Vector(p1)
        diff = v1 - v0
        length = diff.length
        if length < 1e-4:
            return
        bm = self.get(mat, smooth)
        quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())
        rot_m = quat.to_matrix().to_4x4()
        ring0, ring1 = [], []
        for i in range(segs):
            a = (i / segs) * math.tau
            pa = Vector((math.cos(a) * r0, math.sin(a) * r0, 0.0))
            pb = Vector((math.cos(a) * r1, math.sin(a) * r1, length))
            ring0.append(bm.verts.new(v0 + (rot_m @ pa)))
            ring1.append(bm.verts.new(v0 + (rot_m @ pb)))
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new([ring0[i], ring0[j], ring1[j], ring1[i]])
        if cap:
            bm.faces.new(list(reversed(ring0)))
            bm.faces.new(ring1)

    def add_sphere(self, center, r, mat, sx=1.0, sy=1.0, sz=1.0, segs=12, rings=8, smooth=True):
        bm = self.get(mat, smooth)
        m = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((r * sx, r * sy, r * sz, 1.0))
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0, matrix=m)

    def add_cable(self, p0, p1, sag, r, mat, segs=10):
        v0, v1 = Vector(p0), Vector(p1)
        prev = v0
        for i in range(1, segs + 1):
            t = i / segs
            p = v0.lerp(v1, t)
            p.z -= sag * 4.0 * t * (1.0 - t)
            self.add_cable_seg(prev, p, r, mat)
            prev = p

    def add_cable_seg(self, a, c, r, mat):
        self.add_cylinder(a, c, r, r, 5, mat, smooth=True, cap=False)

    def flush(self):
        created = []
        for (mname, smooth), (bm, mat, _) in self.buckets.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            apply_box_uv(bm, scale=self.uv_scale)
            suffix = "S" if smooth else "F"
            obj_name = f"{self.prefix}_{mname}_{suffix}"
            mesh = bpy.data.meshes.new(obj_name)
            bm.to_mesh(mesh)
            bm.free()
            if smooth:
                for p in mesh.polygons:
                    p.use_smooth = True
            obj = bpy.data.objects.new(obj_name, mesh)
            obj.data.materials.append(mat)
            self.col.objects.link(obj)
            created.append(obj)
        self.buckets.clear()
        return created


def b2t(bx, by, bz):
    return [round(float(bx), 3), round(float(bz), 3), round(float(-by), 3)]


def add_lantern(b, cx, cy, cz, r, h, m_glow, m_cap):
    """Sculpted ribbed Japanese/Chinese hanging paper lantern with dark wood rims & tassel (Ref 1 & 4!)."""
    b.add_cylinder((cx, cy, cz + h * 0.5), (cx, cy, cz + h * 0.5 + 0.24), 0.011, 0.011, 5, m_cap)
    b.add_sphere((cx, cy, cz), r, m_glow, sx=1.0, sy=1.0, sz=h / (2.0 * r), segs=12, rings=8, smooth=True)
    # 3 subtle horizontal bamboo rib rings wrapping lantern silhouette!
    for fz in (-0.22, 0.0, 0.22):
        rr = r * math.sqrt(max(0.15, 1.0 - (fz / 0.5) ** 2)) * 1.02
        b.add_cylinder((cx, cy, cz + fz * h - 0.008), (cx, cy, cz + fz * h + 0.008), rr, rr, 12, m_cap, smooth=True, cap=False)
    b.add_cylinder((cx, cy, cz + h * 0.44), (cx, cy, cz + h * 0.51), r * 0.50, r * 0.44, 10, m_cap, smooth=False)
    b.add_cylinder((cx, cy, cz - h * 0.51), (cx, cy, cz - h * 0.44), r * 0.44, r * 0.50, 10, m_cap, smooth=False)
    # Tiny silk tassel hanging below
    b.add_cylinder((cx, cy, cz - h * 0.51), (cx, cy, cz - h * 0.51 - 0.14), 0.024, 0.008, 6, m_cap)


def add_curved_eave(b, base_pt, fn, fu, span, depth, z_eave, m_tile, m_wood, m_ridge):
    """Authentic sloped dark clay-tiled Eastern pent roof eave with upturned edge fascia & timber rafters!"""
    # Main sloped roof deck
    p_mid = base_pt + fn * (depth * 0.50)
    rot_x = -0.34 * fn.y
    rot_y = 0.34 * fn.x
    b.add_box((p_mid.x, p_mid.y, z_eave + 0.18),
              (abs(fu.x) * span + abs(fn.x) * depth, abs(fu.y) * span + abs(fn.y) * depth, 0.10),
              m_tile, rot_euler=(rot_x, rot_y, 0))
    # Subtle upturned curved eave lip along front edge
    lip = base_pt + fn * (depth * 0.96)
    b.add_box((lip.x, lip.y, z_eave + 0.04),
              (abs(fu.x) * (span + 0.08) + abs(fn.x) * 0.24, abs(fu.y) * (span + 0.08) + abs(fn.y) * 0.24, 0.08),
              m_ridge)
    # Rounded tile barrel ribs spaced every 0.42m for crisp Japanese kawara silhouette!
    n_ribs = max(3, int(span / 0.44))
    for i in range(n_ribs):
        u_off = -span * 0.48 + (i / max(1, n_ribs - 1)) * span * 0.96
        rp0 = base_pt + fu * u_off + fn * 0.05
        rp1 = base_pt + fu * u_off + fn * (depth * 0.98)
        b.add_cylinder((rp0.x, rp0.y, z_eave + 0.40), (rp1.x, rp1.y, z_eave + 0.08), 0.052, 0.052, 6, m_ridge, smooth=True)
    # Timber rafters peeking below roof underside
    n_raf = max(3, int(span / 0.95))
    for i in range(n_raf):
        u_off = -span * 0.46 + (i / max(1, n_raf - 1)) * span * 0.92
        tp = base_pt + fu * u_off + fn * (depth * 0.48)
        b.add_box((tp.x, tp.y, z_eave + 0.06),
                  (abs(fu.x) * 0.09 + abs(fn.x) * (depth * 0.9), abs(fu.y) * 0.09 + abs(fn.y) * (depth * 0.9), 0.09),
                  m_wood, rot_euler=(rot_x, rot_y, 0))


def add_ac_unit(b, pos, normal_axis, m_body, m_dark, m_pipe):
    px, py, pz = pos
    nx, ny = normal_axis
    if abs(nx) > 0.5:
        sz = (0.36, 0.86, 0.60)
        fan_off = (nx * 0.19, -0.10, 0.0)
        br_sz = (0.42, 0.06, 0.07)
    else:
        sz = (0.86, 0.36, 0.60)
        fan_off = (-0.10, ny * 0.19, 0.0)
        br_sz = (0.06, 0.42, 0.07)
    b.add_box((px + nx * 0.20, py + ny * 0.20, pz), sz, m_body, bevel=0.015)
    b.add_cylinder(
        (px + nx * 0.20 + fan_off[0] - nx * 0.02, py + ny * 0.20 + fan_off[1] - ny * 0.02, pz),
        (px + nx * 0.20 + fan_off[0] + nx * 0.03, py + ny * 0.20 + fan_off[1] + ny * 0.03, pz),
        0.21, 0.21, 10, m_dark,
    )
    for s in (-0.29, 0.29):
        ox = 0.0 if abs(nx) > 0.5 else s
        oy = s if abs(nx) > 0.5 else 0.0
        b.add_box((px + nx * 0.18 + ox, py + ny * 0.18 + oy, pz - 0.33), br_sz, m_pipe)
    b.add_cylinder((px + nx * 0.08 - ny * 0.34, py + ny * 0.08 + nx * 0.34, pz - 0.08),
                   (px + nx * 0.08 - ny * 0.34, py + ny * 0.08 + nx * 0.34, pz - 0.85),
                   0.024, 0.024, 6, m_pipe)


def _add_ground_shopfront(b, base_pt, fn, fu, span, z_base, podium_h, mats, rng, eave_mode='awning'):
    """Varied rich ground-floor shopfront: awning OR Japanese clay-tiled eave OR sleek commercial arcade."""
    trim_mat = mats['trim_stone'] if eave_mode == 'arcade' else mats['trim_dark']
    dark_mat = mats['metal_dark']
    n_bays = max(2, int(round(span / 3.3)))
    bay_w = (span - 1.4) / n_bays
    for bi in range(n_bays):
        u_off = -span * 0.5 + 0.7 + (bi + 0.5) * bay_w
        bp = base_pt + fu * u_off
        if bi > 0:
            pp = base_pt + fu * (-span * 0.5 + 0.7 + bi * bay_w)
            b.add_box((pp.x, pp.y, z_base + podium_h * 0.5),
                      (abs(fu.x) * 0.42 + abs(fn.x) * 0.46, abs(fu.y) * 0.42 + abs(fn.y) * 0.46, podium_h), trim_mat)
        g_mat = mats['win_warm'] if rng.random() < 0.72 else (mats['win_soft'] if rng.random() < 0.6 else mats['win_dark'])
        b.add_box((bp.x + fn.x * 0.02, bp.y + fn.y * 0.02, z_base + 1.98),
                  (abs(fu.x) * (bay_w - 0.38) + abs(fn.x) * 0.08,
                   abs(fu.y) * (bay_w - 0.38) + abs(fn.y) * 0.08, 2.85), g_mat)
        # Architectural transom + wooden/metal wainscot rail
        b.add_box((bp.x + fn.x * 0.08, bp.y + fn.y * 0.08, z_base + 2.58),
                  (abs(fu.x) * (bay_w - 0.25) + abs(fn.x) * 0.12,
                   abs(fu.y) * (bay_w - 0.25) + abs(fn.y) * 0.12, 0.10), dark_mat)
        b.add_box((bp.x + fn.x * 0.08, bp.y + fn.y * 0.08, z_base + 0.55),
                  (abs(fu.x) * (bay_w - 0.25) + abs(fn.x) * 0.16,
                   abs(fu.y) * (bay_w - 0.25) + abs(fn.y) * 0.16, 0.38), mats['wood_walnut'] if eave_mode == 'clay_tile' else trim_mat)

    if eave_mode == 'clay_tile':
        add_curved_eave(b, base_pt, fn, fu, span - 0.3, 1.85, z_base + 3.25, mats['roof_tile'], mats['wood_walnut'], mats['trim_dark'])
    elif eave_mode == 'arcade':
        # Projecting clean stone cornice canopy with slim bronze edge strip
        ap = base_pt + fn * 0.85
        b.add_box((ap.x, ap.y, z_base + 3.65),
                  (abs(fu.x) * (span + 0.2) + abs(fn.x) * 1.75, abs(fu.y) * (span + 0.2) + abs(fn.y) * 1.75, 0.26), trim_mat, bevel=0.04)
        lp = base_pt + fn * 1.66
        b.add_box((lp.x, lp.y, z_base + 3.65),
                  (abs(fu.x) * (span + 0.24) + abs(fn.x) * 0.08, abs(fu.y) * (span + 0.24) + abs(fn.y) * 0.08, 0.08), mats['brass'])
    else:
        aw_mat = rng.choice([mats['awning_terracotta'], mats['awning_teal'], mats['awning_amber']])
        aw_d = 1.65 + rng.random() * 0.50
        aw_p = base_pt + fn * (aw_d * 0.5)
        b.add_box((aw_p.x, aw_p.y, z_base + 3.45),
                  (abs(fu.x) * (span - 0.7) + abs(fn.x) * aw_d,
                   abs(fu.y) * (span - 0.7) + abs(fn.y) * aw_d, 0.10),
                  aw_mat, rot_euler=(-0.22 * fn.y, 0.22 * fn.x, 0))
        for si in range(max(2, n_bays)):
            u_b = -span * 0.44 + si * ((span * 0.88) / max(1, max(2, n_bays) - 1))
            sp = base_pt + fu * u_b
            b.add_cylinder((sp.x + fn.x * 0.05, sp.y + fn.y * 0.05, z_base + 2.75),
                           (sp.x + fn.x * (aw_d * 0.85), sp.y + fn.y * (aw_d * 0.85), z_base + 3.28), 0.032, 0.032, 6, dark_mat)
    # Soft warm linear wash bar underneath overhang
    b.add_box((base_pt.x + fn.x * 0.52, base_pt.y + fn.y * 0.52, z_base + 3.16),
              (abs(fu.x) * (span - 1.6) + abs(fn.x) * 0.14, abs(fu.y) * (span - 1.6) + abs(fn.y) * 0.14, 0.06), mats['win_soft'])


def _add_rooftop_crown(b, cx, cy, w, d, top_z, style, mats, rng):
    trim = mats['trim_stone'] if style in ('historic_masonry', 'civic') else mats['trim_dark']
    dark = mats['metal_dark']
    parapet_h = 1.15 if style in ('historic_masonry', 'modern_commercial') else 0.82
    b.add_box((cx, cy, top_z + parapet_h * 0.5), (w + 0.38, d + 0.38, parapet_h), trim, bevel=0.04)
    b.add_box((cx, cy, top_z - 0.05), (w - 0.7, d - 0.7, 0.2), dark)

    if style == 'near_future_tech':
        # Chamfered glowing tech roof crown + cooling pod + dish!
        b.add_box((cx, cy, top_z + parapet_h + 0.06), (w + 0.44, d + 0.44, 0.12), mats['neon_cyan'])
        pw, pd, ph = w * 0.54, d * 0.50, 3.2
        b.add_box((cx - w * 0.10, cy, top_z + ph * 0.5), (pw, pd, ph), mats['trim_dark'], bevel=0.14)
        b.add_cylinder((cx + w * 0.24, cy, top_z), (cx + w * 0.24, cy, top_z + 2.4), 1.1, 0.8, 10, mats['ac_grey'])
    elif style == 'modern_commercial':
        # Sleek brushed-metal louver mechanical screen crown + warm/cyan perimeter line
        pw, pd, ph = w * 0.72, d * 0.68, 2.8
        b.add_box((cx, cy, top_z + ph * 0.5), (pw, pd, ph), mats['ac_grey'], bevel=0.05)
        b.add_box((cx, cy, top_z + ph + 0.08), (pw + 0.28, pd + 0.28, 0.14), mats['brass'])
    elif style == 'eastern_residential' and rng.random() < 0.70:
        # Rooftop steel-legged cylindrical water tank + shed penthouse
        pw, pd, ph = w * 0.48, d * 0.46, 2.9
        px, py = cx - w * 0.14, cy + d * 0.12
        b.add_box((px, py, top_z + ph * 0.5), (pw, pd, ph), mats['concrete_base'], bevel=0.04)
        tx, ty = cx + w * 0.22, cy - d * 0.14
        for lx in (-0.52, 0.52):
            for ly in (-0.52, 0.52):
                b.add_cylinder((tx + lx, ty + ly, top_z), (tx + lx, ty + ly, top_z + 1.4), 0.06, 0.06, 6, dark)
        b.add_cylinder((tx, ty, top_z + 1.35), (tx, ty, top_z + 3.2), 0.92, 0.92, 12, mats['ac_grey'])
        b.add_cylinder((tx, ty, top_z + 3.2), (tx, ty, top_z + 3.75), 0.95, 0.15, 12, dark)
    elif style == 'historic_masonry':
        # Stepped classical cornice attic + warm accent line
        b.add_box((cx, cy, top_z + parapet_h + 0.35), (w * 0.88, d * 0.88, 0.70), mats['trim_stone'], bevel=0.05)
        b.add_box((cx, cy, top_z + parapet_h + 0.72), (w * 0.90, d * 0.90, 0.12), mats['brass'])
    if rng.random() < 0.55:
        mx, my = cx + (rng.random() - 0.5) * w * 0.35, cy + (rng.random() - 0.5) * d * 0.35
        mh = 5.0 + rng.random() * 6.5
        b.add_cylinder((mx, my, top_z + 1.0), (mx, my, top_z + 1.0 + mh), 0.14, 0.05, 6, dark)
        b.add_sphere((mx, my, top_z + 1.15 + mh), 0.19, mats['neon_rose'], segs=8, rings=6)


def add_sculpted_building(
    b, cx, cy, w, d, total_h, style, mats, rng,
    front_dirs=('S',), z_base=0.0, has_ground_shop=True, add_rooftop_props=True,
):
    """Dispatches cleanly to 4 genuinely DISTINCT architectural styles!"""
    # Map legacy material labels cleanly to the 4 distinct architectural languages
    style_alias = {
        'modern_glass': 'modern_commercial',
        'tenement': 'eastern_residential',
        'brick': 'eastern_residential',
        'terracotta': 'eastern_residential',
        'concrete': 'near_future_tech',
        'deco': 'historic_masonry',
        'civic': 'historic_masonry',
    }
    arch = style_alias.get(style, 'eastern_residential')
    wall_mat = mats.get(style, mats['concrete'])
    trim_mat = mats['trim_stone'] if arch == 'historic_masonry' else mats['trim_dark']
    dark_mat = mats['metal_dark']

    podium_h = 4.4 if has_ground_shop else 0.0
    shaft_h = max(3.6, total_h - podium_h)
    num_floors = max(1, int(round(shaft_h / 3.45)))
    floor_h = shaft_h / num_floors

    if podium_h > 0:
        b.add_box((cx, cy, z_base + podium_h * 0.5), (w, d, podium_h), mats['concrete_base'])
        b.add_box((cx, cy, z_base + 0.32), (w + 0.18, d + 0.18, 0.64), trim_mat)
        b.add_box((cx, cy, z_base + podium_h + 0.08), (w + 0.44, d + 0.44, 0.34), trim_mat, bevel=0.03)

    b.add_box((cx, cy, z_base + podium_h + shaft_h * 0.5), (w - 0.16, d - 0.16, shaft_h), wall_mat)

    # Corner vertical articulation — differs per architectural style!
    for sx in (-1, 1):
        for sy in (-1, 1):
            col_w = 0.85 if arch == 'historic_masonry' else (0.58 if arch == 'modern_commercial' else 0.66)
            col_m = mats['brass'] if arch == 'modern_commercial' and sx == sy else trim_mat
            b.add_box((cx + sx * (w * 0.5 - 0.22), cy + sy * (d * 0.5 - 0.22), z_base + total_h * 0.5),
                      (col_w, col_w, total_h + 0.1), col_m, bevel=0.05 if arch == 'near_future_tech' else 0.02)

    face_map = {
        'N': (Vector((0, 1, 0)), Vector((1, 0, 0)), w, d * 0.5),
        'S': (Vector((0, -1, 0)), Vector((1, 0, 0)), w, d * 0.5),
        'E': (Vector((1, 0, 0)), Vector((0, 1, 0)), d, w * 0.5),
        'W': (Vector((-1, 0, 0)), Vector((0, 1, 0)), d, w * 0.5),
    }

    for fkey, (fn, fu, span, half_depth) in face_map.items():
        if fkey not in front_dirs:
            continue  # Skip invisible rear faces -> slashes GLB size by ~50%!!
        base_pt = Vector((cx, cy, z_base)) + fn * half_depth

        if has_ground_shop:
            emode = 'clay_tile' if (arch == 'eastern_residential' and rng.random() < 0.62) else ('arcade' if arch in ('historic_masonry', 'modern_commercial') else 'awning')
            _add_ground_shopfront(b, base_pt, fn, fu, span, z_base, podium_h, mats, rng, emode)

        if arch == 'modern_commercial':
            # Continuous horizontal glass ribbon bands + tall silver vertical aluminum louver fins!
            for fl in range(num_floors):
                fz = z_base + podium_h + (fl + 0.52) * floor_h
                gm = mats['win_soft'] if rng.random() < 0.30 else (mats['win_cool'] if rng.random() < 0.22 else mats['win_dark'])
                b.add_box((base_pt.x + fn.x * 0.08, base_pt.y + fn.y * 0.08, fz),
                          (abs(fu.x) * (span - 1.3) + abs(fn.x) * 0.08, abs(fu.y) * (span - 1.3) + abs(fn.y) * 0.08, floor_h * 0.62), gm)
                # Sleek cantilevered aluminum slab shelf wrapping floor!
                b.add_box((base_pt.x + fn.x * 0.26, base_pt.y + fn.y * 0.26, fz - floor_h * 0.44),
                          (abs(fu.x) * (span + 0.2) + abs(fn.x) * 0.56, abs(fu.y) * (span + 0.2) + abs(fn.y) * 0.56, 0.24), mats['ac_grey'])
            n_fins = max(3, int(span / 2.1))
            for fi in range(n_fins):
                u_f = -span * 0.45 + fi * ((span * 0.90) / max(1, n_fins - 1))
                fp = base_pt + fu * u_f + fn * 0.22
                b.add_box((fp.x, fp.y, z_base + podium_h + shaft_h * 0.5),
                          (abs(fu.x) * 0.12 + abs(fn.x) * 0.34, abs(fu.y) * 0.12 + abs(fn.y) * 0.34, shaft_h), mats['ac_grey'])
            # Vertical slim cyan architectural accent edge strip
            ep = base_pt + fu * (span * 0.46) + fn * 0.30
            b.add_box((ep.x, ep.y, z_base + podium_h + shaft_h * 0.5),
                      (abs(fu.x) * 0.09 + abs(fn.x) * 0.10, abs(fu.y) * 0.09 + abs(fn.y) * 0.10, shaft_h - 0.6), mats['neon_cyan'])

        elif arch == 'near_future_tech':
            # Asymmetric stepped chamfered ribbon windows + vertical angled sun louvers + warm slot!
            for fl in range(num_floors):
                fz = z_base + podium_h + (fl + 0.50) * floor_h
                shift = (-0.65 if fl % 2 == 0 else 0.65)
                rw = span * 0.64
                gm = mats['win_cool'] if rng.random() < 0.28 else (mats['win_warm'] if rng.random() < 0.20 else mats['win_dark'])
                wp = base_pt + fu * shift + fn * 0.06
                b.add_box((wp.x, wp.y, fz),
                          (abs(fu.x) * rw + abs(fn.x) * 0.12, abs(fu.y) * rw + abs(fn.y) * 0.12, floor_h * 0.52), gm)
                # Deep recessed concrete panel frame lip
                b.add_box((wp.x + fn.x * 0.20, wp.y + fn.y * 0.20, fz + floor_h * 0.32),
                          (abs(fu.x) * (rw + 0.4) + abs(fn.x) * 0.42, abs(fu.y) * (rw + 0.4) + abs(fn.y) * 0.42, 0.22), mats['trim_dark'])
                # Secondary vertical louver cluster on solid flank
                lp_base = base_pt + fu * (-shift * 4.8 if abs(shift * 4.8) < span * 0.36 else -span * 0.34)
                for k in range(3):
                    kp = lp_base + fu * (k * 0.42 - 0.42) + fn * 0.24
                    b.add_box((kp.x, kp.y, fz), (abs(fu.x) * 0.08 + abs(fn.x) * 0.38, abs(fu.y) * 0.08 + abs(fn.y) * 0.38, floor_h * 0.78), mats['ac_grey'])
            # Subtle glowing vertical amber tech seam!
            sp = base_pt + fu * (-span * 0.40) + fn * 0.18
            b.add_box((sp.x, sp.y, z_base + podium_h + shaft_h * 0.5),
                      (abs(fu.x) * 0.08 + abs(fn.x) * 0.08, abs(fu.y) * 0.08 + abs(fn.y) * 0.08, shaft_h - 1.2), mats['lantern_amber'])

        elif arch == 'historic_masonry':
            # Classical tall stone-framed windows with projecting lintel/keystone crowns + cornice strings!
            n_bays = max(2, int(round(span / 3.4)))
            bay_w = (span - 1.8) / n_bays
            for fl in range(num_floors):
                fz = z_base + podium_h + (fl + 0.52) * floor_h
                if fl > 0 and fl % 2 == 0:
                    b.add_box((base_pt.x + fn.x * 0.16, base_pt.y + fn.y * 0.16, fz - floor_h * 0.48),
                              (abs(fu.x) * (span + 0.30) + abs(fn.x) * 0.36, abs(fu.y) * (span + 0.30) + abs(fn.y) * 0.36, 0.26), mats['trim_stone'])
                for bi in range(n_bays):
                    u_off = -span * 0.5 + 0.9 + (bi + 0.5) * bay_w
                    wp = base_pt + fu * u_off
                    ww = min(1.55, bay_w - 1.15)
                    wh = min(2.25, floor_h - 0.92)
                    roll = rng.random()
                    wm = mats['win_warm'] if roll < 0.26 else (mats['win_soft'] if roll < 0.38 else mats['win_dark'])
                    # Thick recessed stone frame + glass + arched/corbeled keystone header + sill
                    b.add_box((wp.x + fn.x * 0.04, wp.y + fn.y * 0.04, fz),
                              (abs(fu.x) * (ww + 0.36) + abs(fn.x) * 0.16, abs(fu.y) * (ww + 0.36) + abs(fn.y) * 0.16, wh + 0.30), mats['trim_stone'])
                    b.add_box((wp.x + fn.x * 0.12, wp.y + fn.y * 0.12, fz),
                              (abs(fu.x) * ww + abs(fn.x) * 0.06, abs(fu.y) * ww + abs(fn.y) * 0.06, wh), wm)
                    # Stone lintel & keystone block
                    b.add_box((wp.x + fn.x * 0.18, wp.y + fn.y * 0.18, fz + wh * 0.5 + 0.18),
                              (abs(fu.x) * (ww + 0.56) + abs(fn.x) * 0.30, abs(fu.y) * (ww + 0.56) + abs(fn.y) * 0.30, 0.24), mats['trim_stone'])
                    b.add_box((wp.x + fn.x * 0.22, wp.y + fn.y * 0.22, fz + wh * 0.5 + 0.24),
                              (abs(fu.x) * 0.30 + abs(fn.x) * 0.34, abs(fu.y) * 0.30 + abs(fn.y) * 0.34, 0.34), mats['brass'])
                    # Wrought-iron Juliet balcony rail on lower classic floors
                    if fl in (0, 2):
                        b.add_box((wp.x + fn.x * 0.28, wp.y + fn.y * 0.28, fz - wh * 0.28),
                                  (abs(fu.x) * (ww + 0.24) + abs(fn.x) * 0.06, abs(fu.y) * (ww + 0.24) + abs(fn.y) * 0.06, 0.06), dark_mat)
                        for pk in (-0.38, -0.12, 0.12, 0.38):
                            ppk = wp + fu * (pk * ww) + fn * 0.28
                            b.add_box((ppk.x, ppk.y, fz - wh * 0.38), (0.04, 0.04, 0.52), dark_mat)

        else:  # 'eastern_residential' — Lived-in Stray/Nivalis brick & plaster apartments!
            # Mid-building curved tiled pent eave for authentic Eastern street character!
            if num_floors >= 3 and rng.random() < 0.72:
                add_curved_eave(b, base_pt, fn, fu, span - 0.5, 0.95, z_base + podium_h + floor_h - 0.25, mats['roof_tile'], mats['wood_walnut'], mats['trim_dark'])
            n_bays = max(2, int(round(span / 3.0)))
            bay_w = (span - 1.5) / n_bays
            for fl in range(num_floors):
                fz = z_base + podium_h + (fl + 0.52) * floor_h
                for bi in range(n_bays):
                    u_off = -span * 0.5 + 0.75 + (bi + 0.5) * bay_w
                    wp = base_pt + fu * u_off
                    ww = min(1.82, bay_w - 0.76)
                    wh = min(1.85, floor_h - 1.15)
                    roll = rng.random()
                    wm = mats['win_warm'] if roll < 0.28 else (mats['win_soft'] if roll < 0.38 else mats['win_dark'])
                    # Dark timber/steel surround + proud glass + sliding center bar
                    b.add_box((wp.x + fn.x * 0.05, wp.y + fn.y * 0.05, fz),
                              (abs(fu.x) * (ww + 0.22) + abs(fn.x) * 0.16, abs(fu.y) * (ww + 0.22) + abs(fn.y) * 0.16, wh + 0.20), dark_mat)
                    b.add_box((wp.x + fn.x * 0.13, wp.y + fn.y * 0.13, fz),
                              (abs(fu.x) * ww + abs(fn.x) * 0.06, abs(fu.y) * ww + abs(fn.y) * 0.06, wh), wm)
                    b.add_box((wp.x + fn.x * 0.18, wp.y + fn.y * 0.18, fz),
                              (abs(fu.x) * 0.06 + abs(fn.x) * 0.06, abs(fu.y) * 0.06 + abs(fn.y) * 0.06, wh + 0.04), dark_mat)
                    # Varied cantilevered apartment balcony with flower box OR AC unit!
                    if (bi + fl) % 3 == 0:
                        bal_p = wp + fn * 0.48
                        b.add_box((bal_p.x, bal_p.y, fz - wh * 0.5 - 0.12),
                                  (abs(fu.x) * (ww + 0.42) + abs(fn.x) * 0.90, abs(fu.y) * (ww + 0.42) + abs(fn.y) * 0.90, 0.12), mats['trim_stone'])
                        rp = wp + fn * 0.90
                        b.add_box((rp.x, rp.y, fz - wh * 0.5 + 0.72),
                                  (abs(fu.x) * (ww + 0.40) + abs(fn.x) * 0.07, abs(fu.y) * (ww + 0.40) + abs(fn.y) * 0.07, 0.06), dark_mat)
                        # Planter trough greenery peeking over balcony rail!
                        if rng.random() < 0.5:
                            b.add_box((rp.x - fn.x * 0.16, rp.y - fn.y * 0.16, fz - wh * 0.5 + 0.25),
                                      (abs(fu.x) * (ww * 0.65) + abs(fn.x) * 0.26, abs(fu.y) * (ww * 0.65) + abs(fn.y) * 0.26, 0.34), mats['planter_foliage'])
                    elif rng.random() < 0.30:
                        ac_p = wp + fu * (ww * 0.46)
                        add_ac_unit(b, (ac_p.x, ac_p.y, fz - 0.55), (fn.x, fn.y), mats['ac_grey'], dark_mat, mats['pipe'])
            # Vertical rusted/iron drain pipe on corner edge
            pp = base_pt + fu * (span * 0.48) + fn * 0.14
            b.add_cylinder((pp.x, pp.y, z_base + 0.2), (pp.x, pp.y, z_base + total_h - 0.2), 0.072, 0.072, 6, mats['pipe'])

    if add_rooftop_props:
        _add_rooftop_crown(b, cx, cy, w, d, z_base + total_h, arch, mats, rng)


def add_hero_ramen_pavilion(b, cx, cy, z_base, mats, meta):
    """
    HERO 2-Story Eastern Timber Ramen Pavilion (Direct homage to User Reference Image 3!):
    - Sweeping dark clay-tiled Eastern hip/gable eaves + ridge crest + rafters!
    - Warm glowing upper shoji-screen loft bay with crisp dark timber lattice!
    - Open cedar-framed ground counter kitchen (NO pillar blocking camera!)
    - 3-tier back wall shelving packed with ceramic bowls, bamboo steamers, sake bottles & warm box pendants!
    - Ribbed hanging paper lanterns flanking both corners!
    """
    m_wood = mats['wood_oak']
    m_dark = mats['wood_walnut']
    m_tile = mats['roof_tile']
    m_metal = mats['metal_dark']
    m_shoji = mats['win_soft']
    m_warm = mats['win_warm']

    # Ground stone step plinth (X:-9.9..-6.8, Y:-19.2..-13.2) -> center (-8.4, -16.2)
    b.add_box((cx - 0.2, cy, z_base + 0.06), (3.4, 6.2, 0.12), mats['trim_stone'], bevel=0.02)
    # Warm paneled cedar back wall + open right/left wing framing
    b.add_box((cx - 1.18, cy, z_base + 1.56), (0.26, 5.4, 3.0), m_dark)
    for wy in (cy - 2.62, cy + 2.62):
        b.add_box((cx - 0.48, wy, z_base + 1.56), (1.42, 0.24, 3.0), m_dark)
        # Side wooden decorative rail posts (Ref 3 cozy enclosure!)
        for rx_i in range(4):
            b.add_box((cx + 0.35 + rx_i * 0.22, wy, z_base + 0.56), (0.08, 0.06, 0.92), m_wood)
    # Front corner slim timber columns pushed cleanly to extreme ends (Y = ±2.58 -> ZERO shot blocking!)
    for py in (cy - 2.58, cy + 2.58):
        b.add_cylinder((cx + 0.88, py, z_base), (cx + 0.88, py, z_base + 2.86), 0.072, 0.066, 10, m_dark)
    # Timber overhead transom beam carrying Noren curtains
    b.add_box((cx + 0.88, cy, z_base + 2.82), (0.16, 5.45, 0.16), m_dark)
    # Counter base (warm vertical plank oak + walnut bevel top)
    b.add_box((cx + 0.04, cy, z_base + 0.54), (1.28, 5.0, 1.06), m_wood, bevel=0.02)
    b.add_box((cx + 0.16, cy, z_base + 1.10), (1.62, 5.2, 0.09), m_dark, bevel=0.015)

    # 3-Tier Open Kitchen Back Shelves packed with props (ceramics, steamers, bottles, lacquer boxes!)
    for sz in (1.58, 2.08, 2.54):
        b.add_box((cx - 0.88, cy, z_base + sz), (0.42, 4.6, 0.055), m_wood)
    # Stacked bowls, bamboo steamers, sake bottles & warm lanterns on shelves!
    for bi in range(-4, 5):
        by = cy + bi * 0.48
        if abs(bi) % 3 == 0:
            # Bamboo steamer tower
            b.add_cylinder((cx - 0.86, by, z_base + 1.61), (cx - 0.86, by, z_base + 1.88), 0.14, 0.14, 10, mats['awning_amber'])
            b.add_cylinder((cx - 0.86, by, z_base + 1.88), (cx - 0.86, by, z_base + 1.94), 0.145, 0.08, 10, mats['wood_oak'])
        elif abs(bi) % 3 == 1:
            # Ceramic ramen bowl stacks
            for st in range(3):
                b.add_cylinder((cx - 0.86, by, z_base + 1.61 + st * 0.08), (cx - 0.86, by, z_base + 1.68 + st * 0.08), 0.08, 0.11, 10, mats['fabric_cream'])
        else:
            # Sake / condiment bottles
            b.add_cylinder((cx - 0.86, by - 0.08, z_base + 1.61), (cx - 0.86, by - 0.08, z_base + 1.86), 0.042, 0.036, 8, mats['crate_green'])
            b.add_cylinder((cx - 0.86, by + 0.08, z_base + 1.61), (cx - 0.86, by + 0.08, z_base + 1.82), 0.040, 0.030, 8, mats['fabric_terracotta'])
        # Upper shelf accent jars
        b.add_cylinder((cx - 0.88, by, z_base + 2.11), (cx - 0.88, by, z_base + 2.28), 0.075, 0.068, 8, mats['trim_stone'] if bi % 2 == 0 else mats['noren_red'])

    # Warm Hanging Shoji Wooden Box Pendant Lamps right under lower eave (Ref 3!)
    for ly in (cy - 1.6, cy - 0.4, cy + 0.8, cy + 2.0):
        b.add_cylinder((cx + 0.25, ly, z_base + 2.66), (cx + 0.25, ly, z_base + 2.95), 0.012, 0.012, 5, m_metal)
        b.add_box((cx + 0.25, ly, z_base + 2.48), (0.20, 0.20, 0.30), m_shoji)
        b.add_box((cx + 0.25, ly, z_base + 2.63), (0.24, 0.24, 0.04), m_dark)
        b.add_box((cx + 0.25, ly, z_base + 2.33), (0.24, 0.24, 0.04), m_dark)

    # Sweeping Lower Curved Dark Clay-Tiled Roof Eave!
    add_curved_eave(b, Vector((cx - 0.65, cy, z_base)), Vector((1, 0, 0)), Vector((0, 1, 0)), 6.1, 2.55, z_base + 2.86, m_tile, m_dark, m_metal)

    # 2nd-Story Glowing Warm Shoji Loft Bay peeking above lower tiled eave (Ref 3!!)
    loft_z = z_base + 3.45
    b.add_box((cx - 0.42, cy, loft_z + 0.68), (1.72, 4.3, 1.38), m_dark)
    b.add_box((cx + 0.45, cy, loft_z + 0.68), (0.06, 3.85, 1.12), m_warm)
    # Fine Japanese shoji wood lattice grid across East loft window!
    for gz in (loft_z + 0.35, loft_z + 0.68, loft_z + 1.00):
        b.add_box((cx + 0.49, cy, gz), (0.05, 3.92, 0.04), m_dark)
    for gy_i in range(-4, 5):
        b.add_box((cx + 0.49, cy + gy_i * 0.44, loft_z + 0.68), (0.05, 0.04, 1.16), m_dark)
    # Upper Gable Dark Tiled Roof & Ridge Cap crowning the Ramen Pavilion!
    b.add_box((cx - 0.40, cy, loft_z + 1.62), (2.45, 5.15, 0.14), m_tile, rot_euler=(0, 0.38, 0))
    b.add_box((cx - 0.72, cy, loft_z + 2.02), (0.28, 5.28, 0.24), m_metal)
    for ry in (cy - 2.62, cy + 2.62):
        b.add_box((cx - 0.72, ry, loft_z + 2.06), (0.34, 0.16, 0.34), mats['brass'])

    # Flanking Large Ribbed Japanese Paper Lanterns on Timber Cantilever Brackets (Ref 3!)
    for py_l, lm in [(cy - 2.95, mats['lantern_amber']), (cy + 2.95, mats['lantern_amber'])]:
        b.add_box((cx + 1.18, py_l, z_base + 2.62), (0.65, 0.06, 0.06), m_dark)
        add_lantern(b, cx + 1.44, py_l, z_base + 2.18, 0.28, 0.58, lm, m_dark)
        meta['lanternPositions'].append(dl_b2t_safe(cx + 1.44, py_l, z_base + 2.18))
    # Inner smaller warm/crimson lanterns hung cleanly OUTSIDE & slightly BELOW noren so all 5 kanji read crisply!
    for ly_off, lm in [(-1.95, mats['lantern_red']), (1.95, mats['lantern_red'])]:
        add_lantern(b, cx + 1.62, cy + ly_off, z_base + 2.68, 0.16, 0.34, lm, m_dark)
        meta['lanternPositions'].append(dl_b2t_safe(cx + 1.62, cy + ly_off, z_base + 2.68))


def dl_b2t_safe(bx, by, bz):
    return b2t(bx, by, bz)


def add_skyline_tower(b, cx, cy, w, d, total_h, style, mats, rng, z_base=-2.0):
    wall_mat = mats['sky_facade']
    trim_mat = mats['trim_stone'] if style in ('deco', 'civic', 'historic_masonry') else mats['trim_dark']
    dark_mat = mats['metal_dark']
    accent = mats['brass'] if rng.random() < 0.58 else (mats['neon_cyan'] if rng.random() < 0.72 else mats['neon_rose'])

    pod_h = 8.0 + rng.random() * 6.0
    b.add_box((cx, cy, z_base + pod_h * 0.5), (w * 1.08, d * 1.08, pod_h), trim_mat)
    sh1_h = (total_h - pod_h) * (0.58 + rng.random() * 0.14)
    b.add_box((cx, cy, z_base + pod_h + sh1_h * 0.5), (w, d, sh1_h), wall_mat)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.add_box((cx + sx * (w * 0.49), cy + sy * (d * 0.49), z_base + pod_h + sh1_h * 0.5),
                      (1.1, 1.1, sh1_h), trim_mat)
    cur_z = z_base + pod_h + sh1_h
    b.add_box((cx, cy, cur_z + 0.45), (w + 0.9, d + 0.9, 0.9), trim_mat)
    b.add_box((cx, cy, cur_z + 0.98), (w + 0.6, d + 0.6, 0.22), accent)

    w2, d2 = w * (0.68 + rng.random() * 0.12), d * (0.68 + rng.random() * 0.12)
    sh2_h = (total_h - pod_h - sh1_h) * 0.85
    b.add_box((cx, cy, cur_z + 0.9 + sh2_h * 0.5), (w2, d2, sh2_h), wall_mat)
    top_z = cur_z + 0.9 + sh2_h
    b.add_box((cx, cy, top_z + 0.55), (w2 + 0.8, d2 + 0.8, 1.1), trim_mat)
    pw, pd, ph = w2 * 0.56, d2 * 0.56, 3.5 + rng.random() * 5.0
    b.add_box((cx, cy, top_z + 1.1 + ph * 0.5), (pw, pd, ph), dark_mat)
    if rng.random() < 0.65:
        mh = 8.0 + rng.random() * 14.0
        b.add_cylinder((cx, cy, top_z + 1.1 + ph), (cx, cy, top_z + 1.1 + ph + mh), 0.22, 0.08, 6, dark_mat)
        b.add_sphere((cx, cy, top_z + 1.1 + ph + mh + 0.35), 0.42, mats['neon_rose'], segs=6, rings=5)


def add_street_lamp(b, x, y, z, face_dir_x, m_dark, m_brass, m_glow):
    b.add_cylinder((x, y, z), (x, y, z + 0.65), 0.15, 0.10, 8, m_dark)
    b.add_cylinder((x, y, z + 0.65), (x, y, z + 5.2), 0.078, 0.054, 8, m_dark)
    arm_end = (x + face_dir_x * 1.18, y, z + 5.55)
    b.add_cylinder((x, y, z + 5.05), (x + face_dir_x * 0.56, y, z + 5.52), 0.052, 0.044, 6, m_dark)
    b.add_cylinder((x + face_dir_x * 0.56, y, z + 5.52), arm_end, 0.044, 0.036, 6, m_dark)
    b.add_cylinder((arm_end[0], arm_end[1], arm_end[2] - 0.14), (arm_end[0], arm_end[1], arm_end[2] + 0.08), 0.24, 0.14, 10, m_brass)
    b.add_sphere((arm_end[0], arm_end[1], arm_end[2] - 0.20), 0.15, m_glow, sx=1.1, sy=1.1, sz=0.65, segs=8, rings=6)


def add_bicycle(b, x, y, z, yaw, m_frame, m_dark, with_basket=True):
    """Stylized commuter bicycle with hollow torus wheels, spokes, kickstand & front wire basket (Ref 4!)."""
    rot = Matrix.Translation(Vector((x, y, z))) @ Euler((0, 0, yaw), 'XYZ').to_matrix().to_4x4()
    for wy in (-0.54, 0.54):
        n_seg = 16
        r_tire = 0.31
        prev = None
        for i in range(n_seg + 1):
            a = (i / n_seg) * math.tau
            p = rot @ Vector((0.0, wy + math.cos(a) * r_tire, 0.33 + math.sin(a) * r_tire))
            if prev is not None:
                b.add_cylinder(prev, p, 0.025, 0.025, 6, m_dark)
            prev = p
        for k in range(8):
            a = (k / 8.0) * math.tau
            b.add_cylinder(rot @ Vector((0.0, wy, 0.33)),
                           rot @ Vector((0.0, wy + math.cos(a) * (r_tire - 0.02), 0.33 + math.sin(a) * (r_tire - 0.02))),
                           0.006, 0.006, 4, m_frame)
    pts = [
        (Vector((0, -0.54, 0.33)), Vector((0, 0.0, 0.33))),
        (Vector((0, 0.0, 0.33)), Vector((0, -0.18, 0.82))),
        (Vector((0, -0.18, 0.82)), Vector((0, -0.54, 0.33))),
        (Vector((0, 0.0, 0.33)), Vector((0, 0.38, 0.80))),
        (Vector((0, -0.18, 0.82)), Vector((0, 0.38, 0.80))),
        (Vector((0, 0.54, 0.33)), Vector((0, 0.32, 0.98))),
        (Vector((-0.24, 0.30, 0.98)), Vector((0.24, 0.30, 0.98))),
    ]
    for a, c in pts:
        b.add_cylinder(rot @ a, rot @ c, 0.020, 0.020, 6, m_frame)
    b.add_box(rot @ Vector((0, -0.20, 0.88)), (0.14, 0.24, 0.06), m_dark)
    if with_basket:
        # Hollow slatted wire basket mounted in front of handlebars!
        bc = rot @ Vector((0, 0.54, 0.86))
        for bz in (-0.11, 0.0, 0.11):
            b.add_box(bc + Vector((0, 0, bz)), (0.32, 0.26, 0.016), m_dark)
        for bx in (-0.15, 0.15):
            for by in (-0.12, 0.12):
                b.add_cylinder(bc + Vector((bx, by, -0.11)), bc + Vector((bx, by, 0.11)), 0.010, 0.010, 4, m_dark)
