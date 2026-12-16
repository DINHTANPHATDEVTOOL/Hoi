export type GameId =
  | 'truth-or-dare'
  | 'most-likely'
  | 'how-well'
  | 'two-truths'
  | 'anonymous-box'
  | 'untold-stories'
  | 'team-cipher'
  | 'odd-one-out'
  | 'pick-dont-dodge'
  | 'trip-missions'
  | 'tien-len'
  | 'xi-dach';

export interface GameDefinition {
  id: GameId;
  number: string;
  name: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  players: string;
  duration: string;
  category: 'Khởi động' | 'Bình chọn' | 'Tâm sự' | 'Bí mật' | 'Tranh luận' | 'Đánh bài';
  featured?: boolean;
  isHeartToHeart?: boolean;
  hasSecretData?: boolean;
  playableNow?: boolean;
}

export const GAMES: GameDefinition[] = [
  {
    id: 'truth-or-dare',
    number: '01',
    name: 'Thật hay Thách',
    tagline: 'Chọn nói thật lòng hoặc nhận thử thách tinh nghịch ngay tại bàn.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '15–30 phút',
    category: 'Khởi động',
    featured: true,
    playableNow: true,
  },
  {
    id: 'most-likely',
    number: '02',
    name: 'Ai có khả năng nhất?',
    tagline: 'Bỏ phiếu kín xem ai là tâm điểm của những tình huống dở khóc dở cười.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '15 phút',
    category: 'Bình chọn',
    featured: true,
    playableNow: true,
  },
  {
    id: 'how-well',
    number: '03',
    name: 'Bạn hiểu tôi bao nhiêu?',
    tagline: 'Đoán lựa chọn của nhân vật chính để xem ai thực sự hiểu nhau.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '20 phút',
    category: 'Bình chọn',
    playableNow: true,
  },
  {
    id: 'two-truths',
    number: '04',
    name: 'Hai thật, một giả',
    tagline: 'Ba mẩu chuyện ngắn, một lời nói dối duyên dáng — cả nhóm truy tìm.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '20 phút',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'anonymous-box',
    number: '05',
    name: 'Hộp thư giấu tên',
    tagline: 'Gửi câu hỏi hay lời cảm ơn ẩn danh vào hòm chung rồi lần lượt mở.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '25 phút',
    category: 'Tâm sự',
    isHeartToHeart: true,
    hasSecretData: true,
    featured: true,
    playableNow: true,
  },
  {
    id: 'untold-stories',
    number: '06',
    name: 'Chuyện chưa từng kể',
    tagline: 'Ba tầng câu hỏi sâu lắng, không điểm số, luôn có quyền bỏ qua.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '30 phút',
    category: 'Tâm sự',
    isHeartToHeart: true,
    playableNow: true,
  },
  {
    id: 'team-cipher',
    number: '07',
    name: 'Mật mã đồng đội',
    tagline: 'Hai đội luân phiên diễn tả từ khóa bí mật bằng lời nói hoặc động tác.',
    minPlayers: 4,
    maxPlayers: 12,
    players: '4–12 người',
    duration: '20 phút',
    category: 'Bí mật',
    hasSecretData: true,
    featured: true,
    playableNow: true,
  },
  {
    id: 'odd-one-out',
    number: '08',
    name: 'Kẻ lạc quẻ',
    tagline: 'Một người cầm từ khóa khác biệt — mô tả khéo léo và tìm kẻ trà trộn.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '20 phút',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'pick-dont-dodge',
    number: '09',
    name: 'Chọn đi, đừng né!',
    tagline: 'Hai ngả rẽ đều khó xử — chọn kín rồi bảo vệ quan điểm phe thiểu số.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '15 phút',
    category: 'Tranh luận',
    playableNow: true,
  },
  {
    id: 'trip-missions',
    number: '10',
    name: 'Nhiệm vụ chuyến đi',
    tagline: 'Âm thầm hoàn thành nhiệm vụ bí mật suốt cả chuyến đi không bị phát hiện.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: 'Cả buổi',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'tien-len',
    number: '11',
    name: 'Tiến Lên Miền Nam',
    tagline: 'Chia 13 lá, chặn đôi, sảnh, chặt Heo bằng đôi thông hoặc tứ quý để về Nhất.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–4 người ngồi chiếu',
    duration: '10–20 phút',
    category: 'Đánh bài',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'xi-dach',
    number: '12',
    name: 'Xì Dách',
    tagline: 'Cân não rút bài chạm mốc 21, săn Xì Bàng, Xì Dách và Ngũ Linh cùng Nhà Cái.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–8 người ngồi chiếu',
    duration: '10–15 phút',
    category: 'Đánh bài',
    hasSecretData: true,
    playableNow: true,
  },
];

export type TodMode = 'truth' | 'dare';
export type TodLevel = 'nhe-nhang' | 'sau-sac' | 'lay-loi';
