import fs from 'node:fs/promises';
import path from 'node:path';
import type { RoomInternal } from './types.js';

export type SerializedRoom = Omit<RoomInternal, 'processedActionIds'> & {
  processedActionIds: string[];
};

export interface RoomStore {
  readonly kind: 'upstash-redis' | 'file';
  readonly location: string;
  loadAll(): Promise<SerializedRoom[]>;
  saveAll(rooms: SerializedRoom[]): Promise<void>;
}

export function serializeRoom(room: RoomInternal): SerializedRoom {
  const { processedActionIds, ...rest } = room;
  return {
    ...rest,
    processedActionIds: Array.from(processedActionIds).slice(-200),
  };
}

export function deserializeRoom(raw: SerializedRoom, now = Date.now()): RoomInternal {
  return {
    ...raw,
    // Sau khi server khởi động lại, đánh dấu tất cả socket cũ là ngoại tuyến để client tự room:reconnect
    players: raw.players.map((p) => ({
      ...p,
      socketId: null,
      connected: false,
      disconnectedAt: p.disconnectedAt ?? now,
    })),
    processedActionIds: new Set(Array.isArray(raw.processedActionIds) ? raw.processedActionIds : []),
  };
}

/**
 * Lưu trữ cục bộ bằng file JSON nguyên tử (ghi .tmp rồi rename) —
 * không cần cài dịch vụ ngoài, không hỏng file khi tắt đột ngột.
 */
export class FileRoomStore implements RoomStore {
  public readonly kind = 'file' as const;
  public readonly location: string;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.location = path.resolve(filePath);
  }

  public async loadAll(): Promise<SerializedRoom[]> {
    try {
      const content = await fs.readFile(this.location, 'utf8');
      const parsed = JSON.parse(content) as { version?: number; rooms?: SerializedRoom[] };
      if (!parsed || !Array.isArray(parsed.rooms)) return [];
      return parsed.rooms;
    } catch (err: any) {
      if (err && err.code === 'ENOENT') return [];
      console.error('[HỘI persistence] Không đọc được snapshot cục bộ:', err);
      return [];
    }
  }

  public async saveAll(rooms: SerializedRoom[]): Promise<void> {
    const payload = JSON.stringify(
      { version: 1, savedAt: Date.now(), rooms },
      null,
      0
    );
    const tmpPath = `${this.location}.tmp`;
    const run = async () => {
      await fs.mkdir(path.dirname(this.location), { recursive: true });
      await fs.writeFile(tmpPath, payload, 'utf8');
      await fs.rename(tmpPath, this.location);
    };
    this.writeChain = this.writeChain.then(run, run);
    await this.writeChain;
  }
}

/**
 * Lưu trữ đám mây bằng Upstash Redis REST API (dùng sẵn fetch của Node 20, không cần cài thêm package).
 * Kích hoạt tự động khi có UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.
 */
export class UpstashRedisRoomStore implements RoomStore {
  public readonly kind = 'upstash-redis' as const;
  public readonly location: string;
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly key: string;
  private readonly ttlSeconds: number;

  constructor(params: { url: string; token: string; key?: string; ttlSeconds?: number }) {
    this.baseUrl = params.url.replace(/\/+$/, '');
    this.token = params.token;
    this.key = params.key ?? 'hoi:rooms:snapshot';
    this.ttlSeconds = params.ttlSeconds ?? 48 * 60 * 60; // 48 giờ (phù hợp Nhiệm vụ chuyến đi)
    this.location = `${this.baseUrl}/${this.key}`;
  }

  public async loadAll(): Promise<SerializedRoom[]> {
    try {
      const res = await fetch(`${this.baseUrl}/get/${encodeURIComponent(this.key)}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
      if (!res.ok) {
        console.error('[HỘI persistence] Upstash GET thất bại:', res.status);
        return [];
      }
      const body = (await res.json()) as { result?: string | null };
      if (!body.result) return [];
      const parsed = JSON.parse(body.result) as { version?: number; rooms?: SerializedRoom[] };
      return Array.isArray(parsed.rooms) ? parsed.rooms : [];
    } catch (err) {
      console.error('[HỘI persistence] Lỗi đọc Upstash Redis:', err);
      return [];
    }
  }

  public async saveAll(rooms: SerializedRoom[]): Promise<void> {
    try {
      const value = JSON.stringify({ version: 1, savedAt: Date.now(), rooms });
      const res = await fetch(`${this.baseUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([['SET', this.key, value, 'EX', String(this.ttlSeconds)]]),
      });
      if (!res.ok) {
        console.error('[HỘI persistence] Upstash SET thất bại:', res.status);
      }
    } catch (err) {
      console.error('[HỘI persistence] Lỗi ghi Upstash Redis:', err);
    }
  }
}

export function createRoomStoreFromEnv(defaultFilePath: string): RoomStore {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (redisUrl && redisToken) {
    return new UpstashRedisRoomStore({ url: redisUrl, token: redisToken });
  }
  const filePath = process.env.DATA_FILE?.trim() || defaultFilePath;
  return new FileRoomStore(filePath);
}
