"use client";

import React, { useEffect, useRef } from "react";

/**
 * Interactive 3D depth-projected particle constellation background.
 * Smooth mouse parallax, 60fps Canvas, automatically pauses for prefers-reduced-motion.
 */
export function ParticleField3D({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = (canvas.width = canvas.offsetWidth || window.innerWidth);
    let height = (canvas.height = canvas.offsetHeight || 680);

    const particles = Array.from({ length: 68 }).map(() => ({
      x: (Math.random() - 0.5) * 1400,
      y: (Math.random() - 0.5) * 800,
      z: Math.random() * 900 + 100,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      hue: Math.random() > 0.5 ? "#2dd4bf" : "#818cf8",
    }));

    let mx = 0;
    let my = 0;
    const onMove = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 90;
      my = (e.clientY / window.innerHeight - 0.5) * 60;
    };
    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || window.innerWidth;
      height = canvas.height = canvas.offsetHeight || 680;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("resize", onResize);

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      const projected: Array<{ sx: number; sy: number; s: number; hue: string; a: number }> = [];

      for (const p of particles) {
        if (!reduced) {
          p.x += p.vx;
          p.y += p.vy;
          p.z -= 0.7;
          if (p.z < 80) {
            p.z = 980;
            p.x = (Math.random() - 0.5) * 1400;
            p.y = (Math.random() - 0.5) * 800;
          }
        }
        const scale = 420 / p.z;
        const sx = cx + (p.x - mx) * scale;
        const sy = cy + (p.y - my) * scale;
        const alpha = Math.max(0.08, Math.min(0.65, 1 - p.z / 1050));
        projected.push({ sx, sy, s: Math.max(0.8, 2.3 * scale), hue: p.hue, a: alpha });
      }

      // Connect nearby nodes
      ctx.lineWidth = 0.6;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (dist < 115) {
            ctx.strokeStyle = a.hue;
            ctx.globalAlpha = (1 - dist / 115) * 0.14;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      for (const p of projected) {
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.hue;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reduced) raf = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full opacity-75 ${className}`}
    />
  );
}
