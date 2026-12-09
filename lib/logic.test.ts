// Run: npm test  (Node 24 runs .ts directly). Mirrors 수정요청서 7장 체크리스트.
import { test } from "node:test";
import assert from "node:assert/strict";
import { periodAll, periodDates, periodEnd, quote, discountFor, DEPOSIT, FEE_RATE, depositSplit, hasEquip, equipShort, pyeong, manwon, inBox, parseBox } from "./logic.ts";
import { ensureSamples } from "./seed.ts";
import { boundsOf, findPlace } from "./places.ts";
import {
  openDb, createApplication, decide, pay, toggleBlocked, getBooking, paymentsOf, confirmedMap, quoteOf, canChat, sendMessage,
  messagesOf, unreadCount, markRead, depositOf, confirmReturn, completeDeposit, setLongDiscount, saveSalesLog, createShareCard,
  publicShare, registerCafe, approveCafe, listCafes, bookingsOfRenter, cafesOfHost, updateCafePricing, toggleBlocked as toggleBlockedFn, setLongDiscount as setLongDiscountFn, ownCafe, saveCheckout, getCafe,
  type ApplicationInput, type CafeInput,
} from "./db.ts";

const TODAY = "2026-12-07";
const openDbAgain = ensureSamples; // what openDb runs on an existing file
const CAFE = "hapjeong-alley"; // 월요일 · 150,000원 · 장기 할인 켬
const HOST = "host-hapjeong";
type DB = ReturnType<typeof openDb>;

const count = (db: DB, sql: string, ...args: unknown[]) => (db.prepare(sql).get(...args) as { n: number }).n;
function apply(db: DB, renterId: string, key: string, x: Partial<ApplicationInput>) {
  const r = createApplication(db, {
    cafeId: CAFE, renterId, mode: "dates", brand: "지민의 라테랩", menu: "흑임자 라테", equipment: [], note: "", requestKey: key, today: TODAY, ...x,
  });
  assert.ok(r.ok, JSON.stringify(r));
  return r.id;
}
const approveAndPay = (db: DB, id: number, renter = "jimin") => {
  decide(db, id, HOST, true);
  return pay(db, id, renter, false);
};

test("하루만 선택: 할인 없이 1회 대여료 + 보증금", () => {
  const db = openDb(":memory:");
  const id = apply(db, "jimin", "one", { dates: ["2027-03-01"] });
  const q = quoteOf(getBooking(db, id)!);
  assert.deepEqual([q.base, q.discount, q.deposit, q.pay], [150000, 0, 300000, 450000]);
});

test("3/1 시작 월요일: 1·2·3개월 → 5·9·14회, 3/15 제외 시 1개월 4회", () => {
  assert.deepEqual([1, 2, 3].map((m) => periodEnd("2027-03-01", m)), ["2027-03-31", "2027-04-30", "2027-05-31"]);
  assert.deepEqual([1, 2, 3].map((m) => periodAll("2027-03-01", m).length), [5, 9, 14]);
  assert.equal(periodDates("2027-03-01", 1, ["2027-03-15"], []).length, 4);
  assert.equal(periodDates("2027-03-01", 2, ["2027-03-15"], []).length, 8);

  const db = openDb(":memory:");
  toggleBlocked(db, CAFE, HOST, "2027-03-15");
  const id = apply(db, "jimin", "p1", { mode: "period", start: "2027-03-01", months: 1 });
  assert.equal(getBooking(db, id)!.count, 4);
  assert.equal(getBooking(db, id)!.dates.includes("2027-03-15"), false);
});

test("이용 가능일 0회면 신청 불가", () => {
  const db = openDb(":memory:");
  const r = createApplication(db, { cafeId: CAFE, renterId: "jimin", mode: "dates", dates: [], brand: "b", menu: "m", equipment: [], note: "", requestKey: "z", today: TODAY });
  assert.equal(r.ok, false);
});

