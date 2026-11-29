import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./hooks.js";

/**
 * Spectral Clouds — soft, domain-warped clouds over a dark base, lit from one
 * side and tinted by a slowly drifting spectrum. One fullscreen WebGL shader,
 * rendered at reduced resolution (the clouds are soft anyway), paused when
 * offscreen, and replaced by a static CSS gradient if WebGL is unavailable.
 *
 *   <div className="relative"><SpectralClouds /> …content… </div>
 */
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_intensity;
uniform vec3 u_base;
uniform vec3 u_c0; uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_c3;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
vec3 spectrum(float t){
  float k = fract(t) * 4.0;
  vec3 c = mix(u_c0, u_c1, smoothstep(0.0, 1.0, k));
  c = mix(c, u_c2, smoothstep(1.0, 2.0, k));
  c = mix(c, u_c3, smoothstep(2.0, 3.0, k));
  return mix(c, u_c0, smoothstep(3.0, 4.0, k));
}
void main(){
  vec2 uv = gl_FragCoord.xy / u_res.y;
  float t = u_time;
  vec2 q = vec2(fbm(uv * 0.9 + vec2(0.0, t * 0.04)), fbm(uv * 0.9 + vec2(5.2, 1.3) - t * 0.03));
  vec2 r = vec2(fbm(uv * 0.8 + 1.4 * q + vec2(1.7, 9.2) + t * 0.045),
                fbm(uv * 0.8 + 1.4 * q + vec2(8.3, 2.8) - t * 0.04));
  vec2 w = uv * 0.85 + 1.5 * r;
  float d = fbm(w);
  float lit = fbm(w + vec2(-0.09, 0.13));
  float cloud = smoothstep(0.28, 0.95, d);
  float light = clamp((lit - d) * 3.2 + 0.5, 0.0, 1.0);
  vec3 tint = spectrum(d * 1.1 + r.x * 0.9 + t * 0.025);
  vec3 col = u_base;
  col = mix(col, tint * (0.5 + 0.8 * light), cloud * u_intensity);
  col += pow(light, 2.0) * cloud * 0.12;
  vec2 c = gl_FragCoord.xy / u_res - 0.5;
  col *= 1.0 - dot(c, c) * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;

const DEFAULT_COLORS = ["#3654FF", "#FF6B4A", "#C6FF4D", "#0FB8A5"];

const rgb = (hex) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};

export default function SpectralClouds({
  colors = DEFAULT_COLORS,
  base = "#14162B",
  speed = 1,
  intensity = 0.9,
  resolution = 0.5, // 0–1: share of device pixels actually rendered
  className = "",
}) {
  const canvasRef = useRef(null);
  const reduced = usePrefersReducedMotion();
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) {
      setFallback(true);
      return;
    }
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      setFallback(true);
      return;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U("u_res");
    const uTime = U("u_time");
    gl.uniform1f(U("u_intensity"), intensity);
    gl.uniform3fv(U("u_base"), rgb(base));
    colors.slice(0, 4).forEach((c, i) => gl.uniform3fv(U(`u_c${i}`), rgb(c)));

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * resolution;
      const w = Math.max(2, Math.floor(canvas.clientWidth * scale));
      const h = Math.max(2, Math.floor(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };

    let raf = 0;
    let visible = true;
    const t0 = performance.now();
    const draw = (now) => {
      raf = 0;
      resize();
      gl.uniform1f(uTime, reduced ? 12 : ((now - t0) / 1000) * speed + 12);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (visible && !reduced) raf = requestAnimationFrame(draw);
    };
    const ro = new ResizeObserver(() => {
      if (!raf) raf = requestAnimationFrame(draw);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(draw);
    });
    io.observe(canvas);
    raf = requestAnimationFrame(draw);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors.join(), base, speed, intensity, resolution, reduced]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${className}`}
        style={{
          background: `radial-gradient(60% 70% at 20% 30%, ${colors[0]}88, transparent 70%),
                       radial-gradient(50% 60% at 80% 20%, ${colors[1]}66, transparent 70%),
                       radial-gradient(60% 60% at 60% 90%, ${colors[3]}66, transparent 70%), ${base}`,
        }}
      />
    );
  }
  return <canvas ref={canvasRef} aria-hidden="true" className={`absolute inset-0 h-full w-full ${className}`} />;
}
