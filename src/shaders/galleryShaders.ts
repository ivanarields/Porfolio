export const BG_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const BG_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform vec3 uBase;
  uniform vec2 uRes;
  varying vec2 vUv;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec2 p = vUv - 0.5;
    float r = clamp(length(p) * 1.41421356, 0.0, 1.0);
    vec3 col = uBase * (1.0 + 0.25 * (1.0 - r));
    float grain = (hash12(gl_FragCoord.xy) - 0.5) * 0.012; // +/- 0.006
    col += grain;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const CARD_VERTEX_SHADER = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform float uX;
  uniform float uS;
  uniform float uGrid;
  uniform vec4 uGR; // x, y (CSS top-left), w, h in CSS pixels
  uniform float uIsMobile;

  varying vec2 vUv;
  varying vec2 vSize;

  void main() {
    vUv = uv;

    float W = uRes.x;
    float H = uRes.y;
    float cardW = mix(0.174, 0.174 * 1.6, uIsMobile);
    float topBase = mix(0.217, 0.26, uIsMobile);
    float botBase = mix(0.659, 0.60, uIsMobile);
    float distMul = 1.0;

    float localX = (uv.x - 0.5) * cardW;
    float dxnUnscaled = uX + localX;
    float dxnScaled = uX + localX * uS;

    // CSS Y downward
    float cssTop = H * (topBase - 0.03 * smoothstep(0.30, 0.45, abs(dxnUnscaled) * distMul));
    float cssBot = H * (botBase - 0.135 * smoothstep(0.12, 0.39, abs(uX) * distMul));

    // Convert to WebGL Y upward (0 = bottom, H = top)
    float glTop = H - cssTop;
    float glBot = H - cssBot;
    float glMid = 0.5 * (glTop + glBot);
    float glHalfH = 0.5 * (glTop - glBot);

    float stripX = (dxnScaled + 0.5) * W;
    float stripY = glMid + (uv.y - 0.5) * 2.0 * glHalfH * uS;
    vec2 stripSize = vec2(cardW * W * uS, 2.0 * glHalfH * uS);

    // Grid coordinates (CSS top-left -> WebGL bottom-left)
    float gridCx = uGR.x + uGR.z * 0.5;
    float gridCy = H - (uGR.y + uGR.w * 0.5);
    float gridX = gridCx + (uv.x - 0.5) * uGR.z * uS;
    float gridY = gridCy + (uv.y - 0.5) * uGR.w * uS;
    vec2 gridSize = vec2(uGR.z * uS, uGR.w * uS);

    vec2 finalPos = mix(vec2(stripX, stripY), vec2(gridX, gridY), uGrid);
    vSize = mix(stripSize, gridSize, uGrid);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 0.0, 1.0);
  }
