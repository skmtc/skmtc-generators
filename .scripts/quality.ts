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
 *    A static method is a function outside a class.
 * 3. Code built by concatenation: `+` and `+=` on a string, `.join(` (and a
 *    `.reduce(` or a `.concat(` that does the same), and `.push(` of a
 *    string.
 * 4. Template literals that hold code outside a `toString()` method, and
 *    templates inside another template.
 * 5. Imports from `@skmtc/core`: from its root, and from a path of its own.
 *
 * The record is one file for each generator in `quality/`. Run from the root
 * of the repository:
 *
 *   deno task quality            prints the table
 *   deno task quality --check    fails when the record is not equal to the source
 *   deno task quality --update   writes the record
 *
 * `--generators a,b` takes only those folders.
 *
 * A generator that is not of the first record (`FIRST_RECORD` below) must
 * meet the bar (`BAR`). `--check` fails when it does not, whatever its record
 * says, and `--update` then prints the faults and writes nothing. The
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
const RECORD_FOLDER = new URL('./quality/', import.meta.url)

/** The limit of `scripts/complexity.ts` for one function. */
export const MAX_COMPLEXITY = 10

/**
 * The generators of the first record. They were recorded as they were, and
 * the bar does not apply to them. Add no folder here: a new generator meets
 * the bar.
 */
export const FIRST_RECORD = new Set([
  'gen-arktype',
  'gen-effect-http',
  'gen-effect-schema',
  'gen-express',
  'gen-fetch-example',
  'gen-go-http',
  'gen-go-json',
  'gen-hono',
  'gen-httpx-pydantic',
  'gen-kotlin-jackson',
  'gen-kotlin-spring',
  'gen-md-docs',
  'gen-md-types',
  'gen-msw',
  'gen-pydantic',
  'gen-shadcn-form',
  'gen-shadcn-select',
  'gen-shadcn-table',
  'gen-supabase-hono',
  'gen-tanstack-query-fetch-zod',
  'gen-tanstack-query-supabase-zod',
  'gen-typeddict',
  'gen-typescript',
  'gen-valibot',
  'gen-zod'
])

/**
 * What a generator that is not of the first record must meet. The numbers
 * come from the two generators that the owner names as examples:
 * `gen-effect-http` (an operation generator) and `gen-effect-schema` (a model
 * generator). Neither has a function over the limit. `gen-effect-http` has
 * no function outside a class without a reason and no concatenation, and
 * the bar asks the same of a new generator. The bar also asks for no code
 * in a template outside `toString()`. `gen-effect-http` has one: the URL
 * template in the constructor of `EffectRequest`, which a new generator
 * writes in `toString()`. No generator meets the last number yet: each one
 * imports from the root of `@skmtc/core`.
 */
export const BAR = {
  /** The highest mean complexity. */
  mean: 3.0,
  /** Functions over `MAX_COMPLEXITY`. The cases of a switch do not count. */
  over: 0,
  /** Functions outside a class with no reason. */
  other: 0,
  /** `+`, `+=`, `.join(` and `.push(` that build a string, together. */
  concatenation: 0,
  /** Template literals that hold code outside `toString()`, or inside another template. */
  templates: 0,
  /** Imports from the root of `@skmtc/core`. */
  barrel: 0
}

/**
 * The files in which a function outside a class has a reason: identity,
 * enrichments and the entry. Only at the root of `src`: a file with one of
 * these names in a folder below is a file like any other.
 */
const ALLOWED_FILES = new Set(['base.ts', 'enrichments.ts', 'mod.ts'])

const CORE = '@skmtc/core'

/** The root of core, with or without `jsr:` and a version. */
const CORE_ROOT = /^(jsr:)?@skmtc\/core(@[^/]+)?$/

