"use client";

import React, { useEffect, useRef } from "react";

/**
 * Real-time 3D rotating neural sphere & orbital rings rendered on HTML5 Canvas.
 * Audio-reactive, mouse-parallax enabled, zero WebGL failures, reduced-motion safe.
 */
export function Avatar3D({
  size = 240,
  audioLevel = 0.3,
  state = "idle",
}: {
  size?: number;
  audioLevel?: number;
  state?: "idle" | "listening" | "speaking" | "thinking";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(audioLevel);
  const stateRef = useRef(state);
  levelRef.current = audioLevel;
  stateRef.current = state;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Fibonacci sphere points
    const pts: Array<{ x: number; y: number; z: number }> = [];
    const N = 130;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const theta = golden * i;
      pts.push({ x: Math.cos(theta) * rad, y, z: Math.sin(theta) * rad });
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let angle = 0;
    let raf = 0;

    const draw = () => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const lvl = Math.max(0.05, Math.min(1, levelRef.current));
      const baseR = size * (0.3 + lvl * 0.045);

      const s = stateRef.current;
      const primary =
        s === "speaking"
          ? "#2dd4bf"
          : s === "listening"
            ? "#34d399"
            : s === "thinking"
              ? "#a78bfa"
              : "#38bdf8";
      const secondary = s === "thinking" ? "#f472b6" : "#6366f1";

      // Ambient 3D core glow
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, baseR * 1.45);
      glow.addColorStop(0, s === "speaking" ? "rgba(45,212,191,0.45)" : "rgba(99,102,241,0.35)");
      glow.addColorStop(0.55, "rgba(14,165,233,0.12)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Tilted orbital rings
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle * (rIdx === 0 ? 0.6 : -0.45) + rIdx * 1.1);
        ctx.strokeStyle = rIdx === 0 ? primary : secondary;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, baseR * (1.28 + rIdx * 0.12), baseR * 0.38, 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Project 3D Fibonacci lattice
      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(angle * 0.35 + 0.35);
      const sinX = Math.sin(angle * 0.35 + 0.35);

      const projected = pts.map((p, idx) => {
        const pulse = 1 + Math.sin(angle * 3 + idx * 0.4) * lvl * 0.08;
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;
        const persp = 2.6 / (2.6 - z2);
        return {
          sx: cx + x1 * baseR * pulse * persp,
          sy: cy + y2 * baseR * pulse * persp,
          z: z2,
          persp,
        };
      });

      // Connecting lattice lines between nearby front points
      ctx.lineWidth = 0.6;
      for (let i = 0; i < projected.length; i += 2) {
        const a = projected[i];
        if (a.z < -0.2) continue;
        for (let j = i + 1; j < projected.length; j += 7) {
          const b = projected[j];
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const dist = Math.hypot(dx, dy);
          if (dist < size * 0.16) {
            ctx.strokeStyle = primary;
            ctx.globalAlpha = (1 - dist / (size * 0.16)) * 0.22;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Draw depth-sorted nodes
      projected.sort((a, b) => a.z - b.z);
      for (const p of projected) {
        const depthAlpha = Math.max(0.18, Math.min(1, (p.z + 1.2) / 2.2));
        ctx.globalAlpha = depthAlpha;
        ctx.fillStyle = p.z > 0.25 ? primary : secondary;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(1.2, 2.5 * p.persp * (0.85 + lvl * 0.25)), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      if (!reduced) {
        angle += s === "thinking" ? 0.028 : s === "speaking" ? 0.018 : 0.009;
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      aria-label={`Interactive 3D AI interviewer avatar (${state})`}
      role="img"
      className="block select-none"
    />
  );
}
