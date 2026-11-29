import type { TicketTypeRow } from "./types";

export function mapTicketRow(row: Record<string, unknown>): TicketTypeRow {
	return {
		id: Number(row.id),
		eventId: Number(row.event_id),
		name: String(row.name),
		capacity: row.capacity != null ? Number(row.capacity) : null,
		memberOnly: Boolean(Number(row.member_only ?? 1)),
		priceMinor: row.price_minor != null ? Number(row.price_minor) : null,
		currency: String(row.currency ?? "GBP"),
	};
}

export async function listTicketTypesForEvent(
	db: D1Database,
	eventId: number,
): Promise<TicketTypeRow[]> {
	const { results } = await db
		.prepare(
			`SELECT id, event_id, name, capacity, member_only, price_minor, currency
       FROM ticket_types WHERE event_id = ? ORDER BY id`,
		)
		.bind(eventId)
		.all<Record<string, unknown>>();
	return (results ?? []).map(mapTicketRow);
}

export async function getTicketTypeById(
	db: D1Database,
	id: number,
): Promise<TicketTypeRow | null> {
	const row = await db
		.prepare(
			`SELECT id, event_id, name, capacity, member_only, price_minor, currency FROM ticket_types WHERE id = ?`,
		)
		.bind(id)
		.first<Record<string, unknown>>();
	return row ? mapTicketRow(row) : null;
}

export type TicketEligibility =
	| { ok: true }
	| { ok: false; message: string; code: string };

export function ticketTypeEligible(ticket: TicketTypeRow): TicketEligibility {
	if (ticket.priceMinor != null && ticket.priceMinor > 0) {
		return {
			ok: false,
			message: "Online payment for this ticket is coming in M12.",
			code: "paid_ticket",
		};
	}
	return { ok: true };
}

export async function upsertTicketType(
	db: D1Database,
	eventId: number,
	input: {
		id?: number;
		name: string;
		capacity?: number | null;
		memberOnly?: boolean;
		priceMinor?: number | null;
	},
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
	const name = input.name.trim();
	if (!name) return { ok: false, error: "Ticket name required." };
	const now = new Date().toISOString();
	if (input.id != null) {
		await db
			.prepare(
				`UPDATE ticket_types SET name = ?, capacity = ?, member_only = ?, price_minor = ?, updated_at = ?
         WHERE id = ? AND event_id = ?`,
			)
			.bind(
				name,
				input.capacity ?? null,
				input.memberOnly === false ? 0 : 1,
				input.priceMinor ?? null,
				now,
				input.id,
				eventId,
			)
			.run();
		return { ok: true, id: input.id };
	}
	const ins = await db
		.prepare(
			`INSERT INTO ticket_types (event_id, name, capacity, member_only, price_minor, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			eventId,
			name,
			input.capacity ?? null,
			input.memberOnly === false ? 0 : 1,
			input.priceMinor ?? null,
			now,
			now,
		)
		.run();
	return { ok: true, id: Number(ins.meta.last_row_id ?? 0) };
}