test("할인 매장 2개월 8회: 결제 1,440,000 · 정산 1,026,000 / 할인 끈 매장은 할인 없음", () => {
  const q = quote({ price: 150000, count: 8, discountRate: discountFor("period", 2, 1), deposit: DEPOSIT, feeRate: FEE_RATE });
  assert.deepEqual(q, { base: 1200000, discount: 60000, rental: 1140000, deposit: 300000, pay: 1440000, fee: 114000, payout: 1026000 });

  const db = openDb(":memory:");
  toggleBlocked(db, CAFE, HOST, "2027-03-15");
  const on = quoteOf(getBooking(db, apply(db, "jimin", "on", { mode: "period", start: "2027-03-01", months: 2 }))!);
  assert.deepEqual([on.pay, on.payout], [1440000, 1026000]);

  setLongDiscount(db, CAFE, HOST, false);
  const off = quoteOf(getBooking(db, apply(db, "sua", "off", { mode: "period", start: "2027-03-01", months: 2 }))!);
  assert.deepEqual([off.discount, off.pay, off.payout], [0, 1500000, 1080000]);
  assert.equal(discountFor("dates", 3, 1), 0, "날짜 직접 선택은 할인 없음");
  assert.equal(discountFor("period", 1, 1), 0, "1개월은 할인 없음");
});

test("채팅: 승인 직후·결제 실패 후에는 닫힘, 결제 성공 후 참여자만 대화", () => {
  const db = openDb(":memory:");
  const id = apply(db, "jimin", "c1", { dates: ["2027-03-01"] });
  decide(db, id, HOST, true);
  assert.equal(canChat(db, id, "jimin"), false);
  assert.equal(pay(db, id, "jimin", true).ok, false);
  assert.equal(canChat(db, id, "jimin"), false);
  assert.equal(count(db, "SELECT COUNT(*) n FROM chat_rooms WHERE booking_id = ?", id), 0);

  assert.equal(pay(db, id, "jimin", false).ok, true);
  assert.ok(sendMessage(db, id, "jimin", "월요일 9시에 머신 사용법을 잠깐 알려주실 수 있을까요?").ok);
  assert.equal(unreadCount(db, id, HOST), 1);
  markRead(db, id, HOST);
  assert.equal(unreadCount(db, id, HOST), 0);
  assert.ok(sendMessage(db, id, HOST, "네, 9시에 뵐게요.").ok);
  assert.equal(messagesOf(db, id).length, 2);
  assert.equal(unreadCount(db, id, "jimin"), 1);

  for (const outsider of ["sua", "host-teahouse"]) {
    assert.equal(canChat(db, id, outsider), false);
    assert.equal(sendMessage(db, id, outsider, "hi").ok, false);
  }
});

test("결제 반복: 날짜 확정·결제·보증금·채팅방 각각 한 번 / 먼저 확정되면 재선택", () => {
  const db = openDb(":memory:");
  const a = apply(db, "jimin", "a", { mode: "period", start: "2027-03-01", months: 1 });
  const b = apply(db, "sua", "b", { dates: ["2027-03-22"] });
  decide(db, b, HOST, true);
  approveAndPay(db, a);
  assert.equal(pay(db, a, "jimin", false).ok, true);
  assert.equal(count(db, "SELECT COUNT(*) n FROM confirmed_dates WHERE booking_id = ?", a), 5);
  assert.equal(paymentsOf(db, a).filter((p) => p.status === "success").length, 1);
  assert.equal(count(db, "SELECT COUNT(*) n FROM deposits WHERE booking_id = ?", a), 1);
  assert.equal(count(db, "SELECT COUNT(*) n FROM chat_rooms WHERE booking_id = ?", a), 1);

  const rb = pay(db, b, "sua", false);
  assert.equal(rb.ok, false);
  assert.equal(getBooking(db, b)!.status, "needs_reselect");
  assert.equal(paymentsOf(db, b).length, 0);
  assert.equal(confirmedMap(db, CAFE).get("2027-03-22"), a);
});

test("새로고침·연타: 같은 신청 키는 한 건", () => {
  const db = openDb(":memory:");
  assert.equal(apply(db, "jimin", "same", { dates: ["2027-03-01"] }), apply(db, "jimin", "same", { dates: ["2027-03-01"] }));
});

test("확정된 날짜는 사장님 예외일로 덮어쓸 수 없음", () => {
  const db = openDb(":memory:");
  assert.equal(toggleBlocked(db, CAFE, HOST, "2027-01-04").ok, false); // seed: 수아 확정
});

const CLEAN = { cleanFail: false, restoreFail: false, damage: null };

