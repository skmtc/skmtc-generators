# @skmtc/gen-shadcn-table

Shadcn Table generator for [Skmtc](https://skm.tc)

## Stack

gen-shadcn-table inserts definitions of
`@skmtc/gen-tanstack-query-supabase-zod`, `@skmtc/gen-zod` and
`@skmtc/gen-typescript`. Core needs each of them in the stack, so install
them too:

```bash
skmtc install @skmtc/gen-shadcn-table @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every operation or model that it
supports. To write only what gen-shadcn-table inserts, name the other
generators in `settings.skip` of `skmtc.config.json`:

```json
{
  "settings": {
    "skip": ["@skmtc/gen-tanstack-query-supabase-zod", "@skmtc/gen-zod", "@skmtc/gen-typescript"]
  }
}
```

## License

[MIT](LICENSE).