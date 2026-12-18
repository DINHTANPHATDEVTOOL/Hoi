import React, { useEffect, useRef, useState } from 'react';

interface CardHandFanProps<T> {
  items: T[];
  getKey: (item: T) => string;
  isSelected?: (item: T) => boolean;
  cardWidth: number;
  cardHeight: number;
  /** Chiều rộng tối thiểu phải lộ ra ở mép trái mỗi lá để đọc rõ số/màu & bấm không nhầm */
  minStep?: number;
  renderCard: (item: T, index: number) => React.ReactNode;
}

/**
 * Quạt xòe bài thông minh (Adaptive Card Fan) cho các trò cầm nhiều bài (Đổi Sắc, Tiến Lên, Tin Hay Xạo?):
 * - Tự đo bề rộng màn hình (360px / 390px / 430px / desktop) để xòe toàn bộ bài trong 1 hoặc 2 tầng gọn gàng.
 * - Không cần vuốt ngang tìm bài; nhìn trọn toàn bộ tay bài cùng lúc mà vẫn thấy rõ bàn chơi và bạn bè ở trên.
 * - Lá đang chọn tự nâng thẳng đứng và nổi lên lớp trên cùng để dễ kiểm tra trước khi đánh.
 */
export function CardHandFan<T>({
  items,
  getKey,
  isSelected,
  cardWidth,
  cardHeight,
  minStep = 30,
  renderCard,
}: CardHandFanProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(350);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = items.length;
  if (n === 0) return null;

  const usableW = Math.max(240, containerWidth - 12);
  const maxPerRow = Math.max(6, Math.floor((usableW - cardWidth) / minStep) + 1);

  // Chia thành 1 tầng (xòe quạt) hoặc 2 tầng (khi cầm rất nhiều bài như Tiến Lên 13 lá)
  let rows: T[][];
  if (n <= maxPerRow) {
    rows = [items];
  } else if (n <= maxPerRow * 2) {
    const topCount = Math.ceil(n / 2);
    rows = [items.slice(0, topCount), items.slice(topCount)];
  } else {
    const perRow = Math.ceil(n / 3);
    rows = [
      items.slice(0, perRow),
      items.slice(perRow, perRow * 2),
      items.slice(perRow * 2),
    ].filter((r) => r.length > 0);
  }

  const isMultiRow = rows.length > 1;
  const rowOverlapPx = Math.round(cardHeight * 0.36);

  return (
    <div
      ref={containerRef}
      className="hoi-card-3d-stage"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: 18,
        paddingBottom: 6,
        overflow: 'visible',
      }}
    >
      {rows.map((rowItems, rowIdx) => {
        const count = rowItems.length;
        const maxGapStep = cardWidth + 6;
        const step =
          count <= 1
            ? cardWidth
            : Math.min(maxGapStep, Math.max(22, (usableW - cardWidth) / (count - 1)));
        const negativeMargin = count <= 1 ? 0 : Math.min(0, step - cardWidth);
        const maxAngle = count <= 2 ? 0 : Math.min(isMultiRow ? 7 : 12, count * 1.35);
        const maxArcDrop = count <= 2 ? 0 : isMultiRow ? 6 : 11;

        return (
          <div
            key={rowIdx}
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-end',
              marginTop: rowIdx === 0 ? 0 : -rowOverlapPx,
              position: 'relative',
              zIndex: rowIdx + 1,
              width: '100%',
            }}
          >
            {rowItems.map((item, idx) => {
              const t = count <= 1 ? 0 : (idx / (count - 1)) * 2 - 1; // -1 .. +1
              const angle = t * maxAngle;
              const arcDrop = t * t * maxArcDrop;
              const selected = isSelected ? isSelected(item) : false;

              return (
                <div
                  key={getKey(item)}
                  style={{
                    marginLeft: idx === 0 ? 0 : negativeMargin,
                    transform: selected
                      ? 'translateY(-16px) rotate(0deg) scale(1.05)'
                      : `translateY(${arcDrop.toFixed(1)}px) rotate(${angle.toFixed(1)}deg)`,
                    transformOrigin: '50% 90%',
                    transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), margin 180ms ease',
                    position: 'relative',
                    zIndex: selected ? 40 + idx : idx + 1,
                    flexShrink: 0,
                  }}
                >
                  {renderCard(item, idx)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