test("반납: 이상 없으면 보증금 전액 반환, 양쪽이 같은 보증금 행 / 이전 예약은 소급 없음", () => {
  const db = openDb(":memory:"); // seed booking 1: 지민 · 문래 11월 · 결제 당시 보증금 100,000원 보관 중
  assert.equal(depositOf(db, 1)!.amount, 100000, "결제 당시 보증금으로 정산");
  assert.equal(confirmReturn(db, 1, "host-hapjeong", CLEAN, TODAY).ok, false, "다른 매장 점주는 불가");
  assert.ok(confirmReturn(db, 1, "host-mullae", CLEAN, TODAY).ok);
  assert.deepEqual([depositOf(db, 1)!.status, depositOf(db, 1)!.due_date, depositOf(db, 1)!.host_share], ["return_due", "2026-12-14", 0]);
  assert.ok(completeDeposit(db, 1, "2026-12-14").ok);
  assert.equal(depositOf(db, 1)!.status, "returned");
  assert.equal(completeDeposit(db, 1).ok, false, "두 번 반환하지 않음");

  const legacy = quoteOf(getBooking(db, 2)!); // 수아 · 합정 1월: 이전 요금 기준
  assert.deepEqual([legacy.deposit, legacy.discount, legacy.fee], [0, 0, 0]);
  assert.equal(depositOf(db, 2), undefined);
});

test("청소·원상복구 미이행은 50:50 한 번만, 파손 합의금은 보증금과 별도", () => {
  assert.deepEqual(depositSplit(300000, false, false), { host: 0, renter: 300000 });
  assert.deepEqual(depositSplit(300000, true, false), { host: 150000, renter: 150000 });
  assert.deepEqual(depositSplit(300000, true, true), { host: 150000, renter: 150000 }, "둘 다 미이행이어도 한 번만");

  const db = openDb(":memory:");
  const id = apply(db, "jimin", "dep", { dates: ["2027-03-01"] });
  approveAndPay(db, id);
  assert.equal(depositOf(db, id)!.amount, 300000);
  assert.ok(saveCheckout(db, id, "jimin", "2027-03-01", true, false, "2027-03-01").ok);
  assert.equal(saveCheckout(db, id, "sua", "2027-03-01", true, true, "2027-03-01").ok, false);
  assert.equal(confirmReturn(db, id, HOST, { ...CLEAN, restoreFail: true }, "2027-03-01").ok, false, "마지막 이용일이 지나야 확인");
  const damage = { note: "그라인더 호퍼 금 감", photo: "/photos/machine-black.jpg" };
  assert.ok(confirmReturn(db, id, HOST, { cleanFail: false, restoreFail: true, damage }, "2027-03-02").ok);
  assert.deepEqual([depositOf(db, id)!.status, depositOf(db, id)!.host_share], ["inspecting", 150000]);
  assert.equal(completeDeposit(db, id, "2027-03-05").ok, false, "파손 건은 합의금이 필요");
  assert.ok(completeDeposit(db, id, "2027-03-05", 80000).ok);
  const d = depositOf(db, id)!;
  assert.deepEqual([d.status, d.host_share, d.amount - d.host_share, d.damage_amount], ["returned", 150000, 150000, 80000]);
});

test("좌석 20석부터 1회 200,000원 이상 · 수정도 같은 기준", () => {
  const db = openDb(":memory:");
  const input: CafeInput = {
    name: "새벽카페", area: "망원", district: "마포구", publicLocation: "망원역 2번 출구", photo: "/photos/latte-machine.jpg",
    weekdays: [2], open: "09:00", close: "18:00", equipment: ["에스프레소 머신"], menu: "커피·음료", price: 190000, rules: [],
    areaM2: 70, seats: 20, locationNote: "역세권",
    requestKey: "", address: "서울 마포구 망원로 52", addressDetail: "1층", lat: 37.556, lng: 126.906,
  };
  assert.equal(registerCafe(db, "host-new", input).ok, false);
  const r = registerCafe(db, "host-new", { ...input, price: 200000 });
  assert.ok(r.ok);
  const id = r.ok ? r.id : "";
  assert.equal(updateCafePricing(db, "host-new", id, { seats: 20, price: 190000, locationNote: "" }).ok, false);
  assert.ok(updateCafePricing(db, "host-new", id, { seats: 24, price: 250000, locationNote: "역세권 · 유동인구 많음" }).ok);
  assert.ok(updateCafePricing(db, "host-new", id, { seats: 19, price: 150000, locationNote: "" }).ok);
  for (const c of listCafes(db)) assert.ok(c.seats < 20 || c.price >= 200000, `${c.name} ${c.seats}석 ${c.price}`);
});

