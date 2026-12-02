// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs php over them
import { dirname, join } from '@std/path'

type CheckPhpArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /**
   * A PHP script that runs after every generated file is loaded. It can
   * name each generated class, and fails the check when it throws.
   */
  test?: URL
}

const SETUP = 'Install PHP 8.2 or later (https://www.php.net/downloads), and put `php` on the PATH.'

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

/**
 * Write a run's artifacts to a folder of their own and load each file
 * with `php`, which compiles it. Then run the `test` script, when there
 * is one.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `php` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=php`, which the default test tasks do not grant:
 * call it from a `test:typecheck` task.
 */
export const checkPhp = async ({ artifacts, test }: CheckPhpArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = new Map(
      Object.keys(artifacts).toSorted().map(path => [join('generated', path), artifacts[path]])
    )

    sources.set('load.php', LOADER)

    if (test) {
      sources.set('test.php', await Deno.readTextFile(test))
    }

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const result = await new Deno.Command('php', {
      args: ['load.php'],
      cwd: root,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    const decoder = new TextDecoder()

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
