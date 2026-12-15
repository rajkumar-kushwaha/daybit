# Founder dashboard

The dashboard is at `/founder`. It uses the usual Google sign-in and requires an online connection. Dashboard responses are neither stored in the app’s browser storage nor included in its offline cache.

## Staging setup

Apply `20261204000500_founder_dashboard.sql` after the Phase 8 privacy migration in a separate staging project. In the restricted SQL Editor, grant access using the UUID of a verified founder account from Authentication → Users:

```sql
insert into daybit_private.founder_admins (user_id)
values ('<verified-auth-user-uuid>'::uuid);
```

To revoke access, delete that row. No client can change this allowlist. Signed-in dashboard requests check the allowlist and a live Auth session on each call. Add the staging `/founder` URL to the permitted Google sign-in redirects and rehearse with an authorized founder, a regular account, and a signed-out visitor. There are no pre-provisioned founders or demo metrics.

## Metric definitions

- **Registered accounts and new registrations** use current Auth user records. The last 30 UTC days are shown, and deleted accounts are excluded from both counts.
- **Active accounts** are distinct signed-in accounts that used the tracker or one of the recorded features online over the last 1, 7, or 30 UTC days, including today. Guest and offline activity is excluded. No historical usage is inferred.
- **Retention** measures an online return on exactly day 7 or 30 after registration. It includes accounts registered after collection started, in the last 90 UTC days, whose measurement day is complete. Rates require at least five eligible accounts.
- **Habit usage** uses counts from current habits and recorded true check-ins. Saved habit and check-in totals require at least five accounts with habits.
- **Feature usage** counts distinct signed-in accounts that opened the weekly review, yearly heatmap, or Focus mode, or requested an export during the last 30 UTC days. Counts from one to four accounts are suppressed.
- **Feedback** shows text intentionally submitted to Daybit, with type and date. The inbox omits submitter account IDs and emails. No habit records are attached.

Activity storage contains one row per account per UTC day with four yes/no feature flags. It stores no device data, per-event timestamps, or habit identifiers. Rows outside the 90-day reporting window are pruned on later activity and are removed upon account deletion.
