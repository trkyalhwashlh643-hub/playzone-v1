import React, { useEffect, useRef, useState } from 'react';
import { Eraser, SkipForward, Undo2 } from 'lucide-react';
import type { DrawGuessState, DrawStroke, Language, RoomParticipant } from '../../../shared/types';
import { playTone } from '../../lib/sound';

interface DrawGuessGameProps {
  lang: Language;
  state: DrawGuessState;
  participants: RoomParticipant[];
  currentUserId: string;
  isHost: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const PALETTE = ['#FFFFFF', '#A78BFA', '#60A5FA', '#34D399', '#FBBF24', '#F87171'];

export function DrawGuessGame({
  lang,
  state,
  participants,
  currentUserId,
  isHost,
  onAction,
}: DrawGuessGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [color, setColor] = useState('#A78BFA');
  const [size, setSize] = useState(5);
  const [localStrokes, setLocalStrokes] = useState<DrawStroke[]>([]);
  const activeStroke = useRef<DrawStroke | null>(null);

  const isDrawer = state.drawerId === currentUserId;
  const drawerName = participants.find((p) => p.userId === state.drawerId)?.displayName || '';

  // Sync incoming remote strokes without infinite echo
  useEffect(() => {
    setLocalStrokes(state.strokes);
  }, [state.strokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#090B14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawOne = (st: DrawStroke) => {
      if (st.points.length === 0) return;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(st.points[0].x * canvas.width, st.points[0].y * canvas.height);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x * canvas.width, st.points[i].y * canvas.height);
      }
      ctx.stroke();
    };

    for (const s of localStrokes) drawOne(s);
    if (activeStroke.current) drawOne(activeStroke.current);
  }, [localStrokes]);

  function getRelativePoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawer || state.roundEnded) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    activeStroke.current = {
      id: `${Date.now()}`,
      points: [pt],
      color,
      size,
    };
    setLocalStrokes((prev) => [...prev]);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawer || !activeStroke.current) return;
    const pt = getRelativePoint(e);
    activeStroke.current.points.push(pt);
    setLocalStrokes((prev) => [...prev]);
  }

  function handlePointerUp() {
    if (!isDrawer || !activeStroke.current) return;
    const completed = activeStroke.current;
    activeStroke.current = null;
    if (completed.points.length > 0) {
      playTone(480, 40);
      onAction('stroke', { stroke: completed });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10">
        <div>
          <div className="text-xs text-slate-400">
            {lang === 'ar'
              ? `الجولة ${state.round}/${state.maxRounds} · الرسام: ${drawerName}`
              : `Round ${state.round}/${state.maxRounds} · Drawer: ${drawerName}`}
          </div>
          <div className="font-extrabold text-lg text-white mt-0.5">
            {isDrawer && state.secretWord ? (
              <span>
                {lang === 'ar' ? 'ارسم:' : 'Draw:'}{' '}
                <span className="text-violet-400">{state.secretWord}</span>
              </span>
            ) : (
              <span className="tracking-widest text-blue-300" dir="ltr">
                {state.wordHint} ({state.wordLength})
              </span>
            )}
          </div>
        </div>

        {(isHost || isDrawer) && (
          <button
            type="button"
            onClick={() => onAction('next_round')}
            className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الجولة التالية' : 'Next Round'}</span>
          </button>
        )}
      </div>

      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#090B14]">
        <canvas
          ref={canvasRef}
          width={640}
          height={400}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full aspect-[16/10] touch-none block ${
            isDrawer ? 'cursor-crosshair' : 'cursor-default'
          }`}
        />
      </div>

      {isDrawer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#090B14] border border-white/10">
          <div className="flex items-center gap-2">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                  color === c ? 'border-white scale-110' : 'border-transparent opacity-80'
                }`}
                aria-label={`Color ${c}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {[3, 6, 12].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSize(sz)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  size === sz ? 'bg-violet-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {sz}px
              </button>
            ))}
            <button
              type="button"
              onClick={() => onAction('undo')}
              className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAction('clear')}
              className="min-h-[36px] px-3 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'مسح' : 'Clear'}</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-center text-blue-300">
          {lang === 'ar'
            ? 'اكتب تخمينك مباشرة في محادثة الغرفة لكسب النقاط!'
            : 'Type your guess directly in the room chat to score points!'}
        </p>
      )}
    </div>
  );
}
