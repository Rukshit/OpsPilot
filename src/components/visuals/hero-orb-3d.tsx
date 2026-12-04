"use client";

import { useEffect, useRef, useState } from "react";

interface OrbPoint {
  x: number;
  y: number;
  z: number;
  ring?: boolean;
  pulseOffset: number;
}

function buildSphereLattice(): OrbPoint[] {
  const points: OrbPoint[] = [];
  const latBands = 10;
  const lonCount = 18;
  for (let i = 1; i < latBands; i++) {
    const phi = (Math.PI * i) / latBands;
    for (let j = 0; j < lonCount; j++) {
      const theta = (2 * Math.PI * j) / lonCount;
      points.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        pulseOffset: i * 0.4 + j * 0.25,
      });
    }
  }
  // Orbiting financial network nodes
  for (let k = 0; k < 14; k++) {
    const angle = (2 * Math.PI * k) / 14;
    points.push({
      x: 1.32 * Math.cos(angle),
      y: 0.28 * Math.sin(angle * 2),
      z: 1.32 * Math.sin(angle),
      ring: true,
      pulseOffset: k * 0.6,
    });
  }
  return points;
}

const LATTICE = buildSphereLattice();

/**
 * Lightweight procedural 3D metallic blue orb & orbiting payment lattice.
 * Pauses offscreen, respects prefers-reduced-motion, and degrades cleanly to a CSS sphere.
 */
export function HeroOrb3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, x: 0, y: 0 });
  const [canvasFailed, setCanvasFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      queueMicrotask(() => setCanvasFailed(true));
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let visible = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.max(240, Math.min(rect.width, 420));
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    let rafId = 0;
    let angleY = 0.4;

    const drawFrame = (timeMs: number) => {
      const w = parseFloat(canvas.style.width) || 340;
      const h = parseFloat(canvas.style.height) || 340;
      const cx = w / 2;
      const cy = h / 2;
      const radius = w * 0.29;

      ctx.clearRect(0, 0, w, h);

      // Smooth pointer damping
      pointerRef.current.x +=
        (pointerRef.current.targetX - pointerRef.current.x) * 0.06;
      pointerRef.current.y +=
        (pointerRef.current.targetY - pointerRef.current.y) * 0.06;

      if (!reducedMotion) {
        angleY += 0.0045;
      }

      const rotY = angleY + pointerRef.current.x * 0.65;
      const rotX = 0.24 + pointerRef.current.y * 0.45;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      // Metallic blue core sphere with specular lighting
      const coreGrad = ctx.createRadialGradient(
        cx - radius * 0.34,
        cy - radius * 0.36,
        radius * 0.08,
        cx,
        cy,
        radius * 1.05
      );
      coreGrad.addColorStop(0, "rgba(101, 183, 255, 0.52)");
      coreGrad.addColorStop(0.45, "rgba(57, 133, 255, 0.22)");
      coreGrad.addColorStop(0.82, "rgba(16, 23, 37, 0.86)");
      coreGrad.addColorStop(1, "rgba(8, 11, 18, 0.0)");

      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.04, 0, Math.PI * 2);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      // Subtle outer orbital ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22 + pointerRef.current.x * 0.12);
      ctx.scale(1, 0.34);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.38, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(101, 183, 255, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Project & depth-sort 3D lattice nodes
      const projected = LATTICE.map((pt) => {
        const x1 = pt.x * cosY - pt.z * sinY;
        const z1 = pt.x * sinY + pt.z * cosY;
        const y2 = pt.y * cosX - z1 * sinX;
        const z2 = pt.y * sinX + z1 * cosX;

        const perspective = 2.6 / (2.6 - z2 * 0.85);
        return {
          sx: cx + x1 * radius * perspective,
          sy: cy + y2 * radius * perspective,
          z: z2,
          scale: perspective,
          ring: pt.ring,
          pulseOffset: pt.pulseOffset,
        };
      }).sort((a, b) => a.z - b.z);

      const tSec = timeMs * 0.002;
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i];
        const depthAlpha = Math.max(0.12, Math.min(0.95, (p.z + 1.35) / 2.5));

        if (p.ring && i > 0) {
          const prev = projected[i - 1];
          if (prev.ring) {
            ctx.beginPath();
            ctx.moveTo(prev.sx, prev.sy);
            ctx.lineTo(p.sx, p.sy);
            ctx.strokeStyle = `rgba(101, 183, 255, ${depthAlpha * 0.26})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        const pulse = reducedMotion
          ? 0
          : Math.sin(tSec + p.pulseOffset) * 0.45;
        const dotRadius = (p.ring ? 2.4 : 1.5) * p.scale + pulse * 0.35;

        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(0.9, dotRadius), 0, Math.PI * 2);
        ctx.fillStyle = p.ring
          ? `rgba(101, 183, 255, ${depthAlpha})`
          : `rgba(162, 209, 255, ${depthAlpha * 0.82})`;
        ctx.fill();
      }
    };

    if (reducedMotion) {
      drawFrame(0);
    } else {
      const tick = (now: number) => {
        if (visible) {
          drawFrame(now);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current.targetX = (e.clientX - rect.left) / rect.width - 0.5;
        pointerRef.current.targetY = (e.clientY - rect.top) / rect.height - 0.5;
      }}
      onMouseLeave={() => {
        pointerRef.current.targetX = 0;
        pointerRef.current.targetY = 0;
      }}
      className="relative flex items-center justify-center py-2 select-none"
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute h-64 w-64 rounded-full bg-[#3985FF]/15 blur-3xl" />
      {canvasFailed ? (
        <div className="h-56 w-56 rounded-full border border-[#65B7FF]/30 bg-radial from-[#65B7FF]/35 via-[#3985FF]/15 to-[#101725] shadow-2xl" />
      ) : (
        <canvas ref={canvasRef} className="relative z-10 block" />
      )}
    </div>
  );
}
