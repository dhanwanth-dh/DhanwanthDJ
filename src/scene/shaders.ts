export const tileVertex = /* glsl */ `
precision highp float;
precision highp int;

in vec3 position;
in vec2 uv;
in vec4 aHome;    // portrait x, y (image height = 1), tile width, brightness
in vec4 aField;   // place in the flight: x, y, z, card width
in vec4 aInfo;    // thumbnail layer, card aspect, thumbnail brightness, kind (0 tile, 1 stray, 2 work)
in vec3 aRand;
in vec4 aNet;     // place in the neural network at the end: x, y, z, tile width
in vec2 aSignal;  // where the tile sits along its connection, and when that connection fires
in float aShow;   // 0 while a sharper copy of this card is on screen

uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform float uTime, uMorph, uIntro, uScale, uCut, uRatio;
uniform vec3 uCenter;
uniform vec2 uTilt;
uniform float uEnd, uTurn;
uniform vec3 uNet;
uniform float uSpan;
uniform vec3 uPointer;

out vec2 vUv;
flat out float vLayer;
out float vDepth;
out float vMorph;
out float vLum;
out float vThumbLum;
out float vAspect;
out float vPart;
out float vNet;
out float vSignal;

void main() {
  vUv = uv;
  vLayer = aInfo.x;
  vThumbLum = aInfo.z;
  float kind = aInfo.w;

  // every tile leaves in its own time
  float m = smoothstep(aRand.x * 0.4, aRand.x * 0.4 + 0.6, uMorph);
  float k = smoothstep(aRand.y * 0.35, aRand.y * 0.35 + 0.65, uIntro);

  vec3 home = vec3(aHome.xy * uScale, (aHome.w - 0.4) * 0.05 * uScale);
  home.xy *= 1.0 + 0.002 * sin(uTime * 0.9 + aRand.z * 6.283);
  // the tiles near the pointer step aside
  vec2 away = home.xy - uPointer.xy;
  float push = uPointer.z * exp(-dot(away, away) / 1.1);
  home += vec3(away * 0.38, 0.9) * push;
  // a slight turn towards the pointer
  home.z += home.x * uTilt.x + home.y * uTilt.y;
  home += uCenter;
  vec3 scatter = home + normalize(aRand - 0.5) * vec3(26.0, 18.0, 16.0) * (0.35 + aRand.z);
  home = mix(scatter, home, k);

  vec3 field = aField.xyz;
  if (kind > 0.5 && kind < 1.5) { m = 1.0; field.y += sin(uTime * 0.2 + aRand.x * 40.0) * 0.12; }

  vec3 p = mix(home, field, m);
  p.xy += (aRand.yz - 0.5) * 9.0 * sin(m * 3.14159);

  float w = mix(aHome.z * uScale * (0.4 + 0.6 * k), aField.w, m);
  if (kind > 0.5 && kind < 1.5) w *= uIntro;

  // after the last work the tiles regroup into a neural network
  float n = kind < 0.5 ? smoothstep(aRand.z * 0.35, aRand.z * 0.35 + 0.65, uEnd) : 0.0;
  float along = fract(aSignal.x * 0.5 - uTime * 0.16 + aSignal.y);
  vSignal = n * (aSignal.x < 0.0 ? 0.0 : exp(-pow((along - 0.5) * 9.0, 2.0)));
  if (n > 0.0) {
    vec3 q = aNet.xyz;
    float a = uTurn;
    q = vec3(q.x * cos(a) + q.z * sin(a), q.y + 0.08 * sin(uTime * 0.7 + aSignal.y * 30.0), q.z * cos(a) - q.x * sin(a));
    p = mix(p, uNet + q, n);
    w = mix(w, aNet.w * (1.0 + vSignal * 0.9), n);
  }
  vNet = n;
  float aspect = mix(1.0 / uRatio, aInfo.y, m * (1.0 - n));
  float depth = -(viewMatrix * vec4(p, 1.0)).z;
  // cards between the camera and the open work get out of the way
  if (m > 0.5 && depth < uCut) w = 0.0;
  w *= aShow;

  vec4 mv = viewMatrix * vec4(p + vec3(position.x * w, position.y * w / aspect, 0.0), 1.0);
  vDepth = -mv.z;
  vPart = w / (uSpan * max(vDepth, 0.1)); // share of the window's width
  vMorph = m;
  vLum = aHome.w;
  vAspect = aspect;
  gl_Position = projectionMatrix * mv;
}
`;

const common = /* glsl */ `
precision highp float;
precision highp int;
const vec3 BG = vec3(0.039, 0.039, 0.043);

float corner(vec2 uv, float aspect, float r) {
  vec2 q = abs(uv - 0.5) * vec2(aspect, 1.0) - vec2(aspect, 1.0) * 0.5 + r;
  return length(max(q, 0.0)) - r;
}
float dither(vec2 c) {
  return fract(52.9829189 * fract(dot(floor(c), vec2(0.06711056, 0.00583715))));
}
`;

export const tileFragment = /* glsl */ `
${common}
precision highp sampler2DArray;
uniform sampler2DArray uThumbs;
uniform float uDim;
uniform vec2 uLeave;
in float vPart, vNet, vSignal;
in vec2 vUv;
flat in float vLayer;
in float vDepth, vMorph, vLum, vThumbLum, vAspect;
out vec4 color;

void main() {
  if (vDepth < 0.2) discard;
  float r = 0.055 * vMorph;
  if (r > 0.004 && corner(vUv, vAspect, r) > 0.0) discard;
  if (vMorph > 0.5 && dither(gl_FragCoord.xy) > 1.0 - smoothstep(uLeave.x, uLeave.y, vPart)) discard;

  // far cards are out of focus
  float bias = vMorph * clamp((vDepth - 32.0) * 0.035, 0.0, 2.2);
  vec3 tex = texture(uThumbs, vec3(vUv.x, 1.0 - vUv.y, vLayer), bias).rgb;

  // in the portrait a tile keeps its own picture and colours, but takes the brightness of the photo
  float target = mix(0.24 + 0.74 * vLum, 0.42 + 0.58 * vSignal, vNet);
  vec3 lit = tex * clamp(target / (vThumbLum + 0.05), 0.6, 4.0);
  float g = dot(lit, vec3(0.299, 0.587, 0.114));
  lit = mix(vec3(g), lit, 1.75);
  lit = mix(lit, vec3(target), 0.1);

  float fade = 1.0 - smoothstep(55.0, 175.0, vDepth);
  vec3 c = mix(lit, mix(BG, tex, fade), vMorph * (1.0 - vNet));
  c = mix(c, BG, uDim * mix(0.25, 0.45, vMorph));
  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

export const cardVertex = /* glsl */ `
precision highp float;
in vec3 position;
in vec2 uv;
uniform mat4 projectionMatrix, modelViewMatrix;
out vec2 vUv;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const cardFragment = /* glsl */ `
${common}
uniform sampler2D uMap;
uniform float uAspect, uDim, uGone;
in vec2 vUv;
out vec4 color;
void main() {
  float d = corner(vUv, uAspect, 0.055);
  float cover = 1.0 - smoothstep(-fwidth(d), 0.0, d);
  if (cover < 0.01) discard;
  if (dither(gl_FragCoord.xy) > 1.0 - uGone) discard;
  vec3 c = mix(texture(uMap, vUv).rgb, BG, uDim * 0.45);
  color = vec4(mix(BG, c, cover), 1.0);
}
`;
