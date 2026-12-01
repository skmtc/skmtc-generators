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

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-msw
```

Edit the source in `.skmtc/<project>/gen-msw/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).