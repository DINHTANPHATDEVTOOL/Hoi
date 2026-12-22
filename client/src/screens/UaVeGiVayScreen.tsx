import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { PostGameActions } from '../components/PostGameActions';
import {
  IconCheck,
  IconClose,
  IconPause,
  IconShuffle,
} from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

export interface DrawStroke {
  tool: 'pen' | 'eraser';
  color: string;
  size: 'sm' | 'md' | 'lg';
  points: Array<[number, number]>;
}

type UaVeReactionKey = 'dinh' | 'hieu_sao' | 'cuu';

interface RevealEntry {
  stepIndex: number;
  kind: 'prompt' | 'draw' | 'guess';
  authorId: string;
  authorName: string;
  text: string | null;
  strokes: DrawStroke[];
  statusNote: string | null;
  isEmptyDraw: boolean;
  isFallbackText: boolean;
  reactions: Record<UaVeReactionKey, number>;
  myReactions: UaVeReactionKey[];
}

interface RevealChainFull {
  chainIndex: number;
  ownerId: string;
  ownerName: string;
  entries: RevealEntry[];
}

interface UaVeGiVayScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const PEN_COLORS = [
  { hex: '#203B32', label: 'Mực rêu' },
  { hex: '#B9462E', label: 'Cam đất' },
  { hex: '#285847', label: 'Xanh thông' },
  { hex: '#D6AD54', label: 'Vàng mù tạt' },
  { hex: '#3B76A8', label: 'Lam mây' },
  { hex: '#7A4E8C', label: 'Tím mực' },
  { hex: '#C9735B', label: 'Hồng đất' },
  { hex: '#68736C', label: 'Xám bút chì' },
] as const;

const STROKE_WIDTH_RATIO: Record<'sm' | 'md' | 'lg', number> = {
  sm: 0.007,
  md: 0.015,
  lg: 0.03,
};

const PAPER_BG = '#FAF7F0';

