import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  addDays, conflicts, DEPOSIT, depositSplit, discountFor, EQUIPMENT, minPrice, SEAT_THRESHOLD, FEE_RATE, periodDates, quote, TERMS, todayKST, weekdayOf,
  type Mode, type Status,
} from "./logic.ts";
import { ensureSamples, insertRow, seed } from "./seed.ts";

export type DB = Database.Database;

export type User = { id: string; name: string; role: "renter" | "host"; brand: string; default_menu: string; intro: string };
export type Photo = { src: string; caption: string };
export type Cafe = {
  id: string; host_id: string; name: string; area: string; district: string; tagline: string; description: string;
  photos: Photo[]; weekdays: number[]; open: string; close: string; price: number;
  equipment_ok: string[]; equipment_no: string[]; allowed_menu: string; rules: string[]; seats: number; verified: number;
  area_m2: number; single_day: number; long_discount: number; dine_in: number; takeout: number; bring: string[]; public_location: string;
  location_note: string; // 입지 특성
  lat: number | null; lng: number | null; address: string; address_detail: string; // address '' + lat = 시연용 위치
  request_key: string | null;
};
export type Booking = {
  id: number; cafe_id: string; renter_id: string; dates: string[]; brand: string; menu: string; equipment: string[];
  note: string; price: number; open: string; close: string; terms: string[]; count: number;
  mode: Mode; months: number; discount_rate: number; deposit: number; fee_rate: number;
  status: Status; conflict_dates: string[]; request_key: string; created_at: string;
};
export type Payment = { id: number; booking_id: number; status: "success" | "failed"; amount: number; created_at: string };
export type OpLog = { booking_id: number; date: string; checkin: string; checkout: string; photo: string; note: string; issue: number };
export type DepositStatus = "held" | "return_due" | "inspecting" | "returned";
export type Deposit = {
  booking_id: number; amount: number; status: DepositStatus; due_date: string | null;
  issue_reason: string; issue_photo: string; returned_at: string | null; // issue_* = 파손 내용·사진
  clean_fail: number; restore_fail: number; host_share: number; damage_amount: number | null;
};
export type Checkout = { booking_id: number; date: string; cleaned: number; restored: number };
export type Message = { id: number; booking_id: number; sender_id: string; body: string; created_at: string };
export type SalesLog = { booking_id: number; date: string; menu: string; prepared: number; sold: number; comment: string };
export type ShareCard = { token: string; booking_id: number; date: string; menu: string; photo: string };

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, role TEXT, brand TEXT, default_menu TEXT, intro TEXT);
CREATE TABLE IF NOT EXISTS cafes (
  id TEXT PRIMARY KEY, host_id TEXT REFERENCES users(id), name TEXT, area TEXT, district TEXT, tagline TEXT, description TEXT,
  photos TEXT, weekdays TEXT, open TEXT, close TEXT, price INTEGER, equipment_ok TEXT, equipment_no TEXT,
  allowed_menu TEXT, rules TEXT, seats INTEGER, verified INTEGER,
  area_m2 INTEGER, single_day INTEGER, long_discount INTEGER, dine_in INTEGER, takeout INTEGER, bring TEXT, public_location TEXT,
  location_note TEXT DEFAULT '', lat REAL, lng REAL, address TEXT DEFAULT '', address_detail TEXT DEFAULT '', request_key TEXT);
