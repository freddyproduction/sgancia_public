import {afterEach,describe,expect,it} from 'vitest'
import {getLocale,localizedDate,localizedNumber,prepareLocale,setLocale,translateStatic} from './i18n'

afterEach(async()=>setLocale('it'))

describe('localization catalog',()=>{
  it('keeps Italian as the initial language and fallback',async()=>{
    expect(getLocale()).toBe('it')
    expect(translateStatic('Amici')).toBe('Amici')
    expect(translateStatic('A new phrase')).toBe('A new phrase')
    await setLocale('it')
    expect(getLocale()).toBe('it')
  })
  it('loads translated catalogs on demand and preserves unknown text',async()=>{
    await setLocale('en')
    expect(translateStatic('Amici')).toBe('Friends')
    expect(translateStatic('User supplied group name')).toBe('User supplied group name')
  })
  it.each([
    ['en','Friends','Account linked. Verificato'],
    ['es','Amigos','Cuenta vinculada. Verificato'],
    ['fr','Amis','Compte associé. Verificato'],
  ] as const)('preloads %s without changing the active language and preserves dynamic values',async(locale,friends,linked)=>{
    await prepareLocale(locale)
    expect(getLocale()).toBe('it')
    await setLocale(locale)
    expect(translateStatic('Amici')).toBe(friends)
    expect(translateStatic('Account collegato. Verificato')).toBe(linked)
  })
  it('formats numbers and dates using the selected locale',async()=>{
    await setLocale('en')
    expect(localizedNumber(1234.5)).toBe('1,234.5')
    expect(localizedDate(new Date('2026-11-26T12:00:00Z'),{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'})).toBe('26/11/2026')
  })
})
