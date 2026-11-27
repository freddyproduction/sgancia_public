export type Locale = 'it' | 'en' | 'es' | 'fr'
export const LOCALIZATION_CATALOG_READY = true
export const LOCALES: {code:Locale;label:string;native:string}[] = [
  {code:'it',label:'Italiano',native:'Italiano'},
  {code:'en',label:'English',native:'English'},
  {code:'es',label:'Spagnolo',native:'Español'},
  {code:'fr',label:'Francese',native:'Français'},
]
type CatalogModule={default:Record<string,string>}
const catalogLoaders:Partial<Record<Locale,()=>Promise<CatalogModule>>>={
  en:()=>import('./locales/en.json'),
  es:()=>import('./locales/es.json'),
  fr:()=>import('./locales/fr.json'),
}
const catalogs:Partial<Record<Locale,Record<string,string>>>={}
const dynamicCatalogs:Partial<Record<Locale,DynamicTranslation[]>>={}
const pendingCatalogs:Partial<Record<Locale,Promise<void>>>={}
let localeRequest=0
type DynamicTranslation={pattern:RegExp;text:string;names:string[]}
const placeholder=/\{([a-zA-Z0-9_]+)\}/g
const escapeRegex=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
function compileDynamicTranslations(catalog:Record<string,string>):DynamicTranslation[]{
  return Object.entries(catalog).flatMap(([template,text])=>{
    const parts=template.split(placeholder)
    if(parts.length<3)return []
    let pattern='^'
    const names:string[]=[]
    for(let i=0;i<parts.length;i++){
      if(i%2){names.push(parts[i]);pattern+='(.+?)'}else pattern+=escapeRegex(parts[i])
    }
    return [{pattern:new RegExp(pattern+'$'),text,names}]
  })
}
let activeLocale: Locale = 'it'
const localeListeners = new Set<() => void>()

function ensureCatalog(locale:Locale):Promise<void>{
  if(locale==='it'||catalogs[locale])return Promise.resolve()
  if(pendingCatalogs[locale])return pendingCatalogs[locale]!
  const load=catalogLoaders[locale]
  if(!load)return Promise.reject(new Error('Catalogo della lingua non disponibile'))
  const pending=load().then(module=>{
    catalogs[locale]=module.default
    dynamicCatalogs[locale]=compileDynamicTranslations(module.default)
  }).finally(()=>{delete pendingCatalogs[locale]})
  pendingCatalogs[locale]=pending
  return pending
}

export function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener)
  return () => localeListeners.delete(listener)
}

export async function prepareLocale(locale:Locale):Promise<void>{
  await ensureCatalog(locale)
}

export async function setLocale(locale: Locale):Promise<void> {
  const request=++localeRequest
  await ensureCatalog(locale)
  if(request!==localeRequest)return
  activeLocale = locale
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
    document.title=translateStatic('Sgancia — Facciamo i conti, insieme.')
    const description=document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if(description)description.content=translateStatic('Sgancia, le spese condivise senza pensieri.')
  }
  for (const listener of localeListeners) listener()
}

export function getLocale(): Locale {
  return activeLocale
}

export function translateStatic(source: string): string {
  const catalog=catalogs[activeLocale]
  if(!catalog)return source
  const exact=catalog[source]
  if(exact!==undefined)return exact
  for(const dynamic of dynamicCatalogs[activeLocale]??[]){
    const match=source.match(dynamic.pattern)
    if(!match)continue
    let index=1
    return dynamic.text.replace(placeholder,()=>match[index++]??'')
  }
  return source
}

const intlLocales:Record<Locale,string>={it:'it-IT',en:'en-GB',es:'es-ES',fr:'fr-FR'}
export function intlLocale():string{return intlLocales[activeLocale]}

export function localizedNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(intlLocales[activeLocale], options).format(value)
}

export function localizedDate(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(intlLocales[activeLocale], options).format(value)
}