test("판매 기록은 지난 회차만, 공유 카드는 영업 정보만", () => {
  const db = openDb(":memory:");
  assert.ok(saveSalesLog(db, 1, "jimin", { date: "2026-11-23", menu: "흑임자 라테", prepared: 30, sold: 24, comment: "덜 단 버전도 준비" }, TODAY).ok);
  assert.equal(saveSalesLog(db, 1, "sua", { date: "2026-11-23", menu: "x", prepared: 1, sold: 1, comment: "" }, TODAY).ok, false);
  assert.equal(saveSalesLog(db, 4, "dohyun", { date: "2027-04-05", menu: "x", prepared: 1, sold: 1, comment: "" }, TODAY).ok, false);

  const r = createShareCard(db, 4, "dohyun", { date: "2027-04-05", menu: "더치 콜드브루", photo: "/photos/coldbrew-cans.jpg" });
  assert.ok(r.ok);
  const pub = publicShare(db, r.ok ? r.token : "")!;
  assert.deepEqual(Object.keys(pub).sort(), ["brand", "cafe", "close", "date", "location", "menu", "open", "photo", "token"]);
  assert.equal(createShareCard(db, 4, "jimin", { date: "2027-04-05", menu: "x", photo: "/photos/coldbrew-cans.jpg" }).ok, false);
});

test("사장님 모드에서만 매장 등록: 확인 중 → 공개 중", () => {
  const db = openDb(":memory:");
  const input: CafeInput = {
    name: "신규 화요카페", area: "상수", district: "마포구", publicLocation: "상수역 1번 출구", photo: "/photos/latte-machine.jpg",
    weekdays: [2], open: "09:00", close: "18:00", equipment: ["에스프레소 머신"], menu: "커피·음료", price: 90000, rules: ["마감 청소"],
    areaM2: 40, seats: 12, locationNote: "주거 골목",
    requestKey: "", address: "서울 마포구 망원로 52", addressDetail: "1층", lat: 37.556, lng: 126.906,
  };
  assert.equal(registerCafe(db, "jimin", input).ok, false, "대여자 계정은 불가");
  const r = registerCafe(db, "host-new", input);
  assert.ok(r.ok);
  const id = r.ok ? r.id : "";
  assert.equal(registerCafe(db, "host-new", { ...input, lat: 0, lng: 0 }).ok, false, "지도에서 위치를 골라야 함");
  assert.ok(!listCafes(db).some((c) => c.id === id));
  const req = { cafeId: id, mode: "dates" as const, dates: ["2027-03-02"], brand: "b", menu: "m", equipment: [], note: "", today: TODAY };
  assert.equal(createApplication(db, { ...req, renterId: "sua", requestKey: "a" }).ok, false, "확인 중에는 신청 불가");
  assert.ok(approveCafe(db, id));
  assert.ok(listCafes(db).some((c) => c.id === id));
  assert.ok(createApplication(db, { ...req, renterId: "sua", requestKey: "b" }).ok);
});

test("한 사장님이 여러 매장: 매장별 가격·휴무·할인·승인, 연타는 한 곳만", () => {
  const db = openDb(":memory:");
  const input: CafeInput = {
    name: "합정 골목카페 망원점", area: "망원", district: "마포구", publicLocation: "망원역 2번 출구", photo: "/photos/latte-machine.jpg",
    weekdays: [1], open: "09:00", close: "18:00", equipment: ["에스프레소 머신"], menu: "커피·음료", price: 120000, rules: [],
    areaM2: 50, seats: 14, locationNote: "주거 골목", requestKey: "k-1", address: "서울 마포구 망원로 52", addressDetail: "", lat: 37.556, lng: 126.906,
  };
  const before = getCafe(db, CAFE)!;
  const a = registerCafe(db, HOST, input);
  const again = registerCafe(db, HOST, input); // 같은 제출 연타
  assert.ok(a.ok && again.ok && a.id === again.id);
  assert.equal(cafesOfHost(db, HOST).length, 2);
  const id = a.ok ? a.id : "";
  assert.equal(getCafe(db, id)!.verified, 0);

  assert.ok(updateCafePricing(db, HOST, id, { seats: 14, price: 130000, locationNote: "" }).ok);
  assert.deepEqual([getCafe(db, id)!.price, getCafe(db, CAFE)!.price], [130000, before.price], "망원점만 바뀜");
  assert.equal(getBooking(db, 2)!.price, before.price, "합정점 기존 예약 그대로");

  // 남의 매장에는 아무것도 못 한다
  assert.equal(updateCafePricing(db, "host-mullae", id, { seats: 14, price: 1, locationNote: "" }).ok, false);
  assert.equal(toggleBlockedFn(db, id, "host-mullae", "2027-03-01").ok, false);
  assert.equal(setLongDiscountFn(db, id, "host-mullae", true), false);
  assert.equal(ownCafe(db, "host-mullae", id), undefined);
  assert.ok(toggleBlockedFn(db, id, HOST, "2027-03-01").ok);
  assert.equal(toggleBlockedFn(db, CAFE, HOST, "2027-03-01").ok, true);
});

