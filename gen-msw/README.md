# @skmtc/gen-msw

MSW handler generator for [Skmtc](https://skm.tc)

## Stack

gen-msw inserts types of `@skmtc/gen-typescript`. Core needs that generator
in the stack, so install it too:

```bash
skmtc install @skmtc/gen-msw @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only the types that gen-msw inserts, name gen-typescript in `settings.skip` of
`skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-typescript"] } }
```

## License

[MIT](LICENSE).