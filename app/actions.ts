"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  getDb, getUser, createApplication, decide, pay, toggleBlocked, resetDb, ownCafe, setLongDiscount, sendMessage,
  confirmReturn, completeDeposit, saveSalesLog, createShareCard, chatRole, registerCafe, approveCafe, updateCafePricing, saveCheckout,
} from "@/lib/db.ts";
import type { Mode } from "@/lib/logic.ts";
import { currentUser } from "@/lib/session.ts";

export type FormState = { error?: string; conflicts?: string[]; ok?: boolean } | null;

const refreshAll = () => revalidatePath("/", "layout");
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function switchUser(formData: FormData) {
  const uid = str(formData, "uid");
  if (!getUser(getDb(), uid)) return;
  (await cookies()).set("uid", uid, { path: "/", sameSite: "lax", httpOnly: true });
  refreshAll();
  redirect(str(formData, "next") || "/");
}

export async function applyAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  if (me.role !== "renter") return { error: "대여자 계정으로 바꾼 뒤 신청해 주세요." };
  const r = createApplication(getDb(), {
    cafeId: str(formData, "cafeId"),
    renterId: me.id,
    mode: (str(formData, "mode") === "period" ? "period" : "dates") as Mode,
    dates: JSON.parse(str(formData, "dates") || "[]"),
    start: str(formData, "start"),
    months: Number(formData.get("months")),
    brand: str(formData, "brand"),
    menu: str(formData, "menu"),
    equipment: formData.getAll("equipment").map(String),
    note: str(formData, "note"),
    requestKey: str(formData, "requestKey"),
  });
  if (!r.ok) {
    refreshAll(); // calendar may be stale — show the fresh availability
    return { error: r.error, conflicts: r.conflicts };
  }
  refreshAll();
  redirect(`/bookings/${r.id}`);
}

export async function decideAction(formData: FormData) {
  const me = await currentUser();
  decide(getDb(), Number(formData.get("id")), me.id, formData.get("approve") === "1");
  refreshAll();
}

export async function payAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = pay(getDb(), Number(formData.get("id")), me.id, formData.get("card") === "fail");
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error, conflicts: r.conflicts };
}

export async function toggleBlockedAction(formData: FormData) {
  const me = await currentUser();
  toggleBlocked(getDb(), str(formData, "cafeId"), me.id, str(formData, "date")); // checks the cafe is mine
  refreshAll();
}

export async function toggleDiscountAction(formData: FormData) {
  const me = await currentUser();
  setLongDiscount(getDb(), str(formData, "cafeId"), me.id, formData.get("on") === "1"); // checks the cafe is mine
  refreshAll();
}

export async function sendMessageAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = sendMessage(getDb(), Number(formData.get("id")), me.id, str(formData, "body"));
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

export async function confirmReturnAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = confirmReturn(getDb(), Number(formData.get("id")), me.id, {
    cleanFail: formData.get("cleanFail") === "1",
    restoreFail: formData.get("restoreFail") === "1",
    damage: formData.get("damage") === "1" ? { note: str(formData, "damageNote"), photo: str(formData, "photo") } : null,
  });
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

/** 운영자 처리(시연) — any participant of the booking may press it in the demo. */
const won = (f: FormData, k: string) => Number(str(f, k).replace(/[^\d]/g, "") || NaN);

export async function completeDepositAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const id = Number(formData.get("id"));
  if (!chatRole(getDb(), id, me.id)) return { error: "이 예약의 참여자만 처리할 수 있어요." };
  const r = completeDeposit(getDb(), id, undefined, formData.has("damageAmount") ? won(formData, "damageAmount") : undefined);
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

export async function saveCheckoutAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = saveCheckout(getDb(), Number(formData.get("id")), me.id, str(formData, "date"),
    formData.get("cleaned") === "on", formData.get("restored") === "on");
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

export async function updatePricingAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = updateCafePricing(getDb(), me.id, str(formData, "cafeId"), { seats: Number(str(formData, "seats")), price: won(formData, "price"), locationNote: str(formData, "locationNote") });
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

export async function saveSalesAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = saveSalesLog(getDb(), Number(formData.get("id")), me.id, {
    date: str(formData, "date"),
    menu: str(formData, "menu"),
    prepared: Number(formData.get("prepared")),
    sold: Number(formData.get("sold")),
    comment: str(formData, "comment"),
  });
  refreshAll();
  return r.ok ? { ok: true } : { error: r.error };
}

export async function createShareAction(_: FormState, formData: FormData): Promise<FormState & { token?: string }> {
  const me = await currentUser();
  const r = createShareCard(getDb(), Number(formData.get("id")), me.id, {
    date: str(formData, "date"),
    menu: str(formData, "menu"),
    photo: str(formData, "photo"),
  });
  if (!r.ok) return { error: r.error };
  refreshAll();
  redirect(`/s/${r.token}`);
}

export async function registerCafeAction(_: FormState, formData: FormData): Promise<FormState> {
  const me = await currentUser();
  const r = registerCafe(getDb(), me.id, {
    name: str(formData, "name"), area: str(formData, "area"), district: str(formData, "district"),
    publicLocation: str(formData, "publicLocation"), photo: str(formData, "photo"),
    weekdays: formData.getAll("weekdays").map(Number), open: str(formData, "open"), close: str(formData, "close"),
    equipment: formData.getAll("equipment").map(String), menu: str(formData, "menu"),
    price: won(formData, "price"), rules: str(formData, "rules").split("\n"),
    areaM2: Number(str(formData, "areaM2")), seats: Number(str(formData, "seats")), locationNote: str(formData, "locationNote"),
    requestKey: str(formData, "requestKey"), address: str(formData, "address"), addressDetail: str(formData, "addressDetail"),
    lat: Number(str(formData, "lat")), lng: Number(str(formData, "lng")),
  });
  if (!r.ok) return { error: r.error };
  refreshAll();
  redirect(`/host?cafe=${r.id}&registered=1`);
}

/** 운영자 공개 승인 — 시연용이라 카페 주인 화면에 버튼을 둔다. */
export async function approveCafeAction(formData: FormData) {
  const me = await currentUser();
  const db = getDb();
  const cafe = ownCafe(db, me.id, str(formData, "cafeId"));
  if (cafe && !cafe.verified) approveCafe(db, cafe.id);
  refreshAll();
}

export async function resetAction() {
  resetDb(getDb());
  (await cookies()).set("uid", "jimin", { path: "/", sameSite: "lax", httpOnly: true });
  refreshAll();
  redirect("/");
}
