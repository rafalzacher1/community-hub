/**
 * Route modules with no server loader/action guard — public marketing/templates only.
 * Every other module listed in `app/routes.ts` must call `allowPublicContent`,
 * `requireCanSession`, or `requireCanDashboard` in each exported loader/action.
 */
export const PUBLIC_ROUTE_MODULES: ReadonlySet<string> = new Set([
	"pages/home.tsx",
	"pages/about.tsx",
	"pages/p/$slug.tsx",
	"pages/forum/route.tsx",
	"pages/forum/threads/$threadId.tsx",
	"pages/groups/$slug/forum/route.tsx",
	"pages/groups/$slug/forum/threads/$threadId.tsx",
	"pages/templates/hub.tsx",
	"pages/team.tsx",
	"pages/404.tsx",
	"pages/verify-email.tsx",
	"pages/newsletter/confirm.tsx",
	"pages/email/unsubscribe.tsx",
	"pages/awaiting-verification.tsx",
	"pages/application-pending.tsx",
	"pages/groups/route.tsx",
	"pages/groups/$slug.tsx",
	"pages/events/route.tsx",
	"pages/events/calendar.tsx",
	"pages/events/$slug.tsx",
	"pages/events/confirm-rsvp.tsx",
	"api/calendar.$token.ics.tsx",
	"api/webhooks.resend.tsx",
	"api/webhooks.stripe.tsx",
	"pages/reset-password.tsx",
	"pages/reset-password/confirm.tsx",
]);