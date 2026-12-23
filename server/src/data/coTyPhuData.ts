/**
 * Dữ liệu chuẩn 40 ô bàn cờ, 22 thửa đất (8 nhóm màu), 4 nhà ga, 2 tiện ích,
 * 16 thẻ Cơ hội & 16 thẻ Quỹ cộng đồng cho #29 CỜ TỶ PHÚ — PHỐ HỘI.
 *
 * Thông số kinh tế đối chiếu cố định theo Monopoly Classic C1009 (tiền ban đầu 1.500 ₫H,
 * qua Xuất phát +200 ₫H, kho ngân hàng 32 nhà & 12 khách sạn).
 * Tên địa danh và câu chuyện hoàn toàn mang bản sắc phố nhỏ Việt Nam của HỘI.
 */

export type TyPhuTokenId = 'phin' | 'scooter' | 'nonla' | 'banhmi' | 'dep' | 'vali';

export interface TyPhuTokenMeta {
  id: TyPhuTokenId;
  label: string;
  emoji: string;
}

export const TY_PHU_TOKENS: TyPhuTokenMeta[] = [
  { id: 'phin', label: 'Phin cà phê', emoji: '☕' },
  { id: 'scooter', label: 'Xe máy', emoji: '🛵' },
  { id: 'nonla', label: 'Nón lá', emoji: '👒' },
  { id: 'banhmi', label: 'Bánh mì', emoji: '🥖' },
  { id: 'dep', label: 'Dép tổ ong', emoji: '🩴' },
  { id: 'vali', label: 'Vali', emoji: '🧳' },
];

export type ColorGroupId =
  | 'brown'
  | 'light-blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark-blue';

export const COLOR_GROUP_META: Record<
  ColorGroupId,
  { label: string; hex: string; symbol: string; size: number }
> = {
  brown: { label: 'Nâu', hex: '#7A4B2A', symbol: '■', size: 2 },
  'light-blue': { label: 'Lam nhạt', hex: '#4E94B8', symbol: '◆', size: 3 },
  pink: { label: 'Hồng', hex: '#C44D7D', symbol: '●', size: 3 },
  orange: { label: 'Cam', hex: '#D97228', symbol: '▲', size: 3 },
  red: { label: 'Đỏ', hex: '#B9382C', symbol: '★', size: 3 },
  yellow: { label: 'Vàng', hex: '#C79B16', symbol: '✦', size: 3 },
  green: { label: 'Xanh lá', hex: '#286A48', symbol: '♣', size: 3 },
  'dark-blue': { label: 'Xanh đậm', hex: '#23447A', symbol: '♠', size: 2 },
};

export interface PropertyDefinition {
  id: string;
  boardIndex: number;
  name: string;
  groupId: ColorGroupId;
  purchasePrice: number;
  mortgageValue: number;
  buildingCost: number;
  rent: {
    base: number;
    fullColorSet: number;
    oneHouse: number;
    twoHouses: number;
    threeHouses: number;
    fourHouses: number;
    hotel: number;
  };
}

export interface RailroadDefinition {
  id: string;
  boardIndex: number;
  name: string;
  purchasePrice: 200;
  mortgageValue: 100;
}

export interface UtilityDefinition {
  id: string;
  boardIndex: number;
  name: string;
  purchasePrice: 150;
  mortgageValue: 75;
}

export type BoardSpace =
  | { index: number; kind: 'go'; name: string }
  | { index: number; kind: 'jail'; name: string }
  | { index: number; kind: 'free_parking'; name: string }
  | { index: number; kind: 'go_to_jail'; name: string }
  | { index: number; kind: 'tax'; name: string; amount: number }
  | { index: number; kind: 'chance'; name: string }
  | { index: number; kind: 'community'; name: string }
  | { index: number; kind: 'property'; property: PropertyDefinition }
  | { index: number; kind: 'railroad'; railroad: RailroadDefinition }
  | { index: number; kind: 'utility'; utility: UtilityDefinition };