/** A path of core's own, such as `@skmtc/core/List`. */
const CORE_PATH = /^(jsr:)?@skmtc\/core(@[^/]+)?\//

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
  /** A function that no class holds, or a static method. The value of a variable is not a function. */
  outsideClass: boolean
  /** A function whose return type is `value is T`, and that takes an `unknown`. */
  typeGuard: boolean
  /** A function whose return type is `boolean` or `value is T`. */
  yesOrNo: boolean
  /** It holds a `switch (schema.type)` with a case that returns `new …`. */
  producerSwitch: boolean
}

export type Concatenation = {
  /** `+` with a string operand. A chain of them is one. */
  plus: number
  /** `+=` of a string. */
  plusEquals: number
  /** `.join(`, a `.reduce(` whose callback returns a string, and `.concat(` of a string. A key is not counted. */
  join: number
  /** `.push(` of a string in a function that returns a string, or onto a `string[]`. */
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
  /** The router, with its score and its cases. `null` with no router. The name says which function got the exemption. */
  router: { name: string; score: number } | null
  outsideClass: {
    /** In `base.ts`, `enrichments.ts` or `mod.ts` at the root of `src`, a type guard on raw input, the router, or `schemaToValueFn`. */
    allowed: number
    /** Each other one, as `<file>: <name>`. */
    other: string[]
  }
  concatenation: Concatenation
  /** Template literals that hold code outside `toString()`, or inside another template. */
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

const hasStatic = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  (ts.getModifiers(node)?.some(({ kind }) => kind === ts.SyntaxKind.StaticKeyword) ?? false)

/** A static method, or a function that a static field holds: a function in all but name. */
const isStaticFunction = (node: ts.Node): boolean =>
  hasStatic(node) || hasStatic(toParentOutsideParentheses(node))

/** A function that no class holds as a method of its instances. */
const isOutsideClass = (node: ts.Node): boolean =>
  isFunctionLike(node) && (!isInClass(node) || isStaticFunction(node))

const isPredicate = (node: ts.Node): boolean =>
  isFunctionLike(node) && node.type !== undefined && ts.isTypePredicateNode(node.type)

/** A type guard on raw input: its return type is `value is T`, and it takes an `unknown`. */
const isRawTypeGuard = (node: ts.Node): boolean =>
  isFunctionLike(node) &&
  isPredicate(node) &&
  node.parameters.some(({ type }) => type?.kind === ts.SyntaxKind.UnknownKeyword)

/** A function that answers a question: its return type is `boolean` or `value is T`. */
const isYesOrNo = (node: ts.Node): boolean =>
  isFunctionLike(node) && (node.type?.kind === ts.SyntaxKind.BooleanKeyword || isPredicate(node))

/** `switch (schema.type)`: the type of a schema, and of nothing else. */
const isTypeSwitch = (node: ts.Node): node is ts.SwitchStatement =>
  ts.isSwitchStatement(node) && skipParentheses(node.expression).getText() === 'schema.type'

/** Each node of a tree, in the order of the source. */
const toNodes = (node: ts.Node): ts.Node[] => {
  const nodes: ts.Node[] = [node]

  ts.forEachChild(node, child => {
    nodes.push(...toNodes(child))
  })

  return nodes
}

/** `return new …(`: a case that gives a producer. */
const isProducerReturn = (node: ts.Node): boolean =>
  ts.isReturnStatement(node) &&
  node.expression !== undefined &&
  ts.isNewExpression(skipParentheses(node.expression))

/** A switch on the type of a schema with a case that returns a producer. */
const isProducerSwitch = (node: ts.Node): boolean =>
  isTypeSwitch(node) && toNodes(node.caseBlock).some(isProducerReturn)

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
  outsideClass: isOutsideClass(node),
  typeGuard: isRawTypeGuard(node),
  yesOrNo: isYesOrNo(node),
  producerSwitch: false
})

