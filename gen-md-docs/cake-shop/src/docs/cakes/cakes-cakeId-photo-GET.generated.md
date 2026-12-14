---
type: operation
title: "Get the photo of a cake."
operationId: "getCakePhoto"
method: GET
path: "/cakes/{cakeId}/photo"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# Get the photo of a cake.

Gets the photo of a cake as a PNG image.

`GET` `/cakes/{cakeId}/photo`

## Security

- `ApiKey` (API key in header `X-Api-Key`) — The key of the shop.

## Path parameters

**cakeId** `string` uuid required — The id of the cake.

## Responses

### `200` — The photo.

Content type: `image/png`

`string` binary

### `404` — The cake has no photo.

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