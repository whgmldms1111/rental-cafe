import { cookies } from "next/headers";
import { getDb, getUser, type User } from "./db.ts";

// Demo accounts only — no login. Cookie `uid` picks who is "logged in".
export async function currentUser(): Promise<User> {
  const uid = (await cookies()).get("uid")?.value ?? "jimin";
  return getUser(getDb(), uid) ?? getUser(getDb(), "jimin")!;
}
