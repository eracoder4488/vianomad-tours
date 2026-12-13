/**
 * Photo plane: a subdivided plane displaced along +Z by a linear depth map
 * (near = 1). Displacement only moves geometry towards the camera, so the
 * far edge never shrinks inside the frame. Real parallax comes from the
 * perspective camera moving, not from a fake 2D shift.
 */
export const photoVertex = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uDepthScale;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    float d = texture2D(uDepth, uv).r;
    vDepth = d;
    vec3 p = position;
    p.z += d * uDepthScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

/**
 * Subtle grading only (docs/PHOTOREALISM_GUIDELINES.md): a light depth haze
 * toward the horizon and a gentle vignette. No HDR push, no colour shift.
 */
export const photoFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHaze;
  uniform float uHazeAmount;
  uniform float uExposure;
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vec3 c = texture2D(uMap, vUv).rgb;
    float far = 1.0 - smoothstep(0.0, 0.55, vDepth);
    c = mix(c, uHaze, far * uHazeAmount);
    c *= uExposure;
    // Shared grade (V0.5): faint forest lift in the shadows, warm felt in the highlights,
    // so both photographs and the CG eagle sit in one palette. Deliberately subtle.
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c += vec3(0.010, 0.022, 0.016) * (1.0 - smoothstep(0.0, 0.35, l));
    c = mix(c, c * vec3(1.03, 1.0, 0.95), smoothstep(0.45, 1.0, l) * 0.6);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Cloud veil: full-screen layered fbm clouds. Renders in clip space so it is
 * always in front of the camera. `uCoverage` 0..1 builds clouds until the
 * frame is fully occluded (the scene cut happens at 1). `uBand` is a soft
 * low-altitude band visible at rest. `uTravel` zooms the layers past the
 * camera at different rates for parallax during the flight. Procedural — not
 * a volumetric simulation and not a photographed cloud texture.
 */
export const cloudVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const cloudFragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uCoverage;
  uniform float uBand;
  uniform float uTravel;
  uniform float uAspect;
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform sampler2D uMask; // Chapter II: white = cleared by the visitor
  uniform float uMaskOn;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < OCTAVES; i++) {
      v += a * noise(p);
      p = r * p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  // One cloud layer: zooms toward the viewer with travel, drifts with time.
  vec4 layer(vec2 uv, float scale, float speed, float zoom, float seed) {
    vec2 c = uv - 0.5;
    c.x *= uAspect;
    c /= (1.0 + uTravel * zoom);
    vec2 p = c * scale + vec2(uTime * speed, seed);
    float n = fbm(p);
    float shade = fbm(p + vec2(0.35, 0.22));
    return vec4(vec3(n), shade);
  }

  void main() {
    vec2 uv = vUv;
    vec4 a = layer(uv, 2.2, 0.010, 1.6, 3.1);
    vec4 b = layer(uv, 3.6, 0.018, 3.2, 7.7);
    vec4 c = layer(uv, 1.3, 0.006, 0.9, 1.3);
    float n = a.r * 0.45 + b.r * 0.30 + c.r * 0.25;

    // Rest band: soft clouds sitting in the lower-middle of the frame.
    float bandMask = smoothstep(0.08, 0.32, uv.y) * (1.0 - smoothstep(0.38, 0.62, uv.y));
    float band = smoothstep(0.52, 0.78, n) * bandMask * uBand;

    // Coverage: threshold falls as coverage rises; fully opaque at 1.
    // Cleared areas thin the mist with wispy, noise-broken edges.
    // Wide soft sample of the (already blurred) mask, 7 taps, so clearings feather like real mist.
    float m = 0.0;
    if (uMaskOn > 0.0) {
      vec2 k = vec2(0.06 / uAspect, 0.06);
      m = texture2D(uMask, uv).r * 0.28;
      m += texture2D(uMask, uv + vec2(1.0, 0.0) * k).r * 0.12;
      m += texture2D(uMask, uv + vec2(-1.0, 0.0) * k).r * 0.12;
      m += texture2D(uMask, uv + vec2(0.5, 0.866) * k).r * 0.12;
      m += texture2D(uMask, uv + vec2(-0.5, 0.866) * k).r * 0.12;
      m += texture2D(uMask, uv + vec2(0.5, -0.866) * k).r * 0.12;
      m += texture2D(uMask, uv + vec2(-0.5, -0.866) * k).r * 0.12;
      m *= uMaskOn;
    }
    // Gated by m so untouched mist (and all of Chapter I) is exactly unchanged.
    float hole = m > 0.002 ? smoothstep(0.05, 0.95, m * 1.15 - (n - 0.5) * 1.8) * smoothstep(0.0, 0.12, m) : 0.0;
    float cov = uCoverage * (1.0 - hole);
    band *= 1.0 - hole;

    float t = mix(1.05, -0.2, cov);
    float cover = smoothstep(t, t + 0.28, n);
    cover = max(cover, smoothstep(0.82, 1.0, cov));

    float alpha = clamp(max(band, cover), 0.0, 1.0) * (1.0 - hole); // feathered, wispy clearing
    float light = clamp(0.55 + (n - a.a) * 2.2, 0.0, 1.0);
    vec3 col = mix(uShade, uLit, light);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * Shared film look (V0.5) for the WebGL path: two cheap full-screen passes
 * drawn after the clouds — a vignette (darken) and animated luminance grain.
 * No textures, no render targets. The CSS equivalent is used only by the
 * still-photo route.
 */
export const filmVertex = cloudVertex;
export const filmFragment = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform float uAspect;
  uniform float uMode; // 0 = vignette, 1 = grain
  uniform float uGrain;
  varying vec2 vUv;
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  void main() {
    if (uMode < 0.5) {
      vec2 q = (vUv - 0.5) * vec2(uAspect > 1.0 ? 1.0 : uAspect, uAspect > 1.0 ? 1.0 / uAspect : 1.0) * 1.9;
      float v = smoothstep(0.62, 1.25, length(q));
      gl_FragColor = vec4(0.03, 0.07, 0.055, v * 0.45);
    } else {
      float n = hash(floor(gl_FragCoord.xy) + floor(uTime * 24.0) * vec2(17.0, 59.0)) - 0.5;
      gl_FragColor = vec4(vec3(step(0.0, n)), abs(n) * uGrain);
    }
  }
`;
