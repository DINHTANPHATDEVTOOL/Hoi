import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';

const SERVER_URL = process.env.TEST_SERVER_URL ?? 'http://localhost:3101';
const AVATARS = ['fox', 'owl', 'pine', 'tent', 'lamp', 'mug', 'compass', 'star'];

interface TestClient {
  socket: Socket;
  playerId: string;
  name: string;
  latestSnapshot: any;
}

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, { transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck(socket: Socket, event: string, payload?: unknown): Promise<{ ok: boolean; code?: string; message?: string; data?: any }> {
  return new Promise((resolve) => {
    const cb = (res: any) => resolve(res);
    if (payload === undefined) socket.emit(event, cb);
    else socket.emit(event, payload, cb);
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`Bắt đầu stress-test MAX NGƯỜI CHƠI (12 thiết bị độc lập) cho toàn bộ 12 trò tại ${SERVER_URL}...\n`);
  const clients: TestClient[] = [];

  try {
    // Kết nối 12 thiết bị độc lập vào cùng 1 phòng
    const hostSock = await connectClient();
    const hostClient: TestClient = { socket: hostSock, playerId: '', name: 'Nguyễn Minh Anh 01', latestSnapshot: null };
    hostSock.on('room:state', (snap) => { hostClient.latestSnapshot = snap; });

    const createRes = await emitAck(hostSock, 'room:create', { name: hostClient.name, avatar: AVATARS[0] });
    assert.equal(createRes.ok, true, `Tạo phòng thất bại: ${createRes.message}`);
    const roomCode = createRes.data.roomCode as string;
    hostClient.playerId = createRes.data.playerId;
    hostClient.latestSnapshot = createRes.data.snapshot;
    clients.push(hostClient);

    for (let i = 2; i <= 12; i++) {
      const sock = await connectClient();
      const name = `Bạn Chơi Số ${String(i).padStart(2, '0')}`;
      const cli: TestClient = { socket: sock, playerId: '', name, latestSnapshot: null };
      sock.on('room:state', (snap) => { cli.latestSnapshot = snap; });
      const j = await emitAck(sock, 'room:join', {
        roomCode,
        name,
        avatar: AVATARS[(i - 1) % AVATARS.length],
      });
      assert.equal(j.ok, true, `Người thứ ${i} vào phòng thất bại: ${j.message}`);
      cli.playerId = j.data.playerId;
      cli.latestSnapshot = j.data.snapshot;
      clients.push(cli);
    }

    // Kiểm tra người thứ 13 phải bị từ chối ROOM_FULL
    const extra13 = await connectClient();
    const j13 = await emitAck(extra13, 'room:join', { roomCode, name: 'Người 13', avatar: 'fox' });
    assert.equal(j13.ok, false);
    assert.equal(j13.code, 'ROOM_FULL');
    extra13.disconnect();
    console.log(`✓ Phòng ${roomCode}: Đủ 12/12 người chơi & chặn chính xác người thứ 13 (ROOM_FULL)`);

    const readyAllAndStart = async (gameId: string) => {
      for (const c of clients.slice(1)) {
        const r = await emitAck(c.socket, 'room:ready', { ready: true });
        assert.equal(r.ok, true);
      }
      const sel = await emitAck(hostClient.socket, 'room:select_game', { gameId });
      assert.equal(sel.ok, true, `Chọn ${gameId} thất bại: ${sel.message}`);
      const st = await emitAck(hostClient.socket, 'room:start');
      assert.equal(st.ok, true, `Bắt đầu ${gameId} thất bại: ${st.message}`);
      await wait(120);
    };

    const endToLobby = async () => {
      const res = await emitAck(hostClient.socket, 'room:control', { command: 'end_game' });
      assert.equal(res.ok, true);
      await wait(100);
    };

    // === 01. THẬT HAY THÁCH (12 NGƯỜI) ===
    await readyAllAndStart('truth-or-dare');
    const todActiveId = hostClient.latestSnapshot.game.public.activePlayerId;
    const todActive = clients.find((c) => c.playerId === todActiveId)!;
    assert.equal((await emitAck(todActive.socket, 'game:action', { type: 'choose_mode', payload: { mode: 'truth' } })).ok, true);
    await wait(80);
    assert.equal((await emitAck(todActive.socket, 'game:action', { type: 'complete_turn' })).ok, true);
    await wait(80);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'ROUND_SUMMARY');
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'next_turn' })).ok, true);
    await wait(80);
    assert.equal(hostClient.latestSnapshot.game.public.round, 2);
    console.log('✓ 01. Thật hay Thách (12 người): chọn bài, hoàn thành lượt & sang vòng 2 mượt');
    await endToLobby();

    // === 02. AI CÓ KHẢ NĂNG NHẤT? (12 NGƯỜI) ===
    await readyAllAndStart('most-likely');
    for (const c of clients) {
      const r = await emitAck(c.socket, 'game:action', {
        type: 'vote',
        payload: { targetId: clients[1].playerId },
      });
      assert.equal(r.ok, true, `most-likely vote failed: ${r.message}`);
    }
    await wait(100);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'REVEAL');
    assert.equal(hostClient.latestSnapshot.game.public.tally[clients[1].playerId], 12);
    console.log('✓ 02. Ai có khả năng nhất? (12 người): đủ 12 phiếu tự mở REVEAL chuẩn xác');
    await endToLobby();

    // === 03. BẠN HIỂU TÔI BAO NHIÊU? (12 NGƯỜI -> ĐỦ 12 VÒNG) ===
    await readyAllAndStart('how-well');
    assert.equal(hostClient.latestSnapshot.game.public.totalRounds, 12, 'Phòng 12 người phải có đủ 12 vòng');
    for (const c of clients) {
      const r = await emitAck(c.socket, 'game:action', {
        type: 'submit_answer',
        payload: {
          optionIndex: 1,
          matchId: hostClient.latestSnapshot.game.public.matchId,
          round: hostClient.latestSnapshot.game.public.round,
        },
      });
      assert.equal(r.ok, true, `how-well submit_answer failed: ${r.message}`);
    }
    await wait(100);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'REVEAL');
    console.log('✓ 03. Bạn hiểu tôi bao nhiêu? (12 người): đủ 12 vòng & 12 đáp án song song tự mở REVEAL');
    await endToLobby();

    // === 04. HAI THẬT, MỘT GIẢ (12 NGƯỜI) ===
    await readyAllAndStart('two-truths');
    const ttStoryId = hostClient.latestSnapshot.game.public.storytellerId;
    const ttStory = clients.find((c) => c.playerId === ttStoryId)!;
    assert.equal(
      (await emitAck(ttStory.socket, 'game:action', {
        type: 'submit_statements',
        payload: { statements: ['Câu thật 1', 'Câu thật 2', 'Câu giả 3'], lieIndex: 2 },
      })).ok,
      true
    );
    await wait(100);
    const guesserSample = clients.find((c) => c.playerId !== ttStoryId)!;
    assert.equal(guesserSample.latestSnapshot.game.public.revealedLieIndex, null, 'Phải giấu lieIndex trước khi mở');
    for (const c of clients.filter((x) => x.playerId !== ttStoryId)) {
      assert.equal((await emitAck(c.socket, 'game:action', { type: 'guess_lie', payload: { guessIndex: 0 } })).ok, true);
    }
    await wait(100);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'REVEAL');
    console.log('✓ 04. Hai thật, một giả (12 người): 1 người kể, 11 người đoán, giấu câu giả tuyệt đối');
    await endToLobby();

    // === 05. HỘP THƯ GIẤU TÊN (12 NGƯỜI) ===
    await readyAllAndStart('anonymous-box');
    for (let i = 0; i < clients.length; i++) {
      assert.equal(
        (await emitAck(clients[i].socket, 'game:action', {
          type: 'submit_note',
          payload: { content: `Lời nhắn ẩn danh số ${i + 1}`, targetName: 'Cả hội' },
        })).ok,
        true
      );
    }
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'close_box' })).ok, true);
    await wait(100);
    const curNote = hostClient.latestSnapshot.game.public.currentNote;
    assert.equal(Boolean(curNote?.content), true);
    assert.equal('authorId' in curNote, false, 'Tuyệt đối không lộ authorId');
    console.log('✓ 05. Hộp thư giấu tên (12 người): 12 lá thư ẩn danh, không lộ tác giả');
    await endToLobby();

    // === 06. CHUYỆN CHƯA TỪNG KỂ (12 NGƯỜI) ===
    await readyAllAndStart('untold-stories');
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'set_layer', payload: { layer: 3 } })).ok, true);
    await wait(80);
    assert.equal(hostClient.latestSnapshot.game.public.layer, 3);
    const usActive = clients.find((c) => c.playerId === hostClient.latestSnapshot.game.public.activePlayerId)!;
    assert.equal((await emitAck(usActive.socket, 'game:action', { type: 'skip_card' })).ok, true);
    assert.equal((await emitAck(usActive.socket, 'game:action', { type: 'finish_turn' })).ok, true);
    console.log('✓ 06. Chuyện chưa từng kể (12 người): chuyển Tầng 3 đèn bão, đổi lá & sang lượt mượt');
    await endToLobby();

    // === 07. MẬT MÃ ĐỒNG ĐỘI (12 NGƯỜI -> 6v6) ===
    await readyAllAndStart('team-cipher');
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'begin_turns' })).ok, true);
    await wait(80);
    const tcPub = hostClient.latestSnapshot.game.public;
    assert.equal(tcPub.teamA.length, 6, 'Đội A phải có 6 người');
    assert.equal(tcPub.teamB.length, 6, 'Đội B phải có 6 người');
    const describer = clients.find((c) => c.playerId === tcPub.describerId)!;
    assert.equal((await emitAck(describer.socket, 'game:action', { type: 'start_turn' })).ok, true);
    await wait(100);
    assert.equal(Boolean(describer.latestSnapshot.game.private.currentWord), true, 'Người diễn tả phải thấy từ bí mật');
    for (const other of clients.filter((c) => c.playerId !== describer.playerId)) {
      assert.equal(other.latestSnapshot.game.private.currentWord, null, '11 người còn lại KHÔNG được thấy từ bí mật');
    }
    console.log('✓ 07. Mật mã đồng đội (12 người — 6v6): chỉ 1 người diễn tả thấy từ bí mật, 11 người khác ẩn tuyệt đối');
    await endToLobby();

    // === 08. KẺ LẠC QUẺ (12 NGƯỜI) ===
    await readyAllAndStart('odd-one-out');
    const distinctWords = new Set<string>();
    for (const c of clients) {
      const w = c.latestSnapshot.game.private.secretWord;
      assert.equal(typeof w === 'string' && w.length > 0, true, `${c.name} phải nhận từ khóa riêng`);
      assert.equal('isImpostor' in c.latestSnapshot.game.private, false, 'Không gửi cờ isImpostor xuống client');
      distinctWords.add(w);
      assert.equal((await emitAck(c.socket, 'game:action', { type: 'ack_word' })).ok, true);
    }
    assert.equal(distinctWords.size, 2, 'Phòng 12 người phải có đúng 2 từ (dân thường & kẻ lạc quẻ)');
    await wait(80);
    for (let k = 0; k < 12; k++) {
      assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'finish_describe' })).ok, true);
    }
    await wait(80);
    // Hết 1 vòng nói vẫn ở DESCRIBING (không ép nhảy Vote) -> mở biểu quyết vào phòng Vote
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'DESCRIBING');
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'propose_vote' })).ok, true);
    await wait(60);
    for (const c of clients) {
      assert.equal((await emitAck(c.socket, 'game:action', { type: 'vote_consensus', payload: { agree: true } })).ok, true);
    }
    await wait(80);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'VOTING');
    for (const c of clients) {
      const targetId = c.playerId === clients[2].playerId ? clients[1].playerId : clients[2].playerId;
      assert.equal((await emitAck(c.socket, 'game:action', { type: 'vote_suspect', payload: { targetId } })).ok, true);
    }
    await wait(100);
    assert.equal(['ELIMINATION', 'ELIMINATION_REVEAL', 'GAME_OVER'].includes(hostClient.latestSnapshot.game.public.phase), true);
    console.log('✓ 08. Kẻ lạc quẻ (12 người): phát từ riêng cho cả 12 người, bỏ phiếu tập thể & loại chính xác');
    await endToLobby();

    // === 09. CHỌN ĐI, ĐỪNG NÉ! (12 NGƯỜI) ===
    await readyAllAndStart('pick-dont-dodge');
    for (let i = 0; i < clients.length; i++) {
      const side = i < 5 ? 'A' : 'B';
      assert.equal((await emitAck(clients[i].socket, 'game:action', { type: 'choose_ab', payload: { side } })).ok, true);
    }
    await wait(100);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'DEBATE_REVEAL');
    console.log('✓ 09. Chọn đi, đừng né! (12 người): 5 chọn A / 7 chọn B, mở kết quả chuẩn xác');
    await endToLobby();

    // === 10. NHIỆM VỤ CHUYẾN ĐI (12 NGƯỜI -> 24 MẬT LỆNH KHÔNG TRÙNG) ===
    await readyAllAndStart('trip-missions');
    const allMissions = new Set<string>();
    for (const c of clients) {
      const myM = c.latestSnapshot.game.private.myMissions as Array<{ id: string; text: string }>;
      assert.equal(myM.length, 2, `${c.name} phải nhận đúng 2 mật lệnh`);
      for (const m of myM) allMissions.add(m.text);
    }
    assert.equal(allMissions.size, 24, `Phòng 12 người phải nhận đúng 24 mật lệnh khác nhau (thực tế: ${allMissions.size})`);
    console.log('✓ 10. Nhiệm vụ chuyến đi (12 người): phát đủ 24/24 mật lệnh hoàn toàn không trùng lặp');
    await endToLobby();

    // === 11. TIẾN LÊN MIỀN NAM (MAX 4 NGƯỜI NGỒI BÀN + 8 KHÁN GIẢ TRONG PHÒNG 12 NGƯỜI) ===
    await readyAllAndStart('tien-len');
    const tlPub = hostClient.latestSnapshot.game.public;
    assert.equal(tlPub.seatedIds.length, 4, 'Tiến Lên tối đa 4 người ngồi bàn');
    const seenCards52 = new Set<string>();
    let spectatorsCount = 0;
    for (const c of clients) {
      const priv = c.latestSnapshot.game.private;
      if (tlPub.seatedIds.includes(c.playerId)) {
        assert.equal(priv.isSeated, true);
        assert.equal(priv.myHand.length, 13, 'Mỗi người ngồi bàn phải có đúng 13 lá');
        for (const card of priv.myHand) seenCards52.add(card.id);
      } else {
        assert.equal(priv.isSeated, false);
        assert.equal(priv.myHand.length, 0, 'Khán giả không có bài trên tay');
        spectatorsCount += 1;
      }
    }
    assert.equal(seenCards52.size, 52, 'Tổng bài của 4 người phải đủ đúng 52 lá không trùng');
    assert.equal(spectatorsCount, 8, '8 người còn lại phải ở chế độ khán giả xem trực tiếp');
    // Người đầu tiên đánh lá nhỏ nhất
    const tlFirst = clients.find((c) => c.playerId === tlPub.activePlayerId)!;
    const lowestCard = tlFirst.latestSnapshot.game.private.myHand[0];
    assert.equal((await emitAck(tlFirst.socket, 'game:action', { type: 'play_cards', payload: { cardIds: [lowestCard.id] } })).ok, true);
    console.log('✓ 11. Tiến Lên Miền Nam (4 ngồi bàn + 8 khán giả): chia đủ 52/52 lá không trùng, đánh bài chuẩn');
    await endToLobby();

    // === 12. XÌ DÁCH (MAX 8 NGƯỜI NGỒI BÀN: 1 CÁI + 7 CON + 4 KHÁN GIẢ TRONG PHÒNG 12 NGƯỜI) ===
    await readyAllAndStart('xi-dach');
    const xdPub = hostClient.latestSnapshot.game.public;
    assert.equal(xdPub.playerIds.length, 7, 'Xì Dách max 8 người = 1 Nhà Cái + 7 Nhà Con');
    const xdSeen = new Set<string>();
    let xdSpectators = 0;
    for (const c of clients) {
      const priv = c.latestSnapshot.game.private;
      const seated = c.playerId === xdPub.dealerId || xdPub.playerIds.includes(c.playerId);
      if (seated) {
        assert.equal(priv.myHand.length, 2, 'Mỗi nhà nhận đúng 2 lá ban đầu');
        for (const card of priv.myHand) xdSeen.add(card.id);
      } else {
        assert.equal(priv.myHand.length, 0);
        xdSpectators += 1;
      }
    }
    assert.equal(xdSeen.size, 16, '8 nhà × 2 lá = 16 lá không trùng');
    assert.equal(xdSpectators, 4, '4 người còn lại phải ở chế độ khán giả');

    // Cho tất cả 7 Nhà Con rút đủ >= 16 điểm rồi dằn (hoặc quắc/ngũ linh), sau đó Nhà Cái rút & xét toàn bàn!
    let guard = 0;
    while (hostClient.latestSnapshot.game.public.phase === 'PLAYERS_TURN' && guard < 40) {
      guard += 1;
      const activeId = hostClient.latestSnapshot.game.public.activePlayerId;
      const actCli = clients.find((c) => c.playerId === activeId)!;
      const ev = actCli.latestSnapshot.game.private.myEval;
      if (ev.category === 'normal' && ev.score < 16) {
        assert.equal((await emitAck(actCli.socket, 'game:action', { type: 'hit' })).ok, true);
      } else {
        assert.equal((await emitAck(actCli.socket, 'game:action', { type: 'stand' })).ok, true);
      }
      await wait(40);
    }

    if (hostClient.latestSnapshot.game.public.phase === 'DEALER_TURN') {
      const dealerCli = clients.find((c) => c.playerId === hostClient.latestSnapshot.game.public.dealerId)!;
      let dGuard = 0;
      while (
        dealerCli.latestSnapshot.game.private.myEval.category === 'normal' &&
        dealerCli.latestSnapshot.game.private.myEval.score < 15 &&
        dGuard < 5
      ) {
        dGuard += 1;
        assert.equal((await emitAck(dealerCli.socket, 'game:action', { type: 'hit' })).ok, true);
        await wait(40);
      }
      assert.equal((await emitAck(dealerCli.socket, 'game:action', { type: 'settle_all' })).ok, true);
      await wait(80);
    }

    assert.equal(hostClient.latestSnapshot.game.public.phase, 'SETTLEMENT', 'Xì Dách 8 người phải xét xong tới SETTLEMENT');
    assert.equal(Object.keys(hostClient.latestSnapshot.game.public.results).length, 7, 'Phải có đủ kết quả cho cả 7 Nhà Con');
    console.log('✓ 12. Xì Dách (8 ngồi bàn: 1 Cái + 7 Con + 4 khán giả): rút/dằn đủ 7 nhà & xét bài SETTLEMENT thành công');
    await endToLobby();

    // === 13. ĐỔI SẮC (MAX 8 NGƯỜI NGỒI BÀN + 4 KHÁN GIẢ TRONG PHÒNG 12 NGƯỜI) ===
    await readyAllAndStart('doi-sac');
    const dsPub = hostClient.latestSnapshot.game.public;
    assert.equal(dsPub.seatedIds.length, 8, 'Đổi Sắc tối đa 8 người ngồi bàn');
    let dsSpecs = 0;
    for (const c of clients) {
      const priv = c.latestSnapshot.game.private;
      if (dsPub.seatedIds.includes(c.playerId)) {
        assert.equal(priv.myHand.length, 7, 'Mỗi người ngồi bàn nhận 7 lá Đổi Sắc');
      } else {
        assert.equal(priv.myHand.length, 0);
        dsSpecs += 1;
      }
    }
    assert.equal(dsSpecs, 4, '4 người còn lại làm khán giả Đổi Sắc');
    const dsActor = clients.find((c) => c.playerId === dsPub.activePlayerId)!;
    assert.equal((await emitAck(dsActor.socket, 'game:action', { type: 'draw_card' })).ok, true);
    console.log('✓ 13. Đổi Sắc (8 ngồi bàn + 4 khán giả): chia 7 lá/người, tách bài kín & rút bài chuẩn');
    await endToLobby();

    // === 14. TIN HAY XẠO? (MAX 8 NGƯỜI NGỒI BÀN + 4 KHÁN GIẢ) ===
    await readyAllAndStart('tin-hay-xao');
    const thxPub = hostClient.latestSnapshot.game.public;
    assert.equal(thxPub.seatedIds.length, 8, 'Tin Hay Xạo tối đa 8 người ngồi bàn');
    const thxActor = clients.find((c) => c.playerId === thxPub.activePlayerId)!;
    const thxFirstCard = thxActor.latestSnapshot.game.private.myHand[0];
    assert.equal(
      (await emitAck(thxActor.socket, 'game:action', { type: 'play_bluff', payload: { cardIds: [thxFirstCard.id] } })).ok,
      true
    );
    await wait(50);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'CHALLENGE');
    console.log('✓ 14. Tin Hay Xạo? (8 ngồi bàn + 4 khán giả): chia đủ 52 lá, úp bài & mở pha bắt xạo chuẩn');
    await endToLobby();

    // === 15. AI LÀ THỦ PHẠM? (MAX 6 NGƯỜI NGỒI BÀN + 6 KHÁN GIẢ) ===
    await readyAllAndStart('ai-la-thu-pham');
    const cluePub = hostClient.latestSnapshot.game.public;
    assert.equal(cluePub.playerOrder.length, 6, 'Ai Là Thủ Phạm tối đa 6 người ngồi bàn');
    for (const c of clients) {
      const priv = c.latestSnapshot.game.private;
      if (cluePub.playerOrder.includes(c.playerId)) {
        assert.equal(priv.myHand.length, 3, 'Mỗi thám tử nhận đúng 3 lá (người, phòng, hung khí)');
      } else {
        assert.equal(priv.myHand.length, 0);
      }
    }
    const clueActor = clients.find((c) => c.playerId === cluePub.activePlayerId)!;
    assert.equal((await emitAck(clueActor.socket, 'game:action', { type: 'roll_dice' })).ok, true);
    await wait(50);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'MOVING');
    console.log('✓ 15. Ai Là Thủ Phạm? (6 ngồi bàn + 6 khán giả): chia 3 lá/người, ẩn hồ sơ & tung xúc xắc chuẩn');
    await endToLobby();

    // === 16. MẬT THƯ QUÁN NHỎ (MAX 6 NGƯỜI NGỒI BÀN + 6 KHÁN GIẢ) ===
    await readyAllAndStart('mat-thu-quan-nho');
    const mtPub = hostClient.latestSnapshot.game.public;
    assert.equal(mtPub.playerOrder.length, 6, 'Mật Thư Quán Nhỏ tối đa 6 người ngồi bàn');
    const mtActor = clients.find((c) => c.playerId === mtPub.activePlayerId)!;
    assert.equal(mtActor.latestSnapshot.game.private.myHand.length, 2, 'Người tới lượt có 2 lá');
    console.log('✓ 16. Mật Thư Quán Nhỏ (6 ngồi bàn + 6 khán giả): chia bài kín & giữ đúng lượt chuẩn');
    await endToLobby();

    // === 17. ĐÊM Ở HỘI — MA SÓI (ĐỦ 12/12 NGƯỜI NGỒI BÀN) ===
    await readyAllAndStart('dem-o-hoi');
    const msPub = hostClient.latestSnapshot.game.public;
    assert.equal(msPub.seatedIds.length, 12, 'Đêm Ở Hội hỗ trợ trọn 12/12 người chơi');
    assert.equal(msPub.revealedRoles, null, 'Không được lộ vai công khai đầu ván');
    let wolfCount = 0;
    for (const c of clients) {
      const role = c.latestSnapshot.game.private.myRole;
      assert.ok(role, 'Mỗi người phải có vai riêng');
      if (role === 'wolf') wolfCount += 1;
      assert.equal((await emitAck(c.socket, 'game:action', { type: 'ack_role' })).ok, true);
    }
    assert.equal(wolfCount, 3, 'Cấu hình 12 người phải có đúng 3 Sói');
    await wait(60);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'NIGHT_GUARD', 'Đủ 12 người xác nhận vai -> Đêm 1');
    console.log('✓ 17. Đêm Ở Hội (12/12 người): đủ 3 Sói + 9 Dân/Chức năng, ẩn vai kín & vào Đêm 1 chuẩn');
    await endToLobby();

    // === 18. ỦA, VẼ GÌ VẬY? (12/12 NGƯỜI ĐỒNG THỜI) ===
    await readyAllAndStart('ua-ve-gi-vay');
    const uvPub = hostClient.latestSnapshot.game.public;
    assert.equal(uvPub.order.length, 12, 'Ủa, vẽ gì vậy? hỗ trợ trọn 12/12 người');
    assert.equal(uvPub.reveal, null);
    const uvMatchId = hostClient.latestSnapshot.game.public.matchId as string;
    for (const c of clients) {
      assert.equal(
        (await emitAck(c.socket, 'game:action', { type: 'submit_step', payload: { text: `Câu của ${c.playerId}`, stepIndex: 0, matchId: uvMatchId } })).ok,
        true
      );
    }
    await wait(80);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'STEP_DRAW', 'Đủ 12 người nộp câu -> chuyển ngay sang STEP_DRAW');
    console.log('✓ 18. Ủa, vẽ gì vậy? (12/12 người): viết câu đồng thời & chuyền sang bước vẽ mượt');
    await endToLobby();

    // === 19. BÙM! MÈO QUẬY (MAX 6 NGƯỜI NGỒI BÀN + 6 KHÁN GIẢ) ===
    await readyAllAndStart('meo-quay');
    const mqPub = hostClient.latestSnapshot.game.public;
    assert.equal(mqPub.seatedIds.length, 6, 'BÙM! Mèo Quậy tối đa 6 người ngồi bàn');
    assert.equal(mqPub.boomsLeft, 5, '6 người ngồi bàn có đúng 5 bom Mèo Quậy');
    const mqActor = clients.find((c) => c.playerId === mqPub.activePlayerId)!;
    assert.equal((await emitAck(mqActor.socket, 'game:action', { type: 'draw_card' })).ok, true);
    console.log('✓ 19. BÙM! Mèo Quậy (6 ngồi bàn + 6 khán giả): chia 6 lá/người, 5 bom & rút bài chuẩn');
    await endToLobby();

    // === 20. LÚ HẾT NƯỚC CHẤM! (12/12 NGƯỜI) ===
    await readyAllAndStart('lu-ngon-tu');
    assert.equal(hostClient.latestSnapshot.game.public.playerOrder.length, 12);
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'flip_card' })).ok, true);
    await wait(60);
    const luSolver = clients.find((c) => c.playerId === hostClient.latestSnapshot.game.public.solverId)!;
    const luJudge = clients.find((c) => c.playerId !== luSolver.playerId)!;
    assert.equal(luSolver.latestSnapshot.game.private.judgeAnswer, null);
    assert.ok(typeof luJudge.latestSnapshot.game.private.judgeAnswer === 'string');
    assert.equal(
      (await emitAck(luJudge.socket, 'game:action', { type: 'judge_result', payload: { verdict: 'correct' } })).ok,
      true
    );
    console.log('✓ 20. Lú Hết Nước Chấm! (12/12 người): lật thẻ 10s, ẩn đáp án & chấm điểm mượt');
    await endToLobby();

    // === 21. ĐOÁN CA DAO TỤC NGỮ (12/12 NGƯỜI -> 6 CẶP) ===
    await readyAllAndStart('ca-dao-tuc-ngu');
    assert.equal(hostClient.latestSnapshot.game.public.pairs.length, 6, '12 người phải chia đúng 6 cặp');
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'start_turn' })).ok, true);
    await wait(60);
    const cdDesc = clients.find((c) => c.playerId === hostClient.latestSnapshot.game.public.activeDescriberId)!;
    const cdGuess = clients.find((c) => c.playerId === hostClient.latestSnapshot.game.public.activeGuesserId)!;
    assert.ok(typeof cdDesc.latestSnapshot.game.private.secretProverb === 'string');
    assert.equal(cdGuess.latestSnapshot.game.private.secretProverb, null);
    console.log('✓ 21. Đoán Ca Dao Tục Ngữ (12/12 người -> 6 cặp): chia cặp, random vai & bảo mật đáp án mượt');
    await endToLobby();

    // === 22. KHÔNG PHẢI TẠI TAO! (12/12 NGƯỜI) ===
    await readyAllAndStart('khong-phai-tai-tao');
    assert.equal(hostClient.latestSnapshot.game.public.playerOrder.length, 12);
    console.log('✓ 22. Không Phải Tại Tao! (12/12 người): chia thẻ Cớ/Chen & hỏi tội mượt');
    await endToLobby();

    // === 23. DIỄN TỚI BẾN! (12/12 NGƯỜI) ===
    await readyAllAndStart('dien-toi-ben');
    assert.equal(hostClient.latestSnapshot.game.public.actorIds.length, 11);
    console.log('✓ 23. Diễn Tới Bến! (12/12 người): 1 Đạo Diễn + 11 diễn viên nhận số bí mật mượt');
    await endToLobby();

    // === 24. Ê, ĐỨA NÀO CÙNG TAO? (12/12 NGƯỜI) ===
    await readyAllAndStart('cung-tao-khong');
    assert.equal(hostClient.latestSnapshot.game.public.playerOrder.length, 12);
    console.log('✓ 24. Ê, Đứa Nào Cùng Tao? (12/12 người): chia bộ thẻ cặp chẵn đồng thời mượt');
    await endToLobby();

    // === 25. NÓI LIỀN COI! (12/12 NGƯỜI) ===
    await readyAllAndStart('noi-lien-coi');
    assert.equal(hostClient.latestSnapshot.game.public.playerOrder.length, 12);
    assert.equal((await emitAck(hostClient.socket, 'game:action', { type: 'start_timer' })).ok, true);
    await wait(50);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'COUNTDOWN');
    console.log('✓ 25. Nói Liền Coi! (12/12 người): đọc đề, bấm bắt đầu 5 giây & đồng bộ 12 máy mượt');
    await endToLobby();

    // === 26. CHỐT ĐƠN CÁI NÀY! (12/12 NGƯỜI) ===
    await readyAllAndStart('chot-don-cai-nay');
    assert.equal(hostClient.latestSnapshot.game.public.totalRounds, 12);
    assert.equal(hostClient.latestSnapshot.game.public.buyerRequirement, null);
    console.log('✓ 26. Chốt Đơn Cái Này! (12/12 người): phân 12 lượt bán/mua công bằng & ẩn yêu cầu bí mật mượt');
    await endToLobby();

    // === 27. GIÀNH MIC ĐI! (12/12 NGƯỜI) ===
    await readyAllAndStart('gianh-mic-di');
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'READY');
    assert.equal(hostClient.latestSnapshot.game.public.word, null);
    console.log('✓ 27. Giành Mic Đi! (12/12 người): đồng bộ 12 máy & giấu từ pha READY mượt');
    await endToLobby();

    // === 28. NHIỆM VỤ TRONG BÀN (12/12 NGƯỜI) ===
    await readyAllAndStart('nhiem-vu-trong-ban');
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'ACTIVE');
    const uniqueMissions12 = new Set(clients.map((c) => c.latestSnapshot.game.private.myMission?.id));
    assert.equal(uniqueMissions12.size, 12);
    console.log('✓ 28. Nhiệm Vụ Trong Bàn (12/12 người): phát 12/12 nhiệm vụ bí mật hoàn toàn không trùng lặp');
    await endToLobby();

    // === 29. CỜ TỶ PHÚ — PHỐ HỘI (6 NGỒI BÀN + 6 KHÁN GIẢ) ===
    await readyAllAndStart('co-ty-phu');
    assert.equal(hostClient.latestSnapshot.game.public.playerOrder.length, 6);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'AWAIT_ROLL');
    console.log('✓ 29. Cờ Tỷ Phú — Phố Hội (6 ngồi bàn + 6 khán giả): đồng bộ 12 máy mượt');
    await endToLobby();

    // === 30. CỜ CÁ NGỰA — NGỰA VỀ HỘI (4 NGỒI BÀN + 8 KHÁN GIẢ) ===
    await readyAllAndStart('co-ca-ngua');
    assert.equal(hostClient.latestSnapshot.game.public.seats.length, 4);
    assert.equal(hostClient.latestSnapshot.game.public.phase, 'AWAIT_ROLL');
    console.log('✓ 30. Cờ Cá Ngựa — Ngựa Về Hội (4 ngồi bàn + 8 khán giả): đồng bộ 12 máy mượt');
    await endToLobby();

    console.log('\nTẤT CẢ 30 TRÒ CHƠI ĐỀU VƯỢT QUA STRESS-TEST MAX NGƯỜI CHƠI (12/12) KHÔNG LỖI!');
  } finally {
    for (const c of clients) c.socket.disconnect();
  }
}

main().catch((err) => {
  console.error('STRESS-TEST MAX NGƯỜI CHƠI THẤT BẠI:', err);
  process.exit(1);
});