/** Adds what one node counts for to the unit that holds it. */
const tally = (unit: Unit, node: ts.Node): void => {
  if (isBranch(node)) {
    unit.score += 1
    unit.cases += ts.isCaseClause(node) ? 1 : 0
  }

  if (isProducerSwitch(node)) {
    unit.producerSwitch = true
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

/**
 * A function that can be the router: a `switch (schema.type)` whose cases
 * return a producer. A function that answers yes or no about a schema is not one.
 */
export const isRouterShaped = (unit: Unit): boolean =>
  isSwitch(unit) && unit.producerSwitch && !unit.yesOrNo

/**
 * The router of a generator: it chooses the producer of each schema type. A
 * generator has one. Of several functions with the shape, it is the one with
 * the most cases, and the others are functions like any other.
 */
export const toRouter = (units: Unit[]): Unit | undefined =>
  units.filter(isRouterShaped).toSorted((first, second) => second.cases - first.cases)[0]

type AllowedArgs = {
  unit: Unit
  router: Unit | undefined
}

/**
 * A static of a projection class that core calls: the one for the value of a
 * schema, and the three that a class overrides to change the name, the kind
 * or the file of its definition.
 */
const CORE_STATIC = /\.(schemaToValueFn|toIdentifierName|toIdentifierType|toExportPath)$/

/**
 * Whether a function outside a class has a reason that a class cannot give:
 * it is config in `base.ts`, `enrichments.ts` or `mod.ts` at the root of
 * `src`, a type guard on raw input, the router, or the static that core
 * calls.
 */
export const isAllowedOutside = ({ unit, router }: AllowedArgs): boolean =>
  ALLOWED_FILES.has(unit.file) || unit.typeGuard || unit === router || CORE_STATIC.test(unit.name)

const hasAncestor = (node: ts.Node, test: (ancestor: ts.Node) => boolean): boolean => {
  const parent: ts.Node | undefined = node.parent

  if (parent === undefined) {
    return false
  }

  return test(parent) || hasAncestor(parent, test)
}

/** The error classes of the language. A class of a generator with `Error` at the end of its name can be a producer. */
const ERROR_CLASSES = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError'])

/** The calls that take a message as their second argument. */
const ASSERTIONS = new Set(['invariant', 'assert'])

/** The message of `new Error(message)` and of `invariant(condition, message)`, when the node is one of them. */
const toMessage = (node: ts.Node): ts.Node | undefined => {
  if (ts.isNewExpression(node) && ERROR_CLASSES.has(node.expression.getText())) {
    return node.arguments?.[0]
  }

  return ts.isCallExpression(node) && ASSERTIONS.has(node.expression.getText()) ? node.arguments[1] : undefined
}

/** The node, or a node above it, is the message of an error. */
const isUnderMessage = (node: ts.Node): boolean => {
  const parent: ts.Node | undefined = node.parent

  if (parent === undefined) {
    return false
  }

  return toMessage(parent) === node || isUnderMessage(parent)
}

/**
 * In the message of an error: under a `throw`, or in the message argument
 * of `new Error(` or of `invariant(`. A message is for a person, so it is
 * not target code. A call with `Error` in its name (`Effect.mapError(`) is
 * a call like any other.
 */
const isInMessage = (node: ts.Node): boolean => hasAncestor(node, ts.isThrowStatement) || isUnderMessage(node)

/** The `toString()` of a producer: a method of the instances of a class. */
const isToString = (node: ts.Node): boolean =>
  ts.isMethodDeclaration(node) &&
  node.name.getText() === 'toString' &&
  ts.isClassLike(node.parent) &&
  !hasStatic(node)

type Access = ts.PropertyAccessExpression | ts.ElementAccessExpression

const isAccess = (node: ts.Node): node is Access =>
  ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)

/** The name of the member that an access reads: `join` of `parts.join` and of `parts['join']`. */
const toMemberName = (node: ts.Node): string | undefined => {
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text
  }

  return ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
    ? node.argumentExpression.text
    : undefined
}

type MethodCall = ts.CallExpression & { expression: Access }

const isMethodCall = (node: ts.Node): node is MethodCall =>
  ts.isCallExpression(node) && isAccess(node.expression)

const isCallOf = (node: ts.Node, method: string): node is MethodCall =>
  isMethodCall(node) && toMemberName(node.expression) === method

