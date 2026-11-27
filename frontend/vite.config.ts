import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import ts from 'typescript'

function staticI18n(): Plugin {
  return {
    name: 'sgancia-static-i18n',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0]
      const isTsx=file.endsWith('.tsx')
      if ((!isTsx&&!file.endsWith('.ts')) || file.endsWith('.d.ts') || file.includes('/node_modules/')) return null
      const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, isTsx?ts.ScriptKind.TSX:ts.ScriptKind.TS)
      const edits: {start:number;end:number;text:string}[] = []
      const renderedObjectMaps=new Set<string>()
      const renderedObjectArrays=new Set<string>()
      let needsTranslation=false,needsLocale=false
      const isUserText = (value:string) => !['PjChaosEOW'].includes(value) && !/^T\d{2}:\d{2}:\d{2}$/.test(value) && /[\p{L}\p{N}]/u.test(value)
        && (value.includes(' ') || /[.!?:…]/.test(value) || /^[A-ZÀ-Ý][a-zà-ÿ]/.test(value))
      const dynamicTemplateKey=(node:ts.TemplateExpression)=>node.templateSpans.reduce((text,span,index)=>text+`{value${index+1}}`+span.literal.text,node.head.text)
      const isComparisonString = (node:ts.Node) => {
        let current:ts.Node=node
        while(current.parent && !ts.isJsxExpression(current.parent)){
          const parent=current.parent
          if(ts.isBinaryExpression(parent) && [ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken,ts.SyntaxKind.InKeyword].includes(parent.operatorToken.kind))return true
          if(ts.isPropertyAssignment(parent) && parent.name===current)return true
          current=parent
        }
        return false
      }
      const isInsideNonDisplayCall = (node:ts.Node, expression:ts.Node) => {
        let current:ts.Node=node
        while(current.parent && current.parent!==expression){
          const parent=current.parent
          if(ts.isCallExpression(parent) && parent.arguments.some(argument=>argument===current)){
            const name=ts.isIdentifier(parent.expression)?parent.expression.text:ts.isPropertyAccessExpression(parent.expression)?parent.expression.name.text:''
            return !(['confirm','alert','translateStatic'].includes(name)||/^set.*(Error|Notice|Hint)$/.test(name))
          }
          current=parent
        }
        return false
      }
      const isUserMessageCall = (node:ts.CallExpression) => {
        const name=ts.isIdentifier(node.expression)?node.expression.text:ts.isPropertyAccessExpression(node.expression)?node.expression.name.text:''
        return ['confirm','alert','ApiError'].includes(name)||/^set.*(Error|Notice|Hint)$/.test(name)
      }
      const isUserMessageConstructor = (node:ts.NewExpression) => ts.isIdentifier(node.expression)&&node.expression.text==='ApiError'
      const addTranslationEdit = (node:ts.Node,value:string) => {
        if(isUserText(value)&&!isComparisonString(node)){
          let ancestor:ts.Node|undefined=node.parent
          let alreadyTranslated=false
          while(ancestor){if(ts.isCallExpression(ancestor)&&ancestor.expression.getText(source)==='translateStatic'){alreadyTranslated=true;break}ancestor=ancestor.parent}
          if(!alreadyTranslated&&!edits.some(edit=>edit.start===node.getStart(source)&&edit.end===node.getEnd())){
            needsTranslation=true
            edits.push({start:node.getStart(source),end:node.getEnd(),text:`__sganciaT(${JSON.stringify(value)})`})
          }
        }
      }
      const collectRenderedMaps=(node:ts.Node)=>{
        if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&['entries','values'].includes(node.expression.name.text)&&ts.isIdentifier(node.arguments[0]))renderedObjectMaps.add(node.arguments[0].text)
        if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.name.text==='map'&&ts.isIdentifier(node.expression.expression)&&node.arguments[0]){
          let hasJsx=false
          const findJsx=(child:ts.Node)=>{if(ts.isJsxElement(child)||ts.isJsxSelfClosingElement(child))hasJsx=true;ts.forEachChild(child,findJsx)}
          findJsx(node.arguments[0])
          if(hasJsx)renderedObjectArrays.add(node.expression.expression.text)
        }
        if(ts.isElementAccessExpression(node)&&ts.isIdentifier(node.expression)&&node.argumentExpression&&!ts.isStringLiteral(node.argumentExpression)){
          let parent:ts.Node=node
          while(parent.parent&&!ts.isJsxExpression(parent.parent))parent=parent.parent
          if(parent.parent&&parent.parent.parent&&(ts.isJsxElement(parent.parent.parent)||ts.isJsxFragment(parent.parent.parent)))renderedObjectMaps.add(node.expression.text)
        }
        ts.forEachChild(node,collectRenderedMaps)
      }
      collectRenderedMaps(source)
      const normalizeJsxText = (raw:string) => {
        const lines=raw.replace(/\r\n?/g,'\n').split('\n')
        let result=''
        for(let i=0;i<lines.length;i++){
          let line=lines[i].replace(/\t/g,' ')
          if(i>0)line=line.replace(/^ +/,'')
          if(i<lines.length-1)line=line.replace(/ +$/,'')
          if(!line)continue
          if(result)result+=' '
          result+=line
        }
        return result.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'")
      }
      const visit=(node:ts.Node)=>{
        if(ts.isJsxText(node)){
          const text=normalizeJsxText(node.getText(source))
          if(text){needsTranslation=true;edits.push({start:node.getStart(source),end:node.getEnd(),text:`{__sganciaT(${JSON.stringify(text)})}`})}
        } else if(ts.isJsxExpression(node)&&node.expression&&(ts.isJsxElement(node.parent)||ts.isJsxFragment(node.parent)||(ts.isJsxAttribute(node.parent)&&['alt','aria-description','aria-label','aria-placeholder','aria-roledescription','aria-valuetext','placeholder','title'].includes(node.parent.name.getText(source))))){
          const expression=node.expression
          const localize=(child:ts.Node)=>{
            if(child!==expression&&(ts.isJsxExpression(child)||ts.isJsxElement(child)||ts.isJsxSelfClosingElement(child)||ts.isJsxFragment(child)))return
            if(ts.isTemplateExpression(child)&&isUserText(dynamicTemplateKey(child))&&!isComparisonString(child)&&!isInsideNonDisplayCall(child,expression)){
              let ancestor:ts.Node|undefined=child.parent
              let alreadyTranslated=false
              while(ancestor&&ancestor!==node){if(ts.isCallExpression(ancestor)&&ancestor.expression.getText(source)==='translateStatic'){alreadyTranslated=true;break}ancestor=ancestor.parent}
              if(!alreadyTranslated&&!edits.some(edit=>edit.start===child.getStart(source)&&edit.end===child.getEnd())){needsTranslation=true;edits.push({start:child.getStart(source),end:child.getEnd(),text:`__sganciaT(${child.getText(source)})`})}
            }
            if((ts.isStringLiteral(child)||ts.isNoSubstitutionTemplateLiteral(child))&&isUserText(child.text)&&!isComparisonString(child)&&!isInsideNonDisplayCall(child,expression)){
              let ancestor:ts.Node|undefined=child.parent
              let alreadyTranslated=false
              while(ancestor&&ancestor!==node){if(ts.isCallExpression(ancestor)&&ancestor.expression.getText(source)==='translateStatic'){alreadyTranslated=true;break}ancestor=ancestor.parent}
              if(!alreadyTranslated){needsTranslation=true;edits.push({start:child.getStart(source),end:child.getEnd(),text:`__sganciaT(${JSON.stringify(child.text)})`})}
            }
            ts.forEachChild(child,localize)
          }
          localize(expression)
        } else if(ts.isJsxAttribute(node)&&node.initializer&&ts.isStringLiteral(node.initializer)&&['alt','aria-description','aria-label','aria-placeholder','aria-roledescription','aria-valuetext','placeholder','title'].includes(node.name.getText(source))){
          const text=node.initializer.text
          needsTranslation=true
          edits.push({start:node.initializer.getStart(source),end:node.initializer.getEnd(),text:`{__sganciaT(${JSON.stringify(text)})}`})
        } else if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&['toLocaleString','toLocaleDateString','toLocaleTimeString'].includes(node.expression.name.text)&&ts.isStringLiteral(node.arguments[0])&&node.arguments[0].text==='it-IT'){
          needsLocale=true
          edits.push({start:node.arguments[0].getStart(source),end:node.arguments[0].getEnd(),text:'__sganciaLocale()'})
        } else if(ts.isCallExpression(node)&&isUserMessageCall(node)){
          for(const argument of node.arguments){
            const localizeMessage=(child:ts.Node)=>{
              if(ts.isTemplateExpression(child)&&isUserText(dynamicTemplateKey(child))){
                if(!edits.some(edit=>edit.start===child.getStart(source)&&edit.end===child.getEnd())){needsTranslation=true;edits.push({start:child.getStart(source),end:child.getEnd(),text:`__sganciaT(${child.getText(source)})`})}
              }
              if((ts.isStringLiteral(child)||ts.isNoSubstitutionTemplateLiteral(child))&&!isInsideNonDisplayCall(child,argument))addTranslationEdit(child,child.text)
              ts.forEachChild(child,localizeMessage)
            }
            localizeMessage(argument)
          }
        } else if(ts.isNewExpression(node)&&isUserMessageConstructor(node)){
          for(const argument of node.arguments??[]){
            const localizeMessage=(child:ts.Node)=>{
              if(ts.isTemplateExpression(child)&&isUserText(dynamicTemplateKey(child))&&!edits.some(edit=>edit.start===child.getStart(source)&&edit.end===child.getEnd())){needsTranslation=true;edits.push({start:child.getStart(source),end:child.getEnd(),text:`__sganciaT(${child.getText(source)})`})}
              if((ts.isStringLiteral(child)||ts.isNoSubstitutionTemplateLiteral(child))&&!isInsideNonDisplayCall(child,argument))addTranslationEdit(child,child.text)
              ts.forEachChild(child,localizeMessage)
            }
            localizeMessage(argument)
          }
        } else if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&renderedObjectMaps.has(node.name.text)&&node.initializer&&ts.isObjectLiteralExpression(node.initializer)){
          for(const property of node.initializer.properties){
            if(ts.isPropertyAssignment(property)&&!ts.isComputedPropertyName(property.name)&&(ts.isStringLiteral(property.initializer)||ts.isNoSubstitutionTemplateLiteral(property.initializer)))addTranslationEdit(property.initializer,property.initializer.text)
          }
        } else if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&renderedObjectArrays.has(node.name.text)&&node.initializer&&ts.isArrayLiteralExpression(node.initializer)){
          const displayProperties=new Set(['label','title','text','description','placeholder','ariaLabel','alt','message','summary','statusLabel','name'])
          for(const element of node.initializer.elements){
            if(ts.isStringLiteral(element)||ts.isNoSubstitutionTemplateLiteral(element))addTranslationEdit(element,element.text)
            else if(ts.isObjectLiteralExpression(element))for(const property of element.properties){
              if(ts.isPropertyAssignment(property)&&displayProperties.has(property.name.getText(source))&&(ts.isStringLiteral(property.initializer)||ts.isNoSubstitutionTemplateLiteral(property.initializer)))addTranslationEdit(property.initializer,property.initializer.text)
            }
          }
        }
        ts.forEachChild(node,visit)
      }
      visit(source)
      if(!edits.length)return null
      let output=code
      for(const edit of edits.sort((a,b)=>b.start-a.start))output=output.slice(0,edit.start)+edit.text+output.slice(edit.end)
      const importPath='./i18n'
      const imports=[...(needsTranslation?['translateStatic as __sganciaT']:[]),...(needsLocale?['intlLocale as __sganciaLocale']:[])]
      return {code:`import {${imports.join(',')}} from ${JSON.stringify(importPath)}\n${output}`,map:null}
    },
  }
}

function pwaServiceWorker(): Plugin {
  const source = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
  return {
    name: 'sgancia-pwa-service-worker',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).sort().join('\n')
      const version = createHash('sha256').update(source).update(assets).digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: source.replace('__APP_CACHE_VERSION__', version),
      })
    },
  }
}

export default defineConfig({
  plugins: [staticI18n(), react(), pwaServiceWorker()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
    },
  },
})
