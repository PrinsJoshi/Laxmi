import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { withLock } from "@/lib/mutex";
import type { BookingRecord, NewBookingRecord, NotificationLog, Store } from "@/lib/types";

interface State {
  bookings: BookingRecord[];
  settings: Record<string, unknown>;
  logs: NotificationLog[];
}

const empty = (): State => ({ bookings: [], settings: {}, logs: [] });

/**
 * Shared implementation for the in-memory store (tests) and the JSON-file store (local
 * development without Google credentials). Behaves like the Sheets store: bookings are
 * append-only, `seq` is the insertion order.
 */
abstract class JsonStore implements Store {
  abstract readonly driver: "file" | "memory";
  protected abstract load(): Promise<State>;
  protected abstract save(state: State): Promise<void>;
  private readonly lockKey = `json-store:${Math.random().toString(36).slice(2)}`;

  private tx<T>(fn: (s: State) => T | Promise<T>, write: boolean): Promise<T> {
    return withLock(this.lockKey, async () => {
      const state = await this.load();
      const result = await fn(state);
      if (write) await this.save(state);
      return result;
    });
  }

  listBookings() {
    return this.tx((s) => s.bookings.map((b) => ({ ...b })), false);
  }

  appendBooking(record: NewBookingRecord) {
    return this.tx((s) => {
      const saved: BookingRecord = { ...record, seq: s.bookings.length + 1 };
      s.bookings.push(saved);
      return { ...saved };
    }, true);
  }

  updateBooking(bookingId: string, patch: Partial<NewBookingRecord>) {
    return this.tx((s) => {
      const i = s.bookings.findIndex((b) => b.bookingId === bookingId);
      if (i < 0) return null;
      s.bookings[i] = { ...s.bookings[i], ...patch, seq: s.bookings[i].seq };
      return { ...s.bookings[i] };
    }, true);
  }

  readSettings() {
    return this.tx((s) => JSON.parse(JSON.stringify(s.settings)) as Record<string, unknown>, false);
  }

  writeSetting(key: string, value: unknown) {
    return this.tx((s) => {
      s.settings[key] = JSON.parse(JSON.stringify(value));
    }, true);
  }

  appendLog(entry: NotificationLog) {
    return this.tx((s) => {
      s.logs.push({ ...entry });
    }, true);
  }

  listLogs(limit = 200) {
    return this.tx((s) => [...s.logs].reverse().slice(0, limit), false);
  }

  updateLog(id: string, patch: Partial<NotificationLog>) {
    return this.tx((s) => {
      const i = s.logs.findIndex((l) => l.id === id);
      if (i < 0) return null;
      s.logs[i] = { ...s.logs[i], ...patch, id };
      return { ...s.logs[i] };
    }, true);
  }
}

export class MemoryStore extends JsonStore {
  readonly driver = "memory" as const;
  private state: State = empty();
  protected async load() {
    return this.state;
  }
  protected async save(state: State) {
    this.state = state;
  }
}

export class FileStore extends JsonStore {
  readonly driver = "file" as const;
  constructor(private readonly file: string = path.join(process.cwd(), ".data", "store.json")) {
    super();
  }
  protected async load(): Promise<State> {
    try {
      const raw = await fs.readFile(this.file, "utf8");
      return { ...empty(), ...(JSON.parse(raw) as Partial<State>) };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return empty();
      throw e;
    }
  }
  protected async save(state: State) {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), "utf8");
    await fs.rename(tmp, this.file);
  }
}
