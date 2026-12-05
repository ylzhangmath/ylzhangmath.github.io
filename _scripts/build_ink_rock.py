"""Rebuild the homepage GLB from its ink illustration. Requires Pillow, NumPy and SciPy."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.interpolate import CubicSpline

IMAGES = Path(__file__).resolve().parents[1] / "images"
WIDTH, HEIGHT = 240, 300
source = np.array(Image.open(IMAGES / "geometric-flow-720.webp").convert("RGBA"))
scale = source.shape[1] / WIDTH
alpha = source[:, :, 3] / 255
# Separate the solid stone from the thin strokes encircling it. Keep the through-hole.
opened = ndimage.binary_opening(alpha > 0.55, iterations=3)
labels, _ = ndimage.label(opened)
body = labels == np.argmax(np.bincount(labels.ravel())[1:]) + 1
mask = ndimage.gaussian_filter(body.astype(float), 2.8) > 0.51
distance = (ndimage.distance_transform_edt(mask) - ndimage.distance_transform_edt(~mask)) / scale
rgb = (source[:, :, :3] * alpha[:, :, None] + 253 * (1 - alpha[:, :, None])).astype(np.uint8)
luminance = ndimage.gaussian_filter(rgb.mean(axis=2) / 255, 6)

def sample(field, x, y):
    return ndimage.map_coordinates(field, [np.atleast_1d(y)*scale, np.atleast_1d(x)*scale],
                                   order=1, mode="nearest")

def midline(x, y):
    # The tall left peak leans away, the right lip curls forward, and the foot twists back.
    return (13*np.sin((y-85)/36 + (x-125)/51) + 9*np.sin((x-90)/29)
            - 16*np.exp(-((x-85)/22)**2 - ((y-42)/33)**2))

def depths(x, y, d):
    soft = np.clip(d / 9, 0, 1)
    thickness = 7.1*np.sqrt(np.maximum(0, d)) + 0.19*np.maximum(0, d)
    pigment = sample(luminance, x, y)
    # Sweep the main ridge along the pale band between the two peaks.
    crest_y = 108 - 0.009*(x-144)**2
    ridge = 11*np.exp(-((y-crest_y)/9)**2) + 7*np.exp(-((x-132-6*np.sin(y/15))/8)**2)
    center = midline(x, y)
    front = center + thickness + soft*(ridge + 12*(pigment-0.55))
    back = center - thickness*(1 + 0.14*np.sin(y/21+x/35)) - soft*5*np.cos(x/11-y/28)
    return front, back

def build_body():
    # Clip a triangular grid against the silhouette. The two shells share one rim,
    # including the inside of the opening, so side views show continuous rounded stone.
    step = 2.5
    xs = np.arange(0, WIDTH+step, step)
    ys = np.arange(0, HEIGHT+step, step)
    xx, yy = np.meshgrid(xs, ys)
    xy = np.column_stack((xx.ravel(), yy.ravel()))
    d = sample(distance, xy[:, 0], xy[:, 1])
    points, triangles, cache, rim = [], [], {}, set()

    def vertex(i, j):
        if d[i] == 0:
            j = i
        elif d[j] == 0:
            i = j
        key = (min(i, j), max(i, j))
        if key not in cache:
            cache[key] = len(points)
            if i != j or d[i] == 0:
                rim.add(len(points))
            if i == j:
                points.append(xy[i])
            else:
                points.append(xy[i] + (xy[j]-xy[i])*d[i]/(d[i]-d[j]))
        return cache[key]

    for row in range(len(ys)-1):
        for col in range(len(xs)-1):
            a = row*len(xs) + col
            b, c, e = a+1, a+len(xs), a+len(xs)+1
            for tri in ((a, c, b), (b, c, e)):
                poly = []
                for i, j in zip(tri, tri[1:] + tri[:1]):
                    if d[i] > 0:
                        poly.append(vertex(i, i))
                    if (d[i] > 0) != (d[j] > 0):
                        poly.append(vertex(i, j))
                for k in range(1, len(poly)-1):
                    face = (poly[0], poly[k], poly[k+1])
                    if len(set(face)) == 3:
                        triangles.append(face)

    xy = np.array(points)
    x, y = xy.T
    d = np.maximum(0, sample(distance, x, y))
    d[list(rim)] = 0
    front, back = depths(x, y, d)
    interior = np.array([i for i in range(len(x)) if i not in rim])
    reverse = np.arange(len(x))
    reverse[interior] = np.arange(len(interior)) + len(x)
    vertices = np.vstack((np.column_stack((x, y, front)),
                          np.column_stack((x[interior], y[interior], back[interior]))))
    # Shift the reverse-side washes along the folds, meeting the front texture at the rim.
    shift = np.minimum(1, d/16) * np.minimum(13, d*0.5)
    reverse_uv = xy + np.column_stack((shift*np.sin(y/24 + x/35),
                                       0.72*shift*np.cos(x/24 - y/41)))
    uv = np.vstack((xy, reverse_uv[interior])) / [WIDTH, HEIGHT]
    faces = np.array(triangles)
    return vertices, uv, np.vstack((faces, reverse[faces[:, ::-1]]))

def build_strokes():
    # Traced in painting coordinates. The third coordinate sets each line's sweep
    # in depth outside the silhouette; on the stone, the original painted mark takes over.
    strokes = [
        [(68,18,6),(60,20,3),(58,34,0),(68,50,-5),(93,64,-14),(110,74,9),(121,90,19),(120,101,10),(110,108,4)],
        [(96,45,-13),(109,59,-26),(146,70,-36),(172,82,-21),(183,99,-7),(175,118,10),(155,131,18),(131,132,9)],
        [(48,158,-4),(35,162,-23),(25,155,-34),(26,145,-27),(35,133,-10),(47,124,8),(65,116,13),(80,113,1)],
        [(110,151,3),(94,163,13),(84,178,31),(89,192,38),(108,203,34),(137,210,13),(160,213,1),(175,220,-11),(179,231,-16),(174,239,-14),(164,244,-9)],
        [(119,267,-5),(131,255,-16),(153,245,-29),(176,236,-32),(198,223,-16),(216,208,7),(222,197,19),(219,192,20)],
    ]
    vertices, faces = [], []
    sides = 7
    for anchors in strokes:
        knots = np.array(anchors)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(knots[:, :2], axis=0), axis=1))]
        u = np.linspace(0, t[-1], int(t[-1]/1.1)+1)
        x, y, sweep = CubicSpline(t, knots, axis=0, bc_type="natural")(u).T
        d = sample(distance, x, y)
        front, _ = depths(x, y, np.maximum(0, d))
        exterior = np.clip(-d/9, 0, 1)
        z = front - np.minimum(np.maximum(d, 0), 5) + exterior*sweep
        centers = np.column_stack((x, y, z))
        tangent = np.gradient(centers, axis=0)
        tangent /= np.linalg.norm(tangent, axis=1)[:, None]
        side = np.column_stack((-tangent[:, 1], tangent[:, 0], np.zeros(len(tangent))))
        side /= np.linalg.norm(side, axis=1)[:, None]
        perpendicular = np.cross(tangent, side)
        radius = (0.23 + 0.075*np.sin(u/22)) * np.clip(np.minimum(u+0.5, t[-1]-u+0.5)/5, 0.12, 1)
        first = len(vertices)
        for i in range(len(u)):
            for j in range(sides):
                angle = 2*np.pi*j/sides
                vertices.append(centers[i] + radius[i]*(side[i]*np.cos(angle)+perpendicular[i]*np.sin(angle)))
                if i:
                    a = first + (i-1)*sides+j
                    b = first + (i-1)*sides+(j+1)%sides
                    faces.extend(((a, a+sides, b), (b, a+sides, b+sides)))
    return np.array(vertices), None, np.array(faces)

def export():
    # All buffer views are tightly packed. The web viewer uploads these directly.
    binary = bytearray()
    views, accessors = [], []
    def view(data):
        binary.extend(b"\0" * (-len(binary) % 4))
        views.append(dict(buffer=0, byteOffset=len(binary), byteLength=len(data)))
        binary.extend(data)
        return len(views)-1

    def accessor(values, kind, indices=False):
        data = np.asarray(values, dtype="<u2" if indices else "<f4")
        desc = dict(bufferView=view(data.tobytes()), componentType=5123 if indices else 5126,
                    count=len(data), type=kind)
        if kind == "VEC3":
            desc.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        accessors.append(desc)
        return len(accessors)-1

    primitives = []
    for material, (vertices, uv, faces) in enumerate((build_body(), build_strokes())):
        xyz = (vertices-[WIDTH/2, HEIGHT/2, 0])*[0.01, -0.01, 0.01]
        normal = np.zeros_like(xyz)
        a,b,c = faces.T
        area = np.cross(xyz[b]-xyz[a], xyz[c]-xyz[a])
        for indices in (a,b,c):
            np.add.at(normal, indices, area)
        normal /= np.maximum(1e-10, np.linalg.norm(normal, axis=1))[:, None]
        attributes = dict(POSITION=accessor(xyz, "VEC3"), NORMAL=accessor(normal, "VEC3"))
        if uv is not None:
            attributes["TEXCOORD_0"] = accessor(uv, "VEC2")
        primitives.append(dict(attributes=attributes, indices=accessor(faces.ravel(), "SCALAR", True),
                               material=material))
    # Bleed edge pigment into the texture padding to avoid a white halo at oblique angles.
    valid = (alpha > 0.80) & mask
    edge_distance, nearest = ndimage.distance_transform_edt(~valid, return_indices=True)
    texture = rgb.copy()
    padding = ~valid & (edge_distance < 14)
    texture[padding] = rgb[tuple(nearest[:, padding])]
    texture[edge_distance >= 14] = 238
    jpeg = io.BytesIO()
    Image.fromarray(texture).save(jpeg, format="JPEG", quality=91, optimize=True)
    image_view = view(jpeg.getvalue())
    materials = [
        dict(name="Original ink washes", pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=1)),
        dict(name="Fine ink strokes", pbrMetallicRoughness=dict(baseColorFactor=[0.115,0.145,0.16,1], metallicFactor=0, roughnessFactor=1)),
    ]
    gltf = dict(asset=dict(version="2.0", generator="Ink rock from the homepage painting"), scene=0,
                scenes=[dict(nodes=[0])], nodes=[dict(mesh=0)], meshes=[dict(name="Ink rock", primitives=primitives)],
                materials=materials, textures=[dict(source=0)], images=[dict(bufferView=image_view, mimeType="image/jpeg")],
                buffers=[dict(byteLength=len(binary))], bufferViews=views, accessors=accessors)
    metadata = json.dumps(gltf, separators=(",", ":")).encode()
    metadata += b" " * (-len(metadata) % 4)
    binary.extend(b"\0" * (-len(binary) % 4))
    glb = (struct.pack("<4sII", b"glTF", 2, 28+len(metadata)+len(binary))
           + struct.pack("<I4s", len(metadata), b"JSON") + metadata
           + struct.pack("<I4s", len(binary), b"BIN\0") + binary)
    (IMAGES / "ink-rock.glb").write_bytes(glb)

if __name__ == "__main__":
    export()
