/**
 * A full Parse → Generate → Render run over a shared fixture. Artifact keys and
 * import text are where a host-specific path separator shows (an OS-aware
 * `join` spelled `@/types/x.ts` as `@\types\x.ts` on Windows), so they are
 * pinned here and run on both the Linux and the Windows runner.
 */
import { assertEquals, assertStringIncludes } from "@std/assert";
import { modelDocument, runE2eFixture } from "@skmtc/test-support";
import { typescriptEntry } from "@skmtc/gen-cli-typescript";
import { zodEntry } from "../src/mod.ts";

const { artifacts } = runE2eFixture({
  id: "@skmtc/gen-cli-zod",
  entry: zodEntry,
  document: modelDocument,
  // The type of a model in a cycle is the gen-typescript clone's.
  peers: [typescriptEntry],
});

Deno.test("e2e - artifact keys are forward-slash paths under basePath", () => {
  assertEquals(Object.keys(artifacts).sort(), [
    "src/types/Status.generated.ts",
    "src/types/User.generated.ts",
  ]);
});

Deno.test("e2e - generated imports name workspace paths with forward slashes", () => {
  assertStringIncludes(
    artifacts["src/types/User.generated.ts"],
    `import {status} from '@/types/Status.generated.ts'\n`,
  );
});
