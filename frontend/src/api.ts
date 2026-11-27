import {requestIdentity} from './identityEvents'
import { notifyChange } from './live'
import {intlLocale,translateStatic} from './i18n'
export class ApiError extends Error { status:number; constructor(status:number,message:string){super(message);this.status=status} }
export async function api<T=unknown>(path:string, options:RequestInit={}):Promise<T>{
  const csrf=document.cookie.split('; ').find(v=>v.startsWith('sg_csrf='))?.split('=')[1]??''
  const res=await fetch('/api/v1'+path,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':decodeURIComponent(csrf),...options.headers}})
  if(!res.ok){const body=await res.json().catch(()=>({}));const message=typeof body.detail==='string'?body.detail:'Controlla i dati inseriti e riprova.';requestIdentity(res.status,message);throw new ApiError(res.status,translateStatic(message))}
  const result=res.status===204?undefined as T:await res.json()
  const method=(options.method??'GET').toUpperCase()
  if(!['GET','HEAD','OPTIONS'].includes(method)&&(!path.startsWith('/auth/')||path==='/auth/preferences')&&path!=='/calculator'&&path!=='/currency-conversion'&&!path.endsWith('/preview')&&path!=='/guest/view')notifyChange()
  return result
}
export const send=(method:string,body?:unknown):RequestInit=>({method,body:body===undefined?undefined:JSON.stringify(body)})
export type Theme='light'|'dark'|'sabb'|'bosco'
export type FeatureFlags={pwa_enabled:boolean;offline_data_enabled:boolean;themes_enabled:boolean;category_icons_enabled:boolean;ocr_enabled:boolean;extended_currencies_enabled:boolean;localization_enabled:boolean}
export const FEATURES_CHANGED='sgancia:features-changed'
const FEATURE_CACHE='sgancia-feature-flags'
export function cachedFeatures():FeatureFlags|null{try{const value=localStorage.getItem(FEATURE_CACHE);return value?JSON.parse(value) as FeatureFlags:null}catch{return null}}
export function rememberFeatures(value:FeatureFlags){try{localStorage.setItem(FEATURE_CACHE,JSON.stringify(value))}catch{}}
export type User={avatar_icon?:string;avatar_version?:number;avatar_url?:string|null;id:string;name:string;email:string;admin:boolean;superadmin?:boolean;admin_permissions?:string[];totp:boolean;email_verified?:boolean;theme:Theme;locale:'it'|'en'|'es'|'fr';features?:FeatureFlags}
export type Group={id:string;name:string;currency:string;state:string;description:string;icon:string;image_url:string|null;metadata_version:number;smart_balances:boolean}
export type Person={avatar_url?:string|null;avatar_icon?:string|null;id:string;name:string;virtual:boolean;role:string;active?:boolean;merged_into?:string|null}
export type Detail=Group&{participants:Person[];my_participant:string;role:string}
export type Expense={tags?:string[];id:string;title:string;date:string;category:string;description:string;total:number;secret:boolean;version:number}
export type Scope={private:boolean;audience:string[]|null;total:number;balances:Record<string,number>;suggestions:{from:string;to:string;amount:number}[]}
export type Item={title:string;amount:string;mode:string;shares:Record<string,string>;payers?:Record<string,string>}
export const ZERO_DECIMAL_CURRENCIES=new Set(['JPY','KRW','VND'])
export const THREE_DECIMAL_CURRENCIES=new Set(['BHD','JOD','KWD'])
export const currencyExponent=(currency='EUR')=>ZERO_DECIMAL_CURRENCIES.has(currency)?0:THREE_DECIMAL_CURRENCIES.has(currency)?3:2
export const currencyScale=(currency='EUR')=>10**currencyExponent(currency)
export const money=(n:number,currency='EUR')=>new Intl.NumberFormat(intlLocale(),{style:'currency',currency}).format(n/currencyScale(currency))

export const minorToDecimal=(value:number,currency='EUR')=>{const exponent=currencyExponent(currency),scale=BigInt(10**exponent),minor=BigInt(value);if(!exponent)return String(minor);const sign=minor<0n?'-':'';const absolute=minor<0n?-minor:minor;return `${sign}${absolute/scale}.${String(absolute%scale).padStart(exponent,'0')}`}

export type Transfer={from:string;to:string;amount:number;private:boolean;fingerprint:string;components:{audience:string[]|null;amount:number}[]}
export type Finance={summary:{expenses_total:number;paid:number;owed:number;sent:number;received:number;balance:number;receivable:number;payable:number};transfers:Transfer[]}


export async function apiBlob(path:string,options:RequestInit={}):Promise<Blob>{
 const csrf=decodeURIComponent(document.cookie.split('; ').find(v=>v.startsWith('sg_csrf='))?.split('=')[1]??'')
 const res=await fetch('/api/v1'+path,{...options,credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,...options.headers}})
 if(!res.ok){const body=await res.json().catch(()=>({}));const message=typeof body.detail==='string'?body.detail:'File non disponibile.';requestIdentity(res.status,message);throw new ApiError(res.status,translateStatic(message))}
 return res.blob()
}
export function saveBlob(blob:Blob,filename:string){const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
