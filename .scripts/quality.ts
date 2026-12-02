#!/usr/bin/env -S deno run --allow-read --allow-write --allow-env
/**
 * The quality record: how simple the source of each generator is, and how
 * close it is to a tree of producer classes that write code only in
 * `toString()`.
 *
 * For each `gen-*` folder it reads each `.ts` file under `src/`, test files
 * left out, and counts:
 *
 * 1. Complexity: the functions, their mean score, the highest score, and the
 *    functions over the limit of 10.
 * 2. Functions outside a class: those with a reason, and the others by name.
 * 3. Code built by concatenation: `+` and `+=` on a string, `.join(`, and
 *    `.push(` of a string in a function that returns a string.
 * 4. Template literals that hold code outside a `toString()` method.
 * 5. Imports from `@skmtc/core`: from its root, and from a path of its own.
 *
 * The record is `quality.json`. Run from the root of the repository:
 *
 *   deno task quality            prints the table
 *   deno task quality --check    fails when a number is worse than the record
 *   deno task quality --update   writes the record
 *
 * `--generators a,b` takes only those folders.
 *
 * `--update` writes no record for a generator that has none and that does
 * not meet the bar (`BAR` below): a new generator starts at the bar. The
 * generators of the first record were written as they were.
 *
 * The complexity rules are those of `scripts/complexity.ts` in the
 * `skmtc-generator` skill (`deno/docs/skills/skmtc-generator/` in the `skmtc`
 * repo), copied here because this repository must run alone. `scoreSource`,
 * `isSwitch` and `toLimitedScore` are the same as there, so the two give the
 * same numbers. Change them together.
 *
 * The other counts read the syntax only, with no types. They miss a string
 * that only a type would show (`a + b` over two variables), and that is the
 * price of a check that needs no toolchain.
 */
import ts from 'typescript'

const ROOT = new URL('../', import.meta.url)
const RECORD_FILE = new URL('./quality.json', import.meta.url)

/** The limit of `scripts/complexity.ts` for one function. */
export const MAX_COMPLEXITY = 10

/**
 * What a generator with no record must meet before `--update` writes its
 * record. The numbers come from the two generators that the owner names as
 * examples: `gen-effect-http` (an operation generator, mean 1.54) and
 * `gen-effect-schema` (a model generator, mean 2.91). Neither has a function
 * over the limit. `gen-effect-http` has no function outside a class without
 * a reason and no concatenation, and the bar asks the same of a new
 * generator. No generator meets the last number yet: each one imports from
 * the root of `@skmtc/core`.
 */
export const BAR = {
  /** The highest mean complexity. */
  mean: 3.0,
  /** Functions over `MAX_COMPLEXITY`. The cases of a router do not count. */
  over: 0,
  /** Functions outside a class with no reason. */
  other: 0,
  /** `+`, `+=`, `.join(` and `.push(` that build a string, together. */
  concatenation: 0,
  /** Imports from the root of `@skmtc/core`. */
  barrel: 0
}

/** The files in which a function outside a class has a reason: identity, enrichments and the entry. */
const ALLOWED_FILES = new Set(['base.ts', 'enrichments.ts', 'mod.ts'])

const CORE = '@skmtc/core'

export type SourceFile = {
  /** From the `src` folder of the generator. */
  file: string
  text: string
}

export type Unit = {
  file: string
  line: number
  name: string
  score: number
  cases: number
  /** A function that no class holds. The value of a variable is not a function. */
  outsideClass: boolean
  /** A function whose return type is `value is T`. */
  typeGuard: boolean
  /** It holds a `switch` on a `type`: `switch (schema.type)`. */
  typeSwitch: boolean
}

export type Concatenation = {
  /** `+` with a string operand. A chain of them is one. */
  plus: number
  /** `+=` of a string. */
  plusEquals: number
  /** `.join(`. */
  join: number
  /** `.push(` of a string, in a function that returns a string. */
  push: number
}

