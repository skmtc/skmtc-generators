---
type: operation
title: "Change a cake."
operationId: "updateCake"
method: PATCH
path: "/cakes/{cakeId}"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# Change a cake.

Changes the fields of a cake that the body has.

`PATCH` `/cakes/{cakeId}`

## Security

- `OAuth` (OAuth2) — scopes: `cakes:write` — A token for a program that manages the cakes.

## Path parameters

**cakeId** `string` uuid required — The id of the cake.

## Request body

**Required.**

The fields to change.

[`PatchApiCakesCakeIdBody`](#type-PatchApiCakesCakeIdBody)

## Responses

### `200` — The cake after the change.

[`Cake`](#type-Cake) — A cake that the shop sells.

```json
{
  "name": "Black Forest"
}
```

### `404` — The shop has no such cake.

[`Problem`](#type-Problem) — Why a request failed.

## Referenced types

### <a id="type-Cake"></a>Cake

`object` — A cake that the shop sells.
- **id** `string` uuid required read-only
- **name** `string` required (min length: 1, max length: 80)
- **sku** `string` (pattern: `^CK-[0-9]{4}$`) — The stock number of the cake.
- **flavor** [`Flavor`](#type-Flavor) required (`chocolate`, `vanilla`, `lemon`, `carrot`, `red-velvet`) — The flavor of a cake.
- **price** [`Money`](#type-Money) required — An amount of money.
- **layers** `integer` required (minimum: 1, maximum: 12, default: `2`)
- **vegan** `boolean` (default: `false`)
- **rating** `number` float (minimum: 0, maximum: 5)
- **tags** `string[]` (max items: 10, unique items)
- **decoration** [`Decoration`](#type-Decoration) — What is on top of a cake.
- **nutrition** [`CakePropertiesNutrition`](#type-Cake_properties_nutrition) — Grams in one slice, by nutrient.
- **recipeNotes** `string` write-only — Notes for the bakers. The shop does not send them back.
- **shape** `string` deprecated — Use `tags`.
- **retiredAt** `string` date-time nullable
- **createdAt** `string` date-time required read-only

### <a id="type-Cake_properties_nutrition"></a>CakePropertiesNutrition

`object` — Grams in one slice, by nutrient.
- **«additional properties»** `number`

### <a id="type-Decoration"></a>Decoration

`union` — What is on top of a cake.
- [`Topper`](#type-Topper) — A figure on top of a cake.
- [`Inscription`](#type-Inscription) — Words on top of a cake.

### <a id="type-Flavor"></a>Flavor

`string` (`chocolate`, `vanilla`, `lemon`, `carrot`, `red-velvet`) — The flavor of a cake.

### <a id="type-Inscription"></a>Inscription

`object` — Words on top of a cake.
- **kind** `string` required (`inscription`)
- **text** `string` required (max length: 40)

### <a id="type-Money"></a>Money

`object` — An amount of money.
- **amount** `integer` int64 required (minimum: 0) — The amount in the smallest unit of the currency.
- **currency** [`MoneyPropertiesCurrency`](#type-Money_properties_currency) required (`EUR`, `USD`, `GBP`)

### <a id="type-Money_properties_currency"></a>MoneyPropertiesCurrency

`string` (`EUR`, `USD`, `GBP`)

### <a id="type-PatchApiCakesCakeIdBody"></a>PatchApiCakesCakeIdBody

`object`
- **name** `string` (min length: 1, max length: 80)
- **price** [`Money`](#type-Money) — An amount of money.
- **vegan** `boolean`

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

### <a id="type-Topper"></a>Topper

`object` — A figure on top of a cake.
- **kind** `string` required (`topper`)
- **figure** `string` required