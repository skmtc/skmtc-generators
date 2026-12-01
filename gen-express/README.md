# @skmtc/gen-express

Express server generator for [Skmtc](https://skm.tc)

Generates Express.js route handlers from OpenAPI operations with:
- Routes grouped by first path segment
- Valibot request/response validation
- Auth middleware based on OpenAPI security definitions
- External service function calls
- Type-safe parameter extraction

## Stack

gen-express inserts definitions of `@skmtc/gen-valibot`, which inserts types
of `@skmtc/gen-typescript`. Core needs both generators in the stack, so
install them too:

```bash
skmtc install @skmtc/gen-express @skmtc/gen-valibot @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-express inserts, name the other two in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-valibot", "@skmtc/gen-typescript"] } }
```

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-express
```

Edit the source in `.skmtc/<project>/gen-express/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
