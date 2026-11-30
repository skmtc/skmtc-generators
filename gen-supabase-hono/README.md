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

## License

[MIT](LICENSE).