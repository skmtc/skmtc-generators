import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { API_FILE, LIB_REQUEST as SDK_REQUEST, OperationArgs } from '@skmtc/gen-sdk'
import { List } from '@skmtc/core/List'
import { toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { RawBodyRead, SchemaBodyRead } from './ActionBody.ts'
import { ContentTypeChoice, RawParts, type RequestExpression, SdkRequestCall, SecretValues } from './ActionRequest.ts'
import { ArgsCheck, CommandValues, type ScopeChoice } from './ActionValues.ts'
import type { CliRequestBody } from './CliRequestBody.ts'
import { ValueShape } from './CliField.ts'
import type { CommandInputs } from './CommandInputs.ts'
import { LIB_OUTPUT, LIB_PROGRESS, LIB_PROMPT, LIB_RUN } from './paths.ts'
import type { ProgramSettings } from './ProgramSettings.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link MaskedBodyPaths}. */
type MaskedBodyPathsArgs = {
  context: GenerateContextType
  /** The path in the body of each sensitive property that has an option: `[['token'], ['origin', 'key']]`. */
  paths: string[][]
}

/** `, sensitiveBodyPaths: [["token"]]`: what `printDryRun` masks in the body (spec R23), after the request. */
class MaskedBodyPaths extends TsSnippet {
  paths: string[][]

  constructor({ context, paths }: MaskedBodyPathsArgs) {
    super({ context })

    this.paths = paths
  }

  override toString(): string {
    return `, sensitiveBodyPaths: ${JSON.stringify(this.paths)}`
  }
}

/** Arguments for {@link TextOutput}. */
type TextOutputArgs = {
  context: GenerateContextType
}

/** `, {text: options.text === true}`: what `printResponse` takes after the response, for a command with `--text`. */
class TextOutput extends TsSnippet {
  constructor({ context }: TextOutputArgs) {
    super({ context })
  }

  override toString(): string {
    return `, {text: options.text === true}`
  }
}

/** Arguments for {@link CliAction}. */
type CliActionArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  operation: OasOperation
  /** The SDK's request function of the operation. */
  requestFunction: string
  inputs: CommandInputs
  program: ProgramSettings
  requestBody: CliRequestBody
  /** The command's identifier: an inline schema has a name made from it. */
  identifier: string
  /** The confirmation sentence, or `nothing` when the command does not ask. */
  confirm: Maybe<string>
  /** Whether the success response is binary, so the command has `--text` (spec R33a). */
  binaryOutput: boolean
}

/**
 * `.action(function () { return runAction(async () => { ... }) })`: what the
 * command does, as code. It reads the values and checks them (spec R36),
 * reads the body, gets the request from the SDK, then prints it with
 * secrets masked (`--dry-run`, R23, R24) or sends it and prints the response
 * (R31 to R35). Before it sends, it asks, where the command needs
 * confirmation (R21, R22).
 *
 * The flow follows the generated handlers of cloudflare/cf
 * (`packages/cli/src/commands/_generated/*`).
 */
export class CliAction extends TsSnippet {
  /** One for each scope parameter of the path (spec R8a). */
  scopes: List<ScopeChoice>
  /** `nothing` when the operation has no parameters. */
  args: Maybe<ArgsCheck>
  /** `nothing` when the operation has no body. */
  body: Maybe<SchemaBodyRead | RawBodyRead>
  /**
   * How the body is read with the raw media type in `--content-type`: a file
   * that is sent as it is (spec R20). `nothing` when the body has no raw
   * type next to its default one.
   */
  rawBody: Maybe<RawBodyRead>
  /** The SDK's request, with what the command line changes in it. */
  request: RequestExpression
  /** The sensitive properties of the body that have an option. `nothing` when there is none. */
  masked: Maybe<MaskedBodyPaths>
  /** The confirmation sentence: `''` when the command asks with none, `nothing` when it does not ask. */
  confirm: Maybe<string>
  /** `POST /accounts/{account_id}/d1/database`: what the progress line shows. */
  /** `PATCH`. */
  method: string
  /** The path template of the operation. */
  path: string
  /** `nothing` unless the command has `--text`. */
  text: Maybe<TextOutput>

