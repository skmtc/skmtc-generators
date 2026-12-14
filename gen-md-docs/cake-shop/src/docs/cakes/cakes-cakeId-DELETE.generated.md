---
type: operation
title: "Remove a cake."
operationId: "deleteCake"
method: DELETE
path: "/cakes/{cakeId}"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# Remove a cake.

Removes a cake from the shop.

`DELETE` `/cakes/{cakeId}`

## Security

- `OAuth` (OAuth2) — scopes: `cakes:write` — A token for a program that manages the cakes.

## Path parameters

**cakeId** `string` uuid required — The id of the cake.

## Responses

### `204` — The cake is removed.

### `404` — The shop has no such cake.

[`Problem`](#type-Problem) — Why a request failed.

## Referenced types

### <a id="type-Problem"></a>Problem

`object` — Why a request failed.
- **type** `string` uri
- **title** `string` required
- **status** `integer` required (minimum: 400, maximum: 599)
- **detail** `string`
- **errors** [`ProblemPropertiesErrorsItems[]`](#type-Problem_properties_errors_items)

### <a id="type-Problem_properties_errors_items"></a>ProblemPropertiesErrorsItems

`object`
- **field** `string` required
- **message** `string` required