export const PROPERTIES: PropertyDefinition[] = [
  // Nâu (2)
  { id: 'p-01', boardIndex: 1, name: 'Ngõ Trà Đá', groupId: 'brown', purchasePrice: 60, mortgageValue: 30, buildingCost: 50, rent: { base: 2, fullColorSet: 4, oneHouse: 10, twoHouses: 30, threeHouses: 90, fourHouses: 160, hotel: 250 } },
  { id: 'p-03', boardIndex: 3, name: 'Hẻm Bánh Mì', groupId: 'brown', purchasePrice: 60, mortgageValue: 30, buildingCost: 50, rent: { base: 4, fullColorSet: 8, oneHouse: 20, twoHouses: 60, threeHouses: 180, fourHouses: 320, hotel: 450 } },
  // Lam nhạt (3)
  { id: 'p-06', boardIndex: 6, name: 'Phố Cà Phê Vợt', groupId: 'light-blue', purchasePrice: 100, mortgageValue: 50, buildingCost: 50, rent: { base: 6, fullColorSet: 12, oneHouse: 30, twoHouses: 90, threeHouses: 270, fourHouses: 400, hotel: 550 } },
  { id: 'p-08', boardIndex: 8, name: 'Đường Sách Cũ', groupId: 'light-blue', purchasePrice: 100, mortgageValue: 50, buildingCost: 50, rent: { base: 6, fullColorSet: 12, oneHouse: 30, twoHouses: 90, threeHouses: 270, fourHouses: 400, hotel: 550 } },
  { id: 'p-09', boardIndex: 9, name: 'Góc Bún Bò', groupId: 'light-blue', purchasePrice: 120, mortgageValue: 60, buildingCost: 50, rent: { base: 8, fullColorSet: 16, oneHouse: 40, twoHouses: 100, threeHouses: 300, fourHouses: 450, hotel: 600 } },
  // Hồng (3)
  { id: 'p-11', boardIndex: 11, name: 'Phố Đèn Lồng', groupId: 'pink', purchasePrice: 140, mortgageValue: 70, buildingCost: 100, rent: { base: 10, fullColorSet: 20, oneHouse: 50, twoHouses: 150, threeHouses: 450, fourHouses: 625, hotel: 750 } },
  { id: 'p-13', boardIndex: 13, name: 'Xóm Gốm Mộc', groupId: 'pink', purchasePrice: 140, mortgageValue: 70, buildingCost: 100, rent: { base: 10, fullColorSet: 20, oneHouse: 50, twoHouses: 150, threeHouses: 450, fourHouses: 625, hotel: 750 } },
  { id: 'p-14', boardIndex: 14, name: 'Vườn Hoa Nhỏ', groupId: 'pink', purchasePrice: 160, mortgageValue: 80, buildingCost: 100, rent: { base: 12, fullColorSet: 24, oneHouse: 60, twoHouses: 180, threeHouses: 500, fourHouses: 700, hotel: 900 } },
  // Cam (3)
  { id: 'p-16', boardIndex: 16, name: 'Chợ Chiều Phố Hội', groupId: 'orange', purchasePrice: 180, mortgageValue: 90, buildingCost: 100, rent: { base: 14, fullColorSet: 28, oneHouse: 70, twoHouses: 200, threeHouses: 550, fourHouses: 750, hotel: 950 } },
  { id: 'p-18', boardIndex: 18, name: 'Hẻm Ốc Đêm', groupId: 'orange', purchasePrice: 180, mortgageValue: 90, buildingCost: 100, rent: { base: 14, fullColorSet: 28, oneHouse: 70, twoHouses: 200, threeHouses: 550, fourHouses: 750, hotel: 950 } },
  { id: 'p-19', boardIndex: 19, name: 'Bến Nước Cũ', groupId: 'orange', purchasePrice: 200, mortgageValue: 100, buildingCost: 100, rent: { base: 16, fullColorSet: 32, oneHouse: 80, twoHouses: 220, threeHouses: 600, fourHouses: 800, hotel: 1000 } },
  // Đỏ (3)
  { id: 'p-21', boardIndex: 21, name: 'Dốc Thông Reo', groupId: 'red', purchasePrice: 220, mortgageValue: 110, buildingCost: 150, rent: { base: 18, fullColorSet: 36, oneHouse: 90, twoHouses: 250, threeHouses: 700, fourHouses: 875, hotel: 1050 } },
  { id: 'p-23', boardIndex: 23, name: 'Đồi Săn Mây', groupId: 'red', purchasePrice: 220, mortgageValue: 110, buildingCost: 150, rent: { base: 18, fullColorSet: 36, oneHouse: 90, twoHouses: 250, threeHouses: 700, fourHouses: 875, hotel: 1050 } },
  { id: 'p-24', boardIndex: 24, name: 'Quảng Trường Gió', groupId: 'red', purchasePrice: 240, mortgageValue: 120, buildingCost: 150, rent: { base: 20, fullColorSet: 40, oneHouse: 100, twoHouses: 300, threeHouses: 750, fourHouses: 925, hotel: 1100 } },
  // Vàng (3)
  { id: 'p-26', boardIndex: 26, name: 'Bờ Kè Hoàng Hôn', groupId: 'yellow', purchasePrice: 260, mortgageValue: 130, buildingCost: 150, rent: { base: 22, fullColorSet: 44, oneHouse: 110, twoHouses: 330, threeHouses: 800, fourHouses: 975, hotel: 1150 } },
  { id: 'p-27', boardIndex: 27, name: 'Phố Đi Bộ', groupId: 'yellow', purchasePrice: 260, mortgageValue: 130, buildingCost: 150, rent: { base: 22, fullColorSet: 44, oneHouse: 110, twoHouses: 330, threeHouses: 800, fourHouses: 975, hotel: 1150 } },
  { id: 'p-29', boardIndex: 29, name: 'Cầu Ánh Sao', groupId: 'yellow', purchasePrice: 280, mortgageValue: 140, buildingCost: 150, rent: { base: 24, fullColorSet: 48, oneHouse: 120, twoHouses: 360, threeHouses: 850, fourHouses: 1025, hotel: 1200 } },
  // Xanh lá (3)
  { id: 'p-31', boardIndex: 31, name: 'Khu Homestay Đồi', groupId: 'green', purchasePrice: 300, mortgageValue: 150, buildingCost: 200, rent: { base: 26, fullColorSet: 52, oneHouse: 130, twoHouses: 390, threeHouses: 900, fourHouses: 1100, hotel: 1275 } },
  { id: 'p-32', boardIndex: 32, name: 'Đại Lộ Bằng Lăng', groupId: 'green', purchasePrice: 300, mortgageValue: 150, buildingCost: 200, rent: { base: 26, fullColorSet: 52, oneHouse: 130, twoHouses: 390, threeHouses: 900, fourHouses: 1100, hotel: 1275 } },
  { id: 'p-34', boardIndex: 34, name: 'Biệt Thự Ven Hồ', groupId: 'green', purchasePrice: 320, mortgageValue: 160, buildingCost: 200, rent: { base: 28, fullColorSet: 56, oneHouse: 150, twoHouses: 450, threeHouses: 1000, fourHouses: 1200, hotel: 1400 } },
  // Xanh đậm (2)
  { id: 'p-37', boardIndex: 37, name: 'Bán Đảo Hoàng Hôn', groupId: 'dark-blue', purchasePrice: 350, mortgageValue: 175, buildingCost: 200, rent: { base: 35, fullColorSet: 70, oneHouse: 175, twoHouses: 500, threeHouses: 1100, fourHouses: 1300, hotel: 1500 } },
  { id: 'p-39', boardIndex: 39, name: 'Tháp Chuông Phố Hội', groupId: 'dark-blue', purchasePrice: 400, mortgageValue: 200, buildingCost: 200, rent: { base: 50, fullColorSet: 100, oneHouse: 200, twoHouses: 600, threeHouses: 1400, fourHouses: 1700, hotel: 2000 } },
];