  constructor(
    {
      context,
      destinationPath,
      operation,
      requestFunction,
      inputs,
      program,
      requestBody,
      identifier,
      confirm,
      binaryOutput,
    }: CliActionArgs,
  ) {
    super({ context })

    const at = { context, destinationPath }
    const sdkArgs = new OperationArgs({ operation })
    const sdkBody = sdkArgs.body
    const { required } = sdkBody
    const values = new CommandValues({ ...at, inputs, program })
    const bodyOptions = inputs.options.filter(({ field }) => field.location === 'body')
    const sensitivePaths = bodyOptions.filter(({ field }) => field.sensitive).map(({ field }) => field.wirePath)
    const sensitive = inputs.sent.filter((field) => field.sensitive).map((field) => field.wireName)
    // `--content-type` names one of these, or one that the SDK's request function sends itself.
    const sent = [sdkBody.media, sdkBody.raw].flatMap((media) => media.map(({ mediaType }) => [mediaType]).valueOr([]))
    const others = requestBody.mediaTypes.filter(({ mediaType }) => !sent.includes(mediaType))

    this.scopes = new List(values.scopes, '\n')
    this.args = operation.toParams(['path', 'query', 'header']).length === 0
      ? nothing
      : new ArgsCheck({ ...at, operation, identifier, given: values.given })
    this.body = sdkBody.media.map((media) =>
      match(media)
        .returnType<CliAction['body']>()
        .with({ kind: 'raw' }, (raw) => new RawBodyRead({ ...at, ...raw, required }))
        // A body with a media type has a schema.
        .otherwise(() =>
          sdkBody.schema.map((schema) =>
            new SchemaBodyRead({ ...at, inputs, requestBody, schema, required, identifier })
          )
        )
    )
    this.rawBody = sdkBody.raw.map((raw) => new RawBodyRead({ ...at, ...raw, required }))

    const call = new SdkRequestCall({
      context,
      functionName: requestFunction,
      sdkArgs,
      body: sdkBody.media.map(({ kind }) => ({
        context,
        // The SDK takes a raw body as bytes when its schema is a file, else as text.
        text: kind === 'raw' && !sdkBody.schema.map((schema) => new ValueShape({ schema }).file).valueOr(false),
        required,
      })),
    })
    const form = requestBody.parts
      .map(({ payload }): RequestExpression => new RawParts({ ...at, request: call, payload, options: bodyOptions }))
      .valueOr(call)
    const encoded = others.length === 0 ? form : new ContentTypeChoice({ ...at, request: form, others })

    this.request = sensitive.length === 0 ? encoded : new SecretValues({ ...at, request: encoded, names: sensitive })
    this.masked = sensitivePaths.length === 0 ? nothing : new MaskedBodyPaths({ context, paths: sensitivePaths })
    this.confirm = confirm
    this.method = operation.method.toUpperCase()
    this.path = operation.path
    this.text = binaryOutput ? new TextOutput({ context }) : nothing

    this.register({
      imports: {
        [LIB_OUTPUT]: ['printDryRun', 'printResponse'],
        // An empty list would write an import of nothing.
        ...(confirm.isNothing() ? {} : { [LIB_PROMPT]: ['confirmRequest'] }),
        'node:process': [{ default: 'process' }],
        [LIB_RUN]: ['runAction'],
        [LIB_PROGRESS]: ['withProgress'],
        [API_FILE]: ['api'],
        [SDK_REQUEST]: ['buildRequest', 'sendRequest'],
      },
      destinationPath,
    })
  }

  override toString(): string {
    // With the raw media type in `--content-type`, the body is the file, as it is.
    const rawChoice = this.rawBody.map((raw) => `options.contentType === ${toStringLiteral(raw.mediaType)} ? ${raw} : `)
    const body = this.body.map((read) => `const body = ${rawChoice}${read}`)
    // What the progress line shows: the method and the path template.
    const requestLine = `${this.method} ${this.path}`
    const confirmation = this.confirm.map((sentence) =>
      `await confirmRequest({sentence: ${
        toStringLiteral(sentence)
      }, requestLine: \`\${request.printable.method} \${request.printable.url}\`, force: options.force === true})`
    )

    return `.action(function () {
    return runAction(async () => {
      const options = this.opts()
      const globals = this.optsWithGlobals()
      const client = {api, baseUrl: globals.baseUrl}
      ${this.scopes}
      ${this.args}
      ${body}
      const request = buildRequest(client, ${this.request})

      if (options.dryRun === true) {
        printDryRun({request${this.masked}})
      }

      ${confirmation}
      const response = await withProgress(${toStringLiteral(requestLine)}, () => sendRequest(request))

      process.exitCode = await printResponse(response${this.text})
    })
  })`
  }
}
