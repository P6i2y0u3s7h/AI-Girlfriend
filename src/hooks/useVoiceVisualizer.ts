import { useEffect, useRef, useState } from 'react';

interface UseVoiceVisualizerResult {
  levels: number[];
  error: string | null;
}

/**
 * Uses the Web Audio API (AnalyserNode) to produce real-time normalized
 * audio levels from the active microphone MediaStream.
 */
export function useVoiceVisualizer(
  stream: MediaStream | null,
  active: boolean,
  barCount = 16
): UseVoiceVisualizerResult {
  const [levels, setLevels] = useState<number[]>(() => Array(barCount).fill(0.12));
  const [error, setError] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!stream || !active) {
      setLevels(Array(barCount).fill(0.12));
      return;
    }

    let audioCtx: AudioContext | null = null;

    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioContextCtor) {
        setError('Web Audio API is unavailable in this browser.');
        return;
      }

      audioCtx = new AudioContextCtor();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setError(null);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const next: number[] = [];
        const step = Math.max(1, Math.floor(data.length / barCount));

        for (let i = 0; i < barCount; i++) {
          let sum = 0;
          for (let j = 0; j < step; j++) {
            sum += data[i * step + j] ?? 0;
          }
          const avg = sum / step / 255;
          next.push(Math.max(0.12, Math.min(1, avg * 1.45)));
        }

        setLevels(next);
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to initialize audio waveform.'
      );
    }

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close();
      }
    };
  }, [stream, active, barCount]);

  return { levels, error };
}
