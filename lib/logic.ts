// Pure date/price rules. No imports so `node --test` and Next both load it as-is.

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2027-04" + 1(Mon) → every Monday in that month as "YYYY-MM-DD" (UTC math, no TZ drift). */
export function datesInMonth(month: string, weekday: number): string[] {
  const [y, m] = month.split("-").map(Number);
  const out: string[] = [];
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) break;
    if (dt.getUTCDay() === weekday) out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

/** Rentable = host's recurring weekday − blocked − already confirmed. */
export function availableDates(
  month: string,
  weekday: number,
  blocked: Iterable<string>,
  confirmed: Iterable<string>,
): string[] {
  const taken = new Set([...blocked, ...confirmed]);
  return datesInMonth(month, weekday).filter((d) => !taken.has(d));
}

/** Dates in `dates` that are no longer free. Empty = safe to confirm. */
export function conflicts(dates: string[], blocked: Iterable<string>, confirmed: Iterable<string>): string[] {
  const taken = new Set([...blocked, ...confirmed]);
  return dates.filter((d) => taken.has(d));
}

// ---------- 기간 (월 단위 정기 이용) ----------

/** Contract end = start + n months − 1 day. 3/1 + 2 → 4/30.
 *  ponytail: month-end starts (1/31 + 1) follow JS Date rollover; the real rule is an open decision (요청서 8장). */
export function periodEnd(start: string, months: number): string {
  const [y, m, d] = start.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + months, d - 1)).toISOString().slice(0, 10);
}

/** Every same-weekday date from start through periodEnd. */
export function periodAll(start: string, months: number): string[] {
  const end = periodEnd(start, months);
  const out: string[] = [];
  for (let t = Date.parse(start + "T00:00:00Z"); ; t += 7 * 86400_000) {
    const d = new Date(t).toISOString().slice(0, 10);
    if (d > end) return out;
    out.push(d);
  }
}

/** Rentable dates of a period: same weekday as start − blocked − confirmed. */
export function periodDates(start: string, months: number, blocked: Iterable<string>, confirmed: Iterable<string>): string[] {
  const taken = new Set([...blocked, ...confirmed]);
  return periodAll(start, months).filter((d) => !taken.has(d));
}

// ---------- 요금 ----------

export const DEPOSIT = 300_000; // 계약당 1회, 반환 예정 (12/7 기준 100,000원 → 300,000원)
export const FEE_RATE = 0.1; // 점주 부담, 할인 후 대여료 기준
export const LONG_DISCOUNT = 0.05; // 점주가 켠 매장 · 같은 요일 연속 2개월 이상

export type Mode = "dates" | "period";

export function discountFor(mode: Mode, months: number, cafeLongDiscount: boolean | number): number {
  return mode === "period" && months >= 2 && cafeLongDiscount ? LONG_DISCOUNT : 0;
}

/** One breakdown for every screen. Integer won throughout. */
export function quote(o: { price: number; count: number; discountRate: number; deposit: number; feeRate: number }) {
  const base = o.price * o.count;
  const discount = Math.round(base * o.discountRate);
  const rental = base - discount;
  const fee = Math.round(rental * o.feeRate);
  return { base, discount, rental, deposit: o.deposit, pay: rental + o.deposit, fee, payout: rental - fee };
}
export type Quote = ReturnType<typeof quote>;

export function weekdayOf(date: string): number {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + n, 1));
  return dt.toISOString().slice(0, 7);
}

export const won = (n: number) => n.toLocaleString("ko-KR") + "원";

export const todayKST = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

export function addDays(date: string, n: number): string {
  return new Date(Date.parse(date + "T00:00:00Z") + n * 86400_000).toISOString().slice(0, 10);
}

/** "2027-04-05" → "4월 5일 (월)" */
export function fmtDate(date: string, withWeekday = true): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일` + (withWeekday ? ` (${WEEKDAYS[weekdayOf(date)]})` : "");
}

/** "2027-04" → "2027년 4월" */
export function fmtMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}년 ${m}월`;
}

