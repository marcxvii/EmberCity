"""
Ember City Phase 3 — Tide District (潮汐街区) Architectural & Prop Library (Blender 5.3.1).
High-craft stylized low-poly / mid-poly modular architecture with real recessed window reveals,
cornices, balconies, awnings, HVAC details, lanterns, ramen cart, cafe interior & skywalk curves.

Coordinate Convention (same as Phase 1 & Phase 2!):
  Blender X  = Three.js X (East +X, West -X)
  Blender Y  = -Three.js Z (North/Cathedral +Y, South/Apartment -Y)
  Blender Z  = Three.js Y (Up +Z)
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
    """Groups geometry per (material_name, smooth) to minimize WebGPU draw calls."""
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
            # Bevel inside a tiny isolated 8-vert temp bmesh (O(1), NEVER O(N^2)!)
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

    def add_loft(self, rings, mat, smooth=True, cap_start=True, cap_end=True):
        bm = self.get(mat, smooth)
        vr = [[bm.verts.new(Vector(p)) for p in r] for r in rings]
        n = len(vr[0])
        for k in range(len(vr) - 1):
            r0, r1 = vr[k], vr[k + 1]
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new([r0[i], r0[j], r1[j], r1[i]])
        if cap_start:
            bm.faces.new(list(reversed(vr[0])))
        if cap_end:
            bm.faces.new(vr[-1])

    def add_sphere(self, center, r, mat, sx=1.0, sy=1.0, sz=1.0, segs=10, rings=7, smooth=True):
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
            self.add_cylinder(prev, p, r, r, 5, mat, smooth=True, cap=False)
            prev = p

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
    """Convert Blender (X, Y, Z-up) -> Three.js (X, Y-up, Z)."""
    return [round(float(bx), 3), round(float(bz), 3), round(float(-by), 3)]


def add_lantern(b, cx, cy, cz, r, h, m_glow, m_cap):
    """Sculpted Japanese/cyber hanging paper lantern with dark wood top/bottom caps."""
    b.add_cylinder((cx, cy, cz + h * 0.5), (cx, cy, cz + h * 0.5 + 0.22), 0.012, 0.012, 5, m_cap)
    b.add_sphere((cx, cy, cz), r, m_glow, sx=1.0, sy=1.0, sz=h / (2.0 * r), segs=10, rings=7, smooth=True)
    b.add_cylinder((cx, cy, cz + h * 0.44), (cx, cy, cz + h * 0.50), r * 0.52, r * 0.46, 8, m_cap, smooth=False)
    b.add_cylinder((cx, cy, cz - h * 0.50), (cx, cy, cz - h * 0.44), r * 0.46, r * 0.52, 8, m_cap, smooth=False)


def add_ac_unit(b, pos, normal_axis, m_body, m_dark, m_pipe):
    """Wall-mounted exterior AC condenser unit with recessed dark fan grille & conduit pipe."""
    px, py, pz = pos
    nx, ny = normal_axis
    # Body oriented facing (nx, ny)
    if abs(nx) > 0.5:
        sz = (0.36, 0.86, 0.62)
        fan_off = (nx * 0.19, -0.10, 0.0)
        br_off = (-nx * 0.04, 0.0, -0.34)
        br_sz = (0.42, 0.06, 0.08)
    else:
        sz = (0.86, 0.36, 0.62)
        fan_off = (-0.10, ny * 0.19, 0.0)
        br_off = (0.0, -ny * 0.04, -0.34)
        br_sz = (0.06, 0.42, 0.08)
    b.add_box((px + nx * 0.20, py + ny * 0.20, pz), sz, m_body, bevel=0.015)
    b.add_box((px + nx * 0.20 + fan_off[0], py + ny * 0.20 + fan_off[1], pz),
              (0.05 if abs(nx) > 0.5 else 0.48, 0.48 if abs(nx) > 0.5 else 0.05, 0.46), m_dark)
    # Brackets underneath
    for s in (-0.30, 0.30):
        ox = 0.0 if abs(nx) > 0.5 else s
        oy = s if abs(nx) > 0.5 else 0.0
        b.add_box((px + nx * 0.20 + ox + br_off[0], py + ny * 0.20 + oy + br_off[1], pz + br_off[2]), br_sz, m_pipe)
    # Small insulated conduit line down to wall
    b.add_cylinder((px + nx * 0.08 + (-ny * 0.34), py + ny * 0.08 + (nx * 0.34), pz - 0.1),
                   (px + nx * 0.08 + (-ny * 0.34), py + ny * 0.08 + (nx * 0.34), pz - 0.85),
                   0.025, 0.025, 6, m_pipe)


def add_sculpted_building(
    b, cx, cy, w, d, total_h, style, mats, rng,
    front_dirs=('S',), z_base=0.0, has_ground_shop=True, sign_slots=None,
    setback_top=True, add_rooftop_props=True,
):
    """
    Constructs a commercial-quality stylized multi-story urban building (NO plain boxes!):
    - Ground commercial podium (4.2m tall) with pilasters, recessed glowing shopfront glass, sloped awning canopy
    - Upper shaft with recessed window bays, stone sills, mullions, cantilevered balconies, external pipes/AC units
    - Architectural string courses, stepped parapet coping, penthouse setback, water tank / HVAC / skylight / antenna
    front_dirs: subset of ('N', 'S', 'E', 'W') indicating Blender-space sides (+Y=N, -Y=S, +X=E, -X=W)
                that face streets/alleys and receive rich street-level detail!
    """
    wall_mat = mats[style]
    trim_mat = mats['trim_stone'] if style in ('deco', 'brick', 'civic') else mats['trim_dark']
    dark_mat = mats['metal_dark']
    glass_dark = mats['win_dark']
    win_warm = mats['win_warm']
    win_soft = mats['win_soft']
    win_cool = mats['win_cool']
    awning_mat = mats['awning_terracotta'] if rng.random() < 0.45 else (mats['awning_teal'] if rng.random() < 0.65 else mats['awning_amber'])
    brass_mat = mats['brass']
    ac_mat = mats['ac_grey']

    podium_h = 4.4 if has_ground_shop else 0.0
    shaft_h = max(3.6, total_h - podium_h)
    num_floors = max(1, int(round(shaft_h / 3.45)))
    floor_h = shaft_h / num_floors

    # Core podium & upper mass (solid silhouette, inset slightly inside pilasters/cornices)
    if podium_h > 0:
        b.add_box((cx, cy, z_base + podium_h * 0.5), (w, d, podium_h), mats['concrete_base'])
        # Heavy stone base plinth band
        b.add_box((cx, cy, z_base + 0.35), (w + 0.16, d + 0.16, 0.70), trim_mat)
        # Podium cornice ledge separating retail from apartments above
        b.add_box((cx, cy, z_base + podium_h + 0.10), (w + 0.48, d + 0.48, 0.38), trim_mat, bevel=0.04)

    b.add_box((cx, cy, z_base + podium_h + shaft_h * 0.5), (w - 0.16, d - 0.16, shaft_h), wall_mat)

    # Corner sculptural pilasters framing vertical edges cleanly
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.add_box((cx + sx * (w * 0.5 - 0.24), cy + sy * (d * 0.5 - 0.24), z_base + total_h * 0.5),
                      (0.68, 0.68, total_h + 0.1), trim_mat, bevel=0.03)

    # Subtle mid-rise cornice bands every 2-3 floors for Art-Deco rhythm
    for fl in range(1, num_floors):
        if fl % 2 == 0 or style == 'deco':
            fz = z_base + podium_h + fl * floor_h
            b.add_box((cx, cy, fz), (w + 0.26, d + 0.26, 0.22), trim_mat)

    # Roofline parapet coping wall (authentic recessed flat roof, never a raw cube top!)
    parapet_h = 0.85 if style != 'deco' else 1.35
    b.add_box((cx, cy, z_base + total_h + parapet_h * 0.5), (w + 0.36, d + 0.36, parapet_h), trim_mat, bevel=0.04)
    # Recessed tar roof floor
    b.add_box((cx, cy, z_base + total_h - 0.05), (w - 0.8, d - 0.8, 0.2), dark_mat)

    # Add facade detail on each face
    face_map = {
        'N': (Vector((0, 1, 0)), Vector((1, 0, 0)), w, d * 0.5),
        'S': (Vector((0, -1, 0)), Vector((1, 0, 0)), w, d * 0.5),
        'E': (Vector((1, 0, 0)), Vector((0, 1, 0)), d, w * 0.5),
        'W': (Vector((-1, 0, 0)), Vector((0, 1, 0)), d, w * 0.5),
    }

    for fkey, (fn, fu, span, half_depth) in face_map.items():
        is_front = fkey in front_dirs
        base_pt = Vector((cx, cy, z_base)) + fn * half_depth
        n_bays = max(2, int(round(span / 3.1)))
        bay_w = (span - 1.4) / n_bays

        # Ground floor commercial storefront along street-facing sides
        if has_ground_shop and is_front:
            for bi in range(n_bays):
                u_off = -span * 0.5 + 0.7 + (bi + 0.5) * bay_w
                bp = base_pt + fu * u_off
                # Pier between shopfront bays
                if bi > 0:
                    pp = base_pt + fu * (-span * 0.5 + 0.7 + bi * bay_w)
                    b.add_box((pp.x, pp.y, z_base + podium_h * 0.5),
                              (abs(fu.x) * 0.38 + abs(fn.x) * 0.42, abs(fu.y) * 0.38 + abs(fn.y) * 0.42, podium_h),
                              trim_mat)
                # Glowing warm retail window plane recessed slightly behind frame!
                g_mat = win_warm if rng.random() < 0.72 else (win_soft if rng.random() < 0.6 else glass_dark)
                b.add_box((bp.x + fn.x * 0.02, bp.y + fn.y * 0.02, z_base + 1.95),
                          (abs(fu.x) * (bay_w - 0.36) + abs(fn.x) * 0.08,
                           abs(fu.y) * (bay_w - 0.36) + abs(fn.y) * 0.08, 2.75), g_mat)
                # Mullion transom cross
                b.add_box((bp.x + fn.x * 0.07, bp.y + fn.y * 0.07, z_base + 2.45),
                          (abs(fu.x) * (bay_w - 0.25) + abs(fn.x) * 0.12,
                           abs(fu.y) * (bay_w - 0.25) + abs(fn.y) * 0.12, 0.10), dark_mat)
                b.add_box((bp.x + fn.x * 0.07, bp.y + fn.y * 0.07, z_base + 1.95),
                          (abs(fu.x) * 0.08 + abs(fn.x) * 0.12,
                           abs(fu.y) * 0.08 + abs(fn.y) * 0.12, 2.85), dark_mat)

            # Sloped protruding storefront awning canopy!
            aw_d = 1.55 + rng.random() * 0.45
            aw_pos = base_pt + fn * (aw_d * 0.5)
            rot_x = -0.22 * fn.y
            rot_y = 0.22 * fn.x
            b.add_box((aw_pos.x, aw_pos.y, z_base + 3.45),
                      (abs(fu.x) * (span - 0.9) + abs(fn.x) * aw_d,
                       abs(fu.y) * (span - 0.9) + abs(fn.y) * aw_d, 0.10),
                      awning_mat, rot_euler=(rot_x, rot_y, 0))
            # Slim canopy support brackets
            for si in range(max(2, n_bays)):
                u_b = -span * 0.5 + 0.9 + si * ((span - 1.8) / max(1, max(2, n_bays) - 1))
                sp = base_pt + fu * u_b
                b.add_cylinder((sp.x + fn.x * 0.05, sp.y + fn.y * 0.05, z_base + 2.75),
                               (sp.x + fn.x * (aw_d * 0.85), sp.y + fn.y * (aw_d * 0.85), z_base + 3.28),
                               0.032, 0.032, 6, dark_mat)
            # Warm under-canopy valance glow strip (soft warm retail wash onto sidewalk!)
            b.add_box((base_pt.x + fn.x * 0.52, base_pt.y + fn.y * 0.52, z_base + 3.28),
                      (abs(fu.x) * (span - 1.6) + abs(fn.x) * 0.14,
                       abs(fu.y) * (span - 1.6) + abs(fn.y) * 0.14, 0.06), win_warm)

        # Upper story recessed windows, sills, balconies & AC units!
        balcony_style = rng.random()
        for fl in range(num_floors):
            fz = z_base + podium_h + (fl + 0.52) * floor_h
            for bi in range(n_bays):
                u_off = -span * 0.5 + 0.7 + (bi + 0.5) * bay_w
                wp = base_pt + fu * u_off + fn * (-0.08)
                win_w = min(1.95, bay_w - 0.85)
                win_h = min(2.05, floor_h - 1.05)

                # Lighting mood: only ~38% of windows warmly lit so buildings NEVER look uniformly glowing!
                roll = rng.random()
                if roll < 0.24:
                    wm = win_warm
                elif roll < 0.34:
                    wm = win_soft
                elif roll < 0.39:
                    wm = win_cool
                else:
                    wm = glass_dark

                # Window frame surround + glass pane strictly OUTSIDE backing box + proud mullions!
                b.add_box((wp.x + fn.x * 0.06, wp.y + fn.y * 0.06, fz),
                          (abs(fu.x) * (win_w + 0.24) + abs(fn.x) * 0.22,
                           abs(fu.y) * (win_w + 0.24) + abs(fn.y) * 0.22, win_h + 0.24), dark_mat)
                b.add_box((wp.x + fn.x * 0.145, wp.y + fn.y * 0.145, fz),
                          (abs(fu.x) * win_w + abs(fn.x) * 0.07,
                           abs(fu.y) * win_w + abs(fn.y) * 0.07, win_h), wm)
                # Center vertical mullion & upper transom sitting proud of glass
                b.add_box((wp.x + fn.x * 0.19, wp.y + fn.y * 0.19, fz),
                          (abs(fu.x) * 0.06 + abs(fn.x) * 0.06,
                           abs(fu.y) * 0.06 + abs(fn.y) * 0.06, win_h + 0.04), dark_mat)
                b.add_box((wp.x + fn.x * 0.19, wp.y + fn.y * 0.19, fz + win_h * 0.18),
                          (abs(fu.x) * (win_w + 0.04) + abs(fn.x) * 0.06,
                           abs(fu.y) * (win_w + 0.04) + abs(fn.y) * 0.06, 0.06), dark_mat)
                # Projecting stone sill ledge
                b.add_box((wp.x + fn.x * 0.16, wp.y + fn.y * 0.16, fz - win_h * 0.5 - 0.10),
                          (abs(fu.x) * (win_w + 0.40) + abs(fn.x) * 0.30,
                           abs(fu.y) * (win_w + 0.40) + abs(fn.y) * 0.30, 0.14), trim_mat)

                # Cantilevered balcony on street-facing residences (varied per building!)
                if is_front and fl < num_floors - 0 and ((balcony_style < 0.55 and bi % 2 == fl % 2) or (balcony_style >= 0.55 and fl in (0, 2))):
                    bal_d = 0.92
                    bal_p = base_pt + fu * u_off + fn * (bal_d * 0.5)
                    b.add_box((bal_p.x, bal_p.y, fz - win_h * 0.5 - 0.16),
                              (abs(fu.x) * (win_w + 0.52) + abs(fn.x) * bal_d,
                               abs(fu.y) * (win_w + 0.52) + abs(fn.y) * bal_d, 0.14), trim_mat)
                    # Balcony front top handrail + pickets
                    rail_p = base_pt + fu * u_off + fn * (bal_d - 0.05)
                    b.add_box((rail_p.x, rail_p.y, fz - win_h * 0.5 + 0.80),
                              (abs(fu.x) * (win_w + 0.46) + abs(fn.x) * 0.08,
                               abs(fu.y) * (win_w + 0.46) + abs(fn.y) * 0.08, 0.07), dark_mat)
                    for pk in (-0.42, 0.0, 0.42):
                        ppk = rail_p + fu * (pk * win_w)
                        b.add_box((ppk.x, ppk.y, fz - win_h * 0.5 + 0.32),
                                  (0.06, 0.06, 0.94), dark_mat)

                # AC condenser units tucked organically near window edges on older/tenement buildings
                if is_front and style in ('brick', 'tenement', 'terracotta') and rng.random() < 0.24:
                    ac_p = base_pt + fu * (u_off + win_w * 0.42) + fn * 0.0
                    add_ac_unit(b, (ac_p.x, ac_p.y, fz - 0.65), (fn.x, fn.y), ac_mat, dark_mat, mats['pipe'])

        # Vertical utility drain pipe along one corner edge of alley/street facades
        if is_front and style in ('brick', 'tenement', 'terracotta'):
            pp = base_pt + fu * (span * 0.5 - 0.45) + fn * 0.14
            b.add_cylinder((pp.x, pp.y, z_base + 0.2), (pp.x, pp.y, z_base + total_h - 0.2),
                           0.075, 0.075, 6, mats['pipe'])

    # Stepped rooftop penthouse tier + sculpted water tank / HVAC / mast
    top_z = z_base + total_h
    if setback_top and total_h >= 14.0:
        pw, pd, ph = w * 0.64, d * 0.62, 3.6 + rng.random() * 2.8
        px = cx + (rng.random() - 0.5) * (w - pw) * 0.45
        py = cy + (rng.random() - 0.5) * (d - pd) * 0.45
        b.add_box((px, py, top_z + ph * 0.5), (pw, pd, ph), trim_mat, bevel=0.05)
        b.add_box((px, py, top_z + ph + 0.12), (pw + 0.3, pd + 0.3, 0.26), dark_mat)
        # Subtle warm skylight/penthouse window ribbon
        if rng.random() < 0.65:
            b.add_box((px, py - pd * 0.5 - 0.02, top_z + ph * 0.58), (pw * 0.62, 0.08, ph * 0.42), win_soft)
        if add_rooftop_props and rng.random() < 0.55:
            # Cylindrical roof water tank on steel legs!
            tx = px + pw * 0.26
            ty = py + pd * 0.18
            for lx in (-0.55, 0.55):
                for ly in (-0.55, 0.55):
                    b.add_cylinder((tx + lx, ty + ly, top_z + ph), (tx + lx, ty + ly, top_z + ph + 1.4), 0.07, 0.07, 6, dark_mat)
            b.add_cylinder((tx, ty, top_z + ph + 1.35), (tx, ty, top_z + ph + 3.25), 0.95, 0.95, 12, ac_mat)
            b.add_cylinder((tx, ty, top_z + ph + 3.25), (tx, ty, top_z + ph + 3.85), 0.98, 0.15, 12, dark_mat)
        if add_rooftop_props and rng.random() < 0.5:
            # Restrained comms mast + subtle rose aviation beacon
            mx, my = px - pw * 0.25, py
            mh = 5.5 + rng.random() * 8.0
            b.add_cylinder((mx, my, top_z + ph), (mx, my, top_z + ph + mh), 0.16, 0.06, 6, dark_mat)
            b.add_sphere((mx, my, top_z + ph + mh + 0.18), 0.22, mats['neon_rose'], segs=8, rings=6)
    elif add_rooftop_props:
        # Low-rise HVAC box + skylight vent
        b.add_box((cx - w * 0.18, cy + d * 0.14, top_z + 0.65), (1.9, 1.5, 1.3), ac_mat, bevel=0.05)
        b.add_box((cx + w * 0.22, cy - d * 0.16, top_z + 0.45), (1.4, 1.2, 0.9), dark_mat)
        b.add_cylinder((cx + w * 0.1, cy + d * 0.2, top_z), (cx + w * 0.1, cy + d * 0.2, top_z + 1.4), 0.14, 0.14, 8, mats['pipe'])

    # Subtle architectural cornice accent bar on select hero buildings (NEVER full glowing box!)
    if style == 'modern_glass' or (style == 'deco' and rng.random() < 0.55):
        accent = brass_mat if rng.random() < 0.6 else mats['neon_cyan']
        b.add_box((cx, cy, top_z + parapet_h - 0.18), (w + 0.42, d + 0.42, 0.12), accent)


# Distant sculpted skyline tower — rich stepped Art-Deco silhouette, NO micro window-box bloat!
def add_skyline_tower(b, cx, cy, w, d, total_h, style, mats, rng, z_base=-2.0):
    wall_mat = mats['sky_facade']
    trim_mat = mats['trim_stone'] if style in ('deco', 'civic') else mats['trim_dark']
    dark_mat = mats['metal_dark']
    accent = mats['brass'] if rng.random() < 0.55 else (mats['neon_cyan'] if rng.random() < 0.72 else mats['neon_rose'])

    # Podium base
    pod_h = 8.0 + rng.random() * 6.0
    b.add_box((cx, cy, z_base + pod_h * 0.5), (w * 1.10, d * 1.10, pod_h), trim_mat)
    # Main tower shaft with corner vertical fins/pilasters
    sh1_h = (total_h - pod_h) * (0.58 + rng.random() * 0.14)
    b.add_box((cx, cy, z_base + pod_h + sh1_h * 0.5), (w, d, sh1_h), wall_mat)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.add_box((cx + sx * (w * 0.49), cy + sy * (d * 0.49), z_base + pod_h + sh1_h * 0.5),
                      (1.1, 1.1, sh1_h), trim_mat)
    # Setback cornice collar + restrained glowing edge strip
    cur_z = z_base + pod_h + sh1_h
    b.add_box((cx, cy, cur_z + 0.45), (w + 0.9, d + 0.9, 0.9), trim_mat)
    b.add_box((cx, cy, cur_z + 0.98), (w + 0.6, d + 0.6, 0.24), accent)

    # Upper stepped tier
    w2, d2 = w * (0.68 + rng.random() * 0.12), d * (0.68 + rng.random() * 0.12)
    sh2_h = (total_h - pod_h - sh1_h) * 0.85
    b.add_box((cx, cy, cur_z + 0.9 + sh2_h * 0.5), (w2, d2, sh2_h), wall_mat)
    top_z = cur_z + 0.9 + sh2_h
    b.add_box((cx, cy, top_z + 0.55), (w2 + 0.8, d2 + 0.8, 1.1), trim_mat)
    # Penthouse + sculpted spire/crown + aviation beacon
    pw, pd, ph = w2 * 0.56, d2 * 0.56, 3.5 + rng.random() * 5.0
    b.add_box((cx, cy, top_z + 1.1 + ph * 0.5), (pw, pd, ph), dark_mat)
    if rng.random() < 0.65:
        mh = 8.0 + rng.random() * 16.0
        b.add_cylinder((cx, cy, top_z + 1.1 + ph), (cx, cy, top_z + 1.1 + ph + mh), 0.22, 0.08, 6, dark_mat)
        b.add_sphere((cx, cy, top_z + 1.1 + ph + mh + 0.35), 0.42, mats['neon_rose'], segs=6, rings=5)


def add_street_lamp(b, x, y, z, face_dir_x, m_dark, m_brass, m_glow):
    """Curved stylized urban streetlamp with warm amber downward lantern head."""
    b.add_cylinder((x, y, z), (x, y, z + 0.65), 0.16, 0.11, 8, m_dark)
    b.add_cylinder((x, y, z + 0.65), (x, y, z + 5.2), 0.085, 0.058, 8, m_dark)
    # Curved arm toward road
    arm_end = (x + face_dir_x * 1.15, y, z + 5.55)
    b.add_cylinder((x, y, z + 5.05), (x + face_dir_x * 0.55, y, z + 5.52), 0.055, 0.048, 6, m_dark)
    b.add_cylinder((x + face_dir_x * 0.55, y, z + 5.52), arm_end, 0.048, 0.04, 6, m_dark)
    # Brass collar + warm lamp housing
    b.add_cylinder((arm_end[0], arm_end[1], arm_end[2] - 0.14), (arm_end[0], arm_end[1], arm_end[2] + 0.08), 0.24, 0.14, 10, m_brass)
    b.add_sphere((arm_end[0], arm_end[1], arm_end[2] - 0.20), 0.15, m_glow, sx=1.1, sy=1.1, sz=0.65, segs=8, rings=6)


def add_stylized_vehicle_mesh(b, center, yaw, kind, mats):
    """Sculpted stylized retro-futuristic sedan / kei van / coupe (wheels, cabins, warm head/taillights)."""
    cx, cy, cz = center
    rot = Matrix.Translation(Vector((cx, cy, cz))) @ Euler((0, 0, yaw), 'XYZ').to_matrix().to_4x4()

    def bx(local_c, sz, mat, bevel=0.06):
        bm = b.get(mat, False)
        m = rot @ Matrix.Translation(Vector(local_c)) @ Matrix.Diagonal((*sz, 1.0))
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=m)
        if bevel > 0:
            bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=min(bevel, min(sz) * 0.25),
                            segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
        tmp.verts.index_update()
        vmap = [bm.verts.new(v.co) for v in tmp.verts]
        for f in tmp.faces:
            try:
                bm.faces.new([vmap[v.index] for v in f.verts])
            except ValueError:
                pass
        tmp.free()

    if kind == 'sedan':
        body_m = mats['car_indigo']
        bx((0, 0, 0.56), (1.78, 4.32, 0.58), body_m, bevel=0.08)
        bx((0, -0.18, 1.08), (1.52, 2.25, 0.56), body_m, bevel=0.10)
        bx((0, -0.18, 1.08), (1.56, 1.92, 0.40), mats['win_dark'], bevel=0.04)
        bx((0, 2.15, 0.58), (1.42, 0.10, 0.14), mats['win_warm'], bevel=0.01)
        bx((0, -2.15, 0.62), (1.46, 0.10, 0.12), mats['neon_rose'], bevel=0.01)
        wheel_ys = (1.32, -1.32)
    else:  # compact kei van (Ref 3 vibe but sculpted!)
        body_m = mats['car_cream']
        bx((0, 0, 0.88), (1.66, 3.65, 1.24), body_m, bevel=0.11)
        bx((0, 0.12, 1.18), (1.70, 2.85, 0.50), mats['win_dark'], bevel=0.04)
        bx((0, 1.82, 0.56), (1.32, 0.10, 0.14), mats['win_warm'], bevel=0.01)
        bx((0, -1.82, 0.60), (1.36, 0.10, 0.14), mats['neon_rose'], bevel=0.01)
        wheel_ys = (1.12, -1.12)

    for wx in (-0.82, 0.82):
        for wy in wheel_ys:
            p0 = rot @ Vector((wx - 0.12, wy, 0.32))
            p1 = rot @ Vector((wx + 0.12, wy, 0.32))
            b.add_cylinder(p0, p1, 0.32, 0.32, 12, mats['metal_dark'])
            b.add_cylinder(rot @ Vector((wx - 0.14, wy, 0.32)), rot @ Vector((wx + 0.14, wy, 0.32)),
                           0.18, 0.18, 8, mats['ac_grey'])


def add_bicycle(b, x, y, z, yaw, m_frame, m_dark):
    """Stylized minimalist commuter bicycle with HOLLOW thin torus tires & spokes (never solid balls!)."""
    rot = Matrix.Translation(Vector((x, y, z))) @ Euler((0, 0, yaw), 'XYZ').to_matrix().to_4x4()
    for wy in (-0.54, 0.54):
        n_seg = 16
        r_tire = 0.31
        prev = None
        for i in range(n_seg + 1):
            a = (i / n_seg) * math.tau
            p = rot @ Vector((0.0, wy + math.cos(a) * r_tire, 0.33 + math.sin(a) * r_tire))
            if prev is not None:
                b.add_cylinder(prev, p, 0.026, 0.026, 6, m_dark)
            prev = p
        for k in range(6):
            a = (k / 6.0) * math.tau
            b.add_cylinder(rot @ Vector((0.0, wy, 0.33)),
                           rot @ Vector((0.0, wy + math.cos(a) * (r_tire - 0.02), 0.33 + math.sin(a) * (r_tire - 0.02))),
                           0.008, 0.008, 4, m_frame)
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
        b.add_cylinder(rot @ a, rot @ c, 0.022, 0.022, 6, m_frame)
    b.add_box(rot @ Vector((0, -0.20, 0.88)), (0.14, 0.24, 0.06), m_dark)
