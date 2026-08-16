import { describe, expect, it } from 'vitest'
import { decodeUtf8File } from '../src/fileImport'

function fakeFile(name: string, bytes: Uint8Array): File {
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as File
}

describe('UTF-8 import guardrails', () => {
  it('decodes UTF-8 and returns a stable SHA-256', async () => {
    const bytes = new TextEncoder().encode('\uFEFF第1章 测试\n正文')
    const result = await decodeUtf8File(fakeFile('novel.txt', bytes))
    expect(result.text.startsWith('第1章')).toBe(true)
    expect(result.hash).toMatch(/^[a-f0-9]{64}$/)
  })

  it('rejects wrong extension, empty and malformed UTF-8', async () => {
    await expect(decodeUtf8File(fakeFile('novel.md', new TextEncoder().encode('正文')))).rejects.toThrow(/\.txt/)
    await expect(decodeUtf8File(fakeFile('novel.txt', new Uint8Array()))).rejects.toThrow(/为空/)
    await expect(decodeUtf8File(fakeFile('novel.txt', new Uint8Array([0x80])))).rejects.toThrow(/UTF-8/)
  })
})
