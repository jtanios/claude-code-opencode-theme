export type Inline =
  | string
  | { t: 'strong' | 'em' | 'del'; c: Inline[] }
  | { t: 'code'; s: string }
  | { t: 'link'; href: string; c: Inline[] }

export type Item = { marker: string; isOrdered: boolean; blocks: Block[] }

export type Block =
  | { t: 'para'; c: Inline[] }
  | { t: 'heading'; c: Inline[] }
  | { t: 'code'; language: string; source: string }
  | { t: 'quote'; blocks: Block[] }
  | { t: 'list'; isLoose: boolean; items: Item[] }
  | { t: 'table'; source: string }
  | { t: 'hr' }

const INLINE = new RegExp(
  [
    /\\([!-/:-@[-`{-~])/, // 1 escape
    /(?<!`)(`+)(?!`)([\s\S]*?[^`])\2(?!`)/, // 2,3 code
    /!?\[((?:\\.|[^\]\\])*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"[^"]*")?\)/, // 4,5 link
    /\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)/, // 6 strong
    /(?<!\w)__(?=\S)([\s\S]*?\S)__(?!\w)/, // 7 strong
    /~~(?=\S)([\s\S]*?\S)~~/, // 8 del
    /\*(?![\s*])([^*]*[^\s*])\*(?!\*)/, // 9 em
    /(?<!\w)_(?![\s_])([^_]*[^\s_])_(?!\w)/, // 10 em
    /<?(https?:\/\/[^\s<>`*]*[^\s<>`*.,;:!?)\]'"])>?/, // 11 url
  ]
    .map(r => r.source)
    .join('|'),
  'g',
)

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  const push = (s: string) => {
    if (s === '') return
    const last = out[out.length - 1]
    if (typeof last === 'string') out[out.length - 1] = last + s
    else out.push(s)
  }
  let at = 0
  for (const m of text.matchAll(INLINE)) {
    push(text.slice(at, m.index))
    at = m.index + m[0].length
    const strong = m[6] ?? m[7]
    const em = m[9] ?? m[10]
    if (m[1] !== undefined) push(m[1])
    else if (m[3] !== undefined) out.push({ t: 'code', s: m[3].replace(/^ (.*\S.*) $/s, '$1') })
    else if (m[4] !== undefined) out.push({ t: 'link', href: m[5] ?? '', c: parseInline(m[4] || (m[5] ?? '')) })
    else if (strong !== undefined) out.push({ t: 'strong', c: parseInline(strong) })
    else if (m[8] !== undefined) out.push({ t: 'del', c: parseInline(m[8]) })
    else if (em !== undefined) out.push({ t: 'em', c: parseInline(em) })
    else if (m[11] !== undefined) out.push({ t: 'link', href: m[11], c: [m[11]] })
  }
  push(text.slice(at))
  return out
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/
const HEADING = /^ {0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/
const HR = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?/
const ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])(?:( +)(.*)|)$/
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

const isBlank = (line: string | undefined) => line === undefined || line.trim() === ''

export function parseBlocks(text: string): Block[] {
  const lines = text
    .replace(/\t/g, '    ')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '')
    .split('\n')
  return parseLines(lines)
}

function isTableAt(lines: string[], i: number): boolean {
  const next = lines[i + 1]
  return (lines[i] ?? '').includes('|') && next !== undefined && next.includes('|') && DELIMITER.test(next)
}

function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i] ?? ''
  return (
    FENCE.test(line) || HEADING.test(line) || HR.test(line) || QUOTE.test(line) || ITEM.test(line) || isTableAt(lines, i)
  )
}

function parseLines(lines: string[]): Block[] {
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i] ?? ''
    if (isBlank(line)) {
      i++
      continue
    }
    const fence = FENCE.exec(line)
    if (fence) {
      const mark = fence[1] ?? '```'
      const close = new RegExp(`^ {0,3}${mark[0]}{${mark.length},}\\s*$`)
      const body: string[] = []
      i++
      while (i < lines.length && !close.test(lines[i] ?? '')) body.push(lines[i++] ?? '')
      i++
      blocks.push({ t: 'code', language: (fence[2] ?? '').toLowerCase(), source: body.join('\n') })
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      blocks.push({ t: 'heading', c: parseInline(heading[1] ?? '') })
      i++
      continue
    }
    if (HR.test(line)) {
      blocks.push({ t: 'hr' })
      i++
      continue
    }
    if (QUOTE.test(line)) {
      const body: string[] = []
      while (i < lines.length && QUOTE.test(lines[i] ?? '')) body.push((lines[i++] ?? '').replace(QUOTE, ''))
      blocks.push({ t: 'quote', blocks: parseLines(body) })
      continue
    }
    if (isTableAt(lines, i)) {
      const body: string[] = []
      while (i < lines.length && (lines[i] ?? '').includes('|')) body.push(lines[i++] ?? '')
      blocks.push({ t: 'table', source: body.join('\n') })
      continue
    }
    if (ITEM.test(line)) {
      const [list, end] = parseList(lines, i)
      blocks.push(list)
      i = end
      continue
    }
    const body = [line.trimStart()]
    i++
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines, i)) body.push((lines[i++] ?? '').trimStart())
    blocks.push({ t: 'para', c: parseInline(body.join('\n')) })
  }
  return blocks
}

function parseList(lines: string[], start: number): [Block, number] {
  const items: Item[] = []
  const isOrdered = /\d/.test(ITEM.exec(lines[start] ?? '')?.[2] ?? '')
  let isLoose = false
  let i = start
  while (i < lines.length) {
    const m = ITEM.exec(lines[i] ?? '')
    if (!m || HR.test(lines[i] ?? '') || /\d/.test(m[2] ?? '') !== isOrdered) break
    const marker = m[2] ?? '-'
    const outer = (m[1] ?? '').length
    const inner = outer + marker.length + Math.min((m[3] ?? ' ').length, 4)
    const body = [m[4] ?? '']
    i++
    while (i < lines.length) {
      const line = lines[i] ?? ''
      const indent = line.length - line.trimStart().length
      if (isBlank(line)) {
        let j = i
        while (j < lines.length && isBlank(lines[j])) j++
        const after = lines[j] ?? ''
        const isInside = j < lines.length && after.length - after.trimStart().length >= Math.min(inner, outer + 2)
        if (!isInside) break
        body.push('')
        i = j
        continue
      }
      // Models often indent a child by two even under "1. ".
      if (indent >= Math.min(inner, outer + 2)) body.push(line.slice(Math.min(indent, inner)))
      else if (!startsBlock(lines, i) && !isBlank(lines[i - 1])) body.push(line.trimStart())
      else break
      i++
    }
    items.push({ marker, isOrdered, blocks: parseLines(body) })
    let j = i
    while (j < lines.length && isBlank(lines[j])) j++
    if (j > i && ITEM.test(lines[j] ?? '') && !HR.test(lines[j] ?? '')) {
      if (/\d/.test(ITEM.exec(lines[j] ?? '')?.[2] ?? '') !== isOrdered) break
      isLoose = true
      i = j
    }
  }
  return [{ t: 'list', isLoose, items }, i]
}
