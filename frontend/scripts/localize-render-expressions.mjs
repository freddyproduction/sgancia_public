import ts from 'typescript'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import en from '../src/locales/en.json' with { type: 'json' }
import es from '../src/locales/es.json' with { type: 'json' }
import fr from '../src/locales/fr.json' with { type: 'json' }

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const sourceRoot = path.resolve(scriptDir, '../src')
const catalogs = [en, es, fr]
const translateable = value => /[\p{L}\p{N}]/u.test(value) && catalogs.every(catalog => Object.hasOwn(catalog, value))

async function walk(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const filename = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await walk(filename))
    else if (filename.endsWith('.tsx')) files.push(filename)
  }
  return files
}

let editedFiles = 0
let localized = 0
for (const filename of await walk(sourceRoot)) {
  const original = await readFile(filename, 'utf8')
  const source = ts.createSourceFile(filename, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const edits = []
  const localizeLiteral = node => {
    if (ts.isStringLiteral(node) && translateable(node.text)) edits.push({ start: node.getStart(source), end: node.end, text: `translateStatic(${JSON.stringify(node.text)})` })
  }
  const localizeDisplay = node => {
    if (ts.isParenthesizedExpression(node)) return localizeDisplay(node.expression)
    if (ts.isConditionalExpression(node)) {
      localizeDisplay(node.whenTrue)
      localizeDisplay(node.whenFalse)
    } else if (ts.isBinaryExpression(node) && ['PlusToken','AmpersandAmpersandToken','BarBarToken','QuestionQuestionToken'].some(name => ts.SyntaxKind[name] === node.operatorToken.kind)) {
      localizeDisplay(node.left)
      localizeDisplay(node.right)
    } else if (ts.isObjectLiteralExpression(node)) {
      for (const property of node.properties) if (ts.isPropertyAssignment(property)) localizeDisplay(property.initializer)
    } else if (ts.isElementAccessExpression(node) && ts.isObjectLiteralExpression(node.expression)) {
      localizeDisplay(node.expression)
    } else if (ts.isArrayLiteralExpression(node)) {
      for (const item of node.elements) {
        if (ts.isArrayLiteralExpression(item)) for (const value of item.elements) localizeLiteral(value)
        else localizeLiteral(item)
      }
    } else localizeLiteral(node)
  }
  const visit = node => {
    if (ts.isJsxExpression(node) && node.expression && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) localizeDisplay(node.expression)
    ts.forEachChild(node, visit)
  }
  visit(source)
  if (!edits.length) continue

  const relativeImport = path.relative(path.dirname(filename), path.join(sourceRoot, 'i18n')).replaceAll(path.sep, '/')
  const importPath = relativeImport.startsWith('.') ? relativeImport : `./${relativeImport}`
  const hasNamedImport = source.statements.some(statement => ts.isImportDeclaration(statement)
    && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === importPath
    && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
    && statement.importClause.namedBindings.elements.some(element => element.name.text === 'translateStatic'))
  if (!hasNamedImport) edits.push({ start: 0, end: 0, text: `import {translateStatic} from ${JSON.stringify(importPath)}\n` })
  edits.sort((a, b) => b.start - a.start)
  let updated = original
  for (const edit of edits) updated = updated.slice(0, edit.start) + edit.text + updated.slice(edit.end)
  await writeFile(filename, updated)
  localized += edits.length - (hasNamedImport ? 0 : 1)
  editedFiles++
}
console.log(`Localizzate ${localized} etichette e stati dinamici già presenti nei cataloghi, in ${editedFiles} file.`)