export const RAILROADS: RailroadDefinition[] = [
  { id: 'rr-05', boardIndex: 5, name: 'Ga Phố Bắc', purchasePrice: 200, mortgageValue: 100 },
  { id: 'rr-15', boardIndex: 15, name: 'Ga Chợ Lớn', purchasePrice: 200, mortgageValue: 100 },
  { id: 'rr-25', boardIndex: 25, name: 'Ga Đồi Thông', purchasePrice: 200, mortgageValue: 100 },
  { id: 'rr-35', boardIndex: 35, name: 'Ga Bến Cảng', purchasePrice: 200, mortgageValue: 100 },
];

export const UTILITIES: UtilityDefinition[] = [
  { id: 'ut-12', boardIndex: 12, name: 'Điện Lực Phố Hội', purchasePrice: 150, mortgageValue: 75 },
  { id: 'ut-28', boardIndex: 28, name: 'Nước Sạch Phố Hội', purchasePrice: 150, mortgageValue: 75 },
];

const PROP_BY_INDEX = new Map(PROPERTIES.map((p) => [p.boardIndex, p]));
const RR_BY_INDEX = new Map(RAILROADS.map((r) => [r.boardIndex, r]));
const UT_BY_INDEX = new Map(UTILITIES.map((u) => [u.boardIndex, u]));

