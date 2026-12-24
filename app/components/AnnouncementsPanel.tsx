type Item = {
	id: number;
	title: string;
	bodyHtml: string;
	pinned: boolean;
};

export function AnnouncementsPanel({ items }: { items: Item[] }) {
	if (!items.length) return null;
	return (
		<div className="space-y-3">
			<h2 className="text-sm font-semibold text-gray-900">Announcements</h2>
			{items.map((a) => (
				<article
					key={a.id}
					className={`rounded-lg border px-4 py-3 ${a.pinned ? "border-indigo-200 bg-indigo-50" : "border-gray-200 bg-white"}`}
				>
					<h3 className="font-medium text-gray-900">
						{a.pinned ? "📌 " : ""}
						{a.title}
					</h3>
					<div
						className="prose prose-sm mt-2 max-w-none text-gray-700"
						// eslint-disable-next-line react/no-danger
						dangerouslySetInnerHTML={{ __html: a.bodyHtml }}
					/>
				</article>
			))}
		</div>
	);
}