`;

export const CARD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uLoaded;
  uniform float uTexAspect;
  uniform float uRev;
  uniform float uSeed;
  uniform float uHover;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec2 vSize;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec2 coverUv(vec2 uv, float cardAspect, float texAspect) {
    vec2 outUv = uv;
    if (cardAspect > texAspect) {
      float scale = texAspect / cardAspect;
      outUv.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = cardAspect / texAspect;
      outUv.x = (uv.x - 0.5) * scale + 0.5;
    }
    return clamp(outUv, 0.0, 1.0);
  }

  void main() {
    float radius = 0.048 * vSize.x;
    vec2 p = (vUv - 0.5) * vSize;
    float d = sdRoundBox(p, vSize * 0.5, radius);
    float alpha = (1.0 - smoothstep(-0.8, 0.8, d)) * uOpacity;
    if (alpha <= 0.002) discard;

    float cardAspect = vSize.x / max(1.0, vSize.y);
    vec2 imgUv = coverUv(vUv, cardAspect, max(0.01, uTexAspect));

    vec3 baseCol = vec3(0.05);
    if (uLoaded > 0.5) {
      baseCol = texture2D(uMap, imgUv).rgb;
    }

    // 5 x 7 block-reveal glitch
    vec2 grid = vec2(5.0, 7.0);
    vec2 cell = floor(vUv * grid);
    vec2 cellCenter = (cell + 0.5) / grid;
    float r = hash21(cell + vec2(uSeed * 13.7, uSeed * 7.3)) * 0.92 + 0.04;

    vec3 coverCol = vec3(0.043, 0.043, 0.058);
    vec3 col = baseCol;

    if (r > uRev) {
      col = coverCol;
    } else if (uRev < 1.0 && (uRev - r) < 0.12 && uLoaded > 0.5) {
      vec2 pixUv = coverUv(cellCenter, cardAspect, max(0.01, uTexAspect));
      vec3 pixCol = texture2D(uMap, pixUv).rgb * 0.8;
      float edgeFade = 1.0 - smoothstep(0.88, 1.0, uRev);
      col = mix(col, pixCol, 0.85 * edgeFade);
    }

    // Subtle hover brighten by 8%
    col *= (1.0 + 0.08 * uHover);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const GLASS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const GLASS_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform float uTime;
  varying vec2 vUv;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }

  void main() {
    float W = uRes.x;
    float H = uRes.y;
    float m = min(W, H);
    vec2 px = vUv * uRes;
    vec2 halfRes = 0.5 * uRes;
    vec2 centered = px - halfRes;

    // 1. Rounded-rect SDF of the viewport
    float rad = 0.22 * m;
    float d = -sdRoundBox(centered, halfRes, rad);
    float rim = 0.17 * m * (1.0 + 0.30 * smoothstep(0.25, 0.0, vUv.y));
    float t = clamp(1.0 - d / max(1.0, rim), 0.0, 1.0);

    // 2. Outward normal from finite differences
    float eps = 1.5;
    float dx = sdRoundBox(centered + vec2(eps, 0.0), halfRes, rad)
             - sdRoundBox(centered - vec2(eps, 0.0), halfRes, rad);
    float dy = sdRoundBox(centered + vec2(0.0, eps), halfRes, rad)
             - sdRoundBox(centered - vec2(0.0, eps), halfRes, rad);
    vec2 n = normalize(vec2(dx, dy) + vec2(1e-5, 0.0));
    vec2 tang = vec2(-n.y, n.x);

    // Inward refraction bend
    vec2 refractOff = -n * (t * t) * rim * 0.46;

    // 3. RGB dispersion + 5-tap tangent spread
    float spr = t * t * t * 0.003 * m;
    vec3 col = vec3(0.0);

    if (t > 0.001) {
      for (int i = -2; i <= 2; i++) {
        vec2 tap = tang * (float(i) * 0.5 * spr);
        vec2 uvR = clamp((px + refractOff * 1.06 + tap) / uRes, 0.001, 0.999);
        vec2 uvG = clamp((px + refractOff * 1.00 + tap) / uRes, 0.001, 0.999);
        vec2 uvB = clamp((px + refractOff * 0.94 + tap) / uRes, 0.001, 0.999);
        col.r += texture2D(tScene, uvR).r;
        col.g += texture2D(tScene, uvG).g;
        col.b += texture2D(tScene, uvB).b;
      }
      col *= 0.2;
    } else {
      col = texture2D(tScene, vUv).rgb;
    }

    // 4. Independent drifting RGB edge lights
    float ang = atan((px.y - 0.5 * H) / max(1.0, H), (px.x - 0.5 * W) / max(1.0, W));
    float T = uTime;

    float lr = 0.5 + 0.5 * (0.62 * sin(2.0 * ang + 0.55 * T) + 0.38 * sin(3.0 * ang - 0.41 * T + 1.7));
    float lg = 0.5 + 0.5 * (0.62 * sin(2.0 * ang - 0.47 * T + 2.3) + 0.38 * sin(ang - 0.33 * T + 4.1));
    float lb = 0.5 + 0.5 * (0.62 * sin(ang + 0.38 * T + 4.6) + 0.38 * sin(3.0 * ang + 0.52 * T + 0.9));

    float R = smoothstep(0.32, 0.90, lr);
    float G = smoothstep(0.32, 0.90, lg);
    float B = smoothstep(0.32, 0.90, lb);
    G *= 1.0 - 0.65 * R;

    float xEdge = min(px.x, W - px.x);
    float bottom = px.y;
    float top = H - px.y;
    float k = clamp(
      smin(xEdge / (0.12 * W), smin(bottom / (0.19 * H), top / (0.09 * H), 0.22), 0.22),
      0.0,
      1.0
    );
    float mask = pow(1.0 - k, 1.7);

    // Lavender carrier, desaturated 12%
    vec3 light = vec3(R, G, B) + vec3(0.16, 0.15, 0.34);
    float luma = dot(light, vec3(0.2126, 0.7152, 0.0722));
    light = mix(light, vec3(luma), 0.12);

    col += light * mask * 0.34;

    gl_FragColor = vec4(col, 1.0);
  }
`;