const KEY_METHODS = new Set(['get', 'set', 'has', 'delete'])

/**
 * The key of a Map, a Set or an object: the first argument of `.get(`,
 * `.set(`, `.has(` or `.delete(`, or what is between `[` and `]`. A key is
 * not target code.
 */
const isKey = (node: ts.Node): boolean => {
  const parent = toParentOutsideParentheses(node)

  if (ts.isElementAccessExpression(parent)) {
    return skipParentheses(parent.argumentExpression) === node
  }

  return (
    isMethodCall(parent) &&
    KEY_METHODS.has(toMemberName(parent.expression) ?? '') &&
    parent.arguments.length > 0 &&
    skipParentheses(parent.arguments[0]) === node
  )
}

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

const isPlusEqualsToken = (node: ts.Node): boolean =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken

/**
 * The top `+` of a chain: `a + 'b' + c` is one concatenation. The `+` on
 * the right of a `+=` is a part of that `+=`, which is counted by itself.
 */
const isPlusChain = (node: ts.Node): boolean => {
  if (!isStringPlus(node)) {
    return false
  }

  const parent = toParentOutsideParentheses(node)

  return !isStringPlus(parent) && !isPlusEqualsToken(parent)
}

type Declared = ts.VariableDeclaration | ts.PropertyDeclaration

const isDeclared = (node: ts.Node): node is Declared =>
  ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node)

/** The name that code reads a variable or a field by: `text`, or `this.text`. */
const toDeclaredName = (node: Declared): string =>
  ts.isPropertyDeclaration(node) ? `this.${node.name.getText()}` : node.name.getText()

/** `let text = ''` and `text: string`. */
const isStringDeclared = ({ type, initializer }: Declared): boolean =>
  type?.kind === ts.SyntaxKind.StringKeyword || (initializer !== undefined && isStringy(initializer))

/** `lines: string[]`. */
const isStringArrayDeclared = ({ type }: Declared): boolean =>
  type !== undefined && ts.isArrayTypeNode(type) && type.elementType.kind === ts.SyntaxKind.StringKeyword

/** The names of the variables and fields that a test takes. */
const toNames = (nodes: ts.Node[], test: (node: Declared) => boolean): Set<string> =>
  new Set(nodes.filter(isDeclared).filter(test).map(toDeclaredName))

const isPlusEquals = (node: ts.Node, stringNames: Set<string>): boolean =>
  ts.isBinaryExpression(node) &&
  isPlusEqualsToken(node) &&
  (isStringy(node.right) || stringNames.has(node.left.getText()))

/** `.join(`, `['join'](` and `.join.call(`. */
const isJoin = (node: ts.Node): node is MethodCall =>
  isCallOf(node, 'join') || (isCallOf(node, 'call') && toMemberName(node.expression.expression) === 'join')

/** A `.join(` of code: not one that puts the parts of a `.split(` together again, and not a key. */
const isCodeJoin = (node: ts.Node): boolean =>
  isJoin(node) && !isCallOf(node.expression.expression, 'split') && !isKey(node)

const isStringResult = (node: ts.Expression | undefined): boolean =>
  node !== undefined && (isStringy(node) || isJoin(skipParentheses(node)))

/** The nodes of a function that are its own: those of a function inside it are left out. */
const toOwnNodes = (node: ts.Node): ts.Node[] => {
  const nodes: ts.Node[] = [node]

  ts.forEachChild(node, child => {
    if (!isFunctionLike(child)) {
      nodes.push(...toOwnNodes(child))
    }
  })

  return nodes
}

/**
 * By its syntax: a `string` return type, `toString()`, or a `return` of a
 * string or of a `.join(`. Only its own `return` counts: a callback inside
 * it that returns a string does not make it a function that returns one.
 */
