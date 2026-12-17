import React, { useEffect, useRef, useState } from 'react';
import { IconCheck, IconClose } from './icons/HoiIcons';
import { GAMES, type GameId } from '../data/games';
import type { PublicPlayer } from '../lib/types';

export interface RecapAward {
  label: string;
  playerName: string;
}

interface SessionRecapModalProps {
  open: boolean;
  onClose: () => void;
  gameId: GameId;
  roomCode: string;
  players: PublicPlayer[];
  awards?: RecapAward[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderRecapCanvas(
  canvas: HTMLCanvasElement,
  params: {
    groupTitle: string;
    gameName: string;
    isHeartToHeart: boolean;
    dateLabel: string;
    players: PublicPlayer[];
    awards: RecapAward[];
    includeAwards: boolean;
  }
) {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Nền giấy ngà ấm áp #F3EBDD
  ctx.fillStyle = '#F3EBDD';
  ctx.fillRect(0, 0, W, H);

  // Họa tiết ánh đèn dầu ấm rất nhẹ ở đỉnh
  const glow = ctx.createRadialGradient(W / 2, 180, 40, W / 2, 220, 560);
  glow.addColorStop(0, 'rgba(214, 173, 84, 0.22)');
  glow.addColorStop(1, 'rgba(243, 235, 221, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Viền poster in thủ công
  ctx.strokeStyle = '#294C42';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 34);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(214, 173, 84, 0.85)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, 62, 62, W - 124, H - 124, 24);
  ctx.stroke();

  // 3. Nhãn trên cùng & Logo HỘI
  ctx.textAlign = 'center';
  ctx.fillStyle = '#C76B47';
  ctx.font = '700 24px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`KỶ NIỆM MỘT BUỔI TỐI • ${params.dateLabel}`, W / 2, 132);

  ctx.fillStyle = '#294C42';
  ctx.font = '800 96px "Lora", Georgia, serif';
  ctx.fillText('HỘI', W / 2, 236);

  // Thanh vàng mù tạt mảnh
  ctx.fillStyle = '#D6AD54';
  drawRoundedRect(ctx, W / 2 - 90, 260, 180, 6, 3);
  ctx.fill();

  ctx.fillStyle = '#29251F';
  ctx.font = 'italic 700 32px "Lora", Georgia, serif';
  ctx.fillText('Chơi một chút, gần nhau hơn.', W / 2, 314);

  // 4. Tên buổi tụ họp (do người dùng đặt) + tên trò
  ctx.fillStyle = '#294C42';
  drawRoundedRect(ctx, 120, 362, W - 240, 126, 26);
  ctx.fill();

  ctx.fillStyle = '#FAF5EC';
  ctx.font = '700 42px "Lora", Georgia, serif';
  const safeTitle = (params.groupTitle.trim() || 'Một tối cùng HỘI').slice(0, 34);
  ctx.fillText(safeTitle, W / 2, 424);

  ctx.fillStyle = '#D6AD54';
  ctx.font = '600 26px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`Vừa chơi: ${params.gameName}`, W / 2, 466);

  // 5. Danh hiệu vui (chỉ vẽ khi người dùng đồng ý & không phải trò tâm sự)
  let nextY = 548;
  if (params.includeAwards && !params.isHeartToHeart && params.awards.length > 0) {
    ctx.fillStyle = '#29251F';
    ctx.font = '700 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText('DANH HIỆU VUI TRONG VÁN', W / 2, nextY);
    nextY += 28;

    const visibleAwards = params.awards.slice(0, 3);
    visibleAwards.forEach((aw) => {
      ctx.fillStyle = '#FAF5EC';
      drawRoundedRect(ctx, 120, nextY, W - 240, 86, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(41, 37, 31, 0.2)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#C76B47';
      ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
      ctx.fillText(aw.label, 152, nextY + 35);

      ctx.fillStyle = '#29251F';
      ctx.font = '700 30px "Lora", Georgia, serif';
      ctx.fillText(aw.playerName.slice(0, 26), 152, nextY + 70);

      nextY += 104;
    });
    ctx.textAlign = 'center';
    nextY += 20;
  } else {
    // Lời chúc nhẹ nhàng cho trò tâm sự hoặc khi tắt danh hiệu
    ctx.fillStyle = '#FAF5EC';
    drawRoundedRect(ctx, 120, nextY, W - 240, 150, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(41, 76, 66, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#294C42';
    ctx.font = 'italic 600 32px "Lora", Georgia, serif';
    ctx.fillText('“Cảm ơn cả hội vì một buổi tối', W / 2, nextY + 66);
    ctx.fillText('ngồi lại nghe nhau kể chuyện.”', W / 2, nextY + 110);
    nextY += 196;
  }

  // 6. Danh sách thành viên có mặt quanh bàn — tự chia cột & co cỡ chữ để luôn hiện ĐỦ tối đa 12 tên dài 20 ký tự
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6B6256';
  ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`CÓ MẶT QUANH BÀN (${params.players.length} NGƯỜI)`, W / 2, nextY);
  nextY += 36;

  const names = params.players.map((p) => p.name);
  const footerTop = H - 156;
  const availH = Math.max(120, footerTop - nextY);
  const count = names.length;

  const fitText = (text: string, maxWidth: number): string => {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  };

  // Chọn số cột (1 cột cho <= 4 người, 2 cột cho 5-12 người) và cỡ chữ vừa khít vùng còn lại
  const cols = count <= 4 ? 1 : 2;
  const rowsCount = Math.ceil(count / cols);
  const rowStep = Math.min(44, Math.max(28, Math.floor(availH / Math.max(1, rowsCount))));
  const fontSize = count <= 4 ? 28 : count <= 8 ? 24 : Math.min(22, Math.max(18, rowStep - 8));
  const areaWidth = W - 180; // 900px
  const colGap = 28;
  const colWidth = cols === 1 ? areaWidth : (areaWidth - colGap) / 2;

  ctx.fillStyle = '#29251F';
  ctx.font = `600 ${fontSize}px "Be Vietnam Pro", sans-serif`;

  if (cols === 1) {
    ctx.textAlign = 'center';
    names.forEach((n, idx) => {
      const y = nextY + idx * rowStep;
      ctx.fillText(fitText(n, colWidth), W / 2, y);
    });
  } else {
    const startX = (W - areaWidth) / 2;
    names.forEach((n, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellCenterX = startX + col * (colWidth + colGap) + colWidth / 2;
      const y = nextY + row * rowStep;
      ctx.textAlign = 'center';
      ctx.fillText(fitText(`• ${n}`, colWidth - 8), cellCenterX, y);
    });
  }

  // 7. Chân trang ấm áp
  ctx.fillStyle = '#294C42';
  drawRoundedRect(ctx, 44, H - 150, W - 88, 106, 0);
  // Clip nhẹ phía dưới trong khung bo góc
  ctx.save();
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 34);
  ctx.clip();
  ctx.fillStyle = '#294C42';
  ctx.fillRect(44, H - 146, W - 88, 102);
  ctx.fillStyle = '#FAF5EC';
  ctx.font = 'italic 600 28px "Lora", Georgia, serif';
  ctx.fillText('Hẹn cả hội một buổi tối thật vui nữa nha!', W / 2, H - 86);
  ctx.restore();
}

export const SessionRecapModal: React.FC<SessionRecapModalProps> = ({
  open,
  onClose,
  gameId,
  roomCode,
  players,
  awards = [],
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [groupTitle, setGroupTitle] = useState('Một tối cùng HỘI');
  const [includeAwards, setIncludeAwards] = useState(true);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const game = GAMES.find((g) => g.id === gameId) ?? GAMES[0];
  const isHeartToHeart = Boolean(game.isHeartToHeart);
  const dateLabel = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderRecapCanvas(canvasRef.current, {
      groupTitle,
      gameName: game.name,
      isHeartToHeart,
      dateLabel,
      players,
      awards,
      includeAwards,
    });
  }, [open, groupTitle, includeAwards, game.name, isHeartToHeart, dateLabel, players, awards]);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const filename = `hoi-ky-niem-${roomCode.toLowerCase()}.png`;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: groupTitle || 'Kỷ niệm cùng HỘI',
            files: [file],
          });
          setSavedNotice('Đã mở chia sẻ ảnh!');
          window.setTimeout(() => setSavedNotice(null), 2200);
          return;
        }
      }
    } catch {
      // fallback to download
    }

    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setSavedNotice('Đã lưu ảnh kỷ niệm về máy!');
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  return (
    <dialog
      ref={dialogRef}
      className="hoi-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
        <div className="dialog-header" style={{ marginBottom: 0 }}>
          <h2 style={{ fontSize: 19 }}>Ảnh kỷ niệm buổi chơi</h2>
          <button
            type="button"
            className="btn-ghost"
            style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999 }}
            onClick={onClose}
            aria-label="Đóng"
          >
            <IconClose size={18} />
          </button>
        </div>

        <div>
          <label className="field-label" htmlFor="recap-group-title">
            Tên buổi tụ họp / chuyến đi
          </label>
          <input
            id="recap-group-title"
            className="input-paper"
            value={groupTitle}
            onChange={(e) => setGroupTitle(e.target.value)}
            placeholder="Ví dụ: Đêm Đà Lạt cùng Hội"
            maxLength={34}
          />
        </div>

        {!isHeartToHeart && awards.length > 0 && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              fontSize: 13.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span>Kèm danh hiệu vui của ván</span>
            <input
              type="checkbox"
              checked={includeAwards}
              onChange={(e) => setIncludeAwards(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: 'var(--pine)' }}
            />
          </label>
        )}

        <div
          style={{
            borderRadius: 12,
            overflow: 'hidden',
            border: '1px solid var(--border-ink-mid)',
            backgroundColor: '#F3EBDD',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ display: 'block', width: '100%', height: 'auto' }}
            aria-label="Xem trước ảnh kỷ niệm buổi chơi HỘI"
          />
        </div>

        <button type="button" className="btn btn-pine btn-block" onClick={handleDownload}>
          {savedNotice ? (
            <>
              <IconCheck size={17} />
              {savedNotice}
            </>
          ) : (
            'Tải ảnh kỷ niệm về máy'
          )}
        </button>
      </div>
    </dialog>
  );
};
