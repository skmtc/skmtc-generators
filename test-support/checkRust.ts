// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs cargo over them
import { basename, dirname, join } from '@std/path'

type CheckRustArgs = {
  /** The folder of the Rust module that the artifacts make, as `settings.basePath` names it. */
  name: string
  /** A run's artifacts, keyed by path from the `src` folder of the crate. */
  artifacts: Record<string, string>
  /** Folders of hand-written `.rs` files that go into the folder of the module. */
  baseFiles?: URL[]
  /** Lines of `[dependencies]` that the crate needs beside serde: `reqwest = "0.12"`. */
  dependencies?: string[]
  /** A test file that goes into the `tests` folder of the crate, and that `cargo test` runs. */
  test?: URL
}

const SETUP =
  'Install Rust 1.70 or later (https://rustup.rs), and put `cargo` on the PATH.'

/** The crate that holds the module. `cargo check` gets the two crates of serde. */
const toCargoToml = (dependencies: string[]): string => `[package]
name = "sdk"
version = "0.0.1"
edition = "2021"

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
${dependencies.join('\n')}
`

/** The files of the crate: a run's artifacts, the hand-written files, the test, `Cargo.toml` and `lib.rs`. */
const toSources = async (
  { name, artifacts, baseFiles = [], dependencies = [], test }: CheckRustArgs
): Promise<Map<string, string>> => {
  const sources = new Map(
    Object.keys(artifacts).toSorted().map(path => [join('src', path), artifacts[path]])
  )

  for (const folder of baseFiles) {
    for await (const entry of Deno.readDir(folder)) {
      if (entry.isFile && entry.name.endsWith('.rs')) {
        sources.set(
          join('src', name, entry.name),
          await Deno.readTextFile(new URL(entry.name, folder))
        )
      }
    }
  }

  if (test) {
    sources.set(join('tests', basename(test.pathname)), await Deno.readTextFile(test))
  }

  sources.set('Cargo.toml', toCargoToml(dependencies))
  sources.set(join('src', 'lib.rs'), `pub mod ${name};\n`)

  return sources
}

/**
 * Write a run's artifacts to a Rust crate of their own, below a `lib.rs`
 * that declares their folder as a module, then run `cargo check` with
 * each warning as an error: an import that no line reads and a name in
 * the wrong case are faults of the generator. With a `test` file, it runs
 * `cargo test` after that.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `cargo` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=cargo`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task. `cargo check` needs the
 * network the first time serde is not in the registry of cargo. Each run
 * builds into one shared folder, so that serde is compiled once.
 */
export const checkRust = async (args: CheckRustArgs): Promise<string[]> => {
  const { test } = args
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const failures: string[] = []
    const decoder = new TextDecoder()

    for (const command of ['check', ...(test ? ['test'] : [])]) {
      const result = await new Deno.Command('cargo', {
        args: [command, '--quiet', '--color', 'never'],
        cwd: root,
        env: {
          RUSTFLAGS: '-D warnings',
          CARGO_TARGET_DIR: join(dirname(root), 'skmtc-generated-cargo-target')
        },
        stdout: 'piped',
        stderr: 'piped'
      }).output()

      if (result.code !== 0) {
        failures.push(
          `cargo ${command} failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`
        )
      }
    }

    return failures
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`cargo\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}