const returnsString = (node: ts.Node): boolean => {
  if (!isFunctionLike(node)) {
    return false
  }

  if (node.type?.kind === ts.SyntaxKind.StringKeyword || isToString(node)) {
    return true
  }

  return ts.isArrowFunction(node) && !ts.isBlock(node.body)
    ? isStringResult(node.body)
    : toOwnNodes(node).some(inner => ts.isReturnStatement(inner) && isStringResult(inner.expression))
}

/** `.reduce(` with a callback that returns a string: a `.join(` by another name. */
const isStringReduce = (node: ts.Node): boolean =>
  isCallOf(node, 'reduce') && node.arguments.length > 0 && returnsString(skipParentheses(node.arguments[0]))

const isStringCall = (node: ts.Node): boolean =>
  ts.isCallExpression(node) && node.expression.getText() === 'String'

/** `.concat(` on a string or with one. An array has `.concat(` too, and that is not counted. */
const isStringConcat = (node: ts.Node): boolean => {
  if (!isCallOf(node, 'concat')) {
    return false
  }

  const receiver = skipParentheses(node.expression.expression)

  return isStringy(receiver) || isStringCall(receiver) || node.arguments.some(isStringy)
}

type PushArgs = {
  node: ts.Node
  /** The names of the variables and fields with the type `string[]` that a `.join(` puts together. */
  stringArrays: Set<string>
}

/**
 * `.push(` of a string in a function that returns a string, or onto a
 * `string[]` that a `.join(` puts together. A `string[]` with no `.join(`
 * holds names, and not code.
 */
const isStringPush = ({ node, stringArrays }: PushArgs): boolean =>
  isCallOf(node, 'push') &&
  (stringArrays.has(node.expression.expression.getText()) ||
    (node.arguments.some(isStringy) && hasAncestor(node, returnsString)))

/** The names that a `.join(` is called on: `lines` of `lines.join('\n')`. */
const toJoinedNames = (nodes: ts.Node[]): Set<string> =>
  new Set(nodes.filter(isJoin).map(node => node.expression.expression.getText()))

/** Code built by concatenation in one source file. The message of an error is left out. */
export const countConcatenation = (source: SourceFile): Concatenation => {
  const all = toNodes(parse(source))
  const stringNames = toNames(all, isStringDeclared)
  const joined = toJoinedNames(all)
  const stringArrays = new Set([...toNames(all, isStringArrayDeclared)].filter(name => joined.has(name)))
  const nodes = all.filter(node => !isInMessage(node))

  return {
    plus: nodes.filter(isPlusChain).length,
    plusEquals: nodes.filter(node => isPlusEquals(node, stringNames)).length,
    join: nodes.filter(node => isCodeJoin(node) || isStringReduce(node) || isStringConcat(node)).length,
    push: nodes.filter(node => isStringPush({ node, stringArrays })).length
  }
}

/** The text of a template between its interpolations. */
const toLiteralParts = (node: ts.TemplateExpression): string[] => [
  node.head.text,
  ...node.templateSpans.map(({ literal }) => literal.text)
]

/** The text that a string or a template has by itself, with no interpolation. */
const toOwnText = (node: ts.Node): string => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text
  }

  return ts.isTemplateExpression(node) ? toLiteralParts(node).join('') : ''
}

/** More than one line of text with a word in it. `',\n'` is a separator, and has none. */
const hasLines = (node: ts.Node): boolean => {
  const text = toOwnText(node)

  return text.includes('\n') && /[a-zA-Z]/.test(text)
}

/** The text of a name: `${name}Params`, `${prefix}_${name}`. */
const NAME_TEXT = /^[\w-]*$/

/** The text of a path: `@/${folder}/${name}.ts`. It has a `/`. */
const PATH_TEXT = /^[\w./@-]*\/[\w./@-]*$/

/** A template that builds a name or a path, and no code. `${value}.optional()` is code. */
const isNameOrPath = (node: ts.TemplateExpression): boolean => {
  const text = toOwnText(node)

  return NAME_TEXT.test(text) || PATH_TEXT.test(text)
}

