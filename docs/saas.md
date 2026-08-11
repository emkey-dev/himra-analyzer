# SaaS product surfaces (Phase 17)

HIMRA AI is evolving into a SaaS with **three surfaces** in one web app
(extractable to separate apps later):

| Surface | Routes | Audience |
|---------|--------|----------|
| Marketing | `/`, `/login`, `/register`, `/onboarding` | Prospects + first-run |
| User app | `/app/*` | Artists, labels, fans |
| Admin console | `/admin/*` | ADMIN / EDITOR ops |

## Onboarding

`POST /api/v1/auth/onboarding/complete` stores:

- `displayName`
- `onboardingIntent` (`artist` | `label` | `fan` | `researcher`)
- `onboardingFocus` (`himra` | `ivorian_rap` | `general`)
- `onboardingCompletedAt`

Users without onboarding are gated out of `/app` and `/admin`.

## Admin KPIs

`GET /api/v1/admin/metrics/dashboard` (ADMIN only):

- users / tracks / analyses totals
- completion rate, active pipeline, 24h/7d completed
- Nouchi lexicon + detections
- status breakdown + recent analyses

## Next SaaS phases

- Billing / plans
- Workspaces / teams
- Split `apps/admin` Vite app
- Email verification
