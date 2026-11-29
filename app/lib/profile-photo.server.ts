export const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

export const PROFILE_PHOTO_MIME = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;

export type PhotoMime = (typeof PROFILE_PHOTO_MIME)[number];

export type PhotoValidationResult =
	| { ok: true; mime: PhotoMime; bytes: Uint8Array }
	| { ok: false; error: string };

function sniffsMime(buf: Uint8Array): PhotoMime | null {
	if (
		buf.length >= 3 &&
		buf[0] === 0xff &&
		buf[1] === 0xd8 &&
		buf[2] === 0xff
	) {
		return "image/jpeg";
	}
	if (
		buf.length >= 8 &&
		buf[0] === 0x89 &&
		buf[1] === 0x50 &&
		buf[2] === 0x4e &&
		buf[3] === 0x47
	) {
		return "image/png";
	}
	if (
		buf.length >= 12 &&
		buf[0] === 0x52 &&
		buf[1] === 0x49 &&
		buf[2] === 0x46 &&
		buf[3] === 0x46 &&
		buf[8] === 0x57 &&
		buf[9] === 0x45 &&
		buf[10] === 0x42 &&
		buf[11] === 0x50
	) {
		return "image/webp";
	}
	return null;
}

export function validateProfilePhotoBytes(
	bytes: Uint8Array,
	declaredMime?: string | null,
): PhotoValidationResult {
	if (bytes.byteLength > MAX_PROFILE_PHOTO_BYTES) {
		return { ok: false, error: "Photo must be 2 MB or smaller." };
	}
	const sniffed = sniffsMime(bytes);
	if (!sniffed) {
		return { ok: false, error: "Only JPEG, PNG, or WebP images are allowed." };
	}
	if (
		declaredMime &&
		!(PROFILE_PHOTO_MIME as readonly string[]).includes(declaredMime)
	) {
		return { ok: false, error: "Unsupported image type." };
	}
	return { ok: true, mime: sniffed, bytes };
}

export function memberPhotoR2Key(memberId: number, ext: string): string {
	return `member-photos/${memberId}/${crypto.randomUUID()}.${ext}`;
}

export function extForMime(mime: PhotoMime): string {
	switch (mime) {
		case "image/jpeg":
			return "jpg";
		case "image/png":
			return "png";
		default:
			return "webp";
	}
}

export async function putMemberPhoto(
	bucket: R2Bucket,
	key: string,
	body: Uint8Array,
	mime: PhotoMime,
): Promise<void> {
	await bucket.put(key, body, {
		httpMetadata: { contentType: mime, cacheControl: "private, max-age=3600" },
	});
}

export async function deleteMemberPhotoIfExists(
	bucket: R2Bucket,
	key: string | null | undefined,
): Promise<void> {
	if (!key) return;
	try {
		await bucket.delete(key);
	} catch {
		/* ignore */
	}
}