/**
 * A template literal that holds code: it has text beside its interpolations
 * (`${value}.optional()`) that is not a name or a path, or it is a string
 * of more than one line.
 */
const isCodeTemplate = (node: ts.Node): boolean =>
  (ts.isTemplateExpression(node) && !isNameOrPath(node)) || hasLines(node)

/** A template in a template, where a part has no producer of its own. */
const isNested = (node: ts.Node): boolean => hasAncestor(node, ts.isTemplateExpression)

/**
 * The template literals of one source file that hold code outside a
 * `toString()` method, and those in the template of another, in
 * `toString()` too. Left out: the message of an error, and a key. In
 * `base.ts` a template builds a name or an export path, so only one with
 * more than one line counts there.
 */
export const listTemplates = (source: SourceFile): string[] =>
  toNodes(parse(source))
    .filter(isCodeTemplate)
    .filter(node => !isInMessage(node) && !isKey(node))
    .filter(node => isNested(node) || !hasAncestor(node, isToString))
    .filter(node => source.file !== 'base.ts' || hasLines(node))
    .map(node => node.getText())

export const countTemplates = (source: SourceFile): number => listTemplates(source).length

const toSpecifier = (node: ts.Node): string | undefined => {
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
    return node.arguments.length > 0 && ts.isStringLiteralLike(node.arguments[0])
      ? node.arguments[0].text
      : undefined
  }

  return (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
    node.moduleSpecifier !== undefined &&
    ts.isStringLiteral(node.moduleSpecifier)
    ? node.moduleSpecifier.text
    : undefined
}

/** The imports of `@skmtc/core` in one source file: an `export … from` and an `import(` too. */
export const countImports = (source: SourceFile): Imports => {
  const specifiers = toNodes(parse(source)).flatMap(node => toSpecifier(node) ?? [])

  return {
    barrel: specifiers.filter(specifier => CORE_ROOT.test(specifier)).length,
    ownPath: specifiers.filter(specifier => CORE_PATH.test(specifier)).length
  }
}

const toSum = (numbers: number[]): number => numbers.reduce((sum, number) => sum + number, 0)

const toMean = (scores: number[]): number =>
  scores.length === 0 ? 0 : Math.round((toSum(scores) / scores.length) * 100) / 100

const toUnitLabel = ({ file, name }: Unit): string => `${file}: ${name}`

