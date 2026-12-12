import {useRef, useEffect} from "react";
import type {AgentStatus} from "@/hooks/voiceAgentTypes";

export const Waveform = ({ status, compact, levelRef }: { status: AgentStatus; compact: boolean; levelRef?: { current: number } }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const energyRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const accent = "#2dd4ff";
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w && h) {
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const mid = h / 2;
        const cx = w / 2;
        const t = motionPreference.matches || status === "idle" ? 0 : performance.now() / 1000;
        const s = status;
        let energy: number;
        const liveLevel = levelRef?.current ?? 0;
        // While listening, the wave follows the actual mic input; other states animate.
        if (s === "listening") energy = 0.16 + Math.min(1, liveLevel * 6.5);
        else if (s === "speaking") energy = 0.38 + 0.2 * Math.abs(Math.sin(t * 3.4));
        else if (s === "thinking" || s === "acting") energy = 0.24 + 0.14 * Math.sin(t * 5);
        else energy = 0.68;
        energyRef.current = energyRef.current == null ? energy : energyRef.current + (energy - energyRef.current) * 0.2;
        const e = energyRef.current;
        const gap = compact ? 48 : 56;
        const drawWave = (freqScale: number, phase: number, ampScale: number, width: number, color: string, blur: number) => {
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.shadowColor = accent;
          ctx.shadowBlur = blur;
          for (const dir of [1, -1]) {
            ctx.beginPath();
            let started = false;
            for (let d = gap; d <= w / 2; d += 2) {
              const x = cx + dir * d;
              const edge = Math.max(0, 1 - (d - gap) / Math.max(1, w / 2 - gap));
              const ramp = Math.min(1, (d - gap) / 26);
              const amp = h * 0.36 * e * ampScale * edge * ramp;
              const wv = Math.sin(d * freqScale - t * 5 + phase) * 0.62 + Math.sin(d * freqScale * 2.1 + t * 7 + phase) * 0.38;
              const y = mid + wv * amp;
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        };
        drawWave(0.05, 0, 1, 2.8, accent, 16);
        drawWave(0.05, 0, 1, 1.3, "rgba(200,247,255,.92)", 0);
        ctx.globalAlpha = 0.4;
        drawWave(0.083, 1.4, 0.6, 1.4, accent, 8);
        ctx.globalAlpha = 1;
      }
      if (!motionPreference.matches && status !== "idle") raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const redraw = () => { cancelAnimationFrame(raf); draw(); };
    motionPreference.addEventListener("change", redraw);
    window.addEventListener("resize", redraw);
    return () => {
      cancelAnimationFrame(raf);
      motionPreference.removeEventListener("change", redraw);
      window.removeEventListener("resize", redraw);
    };
  }, [levelRef, status, compact]);

  return <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: compact ? 0.7 : 1 }} aria-hidden="true" />;
};
