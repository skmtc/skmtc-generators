# @skmtc/gen-kotlin-spring

Spring Boot server code from OpenAPI `paths` — per tag, ONE generated
file holding a `@RestController` with complete delegating bodies and
the `<Tag>Service` interface the consumer implements. Generated output
is complete, never a stub; business logic lives behind the service
seam in hand-written code.

```kotlin
interface UsersService {
    fun getUsersId(id: String, verbose: Boolean? = null): User

    fun postUsers(body: CreateUserBody): User
}

@RestController
class UsersController(
    private val service: UsersService
) {
    @GetMapping("/users/{id}")
    fun getUsersId(@PathVariable("id") id: String, @RequestParam("verbose") verbose: Boolean?): User = service.getUsersId(id, verbose)

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    fun postUsers(@RequestBody body: CreateUserBody): User = service.postUsers(body)
}
```

The consumer writes one class per tag — pure logic, no web concerns:

```kotlin
@Service
class DefaultUsersService : UsersService { ... }
```

For a large document that is a lot of signatures to type out, so the
`emitServiceImplementations` enrichment generates each one as a
scaffold whose every method throws 501 — the app starts and every
endpoint answers before any logic exists:

```kotlin
@Service
class DefaultUsersService : UsersService {
    override fun getUsersId(id: String, verbose: Boolean?): User =
        throw ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "getUsersId is not implemented")
}
```

The scaffold is a generated file, and each `skmtc generate` writes it
again. Before you write logic into a class, copy the class into a file
of your own and turn `emitServiceImplementations` off. A later schema
change then reaches your class as a COMPILE error from the regenerated
interface, which is the point — a new operation must not disappear
silently.

Two tags that give one name (`pets` and `Pets`, or `user-items` and
`user_items`) share one interface and one controller.

## Usage

The default export IS the entry — there are no constructor options.
Everything configurable rides the enrichment channel (see below), so
the generator runs CLI-only and carries no module state.

DTOs come from `@skmtc/gen-kotlin-jackson` (peer). Core needs the entry
of that generator in the stack, because the entry tells core how to read
its enrichments. A stack with only gen-kotlin-spring fails before the run
starts, and the message names gen-kotlin-jackson. In the stack,
gen-kotlin-jackson also writes the schemas that no operation references.
To write only the DTOs that the API refers to, name
`@skmtc/gen-kotlin-jackson` in `settings.skip` of `skmtc.config.json`.
Both generators must pin the SAME `@skmtc/lang-kotlin`.

## Error channel (generated)

One `ApiError.generated.kt` per `basePackage`: a plain
`data class ApiError(status, message?)` — Jackson binds it natively,
no serialization annotation needed — plus a `@RestControllerAdvice`
mapping Spring's own `ResponseStatusException` to it. Service classes
throw `ResponseStatusException(HttpStatus.NOT_FOUND, "No such user")`
— no custom exception vocabulary. The advice exists to keep the error
shape stable and documented rather than whatever Spring Boot's default
error rendering emits.

A schema of the document can be named `ApiError` too. When both generators
have one `basePackage`, the schema keeps the name. The error class is then
`ApiError2`, and the advice returns that class.

## Enrichments

**Two `basePackage` values are REQUIRED**, both in the `_generator`
scope, neither with a default — a placeholder package must never ship
into consumer code:

```jsonc
// skmtc.config.json#settings.enrichments
{
  "@skmtc/gen-kotlin-spring":  { "_generator": { "basePackage": "com.acme.orders.api" } },
  // The model peer. Required even when its transform is NOT registered:
  // spring reads it through the peer's router for every DTO type. May
  // equal or differ from the package above.
  "@skmtc/gen-kotlin-jackson": { "_generator": { "basePackage": "com.acme.orders.models" } }
}
```

If the peer's value is missing, the run fails and writes no files. The
`RUN_FAILED` issue in `manifest.parseIssues` names the setting:
`gen-kotlin-jackson needs _generator.basePackage, the Kotlin package
every model is written to`.

Optional generator-scope config:

- **`routePrefix`** — the path every route hangs under, e.g. `"/api"` for
  a service whose operations answer at `/api/customers`. Rendered as a
  class-level `@RequestMapping`. `/`-led path segments, no trailing slash
  (`/api`, `/api/v2`; `/api/` and `api` are rejected). It is stated rather
  than read from the document's `servers`: that URL says where the API is
  hosted today, a deployment fact that needn't be where this service will
  run. Absent means no prefix.

  Not called `basePath`, which `skmtc.config.json` already spends on
  `settings.basePath` — the filesystem root the generated files land under.

- **`emitServiceImplementations`** (boolean, off when absent) — write a
  `Default<Tag>Service.generated.kt` scaffold beside each `<Tag>Api`, in
  the same package. Leave it off for a project whose implementations
  already exist: a second `@Service` bean per interface fails Spring's
  injection at startup.

Per-operation config under
`enrichments["@skmtc/gen-kotlin-spring"][path][method].main`:

- **`serviceMethodName`** — rename the derived method
  (`getCreditNotesId` → `getCreditNote`); applies to the service
  declaration AND the controller delegation in lockstep.

Write the settings of an operation below `main` only. Spring takes one
handler for a route, so an operation has one method. The run reports
another variant as `notSupported` in `manifest.results`, and writes
nothing for it.

## Consumer setup (Jackson end-to-end)

- `spring-boot-starter-web` — keep `spring-boot-starter-json`; Jackson
  is what binds the generated DTOs.
- `com.fasterxml.jackson.module:jackson-module-kotlin`, so Jackson can
  construct Kotlin data classes that have no no-arg constructor. Spring
  Boot registers it automatically once it is on the classpath.
- `kotlin-reflect` on the classpath; the `plugin.spring` Gradle plugin.
- Component-scan the generated `basePackage` AND your service classes.

## v1 policy

- One file per tag (`UsersApi.generated.kt`), plus an optional
  `DefaultUsersService.generated.kt` scaffold; untagged → `Default…`;
  multi-tag → first tag. Method names from method+path.
- Path/query/header/body binding with explicit wire names; lowest-2xx JSON
  return type; the `Accept`, `Content-Type` and `Authorization` headers are
  skipped, which the Parameter Object requires; `@ResponseStatus` for 201/202/204. Operation
  `summary`/`description` renders as KDoc on the seam method.
- Optional query/body parameters default to `null` on the SERVICE
  seam only (named-args ergonomics for callers and tests); the
  controller signature stays an exact binding.
- `routePrefix` becomes a class-level `@RequestMapping` on each controller,
  so method mappings stay exactly the paths the document declares. Set
  `server.servlet.context-path` as well and the two stack.
- Named exclusions: cookie params, non-JSON content,
  multi-status unions, `ResponseEntity<T>`, security annotations,
  WebFlux/`suspend`, kotlinx-serialization flavor.

Specs: `skmtc/notes/lang/25-kotlin-controller-service-architecture.md`
(+ `28` serviceMethodName/KDoc, `29` error channel).

## Dependencies

The model peer is `@skmtc/gen-kotlin-jackson`, declared in this
package's `deno.json` as a **relative path** (`../gen-kotlin-jackson/mod.ts`)
rather than the exact `jsr:` pin every published peer pair uses
(gen-tanstack-query-fetch-zod → gen-zod, gen-express → gen-valibot):
gen-kotlin-jackson is not yet published, so no pin exists. The release
cascade discovers peer edges from `jsr:` pins in member `imports` — when
jackson publishes, this mapping MUST become an exact pin or the
spring → jackson edge stays invisible to the cascade.