/** The numbers of one generator, from the files of its `src` folder. */
export const toQuality = (files: SourceFile[]): GeneratorQuality => {
  const units = files.flatMap(scoreSource)
  const router = toRouter(units)
  const outside = units.filter(unit => unit.outsideClass)
  const concatenations = files.map(countConcatenation)
  const imports = files.map(countImports)

  return {
    functions: units.length,
    mean: toMean(units.map(unit => unit.score)),
    max: Math.max(0, ...units.map(toLimitedScore)),
    over: units.filter(unit => toLimitedScore(unit) > MAX_COMPLEXITY).length,
    router: router === undefined ? null : { name: toUnitLabel(router), score: router.score },
    outsideClass: {
      allowed: outside.filter(unit => isAllowedOutside({ unit, router })).length,
      other: outside
        .filter(unit => !isAllowedOutside({ unit, router }))
        .map(toUnitLabel)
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
    [
      quality.templates > BAR.templates,
      `${quality.templates} template literals hold code outside toString()`
    ],
    [quality.imports.barrel > BAR.barrel, `${quality.imports.barrel} imports are from the root of ${CORE}`]
  ]

  return faults.filter(([isFault]) => isFault).map(([, fault]) => fault)
}

type Column = {
  title: string
  read: (quality: GeneratorQuality) => string | number
}

/** The numbers of the table. `--check` compares each of them with the record. */
const COLUMNS: Column[] = [
  { title: 'functions', read: ({ functions }) => functions },
  { title: 'mean', read: ({ mean }) => mean.toFixed(2) },
  { title: 'max', read: ({ max }) => max },
  { title: `over ${MAX_COMPLEXITY}`, read: ({ over }) => over },
  { title: 'router', read: ({ router }) => router?.score ?? '-' },
  { title: 'outside: allowed', read: ({ outsideClass }) => outsideClass.allowed },
  { title: 'outside: other', read: ({ outsideClass }) => outsideClass.other.length },
  { title: '`+`', read: ({ concatenation }) => concatenation.plus },
  { title: '`+=`', read: ({ concatenation }) => concatenation.plusEquals },
  { title: '`.join(`', read: ({ concatenation }) => concatenation.join },
  { title: '`.push(`', read: ({ concatenation }) => concatenation.push },
  { title: 'templates', read: ({ templates }) => templates },
  { title: 'core root', read: ({ imports }) => imports.barrel },
  { title: 'core path', read: ({ imports }) => imports.ownPath }
]

type DifferencesArgs = {
  folder: string
  then: GeneratorQuality
  now: GeneratorQuality
}

/** Where the numbers of one generator are not those of its record. */
const toGeneratorDifferences = ({ folder, then, now }: DifferencesArgs): string[] => {
  const differences = [
    ...COLUMNS.filter(({ read }) => read(now) !== read(then)).map(
      ({ title, read }) => `${folder}: ${title} is ${read(now)}, and the record has ${read(then)}`
    ),
    ...now.outsideClass.other
      .filter(name => !then.outsideClass.other.includes(name))
      .map(name => `${folder}: a function outside a class that the record does not have: ${name}`)
  ]

  return differences.length === 0 && JSON.stringify(now) !== JSON.stringify(then)
    ? [`${folder}: the record is not what the source gives`]
    : differences
}

/**
 * Where the source is not what the record says, in either direction: a
 * record is true only when it is equal to the source. A generator with no
 * record is named.
 */
export const toDifferences = (recorded: QualityRecord, current: QualityRecord): string[] =>
  Object.entries(current.generators).flatMap(([folder, now]) => {
    const then = recorded.generators[folder]

    return then === undefined ? [`${folder}: not in the record`] : toGeneratorDifferences({ folder, then, now })
  })

/**
 * The generators that must meet the bar and do not, each with its faults.
 * The bar is for each generator that is not of the first record, whatever
 * its record says.
 */
export const toRefused = (current: QualityRecord): string[] =>
  Object.entries(current.generators)
    .filter(([folder]) => !FIRST_RECORD.has(folder))
    .flatMap(([folder, quality]) => toBarFaults(quality).map(fault => `${folder}: ${fault} (the bar)`))

type GoneArgs = {
  names: string[]
  /** The folders of the generators of the repository. */
  folders: string[]
}

/** The names with no generator folder. */
export const toGone = ({ names, folders }: GoneArgs): string[] => names.filter(name => !folders.includes(name))

type GoneFaultsArgs = {
  /** The generators with a record. */
  recorded: string[]
  /** The generators of the first record. */
  first: string[]
  folders: string[]
}

/**
 * A generator that was removed, and that the record or the first record
 * still has. A new generator with its name would be compared with the old
 * numbers, and would not have to meet the bar.
 */
export const toGoneFaults = ({ recorded, first, folders }: GoneFaultsArgs): string[] => [
  ...toGone({ names: recorded, folders }).map(
    name => `${name}: the record has it, and no generator has that folder. Run \`deno task quality --update\`.`
  ),
  ...toGone({ names: first, folders }).map(
    name => `${name}: \`FIRST_RECORD\` in .scripts/quality.ts has it, and no generator has that folder. Remove it there.`
  )
]

const toTableRow = (cells: (string | number)[]): string => `| ${cells.join(' | ')} |`

/** The record as a Markdown table, one row for each generator. */
export const toTable = ({ generators }: QualityRecord): string =>
  [
    toTableRow(['generator', ...COLUMNS.map(({ title }) => title)]),
    toTableRow(['---', ...COLUMNS.map(() => '---:')]),
    ...Object.entries(generators).map(([folder, quality]) =>
      toTableRow([folder, ...COLUMNS.map(({ read }) => read(quality))])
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

const listGenerators = async (): Promise<string[]> => {
  const folders: string[] = []

  for await (const entry of Deno.readDir(ROOT)) {
    if (entry.isDirectory && entry.name.startsWith('gen-')) {
      folders.push(entry.name)
    }
  }

  return folders.toSorted()
}

const measure = async (folders: string[]): Promise<QualityRecord> => {
  const measured: [string, GeneratorQuality][] = []

  for (const folder of folders) {
    measured.push([folder, toQuality(await readSources(new URL(`${folder}/src/`, ROOT)))])
  }

  return { generators: Object.fromEntries(measured) }
}

/** The record: one file for each generator, so that two new generators never change one file. */
const readRecord = async (): Promise<QualityRecord> => {
  const recorded: [string, GeneratorQuality][] = []

  for await (const { name } of Deno.readDir(RECORD_FOLDER)) {
    if (name.endsWith('.json')) {
      recorded.push([name.slice(0, -'.json'.length), JSON.parse(await Deno.readTextFile(new URL(name, RECORD_FOLDER)))])
    }
  }

  return { generators: Object.fromEntries(recorded) }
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

type RunArgs = {
  current: QualityRecord
  /** The folders of every generator. `undefined` when `--generators` took only some: then no generator is known to be gone. */
  folders: string[] | undefined
}

/** Removes the record of each generator that has no folder now. */
const removeGone = async (folders: string[]): Promise<void> => {
  const recorded = Object.keys((await readRecord()).generators)

  for (const name of toGone({ names: recorded, folders })) {
    await Deno.remove(new URL(`${name}.json`, RECORD_FOLDER))
    console.log(`removed .scripts/quality/${name}.json: no generator has that folder`)
  }
}

const update = async ({ current, folders }: RunArgs): Promise<number> => {
  const refused = toRefused(current)

  if (refused.length > 0) {
    refused.forEach(fault => console.error(fault))
    console.error(
      '\nA generator that is not of the first record must meet the bar (`BAR` in .scripts/quality.ts). Nothing was written.'
    )

    return 1
  }

  for (const [folder, quality] of Object.entries(current.generators)) {
    await Deno.writeTextFile(new URL(`${folder}.json`, RECORD_FOLDER), `${JSON.stringify(quality, null, 2)}\n`)
  }

  if (folders !== undefined) {
    await removeGone(folders)
  }

  console.log(`\nwrote .scripts/quality/: ${Object.keys(current.generators).join(', ')}`)

  return 0
}

const check = async ({ current, folders }: RunArgs): Promise<number> => {
  const recorded = await readRecord()
  const gone =
    folders === undefined
      ? []
      : toGoneFaults({ recorded: Object.keys(recorded.generators), first: [...FIRST_RECORD], folders })
  const faults = [...toDifferences(recorded, current), ...toRefused(current), ...gone]

  faults.forEach(fault => console.error(fault))

  if (faults.length > 0) {
    console.error(
      '\nThe record must be equal to the source. If the change is meant, run `deno task quality --update --generators <folder>` and commit the file in .scripts/quality/. No update lifts the bar.'
    )
  }

  return faults.length > 0 ? 1 : 0
}

const toFlag = (args: string[], name: string): string | undefined => {
  const index = args.indexOf(name)

  return index === -1 ? undefined : args[index + 1]
}

const main = async (args: string[]): Promise<number> => {
  const all = await listGenerators()
  const only = toFlag(args, '--generators')?.split(',')
  const missing = (only ?? []).filter(folder => !all.includes(folder))

  if (missing.length > 0) {
    console.error(`No generator has the folder '${missing.join("', '")}'.`)

    return 1
  }

  const current = await measure(only ?? all)

  console.log(toTable(current))
  printOthers(current)

  const run = { current, folders: only === undefined ? all : undefined }

  if (args.includes('--update')) {
    return await update(run)
  }

  return args.includes('--check') ? await check(run) : 0
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args))
}
