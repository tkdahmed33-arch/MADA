"use client";

import { useEffect, useRef } from "react";
import { Renderer, Program, Mesh, Triangle } from "ogl";

const VERTEX = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;
  uniform float uDark;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 st = (uv - 0.5) * vec2(aspect, 1.0);
    vec2 mouse = (uMouse - 0.5) * vec2(aspect, 1.0);

    float dist = length(st - mouse);
    float ripple = exp(-dist * 3.2) * 0.14;

    float t = uTime * 0.14;
    vec2 q = vec2(fbm(st * 1.45 + vec2(t, t * 0.6)), fbm(st * 1.45 + vec2(-t * 0.4, t * 0.8)));
    float f = fbm(st * 1.65 + q * 1.4 + ripple);

    float fShift = fbm(st * 1.65 + q * 1.42 + vec2(0.015, -0.01) + ripple);
    float crest = smoothstep(0.42, 0.86, f);
    float spec = clamp((f - fShift) * 4.5, -0.25, 0.35);

    // Light Atelier Stone & Terracotta Silk (sRGB calibrated)
    vec3 lightBase = vec3(0.953, 0.945, 0.925);
    vec3 lightFold = vec3(0.902, 0.886, 0.855);
    vec3 lightCopper = vec3(0.76, 0.43, 0.30);
    vec3 lightCol = mix(lightBase, lightFold, crest);
    lightCol = mix(lightCol, lightCopper, max(0.0, spec) * 0.20);

    // Dark Nocturne Obsidian & Burnished Copper Silk (deep sRGB calibrated)
    vec3 darkBase = vec3(0.043, 0.046, 0.056);
    vec3 darkFold = vec3(0.082, 0.088, 0.108);
    vec3 darkCopper = vec3(0.55, 0.25, 0.16);
    vec3 darkCol = mix(darkBase, darkFold, crest);
    darkCol = mix(darkCol, darkCopper, max(0.0, spec) * 0.22);

    vec3 col = mix(lightCol, darkCol, uDark);

    float vig = 1.0 - smoothstep(0.45, 1.35, length(st));
    col *= mix(0.95, 1.02, vig);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function WebGLSilkCanvas({
  theme,
  className = "",
}: {
  theme: "light" | "dark";
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: Renderer | null = null;
    let rafId = 0;
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    try {
      renderer = new Renderer({
        alpha: false,
        dpr: Math.min(window.devicePixelRatio || 1, 1.75),
        antialias: false,
      });
    } catch {
      return;
    }

    const gl = renderer.gl;
    gl.canvas.style.width = "100%";
    gl.canvas.style.height = "100%";
    gl.canvas.style.display = "block";
    container.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [container.clientWidth, container.clientHeight] },
        uMouse: { value: [0.5, 0.5] },
        uDark: { value: themeRef.current === "dark" ? 1 : 0 },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });

    const resize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      program.uniforms.uResolution.value = [w, h];
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.tx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      mouse.ty = 1 - (e.clientY - rect.top) / Math.max(rect.height, 1);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    resize();

    let darkVal = themeRef.current === "dark" ? 1 : 0;
    const start = performance.now();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      const targetDark = themeRef.current === "dark" ? 1 : 0;
      darkVal += (targetDark - darkVal) * 0.25;

      program.uniforms.uTime.value = (now - start) * 0.001;
      program.uniforms.uMouse.value = [mouse.x, mouse.y];
      program.uniforms.uDark.value = darkVal;
      renderer?.render({ scene: mesh });
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      if (gl.canvas.parentNode === container) {
        container.removeChild(gl.canvas);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 ${className}`}
    />
  );
}
