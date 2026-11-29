/**
 * Users business logic: list and get by id. Uses db.server; no HTTP.
 */

import type { User } from "../db.server";
import { toSafeUser, type SafeUser } from "../auth.server";
import { getUsers as dbGetUsers, getUserById as dbGetUserById } from "../db.server";

export type SafeUserWithId = SafeUser & { _id: number };

export async function listUsers(db: D1Database | null | undefined): Promise<SafeUserWithId[]> {
  if (!db) return [];
  try {
    const users = await dbGetUsers(db);
    return users.map((u) => ({ ...toSafeUser(u), _id: u.id }));
  } catch (err) {
    console.error("[users.service listUsers]", err);
    return [];
  }
}

export async function getUserById(
  db: D1Database | null | undefined,
  id: number
): Promise<User | null> {
  if (!db || !Number.isFinite(id)) return null;
  return dbGetUserById(db, id);
}

export async function getSafeUserById(
  db: D1Database | null | undefined,
  id: number
): Promise<SafeUser | null> {
  const user = await getUserById(db, id);
  return user ? toSafeUser(user) : null;
}
