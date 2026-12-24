import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { assertForumPostAllowed, countLinksInBody } from "../app/lib/forum/spam.server";
import type { ForumSettings } from "../app/lib/forum/settings.server";
import { sqliteAsD1, applyEventRsvpTestSchema } from "./helpers/sqlite-d1";

const tight: ForumSettings = {
	siteForumEnabled: false,
	postsPerHour: 2,
	newMemberPostsPerDay: 1,
	newMemberDays: 30,
	maxLinksPerPost: 2,
};

describe("forum spam controls", () => {
	it("counts markdown and bare links", () => {
		expect(countLinksInBody("a https://a.test b https://b.test")).toBe(2);
		expect(countLinksInBody("[x](https://x.test)")).toBe(1);
	});

	it("blocks when hourly rate exceeded", async () => {
		const sqlite = new DatabaseSync(":memory:");
		sqlite.exec(`
      CREATE TABLE forum_posts (
        id INTEGER PRIMARY KEY, author_id INTEGER, created_at TEXT
      );
      CREATE TABLE members (id INTEGER PRIMARY KEY, created_at TEXT);
      INSERT INTO members VALUES (1, '2020-01-01T00:00:00Z');
      INSERT INTO forum_posts VALUES (1, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        (2, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
    `);
		const db = sqliteAsD1(sqlite);
		const res = await assertForumPostAllowed(db, 1, "hello", tight);
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe("rate_limit");
		sqlite.close();
	});

	it("blocks too many links", async () => {
		const sqlite = new DatabaseSync(":memory:");
		applyEventRsvpTestSchema(sqlite);
		sqlite.exec(`INSERT INTO members (id, email) VALUES (1, 'a@test')`);
		const db = sqliteAsD1(sqlite);
		const body = "https://1.test https://2.test https://3.test";
		const res = await assertForumPostAllowed(db, 1, body, tight);
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe("too_many_links");
		sqlite.close();
	});
});