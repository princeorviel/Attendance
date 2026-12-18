import React, { useEffect, useRef, useState } from 'react';
import { PenTool, RotateCcw } from 'lucide-react';

interface PodSignaturePadProps {
  value: string;
  onChange: (nextDataUrl: string) => void;
  isDark?: boolean;
  hint?: string;
  savedLabel?: string;
}

export const PodSignaturePad: React.FC<PodSignaturePadProps> = ({
  value,
  onChange,
  isDark = false,
  hint = 'Receiver ko mobile screen par ungli se sign karne bolein',
  savedLabel = 'Receiver Digital Signature Saved',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [editingPad, setEditingPad] = useState(!value);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    if (!value) {
      setEditingPad(true);
    }
  }, [value]);

  const initWhiteCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    hasStrokeRef.current = false;
    setHasDrawn(false);
  };

  useEffect(() => {
    if (editingPad) {
      initWhiteCanvas();
    }
  }, [editingPad]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    drawingRef.current = true;
    hasStrokeRef.current = true;
    setHasDrawn(true);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.01, pt.y + 0.01);
    ctx.stroke();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) return;

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > 50000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    }
    onChange(dataUrl);
  };

  const handleClear = () => {
    initWhiteCanvas();
    onChange('');
    setEditingPad(true);
  };

  if (value && !editingPad) {
    return (
      <div
        className={`rounded-lg border p-2.5 space-y-2 ${
          isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
            <PenTool className="w-3 h-3" />
            <span>{savedLabel}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange('');
              setEditingPad(true);
            }}
            className="text-[11px] font-bold text-[#e6680c] hover:underline inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Re-Sign</span>
          </button>
        </div>
        <div className="bg-white rounded border border-slate-200 p-1.5 flex items-center justify-center">
          <img
            src={value}
            alt="Receiver digital signature"
            className="max-h-28 w-auto object-contain"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
          {hint}
        </span>
        {(hasDrawn || value) && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear Sign</span>
          </button>
        )}
      </div>
      <div className="relative rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          width={640}
          height={220}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-36 sm:h-40 block cursor-crosshair touch-none"
        />
        {!hasDrawn && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-slate-400">
            <PenTool className="w-5 h-5 opacity-60" />
            <span className="text-xs font-bold">Sign Here (Touch / Mouse)</span>
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 left-4 right-4 border-b border-slate-200" />
      </div>
    </div>
  );
};
