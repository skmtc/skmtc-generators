# @skmtc/gen-shadcn-form

Shadcn Form generator for [Skmtc](https://skm.tc)

## Stack

gen-shadcn-form inserts definitions of `@skmtc/gen-shadcn-select`,
`@skmtc/gen-tanstack-query-supabase-zod`, `@skmtc/gen-zod` and
`@skmtc/gen-typescript`. Core needs each of them in the stack, so install
them too:

```bash
skmtc install @skmtc/gen-shadcn-form @skmtc/gen-shadcn-select @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every operation or model that it
supports. To write only what gen-shadcn-form inserts, name the other
generators in `settings.skip` of `skmtc.config.json`:

```json
{
  "settings": {
    "skip": [
      "@skmtc/gen-shadcn-select",
      "@skmtc/gen-tanstack-query-supabase-zod",
      "@skmtc/gen-zod",
      "@skmtc/gen-typescript"
    ]
  }
}
```

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-shadcn-form
```

Edit the source in `.skmtc/<project>/gen-shadcn-form/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).