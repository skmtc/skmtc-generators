# Cake Shop

> Version 1.0.0.

The API of a cake shop: its cakes, its orders and its customers. It is the example document of Skmtc, and it uses each part of OpenAPI that Skmtc supports.

**See also:** [How Skmtc reads this document.](https://docs.skmtc.dev)

## Servers

- `https://{region}.cakeshop.example/v1` — The shop of one region.

## Authentication

- `ApiKey` — API key in header `X-Api-Key` — The key of the shop.
- `Bearer` — HTTP bearer (JWT) — A token of a member of staff.
- `OAuth` — OAuth2 — client credentials (token `https://auth.cakeshop.example/token`); scopes: `cakes:read` (Read the cakes.), `cakes:write` (Add, change and remove cakes.) — A token for a program that manages the cakes.
- `OpenId` — OpenID Connect (`https://auth.cakeshop.example/.well-known/openid-configuration`) — The sign-in of a customer.

## Operations

> Reference for 13 operations, grouped by tag.

- [cakes](cakes/index.generated.md) — 9 operations
- [customers](customers/index.generated.md) — 1 operation
- [orders](orders/index.generated.md) — 3 operations