---
type: operation
title: "Add a cake."
operationId: "createCake"
method: POST
path: "/cakes"
servers:
  - "https://{region}.cakeshop.example/v1"
tags:
  - "cakes"
---

# Add a cake.

Adds a cake to the shop.

`POST` `/cakes`

## Security

- `OAuth` (OAuth2) — scopes: `cakes:write` — A token for a program that manages the cakes.

## Request body

**Required.**

The cake to add.

[`Cake`](#type-Cake) — A cake that the shop sells.

```json
{
  "name": "Black Forest"
}
```

## Responses

### `201` — The cake that the shop added.

[`Cake`](#type-Cake) — A cake that the shop sells.

**Links**

- **GetCake** → `getCake` — The cake that the shop added.

```json
{
  "name": "Black Forest"
}
```

### `422` — The cake is not valid.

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