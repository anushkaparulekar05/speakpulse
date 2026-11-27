import { useEffect, useRef } from "react";

interface WaveformCanvasProps {
  isActive: boolean;
  mode: "idle" | "mic" | "sim";
  analyser: AnalyserNode | null;
}

export function WaveformCanvas({ isActive, mode, analyser }: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId = 0;
    let phase = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barCount = 44;
      const gap = 4;
      const barWidth = (width - gap * (barCount - 1)) / barCount;

      if (mode === "mic" && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
      }

      phase += isActive ? 0.14 : 0.03;

      for (let i = 0; i < barCount; i++) {
        let ratio = 0.08;
        if (mode === "mic" && freqData) {
          const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * (freqData.length * 0.6)));
          ratio = Math.max(0.08, freqData[bin] / 255);
        } else if (mode === "sim" && isActive) {
          const wave1 = Math.sin(phase * 1.4 + i * 0.42);
          const wave2 = Math.cos(phase * 0.9 - i * 0.25);
          ratio = Math.max(0.12, 0.42 + 0.36 * wave1 * wave2);
        } else {
          ratio = 0.08 + 0.04 * Math.sin(phase + i * 0.3);
        }

        const barHeight = Math.max(4, ratio * (height - 12));
        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
        if (isActive) {
          gradient.addColorStop(0, "#38bdf8");
          gradient.addColorStop(0.5, "#818cf8");
          gradient.addColorStop(1, "#34d399");
        } else {
          gradient.addColorStop(0, "#334155");
          gradient.addColorStop(1, "#1e293b");
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 3);
        ctx.fill();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [isActive, mode, analyser]);

  return (
    <canvas
      ref={canvasRef}
      width={560}
      height={76}
      className="waveform-canvas"
      aria-label="Live voice waveform meter"
    />
  );
}
