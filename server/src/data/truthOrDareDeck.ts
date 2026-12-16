import type { TodCard, TodLevel, TodMode } from '../types.js';
import { TRUTHS_LAY_LOI, TRUTHS_NHE_NHANG, TRUTHS_SAU_SAC } from './todTruths250.js';
import { DARES_LAY_LOI, DARES_NHE_NHANG, DARES_SAU_SAC } from './todDares250.js';

const LEVEL_META: Record<TodLevel, { label: string; truthNote: string; dareNote: string }> = {
  'nhe-nhang': {
    label: 'Nhẹ nhàng',
    truthNote: 'Trả lời thoải mái, vui vẻ. Cả nhóm có thể hỏi thêm 1 câu phụ ngắn.',
    dareNote: 'Thực hiện vui vẻ ngay tại bàn. Cả nhóm sẽ xác nhận khi bạn hoàn thành.',
  },
  'sau-sac': {
    label: 'Sâu sắc',
    truthNote: 'Chia sẻ thật lòng theo nhịp của bạn. Nếu chưa sẵn sàng, bạn có thể đổi bài hoặc bỏ qua.',
    dareNote: 'Thực hiện chân thành và tôn trọng ranh giới cá nhân của mọi người.',
  },
  'lay-loi': {
    label: 'Lầy lội',
    truthNote: 'Khai thật lòng không né tránh để cả bàn tin là thật!',
    dareNote: 'Diễn hết mình trong thời gian đồng hồ. Cả nhóm sẽ thả phản ứng cổ vũ!',
  },
};

function buildCards(mode: TodMode, level: TodLevel, prompts: string[], startNum: number): TodCard[] {
  const prefix = mode === 'truth' ? 'T' : 'D';
  const meta = LEVEL_META[level];
  const note = mode === 'truth' ? meta.truthNote : meta.dareNote;

  return prompts.map((prompt, idx) => ({
    id: `${prefix}${String(startNum + idx).padStart(3, '0')}`,
    mode,
    level,
    levelLabel: meta.label,
    prompt,
    note,
  }));
}

export const TRUTH_OR_DARE_DECK: TodCard[] = [
  ...buildCards('truth', 'nhe-nhang', TRUTHS_NHE_NHANG, 1),
  ...buildCards('truth', 'sau-sac', TRUTHS_SAU_SAC, 1 + TRUTHS_NHE_NHANG.length),
  ...buildCards(
    'truth',
    'lay-loi',
    TRUTHS_LAY_LOI,
    1 + TRUTHS_NHE_NHANG.length + TRUTHS_SAU_SAC.length
  ),
  ...buildCards('dare', 'nhe-nhang', DARES_NHE_NHANG, 1),
  ...buildCards('dare', 'sau-sac', DARES_SAU_SAC, 1 + DARES_NHE_NHANG.length),
  ...buildCards(
    'dare',
    'lay-loi',
    DARES_LAY_LOI,
    1 + DARES_NHE_NHANG.length + DARES_SAU_SAC.length
  ),
];