export type Status = "pending" | "approved" | "confirmed" | "rejected" | "needs_reselect";

export const STATUS_LABEL: Record<Status, string> = {
  pending: "승인 대기",
  approved: "승인됨 · 결제 대기",
  confirmed: "예약 확정",
  rejected: "거절됨",
  needs_reselect: "일정 재선택 필요",
};

export const TERMS = [
  "이용일 7일 전까지 취소하면 해당 회차 대여료 전액을 돌려받습니다.",
  "이용일 3~6일 전 취소는 50%, 2일 전부터는 환불되지 않습니다.",
  "매 이용일 영업을 마치면 대여자가 직접 청소하고, 사용하거나 옮긴 장비·집기·가구·비품을 이용 전 위치에 돌려놓습니다.",
  "청소·원상복구 중 하나라도 하지 않으면 보증금의 50%는 점주에게, 50%는 대여자에게 돌아갑니다(한 계약에 한 번만 적용).",
  "장비·비품이 파손되면 사진과 파손 내용을 확인한 뒤 수리비·배상액을 별도로 합의합니다.",
];

// ---------- 가격 기준 · 장비 · 보증금 정산 ----------

export const SEAT_THRESHOLD = 20;
/** 정확히 20석부터 1회 기본 대여료 200,000원 이상. 상권 할증은 점주가 최종 금액에 반영(할증률 미정). */
export const minPrice = (seats: number) => (seats >= SEAT_THRESHOLD ? 200_000 : 0);
export const pyeong = (m2: number) => Math.round(m2 / 3.3058);

/** "2그룹 에스프레소 머신" → "에스프레소 머신", "컨벡션 오븐" → "오븐": 검색·아이콘은 기본 장비명으로. */
export const equipBase = (name: string) => EQUIPMENT.find((e) => name.includes(e)) ?? name;
export const hasEquip = (list: string[], e: string) => list.some((x) => equipBase(x) === e);
const SHORT: Record<string, string> = { "에스프레소 머신": "머신", "핸드드립 세트": "드립 세트", "냉장 쇼케이스": "쇼케이스" };
/** 카드용 요약: 그라인더는 머신에 딸린 것으로 보고 뺀다. "머신·오븐" */
export const equipShort = (list: string[]) =>
  [...new Set(list.map(equipBase))].filter((e) => e !== "그라인더" || list.length === 1).slice(0, 2).map((e) => SHORT[e] ?? e).join("·");

/** 청소·원상복구 미이행은 둘 다여도 한 번만: 50% 점주 지급, 50% 대여자 반환. 파손 합의금은 별도. */
export function depositSplit(amount: number, cleanFail: boolean, restoreFail: boolean) {
  const host = cleanFail || restoreFail ? Math.round(amount / 2) : 0;
  return { host, renter: amount - host };
}

export const EQUIPMENT = ["에스프레소 머신", "그라인더", "제빙기", "블렌더", "오븐", "냉장 쇼케이스", "핸드드립 세트"];

/** 지도 핀 금액: 150000 → "15만 원/회", 85000 → "8.5만 원/회". */
export const manwon = (price: number) => `${+(price / 10000).toFixed(1)}만 원/회`;

/** 지도 검색 범위 "swLat,swLng,neLat,neLng". 잘못된 값이면 null(범위 조건 없음). */
export type Box = [number, number, number, number];
export function parseBox(s: string | undefined): Box | null {
  const b = (s ?? "").split(",").map(Number);
  return b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3] ? (b as Box) : null;
}
export const inBox = (c: { lat: number | null; lng: number | null }, b: Box) =>
  c.lat != null && c.lng != null && c.lat >= b[0] && c.lat <= b[2] && c.lng >= b[1] && c.lng <= b[3];