CREATE TABLE IF NOT EXISTS blocked_dates (cafe_id TEXT, date TEXT, reason TEXT, PRIMARY KEY (cafe_id, date));
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cafe_id TEXT, renter_id TEXT, dates TEXT, brand TEXT, menu TEXT, equipment TEXT,
  note TEXT, price INTEGER, open TEXT, close TEXT, terms TEXT, count INTEGER,
  mode TEXT, months INTEGER, discount_rate REAL, deposit INTEGER, fee_rate REAL, status TEXT,
  conflict_dates TEXT DEFAULT '[]', request_key TEXT UNIQUE, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS confirmed_dates (cafe_id TEXT, date TEXT, booking_id INTEGER, UNIQUE (cafe_id, date));
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER, status TEXT, amount INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS operation_logs (booking_id INTEGER, date TEXT, checkin TEXT, checkout TEXT, photo TEXT, note TEXT, issue INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS deposits (
  booking_id INTEGER PRIMARY KEY, amount INTEGER, status TEXT, due_date TEXT,
  issue_reason TEXT DEFAULT '', issue_photo TEXT DEFAULT '', returned_at TEXT,
  clean_fail INTEGER DEFAULT 0, restore_fail INTEGER DEFAULT 0, host_share INTEGER DEFAULT 0, damage_amount INTEGER);
CREATE TABLE IF NOT EXISTS chat_rooms (booking_id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, booking_id INTEGER, sender_id TEXT, body TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS chat_reads (booking_id INTEGER, user_id TEXT, last_read_id INTEGER, PRIMARY KEY (booking_id, user_id));
CREATE TABLE IF NOT EXISTS sales_logs (
  booking_id INTEGER, date TEXT, menu TEXT, prepared INTEGER, sold INTEGER, comment TEXT, PRIMARY KEY (booking_id, date));
CREATE TABLE IF NOT EXISTS share_cards (token TEXT PRIMARY KEY, booking_id INTEGER, date TEXT, menu TEXT, photo TEXT);
CREATE TABLE IF NOT EXISTS checkouts (booking_id INTEGER, date TEXT, cleaned INTEGER, restored INTEGER, PRIMARY KEY (booking_id, date));
`;

const TABLES = [
  "checkouts", "share_cards", "sales_logs", "chat_reads", "messages", "chat_rooms", "deposits",
  "operation_logs", "payments", "confirmed_dates", "bookings", "blocked_dates", "cafes", "users",
];

export function openDb(file: string): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  // Only the pre-12/7 demo DB (no long_discount) is rebuilt; later changes are additive so bookings survive.
  const cols = (t: string) => (db.prepare(`SELECT name FROM pragma_table_info('${t}')`).all() as { name: string }[]).map((c) => c.name);
  const cafeCols = cols("cafes");
  if (cafeCols.length && !cafeCols.includes("long_discount")) {
    for (const t of TABLES) db.exec(`DROP TABLE IF EXISTS ${t}`);
  }
  db.exec(SCHEMA);
  const addColumn = (t: string, col: string, def: string) => {
    if (!cols(t).includes(col)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${col} ${def}`);
  };
  addColumn("cafes", "location_note", "TEXT DEFAULT ''");
  addColumn("deposits", "clean_fail", "INTEGER DEFAULT 0");
  addColumn("deposits", "restore_fail", "INTEGER DEFAULT 0");
  addColumn("deposits", "host_share", "INTEGER DEFAULT 0");
  addColumn("deposits", "damage_amount", "INTEGER");
  addColumn("cafes", "lat", "REAL");
  addColumn("cafes", "lng", "REAL");
  addColumn("cafes", "address", "TEXT DEFAULT ''");
  addColumn("cafes", "address_detail", "TEXT DEFAULT ''");
  addColumn("cafes", "request_key", "TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS cafes_request_key ON cafes(request_key)"); // 등록 연타 → 한 곳만
  if (!db.prepare("SELECT 1 FROM users LIMIT 1").get()) seed(db);
  else ensureSamples(db);
  return db;
}

export function resetDb(db: DB) {
  db.transaction(() => {
    for (const t of TABLES) db.exec(`DELETE FROM ${t}`);
    db.exec("DELETE FROM sqlite_sequence");
    seed(db);
  })();
}

// One connection per process; survive dev hot reloads.
const g = globalThis as unknown as { __cafeDb?: DB };
export function getDb(): DB {
  return (g.__cafeDb ??= openDb(path.join(process.cwd(), "data", "cafe.db")));
}

// ---------- row mapping ----------
const J = (s: string) => JSON.parse(s);
const toCafe = (r: any): Cafe => ({
  ...r, photos: J(r.photos), weekdays: J(r.weekdays), equipment_ok: J(r.equipment_ok),
  equipment_no: J(r.equipment_no), rules: J(r.rules), bring: J(r.bring),
});
const toBooking = (r: any): Booking => ({
  ...r, dates: J(r.dates), equipment: J(r.equipment), terms: J(r.terms), conflict_dates: J(r.conflict_dates),
});

