/**
 * Server-only permission helpers (re-exported from auth.server for tests and services).
 */

export {
	allowPublicContent,
	buildPermissionUser,
	loadOptionalCanSession,
	requireCanAdmin,
	requireCanAdminDashboard,
	requireCanDashboard,
	requireCanSession,
	routeUsesCanGuard,
	type CanSessionResult,
	type DbSessionContext,
	type PermissionAction,
	type PermissionResource,
	type PermissionUser,
} from "./auth.server";