export const BOARD_SPACES: BoardSpace[] = Array.from({ length: 40 }, (_, index) => {
  if (index === 0) return { index, kind: 'go', name: 'Xuất phát' };
  if (index === 10) return { index, kind: 'jail', name: 'Nhà giam / Ghé thăm' };
  if (index === 20) return { index, kind: 'free_parking', name: 'Đỗ xe miễn phí' };
  if (index === 30) return { index, kind: 'go_to_jail', name: 'Đi thẳng vào nhà giam' };
  if (index === 4) return { index, kind: 'tax', name: 'Thuế thu nhập', amount: 200 };
  if (index === 38) return { index, kind: 'tax', name: 'Thuế xa xỉ', amount: 100 };
  if (index === 7 || index === 22 || index === 36) return { index, kind: 'chance', name: 'Cơ hội' };
  if (index === 2 || index === 17 || index === 33) return { index, kind: 'community', name: 'Quỹ cộng đồng' };
  if (PROP_BY_INDEX.has(index)) return { index, kind: 'property', property: PROP_BY_INDEX.get(index)! };
  if (RR_BY_INDEX.has(index)) return { index, kind: 'railroad', railroad: RR_BY_INDEX.get(index)! };
  if (UT_BY_INDEX.has(index)) return { index, kind: 'utility', utility: UT_BY_INDEX.get(index)! };
  throw new Error(`Missing board space at index ${index}`);
});

export type CardEffect =
  | { type: 'MOVE_TO'; destination: number; collectGo: boolean }
  | { type: 'MOVE_BACK'; steps: number }
  | { type: 'MOVE_NEAREST'; target: 'railroad' | 'utility'; rentRule: 'double_railroad' | 'ten_x_dice' }
  | { type: 'BANK_TRANSFER'; amount: number } // > 0 nhận từ ngân hàng, < 0 trả ngân hàng
  | { type: 'PLAYER_TRANSFERS'; direction: 'pay' | 'collect'; amount: number }
  | { type: 'BUILDING_REPAIRS'; perHouse: number; perHotel: number }
  | { type: 'GO_TO_JAIL' }
  | { type: 'KEEP_JAIL_FREE_CARD' };

export interface TyPhuCard {
  id: string;
  deck: 'chance' | 'community';
  title: string;
  text: string;
  effect: CardEffect;
}