/** Money is always recomputed from the booking's own snapshot — later price/discount changes never apply backwards. */
export const quoteOf = (b: Booking) =>
  quote({ price: b.price, count: b.count, discountRate: b.discount_rate, deposit: b.deposit, feeRate: b.fee_rate });

// ---------- reads ----------
export const getUser = (db: DB, id: string) => db.prepare("SELECT * FROM users WHERE id = ?").get(id) as User | undefined;
export const listUsers = (db: DB) => db.prepare("SELECT * FROM users ORDER BY rowid").all() as User[];

export const listCafes = (db: DB) =>
  (db.prepare("SELECT * FROM cafes WHERE verified = 1 ORDER BY rowid").all() as any[]).map(toCafe);
export function getCafe(db: DB, id: string) {
  const r = db.prepare("SELECT * FROM cafes WHERE id = ?").get(id);
  return r ? toCafe(r) : undefined;
}
/** 사장님의 매장 전부(확인 중 포함), 등록 순. */
export const cafesOfHost = (db: DB, hostId: string) =>
  (db.prepare("SELECT * FROM cafes WHERE host_id = ? ORDER BY rowid").all(hostId) as any[]).map(toCafe);
/** 선택한 매장이 이 사장님 것일 때만. */
export function ownCafe(db: DB, hostId: string, cafeId: string) {
  const c = getCafe(db, cafeId);
  return c && c.host_id === hostId ? c : undefined;
}

export function blockedMap(db: DB, cafeId: string): Map<string, string> {
  const rows = db.prepare("SELECT date, reason FROM blocked_dates WHERE cafe_id = ?").all(cafeId) as { date: string; reason: string }[];
  return new Map(rows.map((r) => [r.date, r.reason]));
}
export function confirmedMap(db: DB, cafeId: string): Map<string, number> {
  const rows = db.prepare("SELECT date, booking_id FROM confirmed_dates WHERE cafe_id = ?").all(cafeId) as { date: string; booking_id: number }[];
  return new Map(rows.map((r) => [r.date, r.booking_id]));
}

export function getBooking(db: DB, id: number) {
  const r = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  return r ? toBooking(r) : undefined;
}
export const bookingsOfRenter = (db: DB, renterId: string) =>
  (db.prepare("SELECT * FROM bookings WHERE renter_id = ? ORDER BY id DESC").all(renterId) as any[]).map(toBooking);
export const bookingsOfCafe = (db: DB, cafeId: string) =>
  (db.prepare("SELECT * FROM bookings WHERE cafe_id = ? ORDER BY id DESC").all(cafeId) as any[]).map(toBooking);
export const paymentsOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM payments WHERE booking_id = ? ORDER BY id").all(bookingId) as Payment[];
export const opLogsOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM operation_logs WHERE booking_id = ? ORDER BY date").all(bookingId) as OpLog[];
export const depositOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM deposits WHERE booking_id = ?").get(bookingId) as Deposit | undefined;
export const salesOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM sales_logs WHERE booking_id = ? ORDER BY date").all(bookingId) as SalesLog[];

/** Dates of a not-yet-confirmed booking that got taken since it was submitted. */
export function staleDates(db: DB, b: Booking): string[] {
  if (b.status !== "pending" && b.status !== "approved") return [];
  return conflicts(b.dates, blockedMap(db, b.cafe_id).keys(), confirmedMap(db, b.cafe_id).keys());
}

/** Nearest confirmed rental day from today for a cafe. */
export function nextRental(db: DB, cafeId: string, today = todayKST()) {
  const r = db.prepare("SELECT date, booking_id FROM confirmed_dates WHERE cafe_id = ? AND date >= ? ORDER BY date LIMIT 1")
    .get(cafeId, today) as { date: string; booking_id: number } | undefined;
  return r && { date: r.date, booking: getBooking(db, r.booking_id)! };
}

// ---------- writes ----------
export type Result = { ok: true; id: number } | { ok: false; error: string; conflicts?: string[] };

export type ApplicationInput = {
  cafeId: string; renterId: string; mode: Mode; dates?: string[]; start?: string; months?: number;
  brand: string; menu: string; equipment: string[]; note: string; requestKey: string; today?: string;
};

