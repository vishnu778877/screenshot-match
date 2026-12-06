# The Halden staff workspace

Phase 0 hotel staff workspace for operations, bookings, guests, rooms, pricing and administration. Mock mode uses realistic fixtures and does not change live hotel records.

## Routes

| Area | Routes |
| --- | --- |
| Day | `/today`, `/decisions`, `/arrivals`, `/departures` |
| Hotel | `/bookings`, `/rooms`, `/guests` |
| Business | `/pricing` |
| Settings | `/settings/property`, `/settings/room-types`, `/settings/rooms`, `/settings/users`, `/settings/tenant`, `/settings/security`, `/settings/audit-log`, `/settings/ai`, `/settings/ai-activity`, `/settings/quarantine`, `/settings/ai-import` |
| Staff | `/preferences`, `/sign-in`, `/no-permission` |
| Utility | `/print`, `/design`, 404 page |
| Phase 1 | `/in-house`, `/money`, `/insights` |

## Feature flags

`src/lib/pms/features.ts` controls navigation by phase. `phase0` is on and `phase1` is off. Turning `phase1` on shows In-house, Money and Insights without changing route files.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `VITE_USE_MOCKS` | `true` uses mock APIs and mock staff roles; `false` uses the configured staff API. |
| `VITE_API_BASE_URL` | Base URL for the staff API, for example `https://pms-api.example.com`. |
| `VITE_OIDC_AUTHORITY` | Keycloak realm URL, for example `https://auth.example.com/realms/halden`. |
| `VITE_OIDC_CLIENT_ID` | Public browser client ID registered in Keycloak. |

## Switching to the real API and Keycloak

1. Register a public Keycloak client using Authorization Code with PKCE.
2. Add `<app-origin>/sign-in` as both redirect and post-logout redirect URI, and the app origin as a web origin.
3. Set `VITE_USE_MOCKS=false`, `VITE_API_BASE_URL`, `VITE_OIDC_AUTHORITY` and `VITE_OIDC_CLIENT_ID`.
4. Ensure `/api/v1/me` returns the staff name, initials, role, title, permissions and allowed property IDs.
5. Ensure each write accepts `Idempotency-Key`, returns RFC 7807 errors, and that the API enforces authorization. Interface permission checks are for presentation only.
6. Implement the paths already used by the app: property/settings, availability, reservations, guests, rooms, decisions, AI policy, administration, audit, preferences, search history, exports and `/api/v1/properties/{propertyId}/events`.

## Development

```sh
bun install
bun run dev
bun run test
```