function drawStrokesToCanvas(canvas: HTMLCanvasElement, strokes: DrawStroke[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, w, h);

  // Đường kẻ chấm rất mảnh như trang sổ vẽ giấy kem
  ctx.fillStyle = 'rgba(32, 59, 50, 0.06)';
  const stepX = w / 16;
  const stepY = h / 12;
  for (let gx = stepX; gx < w; gx += stepX) {
    for (let gy = stepY; gy < h; gy += stepY) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (!stroke.points || stroke.points.length === 0) continue;
    const baseWidth = Math.max(2, w * (STROKE_WIDTH_RATIO[stroke.size] ?? 0.015));
    ctx.strokeStyle = stroke.tool === 'eraser' ? PAPER_BG : stroke.color;
    ctx.fillStyle = stroke.tool === 'eraser' ? PAPER_BG : stroke.color;
    ctx.lineWidth = stroke.tool === 'eraser' ? baseWidth * 1.9 : baseWidth;

    if (stroke.points.length === 1) {
      const [px, py] = stroke.points[0];
      ctx.beginPath();
      ctx.arc(px * w, py * h, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    ctx.beginPath();
    ctx.moveTo(stroke.points[0][0] * w, stroke.points[0][1] * h);
    for (let i = 1; i < stroke.points.length; i += 1) {
      const [px, py] = stroke.points[i];
      ctx.lineTo(px * w, py * h);
    }
    ctx.stroke();
  }
  ctx.restore();
}

const SketchViewer: React.FC<{
  strokes: DrawStroke[];
  empty?: boolean;
  onZoom?: () => void;
}> = ({ strokes, empty, onZoom }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawStrokesToCanvas(canvas, strokes);
  }, [strokes]);

  if (empty || strokes.length === 0) {
    return (
      <div
        style={{
          width: '100%',
          aspectRatio: '4 / 3',
          borderRadius: 16,
          backgroundColor: PAPER_BG,
          border: '1.5px dashed #DEDCD3',
          display: 'grid',
          placeItems: 'center',
          padding: 16,
          textAlign: 'center',
          color: '#68736C',
          fontSize: 14,
        }}
      >
        Trang này chưa có nét vẽ nào.
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <canvas
        ref={canvasRef}
        width={640}
        height={480}
        onClick={onZoom}
        style={{
          width: '100%',
          aspectRatio: '4 / 3',
          display: 'block',
          borderRadius: 16,
          backgroundColor: PAPER_BG,
          border: '1.5px solid #DEDCD3',
          cursor: onZoom ? 'zoom-in' : 'default',
        }}
      />
      {onZoom && (
        <button
          type="button"
          onClick={onZoom}
          style={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            padding: '5px 10px',
            borderRadius: 999,
            background: 'rgba(32, 59, 50, 0.82)',
            color: '#FAF7F0',
            fontSize: 12,
            fontWeight: 600,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Phóng to
        </button>
      )}
    </div>
  );
};

export const UaVeGiVayScreen: React.FC<UaVeGiVayScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const zoomDialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  useEffect(() => {
    clockOffsetRef.current = snapshot.serverTime - Date.now();
  }, [snapshot.version, snapshot.serverTime]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);

  const pub = (snapshot.game?.public ?? {}) as {
    matchId: string;
    phase: 'STEP_PROMPT' | 'STEP_DRAW' | 'STEP_GUESS' | 'REVEAL' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    mode: 'quick' | 'full';
    roundNumber: number;
    order: string[];
    leftIds: string[];
    stepIndex: number;
    totalSteps: number;
    stepKind: 'prompt' | 'draw' | 'guess';
    submittedIds: string[];
    activeCount: number;
    totalChains: number;
    reveal: {
      chainIndex?: number;
      totalChains: number;
      ownerId?: string;
      ownerName?: string;
      stepIndex?: number;
      totalEntriesInChain?: number;
      isChainComplete?: boolean;
      isLastChain?: boolean;
      entries?: RevealEntry[];
      allChains?: RevealChainFull[];
    } | null;
    lastActionNote: string;
  };

  const priv = (snapshot.game?.private ?? {}) as {
    isSeated: boolean;
    waitingNextRound: boolean;
    myTask: {
      stepIndex: number;
      kind: 'prompt' | 'draw' | 'guess';
      submitted: boolean;
      previousPrompt: string | null;
      previousStrokes: DrawStroke[] | null;
      previousEmptyDraw: boolean;
      myDraftText: string | null;
      myDraftStrokes: DrawStroke[] | null;
      mySubmittedText: string | null;
      mySubmittedStrokes: DrawStroke[] | null;
      suggestions: string[];
    } | null;
  };

  const isHost = snapshot.me.isHost;
  const task = priv.myTask;
  const taskKey = `${pub.matchId}-${pub.roundNumber}-${pub.stepIndex}-${pub.phase}`;

  // Trạng thái nhập chữ & bảng vẽ cục bộ (khôi phục từ bản nháp server khi reload)
  const [textInput, setTextInput] = useState('');
  const [strokes, setStrokes] = useState<DrawStroke[]>([]);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>('#203B32');
  const [brushSize, setBrushSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [confirmClear, setConfirmClear] = useState(false);
  const [zoomStrokes, setZoomStrokes] = useState<DrawStroke[]>([]);
  const [reviewChainIdx, setReviewChainIdx] = useState(0);
  const [draftSaved, setDraftSaved] = useState(false);
  const [stepNotice, setStepNotice] = useState<string | null>(null);
  const prevStepIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      prevStepIndexRef.current !== null &&
      prevStepIndexRef.current !== pub.stepIndex &&
      (pub.phase === 'STEP_DRAW' || pub.phase === 'STEP_GUESS')
    ) {
      setStepNotice(
        pub.phase === 'STEP_DRAW'
          ? `Cả hội đã nộp xong! Sang bước ${pub.stepIndex + 1}: Tới bạn vẽ tranh nha!`
          : `Cả hội vẽ xong rồi! Sang bước ${pub.stepIndex + 1}: Đoán xem bức tranh này là gì!`
      );
      const timer = window.setTimeout(() => setStepNotice(null), 3200);
      prevStepIndexRef.current = pub.stepIndex;
      return () => window.clearTimeout(timer);
    }
    prevStepIndexRef.current = pub.stepIndex;
  }, [pub.stepIndex, pub.phase]);

  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<DrawStroke | null>(null);
  const strokesRef = useRef<DrawStroke[]>([]);
  const lastTaskKeyRef = useRef<string>('');
  const textDraftTimerRef = useRef<number | null>(null);

  // Đồng bộ bản nháp từ server khi mới vào bước hoặc vừa reconnect/reload
  useEffect(() => {
    if (lastTaskKeyRef.current !== taskKey) {
      // Hủy ngay timer lưu nháp chữ của bước cũ để không gửi đè sang bước mới!
      if (textDraftTimerRef.current) {
        window.clearTimeout(textDraftTimerRef.current);
        textDraftTimerRef.current = null;
      }
      lastTaskKeyRef.current = taskKey;
      setConfirmClear(false);
      setDraftSaved(false);
      if (task?.kind === 'draw') {
        const initial = task.submitted
          ? task.mySubmittedStrokes ?? []
          : task.myDraftStrokes ?? [];
        strokesRef.current = initial;
        setStrokes(initial);
      } else {
        const initialText = task?.submitted
          ? task.mySubmittedText ?? ''
          : task?.myDraftText ?? '';
        setTextInput(initialText);
      }
    }
  }, [taskKey, task]);

  // Vẽ lại canvas mỗi khi strokes thay đổi
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawStrokesToCanvas(canvas, strokes);
  }, [strokes, pub.phase, task?.submitted]);

  // Lưu nháp chữ theo đợt ngắn (debounced 450ms) để không mất câu khi reload hoặc hết giờ
  const handleTextChange = (val: string) => {
    const clipped = val.slice(0, 100);
    setTextInput(clipped);
    if (textDraftTimerRef.current) window.clearTimeout(textDraftTimerRef.current);
    const stepAtEdit = pub.stepIndex;
    const matchAtEdit = pub.matchId;
    setDraftSaved(false);
    textDraftTimerRef.current = window.setTimeout(() => {
      if (!task?.submitted && !pub.paused) {
        onAction('save_draft', { text: clipped, stepIndex: stepAtEdit, matchId: matchAtEdit });
        setDraftSaved(true);
      }
    }, 450);
  };

  useEffect(() => {
    return () => {
      if (textDraftTimerRef.current) window.clearTimeout(textDraftTimerRef.current);
    };
  }, []);

  const downsampleStrokePoints = (pts: Array<[number, number]>, maxPts = 320): Array<[number, number]> => {
    if (pts.length <= maxPts) return pts;
    const out: Array<[number, number]> = [pts[0]];
    const step = (pts.length - 1) / (maxPts - 1);
    for (let i = 1; i < maxPts - 1; i += 1) {
      out.push(pts[Math.round(i * step)]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  const syncStrokesDraft = (nextStrokes: DrawStroke[]) => {
    const normalized = nextStrokes.slice(0, 220).map((s) => ({
      ...s,
      points: downsampleStrokePoints(s.points, 320),
    }));
    strokesRef.current = normalized;
    setStrokes(normalized);
    if (!task?.submitted && !pub.paused) {
      onAction('save_draft', { strokes: normalized, stepIndex: pub.stepIndex, matchId: pub.matchId });
      setDraftSaved(true);
    }
  };

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (task?.submitted || pub.paused || busy) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setConfirmClear(false);
    isDrawingRef.current = true;
    const newStroke: DrawStroke = {
      tool,
      color,
      size: brushSize,
      points: [pt],
    };
    activeStrokeRef.current = newStroke;
    const next = [...strokesRef.current, newStroke];
    strokesRef.current = next;
    setStrokes(next);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    const dist = Math.hypot(pt[0] - last[0], pt[1] - last[1]);
    if (dist < 0.004) return; // Giảm nhiễu điểm trùng khi tay đứng yên
    pts.push(pt);
    const canvas = canvasRef.current;
    if (canvas) drawStrokesToCanvas(canvas, strokesRef.current);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    syncStrokesDraft([...strokesRef.current]);
  };

  const handleUndo = () => {
    if (task?.submitted || pub.paused || strokesRef.current.length === 0) return;
    setConfirmClear(false);
    syncStrokesDraft(strokesRef.current.slice(0, -1));
  };

  const handleConfirmClear = () => {
    if (task?.submitted || pub.paused) return;
    setConfirmClear(false);
    syncStrokesDraft([]);
  };

  const remainingSec = useMemo(() => {
    if (!pub.endsAt || pub.paused) return null;
    const serverNow = nowMs + clockOffsetRef.current;
    return Math.max(0, Math.ceil((pub.endsAt - serverNow) / 1000));
  }, [pub.endsAt, pub.paused, nowMs]);

  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );

  const badges: TablePlayerBadge[] = (pub.order ?? [])
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      const done = (pub.submittedIds ?? []).includes(pl.id);
      const left = (pub.leftIds ?? []).includes(pl.id);
      return {
        player: pl,
        isActive:
          pub.phase === 'REVEAL' && pub.reveal?.ownerId === pl.id,
        subLabel:
          pub.phase === 'REVEAL' || pub.phase === 'GAME_OVER'
            ? pub.reveal?.ownerId === pl.id
              ? 'Cuốn đang khui'
              : ''
            : left
            ? 'Đã rời'
            : done
            ? 'Xong rồi'
            : 'Đang làm…',
      };
    });

  const roundLabel =
    pub.phase === 'REVEAL'
      ? `Khui cuốn ${(pub.reveal?.chainIndex ?? 0) + 1}/${pub.reveal?.totalChains ?? pub.totalChains}`
      : pub.phase === 'GAME_OVER'
      ? 'Khép lại cuốn sổ'
      : `Bước ${pub.stepIndex + 1}/${pub.totalSteps}${remainingSec !== null ? ` · ${remainingSec}s` : ''}`;

  const openZoom = (s: DrawStroke[]) => {
    setZoomStrokes(s);
    zoomDialogRef.current?.showModal();
  };

  const renderReactions = (chainIndex: number, entry: RevealEntry) => {
    const items: Array<{ key: UaVeReactionKey; label: string }> = [
      { key: 'dinh', label: 'Đỉnh vậy' },
      { key: 'hieu_sao', label: 'Hiểu sao ra vậy?' },
      { key: 'cuu', label: 'Cứu' },
    ];
    return (
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        {items.map((r) => {
          const reacted = entry.myReactions?.includes(r.key);
          const count = entry.reactions?.[r.key] ?? 0;
          return (
            <button
              key={r.key}
              type="button"
              disabled={reacted}
              onClick={() =>
                onAction('reveal_react', {
                  chainIndex,
                  stepIndex: entry.stepIndex,
                  reaction: r.key,
                })
              }
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                border: reacted ? '1.5px solid #285847' : '1px solid #DEDCD3',
                background: reacted ? '#EAF2EC' : '#FFFFFF',
                color: '#203B32',
                cursor: reacted ? 'default' : 'pointer',
              }}
            >
              {r.label}
              {count > 0 ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>
    );
  };

  const renderRevealEntryCard = (chainIndex: number, entry: RevealEntry) => {
    const author = playerMap.get(entry.authorId);
    const kindBadge =
      entry.kind === 'prompt'
        ? 'Câu gốc'
        : entry.kind === 'draw'
        ? 'Tranh vẽ'
        : 'Đoán tranh';
    return (
      <div
        key={`${chainIndex}-${entry.stepIndex}`}
        style={{
          background: '#FFFFFF',
          border: '1px solid #DEDCD3',
          borderRadius: 18,
          padding: '14px 16px',
          display: 'grid',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {author && <PlayerAvatar avatarId={author.avatar} size={28} />}
            <span style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
              {entry.authorName}
            </span>
          </div>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              padding: '2px 9px',
              borderRadius: 999,
              background: entry.kind === 'prompt' ? '#FEF5DF' : '#EAF2EC',
              color: '#203B32',
            }}
          >
            {kindBadge}
          </span>
        </div>

        {entry.kind === 'draw' ? (
          <SketchViewer
            strokes={entry.strokes}
            empty={entry.isEmptyDraw}
            onZoom={() => openZoom(entry.strokes)}
          />
        ) : (
          <p style={{ fontSize: 18, fontWeight: 700, color: '#203B32', lineHeight: 1.4 }}>
            “{entry.text ?? 'Chưa có nội dung'}”
          </p>
        )}

        {entry.statusNote && (
          <p style={{ fontSize: 12.5, color: '#68736C', fontStyle: 'italic' }}>
            {entry.statusNote}
          </p>
        )}

        {renderReactions(chainIndex, entry)}
      </div>
    );
  };

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId="ua-ve-gi-vay"
        title="Ủa, vẽ gì vậy?"
        roundLabel={roundLabel}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'REVEAL' && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        {/* Người vào muộn xem tiến độ trong lúc chờ màn khui */}
        {!priv.isSeated && pub.phase !== 'REVEAL' && pub.phase !== 'GAME_OVER' && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 10 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#203B32' }}>
              Cả hội đang chuyền sổ vẽ ({pub.submittedIds?.length ?? 0}/{pub.activeCount} người xong bước {pub.stepIndex + 1})
            </h2>
            <p style={{ fontSize: 14, color: '#68736C' }}>
              Bạn sẽ cùng xem màn khui kết quả ngay sau đây và nhập cuộc từ ván kế tiếp nhé!
            </p>
          </div>
        )}

        {/* === BƯỚC 0: VIẾT CÂU ĐẦU === */}
        {priv.isSeated && pub.phase === 'STEP_PROMPT' && task && (
          <div style={{ display: 'grid', gap: 14 }}>
          {stepNotice && (
            <div
              role="status"
              style={{
                background: '#EAF2EC',
                border: '1.5px solid #285847',
                borderRadius: 14,
                padding: '10px 14px',
                fontSize: 13.5,
                fontWeight: 700,
                color: '#203B32',
                textAlign: 'center',
              }}
            >
              {stepNotice}
            </div>
          )}
            {isHost && !task.submitted && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 12.5, color: '#68736C', fontWeight: 600 }}>Chế độ:</span>
                {(
                  [
                    ['quick', `Một vòng nhanh (${Math.min(6, pub.order.length)} bước)`],
                    ['full', `Đi hết cả hội (${pub.order.length} bước)`],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    disabled={busy}
                    onClick={() => onAction('set_mode', { mode: m })}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 600,
                      border: pub.mode === m ? '1.5px solid #285847' : '1px solid #DEDCD3',
                      background: pub.mode === m ? '#EAF2EC' : '#FFFFFF',
                      color: '#203B32',
                      cursor: 'pointer',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {!task.submitted ? (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #DEDCD3',
                  borderRadius: 22,
                  padding: '20px 18px',
                  display: 'grid',
                  gap: 14,
                }}
              >
                <div style={{ display: 'grid', gap: 4 }}>
                  <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                    Cho hội một câu để vẽ
                  </h2>
                  <p style={{ fontSize: 14, color: '#68736C' }}>
                    Càng dễ hình dung, càng dễ… bị hiểu lầm.
                  </p>
                </div>

                <div>
                  <textarea
                    rows={3}
                    maxLength={100}
                    value={textInput}
                    onChange={(e) => handleTextChange(e.target.value)}
                    placeholder="Ví dụ: Một con mèo đang săn mây ở Đà Lạt."
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 14,
                      border: '1.5px solid #DEDCD3',
                      fontSize: 16,
                      fontFamily: 'inherit',
                      color: '#203B32',
                      background: '#FAF7F0',
                      resize: 'none',
                    }}
                  />
                  <div style={{ textAlign: 'right', fontSize: 12, color: '#68736C', marginTop: 4 }}>
                    {textInput.length}/100 ký tự
                  </div>
                </div>

                {/* 3 gợi ý bấm để điền nhanh */}
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#68736C' }}>
                      Gợi ý nhanh (bấm để điền)
                    </span>
                    <button
                      type="button"
                      className="btn-text"
                      style={{ fontSize: 13, minHeight: 34, padding: '2px 8px' }}
                      onClick={() => onAction('refresh_suggestions')}
                    >
                      <IconShuffle size={14} /> Đổi gợi ý
                    </button>
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {(task.suggestions ?? []).map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => handleTextChange(sug)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 12,
                          border: '1px solid #DEDCD3',
                          background: '#FAF7F0',
                          color: '#203B32',
                          fontSize: 14,
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused || !textInput.trim()}
                  onClick={() => onAction('submit_step', { text: textInput.trim(), stepIndex: pub.stepIndex, matchId: pub.matchId })}
                >
                  Gửi câu này
                </button>
              </div>
            ) : (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #DEDCD3',
                  borderRadius: 22,
                  padding: '22px 18px',
                  textAlign: 'center',
                  display: 'grid',
                  gap: 12,
                }}
              >
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                  {pub.submittedIds.length}/{pub.activeCount} người xong rồi
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 700, color: '#203B32' }}>
                  Phần bạn xong rồi. Đợi hội thêm chút nhé.
                </h2>
                <p style={{ fontSize: 15, color: '#68736C' }}>
                  Câu bạn vừa gửi: <strong>“{task.mySubmittedText}”</strong>
                </p>
              </div>
            )}
          </div>
        )}

        {/* === BƯỚC VẼ (ƯU TIÊN TỐI ĐA DIỆN TÍCH BẢNG VẼ, KHÔNG CUỘN TRANG KHI CHẠM) === */}
        {priv.isSeated && pub.phase === 'STEP_DRAW' && task && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 16,
                padding: '12px 14px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, color: '#68736C', marginBottom: 4 }}>
                Câu cần vẽ
              </div>
              <div style={{ fontSize: 19, fontWeight: 700, color: '#203B32', lineHeight: 1.35 }}>
                “{task.previousPrompt}”
              </div>
            </div>

            {!task.submitted ? (
              <>
                {/* Bảng vẽ giấy kem tỷ lệ cố định 4:3 — chống cuộn trang khi vẽ sát mép */}
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    borderRadius: 18,
                    overflow: 'hidden',
                    border: '2px solid #203B32',
                    backgroundColor: PAPER_BG,
                    boxShadow: '0 4px 14px rgba(32, 59, 50, 0.1)',
                    touchAction: 'none',
                    overscrollBehavior: 'contain',
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                  }}
                >
                  {draftSaved && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        zIndex: 4,
                        background: 'rgba(234, 242, 236, 0.94)',
                        color: '#285847',
                        border: '1px solid #285847',
                        borderRadius: 999,
                        padding: '2px 8px',
                        fontSize: 11,
                        fontWeight: 700,
                        pointerEvents: 'none',
                      }}
                    >
                      ✓ Đã lưu nháp
                    </span>
                  )}
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={480}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishStroke}
                    onPointerCancel={finishStroke}
                    style={{
                      width: '100%',
                      aspectRatio: '4 / 3',
                      display: 'block',
                      touchAction: 'none',
                      cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                    }}
                  />
                </div>

                {/* Thanh công cụ gọn: Bút, Tẩy, 3 cỡ nét, Hoàn tác, Xóa bảng + 8 màu */}
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setTool('pen')}
                        style={{
                          minHeight: 40,
                          padding: '0 12px',
                          borderRadius: 12,
                          fontSize: 13.5,
                          fontWeight: 700,
                          border: tool === 'pen' ? '2px solid #285847' : '1px solid #DEDCD3',
                          background: tool === 'pen' ? '#EAF2EC' : '#FFFFFF',
                          color: '#203B32',
                        }}
                      >
                        Bút
                      </button>
                      <button
                        type="button"
                        onClick={() => setTool('eraser')}
                        style={{
                          minHeight: 40,
                          padding: '0 12px',
                          borderRadius: 12,
                          fontSize: 13.5,
                          fontWeight: 700,
                          border: tool === 'eraser' ? '2px solid #285847' : '1px solid #DEDCD3',
                          background: tool === 'eraser' ? '#EAF2EC' : '#FFFFFF',
                          color: '#203B32',
                        }}
                      >
                        Tẩy
                      </button>
                    </div>

                    {/* 3 cỡ nét */}
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      {(['sm', 'md', 'lg'] as const).map((sz) => {
                        const dot = sz === 'sm' ? 6 : sz === 'md' ? 11 : 17;
                        return (
                          <button
                            key={sz}
                            type="button"
                            aria-label={`Cỡ nét ${sz}`}
                            onClick={() => setBrushSize(sz)}
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 10,
                              border: brushSize === sz ? '2px solid #285847' : '1px solid #DEDCD3',
                              background: brushSize === sz ? '#EAF2EC' : '#FFFFFF',
                              display: 'grid',
                              placeItems: 'center',
                            }}
                          >
                            <span
                              style={{
                                width: dot,
                                height: dot,
                                borderRadius: '50%',
                                backgroundColor: tool === 'eraser' ? '#68736C' : color,
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {/* Hoàn tác & Xóa bảng */}
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        disabled={strokes.length === 0}
                        onClick={handleUndo}
                        style={{
                          minHeight: 38,
                          padding: '0 10px',
                          borderRadius: 10,
                          fontSize: 13,
                          fontWeight: 600,
                          border: '1px solid #DEDCD3',
                          background: '#FFFFFF',
                          color: '#203B32',
                          opacity: strokes.length === 0 ? 0.45 : 1,
                        }}
                      >
                        Hoàn tác
                      </button>
                      <button
                        type="button"
                        disabled={strokes.length === 0}
                        onClick={() => setConfirmClear(true)}
                        style={{
                          minHeight: 38,
                          padding: '0 10px',
                          borderRadius: 10,
                          fontSize: 13,
                          fontWeight: 600,
                          border: '1px solid #DEDCD3',
                          background: '#FFFFFF',
                          color: '#AF3442',
                          opacity: strokes.length === 0 ? 0.45 : 1,
                        }}
                      >
                        Xóa hết
                      </button>
                    </div>
                  </div>

                  {/* Xác nhận trước khi xóa toàn bộ bảng */}
                  {confirmClear && (
                    <div
                      role="alert"
                      style={{
                        background: '#FEF7E7',
                        border: '1px solid #F2CB69',
                        borderRadius: 12,
                        padding: '8px 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#203B32' }}>
                        Xóa sạch toàn bộ nét vừa vẽ?
                      </span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-coral btn-sm"
                          style={{ minHeight: 34 }}
                          onClick={handleConfirmClear}
                        >
                          Xóa sạch
                        </button>
                        <button
                          type="button"
                          className="btn btn-paper btn-sm"
                          style={{ minHeight: 34 }}
                          onClick={() => setConfirmClear(false)}
                        >
                          Giữ lại
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 8 màu HỘI */}
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    {PEN_COLORS.map((c) => {
                      const active = tool === 'pen' && color === c.hex;
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          aria-label={c.label}
                          onClick={() => {
                            setColor(c.hex);
                            setTool('pen');
                          }}
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            backgroundColor: c.hex,
                            border: active ? '3px solid #F2CB69' : '2px solid #FFFFFF',
                            boxShadow: active
                              ? '0 0 0 2px #203B32'
                              : '0 1px 4px rgba(32, 59, 50, 0.25)',
                            cursor: 'pointer',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <p style={{ fontSize: 13, color: '#68736C', textAlign: 'center' }}>
                  Vẽ hiểu là được. Đẹp tính sau.
                </p>

                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('submit_step', { strokes: strokesRef.current, stepIndex: pub.stepIndex, matchId: pub.matchId })}
                >
                  <IconCheck size={18} />
                  Vẽ xong rồi
                </button>
              </>
            ) : (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #DEDCD3',
                  borderRadius: 20,
                  padding: 16,
                  display: 'grid',
                  gap: 12,
                  textAlign: 'center',
                }}
              >
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                  {pub.submittedIds.length}/{pub.activeCount} người xong rồi
                </span>
                <h2 style={{ fontSize: 19, fontWeight: 700, color: '#203B32' }}>
                  Phần bạn xong rồi. Đợi hội thêm chút nhé.
                </h2>
                <SketchViewer
                  strokes={task.mySubmittedStrokes ?? []}
                  empty={!task.mySubmittedStrokes || task.mySubmittedStrokes.length === 0}
                />
              </div>
            )}
          </div>
        )}

        {/* === BƯỚC ĐOÁN TRANH === */}
        {priv.isSeated && pub.phase === 'STEP_GUESS' && task && (
          <div style={{ display: 'grid', gap: 14 }}>
          {stepNotice && (
            <div
              role="status"
              style={{
                background: '#EAF2EC',
                border: '1.5px solid #285847',
                borderRadius: 14,
                padding: '10px 14px',
                fontSize: 13.5,
                fontWeight: 700,
                color: '#203B32',
                textAlign: 'center',
              }}
            >
              {stepNotice}
            </div>
          )}
            <SketchViewer
              strokes={task.previousStrokes ?? []}
              empty={task.previousEmptyDraw}
              onZoom={() => openZoom(task.previousStrokes ?? [])}
            />

            {!task.submitted ? (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #DEDCD3',
                  borderRadius: 20,
                  padding: '18px 16px',
                  display: 'grid',
                  gap: 12,
                }}
              >
                <h2 style={{ fontSize: 20, fontWeight: 700, color: '#203B32' }}>
                  Bạn thấy gì trong hình này?
                </h2>
                {task.previousEmptyDraw && (
                  <p style={{ fontSize: 13.5, color: '#B9462E', fontWeight: 600 }}>
                    Trang trước chưa có nét vẽ — bạn viết tiếp một câu bất kỳ nhé.
                  </p>
                )}
                <div>
                  <input
                    type="text"
                    maxLength={100}
                    value={textInput}
                    onChange={(e) => handleTextChange(e.target.value)}
                    placeholder="Viết ngắn gọn điều bạn nhìn thấy…"
                    style={{
                      width: '100%',
                      minHeight: 52,
                      padding: '0 14px',
                      borderRadius: 12,
                      border: '1.5px solid #DEDCD3',
                      fontSize: 16,
                      color: '#203B32',
                      background: '#FAF7F0',
                    }}
                  />
                  <div style={{ textAlign: 'right', fontSize: 12, color: '#68736C', marginTop: 4 }}>
                    {textInput.length}/100 ký tự
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused || !textInput.trim()}
                  onClick={() => onAction('submit_step', { text: textInput.trim(), stepIndex: pub.stepIndex, matchId: pub.matchId })}
                >
                  Chốt câu này
                </button>
              </div>
            ) : (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #DEDCD3',
                  borderRadius: 20,
                  padding: '20px 16px',
                  textAlign: 'center',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                  {pub.submittedIds.length}/{pub.activeCount} người xong rồi
                </span>
                <h2 style={{ fontSize: 19, fontWeight: 700, color: '#203B32' }}>
                  Phần bạn xong rồi. Đợi hội thêm chút nhé.
                </h2>
                <p style={{ fontSize: 15, color: '#68736C' }}>
                  Bạn đã đoán: <strong>“{task.mySubmittedText}”</strong>
                </p>
              </div>
            )}
          </div>
        )}

        {/* === MÀN KHUI KẾT QUẢ ĐỒNG BỘ === */}
        {pub.phase === 'REVEAL' && pub.reveal && (
          <div style={{ display: 'grid', gap: 14 }}>
          {stepNotice && (
            <div
              role="status"
              style={{
                background: '#EAF2EC',
                border: '1.5px solid #285847',
                borderRadius: 14,
                padding: '10px 14px',
                fontSize: 13.5,
                fontWeight: 700,
                color: '#203B32',
                textAlign: 'center',
              }}
            >
              {stepNotice}
            </div>
          )}
            <div style={{ textAlign: 'center', display: 'grid', gap: 4 }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Cuốn {(pub.reveal.chainIndex ?? 0) + 1}/{pub.reveal.totalChains} · Sổ của {pub.reveal.ownerName}
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                Tới lúc xem chuyện gì đã xảy ra.
              </h2>
            </div>

            {/* Từng bước được mở dần theo nhịp của chủ phòng */}
            <div style={{ display: 'grid', gap: 12 }}>
              {(pub.reveal.entries ?? []).map((entry) =>
                renderRevealEntryCard(pub.reveal?.chainIndex ?? 0, entry)
              )}
            </div>

            {/* So sánh Câu gốc vs Kết quả cuối cùng khi cuốn hiện tại đã mở xong */}
            {pub.reveal.isChainComplete && (pub.reveal.entries?.length ?? 0) >= 2 && (() => {
              const entries = pub.reveal!.entries!;
              const first = entries[0];
              const last = entries[entries.length - 1];
              return (
                <div
                  style={{
                    background: '#FEF7E7',
                    border: '1.5px solid #F2CB69',
                    borderRadius: 20,
                    padding: 16,
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                    Từ câu gốc đến bước cuối cùng
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'start' }}>
                    <div style={{ background: '#FFFFFF', borderRadius: 14, padding: 10, display: 'grid', gap: 4 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: '#285847' }}>
                        Ban đầu ({first.authorName})
                      </span>
                      <p style={{ fontSize: 14.5, fontWeight: 700, color: '#203B32' }}>
                        “{first.text}”
                      </p>
                    </div>
                    <div style={{ background: '#FFFFFF', borderRadius: 14, padding: 10, display: 'grid', gap: 6 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: '#B9462E' }}>
                        Cuối cùng ({last.authorName})
                      </span>
                      {last.kind === 'draw' ? (
                        <SketchViewer
                          strokes={last.strokes}
                          empty={last.isEmptyDraw}
                          onZoom={() => openZoom(last.strokes)}
                        />
                      ) : (
                        <p style={{ fontSize: 14.5, fontWeight: 700, color: '#203B32' }}>
                          “{last.text}”
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Điều khiển mở từng bước cho Chủ phòng */}
            {isHost ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {!pub.reveal.isChainComplete ? (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy}
                    onClick={() => onAction('reveal_next_step')}
                  >
                    Rồi sao nữa?
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy}
                    onClick={() => onAction('reveal_next_chain')}
                  >
                    {pub.reveal.isLastChain ? 'Hoàn tất khui sổ' : 'Sang cuốn tiếp'}
                  </button>
                )}
              </div>
            ) : (
              <p style={{ fontSize: 13.5, color: '#68736C', textAlign: 'center' }}>
                Chủ phòng đang dẫn cả hội mở từng trang…
              </p>
            )}
          </div>
        )}

        {/* === KẾT THÚC VÁN (GAME_OVER) === */}
        {pub.phase === 'GAME_OVER' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 22,
                padding: '20px 18px',
                textAlign: 'center',
                display: 'grid',
                gap: 12,
              }}
            >
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Ván này vui đó.
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                Đã khui xong cả {pub.totalChains} cuốn sổ!
              </h2>
              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy}
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  Chơi thêm ván
                </button>
              )}
              <div style={{ textAlign: 'left' }}>
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="ua-ve-gi-vay"
                  awards={[]}
                  onBackToLobby={() => onHostControl('end_game')}
                />
              </div>
            </div>

            {/* Cho xem lại từng cuốn sổ nếu muốn */}
            {pub.reveal?.allChains && pub.reveal.allChains.length > 0 && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {pub.reveal.allChains.map((ch) => (
                    <button
                      key={ch.chainIndex}
                      type="button"
                      onClick={() => setReviewChainIdx(ch.chainIndex)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: 600,
                        border: reviewChainIdx === ch.chainIndex ? '1.5px solid #285847' : '1px solid #DEDCD3',
                        background: reviewChainIdx === ch.chainIndex ? '#285847' : '#FFFFFF',
                        color: reviewChainIdx === ch.chainIndex ? '#FAF7F0' : '#203B32',
                        cursor: 'pointer',
                      }}
                    >
                      Sổ {ch.ownerName}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  {(pub.reveal.allChains[reviewChainIdx]?.entries ?? []).map((entry) =>
                    renderRevealEntryCard(reviewChainIdx, entry)
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </BoardTableShell>

      {/* Dialog phóng to tranh */}
      <dialog ref={zoomDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>Xem kỹ bức tranh</h2>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              onClick={() => zoomDialogRef.current?.close()}
            >
              <IconClose size={20} />
            </button>
          </div>
          <SketchViewer strokes={zoomStrokes} />
        </div>
      </dialog>

      {/* Menu điều khiển cho Chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Điều khiển ván chơi</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => hostMenuRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          {pub.phase !== 'GAME_OVER' && (
            <>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onHostControl(pub.paused ? 'resume' : 'pause');
                  hostMenuRef.current?.close();
                }}
              >
                <IconPause size={17} />
                {pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng (đóng băng đồng hồ)'}
              </button>

              {pub.phase !== 'REVEAL' && (
                <>
                  <button
                    type="button"
                    className="btn btn-paper btn-block"
                    onClick={() => {
                      onHostControl('skip_turn');
                      hostMenuRef.current?.close();
                    }}
                  >
                    Tự nộp bước này &amp; chuyển bước tiếp
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper btn-block"
                    onClick={() => {
                      onAction('start_reveal_early');
                      hostMenuRef.current?.close();
                    }}
                  >
                    Kết thúc sớm &amp; khui phần đã vẽ
                  </button>
                </>
              )}
            </>
          )}

          <button
            type="button"
            className="btn btn-coral btn-block"
            onClick={() => {
              onHostControl('end_game');
              hostMenuRef.current?.close();
            }}
          >
            Kết thúc ván, về sảnh
          </button>
        </div>
      </dialog>
    </div>
  );
};
