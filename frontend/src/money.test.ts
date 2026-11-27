import {describe,it,expect} from 'vitest'
import {currencyExponent,currencyScale,minorToDecimal,money} from './api'

describe('precisione ISO delle valute',()=>{
 it('converte unità minime in importi leggibili senza perdere cifre',()=>{
  expect(minorToDecimal(12,'JPY')).toBe('12')
  expect(minorToDecimal(1234,'KWD')).toBe('1.234')
  expect(minorToDecimal(12345,'EUR')).toBe('123.45')
 })
 it('usa la scala corretta per visualizzare saldi e conversioni',()=>{
  expect(currencyExponent('JPY')).toBe(0)
  expect(currencyExponent('KWD')).toBe(3)
  expect(currencyScale('EUR')).toBe(100)
  expect(money(1234,'KWD')).toContain('1,234')
 })
})
