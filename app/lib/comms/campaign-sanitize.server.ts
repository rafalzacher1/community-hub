import { renderForumMarkdown } from "../forum/sanitize.server";

/** Marketing campaign body: markdown → sanitised HTML for preview and send. */
export function renderCampaignMarkdown(md: string): string {
	return renderForumMarkdown(md);
}

export function campaignMarkdownToPlainText(md: string): string {
	return md
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/[#>*`_~-]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}