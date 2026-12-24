import { createRequestHandler } from "react-router";
import {
	runRenewalRemindersCron,
	resolvePublicSiteUrl,
} from "../app/lib/membership/reminders.server";
import { runMembershipLapseCron } from "../app/lib/membership/status.server";
import { runEventRemindersCron } from "../app/lib/events/event-reminders.server";
import { runForumReplyNotificationsCron } from "../app/lib/forum/notifications.server";
import { runCampaignDeliveryCron } from "../app/lib/comms/campaign-delivery.server";
import { runRetentionPurgeCron } from "../app/lib/gdpr/retention.server";

declare module "react-router" {
  export interface AppLoadContext {
    cloudflare: {
      env: Env;
      ctx: ExecutionContext;
    };
  }
}

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE
);

export default {
  async fetch(request, env, ctx) {
    return requestHandler(request, {
      cloudflare: { env, ctx },
    });
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const renewBaseUrl = await resolvePublicSiteUrl(env.DB);
        await runRenewalRemindersCron(env.DB, { renewBaseUrl });
        await runMembershipLapseCron(env.DB);
        await runEventRemindersCron(env.DB, { baseUrl: renewBaseUrl });
        await runForumReplyNotificationsCron(env.DB, { baseUrl: renewBaseUrl });
        await runCampaignDeliveryCron(env.DB, {
          env,
          baseUrl: renewBaseUrl,
        });
        await runRetentionPurgeCron(env.DB);
      })(),
    );
  },
} satisfies ExportedHandler<Env>;