/** 16 thẻ Cơ hội chuẩn thông số kinh tế Monopoly Classic C1009 */
export const CHANCE_CARDS: TyPhuCard[] = [
  { id: 'ch-01', deck: 'chance', title: 'Về Xuất phát', text: 'Đi thẳng tới ô Xuất phát và nhận ngay 200 ₫H.', effect: { type: 'MOVE_TO', destination: 0, collectGo: true } },
  { id: 'ch-02', deck: 'chance', title: 'Ghé Quảng Trường Gió', text: 'Di chuyển tới Quảng Trường Gió (ô 24). Qua Xuất phát nhận 200 ₫H.', effect: { type: 'MOVE_TO', destination: 24, collectGo: true } },
  { id: 'ch-03', deck: 'chance', title: 'Dạo Phố Đèn Lồng', text: 'Di chuyển tới Phố Đèn Lồng (ô 11). Qua Xuất phát nhận 200 ₫H.', effect: { type: 'MOVE_TO', destination: 11, collectGo: true } },
  { id: 'ch-04', deck: 'chance', title: 'Tiện ích gần nhất', text: 'Đi tới Công ty tiện ích gần nhất. Nếu đã có chủ, tung xúc xắc trả gấp 10 lần!', effect: { type: 'MOVE_NEAREST', target: 'utility', rentRule: 'ten_x_dice' } },
  { id: 'ch-05', deck: 'chance', title: 'Chuyến tàu gần nhất', text: 'Đi tới Nhà ga gần nhất. Nếu đã có chủ, trả gấp đôi tiền thuê nhà ga!', effect: { type: 'MOVE_NEAREST', target: 'railroad', rentRule: 'double_railroad' } },
  { id: 'ch-06', deck: 'chance', title: 'Chuyến tàu nhanh', text: 'Đi tới Nhà ga gần nhất. Nếu đã có chủ, trả gấp đôi tiền thuê nhà ga!', effect: { type: 'MOVE_NEAREST', target: 'railroad', rentRule: 'double_railroad' } },
  { id: 'ch-07', deck: 'chance', title: 'Cổ tức quán quen', text: 'Ngân hàng chia lãi đầu tư cho bạn 50 ₫H.', effect: { type: 'BANK_TRANSFER', amount: 50 } },
  { id: 'ch-08', deck: 'chance', title: 'Thẻ ra tù miễn phí', text: 'Giữ thẻ này để ra khỏi Nhà giam miễn phí hoặc dùng để giao dịch.', effect: { type: 'KEEP_JAIL_FREE_CARD' } },
  { id: 'ch-09', deck: 'chance', title: 'Quên đồ quay lại', text: 'Đi lùi 3 ô (không nhận tiền Xuất phát).', effect: { type: 'MOVE_BACK', steps: 3 } },
  { id: 'ch-10', deck: 'chance', title: 'Vào Nhà giam', text: 'Đi thẳng vào Nhà giam — không qua Xuất phát, không nhận 200 ₫H.', effect: { type: 'GO_TO_JAIL' } },
  { id: 'ch-11', deck: 'chance', title: 'Tu sửa mặt tiền', text: 'Đóng phí sửa chữa: 25 ₫H mỗi nhà và 100 ₫H mỗi khách sạn.', effect: { type: 'BUILDING_REPAIRS', perHouse: 25, perHotel: 100 } },
  { id: 'ch-12', deck: 'chance', title: 'Phạt đậu xe sai chỗ', text: 'Đóng phạt trật tự phố 15 ₫H cho ngân hàng.', effect: { type: 'BANK_TRANSFER', amount: -15 } },
  { id: 'ch-13', deck: 'chance', title: 'Bắt tàu ở Ga Phố Bắc', text: 'Di chuyển tới Ga Phố Bắc (ô 5). Qua Xuất phát nhận 200 ₫H.', effect: { type: 'MOVE_TO', destination: 5, collectGo: true } },
  { id: 'ch-14', deck: 'chance', title: 'Lên Tháp Chuông Phố Hội', text: 'Di chuyển tới Tháp Chuông Phố Hội (ô 39).', effect: { type: 'MOVE_TO', destination: 39, collectGo: true } },
  { id: 'ch-15', deck: 'chance', title: 'Bao nước cả hội', text: 'Bạn làm trưởng nhóm hôm nay — mời mỗi người chơi khác 50 ₫H.', effect: { type: 'PLAYER_TRANSFERS', direction: 'pay', amount: 50 } },
  { id: 'ch-16', deck: 'chance', title: 'Đáo hạn tiết kiệm', text: 'Khoản tiết kiệm đáo hạn — nhận 150 ₫H từ ngân hàng.', effect: { type: 'BANK_TRANSFER', amount: 150 } },
];