export type Imports = {
  /** From the root: `@skmtc/core`. */
  barrel: number
  /** From a path of its own: `@skmtc/core/…`. */
  ownPath: number
}

export type GeneratorQuality = {
  functions: number
  /** The mean score of the functions, to two places. */
  mean: number
  /** The highest score that the limit applies to: the cases of a router do not count. */
  max: number
  /** The functions whose score is over the limit, the cases of a router not counted. */
  over: number
  /** The score of the router, with its cases. 0 with no router. */
  router: number
  outsideClass: {
    /** In `base.ts`, `enrichments.ts` or `mod.ts`, a type guard, or the router. */
    allowed: number
    /** Each other one, as `<file>: <name>`. */
    other: string[]
  }
  concatenation: Concatenation
  /** Template literals that hold code outside `toString()`. */
  templates: number
  imports: Imports
}

export type QualityRecord = {
  generators: Record<string, GeneratorQuality>
}

type Initializer = ts.PropertyDeclaration | ts.VariableDeclaration

type Holder = Initializer | ts.PropertyAssignment

type Member = ts.MethodDeclaration | ts.GetAccessorDeclaration | ts.SetAccessorDeclaration

const LOGICAL_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken
])

const BRANCH_KINDS = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.CatchClause,
  ts.SyntaxKind.ConditionalExpression
])

const isBranch = (node: ts.Node): boolean =>
  BRANCH_KINDS.has(node.kind) ||
  (ts.isBinaryExpression(node) && LOGICAL_OPERATORS.has(node.operatorToken.kind))

const isFunctionLike = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node) ||
  ts.isMethodDeclaration(node) ||
  ts.isConstructorDeclaration(node) ||
  ts.isGetAccessorDeclaration(node) ||
  ts.isSetAccessorDeclaration(node)

/** The expression inside any number of parentheses. */
const skipParentheses = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ? skipParentheses(node.expression) : node

/** A class field or a variable whose value is not a function. */
const isInitializer = (node: ts.Node): node is Initializer =>
  (ts.isPropertyDeclaration(node) || ts.isVariableDeclaration(node)) &&
  node.initializer !== undefined &&
  !isFunctionLike(skipParentheses(node.initializer))

const toClassName = (node: ts.Node): string | undefined => {
  const parent = node.parent

  return ts.isClassDeclaration(parent) || ts.isClassExpression(parent)
    ? (parent.name?.text ?? '<class>')
    : undefined
}

const isMember = (node: ts.Node): node is Member =>
  ts.isMethodDeclaration(node) ||
  ts.isGetAccessorDeclaration(node) ||
  ts.isSetAccessorDeclaration(node)

const isHolder = (node: ts.Node): node is Holder =>
  ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node)

/** The name of a member, a field or a variable, with its class when it has one. */
const toOwnedName = (node: Member | Holder): string => {
  const owner = toClassName(node)
  const name = node.name.getText().replace(/\s+/g, ' ').trim()

  return owner === undefined ? name : `${owner}.${name}`
}

/** The first node above `node` that is not a pair of parentheses. */
const toParentOutsideParentheses = (node: ts.Node): ts.Node =>
  ts.isParenthesizedExpression(node.parent) ? toParentOutsideParentheses(node.parent) : node.parent

/** The name of a function expression, from the variable or property that holds it. */
const toHeldName = (node: ts.FunctionLikeDeclaration): string | undefined => {
  const holder = toParentOutsideParentheses(node)

  if (ts.isExportAssignment(holder)) {
    return '<default>'
  }

  return isHolder(holder) &&
    holder.initializer !== undefined &&
    skipParentheses(holder.initializer) === node
    ? toOwnedName(holder)
    : undefined
}

/** The name of a function, or `undefined` for a callback written inline. */
const toFunctionName = (node: ts.FunctionLikeDeclaration): string | undefined => {
  if (ts.isFunctionDeclaration(node)) {
    return node.name?.text ?? '<default>'
  }

  if (ts.isConstructorDeclaration(node)) {
    return `${toClassName(node)}.constructor`
  }

  return isMember(node) ? toOwnedName(node) : toHeldName(node)
}

