# @skmtc/gen-supabase-hono

Supabase Hono generator for [Skmtc](https://skm.tc)

## Stack

gen-supabase-hono inserts definitions of `@skmtc/gen-zod`, which inserts
types of `@skmtc/gen-typescript`. Core needs both generators in the stack, so
install them too:

```bash
skmtc install @skmtc/gen-supabase-hono @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-supabase-hono inserts, name the other two in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-zod", "@skmtc/gen-typescript"] } }
```

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-supabase-hono
```

Edit the source in `.skmtc/<project>/gen-supabase-hono/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).