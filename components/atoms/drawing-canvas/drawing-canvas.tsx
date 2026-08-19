"use client";

import { useEffect, useRef } from "react";

type Point = { x: number; y: number };
type Stroke = { points: Point[]; finishedAt: number | null };

const FADE_DURATION_MS = 4000;
const STROKE_ALPHA = 0.45;

export function DrawingCanvas(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const activeCanvas = canvas;

    function resize() {
      activeCanvas.width = window.innerWidth;
      activeCanvas.height = window.innerHeight;
    }

    function getPosition(event: MouseEvent): Point {
      return { x: event.clientX, y: event.clientY };
    }

    function render() {
      const ctx = activeCanvas.getContext("2d");
      if (!ctx) return;

      const strokeColor =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--primary")
          .trim() || "#363C83";

      ctx.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
      const now = performance.now();
      strokes.current = strokes.current.filter((stroke) => {
        if (stroke.finishedAt === null) return true;
        return now - stroke.finishedAt < FADE_DURATION_MS;
      });

      strokes.current.forEach((stroke) => {
        if (stroke.points.length < 2) return;

        const age = stroke.finishedAt === null ? 0 : now - stroke.finishedAt;
        const alpha =
          stroke.finishedAt === null
            ? STROKE_ALPHA
            : Math.max(0, STROKE_ALPHA * (1 - age / FADE_DURATION_MS));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

        for (let i = 1; i < stroke.points.length; i += 1) {
          const previous = stroke.points[i - 1];
          const current = stroke.points[i];
          ctx.quadraticCurveTo(
            previous.x,
            previous.y,
            (previous.x + current.x) / 2,
            (previous.y + current.y) / 2,
          );
        }

        ctx.stroke();
        ctx.restore();
      });

      rafId.current = requestAnimationFrame(render);
    }

    function handleDown(event: MouseEvent) {
      const point = getPosition(event);

      drawing.current = true;
      strokes.current.push({ points: [point], finishedAt: null });
    }

    function handleMove(event: MouseEvent) {
      if (!drawing.current) return;
      const point = getPosition(event);
      const current = strokes.current[strokes.current.length - 1];

      if (current) current.points.push(point);
    }

    function handleUp() {
      drawing.current = false;
      const current = strokes.current[strokes.current.length - 1];
      if (current && current.finishedAt === null) {
        current.finishedAt = performance.now();
      }
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousedown", handleDown);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    rafId.current = requestAnimationFrame(render);

    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousedown", handleDown);
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[999]"
    />
  );
}