test("지도: 17곳 모두 시연 좌표, 핀 금액, 검색 범위", () => {
  const db = openDb(":memory:");
  ensureSamples(db);
  const all = listCafes(db);
  assert.ok(all.every((c) => c.lat != null && c.lng != null && c.address === ""), "시연 좌표 · 시연용 표시");
  assert.deepEqual([150000, 250000, 85000, 220000].map(manwon), ["15만 원/회", "25만 원/회", "8.5만 원/회", "22만 원/회"]);
  const hapjeong = parseBox("37.540,126.900,37.560,126.925")!;
  const near = all.filter((c) => inBox(c, hapjeong) && c.weekdays.includes(1) && hasEquip(c.equipment_ok, "에스프레소 머신")).map((c) => c.id);
  assert.ok(near.includes("hapjeong-alley") && !near.includes("hapjeong-dripbar") && !near.includes("seongsu-warehouse"));
  assert.equal(parseBox("1,2,3"), null);
  assert.equal(parseBox("37.6,127,37.5,127.1"), null, "남서 < 북동");

  // 약도: '합정'·'합정역' 모두 찾고, 그 화면 범위로 거르면 합정 골목카페는 들고 성수는 빠진다
  assert.equal(findPlace("합정")?.name, "합정역");
  assert.equal(findPlace(" 성수 동")?.name, "성수동");
  assert.equal(findPlace("부산역"), undefined);
  const p = findPlace("합정역")!;
  const box = parseBox(boundsOf({ lat: p.lat, lng: p.lng, lv: 4 }, { w: 900, h: 700 }))!;
  assert.ok(inBox(getCafe(db, "hapjeong-alley")!, box) && !inBox(getCafe(db, "seongsu-warehouse")!, box));
});

test("샘플 카페 17곳: 다시 넣어도 중복 없음, 기존 예약 유지 · 장비 별칭 검색", () => {
  const db = openDb(":memory:");
  const n = bookingsOfRenter(db, "jimin").length;
  openDbAgain(db);
  openDbAgain(db);
  assert.equal(listCafes(db).length, 17);
  assert.equal(bookingsOfRenter(db, "jimin").length, n);
  assert.equal(getBooking(db, 4)!.price, 120000, "가격 조정 전 결제한 성수 예약은 그때 가격");

  const sun = getCafe(db, "yeongdeungpo-sun")!;
  assert.ok(hasEquip(sun.equipment_ok, "오븐") && hasEquip(sun.equipment_ok, "에스프레소 머신"));
  assert.equal(equipShort(sun.equipment_ok), "머신·오븐");
  assert.equal(pyeong(sun.area_m2), 36);
  assert.ok(hasEquip(getCafe(db, "gongdeok-weekend")!.equipment_ok, "에스프레소 머신"));
  const mondayHapjeong = listCafes(db).filter((c) => c.area === "합정" && c.weekdays.includes(1));
  assert.deepEqual(mondayHapjeong.map((c) => c.name).sort(), ["합정 골목카페", "합정 한 잔 드립바"]);
  assert.deepEqual(mondayHapjeong.filter((c) => hasEquip(c.equipment_ok, "에스프레소 머신")).map((c) => c.name), ["합정 골목카페"]);
  const q = quote({ price: sun.price, count: 1, discountRate: 0, deposit: DEPOSIT, feeRate: FEE_RATE });
  assert.deepEqual([q.rental, q.deposit, q.pay], [250000, 300000, 550000]);
});