export function createApplication(db: DB, input: ApplicationInput): Result {
  return db.transaction((): Result => {
    const existing = db.prepare("SELECT id FROM bookings WHERE request_key = ?").get(input.requestKey) as { id: number } | undefined;
    if (existing) return { ok: true, id: existing.id }; // double submit / refresh → same booking

    const cafe = getCafe(db, input.cafeId);
    if (!cafe) return { ok: false, error: "카페를 찾을 수 없어요." };
    if (!cafe.verified) return { ok: false, error: "아직 공개되지 않은 카페예요." };
    if (cafe.host_id === input.renterId) return { ok: false, error: "내 카페는 신청할 수 없어요." };
    if (!input.brand.trim() || !input.menu.trim()) return { ok: false, error: "브랜드명과 판매 메뉴를 입력해 주세요." };
    const today = input.today ?? todayKST();
    const blocked = [...blockedMap(db, cafe.id).keys()];
    const confirmed = [...confirmedMap(db, cafe.id).keys()];
    const taken = new Set([...blocked, ...confirmed]);

    let dates: string[];
    let months = 0;
    if (input.mode === "period") {
      months = Number(input.months);
      const start = input.start ?? "";
      if (![1, 2, 3].includes(months)) return { ok: false, error: "기간은 1·2·3개월 중에서 골라 주세요." };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start <= today || taken.has(start) || !cafe.weekdays.includes(weekdayOf(start))) {
        return { ok: false, error: "첫 이용일을 다시 선택해 주세요.", conflicts: start ? [start] : [] };
      }
      // Server recomputes the dates; renters can't hand-pick holes in a period (할인 기준 미정).
      dates = periodDates(start, months, blocked, confirmed);
    } else {
      if (!cafe.single_day) return { ok: false, error: "이 매장은 월 단위 정기 이용만 받아요." };
      dates = [...new Set(input.dates ?? [])].sort();
      const bad = dates.filter((d) => d <= today || taken.has(d) || !cafe.weekdays.includes(weekdayOf(d)));
      if (bad.length) return { ok: false, error: "선택한 날짜 중 이용할 수 없는 날이 있어요. 달력을 다시 확인해 주세요.", conflicts: bad };
    }
    if (dates.length === 0) return { ok: false, error: "이용할 날짜를 한 개 이상 선택해 주세요." };

    const info = db.prepare(
      `INSERT INTO bookings (cafe_id, renter_id, dates, brand, menu, equipment, note, price, open, close, terms, count,
         mode, months, discount_rate, deposit, fee_rate, status, request_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    ).run(
      cafe.id, input.renterId, JSON.stringify(dates), input.brand.trim(), input.menu.trim(), JSON.stringify(input.equipment),
      input.note.trim(), cafe.price, cafe.open, cafe.close, JSON.stringify([...cafe.rules, ...TERMS]), dates.length,
      input.mode, months, discountFor(input.mode, months, cafe.long_discount), DEPOSIT, FEE_RATE, input.requestKey,
    );
    return { ok: true, id: Number(info.lastInsertRowid) };
  })();
}

/** Host decision. Only a pending booking of the host's own cafe moves; repeats are no-ops. */
export function decide(db: DB, bookingId: number, hostId: string, approve: boolean): boolean {
  const r = db.prepare(
    `UPDATE bookings SET status = ? WHERE id = ? AND status = 'pending'
       AND cafe_id IN (SELECT id FROM cafes WHERE host_id = ?)`,
  ).run(approve ? "approved" : "rejected", bookingId, hostId);
  return r.changes > 0;
}

/**
 * Mock payment. Approval never locks dates; this re-checks every date right before
 * charging. Any conflict → nothing confirmed, nothing charged, no chat.
 * Success creates dates lock + payment + deposit + chat room exactly once.
 */
export function pay(db: DB, bookingId: number, renterId: string, simulateFail: boolean): Result {
  return db.transaction((): Result => {
    const b = getBooking(db, bookingId);
    if (!b || b.renter_id !== renterId) return { ok: false, error: "예약을 찾을 수 없어요." };
    if (b.status === "confirmed") return { ok: true, id: b.id }; // double click
    if (b.status !== "approved") return { ok: false, error: "결제할 수 있는 상태가 아니에요." };

    const bad = conflicts(b.dates, blockedMap(db, b.cafe_id).keys(), confirmedMap(db, b.cafe_id).keys());
    if (bad.length) {
      db.prepare("UPDATE bookings SET status = 'needs_reselect', conflict_dates = ? WHERE id = ?").run(JSON.stringify(bad), b.id);
      return { ok: false, error: "그 사이 다른 예약이 확정되었거나 사장님 일정이 생긴 날짜가 있어요.", conflicts: bad };
    }
    const q = quoteOf(b);
    if (simulateFail) {
      db.prepare("INSERT INTO payments (booking_id, status, amount) VALUES (?, 'failed', ?)").run(b.id, q.pay);
      return { ok: false, error: "결제가 승인되지 않았어요. 날짜는 잠기지 않았으니 다시 시도해 주세요." };
    }
    const lock = db.prepare("INSERT INTO confirmed_dates (cafe_id, date, booking_id) VALUES (?, ?, ?)");
    for (const d of b.dates) lock.run(b.cafe_id, d, b.id); // UNIQUE(cafe_id, date) is the last line of defense
    db.prepare("INSERT INTO payments (booking_id, status, amount) VALUES (?, 'success', ?)").run(b.id, q.pay);
    if (b.deposit > 0) db.prepare("INSERT OR IGNORE INTO deposits (booking_id, amount, status) VALUES (?, ?, 'held')").run(b.id, b.deposit);
    db.prepare("INSERT OR IGNORE INTO chat_rooms (booking_id) VALUES (?)").run(b.id);
    db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(b.id);
    return { ok: true, id: b.id };
  })();
}

/** Host toggles an exception day. Confirmed dates can't be overwritten. */
export function toggleBlocked(db: DB, cafeId: string, hostId: string, date: string): Result {
  const cafe = getCafe(db, cafeId);
  if (!cafe || cafe.host_id !== hostId) return { ok: false, error: "내 매장이 아니에요." };
  if (confirmedMap(db, cafeId).has(date)) return { ok: false, error: "예약이 확정된 날짜는 대여 불가로 바꿀 수 없어요." };
  const del = db.prepare("DELETE FROM blocked_dates WHERE cafe_id = ? AND date = ?").run(cafeId, date);
  if (del.changes === 0) db.prepare("INSERT INTO blocked_dates (cafe_id, date, reason) VALUES (?, ?, '사장님 일정')").run(cafeId, date);
  return { ok: true, id: 0 };
}

/** 장기 할인 on/off — affects only applications made afterwards (bookings keep their snapshot). */
export function setLongDiscount(db: DB, cafeId: string, hostId: string, on: boolean): boolean {
  return db.prepare("UPDATE cafes SET long_discount = ? WHERE id = ? AND host_id = ?").run(on ? 1 : 0, cafeId, hostId).changes > 0;
}

// ---------- 1:1 chat (opens only once payment confirmed the booking) ----------

export function chatRole(db: DB, bookingId: number, userId: string): "renter" | "host" | null {
  const b = getBooking(db, bookingId);
  if (!b) return null;
  if (b.renter_id === userId) return "renter";
  return getCafe(db, b.cafe_id)?.host_id === userId ? "host" : null;
}

export function canChat(db: DB, bookingId: number, userId: string): boolean {
  const room = db.prepare("SELECT 1 FROM chat_rooms WHERE booking_id = ?").get(bookingId);
  return !!room && getBooking(db, bookingId)?.status === "confirmed" && chatRole(db, bookingId, userId) !== null;
}

export const messagesOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM messages WHERE booking_id = ? ORDER BY id").all(bookingId) as Message[];

export function sendMessage(db: DB, bookingId: number, userId: string, body: string): Result {
  const text = body.trim().slice(0, 1000);
  if (!text) return { ok: false, error: "메시지를 입력해 주세요." };
  if (!canChat(db, bookingId, userId)) return { ok: false, error: "결제가 완료된 예약의 참여자만 대화할 수 있어요." };
  const r = db.prepare("INSERT INTO messages (booking_id, sender_id, body) VALUES (?, ?, ?)").run(bookingId, userId, text);
  markRead(db, bookingId, userId);
  return { ok: true, id: Number(r.lastInsertRowid) };
}

export function markRead(db: DB, bookingId: number, userId: string) {
  db.prepare(
    `INSERT INTO chat_reads (booking_id, user_id, last_read_id)
     VALUES (?, ?, (SELECT COALESCE(MAX(id), 0) FROM messages WHERE booking_id = ?))
     ON CONFLICT (booking_id, user_id) DO UPDATE SET last_read_id = excluded.last_read_id`,
  ).run(bookingId, userId, bookingId);
}

export function unreadCount(db: DB, bookingId: number, userId: string): number {
  const r = db.prepare(
    `SELECT COUNT(*) AS n FROM messages WHERE booking_id = ? AND sender_id != ?
       AND id > COALESCE((SELECT last_read_id FROM chat_reads WHERE booking_id = ? AND user_id = ?), 0)`,
  ).get(bookingId, userId, bookingId, userId) as { n: number };
  return r.n;
}

// ---------- 반납 · 보증금 ----------

export type ReturnCheck = { cleanFail: boolean; restoreFail: boolean; damage: { note: string; photo: string } | null };

/**
 * Host compares 입실·마감 사진 after the last round.
 * 청소·원상복구 미이행 → 보증금 50% 점주 / 50% 대여자 (한 번만). 파손 → 별도 합의 전까지 inspecting.
 */
export function confirmReturn(db: DB, bookingId: number, hostId: string, check: ReturnCheck, today = todayKST()): Result {
  const b = getBooking(db, bookingId);
  const d = depositOf(db, bookingId);
  if (!b || chatRole(db, bookingId, hostId) !== "host") return { ok: false, error: "내 매장의 예약이 아니에요." };
  if (!d || d.status !== "held") return { ok: false, error: "반납을 확인할 보증금이 없어요." };
  if (b.dates.at(-1)! >= today) return { ok: false, error: "마지막 이용일이 지난 뒤에 반납을 확인할 수 있어요." };
  if (check.damage && !check.damage.note.trim()) return { ok: false, error: "파손 내용을 적어 주세요." };
  const { host } = depositSplit(d.amount, check.cleanFail, check.restoreFail);
  db.prepare(
    `UPDATE deposits SET status = ?, due_date = ?, clean_fail = ?, restore_fail = ?, host_share = ?, issue_reason = ?, issue_photo = ?
     WHERE booking_id = ? AND status = 'held'`,
  ).run(check.damage ? "inspecting" : "return_due", addDays(today, 7), +check.cleanFail, +check.restoreFail, host,
    check.damage?.note.trim() ?? "", check.damage?.photo ?? "", bookingId);
  return { ok: true, id: bookingId };
}

/** 운영자 처리(시연): 보증금 정산 완료. 파손 건은 양측이 합의한 금액을 함께 기록한다(보증금과 별도). */
export function completeDeposit(db: DB, bookingId: number, today = todayKST(), damageAmount?: number): { ok: boolean; error?: string } {
  const d = depositOf(db, bookingId);
  if (!d || (d.status !== "return_due" && d.status !== "inspecting")) return { ok: false, error: "정산할 보증금이 없어요." };
  if (d.status === "inspecting" && !(Number.isInteger(damageAmount) && damageAmount! >= 0)) return { ok: false, error: "합의한 파손 배상액을 입력해 주세요." };
  db.prepare("UPDATE deposits SET status = 'returned', returned_at = ?, damage_amount = COALESCE(?, damage_amount) WHERE booking_id = ?")
    .run(today, d.status === "inspecting" ? damageAmount : null, bookingId);
  return { ok: true };
}

/** 대여자의 회차별 마감 확인: 직접 청소 완료 · 모든 물품 제자리 복귀. */
export function saveCheckout(
  db: DB, bookingId: number, renterId: string, date: string, cleaned: boolean, restored: boolean, today = todayKST(),
): Result {
  const b = getBooking(db, bookingId);
  if (!b || b.renter_id !== renterId || b.status !== "confirmed") return { ok: false, error: "내 확정 예약이 아니에요." };
  if (!b.dates.includes(date) || date > today) return { ok: false, error: "영업한 날에만 마감을 확인할 수 있어요." };
  db.prepare(
    `INSERT INTO checkouts VALUES (?, ?, ?, ?)
     ON CONFLICT (booking_id, date) DO UPDATE SET cleaned = excluded.cleaned, restored = excluded.restored`,
  ).run(bookingId, date, +cleaned, +restored);
  return { ok: true, id: bookingId };
}
export const checkoutsOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT * FROM checkouts WHERE booking_id = ?").all(bookingId) as Checkout[];

// ---------- 판매 기록 · 공유 카드 (대여자) ----------

export function saveSalesLog(
  db: DB, bookingId: number, renterId: string, log: Omit<SalesLog, "booking_id">, today = todayKST(),
): Result {
  const b = getBooking(db, bookingId);
  if (!b || b.renter_id !== renterId || b.status !== "confirmed") return { ok: false, error: "내 확정 예약이 아니에요." };
  if (!b.dates.includes(log.date) || log.date > today) return { ok: false, error: "영업을 마친 회차에만 기록할 수 있어요." };
  const prepared = Math.max(0, Math.floor(log.prepared) || 0);
  const sold = Math.min(prepared, Math.max(0, Math.floor(log.sold) || 0));
  db.prepare(
    `INSERT INTO sales_logs VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (booking_id, date) DO UPDATE SET menu = excluded.menu, prepared = excluded.prepared, sold = excluded.sold, comment = excluded.comment`,
  ).run(bookingId, log.date, log.menu.trim() || b.menu, prepared, sold, log.comment.trim().slice(0, 200));
  return { ok: true, id: bookingId };
}

const MAX_PHOTO = 900_000; // data URL chars — stays under the 1MB default Server Action body limit
const okPhoto = (p: string) => /^\/photos\/[\w-]+\.jpg$/.test(p) || (p.startsWith("data:image/jpeg;base64,") && p.length <= MAX_PHOTO);

export type CafeInput = {
  name: string; area: string; district: string; publicLocation: string; photo: string; weekdays: number[];
  open: string; close: string; equipment: string[]; menu: string; price: number; rules: string[];
  areaM2: number; seats: number; locationNote: string;
  requestKey: string; address: string; addressDetail: string; lat: number; lng: number;
};
type Pricing = { seats: number; price: number; locationNote: string };

/** 좌석 수 기준 최소 대여료. 등록·수정이 같은 검사를 쓴다. */
function pricingError(x: Pricing): string | null {
  if (!Number.isInteger(x.seats) || x.seats < 0) return "좌석 수를 확인해 주세요.";
  if (!Number.isInteger(x.price) || x.price <= 0) return "1회 대여료를 입력해 주세요.";
  const min = minPrice(x.seats);
  if (x.price < min) return `${SEAT_THRESHOLD}석 이상 매장은 1회 ${min.toLocaleString("ko-KR")}원부터예요.`;
  return null;
}

/** 사장님 계정이 매장을 등록한다(여러 곳 가능). 확인 중(verified = 0)으로 시작. 같은 requestKey는 한 곳만. */
export function registerCafe(db: DB, ownerId: string, x: CafeInput): { ok: true; id: string } | { ok: false; error: string } {
  const owner = getUser(db, ownerId);
  if (owner?.role !== "host") return { ok: false, error: "사장님 모드로 전환한 뒤 신청해 주세요." };
  const dup = x.requestKey && (db.prepare("SELECT id, host_id FROM cafes WHERE request_key = ?").get(x.requestKey) as { id: string; host_id: string } | undefined);
  if (dup) return dup.host_id === ownerId ? { ok: true, id: dup.id } : { ok: false, error: "다시 시도해 주세요." };
  const name = x.name.trim(), area = x.area.trim();
  if (!name || !area) return { ok: false, error: "카페 이름과 동네를 입력해 주세요." };
  if (!(x.lat >= 33 && x.lat <= 39 && x.lng >= 124 && x.lng <= 132)) return { ok: false, error: "매장 위치를 약도에서 선택해 주세요." };
  if (!x.address.trim()) return { ok: false, error: "도로명주소를 입력해 주세요." };
  const weekdays = [...new Set(x.weekdays)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (!weekdays.length) return { ok: false, error: "정기휴무일을 하나 이상 골라 주세요." };
  if (!/^\d{2}:\d{2}$/.test(x.open) || !/^\d{2}:\d{2}$/.test(x.close) || x.open >= x.close) return { ok: false, error: "대여 가능 시간을 확인해 주세요." };
  if (!Number.isInteger(x.areaM2) || x.areaM2 <= 0) return { ok: false, error: "면적을 입력해 주세요." };
  const pe = pricingError(x);
  if (pe) return { ok: false, error: pe };
  if (!okPhoto(x.photo)) return { ok: false, error: "대표 사진을 골라 주세요." };
  if (!x.menu.trim()) return { ok: false, error: "판매 가능한 메뉴를 입력해 주세요." };
  const id = "my-" + crypto.randomBytes(4).toString("hex");
  const S = JSON.stringify;
  insertRow(db, "cafes", {
    id, host_id: ownerId, name, area, district: x.district.trim(), tagline: x.menu.trim(), description: "",
    photos: S([{ src: x.photo, caption: "대표 사진" }]), weekdays: S(weekdays), open: x.open, close: x.close, price: x.price,
    equipment_ok: S(x.equipment.filter((e) => EQUIPMENT.includes(e))), equipment_no: "[]", allowed_menu: x.menu.trim(),
    rules: S(x.rules.map((r) => r.trim()).filter(Boolean)), seats: x.seats, verified: 0, area_m2: x.areaM2,
    single_day: 1, long_discount: 0, dine_in: 1, takeout: 1, bring: "[]", public_location: x.publicLocation.trim() || area,
    location_note: x.locationNote.trim(), lat: x.lat, lng: x.lng, address: x.address.trim(), address_detail: x.addressDetail.trim(),
    request_key: x.requestKey || null,
  });
  return { ok: true, id };
}

/** 점주가 선택한 매장의 좌석·입지 특성·대여료를 고친다. 이미 맺은 예약은 가격 스냅샷이라 영향 없음. */
export function updateCafePricing(db: DB, hostId: string, cafeId: string, x: Pricing): { ok: true } | { ok: false; error: string } {
  const cafe = ownCafe(db, hostId, cafeId);
  if (!cafe) return { ok: false, error: "내 매장이 아니에요." };
  const pe = pricingError(x);
  if (pe) return { ok: false, error: pe };
  db.prepare("UPDATE cafes SET seats = ?, price = ?, location_note = ? WHERE id = ?").run(x.seats, x.price, x.locationNote.trim(), cafe.id);
  return { ok: true };
}

/** 운영자 공개 승인 (시연): 확인 중 → 공개 중. */
export const approveCafe = (db: DB, cafeId: string) => db.prepare("UPDATE cafes SET verified = 1 WHERE id = ?").run(cafeId).changes > 0;

export function createShareCard(
  db: DB, bookingId: number, renterId: string, card: { date: string; menu: string; photo: string },
): { ok: true; token: string } | { ok: false; error: string } {
  const b = getBooking(db, bookingId);
  if (!b || b.renter_id !== renterId || b.status !== "confirmed") return { ok: false, error: "내 확정 예약만 공유할 수 있어요." };
  if (!b.dates.includes(card.date)) return { ok: false, error: "확정된 영업일을 골라 주세요." };
  if (!okPhoto(card.photo)) return { ok: false, error: "사진을 다시 골라 주세요." };
  const token = crypto.randomBytes(6).toString("base64url");
  db.prepare("INSERT INTO share_cards VALUES (?, ?, ?, ?, ?)").run(token, bookingId, card.date, card.menu.trim() || b.menu, card.photo);
  return { ok: true, token };
}

/** Public view: only what a customer needs. No money, no chat, no renter identity beyond the brand. */
export function publicShare(db: DB, token: string) {
  const s = db.prepare("SELECT * FROM share_cards WHERE token = ?").get(token) as ShareCard | undefined;
  if (!s) return undefined;
  const b = getBooking(db, s.booking_id)!;
  const c = getCafe(db, b.cafe_id)!;
  return { token, menu: s.menu, photo: s.photo, date: s.date, open: b.open, close: b.close, brand: b.brand, cafe: c.name, location: c.public_location };
}
export const sharesOf = (db: DB, bookingId: number) =>
  db.prepare("SELECT token, date, menu FROM share_cards WHERE booking_id = ? ORDER BY rowid DESC").all(bookingId) as Pick<ShareCard, "token" | "date" | "menu">[];
