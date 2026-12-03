// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs php over them
import { basename, dirname, join } from '@std/path'

type CheckPhpArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /**
   * Folders of hand-written files. Each `.php` file in them is loaded with
   * the generated files.
   */
  baseFiles?: URL[]
  /**
   * The Composer packages that the files need: `['guzzlehttp/guzzle:^7.0']`.
   * `composer require` installs them, which needs the network the first
   * time, and the script loads their classes.
   */
  packages?: string[]
  /**
   * A PHP script that runs after every generated file is loaded. It can
   * name each generated class, and fails the check when it throws.
   */
  test?: URL
  /** Files that the `test` script requires. Each one goes beside it, under its own name. */
  support?: URL[]
}

const SETUP = 'Install PHP 8.2 or later (https://www.php.net/downloads), and put `php` on the PATH.'

const COMPOSER_SETUP = 'Install Composer (https://getcomposer.org/download), and put `composer` on the PATH.'

/**
 * The script that loads every generated file. PHP compiles a file when it
 * loads it, so a file that PHP refuses stops the script with the message
 * of the compiler. A warning and a deprecation stop it too.
 */
const LOADER = `<?php

declare(strict_types=1);

error_reporting(E_ALL);

set_error_handler(static function (int $level, string $message, string $file, int $line): bool {
    throw new ErrorException($message, 0, $level, $file, $line);
});

if (is_file(__DIR__ . '/vendor/autoload.php')) {
    require __DIR__ . '/vendor/autoload.php';
}

$files = new RegexIterator(
    new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/generated')),
    '/\\\\.php$/',
);

foreach ($files as $file) {
    require_once $file->getPathname();
}

if (is_file(__DIR__ . '/test.php')) {
    require __DIR__ . '/test.php';
}
`

/** Installs the Composer packages into `root`. Throws when `composer` is missing. */
const toComposerOutput = async (root: string, packages: string[]): Promise<Deno.CommandOutput> => {
  try {
    return await new Deno.Command('composer', {
      args: ['require', '--no-interaction', '--no-progress', ...packages],
      cwd: root,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`composer\` is not on the PATH. ${COMPOSER_SETUP}`, { cause: error })
    }

    throw error
  }
}

/** The files of the folder: a run's artifacts, the loader, the support files, the hand-written files and the test. */
const toSources = async (
  { artifacts, baseFiles = [], test, support = [] }: CheckPhpArgs
): Promise<Map<string, string>> => {
  const sources = new Map(
    Object.keys(artifacts).toSorted().map(path => [join('generated', path), artifacts[path]])
  )

  sources.set('load.php', LOADER)

  for (const file of support) {
    sources.set(basename(file.pathname), await Deno.readTextFile(file))
  }

  for (const [index, folder] of baseFiles.entries()) {
    for await (const entry of Deno.readDir(folder)) {
      if (entry.isFile && entry.name.endsWith('.php')) {
        sources.set(
          join('generated', `base-files-${index}`, entry.name),
          await Deno.readTextFile(new URL(entry.name, folder))
        )
      }
    }
  }

  if (test) {
    sources.set('test.php', await Deno.readTextFile(test))
  }

  return sources
}

/**
 * Write a run's artifacts to a folder of their own, with the hand-written
 * files and the Composer packages that they need, and load each file with
 * `php`, which compiles it. Then run the `test` script, when there is one.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `php` or
 * `composer` is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=php` (with `composer` for `packages`), which the
 * default test tasks do not grant: call it from a `test:typecheck` task.
 */
export const checkPhp = async (args: CheckPhpArgs): Promise<string[]> => {
  const { packages = [] } = args
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const decoder = new TextDecoder()

    if (packages.length > 0) {
      const install = await toComposerOutput(root, packages)

      if (install.code !== 0) {
        return [`composer require failed:\n${decoder.decode(install.stdout)}${decoder.decode(install.stderr)}`]
      }
    }

    const result = await new Deno.Command('php', {
      args: ['load.php'],
      cwd: root,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    return result.code === 0
      ? []
      : [`php load.php failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`]
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`php\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}