/** 16 thẻ Quỹ cộng đồng chuẩn thông số kinh tế Monopoly Classic C1009 */
export const COMMUNITY_CARDS: TyPhuCard[] = [
  { id: 'cc-01', deck: 'community', title: 'Về Xuất phát', text: 'Đi thẳng tới ô Xuất phát và nhận 200 ₫H.', effect: { type: 'MOVE_TO', destination: 0, collectGo: true } },
  { id: 'cc-02', deck: 'community', title: 'Ngân hàng hoàn nhầm phí', text: 'Ngân hàng điều chỉnh có lợi cho bạn — nhận 200 ₫H.', effect: { type: 'BANK_TRANSFER', amount: 200 } },
  { id: 'cc-03', deck: 'community', title: 'Khám sức khỏe định kỳ', text: 'Trả 50 ₫H chi phí y tế cho ngân hàng.', effect: { type: 'BANK_TRANSFER', amount: -50 } },
  { id: 'cc-04', deck: 'community', title: 'Bán đồ thanh lý', text: 'Thanh lý góc đồ cũ trong nhà — nhận 50 ₫H.', effect: { type: 'BANK_TRANSFER', amount: 50 } },
  { id: 'cc-05', deck: 'community', title: 'Thẻ ra tù miễn phí', text: 'Giữ thẻ này để ra khỏi Nhà giam miễn phí hoặc dùng để giao dịch.', effect: { type: 'KEEP_JAIL_FREE_CARD' } },
  { id: 'cc-06', deck: 'community', title: 'Vào Nhà giam', text: 'Đi thẳng vào Nhà giam — không qua Xuất phát, không nhận 200 ₫H.', effect: { type: 'GO_TO_JAIL' } },
  { id: 'cc-07', deck: 'community', title: 'Quỹ du lịch đáo hạn', text: 'Nhận 100 ₫H từ quỹ du lịch của hội.', effect: { type: 'BANK_TRANSFER', amount: 100 } },
  { id: 'cc-08', deck: 'community', title: 'Hoàn thuế cuối năm', text: 'Nhận lại 20 ₫H tiền hoàn thuế.', effect: { type: 'BANK_TRANSFER', amount: 20 } },
  { id: 'cc-09', deck: 'community', title: 'Sinh nhật bạn!', text: 'Mừng sinh nhật! Mỗi người chơi khác tặng bạn 10 ₫H.', effect: { type: 'PLAYER_TRANSFERS', direction: 'collect', amount: 10 } },
  { id: 'cc-10', deck: 'community', title: 'Thưởng bảo hiểm', text: 'Nhận 100 ₫H tiền thưởng tích lũy.', effect: { type: 'BANK_TRANSFER', amount: 100 } },
  { id: 'cc-11', deck: 'community', title: 'Chi phí sửa xe', text: 'Thanh toán 100 ₫H chi phí bảo dưỡng cho ngân hàng.', effect: { type: 'BANK_TRANSFER', amount: -100 } },
  { id: 'cc-12', deck: 'community', title: 'Đóng học phí khóa mới', text: 'Thanh toán 50 ₫H học phí cho ngân hàng.', effect: { type: 'BANK_TRANSFER', amount: -50 } },
  { id: 'cc-13', deck: 'community', title: 'Thù lao tư vấn', text: 'Nhận 25 ₫H tiền thù lao tư vấn.', effect: { type: 'BANK_TRANSFER', amount: 25 } },
  { id: 'cc-14', deck: 'community', title: 'Nâng cấp vỉa hè', text: 'Đóng phí chỉnh trang phố: 40 ₫H mỗi nhà và 115 ₫H mỗi khách sạn.', effect: { type: 'BUILDING_REPAIRS', perHouse: 40, perHotel: 115 } },
  { id: 'cc-15', deck: 'community', title: 'Giải nhì pha cà phê', text: 'Bạn giành giải nhì cuộc thi pha cà phê Phố Hội — nhận 10 ₫H.', effect: { type: 'BANK_TRANSFER', amount: 10 } },
  { id: 'cc-16', deck: 'community', title: 'Quà mừng từ gia đình', text: 'Nhận 100 ₫H tiền lì xì đầu năm.', effect: { type: 'BANK_TRANSFER', amount: 100 } },
];

export const BANK_INITIAL_HOUSES = 32;
export const BANK_INITIAL_HOTELS = 12;
export const STARTING_CASH = 1500;
export const GO_SALARY = 200;
export const JAIL_FINE = 50;
export const JAIL_INDEX = 10;
export const RAILROAD_RENTS = [0, 25, 50, 100, 200] as const;

export function isOwnableSpace(space: BoardSpace): boolean {
  return space.kind === 'property' || space.kind === 'railroad' || space.kind === 'utility';
}

export function getSpaceAssetMeta(index: number): {
  id: string;
  name: string;
  price: number;
  mortgage: number;
  kind: 'property' | 'railroad' | 'utility';
  groupId?: ColorGroupId;
  buildingCost?: number;
} | null {
  const sp = BOARD_SPACES[index];
  if (!sp) return null;
  if (sp.kind === 'property') {
    return {
      id: sp.property.id,
      name: sp.property.name,
      price: sp.property.purchasePrice,
      mortgage: sp.property.mortgageValue,
      kind: 'property',
      groupId: sp.property.groupId,
      buildingCost: sp.property.buildingCost,
    };
  }
  if (sp.kind === 'railroad') {
    return {
      id: sp.railroad.id,
      name: sp.railroad.name,
      price: sp.railroad.purchasePrice,
      mortgage: sp.railroad.mortgageValue,
      kind: 'railroad',
    };
  }
  if (sp.kind === 'utility') {
    return {
      id: sp.utility.id,
      name: sp.utility.name,
      price: sp.utility.purchasePrice,
      mortgage: sp.utility.mortgageValue,
      kind: 'utility',
    };
  }
  return null;
}
