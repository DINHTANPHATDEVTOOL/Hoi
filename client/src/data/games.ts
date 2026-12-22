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
  | 'xi-dach'
  | 'doi-sac'
  | 'tin-hay-xao'
  | 'ai-la-thu-pham'
  | 'mat-thu-quan-nho'
  | 'dem-o-hoi'
  | 'ua-ve-gi-vay'
  | 'meo-quay'
  | 'lu-ngon-tu';

export interface GameDefinition {
  id: GameId;
  number: string;
  name: string;
  tagline: string;
  minPlayers: number;
  maxPlayers: number;
  players: string;
  duration: string;
  /** Nhãn gọn giúp nhóm chọn nhanh (ví dụ: "15 phút · Dễ chơi", "20 phút · Suy luận") */
  quickTag: string;
  category: 'Khởi động' | 'Bình chọn' | 'Tâm sự' | 'Bí mật' | 'Tranh luận' | 'Đánh bài' | 'Chiến thuật' | 'Suy luận';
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
    tagline: 'Nói thật hay làm liều? Tới lượt bạn chọn.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '15–30 phút',
    quickTag: '15 phút · Dễ chơi',
    category: 'Khởi động',
    featured: true,
    playableNow: true,
  },
  {
    id: 'most-likely',
    number: '02',
    name: 'Ai có khả năng nhất?',
    tagline: 'Đọc câu hỏi, nghĩ tới ai thì bầu người đó. Đừng nhìn nhau!',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '15 phút',
    quickTag: '15 phút · Bình chọn',
    category: 'Bình chọn',
    featured: true,
    playableNow: true,
  },
  {
    id: 'how-well',
    number: '03',
    name: 'Bạn hiểu tôi bao nhiêu?',
    tagline: 'Chơi thân vậy rồi, đoán thử coi hiểu nhau tới đâu.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '20 phút',
    quickTag: '20 phút · Hiểu ý nhau',
    category: 'Bình chọn',
    playableNow: true,
  },
  {
    id: 'two-truths',
    number: '04',
    name: 'Hai thật, một giả',
    tagline: 'Ba chuyện về bạn, một chuyện xạo. Diễn cho khéo nha.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '20 phút',
    quickTag: '15 phút · Đoán xạo',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'anonymous-box',
    number: '05',
    name: 'Hộp thư giấu tên',
    tagline: 'Có chuyện muốn nói mà ngại? Bỏ vào đây. Hội đọc chung, không hiện tên.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '25 phút',
    quickTag: '20 phút · Tâm sự kín',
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
    tagline: 'Ngồi lại kể nhau nghe. Câu nào ngại thì bỏ qua.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '30 phút',
    quickTag: '25 phút · Tâm sự sâu',
    category: 'Tâm sự',
    isHeartToHeart: true,
    playableNow: true,
  },
  {
    id: 'team-cipher',
    number: '07',
    name: 'Mật mã đồng đội',
    tagline: 'Bạn diễn tả, đồng đội đoán. Cấm nói huỵch toẹt đáp án nha!',
    minPlayers: 4,
    maxPlayers: 12,
    players: '4–12 người',
    duration: '20 phút',
    quickTag: '15 phút · Chia đội',
    category: 'Bí mật',
    hasSecretData: true,
    featured: true,
    playableNow: true,
  },
  {
    id: 'odd-one-out',
    number: '08',
    name: 'Kẻ lạc quẻ',
    tagline: 'Ai cũng có một từ. Nhưng có đứa hơi khác…',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: '20 phút',
    quickTag: '15 phút · Tìm kẻ lạ',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'pick-dont-dodge',
    number: '09',
    name: 'Chọn đi, đừng né!',
    tagline: 'Hai cái khó chọn. Chọn xong kể lý do coi.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người',
    duration: '15 phút',
    quickTag: '10 phút · Dễ chơi',
    category: 'Tranh luận',
    playableNow: true,
  },
  {
    id: 'trip-missions',
    number: '10',
    name: 'Nhiệm vụ chuyến đi',
    tagline: 'Mỗi đứa một nhiệm vụ. Làm cho kín, cuối buổi khui.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–12 người',
    duration: 'Cả buổi',
    quickTag: 'Cả buổi · Mật lệnh',
    category: 'Bí mật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'tien-len',
    number: '11',
    name: 'Tiến Lên Miền Nam',
    tagline: 'Chia 13 lá, xả rác, chặt Heo — ai hết bài trước là Nhất.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–4 người ngồi chiếu',
    duration: '10–20 phút',
    quickTag: '10 phút · Đánh bài',
    category: 'Đánh bài',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'xi-dach',
    number: '12',
    name: 'Xì Dách',
    tagline: 'Rút hay dằn? Canh sao vừa tới 21 mà đừng quắc nha.',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–8 người ngồi chiếu',
    duration: '10–15 phút',
    quickTag: '10 phút · Đánh bài',
    category: 'Đánh bài',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'doi-sac',
    number: '13',
    name: 'Đổi Sắc',
    tagline: 'Đánh cùng màu hoặc số, chặn lượt, đổi chiều. Còn 1 lá nhớ hô kẻo bị bắt lỗi!',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–8 người ngồi bàn',
    duration: '10–20 phút',
    quickTag: '10 phút · Dễ chơi',
    category: 'Chiến thuật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'tin-hay-xao',
    number: '14',
    name: 'Tin Hay Xạo?',
    tagline: 'Úp bài rồi tuyên bố bạn đánh gì. Tin hay hô “Xạo nha!” — đoán sai ôm trọn chồng bài!',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–8 người ngồi bàn',
    duration: '10–15 phút',
    quickTag: '10 phút · Lừa bài',
    category: 'Chiến thuật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'ai-la-thu-pham',
    number: '15',
    name: 'Ai Là Thủ Phạm?',
    tagline: 'Ai ăn mất miếng bánh cuối? Hỏi nghi vấn, xem bằng chứng kín và ghi sổ để phá án.',
    minPlayers: 3,
    maxPlayers: 12,
    players: '3–6 người ngồi bàn',
    duration: '15–30 phút',
    quickTag: '25 phút · Suy luận',
    category: 'Suy luận',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'mat-thu-quan-nho',
    number: '16',
    name: 'Mật Thư Quán Nhỏ',
    tagline: 'Rút một, đánh một. Đoán bài, bảo vệ mình hay đổi bài — ai giữ mật thư cuối cùng sẽ thắng!',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–6 người ngồi bàn',
    duration: '5–15 phút',
    quickTag: '5 phút · Suy luận',
    category: 'Suy luận',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'dem-o-hoi',
    number: '17',
    name: 'Đêm Ở Hội',
    tagline: 'Nói chuyện cho khéo. Trong hội có đứa đang giấu đuôi — 6–12 người, quản trò tự động.',
    minPlayers: 6,
    maxPlayers: 12,
    players: '6–12 người · Quản trò tự động',
    duration: '15–30 phút',
    quickTag: '20 phút · Suy luận',
    category: 'Suy luận',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'ua-ve-gi-vay',
    number: '18',
    name: 'Ủa, vẽ gì vậy?',
    tagline: 'Vẽ theo câu, đoán theo tranh. Khui ra xem hội hiểu nhau tới đâu.',
    minPlayers: 4,
    maxPlayers: 12,
    players: '4–12 người · Vẽ bằng ngón tay',
    duration: '10–20 phút',
    quickTag: '15 phút · Vẽ & Đoán',
    category: 'Khởi động',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'meo-quay',
    number: '19',
    name: 'BÙM! Mèo Quậy',
    tagline: 'Rút bài cho khéo. Đụng Mèo Quậy mà không có Cá Nướng gỡ là… bay khỏi bàn!',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–6 người ngồi bàn',
    duration: '10–15 phút',
    quickTag: '10 phút · Hồi hộp',
    category: 'Chiến thuật',
    hasSecretData: true,
    playableNow: true,
  },
  {
    id: 'lu-ngon-tu',
    number: '20',
    name: 'Lú Hết Nước Chấm!',
    tagline: '10 giây đọc to dòng chữ cực lú thành tiếng — đoán trúng câu gốc trước khi cả hội cười xỉu!',
    minPlayers: 2,
    maxPlayers: 12,
    players: '2–12 người · Phản xạ 10s',
    duration: '10–15 phút',
    quickTag: '10 giây · Cực lú',
    category: 'Khởi động',
    hasSecretData: true,
    playableNow: true,
  },
];

export type TodMode = 'truth' | 'dare';
export type TodLevel = 'nhe-nhang' | 'sau-sac' | 'lay-loi';
