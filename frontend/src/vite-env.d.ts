/// <reference types="vite/client" />

declare module 'node:crypto' {
  interface Hash {
    update(data: string): Hash
    digest(encoding: 'hex'): string
  }
  export function createHash(algorithm: string): Hash
}

declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string
}
