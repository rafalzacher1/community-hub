/**
 * Users business logic: list and get by id. Uses db.server; no HTTP.
 */

import type { User } from "../db.server";
import { getUsers as dbGetUsers, getUserById as dbGetUserById } from "../db.server";

export type UserWithId = User & { _id: number };

export async function listUsers(db: D1Database | null | undefined): Promise<UserWithId[]> {
  if (!db) return [];
  try {
    const users = await dbGetUsers(db);
    return users.map((u) => ({ ...u, _id: u.id }));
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