/**
 * The name of the unit that starts at this node, or `undefined` when the node
 * belongs to the unit around it. With no unit around it (`inUnit` is false),
 * a function with no name and a value that is not a function start a unit.
 */
const toUnitName = (node: ts.Node, inUnit: boolean): string | undefined => {
  if (isFunctionLike(node)) {
    return toFunctionName(node) ?? (inUnit ? undefined : '<anonymous>')
  }

  return !inUnit && isInitializer(node) ? toOwnedName(node) : undefined
}

const isInClass = (node: ts.Node): boolean => {
  if (ts.isSourceFile(node)) {
    return false
  }

  return ts.isClassDeclaration(node) || ts.isClassExpression(node) ? true : isInClass(node.parent)
}

const isTypeGuard = (node: ts.Node): boolean =>
  isFunctionLike(node) && node.type !== undefined && ts.isTypePredicateNode(node.type)

/** `switch (schema.type)` or `switch (type)`. */
const isTypeSwitch = (node: ts.Node): boolean => {
  if (!ts.isSwitchStatement(node)) {
    return false
  }

  const subject = skipParentheses(node.expression)

  return ts.isPropertyAccessExpression(subject)
    ? subject.name.text === 'type'
    : ts.isIdentifier(subject) && subject.text === 'type'
}

const parse = ({ file, text }: SourceFile): ts.SourceFile =>
  ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)

type ToUnitArgs = {
  node: ts.Node
  source: ts.SourceFile
  file: string
  name: string
}

const toUnit = ({ node, source, file, name }: ToUnitArgs): Unit => ({
  file,
  line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
  name,
  score: 1,
  cases: 0,
  outsideClass: isFunctionLike(node) && !isInClass(node),
  typeGuard: isTypeGuard(node),
  typeSwitch: false
})

/** Adds what one node counts for to the unit that holds it. */
const tally = (unit: Unit, node: ts.Node): void => {
  if (isBranch(node)) {
    unit.score += 1
    unit.cases += ts.isCaseClause(node) ? 1 : 0
  }

  if (isTypeSwitch(node)) {
    unit.typeSwitch = true
  }
}

/**
 * Each unit of one source file, with its score. The value of a field or of a
 * module variable is listed only when it branches.
 */
export const scoreSource = ({ file, text }: SourceFile): Unit[] => {
  const source = parse({ file, text })
  const units: Unit[] = []
  const values = new Set<Unit>()

  const visit = (node: ts.Node, current: Unit | undefined): void => {
    const name = toUnitName(node, current !== undefined)
    const started = name === undefined ? undefined : toUnit({ node, source, file, name })
    const unit = started ?? current

    if (started !== undefined) {
      units.push(started)
    }

    if (started !== undefined && isInitializer(node)) {
      values.add(started)
    }

    if (unit !== undefined) {
      tally(unit, node)
    }

    ts.forEachChild(node, child => visit(child, unit))
  }

  visit(source, undefined)

  return units.filter(unit => !values.has(unit) || unit.score > 1)
}

/** A switch: more than half of its branches are the cases of a `switch`. */
export const isSwitch = (unit: Unit): boolean => unit.cases * 2 > unit.score - 1

/** The score that the limit applies to. The cases of a switch do not count. */
export const toLimitedScore = (unit: Unit): number =>
  isSwitch(unit) ? unit.score - unit.cases : unit.score

/** The router: a switch on a `type`, which chooses the producer of each schema type. */
export const isRouter = (unit: Unit): boolean => isSwitch(unit) && unit.typeSwitch

const toBaseName = (file: string): string => file.split('/').at(-1) ?? file

/**
 * Whether a function outside a class has a reason that a class cannot give:
 * it is config in `base.ts`, `enrichments.ts` or `mod.ts`, a type guard on
 * raw input, or the router.
 */
export const isAllowedOutside = (unit: Unit): boolean =>
  ALLOWED_FILES.has(toBaseName(unit.file)) || unit.typeGuard || isRouter(unit)

