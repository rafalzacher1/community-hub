# Data model reference

_Generated from `schema/tables/*.sql`. Do not edit by hand — run `pnpm run docs:data-model`._

| Table | Columns (summary) |
|-------|-------------------|
| `settings` | id, key, value, created_at |
| `members` | id, email, password_hash, email_verified_at, first_name, last_name, display_name, phone, bio, photo_key, site_role, account_status (+5 more) |
| `membership_types` | id, name, slug, description, period_months, renewal_mode, fixed_renewal_month_day, grace_days, requires_approval, is_public, price_minor, currency (+4 more) |
| `memberships` | id, member_id, type_id, status, joined_at, current_period_start, expires_at, approved_by, approved_at, suspended_reason, ended_at, created_at (+1 more) |
| `membership_history` | id, membership_id, from_status, to_status, reason, actor_id, at, created_at |
| `custom_field_defs` | id, scope, key, label, type, options_json, required, visibility, membership_type_id, context_id, sort_order, archived_at (+2 more) |
| `custom_field_values` | id, field_id, entity_type, entity_id, value, created_at |
| `groups` | id, name, slug, kind, description, visibility, join_policy, parent_group_id, forum_enabled, archived_at, created_at, updated_at |
| `group_members` | id, group_id, member_id, role, status, joined_at, created_at, updated_at |
| `group_type_rules` | id, group_id, membership_type_id, created_at |
| `events` | id, slug, title, description, starts_at, ends_at, timezone, location, online_url, capacity, waitlist_enabled, visibility (+10 more) |
| `event_access` | id, event_id, membership_type_id, created_at |
| `ticket_types` | id, event_id, name, capacity, member_only, price_minor, currency, created_at, updated_at |
| `event_registrations` | id, event_id, member_id, guest_name, guest_email, ticket_type_id, status, waitlist_position, checkin_token, registered_at, checked_in_at, checked_in_by (+2 more) |
| `event_registration_sends` | id, registration_id, kind, period_key, sent_at, email_log_id |
| `calendar_tokens` | id, member_id, token, created_at |
| `forum_threads` | id, group_id, title, author_id, pinned, locked, status, last_post_at, created_at, updated_at |
| `forum_posts` | id, thread_id, author_id, body_md, status, edited_at, created_at, updated_at |
| `forum_reports` | id, post_id, reporter_id, reason, status, resolved_by, resolved_at, created_at |
| `forum_moderation_log` | id, actor_id, action, group_id, thread_id, post_id, report_id, reason, created_at |
| `thread_follows` | id, thread_id, member_id, notify, created_at |
| `announcements` | id, title, body_md, audience_json, pinned, published_at, expires_at, created_by, created_at, updated_at |
| `segments` | id, name, rules_json, created_by, created_at, updated_at |
| `preference_tokens` | id, kind, token_hash, member_id, subscriber_id, email, expires_at, used_at, created_at |
| `subscribers` | id, email, confirmed_at, unsubscribed_at, created_at, updated_at |
| `campaigns` | id, subject, body_md, body_html, category, segment_id, audience_json, status, scheduled_at, send_confirmed_recipient_count, send_confirmed_at, created_by (+2 more) |
| `deliveries` | id, campaign_id, member_id, subscriber_id, status, provider_message_id, sent_at, last_error, created_at |
| `email_suppressions` | email, reason, created_at |
| `email_webhook_events` | event_id, processed_at |
| `consents` | id, member_id, purpose, granted, source, policy_version, at, created_at |
| `email_templates` | id, key, subject, body_md, created_at, updated_at |
| `scheduled_jobs` | id, kind, run_at, payload_json, status, attempts, created_at, updated_at |
| `payments` | id, member_id, membership_id, registration_id, provider, provider_ref, amount_minor, currency, status, purpose, stripe_checkout_session_id, receipt_json (+5 more) |
| `payment_events` | id, payment_id, payload, stripe_event_id, event_type, received_at, created_at |
| `audit_log` | id, at, actor_id, action, entity_type, entity_id, before_json, after_json, ip_hash, created_at |
| `data_requests` | id, member_id, kind, status, requested_at, completed_at, handled_by, created_at, updated_at |
| `import_jobs` | id, kind, filename, status, summary_json, created_by, created_at, updated_at |
| `pages` | id, slug, title, content, status, visibility, published_at, created_at, updated_at |
| `navigation` | id, selected_links, created_at, updated_at |
| `schema_migrations` | name, applied_at |
| `auth_tokens` | id, member_id, kind, token_hash, metadata_json, expires_at, used_at, created_at |
| `email_send_log` | id, to_email, subject, body_preview, category, created_at |
| `membership_reminder_sends` | id, membership_id, rule_key, period_key, sent_at, email_log_id |

## Source fragments

- `schema/tables/01_core.sql`
- `schema/tables/02_groups_events.sql`
- `schema/tables/03_forum_comms.sql`
- `schema/tables/04_admin_pages.sql`
- `schema/tables/05_m5_signup_email_reminders.sql`
