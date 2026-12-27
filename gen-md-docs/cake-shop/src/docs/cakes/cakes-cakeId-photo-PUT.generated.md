---
type: operation
title: "Upload the photo of a cake."
operationId: "uploadCakePhoto"
method: PUT
path: "/cakes/{cakeId}/photo"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# Upload the photo of a cake.

Stores a photo for a cake, in place of the photo that it has.

`PUT` `/cakes/{cakeId}/photo`

## Security

- `OAuth` (OAuth2) — scopes: `cakes:write` — A token for a program that manages the cakes.

## Path parameters

**cakeId** `string` uuid required — The id of the cake.

## Request body

**Required.**

The photo and its caption.

Content type: `multipart/form-data`

`object`
- **file** `string` binary required
- **caption** `string` (max length: 140)

## Responses

### `200` — Where the photo is.

`object`
- **url** `string` uri required

### `404` — The shop has no such cake.

[`Problem`](#type-Problem) — Why a request failed.

## Referenced types

### <a id="type-Problem"></a>Problem

`object` — Why a request failed.
- **type** `string` uri
- **title** `string` required
- **status** `integer` required (minimum: 400, maximum: 599)
- **detail** `string`
- **errors** `object[]`
  - **field** `string` required
  - **message** `string` required