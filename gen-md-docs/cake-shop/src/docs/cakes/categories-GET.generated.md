---
type: operation
title: "List the categories."
operationId: "listCategories"
method: GET
path: "/categories"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# List the categories.

Lists the categories of cakes, each with the categories in it. It needs no key.

`GET` `/categories`

## Responses

### `200` — The top categories.

[`Category[]`](#type-Category)

## Referenced types

### <a id="type-Category"></a>Category

`object` — A category of cakes. A category can have categories in it.
- **name** `string` required
- **children** [`Category[]`](#type-Category)