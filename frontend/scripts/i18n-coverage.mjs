import ts from 'typescript'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import en from '../src/locales/en.json' with { type: 'json' }
import es from '../src/locales/es.json' with { type: 'json' }
import fr from '../src/locales/fr.json' with { type: 'json' }

const root = new URL('../src/', import.meta.url)
const sourceRoot = new URL(root).pathname
const keys = new Set()
const isUserText = value => value !== 'PjChaosEOW' && !/^T\d{2}:\d{2}:\d{2}$/.test(value) && /[\p{L}\p{N}]/u.test(value) && (value.includes(' ') || /[.!?:…]/.test(value) || /^[A-ZÀ-Ý][a-zà-ÿ]/.test(value))
const dynamicTemplateKey = node => node.templateSpans.reduce((value, span, index) => value + `{value${index + 1}}` + span.literal.text, node.head.text)
function collectDynamicChildText(expression, source, onString) {
  const visit = node => {
    if (node !== expression && (ts.isJsxExpression(node) || ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node))) return
    if (ts.isTemplateExpression(node) && isUserText(dynamicTemplateKey(node))) onString(dynamicTemplateKey(node))
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && isUserText(node.text)) {
      let current = node
      let comparison = false
      let nonDisplayCall = false
      let translated = false
      while (current.parent && !ts.isJsxExpression(current.parent)) {
        const parent = current.parent
        if (ts.isBinaryExpression(parent) && [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.InKeyword].includes(parent.operatorToken.kind)) comparison = true
        if (ts.isPropertyAssignment(parent) && parent.name === current) comparison = true
        if (ts.isCallExpression(parent) && parent.arguments.some(argument => argument === current)) {
          const name = ts.isIdentifier(parent.expression) ? parent.expression.text : ts.isPropertyAccessExpression(parent.expression) ? parent.expression.name.text : ''
          if (name === 'translateStatic') translated = true
          else if (!['setError', 'setNotice', 'confirm', 'alert'].includes(name)) nonDisplayCall = true
        }
        current = parent
      }
      if (!comparison && !nonDisplayCall && !translated) onString(node.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(expression)
}
function collectUserMessages(call, source, onString, constructor = false) {
  const name = ts.isIdentifier(call.expression) ? call.expression.text : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : ''
  if (constructor ? name !== 'ApiError' : !['confirm', 'alert'].includes(name) && !/^set.*(Error|Notice|Hint)$/.test(name)) return
  const visit = node => {
    if (ts.isTemplateExpression(node) && isUserText(dynamicTemplateKey(node))) onString(dynamicTemplateKey(node))
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && isUserText(node.text)) {
      let current = node
      let comparison = false
      let wrapped = false
      let nonDisplayCall = false
      while (current.parent && current.parent !== call) {
        const parent = current.parent
        if (ts.isBinaryExpression(parent) && [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.InKeyword].includes(parent.operatorToken.kind)) comparison = true
        if (ts.isCallExpression(parent)) {
          const innerName = ts.isIdentifier(parent.expression) ? parent.expression.text : ts.isPropertyAccessExpression(parent.expression) ? parent.expression.name.text : ''
          if (innerName === 'translateStatic') wrapped = true
          else if (parent !== call && !['confirm', 'alert', 'ApiError'].includes(innerName) && !/^set.*(Error|Notice|Hint)$/.test(innerName)) nonDisplayCall = true
        }
        current = parent
      }
      if (!comparison && !wrapped && !nonDisplayCall) onString(node.text)
    }
    ts.forEachChild(node, visit)
  }
  for (const argument of call.arguments ?? []) visit(argument)
}
function jsxText(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  let result = ''
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\t/g, ' ')
    if (i > 0) line = line.replace(/^ +/, '')
    if (i < lines.length - 1) line = line.replace(/ +$/, '')
    if (!line) continue
    if (result) result += ' '
    result += line
  }
  return result.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
}
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const filename = path.join(dir, entry.name)
    if (entry.isDirectory()) await walk(filename)
    else if ((filename.endsWith('.tsx') || filename.endsWith('.ts')) && !filename.endsWith('.test.ts')) {
      const code = await readFile(filename, 'utf8')
      const source = ts.createSourceFile(filename, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      const renderedObjectMaps = new Set()
      const renderedObjectArrays = new Set()
      const objectDefinitions = new Map()
      const arrayDefinitions = new Map()
      const visit = node => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ['entries', 'values'].includes(node.expression.name.text) && node.arguments[0] && ts.isIdentifier(node.arguments[0])) renderedObjectMaps.add(node.arguments[0].text)
        if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression) && node.argumentExpression && !ts.isStringLiteral(node.argumentExpression)) {
          let parent = node
          while (parent.parent && !ts.isJsxExpression(parent.parent)) parent = parent.parent
          if (parent.parent?.parent && (ts.isJsxElement(parent.parent.parent) || ts.isJsxFragment(parent.parent.parent))) renderedObjectMaps.add(node.expression.text)
        }
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isObjectLiteralExpression(node.initializer)) objectDefinitions.set(node.name.text, node.initializer)
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && ts.isArrayLiteralExpression(node.initializer)) {
          arrayDefinitions.set(node.name.text, node.initializer)
          if (node.type?.getText(source).includes('SettingsTab')) for (const element of node.initializer.elements) {
            if (ts.isObjectLiteralExpression(element)) for (const property of element.properties) {
              if (ts.isPropertyAssignment(property) && ['label','description'].includes(property.name.getText(source)) && (ts.isStringLiteral(property.initializer) || ts.isNoSubstitutionTemplateLiteral(property.initializer)) && isUserText(property.initializer.text)) keys.add(property.initializer.text)
            }
          }
        }
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'map' && ts.isIdentifier(node.expression.expression) && node.arguments[0]) {
          let hasJsx = false
          const findJsx = child => { if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) hasJsx = true; ts.forEachChild(child, findJsx) }
          findJsx(node.arguments[0])
          if (hasJsx) renderedObjectArrays.add(node.expression.expression.text)
        }
        if (ts.isJsxText(node)) {
          const text = jsxText(node.getText(source))
          if (/[\p{L}\p{N}]/u.test(text)) keys.add(text)
        } else if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer) && ['alt','aria-description','aria-label','aria-placeholder','aria-roledescription','aria-valuetext','placeholder','title'].includes(node.name.getText(source))) {
          if (/[\p{L}\p{N}]/u.test(node.initializer.text)) keys.add(node.initializer.text)
        } else if (ts.isCallExpression(node) && node.expression.getText(source) === 'translateStatic' && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]) && /[\p{L}\p{N}]/u.test(node.arguments[0].text)) {
          keys.add(node.arguments[0].text)
        } else if (ts.isJsxExpression(node) && node.expression) {
          const parent = node.parent
          const child = ts.isJsxElement(parent) || ts.isJsxFragment(parent)
          const attribute = ts.isJsxAttribute(parent) && ['alt', 'aria-description', 'aria-label', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext', 'placeholder', 'title'].includes(parent.name.getText(source))
          if (child || attribute) collectDynamicChildText(node.expression, source, value => keys.add(value))
        } else if (ts.isCallExpression(node)) {
          collectUserMessages(node, source, value => keys.add(value))
        } else if (ts.isNewExpression(node)) {
          collectUserMessages(node, source, value => keys.add(value), true)
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
      for (const name of renderedObjectMaps) {
        for (const property of objectDefinitions.get(name)?.properties ?? []) {
          if (ts.isPropertyAssignment(property) && (ts.isStringLiteral(property.initializer) || ts.isNoSubstitutionTemplateLiteral(property.initializer)) && isUserText(property.initializer.text)) keys.add(property.initializer.text)
        }
      }
      const displayProperties = new Set(['label', 'title', 'text', 'description', 'placeholder', 'ariaLabel', 'alt', 'message', 'summary', 'statusLabel', 'name'])
      for (const name of renderedObjectArrays) {
        for (const element of arrayDefinitions.get(name)?.elements ?? []) {
          if ((ts.isStringLiteral(element) || ts.isNoSubstitutionTemplateLiteral(element)) && isUserText(element.text)) keys.add(element.text)
          else if (ts.isObjectLiteralExpression(element)) for (const property of element.properties) {
            if (ts.isPropertyAssignment(property) && displayProperties.has(property.name.getText(source)) && (ts.isStringLiteral(property.initializer) || ts.isNoSubstitutionTemplateLiteral(property.initializer)) && isUserText(property.initializer.text)) keys.add(property.initializer.text)
          }
        }
      }
    }
  }
}
await walk(sourceRoot)
const italianHelp = JSON.parse(await readFile(new URL('../src/help-content.json', import.meta.url), 'utf8'))
const englishHelp = JSON.parse(await readFile(new URL('../src/help-content.en.json', import.meta.url), 'utf8'))
if (italianHelp.length !== englishHelp.length || italianHelp.some((section, i) => section.id !== englishHelp[i]?.id || section.paragraphs.length !== englishHelp[i]?.paragraphs.length)) throw new Error('English help structure does not match Italian source')
let incomplete = false
const catalogKeySet = new Set(Object.keys(en))
for (const [name, catalog] of [['spagnolo', es], ['francese', fr]]) {
  const missing = [...catalogKeySet].filter(key => !(key in catalog))
  const extra = Object.keys(catalog).filter(key => !catalogKeySet.has(key))
  if (missing.length || extra.length) {
    incomplete = true
    console.log(`${name}: catalogo non allineato (mancanti ${missing.length}, extra ${extra.length})`)
  }
}
const missingDisplayLimit=Number(process.env.SGANCIA_I18N_MISSING_LIMIT??12)
const missingDisplayOffset=Number(process.env.SGANCIA_I18N_MISSING_OFFSET??0)
for (const [name,catalog] of [['inglese',en],['spagnolo',es],['francese',fr]]) {
  const missing=[...keys].filter(key=>!(key in catalog)).sort((a,b)=>a.localeCompare(b,'it'))
  console.log(`${name}: ${keys.size-missing.length}/${keys.size} stringhe UI catalogate; mancanti ${missing.length}`)
  if(missing.length){incomplete=true;for(const key of missing.slice(missingDisplayOffset,missingDisplayOffset+missingDisplayLimit))console.log(`  ${JSON.stringify(key)}`);if(missing.length>missingDisplayOffset+missingDisplayLimit)console.log(`  … altre ${missing.length-missingDisplayOffset-missingDisplayLimit}`)}
}
for (const locale of ['en','es','fr']) {
  try {
    const localized=JSON.parse(await readFile(new URL(`../src/help-content.${locale}.json`,import.meta.url),'utf8'))
    if(italianHelp.length!==localized.length||italianHelp.some((section,i)=>section.id!==localized[i]?.id||section.paragraphs.length!==localized[i]?.paragraphs.length))throw new Error('struttura diversa dalla guida italiana')
  } catch(error) {
    incomplete=true
    console.log(`guida ${locale}: traduzione assente o incompleta (${error.message})`)
  }
}
if(incomplete)process.exitCode=1
