import React, { useEffect, useRef } from "react";

interface AudioVisualizerProps {
  isPlaying: boolean;
  color?: string;
}

export default function AudioVisualizer({ isPlaying, color = "#6366f1" }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const phaseRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set high-dpi crisp canvas sizing
    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    const render = () => {
      const width = canvas.width / window.devicePixelRatio;
      const height = canvas.height / window.devicePixelRatio;
      
      ctx.clearRect(0, 0, width, height);

      // Phase changes faster when playing, crawls slowly when paused to keep it alive
      phaseRef.current += isPlaying ? 0.08 : 0.02;

      // Draw 3 layers of smooth glowing sine waves
      const waves = [
        { amplitude: isPlaying ? 24 : 3, wavelength: 120, speed: 1.0, opacity: 0.15, strokeColor: color },
        { amplitude: isPlaying ? 16 : 2, wavelength: 80, speed: -0.8, opacity: 0.3, strokeColor: "#2dd4bf" }, // Teal layer
        { amplitude: isPlaying ? 32 : 4, wavelength: 160, speed: 1.2, opacity: 0.6, strokeColor: "#818cf8" }  // Indio layer
      ];

      waves.forEach((wave) => {
        ctx.beginPath();
        ctx.strokeStyle = wave.strokeColor;
        ctx.globalAlpha = wave.opacity;
        ctx.lineWidth = isPlaying ? 2.5 : 1.5;
        ctx.shadowBlur = isPlaying ? 10 : 0;
        ctx.shadowColor = wave.strokeColor;

        const centerY = height / 2;

        for (let x = 0; x < width; x++) {
          // Flatten the wave at both screen margins so it blends perfectly
          const edgeFilter = Math.sin((x / width) * Math.PI);
          const y = centerY + Math.sin((x / wave.wavelength) + phaseRef.current * wave.speed) * wave.amplitude * edgeFilter;
          
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      });

      // Draw middle baseline point dots when paused or standard glowing dot lines
      if (!isPlaying) {
        ctx.beginPath();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.2;
        ctx.strokeStyle = "#4b5563";
        ctx.setLineDash([4, 4]);
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      resizeObserver.disconnect();
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, color]);

  return (
    <div className="relative w-full h-16 bg-slate-950/40 rounded-xl border border-slate-800/60 overflow-hidden flex items-center justify-center">
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute top-2 right-3 pointer-events-none flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-teal-400 animate-pulse' : 'bg-slate-500'}`} />
        <span className="font-mono text-[9px] tracking-wider text-slate-400 uppercase select-none">
          {isPlaying ? 'Voice Feed Live' : 'Voice Pipeline Idle'}
        </span>
      </div>
    </div>
  );
}
