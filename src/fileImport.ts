export type ImportedText = { text: string; hash: string; bytes: number }

export async function decodeUtf8File(file: File): Promise<ImportedText> {
  if (!file.name.toLowerCase().endsWith('.txt')) throw new Error('仅支持 .txt 文件。')
  if (file.size === 0) throw new Error('文件为空。')
  if (file.size > 5 * 1024 * 1024) throw new Error('文件超过 5MB 上限。')
  const buffer = await file.arrayBuffer()
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '')
  } catch {
    throw new Error('文件不是有效 UTF-8，请转换编码后重试。')
  }
  if (!text.trim()) throw new Error('文件没有可分析正文。')
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return { text, hash, bytes: file.size }
}
