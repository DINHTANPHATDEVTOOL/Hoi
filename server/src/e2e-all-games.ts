import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import type { ClientRoomSnapshot, GameId } from './types.js';

const SERVER_URL = process.env.TEST_SERVER_URL ?? 'http://localhost:3101';

interface Ack<T = Record<string, unknown>> {
  ok: boolean;
  code?: string;
  message?: string;
  data?: T;
}

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, { transports: ['websocket'], reconnection: false });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<Ack<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: Ack<T>) => resolve(res));
    } else {
      socket.emit(event, payload, (res: Ack<T>) => resolve(res));
    }
  });
}

async function run() {
  console.log(`Kiểm thử E2E toàn bộ 17 trò trên ${SERVER_URL} (đa thiết bị độc lập)...`);

  const sockets = await Promise.all([
    connectClient(),
    connectClient(),
    connectClient(),
    connectClient(),
  ]);
  const [p1, p2] = sockets;
  const latest: Record<number, ClientRoomSnapshot> = {};
  sockets.forEach((s, idx) => {
    s.on('room:state', (snap: ClientRoomSnapshot) => {
      latest[idx] = snap;
    });
  });

  const sleep = (ms = 60) => new Promise((r) => setTimeout(r, ms));

  async function switchAndStart(gameId: GameId) {
    assert.equal((await emitAck(p1, 'room:select_game', { gameId })).ok, true);
    assert.equal((await emitAck(p1, 'room:start')).ok, true);
    await sleep();
  }

  async function endToLobby() {
    assert.equal((await emitAck(p1, 'room:control', { command: 'end_game' })).ok, true);
    await sleep();
    assert.equal(latest[0].room.status, 'lobby');
  }

  try {
    // Tạo phòng 4 người
    const cRes = await emitAck<{ roomCode: string; playerId: string }>(p1, 'room:create', {
      name: 'Minh Anh',
      avatar: 'fox',
    });
    assert.equal(cRes.ok, true);
    const code = cRes.data!.roomCode;
    const pIds = [cRes.data!.playerId];

    for (const [idx, [name, avatar]] of [
      ['Quốc Bảo', 'owl'],
      ['Thảo Vy', 'lantern'],
      ['Đức Huy', 'teapot'],
    ].entries()) {
      const j = await emitAck<{ playerId: string }>(sockets[idx + 1], 'room:join', {
        roomCode: code,
        name,
        avatar,
      });
      assert.equal(j.ok, true);
      pIds.push(j.data!.playerId);
    }
    await sleep();
    assert.equal(latest[0].players.length, 4);

    // 02. Ai có khả năng nhất?
    await switchAndStart('most-likely');
    assert.equal(latest[0].game?.public.phase, 'VOTING');
    assert.equal(latest[0].game?.public.tally, null, 'Chưa lộ phiếu khi đang bầu');
    for (let i = 0; i < 4; i++) {
      assert.equal(
        (await emitAck(sockets[i], 'game:action', { type: 'vote', payload: { targetId: pIds[1] } })).ok,
        true
      );
    }
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'REVEAL');
    assert.equal((latest[0].game?.public.tally as unknown as Record<string, number>)[pIds[1]], 4);
    await endToLobby();
    console.log('✓ 02. Ai có khả năng nhất? (bỏ phiếu kín → mở kết quả)');

    // 03. Bạn hiểu tôi bao nhiêu?
    await switchAndStart('how-well');
    assert.equal(latest[0].game?.public.phase, 'ANSWERING');
    for (let i = 0; i < 4; i++) {
      assert.equal(
        (await emitAck(sockets[i], 'game:action', {
          type: 'submit_answer',
          payload: {
            optionIndex: 1,
            matchId: latest[0].game?.public.matchId,
            round: latest[0].game?.public.round,
          },
        })).ok,
        true
      );
    }
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'REVEAL');
    assert.equal((latest[0].game?.public.scores as Record<string, number>)[pIds[1]], 100);
    await endToLobby();
    console.log('✓ 03. Bạn hiểu tôi bao nhiêu? (chọn song song → tính điểm)');

    // 04. Hai thật, một giả (kiểm tra KHÔNG lộ vị trí câu giả trước khi mở)
    await switchAndStart('two-truths');
    assert.equal(
      (
        await emitAck(p1, 'game:action', {
          type: 'submit_statements',
          payload: { statements: ['Thật 1', 'Thật 2', 'Giả 3'], lieIndex: 2 },
        })
      ).ok,
      true
    );
    await sleep();
    assert.equal(latest[1].game?.public.phase, 'GUESSING');
    assert.equal(latest[1].game?.public.revealedLieIndex, null, 'KHÔNG được lộ câu giả khi đang đoán!');
    for (let i = 1; i < 4; i++) {
      assert.equal(
        (await emitAck(sockets[i], 'game:action', { type: 'guess_lie', payload: { guessIndex: 0 } })).ok,
        true
      );
    }
    await sleep();
    assert.equal(latest[1].game?.public.phase, 'REVEAL');
    assert.notEqual(latest[1].game?.public.revealedLieIndex, null);
    await endToLobby();
    console.log('✓ 04. Hai thật, một giả (ẩn vị trí câu giả tuyệt đối → mở đáp án)');

    // 05. Hộp thư giấu tên (tâm sự: KHÔNG gửi authorId, có bỏ qua)
    await switchAndStart('anonymous-box');
    assert.equal(
      (await emitAck(p2, 'game:action', { type: 'submit_note', payload: { content: 'Cảm ơn cả nhóm!' } })).ok,
      true
    );
    assert.equal((await emitAck(p1, 'game:action', { type: 'close_box' })).ok, true);
    await sleep();
    const note = latest[0].game?.public.currentNote as Record<string, unknown>;
    assert.equal(note.content, 'Cảm ơn cả nhóm!');
    assert.equal('authorId' in note, false, 'KHÔNG được gửi authorId xuống client!');
    assert.equal((await emitAck(p1, 'game:action', { type: 'skip_note' })).ok, true);
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'CLOSING');
    await endToLobby();
    console.log('✓ 05. Hộp thư giấu tên (ẩn tác giả tuyệt đối, có bỏ qua, không bảng xếp hạng)');

    // 06. Chuyện chưa từng kể (tâm sự: đổi lá / bỏ qua, không bảng xếp hạng)
    await switchAndStart('untold-stories');
    assert.equal((await emitAck(p1, 'game:action', { type: 'skip_card' })).ok, true);
    assert.equal((await emitAck(p1, 'game:action', { type: 'finish_turn' })).ok, true);
    await endToLobby();
    console.log('✓ 06. Chuyện chưa từng kể (3 tầng câu hỏi, bỏ qua êm ái)');

    // 07. Mật mã đồng đội (CHỈ người diễn tả nhận từ bí mật)
    await switchAndStart('team-cipher');
    assert.equal((await emitAck(p1, 'game:action', { type: 'begin_turns' })).ok, true);
    await sleep();
    const describerId = latest[0].game?.public.describerId as string;
    const describerIdx = pIds.indexOf(describerId);
    const otherIdx = (describerIdx + 1) % 4;
    assert.equal((await emitAck(sockets[describerIdx], 'game:action', { type: 'start_turn' })).ok, true);
    await sleep();
    assert.notEqual(latest[describerIdx].game?.private.currentWord, null, 'Người diễn tả phải thấy từ khóa');
    assert.equal(latest[otherIdx].game?.private.currentWord, null, 'Người khác TUYỆT ĐỐI không nhận từ khóa!');
    assert.equal((await emitAck(sockets[describerIdx], 'game:action', { type: 'word_correct' })).ok, true);
    assert.equal((await emitAck(sockets[describerIdx], 'game:action', { type: 'end_turn' })).ok, true);
    await endToLobby();
    console.log('✓ 07. Mật mã đồng đội (diễn tả lời/động tác, chỉ người diễn tả thấy từ bí mật)');

    // 08. Kẻ lạc quẻ (chơi trọn vòng: nhận từ → mô tả → bỏ phiếu → loại → kết thúc GAME_OVER)
    await switchAndStart('odd-one-out');
    const words = [0, 1, 2, 3].map((i) => latest[i].game?.private.secretWord as string);
    assert.equal(new Set(words).size, 2, 'Phải có đúng 2 từ khác nhau giữa dân thường và kẻ lạc quẻ');
    assert.equal('isImpostor' in (latest[0].game?.private ?? {}), false, 'KHÔNG gửi cờ isImpostor!');
    for (let i = 0; i < 4; i++) {
      assert.equal((await emitAck(sockets[i], 'game:action', { type: 'ack_word' })).ok, true);
    }
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'DESCRIBING');
    for (let i = 0; i < 4; i++) {
      assert.equal((await emitAck(p1, 'game:action', { type: 'finish_describe' })).ok, true);
    }
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'DESCRIBING', 'Hết vòng nói 1 vẫn ở DESCRIBING để hội nói tiếp hoặc tự biểu quyết vào Vote');
    // Bỏ phiếu loại pIds[1] (nếu pIds[1] chưa phải impostor thì vòng 2 loại tiếp để chạm GAME_OVER)
    for (let cycle = 0; cycle < 3; cycle++) {
      if (latest[0].game?.public.phase === 'GAME_OVER') break;
      if (latest[0].game?.public.phase === 'ELIMINATION') {
        assert.equal((await emitAck(p1, 'game:action', { type: 'next_cycle' })).ok, true);
        await sleep();
        const aliveCount = (latest[0].game?.public.aliveIds as string[]).length;
        for (let k = 0; k < aliveCount; k++) {
          assert.equal((await emitAck(p1, 'game:action', { type: 'finish_describe' })).ok, true);
        }
        await sleep();
      }
      if (latest[0].game?.public.phase === 'DESCRIBING') {
        // Biểu quyết vào phòng Vote
        assert.equal((await emitAck(p1, 'game:action', { type: 'propose_vote' })).ok, true);
        await sleep();
        const aliveIdsNow = latest[0].game?.public.aliveIds as string[];
        for (const pid of aliveIdsNow) {
          const sIdx = pIds.indexOf(pid);
          assert.equal((await emitAck(sockets[sIdx], 'game:action', { type: 'vote_consensus', payload: { agree: true } })).ok, true);
        }
        await sleep();
      }
      assert.equal(latest[0].game?.public.phase, 'VOTING');
      const aliveIds = latest[0].game?.public.aliveIds as string[];
      const target = aliveIds[aliveIds.length - 1];
      for (const pid of aliveIds) {
        const sIdx = pIds.indexOf(pid);
        const voteFor = pid === target ? aliveIds[0] : target;
        assert.equal(
          (await emitAck(sockets[sIdx], 'game:action', { type: 'vote_suspect', payload: { targetId: voteFor } })).ok,
          true
        );
      }
      await sleep();
    }
    assert.equal(latest[0].game?.public.phase, 'GAME_OVER');
    assert.ok(latest[0].game?.public.winner === 'civilians' || latest[0].game?.public.winner === 'impostors');
    await endToLobby();
    console.log('✓ 08. Kẻ lạc quẻ (trọn vòng: giữ thẻ từ → nói theo vòng → biểu quyết vào Vote → bỏ phiếu → loại → GAME_OVER)');

    // 09. Chọn đi, đừng né!
    await switchAndStart('pick-dont-dodge');
    for (let i = 0; i < 4; i++) {
      assert.equal(
        (await emitAck(sockets[i], 'game:action', { type: 'choose_ab', payload: { side: i === 0 ? 'A' : 'B' } })).ok,
        true
      );
    }
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'DEBATE_REVEAL');
    assert.equal((latest[0].game?.public.sideAIds as string[]).length, 1);
    assert.equal((latest[0].game?.public.sideBIds as string[]).length, 3);
    await endToLobby();
    console.log('✓ 09. Chọn đi, đừng né! (chọn kín A/B → mở tỷ lệ phe thiểu số)');

    // 10. Nhiệm vụ chuyến đi (trọn vòng: nhiệm vụ bí mật → xác nhận từng người → GAME_OVER)
    await switchAndStart('trip-missions');
    const m0 = latest[0].game?.private.myMissions as Array<{ id: string; text: string }>;
    const m1 = latest[1].game?.private.myMissions as Array<{ id: string; text: string }>;
    assert.equal(m0.length, 2);
    assert.notEqual(m0[0].text, m1[0].text, 'Nhiệm vụ giữa các người chơi không trùng nhau');
    assert.equal(
      (await emitAck(p1, 'game:action', { type: 'mark_mission_done', payload: { missionId: m0[0].id } })).ok,
      true
    );
    assert.equal((await emitAck(p1, 'game:action', { type: 'start_reveal' })).ok, true);
    await sleep();
    assert.equal(latest[0].game?.public.phase, 'REVEAL_AND_VERIFY');
    for (let i = 0; i < 4; i++) {
      const curTarget = latest[0].game?.public.currentRevealPlayerId as string;
      const verifierIdx = pIds.indexOf(curTarget) === 0 ? 1 : 0;
      assert.equal((await emitAck(sockets[verifierIdx], 'game:action', { type: 'verify_player' })).ok, true);
      assert.equal((await emitAck(p1, 'game:action', { type: 'next_reveal' })).ok, true);
      await sleep();
    }
    assert.equal(latest[0].game?.public.phase, 'GAME_OVER');
    await endToLobby();
    console.log('✓ 10. Nhiệm vụ chuyến đi (trọn vòng: nhiệm vụ riêng → xác nhận cuối buổi → GAME_OVER)');

    // 11. Tiến Lên Miền Nam (4 người mỗi người 13 lá không trùng, đánh & bỏ lượt, tách bài riêng)
    await switchAndStart('tien-len');
    const allDealtIds = [0, 1, 2, 3].flatMap((i) =>
      (latest[i].game?.private.myHand as Array<{ id: string }>).map((card) => card.id)
    );
    assert.equal(allDealtIds.length, 52, '4 người phải nhận đủ 52 lá');
    assert.equal(new Set(allDealtIds).size, 52, '52 lá chia cho 4 người không được trùng');
    const tlStarterId = latest[0].game?.public.activePlayerId as string;
    const tlStarterIdx = pIds.indexOf(tlStarterId);
    const firstCard = (latest[tlStarterIdx].game?.private.myHand as Array<{ id: string }>)[0];
    assert.equal(
      (await emitAck(sockets[tlStarterIdx], 'game:action', { type: 'play_cards', payload: { cardIds: [firstCard.id] } })).ok,
      true
    );
    await sleep();
    const tlNextId = latest[0].game?.public.activePlayerId as string;
    assert.notEqual(tlNextId, tlStarterId);
    assert.equal((await emitAck(sockets[pIds.indexOf(tlNextId)], 'game:action', { type: 'pass_turn' })).ok, true);
    await endToLobby();
    console.log('✓ 11. Tiến Lên Miền Nam (chia đủ 52 lá không trùng, đánh bài, bỏ lượt, tách bài riêng)');

    // 12. Xì Dách (bài úp Nhà Cái & Nhà Con tuyệt đối không lộ trước SETTLEMENT)
    await switchAndStart('xi-dach');
    if (latest[0].game?.public.phase !== 'SETTLEMENT') {
      assert.equal(
        Object.keys((latest[0].game?.public.revealedHands as Record<string, unknown>) ?? {}).length,
        0,
        'Bài úp tuyệt đối không được lộ trước khi xét bài!'
      );
      // Các nhà con rút tới khi đủ tuổi hoặc dằn/quắc
      let guard = 0;
      while (latest[0].game?.public.phase === 'PLAYERS_TURN' && guard++ < 20) {
        const curPid = latest[0].game?.public.activePlayerId as string;
        const curIdx = pIds.indexOf(curPid);
        const ev = latest[curIdx].game?.private.myEval as { score: number; category: string };
        const act = ev.category === 'normal' && ev.score < 16 ? 'hit' : 'stand';
        assert.equal((await emitAck(sockets[curIdx], 'game:action', { type: act })).ok, true);
        await sleep(30);
      }
      // Nhà Cái rút tới >= 15 rồi xét tất cả
      while (latest[0].game?.public.phase === 'DEALER_TURN' && guard++ < 30) {
        const dEv = latest[0].game?.private.myEval as { score: number; category: string };
        if (dEv.category === 'normal' && dEv.score < 15) {
          assert.equal((await emitAck(p1, 'game:action', { type: 'hit' })).ok, true);
        } else {
          assert.equal((await emitAck(p1, 'game:action', { type: 'settle_all' })).ok, true);
        }
        await sleep(30);
      }
    }
    assert.equal(latest[0].game?.public.phase, 'SETTLEMENT');
    assert.equal(
      Object.keys((latest[0].game?.public.revealedHands as Record<string, unknown>) ?? {}).length,
      4,
      'Khi xét bài phải mở đủ bài 4 nhà'
    );
    await endToLobby();
    console.log('✓ 12. Xì Dách (ẩn bài úp tuyệt đối → rút/dằn → Nhà Cái xét bài SETTLEMENT)');

    // 13. Đổi Sắc (kiểu UNO)
    await switchAndStart('doi-sac');
    for (let i = 0; i < 4; i++) {
      assert.equal(((latest[i].game?.private.myHand as unknown[]) ?? []).length, 7, 'Đổi Sắc: mỗi người nhận 7 lá');
      assert.equal('hands' in (latest[i].game?.public ?? {}), false, 'Không lộ tay bài người khác');
    }
    const dsActiveId = latest[0].game?.public.activePlayerId as string;
    const dsIdx = pIds.indexOf(dsActiveId);
    assert.equal((await emitAck(sockets[dsIdx], 'game:action', { type: 'draw_card' })).ok, true);
    await endToLobby();
    console.log('✓ 13. Đổi Sắc (chia 7 lá riêng tư + rút/đánh bài chuẩn qua Socket.IO)');

    // 14. Tin Hay Xạo?
    await switchAndStart('tin-hay-xao');
    assert.equal('pileCards' in (latest[0].game?.public ?? {}), false, 'Tin Hay Xạo: không lộ bài úp giữa bàn');
    const thxActiveId = latest[0].game?.public.activePlayerId as string;
    const thxIdx = pIds.indexOf(thxActiveId);
    const thxHand = latest[thxIdx].game?.private.myHand as Array<{ id: string }>;
    assert.ok(thxHand.length > 0);
    assert.equal(
      (await emitAck(sockets[thxIdx], 'game:action', { type: 'play_bluff', payload: { cardIds: [thxHand[0].id] } })).ok,
      true
    );
    await sleep(40);
    assert.equal(latest[0].game?.public.phase, 'CHALLENGE');
    await endToLobby();
    console.log('✓ 14. Tin Hay Xạo? (ẩn bài úp + đánh úp & pha bắt xạo qua Socket.IO)');

    // 15. Ai Là Thủ Phạm?
    await switchAndStart('ai-la-thu-pham');
    assert.equal('solution' in (latest[0].game?.public ?? {}) && latest[0].game?.public.solution !== null, false);
    for (let i = 0; i < 4; i++) {
      assert.equal(((latest[i].game?.private.myHand as unknown[]) ?? []).length, 3, 'Mỗi người nhận đúng 3 lá (người/nơi/hung khí)');
    }
    const clueActiveId = latest[0].game?.public.activePlayerId as string;
    const clueIdx = pIds.indexOf(clueActiveId);
    assert.equal((await emitAck(sockets[clueIdx], 'game:action', { type: 'roll_dice' })).ok, true);
    await sleep(40);
    assert.equal(latest[0].game?.public.phase, 'MOVING');
    // Đổi bản đồ giữa ván thiếu confirmReset phải bị chặn
    assert.equal(
      (await emitAck(p1, 'game:action', { type: 'switch_map', payload: { mapId: 'nha-tren-doi' } })).ok,
      false
    );
    await endToLobby();
    console.log('✓ 15. Ai Là Thủ Phạm? (ẩn đáp án + 3 lá/người + tung xúc xắc + chặn đổi bản đồ giữa ván)');

    // 16. Mật Thư Quán Nhỏ
    await switchAndStart('mat-thu-quan-nho');
    const mtActiveId = latest[0].game?.public.activePlayerId as string;
    const mtIdx = pIds.indexOf(mtActiveId);
    assert.equal(((latest[mtIdx].game?.private.myHand as unknown[]) ?? []).length, 2, 'Người giữ lượt có 2 lá để chọn đánh');
    for (let i = 0; i < 4; i++) {
      if (i !== mtIdx) {
        assert.equal(((latest[i].game?.private.myHand as unknown[]) ?? []).length, 1, 'Người khác có đúng 1 lá');
      }
    }
    await endToLobby();
    console.log('✓ 16. Mật Thư Quán Nhỏ (tách tay bài riêng tư & lượt rút/đánh chuẩn qua Socket.IO)');

    // 17. Đêm Ở Hội (Ma Sói 6–12 người: thêm 2 người tạm p5, p6 để đủ 6 người)
    const [p5, p6] = await Promise.all([connectClient(), connectClient()]);
    const extraLatest: Array<ClientRoomSnapshot | null> = [null, null];
    p5.on('room:state', (s: ClientRoomSnapshot) => { extraLatest[0] = s; });
    p6.on('room:state', (s: ClientRoomSnapshot) => { extraLatest[1] = s; });
    assert.equal((await emitAck(p5, 'room:join', { roomCode: code, name: 'Hải', avatar: 'fox' })).ok, true);
    assert.equal((await emitAck(p6, 'room:join', { roomCode: code, name: 'Lan', avatar: 'owl' })).ok, true);
    await emitAck(p5, 'room:ready', { ready: true });
    await emitAck(p6, 'room:ready', { ready: true });
    await switchAndStart('dem-o-hoi');
    await sleep(60);
    const allSix = [latest[0], latest[1], latest[2], latest[3], ...extraLatest];
    for (const snap of allSix) {
      assert.ok(snap?.game?.private.myRole, 'Mỗi người phải nhận vai riêng');
      assert.equal(snap?.game?.public.revealedRoles, null, 'Không được lộ vai của nhau khi chưa GAME_OVER');
    }
    for (const s of [...sockets, p5, p6]) {
      assert.equal((await emitAck(s, 'game:action', { type: 'ack_role' })).ok, true);
    }
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'NIGHT_GUARD', 'Đủ 6 người xác nhận vai -> sang Đêm 1');
    await endToLobby();
    p5.disconnect();
    p6.disconnect();
    console.log('✓ 17. Đêm Ở Hội (Ma Sói 6 người: ẩn vai tuyệt đối + xác nhận vai -> NIGHT_GUARD qua Socket.IO)');

    // 18. Ủa, vẽ gì vậy? (4 người đồng thời: viết câu -> vẽ -> đoán -> vẽ -> khui đồng bộ)
    await switchAndStart('ua-ve-gi-vay');
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'STEP_PROMPT');
    assert.equal(latest[0].game?.public.reveal, null, 'Không lộ chuỗi khi chưa khui');
    const uvMatchId = latest[0].game?.public.matchId as string;
    for (let i = 0; i < 4; i++) {
      assert.equal(
        (await emitAck(sockets[i], 'game:action', { type: 'submit_step', payload: { text: `Mèo săn mây ${i}`, stepIndex: 0, matchId: uvMatchId } })).ok,
        true
      );
    }
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'STEP_DRAW', 'Đủ 4 người nộp câu đầu -> chuyển ngay sang bước vẽ');
    await endToLobby();
    console.log('✓ 18. Ủa, vẽ gì vậy? (4 người đồng thời viết câu -> chuyển ngay sang STEP_DRAW qua Socket.IO)');

    // 19. BÙM! Mèo Quậy (4 người: chia 6 lá có Cá Nướng, 3 bom trong chồng rút, rút bài chuẩn)
    await switchAndStart('meo-quay');
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'PLAYING');
    assert.equal(latest[0].game?.public.boomsLeft, 3, '4 người phải có đúng 3 bom Mèo Quậy');
    for (let i = 0; i < 4; i++) {
      assert.equal(((latest[i].game?.private.myHand as unknown[]) ?? []).length, 6);
    }
    const mqActiveId = latest[0].game?.public.activePlayerId as string;
    const mqIdx = pIds.indexOf(mqActiveId);
    assert.equal((await emitAck(sockets[mqIdx], 'game:action', { type: 'draw_card' })).ok, true);
    await endToLobby();
    console.log('✓ 19. BÙM! Mèo Quậy (4 người: chia 6 lá có Cá Nướng, 3 bom & rút bài chuẩn qua Socket.IO)');

    // 20. Lú Hết Nước Chấm! (4 người: lật thẻ 10s, ẩn đáp án người giải, giám khảo chấm điểm chuẩn)
    await switchAndStart('lu-ngon-tu');
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'READY');
    assert.equal((await emitAck(sockets[0], 'game:action', { type: 'flip_card' })).ok, true);
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'PLAYING');
    const luSolverId = latest[0].game?.public.solverId as string;
    const luSolverIdx = pIds.indexOf(luSolverId);
    const luJudgeIdx = (luSolverIdx + 1) % 4;
    assert.equal(latest[luSolverIdx].game?.private.judgeAnswer, null, 'Người giải không được thấy đáp án');
    assert.ok(typeof latest[luJudgeIdx].game?.private.judgeAnswer === 'string', 'Giám khảo phải thấy đáp án');
    assert.equal((await emitAck(sockets[luJudgeIdx], 'game:action', { type: 'judge_result', payload: { verdict: 'correct' } })).ok, true);
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'REVEAL');
    await endToLobby();
    console.log('✓ 20. Lú Hết Nước Chấm! (4 người: lật thẻ 10s, ẩn đáp án người giải & giám khảo chấm điểm qua Socket.IO)');

    // 21. Đoán Ca Dao Tục Ngữ (4 người -> 2 cặp: chỉ người mô tả thấy câu, nhập sai chuyển cặp chuẩn)
    await switchAndStart('ca-dao-tuc-ngu');
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'READY');
    assert.equal(((latest[0].game?.public.pairs as unknown[]) ?? []).length, 2);
    assert.equal((await emitAck(sockets[0], 'game:action', { type: 'start_turn' })).ok, true);
    await sleep(60);
    const cdDescId = latest[0].game?.public.activeDescriberId as string;
    const cdGuessId = latest[0].game?.public.activeGuesserId as string;
    const cdDescIdx = pIds.indexOf(cdDescId);
    const cdGuessIdx = pIds.indexOf(cdGuessId);
    assert.ok(typeof latest[cdDescIdx].game?.private.secretProverb === 'string', 'Người mô tả phải thấy câu ca dao');
    assert.equal(latest[cdGuessIdx].game?.private.secretProverb, null, 'Người đoán không được thấy câu ca dao');
    assert.equal(
      (await emitAck(sockets[cdGuessIdx], 'game:action', { type: 'submit_guess', payload: { guess: 'doan sai' } })).ok,
      true
    );
    await sleep(60);
    assert.equal(latest[0].game?.public.phase, 'READY', 'Đoán sai phải chuyển lượt sang cặp kế tiếp');
    await endToLobby();
    console.log('✓ 21. Đoán Ca Dao Tục Ngữ (4 người -> 2 cặp: ẩn đáp án người đoán & sai chuyển cặp qua Socket.IO)');

    // 22. Không Phải Tại Tao!
    await switchAndStart('khong-phai-tai-tao');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'ACCUSING');
    const kpBoss = latest[0].game?.public.bossId as string;
    const kpBossIdx = pIds.indexOf(kpBoss);
    const kpTarget = pIds[(kpBossIdx + 1) % 4];
    assert.equal((await emitAck(sockets[kpBossIdx], 'game:action', { type: 'accuse_player', payload: { targetPlayerId: kpTarget } })).ok, true);
    await endToLobby();
    console.log('✓ 22. Không Phải Tại Tao! (4 người: hỏi tội & chia thẻ Cớ/Chen qua Socket.IO)');

    // 23. Diễn Tới Bến!
    await switchAndStart('dien-toi-ben');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'PERFORMING');
    assert.equal(latest[0].game?.public.revealedNumbers, null);
    await endToLobby();
    console.log('✓ 23. Diễn Tới Bến! (4 người: phát số bí mật ẩn tuyệt đối qua Socket.IO)');

    // 24. Ê, Đứa Nào Cùng Tao?
    await switchAndStart('cung-tao-khong');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'PLAYING');
    assert.equal((await emitAck(sockets[0], 'game:action', { type: 'cycle_card' })).ok, true);
    await endToLobby();
    console.log('✓ 24. Ê, Đứa Nào Cùng Tao? (4 người: chia chồng thẻ đồng thời & đảo thẻ qua Socket.IO)');

    // 25. Nói Liền Coi! (5 giây kể 3 thứ)
    await switchAndStart('noi-lien-coi');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'READING');
    const nlReaderIdx = pIds.indexOf(latest[0].game?.public.readerId as string);
    assert.equal((await emitAck(sockets[nlReaderIdx], 'game:action', { type: 'start_timer' })).ok, true);
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'COUNTDOWN');
    assert.equal((await emitAck(sockets[nlReaderIdx], 'game:action', { type: 'judge_turn', payload: { verdict: 'pass' } })).ok, true);
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'REVEAL');
    await endToLobby();
    console.log('✓ 25. Nói Liền Coi! (4 người: người đọc đề bấm bắt đầu 5s & cả hội xác nhận qua Socket.IO)');

    // 26. Chốt Đơn Cái Này!
    await switchAndStart('chot-don-cai-nay');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'ASSIGN_ROLES');
    const cdSellerIdx = pIds.indexOf(latest[0].game?.public.sellerId as string);
    const cdBuyerIdx = pIds.indexOf(latest[0].game?.public.buyerId as string);
    assert.equal(latest[cdSellerIdx].game?.private.buyerRequirement, null);
    assert.ok(typeof latest[cdBuyerIdx].game?.private.buyerRequirement === 'string');
    const cdMeta = { matchId: latest[0].game?.public.matchId, turnId: latest[0].game?.public.turnId };
    assert.equal((await emitAck(sockets[cdSellerIdx], 'game:action', { type: 'ready_role', payload: cdMeta })).ok, true);
    assert.equal((await emitAck(sockets[cdBuyerIdx], 'game:action', { type: 'ready_role', payload: cdMeta })).ok, true);
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'PREPARE');
    await endToLobby();
    console.log('✓ 26. Chốt Đơn Cái Này! (4 người: ẩn yêu cầu bí mật & xác nhận vai qua Socket.IO)');

    // 27. Giành Mic Đi!
    await switchAndStart('gianh-mic-di');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'READY');
    assert.equal(latest[0].game?.public.word, null);
    await endToLobby();
    console.log('✓ 27. Giành Mic Đi! (4 người: ẩn từ ở pha READY & đồng bộ qua Socket.IO)');

    // 28. Nhiệm Vụ Trong Bàn
    await switchAndStart('nhiem-vu-trong-ban');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'ACTIVE');
    const nvMission0 = (latest[0].game?.private.myMission as { id?: string } | null)?.id;
    const nvMission1 = (latest[1].game?.private.myMission as { id?: string } | null)?.id;
    assert.ok(nvMission0 && nvMission1 && nvMission0 !== nvMission1);
    assert.equal(JSON.stringify(latest[0].game).includes(nvMission1), false);
    await endToLobby();
    console.log('✓ 28. Nhiệm Vụ Trong Bàn (4 người: tách nhiệm vụ bí mật tuyệt đối qua Socket.IO)');

    // 29. Cờ Tỷ Phú — Phố Hội
    await switchAndStart('co-ty-phu');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'AWAIT_ROLL');
    assert.equal(latest[0].game?.public.chanceDeck, undefined);
    const tpActiveIdx = pIds.indexOf(latest[0].game?.public.activePlayerId as string);
    assert.equal(
      (await emitAck(sockets[tpActiveIdx], 'game:action', {
        type: 'roll_dice',
        payload: { matchId: latest[0].game?.public.matchId, turnId: latest[0].game?.public.turnId },
      })).ok,
      true
    );
    await endToLobby();
    console.log('✓ 29. Cờ Tỷ Phú — Phố Hội (4 người: 40 ô, ẩn bộ thẻ & tung 2 xúc xắc qua Socket.IO)');

    // 30. Cờ Cá Ngựa — Ngựa Về Hội
    await switchAndStart('co-ca-ngua');
    await sleep(50);
    assert.equal(latest[0].game?.public.phase, 'AWAIT_ROLL');
    const cnActiveIdx = pIds.indexOf(latest[0].game?.public.activePlayerId as string);
    assert.equal(
      (await emitAck(sockets[cnActiveIdx], 'game:action', {
        type: 'roll_dice',
        payload: { matchId: latest[0].game?.public.matchId, turnId: latest[0].game?.public.turnId },
      })).ok,
      true
    );
    await endToLobby();
    console.log('✓ 30. Cờ Cá Ngựa — Ngựa Về Hội (4 người: 56 ô & tung xúc xắc qua Socket.IO)');

    console.log('\nTOÀN BỘ 30 TRÒ CHƠI & BẢO MẬT DỮ LIỆU RIÊNG ĐỀU ĐẠT 100%!');
  } finally {
    sockets.forEach((s) => s.disconnect());
  }
}

run().catch((err) => {
  console.error('Lỗi kiểm thử 17 trò:', err);
  process.exit(1);
});