/** Each node of a tree, in the order of the source. */
const toNodes = (node: ts.Node): ts.Node[] => {
  const nodes: ts.Node[] = [node]

  ts.forEachChild(node, child => {
    nodes.push(...toNodes(child))
  })

  return nodes
}

const hasAncestor = (node: ts.Node, test: (ancestor: ts.Node) => boolean): boolean => {
  const parent: ts.Node | undefined = node.parent

  if (parent === undefined) {
    return false
  }

  return test(parent) || hasAncestor(parent, test)
}

const isErrorCall = (node: ts.Node): boolean =>
  (ts.isNewExpression(node) || ts.isCallExpression(node)) &&
  /(Error|^invariant|^assert)$/.test(node.expression.getText())

/**
 * In the message of an error: under a `throw`, `new …Error(` or
 * `invariant(`. A message is for a person, so it is not target code.
 */
const isInMessage = (node: ts.Node): boolean =>
  hasAncestor(node, ancestor => ts.isThrowStatement(ancestor) || isErrorCall(ancestor))

const isToString = (node: ts.Node): boolean =>
  ts.isMethodDeclaration(node) && node.name.getText() === 'toString'

const isPlus = (node: ts.Node): node is ts.BinaryExpression =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken

const isStringLiteral = (node: ts.Node): boolean =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)

/** A string by its syntax: a literal, a template, or a `+` that has one. */
const isStringy = (node: ts.Expression): boolean => {
  const inner = skipParentheses(node)

  return isStringLiteral(inner) || isStringPlus(inner)
}

const isStringPlus = (node: ts.Node): node is ts.BinaryExpression =>
  isPlus(node) && (isStringy(node.left) || isStringy(node.right))

/** The top `+` of a chain: `a + 'b' + c` is one concatenation. */
const isPlusChain = (node: ts.Node): boolean =>
  isStringPlus(node) && !isStringPlus(toParentOutsideParentheses(node))

/** The names of the variables that start as a string: `let text = ''`. */
const toStringNames = (nodes: ts.Node[]): Set<string> =>
  new Set(
    nodes
      .filter(ts.isVariableDeclaration)
      .filter(({ initializer }) => initializer !== undefined && isStringy(initializer))
      .map(({ name }) => name.getText())
  )

const isPlusEquals = (node: ts.Node, stringNames: Set<string>): boolean =>
  ts.isBinaryExpression(node) &&
  node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken &&
  (isStringy(node.right) || stringNames.has(node.left.getText()))

const isCallOf = (node: ts.Node, method: string): node is ts.CallExpression =>
  ts.isCallExpression(node) &&
  ts.isPropertyAccessExpression(node.expression) &&
  node.expression.name.text === method

const isStringResult = (node: ts.Expression | undefined): boolean =>
  node !== undefined && (isStringy(node) || isCallOf(skipParentheses(node), 'join'))

/** By its syntax: a `string` return type, `toString()`, or a `return` of a string or of a `.join(`. */
const returnsString = (node: ts.Node): boolean => {
  if (!isFunctionLike(node)) {
    return false
  }

  if (node.type?.kind === ts.SyntaxKind.StringKeyword || isToString(node)) {
    return true
  }

  return ts.isArrowFunction(node) && !ts.isBlock(node.body)
    ? isStringResult(node.body)
    : toNodes(node).some(inner => ts.isReturnStatement(inner) && isStringResult(inner.expression))
}

const isStringPush = (node: ts.Node): boolean =>
  isCallOf(node, 'push') && node.arguments.some(isStringy) && hasAncestor(node, returnsString)

/** Code built by concatenation in one source file. The message of an error is left out. */
export const countConcatenation = (source: SourceFile): Concatenation => {
  const all = toNodes(parse(source))
  const stringNames = toStringNames(all)
  const nodes = all.filter(node => !isInMessage(node))

  return {
    plus: nodes.filter(isPlusChain).length,
    plusEquals: nodes.filter(node => isPlusEquals(node, stringNames)).length,
    join: nodes.filter(node => isCallOf(node, 'join')).length,
    push: nodes.filter(isStringPush).length
  }
}

