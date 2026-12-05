// The homepage model is a single GLB mesh with an embedded ink texture. At its
// small display size a depth buffer on a 2D canvas also works without GPU access.
export async function loadRock(canvas, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("The model could not be loaded.");
  const file = await response.arrayBuffer();
  const header = new DataView(file);
  const jsonLength = header.getUint32(12, true);
  const model = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, jsonLength)));
  const binaryOffset = 28 + jsonLength;
  function attribute(index) {
    const { bufferView, count, type, componentType } = model.accessors[index];
    const offset = binaryOffset + model.bufferViews[bufferView].byteOffset;
    const ArrayType = componentType === 5123 ? Uint16Array : Float32Array;
    return new ArrayType(file, offset, count * ({SCALAR: 1, VEC2: 2, VEC3: 3}[type]));
  }
  const parts = model.meshes[0].primitives.map(({ attributes, indices }) => {
    const points = attribute(attributes.POSITION);
    return {
      points,
      normals: attribute(attributes.NORMAL),
      uv: attributes.TEXCOORD_0 === undefined ? null : attribute(attributes.TEXCOORD_0),
      indices: attribute(indices),
      projected: new Float32Array(points.length / 3 * 4)
    };
  });

  const picture = model.images[0];
  const view = model.bufferViews[picture.bufferView];
  const jpeg = new Uint8Array(file, binaryOffset + view.byteOffset, view.byteLength);
  const texture = await decodeTexture(new Blob([jpeg], { type: picture.mimeType }));
  return createRenderer(canvas, parts, texture);
}

async function decodeTexture(blob) {
  const image = new Image();
  const imageUrl = URL.createObjectURL(blob);
  const textureCanvas = document.createElement("canvas");
  try {
    image.src = imageUrl;
    await image.decode();
    textureCanvas.width = image.naturalWidth;
    textureCanvas.height = image.naturalHeight;
    const paint = textureCanvas.getContext("2d");
    paint.drawImage(image, 0, 0);
    return paint.getImageData(0, 0, textureCanvas.width, textureCanvas.height);
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function createRenderer(canvas, parts, texture) {
  const context = canvas.getContext("2d");

  let pixels, depth;
  return function draw(yaw, pitch) {
    const density = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
    const width = Math.max(1, Math.round(canvas.clientWidth * density));
    const height = Math.max(1, Math.round(canvas.clientHeight * density));
    if (!pixels || width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      pixels = context.createImageData(width, height);
      depth = new Float32Array(width * height);
    }
    pixels.data.fill(0);
    depth.fill(-Infinity);
    const size = Math.min(width / 2.4, height / 3);
    for (const part of parts) {
      projectVertices(part, width, height, size, yaw, pitch);
      rasterize(part, pixels, depth, texture);
    }
    context.putImageData(pixels, 0, 0);
  };
}

// Screen x and y, camera-space depth and diffuse light per vertex.
function projectVertices({ points, normals, projected }, width, height, size, yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  for (let i = 0, j = 0; i < points.length; i += 3, j += 4) {
    const x = points[i], y = points[i+1], z = points[i+2];
    const rotatedZ = z*cy - x*sy;
    projected[j] = width/2 + size*(x*cy + z*sy);
    projected[j+1] = height/2 - size*(y*cp - rotatedZ*sp);
    projected[j+2] = rotatedZ*cp + y*sp;
    const nx = normals[i]*cy + normals[i+2]*sy;
    const nz = normals[i+2]*cy - normals[i]*sy;
    const ny = normals[i+1]*cp - nz*sp;
    const light = -0.3*nx + 0.44*ny + 0.84*(nz*cp + normals[i+1]*sp);
    projected[j+3] = 0.86 + 0.16*Math.max(0, light);
  }
}

function rasterize({ indices, projected, uv }, pixels, depth, texture) {
  const { width, height, data: rgba } = pixels;
  const { width: tw, height: th, data: texels } = texture;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    const j = a*4, k = b*4, l = c*4;
    const ax = projected[j], ay = projected[j+1];
    const bx = projected[k], by = projected[k+1];
    const cx = projected[l], cy2 = projected[l+1];
    const area = (bx-ax)*(cy2-ay) - (by-ay)*(cx-ax);
    if (area >= -0.00001) continue;
    const minX = Math.max(0, Math.ceil(Math.min(ax,bx,cx)-0.5));
    const maxX = Math.min(width-1, Math.floor(Math.max(ax,bx,cx)-0.5));
    const minY = Math.max(0, Math.ceil(Math.min(ay,by,cy2)-0.5));
    const maxY = Math.min(height-1, Math.floor(Math.max(ay,by,cy2)-0.5));
    // Increment the barycentric coordinates across each scanline.
    const db = (cy2-ay)/area, dc = (ay-by)/area;
    for (let y = minY; y <= maxY; y++) {
      let wb = ((minX+0.5-ax)*(cy2-ay) - (y+0.5-ay)*(cx-ax))/area;
      let wc = ((bx-ax)*(y+0.5-ay) - (by-ay)*(minX+0.5-ax))/area;
      for (let x = minX; x <= maxX; x++, wb += db, wc += dc) {
        const wa = 1-wb-wc;
        if (wa < 0 || wb < 0 || wc < 0) continue;
        const at = y*width+x;
        const z = wa*projected[j+2] + wb*projected[k+2] + wc*projected[l+2];
        if (z <= depth[at]) continue;
        depth[at] = z;
        const out = at*4;
        if (uv) {
          const u = wa*uv[a*2] + wb*uv[b*2] + wc*uv[c*2];
          const v = wa*uv[a*2+1] + wb*uv[b*2+1] + wc*uv[c*2+1];
          const tex = 4*(Math.floor(v*th)*tw + Math.floor(u*tw));
          const shade = wa*projected[j+3] + wb*projected[k+3] + wc*projected[l+3];
          rgba[out] = texels[tex]*shade;
          rgba[out+1] = texels[tex+1]*shade;
          rgba[out+2] = texels[tex+2]*shade;
        } else {
          rgba[out] = 92;
          rgba[out+1] = 106;
          rgba[out+2] = 112;
        }
        rgba[out+3] = 255;
      }
    }
  }
}
