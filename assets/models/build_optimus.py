"""
Blender 5.3.1 High-Detail Industrial-CAD Modeling, Armature Rigging,
Studio Turnaround Rendering & GLB Export for Optimus Gen 2 Style Humanoid (v2 — Visually Refined).

Refinements from v1 visual audit:
  1. Smooth human cranial dome head (zero pointy crown, zero chin pinch) + seamless flared neck-trapezius collar
  2. Rich deep piano-black visor, deep satin graphite charcoal, crisp cyan LED rim, automotive pearl-white shells
  3. Continuous sculpted deltoid-to-upper-arm sleeves & natural athletic arm clearance (zero hand-thigh collision)
  4. Flush recessed oval 9-rib rubber elbow bellows contoured tightly inside the front elbow cutout
  5. Silky smooth NURBS flexible cables/hoses (waist, groin, forearms, thighs)
  6. Sculpted machined pelvic gantry with arched top saddle, cylindrical hip housings & dual rear rotary drums
  7. Sculpted lofted anatomical 5-finger hands + refined sleek lower torso cup + smooth open-back leg fairings
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix, Euler

OUT_DIR = "/Users/user/Desktop/CES 사전 발표/CES2027_3D_웹발표자료/assets/models"
PREVIEW_DIR = "/Users/user/.gemini/antigravity/brain/72c06fbf-bd18-4a9f-84d3-4389ae289670/scratch"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)


# =====================================================================
# 1. CLEAN SCENE & DEEP STUDIO PBR MATERIALS
# =====================================================================
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_input(bsdf, names, val):
    if isinstance(names, str):
        names = [names]
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = val
            return


def create_materials():
    mats = {}

    def make_pbr(name, base_color, metallic=0.0, roughness=0.3,
                 coat=0.0, coat_rough=0.1, spec=0.5,
                 emission=None, emission_strength=0.0, double_sided=False):
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True
        mat.use_backface_culling = not double_sided
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        set_input(bsdf, "Base Color", (*base_color, 1.0))
        set_input(bsdf, "Metallic", metallic)
        set_input(bsdf, "Roughness", roughness)
        set_input(bsdf, ["Coat Weight", "Clearcoat"], coat)
        set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], coat_rough)
        set_input(bsdf, ["Specular IOR Level", "Specular"], spec)
        if emission is not None:
            set_input(bsdf, ["Emission Color", "Emission"], (*emission, 1.0))
            set_input(bsdf, "Emission Strength", emission_strength)
        mats[name] = mat
        return mat

    # --- STEALTH DARK CHARCOAL / BLACK / TITANIUM PALETTE (unmistakably dark & crisp on pure #FFFFFF!) ---
    # Main Outer Armor Shells: Deep Satin Stealth Charcoal-Gray (Porsche Volcano Grey / Dark Carbon Titanium!)
    make_pbr("WhiteArmor", (0.046, 0.050, 0.056), metallic=0.35, roughness=0.28, coat=0.72, coat_rough=0.14, spec=0.62, double_sided=True)
    # Mirror-gloss jet piano-black face visor
    make_pbr("PianoVisor", (0.002, 0.003, 0.004), metallic=0.12, roughness=0.025, coat=1.0, coat_rough=0.015, spec=0.95)
    # Deep matte obsidian carbon (rear cranium, neck-trapezius, lower torso cup, back A-panel)
    make_pbr("CharcoalMatte", (0.012, 0.014, 0.017), metallic=0.20, roughness=0.52, coat=0.12, coat_rough=0.36, spec=0.42)
    # Deep anodized-black machined aluminum (waist column, pelvis gantry, hip drums, linear actuators)
    make_pbr("MechBlack", (0.008, 0.009, 0.011), metallic=0.78, roughness=0.28, coat=0.20, coat_rough=0.22, spec=0.62)
    # Satin dark-silver titanium hardware (bolts, clamps, knuckle hinges — crisp metallic detail contrast!)
    make_pbr("Gunmetal", (0.20, 0.22, 0.25), metallic=0.88, roughness=0.24, spec=0.72)
    # Deep matte elastomeric rubber (accordion elbow bellows, palm pads, fingertip pads, NURBS cables, sole)
    make_pbr("RubberBlack", (0.008, 0.009, 0.010), metallic=0.02, roughness=0.78, spec=0.18)
    # Mirror brushed stainless chrome (forearm & ankle piston rods, wrist gimbal, pins)
    make_pbr("Chrome", (0.76, 0.79, 0.82), metallic=0.96, roughness=0.12, spec=0.86)
    # Sleek matte obsidian-slate sneaker-form foot shell
    make_pbr("FootSlate", (0.024, 0.027, 0.032), metallic=0.18, roughness=0.40, coat=0.28, coat_rough=0.26)
    # Signature razor-thin crisp cyan/aqua visor LED perimeter rim
    make_pbr("CyanLED", (0.22, 0.94, 0.97), metallic=0.0, roughness=0.10,
             emission=(0.18, 0.94, 0.98), emission_strength=4.2)

    return mats


# =====================================================================
# 2. CAD / SUBD / NURBS MESH HELPERS
# =====================================================================
ALL_PARTS = []


def set_smooth(obj):
    if obj.type == 'MESH' and obj.data and len(obj.data.polygons) > 0:
        obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
        obj.data.update()


def assign_mat(obj, mat):
    if len(obj.data.materials) == 0:
        obj.data.materials.append(mat)
    else:
        obj.data.materials[0] = mat


def apply_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception:
            pass
    set_smooth(obj)


def register_part(obj, mat, bone_binding, subsurf=0, bevel=0.0, solidify=0.0):
    bpy.context.collection.objects.link(obj)
    assign_mat(obj, mat)
    if solidify > 0:
        mod = obj.modifiers.new("Solidify", 'SOLIDIFY')
        mod.thickness = solidify
        mod.offset = -1.0
        mod.use_rim = True
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(32)
    if subsurf > 0:
        mod = obj.modifiers.new("Subsurf", 'SUBSURF')
        mod.levels = subsurf
        mod.render_levels = subsurf
    apply_modifiers(obj)
    ALL_PARTS.append((obj, bone_binding))
    return obj


def make_loft(name, rings, closed_u=True, cap_bottom=True, cap_top=True):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bm_rings = [[bm.verts.new(v) for v in ring] for ring in rings]
    n_rings = len(bm_rings)
    n_seg = len(bm_rings[0])

    for r in range(n_rings - 1):
        r0, r1 = bm_rings[r], bm_rings[r + 1]
        limit = n_seg if closed_u else n_seg - 1
        for i in range(limit):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
            except ValueError:
                pass

    if closed_u and cap_bottom and n_seg >= 3:
        cb = bm.verts.new(sum((v.co for v in bm_rings[0]), Vector()) / n_seg)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[0][j], bm_rings[0][i], cb))
            except ValueError:
                pass

    if closed_u and cap_top and n_seg >= 3:
        ct = bm.verts.new(sum((v.co for v in bm_rings[-1]), Vector()) / n_seg)
        for i in range(n_seg):
            j = (i + 1) % n_seg
            try:
                bm.faces.new((bm_rings[-1][i], bm_rings[-1][j], ct))
            except ValueError:
                pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    return bpy.data.objects.new(name, mesh)


def make_cylinder(name, p0, p1, r0, r1=None, segs=22, cap=True):
    if r1 is None:
        r1 = r0
    v0, v1 = Vector(p0), Vector(p1)
    axis = v1 - v0
    length = max(axis.length, 1e-4)
    mid = (v0 + v1) * 0.5
    quat = Vector((0, 0, 1)).rotation_difference(axis.normalized() if axis.length > 1e-6 else Vector((0, 0, 1)))

    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=length)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(mid) @ quat.to_matrix().to_4x4(), verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    return bpy.data.objects.new(name, mesh)


def make_box(name, center, size, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    mat_xform = Matrix.Translation(Vector(center)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.transform(bm, matrix=mat_xform, verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    return bpy.data.objects.new(name, mesh)


def make_sphere(name, center, radii, segs=22, rings=14, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    rx, ry, rz = radii if hasattr(radii, '__len__') else (radii, radii, radii)
    mat_xform = Matrix.Translation(Vector(center)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((rx, ry, rz, 1.0))
    bmesh.ops.transform(bm, matrix=mat_xform, verts=bm.verts)
    bm.to_mesh(mesh)
    bm.free()
    return bpy.data.objects.new(name, mesh)


def make_nurbs_tube(name, points, radius=0.0035, closed=False, resolution=16, bevel_res=4):
    """Silky-smooth NURBS curve converted to tube mesh (zero angular polygon kinks!)."""
    curve_data = bpy.data.curves.new(name, type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = bevel_res
    curve_data.resolution_u = resolution

    spline = curve_data.splines.new('NURBS')
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (p[0], p[1], p[2], 1.0)
    if closed:
        spline.use_cyclic_u = True
    else:
        spline.use_endpoint_u = True
    spline.order_u = min(4, len(points))

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)
    bpy.context.collection.objects.unlink(obj)
    return obj


def superellipse_pt(theta, rx, ry, n=2.0):
    c, s = math.cos(theta), math.sin(theta)
    return math.copysign(abs(c) ** (2.0 / n), c) * rx, math.copysign(abs(s) ** (2.0 / n), s) * ry


# =====================================================================
# 3. ANATOMICAL & MECHANICAL SECTIONS (1.74m OPTIMUS GEN 2 — v2 REFINED)
# =====================================================================

def build_head_and_neck(mats):
    """
    PERFECT SMOOTH ROUND-CROWN HUMAN OVOID HEAD (Ref 1, 2, 3, 4!):
    - Round helmet dome at crown (ZERO pointy egg-tip!)
    - Softly tapered athletic human jawline & rounded chin (ZERO chin pinch!)
    - Exact 3D curved cyan perimeter LED rim sitting cleanly between piano-black visor & matte charcoal cranium
    - Seamless organic neck-to-trapezius collar merging smoothly into lower skull & broad shoulder yoke
    """
    z_mid = 1.622
    rx_base = 0.081
    ry_front = 0.095
    ry_back = 0.104
    rz_base = 0.118

    def eval_head_surface(ux, uy, uz, offset=0.0):
        """
        Smooth C-infinity deformation of unit sphere (ux, uy, uz) -> sculpted Optimus head!
        Round smooth dome on top (uz > 0), gently tapered ergonomic jaw/chin on bottom (uz < 0).
        """
        # Smooth jaw taper ONLY in lower half (uz < 0.1), keeping upper dome 100% spherical & smooth!
        lower = max(0.0, 0.15 - uz) / 1.15  # 0 at brow/crown, 1 at chin
        jaw_narrow = 1.0 - 0.28 * (lower ** 1.65)
        # Subtle cheek/temple sleekness
        rx = (rx_base + offset) * jaw_narrow
        ry = (ry_front + offset) if uy < 0 else (ry_back + offset)
        # Back of skull tapers softly down into nape of neck
        if uy > 0 and uz < 0:
            ry *= (1.0 - 0.20 * (lower ** 1.35))
        # Subtle chin forward projection (-Y) and crown backward poise (+Y)
        y_poise = 0.012 * uz - 0.008 * (lower ** 1.4)
        x = ux * rx
        y = uy * ry + y_poise
        z = z_mid + uz * (rz_base + offset)
        return Vector((x, y, z))

    def build_head_hemisphere(name, is_front, offset=0.0):
        """
        Parameterize the head around the tilted curved visor seam equator!
        lat = 0 is the exact visor seam; lat = pi/2 is the front face pole (or rear occiput pole).
        """
        n_az = 40
        n_lat = 14
        rings = []
        # Tilt of visor seam plane: crown tilts back (+Y by ~15°), chin tilts slightly forward (-Y)
        tilt = math.radians(15.0)
        ct, st = math.cos(tilt), math.sin(tilt)

        for il in range(n_lat):
            # Smooth cosine spacing near pole so triangles stay clean and zero pinch!
            frac = il / (n_lat - 1)
            lat = frac * (math.pi * 0.475)
            ring = []
            for ia in range(n_az):
                sa = (ia / n_az) * math.pi * 2.0
                # Local hemisphere coords: (lx, ly_pole, lz)
                lx = math.sin(sa) * math.cos(lat)
                lz = math.cos(sa) * math.cos(lat)
                ly = (-1.0 if is_front else 1.0) * math.sin(lat)

                # Slight graceful S-curve cheek/temple sweep right along the seam (matches Ref 1 & 2 side profile!)
                seam_bow = -0.10 * (1.0 - lz * lz) * math.cos(lat)
                ly_curved = ly + seam_bow

                # Rotate (ly_curved, lz) by visor tilt angle
                uy = ly_curved * ct + lz * st
                uz = -ly_curved * st + lz * ct
                ux = lx

                # Renormalize onto smooth unit sphere!
                v_u = Vector((ux, uy, uz)).normalized()
                ring.append(eval_head_surface(v_u.x, v_u.y, v_u.z, offset))
            rings.append(ring)

        obj = make_loft(name, rings, closed_u=True, cap_bottom=False, cap_top=True)
        return obj, rings[0]

    visor_obj, seam_ring = build_head_hemisphere("Head_Visor", is_front=True, offset=0.0010)
    cranium_obj, _ = build_head_hemisphere("Head_Cranium", is_front=False, offset=0.0)

    register_part(visor_obj, mats["PianoVisor"], "Head", subsurf=1)
    register_part(cranium_obj, mats["CharcoalMatte"], "Head", subsurf=1)

    # Razor-thin crisp glowing Cyan Perimeter LED Rim sitting cleanly on the visor seam!
    led_pts = [p + Vector((0, -0.0005, 0)) for p in seam_ring]
    register_part(make_nurbs_tube("Head_CyanRim", led_pts, radius=0.0020, closed=True, resolution=2, bevel_res=3), mats["CyanLED"], "Head")

    # Subtle recessed dark backing channel directly behind cyan rim
    groove_pts = [p + Vector((0, 0.0014, 0)) for p in seam_ring]
    register_part(make_nurbs_tube("Head_VisorGroove", groove_pts, radius=0.0026, closed=True, resolution=2, bevel_res=3), mats["MechBlack"], "Head")

    # --- SEAMLESS ORGANIC NECK-TO-TRAPEZIUS COLLAR (tucks cleanly under skull center — ZERO chin poke!) ---
    neck_stations = [
        # (z, rx, ry_front, ry_back, y_off, super_n)
        (1.372, 0.200, 0.092, 0.090,  0.006, 2.7),  # broad athletic shoulder yoke
        (1.396, 0.188, 0.086, 0.086,  0.007, 2.6),
        (1.418, 0.144, 0.072, 0.076,  0.010, 2.3),  # trapezius curve
        (1.442, 0.084, 0.054, 0.062,  0.014, 2.0),
        (1.468, 0.054, 0.046, 0.055,  0.016, 2.0),  # sleek neck waist
        (1.500, 0.050, 0.044, 0.054,  0.018, 2.0),
        (1.535, 0.052, 0.042, 0.058,  0.022, 2.0),  # tucks cleanly into rear-center skull base!
        (1.562, 0.050, 0.038, 0.056,  0.024, 2.0),
    ]
    n_seg = 40
    neck_rings = []
    for z, rx, ryf, ryb, yoff, sn in neck_stations:
        ring = []
        for i in range(n_seg):
            a = (i / n_seg) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            px, py = superellipse_pt(a, rx, ry, sn)
            # Smooth drop over shoulders
            dz = -0.015 * max(0.0, 1.0 - (z - 1.372) / 0.055) * (abs(ca) ** 1.6)
            ring.append(Vector((px, py + yoff, z + dz)))
        neck_rings.append(ring)

    def neck_weights(co):
        if co.z <= 1.425:
            return {"Chest": 1.0}
        elif co.z <= 1.495:
            t = (co.z - 1.425) / 0.070
            return {"Chest": 1.0 - t, "Neck": t}
        else:
            t = min(1.0, (co.z - 1.495) / 0.055)
            return {"Neck": 1.0 - t * 0.65, "Head": t * 0.65}

    register_part(make_loft("Neck_Trapezius_Collar", neck_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["CharcoalMatte"], neck_weights, subsurf=1)


def build_torso(mats):
    """
    Sculpted glossy pearl-white automotive V-taper chest armor,
    sleek tapered lower dark-charcoal torso cup (exact Ref 1, 2, 4 left contour!),
    and bold matte-black A-shaped back spine panel.
    """
    n_seg = 44

    # --- A. SCULPTED GLOSSY PEARL-WHITE CHEST ARMOR (z = 1.068 .. 1.422) ---
    chest_stations = [
        # (z, rx, ry_front, ry_back, y_off, super_n, pec)
        (1.068, 0.118, 0.083, 0.080,  0.002, 2.5, 0.000),
        (1.115, 0.126, 0.088, 0.084,  0.001, 2.6, 0.000),
        (1.180, 0.138, 0.096, 0.090,  0.000, 2.7, 0.000),
        (1.250, 0.152, 0.105, 0.095, -0.002, 2.8, 0.002),
        (1.318, 0.168, 0.114, 0.099, -0.004, 3.0, 0.005),
        (1.368, 0.172, 0.115, 0.098, -0.003, 3.1, 0.006),  # athletic pectoral crest!
        (1.402, 0.164, 0.100, 0.092,  0.002, 2.9, 0.000),
        (1.422, 0.150, 0.082, 0.082,  0.005, 2.6, 0.000),
    ]
    chest_rings = []
    for z, rx, ryf, ryb, yoff, sn, pec in chest_stations:
        ring = []
        for i in range(n_seg):
            a = (i / n_seg) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            px, py = superellipse_pt(a, rx, ry, sn)
            if sa < -0.2:
                py -= pec * ((-sa) ** 1.4) * (1.0 - 0.3 * abs(ca))
            # Crisp straight-ish clavicle cutout at front top edge (matches Ref 2 center & Ref 4 right!)
            dz = -0.010 * max(0.0, -sa) * (1.0 - abs(ca) * 0.5) if z > 1.395 else 0.0
            ring.append(Vector((px, py + yoff, z + dz)))
        chest_rings.append(ring)

    register_part(make_loft("Torso_WhiteArmor", chest_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["WhiteArmor"], "Chest", subsurf=1)

    # --- B. SLEEK TAPERED LOWER BLACK TORSO CUP (Ref 1, 2, 4 left — continues V-taper cleanly!) ---
    cup_stations = [
        (0.996, 0.072, 0.056, 0.054,  0.002, 2.4),
        (1.010, 0.098, 0.071, 0.068,  0.002, 2.5),
        (1.036, 0.111, 0.079, 0.076,  0.002, 2.6),
        (1.066, 0.118, 0.084, 0.080,  0.002, 2.6),
        (1.084, 0.119, 0.084, 0.080,  0.002, 2.5),
    ]
    cup_rings = []
    for z, rx, ryf, ryb, yoff, sn in cup_stations:
        ring = []
        for i in range(n_seg):
            a = (i / n_seg) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            ry = ryf if sa < 0 else ryb
            px, py = superellipse_pt(a, rx, ry, sn)
            # Signature subtle scalloped front belly dip (Ref 4 left!)
            dz = -0.012 * (max(0.0, -sa) ** 1.4) * max(0.0, 1.0 - (z - 0.996) / 0.08)
            ring.append(Vector((px, py + yoff, z + dz)))
        cup_rings.append(ring)

    register_part(make_loft("Torso_LowerBlackCup", cup_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["CharcoalMatte"], "Chest", subsurf=1)

    # Subtle recessed parting seam between white chest & black belly cup
    seam_pts = [Vector((*superellipse_pt((i / 40) * math.pi * 2.0, 0.1195, 0.0845, 2.6), 1.072)) + Vector((0, 0.002, 0)) for i in range(40)]
    register_part(make_nurbs_tube("Torso_WaistSeam", seam_pts, radius=0.0018, closed=True, resolution=2, bevel_res=2), mats["MechBlack"], "Chest")

    # --- C. SIGNATURE A-SHAPED / TRAPEZOIDAL MATTE-BLACK BACK SPINE PANEL (Ref 1 & 2 far right!) ---
    back_stations = [
        (1.068, 0.092, 0.086),
        (1.135, 0.086, 0.092),
        (1.210, 0.068, 0.098),
        (1.285, 0.048, 0.102),
        (1.348, 0.032, 0.101),
        (1.384, 0.024, 0.096),
    ]
    back_rings = []
    for z, hw, ys in back_stations:
        back_rings.append([
            Vector((-hw, ys - 0.018, z)),
            Vector((-hw, ys, z)),
            Vector((-hw * 0.4, ys + 0.006, z)),
            Vector(( hw * 0.4, ys + 0.006, z)),
            Vector(( hw, ys, z)),
            Vector(( hw, ys - 0.018, z)),
        ])
    register_part(make_loft("Torso_BackAPanel", back_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["CharcoalMatte"], "Chest", subsurf=1)
    register_part(make_box("Torso_BackSlot", (0, 0.087, 1.402), (0.042, 0.014, 0.010)), mats["MechBlack"], "Chest", bevel=0.002)

    # Subtle vertical side parting seams
    for s in (-1, 1):
        pts = [
            Vector((s * 0.120, 0.010, 1.075)),
            Vector((s * 0.138, 0.010, 1.180)),
            Vector((s * 0.155, 0.008, 1.265)),
            Vector((s * 0.168, 0.006, 1.345)),
        ]
        register_part(make_nurbs_tube(f"Torso_SideSeam_{s}", pts, radius=0.0016, resolution=6, bevel_res=2), mats["MechBlack"], "Chest")

    # Minimal subtle dark industrial graphic accent across upper chest
    for idx, dx in enumerate([-0.048, -0.024, 0.0, 0.024, 0.048]):
        register_part(make_box(f"Torso_Mark_{idx}", (dx, -0.116, 1.352), (0.010, 0.0025, 0.0028)), mats["CharcoalMatte"], "Chest")

    # Rear mounting flange under lower black torso cup (Ref 4 left!)
    register_part(make_box("Torso_BottomFlange", (0, 0.052, 0.996), (0.140, 0.012, 0.032)), mats["MechBlack"], "Chest", bevel=0.002)


def build_waist_and_pelvis(mats):
    """
    SCULPTED MACHINED MECHANICAL WAIST & PELVIC GANTRY (Ref Image 4 Left!!):
    - Stepped anodized-black waist column + bearing flanges + socket bolts
    - Arched sculpted pelvic saddle + cylindrical hip actuator housings + recessed machined ribs
    - Dual prominent protruding rear circular hip rotary drums
    - Silky-smooth NURBS flexible rubber power conduits
    """
    # --- A. EXPOSED WAIST COLUMN (Spine bone, z = 0.898 .. 1.002) ---
    register_part(make_cylinder("Waist_CoreShaft", (0, 0.002, 0.898), (0, 0.002, 1.002), 0.035, 0.037, 28), mats["MechBlack"], "Spine")
    register_part(make_cylinder("Waist_UpperClevis", (-0.038, 0.002, 0.988), (0.038, 0.002, 0.988), 0.016, 0.016, 18), mats["Gunmetal"], "Spine")
    for z_ring, rad, h in [(0.956, 0.044, 0.011), (0.940, 0.042, 0.007), (0.924, 0.046, 0.013)]:
        register_part(make_cylinder(f"Waist_Ring_{z_ring:.3f}", (0, 0.002, z_ring - h/2), (0, 0.002, z_ring + h/2), rad, rad, 28), mats["MechBlack"], "Spine", bevel=0.0014)
    for k in range(8):
        ang = k * math.pi / 4.0
        bx, by = math.cos(ang) * 0.043, math.sin(ang) * 0.043 + 0.002
        register_part(make_cylinder(f"Waist_Bolt_{k}", (bx, by, 0.948), (bx, by, 0.963), 0.0030, 0.0030, 8), mats["Chrome"], "Spine")

    # Silky-smooth NURBS waist conduit cable (Ref 4 left!)
    cable_pts = [
        Vector((-0.072, 0.014, 0.908)),
        Vector((-0.094, 0.012, 0.936)),
        Vector((-0.095, 0.005, 0.968)),
        Vector((-0.074, -0.002, 0.992)),
        Vector((-0.048, -0.002, 0.996)),
    ]
    register_part(make_nurbs_tube("Waist_CableL", cable_pts, radius=0.0040, resolution=8, bevel_res=3), mats["RubberBlack"], "Spine")

    # --- B. SCULPTED MACHINED PELVIC GANTRY (Pelvis bone, z = 0.808 .. 0.916) ---
    # Sculpted arched pelvic yoke plate (rounded arched top just like Ref 4 left, NOT a plain box!)
    arch_rings = []
    for y_pos in (-0.032, 0.036):
        ring = [
            Vector((-0.112, y_pos, 0.834)),
            Vector(( 0.112, y_pos, 0.834)),
            Vector(( 0.120, y_pos, 0.872)),
            Vector(( 0.088, y_pos, 0.902)),
            Vector(( 0.044, y_pos, 0.916)),
            Vector((-0.044, y_pos, 0.916)),
            Vector((-0.088, y_pos, 0.902)),
            Vector((-0.120, y_pos, 0.872)),
        ]
        arch_rings.append(ring)
    register_part(make_loft("Pelvis_ArchedYoke", arch_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["MechBlack"], "Pelvis", bevel=0.005)

    # Central vertical cylindrical planetary gear housing & sculpted front cap (Ref 4 left!)
    register_part(make_cylinder("Pelvis_CenterHub", (0, -0.004, 0.822), (0, -0.004, 0.922), 0.036, 0.040, 26), mats["MechBlack"], "Pelvis", bevel=0.0025)
    register_part(make_cylinder("Pelvis_FrontCyl", (0, -0.032, 0.828), (0, -0.032, 0.896), 0.022, 0.022, 20), mats["CharcoalMatte"], "Pelvis", bevel=0.0025)
    register_part(make_box("Pelvis_LowerPlate", (0, 0.012, 0.824), (0.192, 0.044, 0.024)), mats["CharcoalMatte"], "Pelvis", bevel=0.003)

    # Dual prominent protruding rear circular hip rotary drums + outer machined clevis housings
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        # Big circular rotary drum protruding on rear (+Y)
        register_part(make_cylinder(f"Pelvis_RearDrum_{side}", (s * 0.082, 0.024, 0.868), (s * 0.082, 0.098, 0.868), 0.054, 0.054, 30), mats["MechBlack"], "Pelvis", bevel=0.004)
        register_part(make_cylinder(f"Pelvis_RearDrumCap_{side}", (s * 0.082, 0.096, 0.868), (s * 0.082, 0.104, 0.868), 0.044, 0.040, 26), mats["CharcoalMatte"], "Pelvis", bevel=0.002)
        register_part(make_cylinder(f"Pelvis_RearDrumHub_{side}", (s * 0.082, 0.102, 0.868), (s * 0.082, 0.108, 0.868), 0.015, 0.015, 18), mats["Gunmetal"], "Pelvis")

        # Cylindrical machined vertical hip-yaw turret + recessed U-clevis bracket (Ref 4 left!)
        register_part(make_cylinder(f"Pelvis_HipTurret_{side}", (s * 0.104, -0.004, 0.822), (s * 0.104, -0.004, 0.902), 0.034, 0.034, 24), mats["MechBlack"], "Pelvis", bevel=0.003)
        register_part(make_box(f"Pelvis_HipBracket_{side}", (s * 0.104, -0.016, 0.868), (0.050, 0.046, 0.068)), mats["CharcoalMatte"], "Pelvis", bevel=0.004)
        register_part(make_cylinder(f"Pelvis_HipRing_{side}", (s * 0.104, -0.004, 0.816), (s * 0.104, -0.004, 0.832), 0.036, 0.036, 22), mats["Gunmetal"], "Pelvis", bevel=0.0018)

        # Pair of protruding machined actuator bolt posts on outer face (Ref 4 left!)
        for bz in (0.886, 0.854):
            register_part(make_cylinder(f"Pelvis_Post_{side}_{bz:.3f}", (s * 0.126, -0.010, bz), (s * 0.148, -0.010, bz), 0.0095, 0.0095, 16), mats["MechBlack"], "Pelvis", bevel=0.0014)
            register_part(make_cylinder(f"Pelvis_PostCap_{side}_{bz:.3f}", (s * 0.147, -0.010, bz), (s * 0.151, -0.010, bz), 0.0055, 0.0055, 12), mats["Chrome"], "Pelvis")

        # Front hex-bolt bosses flanking central gear hub
        for bz in (0.888, 0.866, 0.844):
            register_part(make_cylinder(f"Pelvis_FrontBolt_{side}_{bz:.3f}", (s * 0.052, -0.034, bz), (s * 0.052, -0.045, bz), 0.0060, 0.0060, 10), mats["Gunmetal"], "Pelvis")

    # Contoured rear bridge housing uniting both rear rotary drums
    register_part(make_box("Pelvis_RearBridge", (0, 0.064, 0.868), (0.162, 0.062, 0.086)), mats["CharcoalMatte"], "Pelvis", bevel=0.006)
    register_part(make_box("Pelvis_RearArch", (0, 0.048, 0.908), (0.108, 0.050, 0.030)), mats["CharcoalMatte"], "Pelvis", bevel=0.005)

    # Silky-smooth NURBS groin cable loop (Ref 4 left!)
    groin_cable = [
        Vector((0.022, 0.014, 0.822)),
        Vector((0.026, 0.010, 0.786)),
        Vector((0.044, 0.004, 0.766)),
        Vector((0.068, 0.002, 0.778)),
    ]
    register_part(make_nurbs_tube("Pelvis_GroinCable", groin_cable, radius=0.0038, resolution=8, bevel_res=3), mats["RubberBlack"], "Pelvis")


def build_arm(mats, side):
    """
    CONTINUOUS SCULPTED AUTOMOTIVE ARM + RECESSED FLUSH 9-RIB ELBOW BELLOWS
    + EXPOSED FOREARM ACTUATORS & NURBS WIRE + HERO SCULPTED 5-FINGER HAND!
    Natural ergonomic arm spacing (x: 0.206 -> 0.222 -> 0.232) guarantees generous clearance from thighs!
    """
    s = 1 if side == "R" else -1
    sh_bone = f"Shoulder_{side}"
    el_bone = f"Elbow_{side}"
    wr_bone = f"Wrist_{side}"

    sx, sz = s * 0.206, 1.380
    ex, ez = s * 0.220, 1.110
    wx, wz = s * 0.230, 0.844

    # --- A. CONTINUOUS SCULPTED WHITE DELTOID-TO-UPPER-ARM SLEEVE (NO disjointed ball on pipe!) ---
    def arm_x(z):
        if z >= ez:
            t = max(0.0, min(1.0, (sz - z) / (sz - ez)))
            return sx + (ex - sx) * t
        else:
            t = max(0.0, min(1.0, (ez - z) / (ez - wz)))
            return ex + (wx - ex) * t

    # Continuous loft from top dome of deltoid (sz + 0.052) smoothly down to elbow cuff (ez + 0.028)!
    ua_stations = [
        (sz + 0.050, 0.022, 0.024,  s * 0.004),
        (sz + 0.036, 0.046, 0.048,  s * 0.003),
        (sz + 0.012, 0.054, 0.056,  s * 0.001),
        (sz - 0.020, 0.052, 0.054,  0.0),
        (sz - 0.058, 0.049, 0.051,  0.0),  # deltoid parting line
        (sz - 0.130, 0.044, 0.046,  0.0),
        (sz - 0.215, 0.041, 0.043,  0.0),
        (ez + 0.028, 0.040, 0.042,  0.0),
    ]
    ua_rings = []
    for z, rx, ry, xoff in ua_stations:
        cx = arm_x(z) + xoff
        ring = []
        for i in range(32):
            a = (i / 32) * math.pi * 2.0
            px, py = superellipse_pt(a, rx, ry, 2.2)
            ring.append(Vector((cx + px, 0.002 + py, z)))
        ua_rings.append(ring)
    register_part(make_loft(f"Arm_UpperWhite_{side}", ua_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["WhiteArmor"], sh_bone, subsurf=1)

    # Clean recessed mechanical dark shoulder joint barrel bridging torso -> deltoid (ZERO jagged mesh overlap!)
    register_part(make_cylinder(f"Arm_ShoulderSocket_{side}", (s * 0.148, 0.002, sz - 0.004), (sx - s * 0.016, 0.002, sz - 0.004), 0.044, 0.042, 24), mats["CharcoalMatte"], sh_bone, bevel=0.003)
    register_part(make_cylinder(f"Arm_ShoulderCollar_{side}", (sx - s * 0.036, 0.002, sz - 0.002), (sx - s * 0.014, 0.002, sz - 0.002), 0.048, 0.046, 24), mats["MechBlack"], sh_bone, bevel=0.002)

    # Crisp thin dark parting seam ring below deltoid cap
    cx_s = arm_x(sz - 0.058)
    seam_ua = [Vector((cx_s + math.cos(i/32*math.pi*2)*0.0492, 0.002 + math.sin(i/32*math.pi*2)*0.0512, sz - 0.058)) for i in range(32)]
    register_part(make_nurbs_tube(f"Arm_UpperSeam_{side}", seam_ua, radius=0.0016, closed=True, resolution=2, bevel_res=2), mats["MechBlack"], sh_bone)

    # --- B. ELBOW: CONTINUOUS WHITE REAR/SIDE SHELL + FLUSH RECESSED OVAL 9-RIB ACCORDION BELLOWS (Ref 1, 2, 4!) ---
    # White rear & side elbow armor wrapping smoothly around +Y and flanks (leaving oval front cutout for bellows!)
    el_back_rings = []
    for z, rx, ry, span_deg in [
        (ez + 0.052, 0.041, 0.043, 250),
        (ez + 0.016, 0.0415, 0.0435, 224),
        (ez - 0.016, 0.0405, 0.0425, 224),
        (ez - 0.050, 0.0385, 0.0405, 250),
    ]:
        cx = arm_x(z)
        ring = []
        half_r = math.radians(span_deg * 0.5)
        # Centered on +pi/2 (+Y rear!)
        for i in range(21):
            a = math.pi * 0.5 - half_r + (i / 20) * (2.0 * half_r)
            ring.append(Vector((cx + math.cos(a) * rx, 0.002 + math.sin(a) * ry, z)))
        el_back_rings.append(ring)
    register_part(make_loft(f"Arm_ElbowRearShell_{side}", el_back_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], el_bone, solidify=0.0045, subsurf=1)

    # Dark inner elbow backing drum (completely seals the bellows cavity — ZERO gaps!)
    register_part(make_cylinder(f"Arm_ElbowBacking_{side}", (arm_x(ez + 0.048), 0.002, ez + 0.048), (arm_x(ez - 0.048), 0.002, ez - 0.048), 0.034, 0.032, 22), mats["RubberBlack"], el_bone)

    # FLUSH RECESSED OVAL 9-RIB BLACK RUBBER ACCORDION BELLOWS (tightly contoured inside the front cutout!)
    def elbow_bellows_weight(co):
        t = max(0.0, min(1.0, (ez + 0.046 - co.z) / 0.092))
        return {sh_bone: 1.0 - t, el_bone: t}

    for rib_i in range(9):
        frac = rib_i / 8.0
        rz = ez + 0.044 - frac * 0.088
        cx = arm_x(rz)
        # Oval width taper: widest at center (frac=0.5), narrower at top & bottom ribs (exact Ref 1 & 4 silhouette!)
        oval = math.sin(max(0.12, frac * 0.86 + 0.07) * math.pi)
        half_span = math.radians(48.0 + 36.0 * oval)
        rib_r = 0.0385 - 0.002 * (1.0 - oval)
        rib_pts = []
        for k in range(15):
            a = -math.pi * 0.5 - half_span + (k / 14) * (2.0 * half_span)
            dz_curve = -0.0035 * math.sin((k / 14) * math.pi)
            rib_pts.append(Vector((cx + math.cos(a) * rib_r, 0.001 + math.sin(a) * (rib_r * 1.01), rz + dz_curve)))
        register_part(make_nurbs_tube(f"Arm_Bellows_{side}_{rib_i}", rib_pts, radius=0.0036, resolution=2, bevel_res=3), mats["RubberBlack"], elbow_bellows_weight)

    # --- C. SCULPTED SPLIT-OPEN FOREARM + TWIN EXPOSED BLACK ACTUATORS + CHROME PUSHRODS + NURBS WIRE (Ref 4!) ---
    fa_upper_rings = []
    for z, rx, ry in [(ez - 0.042, 0.039, 0.041), (ez - 0.090, 0.036, 0.038), (ez - 0.138, 0.033, 0.034)]:
        cx = arm_x(z)
        ring = [Vector((cx + superellipse_pt((i/28)*math.pi*2, rx, ry, 2.2)[0], 0.002 + superellipse_pt((i/28)*math.pi*2, rx, ry, 2.2)[1], z)) for i in range(28)]
        fa_upper_rings.append(ring)
    register_part(make_loft(f"Arm_ForearmCuff_{side}", fa_upper_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["WhiteArmor"], el_bone, subsurf=1)

    # Sculpted curved white outer-rear forearm fairing wrapping cleanly around outside of exposed actuators (Ref 4!)
    wing_rings = []
    for z, rx, ry, span_deg in [
        (ez - 0.128, 0.033, 0.034, 155),
        (ez - 0.175, 0.030, 0.030, 128),
        (ez - 0.220, 0.024, 0.022,  95),
        (ez - 0.242, 0.018, 0.016,  65),
    ]:
        cx = arm_x(z)
        center_a = math.radians(20) if s > 0 else math.radians(160)  # outer-rear side
        half_r = math.radians(span_deg * 0.5)
        ring = [Vector((cx + math.cos(center_a - half_r + (i/14)*2*half_r)*rx, 0.002 + math.sin(center_a - half_r + (i/14)*2*half_r)*ry, z)) for i in range(15)]
        wing_rings.append(ring)
    register_part(make_loft(f"Arm_ForearmFairing_{side}", wing_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], el_bone, solidify=0.0042, subsurf=1)

    # EXPOSED TWIN ANODIZED-BLACK LINEAR FOREARM ACTUATORS + CHROME PUSHRODS (Ref 4!)
    for idx_a, (ox, oy) in enumerate([(-s * 0.012, -0.011), (s * 0.008, 0.011)]):
        p_top = Vector((arm_x(ez - 0.124) + ox, oy, ez - 0.124))
        p_mid = Vector((arm_x(ez - 0.204) + ox * 0.88, oy * 0.88, ez - 0.204))
        p_col = Vector((arm_x(ez - 0.213) + ox * 0.84, oy * 0.84, ez - 0.213))
        p_bot = Vector((wx + ox * 0.60, oy * 0.60, wz + 0.005))
        register_part(make_cylinder(f"Arm_ActBarrel_{side}_{idx_a}", p_top, p_mid, 0.0132, 0.0122, 20), mats["MechBlack"], el_bone, bevel=0.0012)
        register_part(make_cylinder(f"Arm_ActCollar_{side}_{idx_a}", p_mid, p_col, 0.0096, 0.0086, 16), mats["Gunmetal"], el_bone)
        register_part(make_cylinder(f"Arm_ActRod_{side}_{idx_a}", p_col, p_bot, 0.0040, 0.0040, 12), mats["Chrome"], el_bone)
        register_part(make_sphere(f"Arm_ActBall_{side}_{idx_a}", p_bot, 0.0060, segs=12, rings=8), mats["Chrome"], el_bone)

    register_part(make_cylinder(f"Arm_SpineStrut_{side}", (arm_x(ez - 0.128), 0.002, ez - 0.128), (wx, 0.002, wz + 0.008), 0.0075, 0.0065, 14), mats["Gunmetal"], el_bone)

    # Silky-smooth NURBS flexible outer forearm wire loop (EXACT Ref 4 curve!)
    wire_pts = [
        Vector((arm_x(ez - 0.128) + s * 0.030, -0.005, ez - 0.128)),
        Vector((arm_x(ez - 0.165) + s * 0.040, -0.007, ez - 0.165)),
        Vector((arm_x(ez - 0.205) + s * 0.038, -0.004, ez - 0.205)),
        Vector((arm_x(ez - 0.236) + s * 0.022,  0.000, ez - 0.236)),
        Vector((wx + s * 0.012, 0.002, wz + 0.003)),
    ]
    register_part(make_nurbs_tube(f"Arm_ForearmWire_{side}", wire_pts, radius=0.0021, resolution=8, bevel_res=3), mats["RubberBlack"], el_bone)

    # --- D. COMPACT CHROME WRIST GIMBAL + ANATOMICALLY CORRECT 5-FINGER HUMANOID HAND ---
    # Natural standing human anatomy (matches Ref 1, 2, 4!):
    #   - Palm faces INWARD toward body (-s * X)
    #   - Sculpted dorsal armor faces OUTWARD (+s * X)
    #   - Thumb sits at the FRONT (-Y in Blender -> +Z forward in Three.js!)
    #   - Index -> Middle -> Ring -> Pinky run cleanly FRONT (-Y) to BACK (+Y)!
    #   - Tight realistic finger spacing + sculpted beveled phalanges + subtle natural resting curl!
    register_part(make_sphere(f"Hand_WristGimbal_{side}", (wx, 0.002, wz), 0.0135, segs=16, rings=12), mats["Chrome"], wr_bone)
    register_part(make_cylinder(f"Hand_WristCollar_{side}", (wx, 0.002, wz + 0.002), (wx, 0.002, wz - 0.022), 0.016, 0.020, 18), mats["MechBlack"], wr_bone, bevel=0.002)

    # Ergonomic sculpted trapezoidal palm (thin across X: outer dorsal +s*0.015, inner palm -s*0.013; wide front-to-back along Y!)
    palm_stations = [
        # (dz, half_y_front_back, x_out_dorsal, x_in_palm, y_center)
        (-0.014, 0.022, 0.014, 0.012,  0.002),  # wrist root
        (-0.032, 0.034, 0.016, 0.014,  0.000),  # widened thenar/carpal base
        (-0.056, 0.041, 0.017, 0.015, -0.001),  # full ergonomic metacarpal palm
        (-0.080, 0.042, 0.016, 0.014,  0.001),  # knuckle ridge (MCP)
        (-0.095, 0.039, 0.012, 0.011,  0.002),  # smooth bevel into knuckles
    ]
    hand_core_rings = []
    dorsal_rings = []
    for dz, hy, xo, xi, yc in palm_stations:
        ring = []
        for i in range(28):
            a = (i / 28) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            # Local X = thickness (outer +s*xo, inner -s*xi), Local Y = palm breadth (-hy..+hy)
            lx_raw, ly_raw = superellipse_pt(a, 1.0, hy, 2.5)
            # outer side is (lx_raw * s) > 0
            lx = lx_raw * (xo if (lx_raw * s) > 0 else xi)
            # Subtle palmar hollow on inner side, sculpted arch on outer dorsal side
            if (lx_raw * s) < 0 and abs(ly_raw) < hy * 0.6:
                lx += s * 0.0025 * (1.0 - abs(ly_raw) / (hy * 0.6))
            ring.append(Vector((wx + lx, yc + ly_raw, wz + dz)))
        hand_core_rings.append(ring)

        # Sculpted titanium dorsal back-of-hand shell hugging outer (+s*X) face!
        d_ring = []
        for i in range(13):
            u = (i / 12) * math.pi  # 0 .. pi from front (-Y) to back (+Y)
            py = yc - math.cos(u) * (hy * 1.01)
            arch = math.sin(u)
            px = wx + s * (xo * (0.42 + 0.62 * arch))
            d_ring.append(Vector((px, py, wz + dz)))
        dorsal_rings.append(d_ring)

    register_part(make_loft(f"Hand_PalmCore_{side}", hand_core_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["RubberBlack"], wr_bone, subsurf=1)
    register_part(make_loft(f"Hand_DorsalArmor_{side}", dorsal_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], wr_bone, solidify=0.0038, subsurf=1)

    # Integrated sculpted thenar thumb mound tucked cleanly on INNER palm side only (smooth sleek dorsal back!)
    register_part(make_sphere(f"Hand_ThenarMound_{side}", (wx - s * 0.008, -0.026, wz - 0.056), (0.011, 0.019, 0.024), segs=16, rings=10), mats["RubberBlack"], wr_bone)

    # 4 ROBUST TIGHTLY-SPACED ANATOMICAL FINGERS (ordered FRONT -Y -> BACK +Y: Index, Middle, Ring, Pinky!)
    # Slight natural inward resting curl (~8° at MCP, ~12° at PIP) so hand looks alive & organic!
    finger_specs = [
        # (name, y_pos, z_off, l1, l2, l3, radius)
        ("Index",  -0.029, -0.094, 0.034, 0.023, 0.019, 0.0086),
        ("Middle", -0.010, -0.097, 0.038, 0.025, 0.020, 0.0089),
        ("Ring",    0.010, -0.095, 0.035, 0.023, 0.019, 0.0084),
        ("Pinky",   0.028, -0.090, 0.028, 0.019, 0.016, 0.0074),
    ]
    for fname, fy, fz0, l1, l2, l3, fr in finger_specs:
        b1, b2 = f"F_{fname}1_{side}", f"F_{fname}2_{side}"
        p0 = Vector((wx, fy, wz + fz0))
        d1 = Vector((-s * 0.09, 0.0, -0.996)).normalized()
        p1 = p0 + d1 * l1
        d2 = Vector((-s * 0.22, 0.0, -0.975)).normalized()
        p2 = p1 + d2 * l2
        d3 = Vector((-s * 0.30, 0.0, -0.954)).normalized()
        p3 = p2 + d3 * l3

        def add_sculpted_seg(tag, pa, pb, ra, rb, bone):
            axis = (pb - pa).normalized()
            # Build local frame: axis along finger, out_x = (+s, 0, 0) projected perp to axis, side_y = (0, 1, 0)
            side_y = Vector((0.0, 1.0, 0.0))
            out_x = side_y.cross(axis).normalized()
            if out_x.x * s < 0:
                out_x = -out_x
            rings = []
            for frac, rad in [(0.04, ra * 0.90), (0.22, ra), (0.78, rb), (0.96, rb * 0.88)]:
                c = pa.lerp(pb, frac)
                ring = []
                for i in range(14):
                    ang = (i / 14) * math.pi * 2.0
                    ux, uy = superellipse_pt(ang, rad * 0.90, rad * 1.02, 2.5)
                    ring.append(c + out_x * ux + side_y * uy)
                rings.append(ring)
            register_part(make_loft(tag, rings, closed_u=True, cap_bottom=True, cap_top=True), mats["WhiteArmor"], bone)

        # MCP Knuckle hinge (axis along Y so finger curls cleanly inward along -s*X!)
        register_part(make_cylinder(f"Hand_{fname}_MCP_{side}", p0 - Vector((0, fr*0.92, 0)), p0 + Vector((0, fr*0.92, 0)), fr*0.84, fr*0.84, 14), mats["Gunmetal"], b1)
        add_sculpted_seg(f"Hand_{fname}_P1_{side}", p0, p1, fr, fr * 0.92, b1)
        # Tactile inner palm pad on proximal phalanx (-s*X face)
        register_part(make_cylinder(f"Hand_{fname}_P1Pad_{side}", p0 + d1*0.005 - Vector((s*fr*0.42, 0, 0)), p1 - d1*0.004 - Vector((s*fr*0.42, 0, 0)), fr*0.60, fr*0.56, 10), mats["RubberBlack"], b1)

        # PIP Knuckle + middle phalanx
        register_part(make_cylinder(f"Hand_{fname}_PIP_{side}", p1 - Vector((0, fr*0.85, 0)), p1 + Vector((0, fr*0.85, 0)), fr*0.76, fr*0.76, 12), mats["Gunmetal"], b2)
        add_sculpted_seg(f"Hand_{fname}_P2_{side}", p1, p2, fr * 0.90, fr * 0.82, b2)
        register_part(make_cylinder(f"Hand_{fname}_P2Pad_{side}", p1 + d2*0.004 - Vector((s*fr*0.38, 0, 0)), p2 - d2*0.003 - Vector((s*fr*0.38, 0, 0)), fr*0.54, fr*0.50, 10), mats["RubberBlack"], b2)

        # DIP Knuckle + sculpted distal phalanx + rounded tactile fingertip pad
        register_part(make_cylinder(f"Hand_{fname}_DIP_{side}", p2 - Vector((0, fr*0.76, 0)), p2 + Vector((0, fr*0.76, 0)), fr*0.68, fr*0.68, 12), mats["Gunmetal"], b2)
        add_sculpted_seg(f"Hand_{fname}_P3_{side}", p2, p2.lerp(p3, 0.72), fr * 0.80, fr * 0.68, b2)
        register_part(make_sphere(f"Hand_{fname}_TipPad_{side}", p2.lerp(p3, 0.82) - Vector((s*fr*0.18, 0, 0)), (fr*0.68, fr*0.76, fr*0.88), segs=12, rings=8), mats["RubberBlack"], b2)

    # ANATOMICAL OPPOSABLE THUMB (at FRONT -Y of palm, sweeping naturally forward, down & slightly inward!)
    tb1, tb2 = f"F_Thumb1_{side}", f"F_Thumb2_{side}"
    t0 = Vector((wx - s * 0.010, -0.036, wz - 0.056))
    t_dir1 = Vector((-s * 0.24, -0.52, -0.82)).normalized()
    t1 = t0 + t_dir1 * 0.033
    t_dir2 = Vector((-s * 0.34, -0.26, -0.90)).normalized()
    t2 = t1 + t_dir2 * 0.028

    register_part(make_sphere(f"Hand_ThumbCMC_{side}", t0, 0.0102, segs=14, rings=10), mats["Gunmetal"], tb1)
    register_part(make_cylinder(f"Hand_ThumbP1_{side}", t0, t1, 0.0098, 0.0088, 16), mats["WhiteArmor"], tb1, bevel=0.0012)
    register_part(make_sphere(f"Hand_ThumbIP_{side}", t1, 0.0084, segs=14, rings=10), mats["Gunmetal"], tb2)
    register_part(make_cylinder(f"Hand_ThumbP2_{side}", t1, t2 - t_dir2 * 0.006, 0.0086, 0.0074, 16), mats["WhiteArmor"], tb2, bevel=0.001)
    register_part(make_sphere(f"Hand_ThumbTip_{side}", t2 - t_dir2 * 0.004, 0.0078, segs=14, rings=10), mats["RubberBlack"], tb2)


def build_leg(mats, side):
    """
    SCULPTED AERODYNAMIC OPEN-BACK LEGS (Ref 1, 2, 3, 4!):
    - Clean parabolic arched upper thigh shell (ZERO collision with hands!)
    - Massive exposed black rear thigh actuator + chrome shaft + smooth NURBS rear cable
    - Rounded white teardrop kneecap + exposed black hinge
    - Tapered white front shin fairing + rear black calf actuator + twin chrome ankle pushrods
    - Sleek dark-charcoal sneaker-form foot resting flush at z = 0.000
    """
    s = 1 if side == "R" else -1
    hip_bone, knee_bone, ank_bone = f"Hip_{side}", f"Knee_{side}", f"Ankle_{side}"

    hx = s * 0.104
    hz, kz, az = 0.822, 0.448, 0.068

    # --- A. UPPER EXPOSED MACHINED HIP FORK & TWIN STRUTS (Ref 4 left!) ---
    register_part(make_cylinder(f"Leg_HipStem_{side}", (hx, -0.004, hz), (hx, -0.004, hz - 0.072), 0.025, 0.023, 20), mats["MechBlack"], hip_bone)
    for fx_off in (-0.026, 0.026):
        register_part(make_box(f"Leg_HipFork_{side}_{fx_off:+.3f}", (hx + fx_off, -0.004, hz - 0.068), (0.013, 0.054, 0.094)), mats["MechBlack"], hip_bone, bevel=0.0025)
    register_part(make_cylinder(f"Leg_HipPivotPin_{side}", (hx - 0.038, -0.004, hz - 0.088), (hx + 0.038, -0.004, hz - 0.088), 0.017, 0.017, 18), mats["Gunmetal"], hip_bone)
    register_part(make_box(f"Leg_ThighUpperCore_{side}", (hx, 0.002, hz - 0.118), (0.064, 0.062, 0.070)), mats["CharcoalMatte"], hip_bone, bevel=0.004)

    # --- B. SCULPTED OPEN-BACK GLOSSY WHITE THIGH C-FAIRING (smooth rounded upper rim, Ref 4 left!) ---
    thigh_stations = [
        # (z, rx_out, rx_in, ry_front, y_off, half_deg, outer_slant)
        (hz - 0.096, 0.060, 0.054, 0.068, -0.006, 114,  0.012),  # smooth arched rim clear of hands!
        (hz - 0.145, 0.070, 0.060, 0.075, -0.008, 124,  0.006),  # athletic sculpted thigh contour
        (hz - 0.222, 0.068, 0.057, 0.073, -0.008, 124,  0.000),
        (hz - 0.298, 0.059, 0.050, 0.063, -0.006, 118, -0.008),
        (kz + 0.038, 0.050, 0.045, 0.054, -0.005, 110, -0.014),  # crisp diagonal knee parting line
    ]
    thigh_rings = []
    for z, rxo, rxi, ryf, yoff, half_deg, slant in thigh_stations:
        ring = []
        half_rad = math.radians(half_deg)
        for i in range(25):
            a = -math.pi * 0.5 - half_rad + (i / 24) * (2.0 * half_rad)
            ca, sa = math.cos(a), math.sin(a)
            rx = rxo if (ca * s) > 0 else rxi
            # Soft downward dip at front center of upper thigh opening (exact parabolic cutout in Ref 4 left!)
            arch_dip = -0.012 * max(0.0, -sa) if z > hz - 0.110 else 0.0
            ring.append(Vector((hx + ca * rx, sa * ryf + yoff, z + slant * (ca * s) + arch_dip)))
        thigh_rings.append(ring)

    register_part(make_loft(f"Leg_ThighWhiteShell_{side}", thigh_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], hip_bone, solidify=0.0055, subsurf=1)

    # MASSIVE EXPOSED BLACK REAR THIGH LINEAR ACTUATOR + CHROME SHAFT + NURBS CABLE (Ref 1, 2, 3!)
    register_part(make_cylinder(f"Leg_ThighActuator_{side}", (hx, 0.022, hz - 0.115), (hx, 0.024, kz + 0.095), 0.035, 0.033, 22), mats["MechBlack"], hip_bone, bevel=0.003)
    register_part(make_cylinder(f"Leg_ThighActCapTop_{side}", (hx, 0.022, hz - 0.105), (hx, 0.022, hz - 0.122), 0.038, 0.038, 22), mats["Gunmetal"], hip_bone, bevel=0.002)
    register_part(make_cylinder(f"Leg_ThighActCapBot_{side}", (hx, 0.024, kz + 0.095), (hx, 0.024, kz + 0.082), 0.027, 0.023, 18), mats["Gunmetal"], hip_bone)
    register_part(make_cylinder(f"Leg_FemurCore_{side}", (hx, -0.006, hz - 0.105), (hx, -0.004, kz + 0.015), 0.020, 0.018, 16), mats["CharcoalMatte"], hip_bone)
    register_part(make_cylinder(f"Leg_ThighPiston_{side}", (hx, 0.024, kz + 0.086), (hx, 0.016, kz + 0.004), 0.0105, 0.0105, 14), mats["Chrome"], hip_bone)

    # Silky-smooth NURBS rear thigh cable (Ref 3 bottom-left!)
    thigh_cable = [
        Vector((hx - s * 0.038, 0.044, hz - 0.130)),
        Vector((hx - s * 0.050, 0.052, hz - 0.195)),
        Vector((hx - s * 0.042, 0.048, kz + 0.115)),
        Vector((hx - s * 0.020, 0.034, kz + 0.075)),
    ]
    register_part(make_nurbs_tube(f"Leg_ThighCable_{side}", thigh_cable, radius=0.0028, resolution=8, bevel_res=3), mats["RubberBlack"], hip_bone)

    # --- C. KNEE: SCULPTED WHITE TEARDROP KNEECAP + EXPOSED BLACK ROTARY HINGE ---
    register_part(make_cylinder(f"Leg_KneeHinge_{side}", (hx - 0.035, 0.002, kz), (hx + 0.035, 0.002, kz), 0.031, 0.031, 22), mats["MechBlack"], knee_bone, bevel=0.003)
    knee_stations = [
        (kz + 0.045, 0.035, 0.047),
        (kz + 0.018, 0.045, 0.055),
        (kz - 0.008, 0.044, 0.055),
        (kz - 0.036, 0.037, 0.047),
        (kz - 0.055, 0.028, 0.037),
    ]
    knee_rings = [[Vector((hx + math.cos(-math.pi*0.5 - math.radians(95) + (i/18)*math.radians(190))*rx,
                           -0.006 + math.sin(-math.pi*0.5 - math.radians(95) + (i/18)*math.radians(190))*ry, z))
                   for i in range(19)] for z, rx, ry in knee_stations]
    register_part(make_loft(f"Leg_KneecapWhite_{side}", knee_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], knee_bone, solidify=0.0048, subsurf=1)

    # --- D. TAPERED WHITE SHIN BLADE + REAR CALF ACTUATOR + TWIN CHROME ANKLE RODS ---
    shin_stations = [
        (kz - 0.042, 0.043, 0.049, -0.008, 108),
        (kz - 0.115, 0.043, 0.049, -0.006, 102),
        (kz - 0.215, 0.033, 0.039, -0.004,  92),
        (kz - 0.305, 0.023, 0.031, -0.004,  82),
        (az + 0.020, 0.016, 0.023, -0.005,  72),
    ]
    shin_rings = []
    for z, rx, ryf, yoff, half_deg in shin_stations:
        half_rad = math.radians(half_deg)
        shin_rings.append([Vector((hx + math.cos(-math.pi*0.5 - half_rad + (i/20)*2*half_rad)*rx,
                                   yoff + math.sin(-math.pi*0.5 - half_rad + (i/20)*2*half_rad)*ryf, z))
                           for i in range(21)])
    register_part(make_loft(f"Leg_ShinWhiteShell_{side}", shin_rings, closed_u=False, cap_bottom=False, cap_top=False), mats["WhiteArmor"], knee_bone, solidify=0.0046, subsurf=1)

    register_part(make_cylinder(f"Leg_TibiaStrut_{side}", (hx, 0.000, kz - 0.020), (hx, 0.000, az + 0.006), 0.0135, 0.0115, 16), mats["MechBlack"], knee_bone)

    # Exposed rear black calf linear actuator + twin chrome ankle pushrods
    calf_z_top, calf_z_bot = kz - 0.115, kz - 0.258
    register_part(make_cylinder(f"Leg_CalfActuator_{side}", (hx + s * 0.006, 0.030, calf_z_top), (hx + s * 0.006, 0.028, calf_z_bot), 0.024, 0.022, 20), mats["MechBlack"], knee_bone, bevel=0.0022)
    register_part(make_cylinder(f"Leg_CalfClampT_{side}", (hx + s * 0.006, 0.030, calf_z_top + 0.004), (hx + s * 0.006, 0.030, calf_z_top - 0.014), 0.027, 0.027, 18), mats["Gunmetal"], knee_bone, bevel=0.0014)
    register_part(make_cylinder(f"Leg_CalfClampB_{side}", (hx + s * 0.006, 0.028, calf_z_bot + 0.012), (hx + s * 0.006, 0.028, calf_z_bot - 0.006), 0.025, 0.022, 18), mats["Gunmetal"], knee_bone, bevel=0.0014)

    for rx_off in (-0.013, 0.015):
        register_part(make_cylinder(f"Leg_AnkleRod_{side}_{rx_off:+.3f}", (hx + rx_off, 0.026, calf_z_bot - 0.002), (hx + rx_off * 1.15, 0.024, az - 0.012), 0.0046, 0.0046, 12), mats["Chrome"], knee_bone)
        register_part(make_sphere(f"Leg_AnkleRodBall_{side}_{rx_off:+.3f}", (hx + rx_off * 1.15, 0.024, az - 0.012), 0.0066, segs=12, rings=8), mats["Chrome"], knee_bone)

    # --- E. SLEEK DARK-CHARCOAL SHOE-FORM FOOT (z = 0.000 .. 0.068) ---
    register_part(make_sphere(f"Foot_AnkleBall_{side}", (hx, 0.000, az), 0.0165, segs=16, rings=12), mats["Chrome"], ank_bone)
    register_part(make_box(f"Foot_AnkleClevis_{side}", (hx, 0.002, az - 0.018), (0.042, 0.050, 0.028)), mats["MechBlack"], ank_bone, bevel=0.003)

    sole_profile = [
        ( 0.054, 0.032), ( 0.036, 0.040), ( 0.000, 0.044),
        (-0.055, 0.048), (-0.115, 0.045), (-0.156, 0.034), (-0.174, 0.018),
    ]
    sole_rings = []
    for z_sole, scale_w in [(0.000, 0.96), (0.004, 1.00), (0.014, 1.00), (0.018, 0.94)]:
        ring = [Vector((hx + hw * scale_w, yp, z_sole)) for yp, hw in sole_profile] + \
               [Vector((hx - hw * scale_w, yp, z_sole)) for yp, hw in reversed(sole_profile)]
        sole_rings.append(ring)
    register_part(make_loft(f"Foot_RubberSole_{side}", sole_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["RubberBlack"], ank_bone, subsurf=1)

    upper_stations = [
        ( 0.046, 0.034, 0.050, 0.016), ( 0.015, 0.038, 0.056, 0.016), (-0.035, 0.044, 0.052, 0.016),
        (-0.095, 0.044, 0.038, 0.016), (-0.145, 0.034, 0.027, 0.016), (-0.170, 0.016, 0.020, 0.015),
    ]
    upper_rings = []
    for yp, hw, zt, zb in upper_stations:
        ring = []
        for i in range(16):
            a = (i / 16) * math.pi * 2.0
            ca, sa = math.cos(a), math.sin(a)
            pz = zb + (zt - zb) * (0.5 + 0.5 * sa) if sa >= 0 else zb + (zt - zb) * (0.5 + 0.5 * sa) * 0.45
            if sa > 0.7:
                pz += 0.004 * (sa - 0.7)
            ring.append(Vector((hx + ca * hw, yp, max(0.014, pz))))
        upper_rings.append(ring)
    register_part(make_loft(f"Foot_UpperShell_{side}", upper_rings, closed_u=True, cap_bottom=True, cap_top=True), mats["FootSlate"], ank_bone, subsurf=1)
    register_part(make_box(f"Foot_HeelArch_{side}", (hx, 0.022, 0.032), (0.052, 0.056, 0.024)), mats["MechBlack"], ank_bone, bevel=0.004)


# =====================================================================
# 4. BUILD HIERARCHICAL ARMATURE & SKINNING
# =====================================================================
def build_armature_and_skin():
    arm_data = bpy.data.armatures.new("OptimusRig")
    arm_obj = bpy.data.objects.new("OptimusRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, roll=0.0):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.roll = roll
        if parent is not None:
            b.parent = eb[parent]
        return b

    add_bone("Pelvis", (0.0, 0.0, 0.868), (0.0, 0.0, 0.910))
    add_bone("Spine",  (0.0, 0.0, 0.910), (0.0, 0.0, 0.996), "Pelvis")
    add_bone("Chest",  (0.0, 0.0, 0.996), (0.0, 0.0, 1.422), "Spine")
    add_bone("Neck",   (0.0, 0.0, 1.422), (0.0, 0.0, 1.505), "Chest")
    add_bone("Head",   (0.0, 0.0, 1.505), (0.0, 0.0, 1.740), "Neck")

    for side in ("L", "R"):
        s = 1 if side == "R" else -1
        sx, sz = s * 0.206, 1.380
        ex, ez = s * 0.220, 1.110
        wx, wz = s * 0.230, 0.844

        add_bone(f"Shoulder_{side}", (sx, 0.002, sz), (ex, 0.002, ez), "Chest")
        add_bone(f"Elbow_{side}",    (ex, 0.002, ez), (wx, 0.002, wz), f"Shoulder_{side}")
        add_bone(f"Wrist_{side}",    (wx, 0.002, wz), (wx, 0.002, wz - 0.095), f"Elbow_{side}")

        fspecs = [
            ("Index",  -0.029, -0.094, 0.034, 0.042),
            ("Middle", -0.010, -0.097, 0.038, 0.045),
            ("Ring",    0.010, -0.095, 0.035, 0.042),
            ("Pinky",   0.028, -0.090, 0.028, 0.035),
        ]
        for fname, fy, fz0, l1, l2 in fspecs:
            p0 = Vector((wx, fy, wz + fz0))
            d1 = Vector((-s * 0.09, 0.0, -0.996)).normalized()
            p1 = p0 + d1 * l1
            d2 = Vector((-s * 0.25, 0.0, -0.968)).normalized()
            p2 = p1 + d2 * l2
            add_bone(f"F_{fname}1_{side}", p0, p1, f"Wrist_{side}")
            add_bone(f"F_{fname}2_{side}", p1, p2, f"F_{fname}1_{side}")

        t0 = Vector((wx - s * 0.010, -0.036, wz - 0.056))
        t_dir1 = Vector((-s * 0.24, -0.52, -0.82)).normalized()
        t1 = t0 + t_dir1 * 0.033
        t_dir2 = Vector((-s * 0.34, -0.26, -0.90)).normalized()
        t2 = t1 + t_dir2 * 0.028
        add_bone(f"F_Thumb1_{side}", t0, t1, f"Wrist_{side}")
        add_bone(f"F_Thumb2_{side}", t1, t2, f"F_Thumb1_{side}")

        hx = s * 0.104
        hz, kz, az = 0.822, 0.448, 0.068
        add_bone(f"Hip_{side}",   (hx, 0.0, hz), (hx, 0.0, kz), "Pelvis")
        add_bone(f"Knee_{side}",  (hx, 0.0, kz), (hx, 0.0, az), f"Hip_{side}")
        add_bone(f"Ankle_{side}", (hx, 0.0, az), (hx, -0.145, 0.015), f"Knee_{side}")

    bpy.ops.object.mode_set(mode='OBJECT')

    for obj, binding in ALL_PARTS:
        if obj.type != 'MESH':
            continue
        n_verts = len(obj.data.vertices)
        if isinstance(binding, str):
            vg = obj.vertex_groups.new(name=binding)
            vg.add(list(range(n_verts)), 1.0, 'REPLACE')
        elif callable(binding):
            vg_cache = {}
            for v in obj.data.vertices:
                for bname, weight in binding(v.co).items():
                    if weight > 1e-4:
                        if bname not in vg_cache:
                            vg_cache[bname] = obj.vertex_groups.new(name=bname)
                        vg_cache[bname].add([v.index], weight, 'REPLACE')

    bpy.ops.object.select_all(action='DESELECT')
    mesh_objs = [o for o, _ in ALL_PARTS if o.type == 'MESH']
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    bpy.ops.object.join()
    body_obj = bpy.context.view_layer.objects.active
    body_obj.name = "Optimus_Body"
    set_smooth(body_obj)

    body_obj.parent = arm_obj
    mod = body_obj.modifiers.new("Armature", 'ARMATURE')
    mod.object = arm_obj
    return arm_obj, body_obj


# =====================================================================
# 5. HIGH-CONTRAST STUDIO RENDERS FOR VISUAL VERIFICATION
# =====================================================================
def setup_studio_and_render(arm_obj, body_obj):
    import addon_utils
    addon_utils.enable('cycles')
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 32
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    scene.view_settings.exposure = 0.05

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    # Pure white studio cyclorama matching the #FFFFFF web deck background!
    bg.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, -0.0005))
    floor = bpy.context.active_object
    fmat = bpy.data.materials.new("FloorWhite")
    fmat.use_nodes = True
    fmat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.98, 0.985, 0.99, 1.0)
    fmat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.60
    floor.data.materials.append(fmat)

    studio_objs = [floor]

    def add_area(name, loc, rot_deg, energy, sx, sy, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.shape = 'RECTANGLE'
        ld.size = sx
        ld.size_y = sy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lo)
        studio_objs.append(lo)

    add_area("KeyStripL", (-2.2, -2.6, 2.3), (62, 0, -38), 180, 0.7, 2.4)
    add_area("FillStripR", (2.4, -2.2, 1.9), (68, 0, 46), 115, 0.6, 2.2, (0.96, 0.98, 1.0))
    add_area("TopBox", (0.0, -0.3, 3.2), (10, 0, 0), 85, 1.8, 1.8)
    add_area("RimBack", (0.8, 2.8, 2.1), (-58, 0, 165), 145, 1.4, 2.0)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    studio_objs.append(cam_obj)

    def aim_and_render(filename, cam_loc, target_loc, res=(640, 1024), lens=72):
        cam_data.lens = lens
        cam_obj.location = Vector(cam_loc)
        cam_obj.rotation_euler = (Vector(target_loc) - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.render.filepath = os.path.join(PREVIEW_DIR, filename)
        bpy.ops.render.render(write_still=True)

    aim_and_render("v5_01_front.png",  (0.0, -3.55, 0.92), (0.0, 0.0, 0.89), (640, 1024), 72)
    aim_and_render("v5_05_hand_macro.png", (0.58, -0.45, 0.78), (0.23, 0.0, 0.76), (768, 768), 85)

    for o in studio_objs:
        bpy.data.objects.remove(o, do_unlink=True)


def main():
    clear_scene()
    mats = create_materials()

    build_head_and_neck(mats)
    build_torso(mats)
    build_waist_and_pelvis(mats)
    build_arm(mats, "L")
    build_arm(mats, "R")
    build_leg(mats, "L")
    build_leg(mats, "R")

    arm_obj, body_obj = build_armature_and_skin()

    verts = len(body_obj.data.vertices)
    polys = len(body_obj.data.polygons)
    bones = len(arm_obj.data.bones)
    min_z = min(v.co.z for v in body_obj.data.vertices)
    max_z = max(v.co.z for v in body_obj.data.vertices)
    print(f"BUILT OPTIMUS v2: verts={verts}, polys={polys}, bones={bones}, height=[{min_z:.4f}, {max_z:.4f}]m")

    blend_path = os.path.join(OUT_DIR, "optimus_humanoid.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)

    glb_path = os.path.join(OUT_DIR, "optimus_humanoid.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_materials='EXPORT',
        export_animations=False,
    )
    print(f"EXPORTED GLB v2: {glb_path} ({os.path.getsize(glb_path) / 1024:.1f} KB)")

    setup_studio_and_render(arm_obj, body_obj)
    print("V2 PREVIEWS RENDERED OK")


if __name__ == "__main__":
    main()