/** A template literal that holds code: it has a newline, or two or more interpolations. */
const isCodeTemplate = (node: ts.Node): boolean => {
  if (ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text.includes('\n')
  }

  return ts.isTemplateExpression(node) && (node.templateSpans.length >= 2 || node.getText().includes('\n'))
}

/**
 * The template literals of one source file that hold code outside a
 * `toString()` method. Left out: the message of an error, and `base.ts`,
 * where a template builds a name or an export path.
 */
export const countTemplates = (source: SourceFile): number =>
  toBaseName(source.file) === 'base.ts'
    ? 0
    : toNodes(parse(source))
        .filter(isCodeTemplate)
        .filter(node => !isInMessage(node) && !hasAncestor(node, isToString)).length

const toSpecifier = (node: ts.Node): string | undefined =>
  (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
  node.moduleSpecifier !== undefined &&
  ts.isStringLiteral(node.moduleSpecifier)
    ? node.moduleSpecifier.text
    : undefined

/** The imports of `@skmtc/core` in one source file, an `export … from` too. */
export const countImports = (source: SourceFile): Imports => {
  const specifiers = toNodes(parse(source)).map(toSpecifier)

  return {
    barrel: specifiers.filter(specifier => specifier === CORE).length,
    ownPath: specifiers.filter(specifier => specifier?.startsWith(`${CORE}/`) ?? false).length
  }
}

const toSum = (numbers: number[]): number => numbers.reduce((sum, number) => sum + number, 0)

const toMean = (scores: number[]): number =>
  scores.length === 0 ? 0 : Math.round((toSum(scores) / scores.length) * 100) / 100

/** The numbers of one generator, from the files of its `src` folder. */
export const toQuality = (files: SourceFile[]): GeneratorQuality => {
  const units = files.flatMap(scoreSource)
  const outside = units.filter(unit => unit.outsideClass)
  const concatenations = files.map(countConcatenation)
  const imports = files.map(countImports)

  return {
    functions: units.length,
    mean: toMean(units.map(unit => unit.score)),
    max: Math.max(0, ...units.map(toLimitedScore)),
    over: units.filter(unit => toLimitedScore(unit) > MAX_COMPLEXITY).length,
    router: Math.max(0, ...units.filter(isRouter).map(unit => unit.score)),
    outsideClass: {
      allowed: outside.filter(isAllowedOutside).length,
      other: outside
        .filter(unit => !isAllowedOutside(unit))
        .map(unit => `${unit.file}: ${unit.name}`)
        .toSorted()
    },
    concatenation: {
      plus: toSum(concatenations.map(({ plus }) => plus)),
      plusEquals: toSum(concatenations.map(({ plusEquals }) => plusEquals)),
      join: toSum(concatenations.map(({ join }) => join)),
      push: toSum(concatenations.map(({ push }) => push))
    },
    templates: toSum(files.map(countTemplates)),
    imports: {
      barrel: toSum(imports.map(({ barrel }) => barrel)),
      ownPath: toSum(imports.map(({ ownPath }) => ownPath))
    }
  }
}

const toConcatenationTotal = ({ plus, plusEquals, join, push }: Concatenation): number =>
  plus + plusEquals + join + push

type Measure = {
  label: string
  read: (quality: GeneratorQuality) => number
}

/**
 * The numbers that `--check` compares: for each, more is worse. The count of
 * functions, the allowed functions outside a class, the score of the router
 * and the imports by own path are not here: more of them is not worse.
 */
const MEASURES: Measure[] = [
  { label: 'mean complexity', read: ({ mean }) => mean },
  { label: 'highest complexity outside the router', read: ({ max }) => max },
  { label: `functions over ${MAX_COMPLEXITY}`, read: ({ over }) => over },
  { label: 'functions outside a class with no reason', read: ({ outsideClass }) => outsideClass.other.length },
  { label: '`+` on a string', read: ({ concatenation }) => concatenation.plus },
  { label: '`+=` on a string', read: ({ concatenation }) => concatenation.plusEquals },
  { label: '`.join(`', read: ({ concatenation }) => concatenation.join },
  { label: '`.push(` of a string', read: ({ concatenation }) => concatenation.push },
  { label: 'template literals with code outside toString()', read: ({ templates }) => templates },
  { label: `imports from the root of ${CORE}`, read: ({ imports }) => imports.barrel }
]

/** Where a generator does not meet the bar. Empty when it does. */
export const toBarFaults = (quality: GeneratorQuality): string[] => {
  const faults: [boolean, string][] = [
    [quality.mean > BAR.mean, `mean complexity is ${quality.mean}, and the bar is ${BAR.mean}`],
    [quality.over > BAR.over, `${quality.over} functions are over ${MAX_COMPLEXITY}`],
    [
      quality.outsideClass.other.length > BAR.other,
      `functions outside a class with no reason: ${quality.outsideClass.other.join(', ')}`
    ],
    [
      toConcatenationTotal(quality.concatenation) > BAR.concatenation,
      `${toConcatenationTotal(quality.concatenation)} places build a string by concatenation`
    ],
    [quality.imports.barrel > BAR.barrel, `${quality.imports.barrel} imports are from the root of ${CORE}`]
  ]

  return faults.filter(([isFault]) => isFault).map(([, fault]) => fault)
}

/** What is worse than the record: a number that went up, or a generator with no record. */
export const toRegressions = (recorded: QualityRecord, current: QualityRecord): string[] =>
  Object.entries(current.generators).flatMap(([folder, quality]) => {
    const before = recorded.generators[folder]

    if (before === undefined) {
      return [`${folder}: not in the record`]
    }

    return MEASURES.filter(({ read }) => read(quality) > read(before)).map(
      ({ label, read }) => `${folder}: ${label} is ${read(quality)}, and the record has ${read(before)}`
    )
  })

/** The generators with no record that do not meet the bar, each with its faults. */
export const toRefused = (recorded: QualityRecord, current: QualityRecord): string[] =>
  Object.entries(current.generators)
    .filter(([folder]) => recorded.generators[folder] === undefined)
    .flatMap(([folder, quality]) => toBarFaults(quality).map(fault => `${folder}: ${fault}`))

/** The record with what ran: a generator that did not run keeps its entry. */
export const toUpdated = (recorded: QualityRecord, current: QualityRecord): QualityRecord => ({
  generators: Object.fromEntries(
    Object.entries({ ...recorded.generators, ...current.generators }).toSorted(([first], [second]) =>
      first.localeCompare(second)
    )
  )
})

const COLUMNS: [string, (quality: GeneratorQuality) => string | number][] = [
  ['functions', ({ functions }) => functions],
  ['mean', ({ mean }) => mean.toFixed(2)],
  ['max', ({ max }) => max],
  [`over ${MAX_COMPLEXITY}`, ({ over }) => over],
  ['router', ({ router }) => (router === 0 ? '-' : router)],
  ['outside: allowed', ({ outsideClass }) => outsideClass.allowed],
  ['outside: other', ({ outsideClass }) => outsideClass.other.length],
  ['`+`', ({ concatenation }) => concatenation.plus],
  ['`+=`', ({ concatenation }) => concatenation.plusEquals],
  ['`.join(`', ({ concatenation }) => concatenation.join],
  ['`.push(`', ({ concatenation }) => concatenation.push],
  ['templates', ({ templates }) => templates],
  ['core root', ({ imports }) => imports.barrel],
  ['core path', ({ imports }) => imports.ownPath]
]

const toTableRow = (cells: (string | number)[]): string => `| ${cells.join(' | ')} |`

/** The record as a Markdown table, one row for each generator. */
export const toTable = ({ generators }: QualityRecord): string =>
  [
    toTableRow(['generator', ...COLUMNS.map(([title]) => title)]),
    toTableRow(['---', ...COLUMNS.map(() => '---:')]),
    ...Object.entries(generators).map(([folder, quality]) =>
      toTableRow([folder, ...COLUMNS.map(([, read]) => read(quality))])
    )
  ].join('\n')

const isSource = (name: string): boolean =>
  name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.endsWith('.d.ts')

/** Each source file under a folder, test files left out, in the order of their paths. */
const readSources = async (folder: URL, prefix = ''): Promise<SourceFile[]> => {
  const files: SourceFile[] = []

  for await (const entry of Deno.readDir(folder)) {
    const path = `${prefix}${entry.name}`

    if (entry.isDirectory) {
      files.push(...(await readSources(new URL(`${entry.name}/`, folder), `${path}/`)))
    } else if (isSource(entry.name)) {
      files.push({ file: path, text: await Deno.readTextFile(new URL(entry.name, folder)) })
    }
  }

  return files.toSorted((first, second) => first.file.localeCompare(second.file))
}

const listGenerators = async (only: string[] | undefined): Promise<string[]> => {
  const folders: string[] = []

  for await (const entry of Deno.readDir(ROOT)) {
    if (entry.isDirectory && entry.name.startsWith('gen-') && (only?.includes(entry.name) ?? true)) {
      folders.push(entry.name)
    }
  }

  return folders.toSorted()
}

const measure = async (only: string[] | undefined): Promise<QualityRecord> => {
  const measured: [string, GeneratorQuality][] = []

  for (const folder of await listGenerators(only)) {
    measured.push([folder, toQuality(await readSources(new URL(`${folder}/src/`, ROOT)))])
  }

  return { generators: Object.fromEntries(measured) }
}

const EMPTY: QualityRecord = { generators: {} }

/** The record, or `undefined` when there is no file yet. */
const readRecord = async (): Promise<QualityRecord | undefined> => {
  const text = await Deno.readTextFile(RECORD_FILE).catch(() => undefined)

  return text === undefined ? undefined : JSON.parse(text)
}

const printOthers = ({ generators }: QualityRecord): void => {
  const withOthers = Object.entries(generators).filter(([, { outsideClass }]) => outsideClass.other.length > 0)

  if (withOthers.length > 0) {
    console.log('\nFunctions outside a class with no reason:')
    withOthers.forEach(([folder, { outsideClass }]) => {
      console.log(`  ${folder}`)
      outsideClass.other.forEach(name => console.log(`      ${name}`))
    })
  }
}

const update = async (current: QualityRecord): Promise<number> => {
  const recorded = await readRecord()
  // With no file yet, this is the first record: it takes each generator as it is.
  const refused = recorded === undefined ? [] : toRefused(recorded, current)

  if (refused.length > 0) {
    refused.forEach(fault => console.error(fault))
    console.error('\nA generator with no record must meet the bar (`BAR` in .scripts/quality.ts). Nothing was written.')

    return 1
  }

  await Deno.writeTextFile(RECORD_FILE, `${JSON.stringify(toUpdated(recorded ?? EMPTY, current), null, 2)}\n`)
  console.log('\nwrote quality.json')

  return 0
}

const check = async (current: QualityRecord): Promise<number> => {
  const regressions = toRegressions((await readRecord()) ?? EMPTY, current)

  regressions.forEach(regression => console.error(regression))

  if (regressions.length > 0) {
    console.error('\nIf the change is meant, run `deno task quality --update` and commit quality.json.')
  }

  return regressions.length > 0 ? 1 : 0
}

const toFlag = (args: string[], name: string): string | undefined => {
  const index = args.indexOf(name)

  return index === -1 ? undefined : args[index + 1]
}

const main = async (args: string[]): Promise<number> => {
  const current = await measure(toFlag(args, '--generators')?.split(','))

  console.log(toTable(current))
  printOthers(current)

  if (args.includes('--update')) {
    return await update(current)
  }

  return args.includes('--check') ? await check(current) : 0
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args))
}
