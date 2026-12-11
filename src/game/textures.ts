import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

// Soft fuzzy plush fabric bump map for Party Animals toy look
export function getPlushBumpTexture(): THREE.CanvasTexture {
  const key = 'plush_bump';
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(128, 128);
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const px = (i / 4) % 128;
    const py = Math.floor(i / 4 / 128);
    const wave = Math.sin(px * 0.7) * Math.cos(py * 0.7) * 18;
    const n = 128 + wave + (Math.random() - 0.5) * 68;
    const v = Math.max(0, Math.min(255, n));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cache.set(key, tex);
  return tex;
}

// Detailed riveted steel submarine deck with painted yellow-black hazard edge
export function getSubmarineDeckTexture(): THREE.CanvasTexture {
  const key = 'sub_deck';
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(512, 256);
  // Brighter stylized riveted marine-slate deck (Pixar/Party Animals contrast)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#52657d');
  grad.addColorStop(0.5, '#43556b');
  grad.addColorStop(1, '#39495e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic wear noise
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 3 + Math.random() * 6, 2);
  }

  // Steel panel grid & rivets
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
  for (let x = 8; x < 512; x += 64) {
    for (let y = 8; y < 256; y += 64) {
      for (const [ox, oy] of [[0, 0], [48, 0], [0, 48], [48, 48]]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Bold yellow/dark-navy hazard stripes along top & bottom edges
  const drawHazardBar = (y: number, h: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, 512, h);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, y, 512, h);
    ctx.fillStyle = '#1e293b';
    for (let x = -32; x < 560; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 16, y);
      ctx.lineTo(x + 4, y + h);
      ctx.lineTo(x - 12, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawHazardBar(0, 18);
  drawHazardBar(238, 18);

  // Painted center submarine emblem "PA-07"
  ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
  ctx.font = '900 44px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FLUFFY-07', 256, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Frosted crystalline ice tile texture
export function getIceTexture(): THREE.CanvasTexture {
  const key = 'ice_tile';
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 145);
  g.addColorStop(0, '#f8fdff');
  g.addColorStop(0.6, '#d8f3ff');
  g.addColorStop(1, '#93dcf8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle sparkling snow dots
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 180; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate crystalline crack veins
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    let x = 128 + (Math.random() - 0.5) * 60;
    let y = 128 + (Math.random() - 0.5) * 60;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += (Math.random() - 0.5) * 58;
      y += (Math.random() - 0.5) * 58;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Candy factory floor texture for Gummy Heist
export function getCandyFloorTexture(): THREE.CanvasTexture {
  const key = 'candy_floor';
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#fff9f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fdebd2';
  const tile = 32;
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      if (((x + y) / tile) % 2 === 0) {
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// Lush stadium turf texture
export function getTurfTexture(): THREE.CanvasTexture {
  const key = 'stadium_turf';
  const hit = cache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(512, 256);
  const stripes = 10;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2ec45c' : '#24ad4e';
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }
  // Fine grass grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.05)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 2, 4);
  }
  // Crisp white pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.beginPath();
  ctx.moveTo(256, 10);
  ctx.lineTo(256, 246);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 128, 42, 0, Math.PI * 2);
  ctx.stroke();
  // Penalty boxes
  ctx.strokeRect(10, 66, 62, 124);
  ctx.strokeRect(440, 66, 62, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

// 100% GPU Stylized Pixar-Tropical Ocean Shader (Animated Waves + Caustic Sparkles + Hull Foam)
export function createOceanMaterial(
  shallowHex = '#22d3ee',
  deepHex = '#0284c7'
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallow: { value: new THREE.Color(shallowHex) },
      uDeep: { value: new THREE.Color(deepHex) },
      uFoam: { value: new THREE.Color('#f0fdff') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float w1 = sin(worldPos.x * 0.32 + uTime * 1.8) * 0.24;
        float w2 = cos(worldPos.z * 0.36 - uTime * 1.4) * 0.19;
        float w3 = sin((worldPos.x + worldPos.z) * 0.2 + uTime * 2.3) * 0.12;
        float wave = w1 + w2 + w3;
        worldPos.y += wave;
        vWave = wave;
        vWorldXZ = worldPos.xz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      varying vec2 vWorldXZ;
      varying float vWave;
      void main() {
        float dist = length(vWorldXZ) / 56.0;
        vec3 col = mix(uShallow, uDeep, clamp(dist * 0.85 + 0.08 - vWave * 0.45, 0.0, 1.0));
        // Sunlit tropical caustic lattice + diamond glints
        float c1 = sin(vWorldXZ.x * 0.95 + uTime * 1.7) * cos(vWorldXZ.y * 0.9 - uTime * 1.3);
        float c2 = sin((vWorldXZ.x - vWorldXZ.y) * 0.72 - uTime * 2.1);
        float sparkle = smoothstep(0.68, 0.96, c1 * 0.65 + c2 * 0.45 + vWave * 0.4);
        float crest = smoothstep(0.24, 0.46, vWave + c1 * 0.16);
        col = mix(col, uFoam, crest * 0.52);
        col += vec3(0.45, 0.92, 1.0) * sparkle * 0.48;
        // Soft animated shore foam collar around enlarged arena hull
        float hullDist = length(vWorldXZ * vec2(0.52, 1.0));
        float ring = smoothstep(1.1, 0.0, abs(hullDist - 10.6 - sin(uTime * 2.0) * 0.35));
        col = mix(col, uFoam, ring * 0.42);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
}

// Warm vibrant Sky Dome Shader (replaces flat solid-color background!)
export function createSkyDome(
  topHex = '#2563eb',
  midHex = '#60a5fa',
  horizonHex = '#fef3c7'
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(115, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.25, 0.85, h));
        // Soft sunlit glow disc
        vec3 sunDir = normalize(vec3(0.45, 0.42, -0.78));
        float sun = pow(max(dot(normalize(vDir), sunDir), 0.0), 42.0);
        col += vec3(1.0, 0.95, 0.8) * sun * 0.65;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}
