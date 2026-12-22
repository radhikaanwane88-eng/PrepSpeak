"use client";

import React from "react";
import { motion } from "framer-motion";

export interface RadarSeries {
  label: string;
  color: string;
  scores: Record<string, number>;
}

export function SkillRadar({
  skills,
  series,
  size = 280,
}: {
  skills: string[];
  series: RadarSeries[];
  size?: number;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const count = Math.max(3, skills.length);

  const point = (index: number, value0to10: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const dist = (Math.max(0, Math.min(10, value0to10)) / 10) * r;
    return { x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist };
  };

  const polygonPath = (scores: Record<string, number>) =>
    skills
      .map((s, i) => {
        const p = point(i, scores[s] ?? 0);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label="Per-skill rubric score radar chart"
        className="overflow-visible"
      >
        {[2.5, 5, 7.5, 10].map((lvl) => (
          <polygon
            key={lvl}
            points={skills
              .map((_, i) => {
                const p = point(i, lvl);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(" ")}
            fill="none"
            stroke="var(--border)"
            strokeWidth="1"
          />
        ))}
        {skills.map((skill, i) => {
          const outer = point(i, 10);
          const lbl = point(i, 12.2);
          return (
            <g key={skill}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="var(--border)" strokeWidth="1" />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[var(--fg-muted)] text-[10px] font-medium"
              >
                {skill.split(" ")[0]}
              </text>
            </g>
          );
        })}
        {series.map((s) => (
          <motion.polygon
            key={s.label}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
            points={polygonPath(s.scores)}
            fill={s.color}
            fillOpacity={0.22}
            stroke={s.color}
            strokeWidth="2"
          />
        ))}
      </svg>
      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
