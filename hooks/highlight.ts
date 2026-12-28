import { C } from './palette'

export type Token = { text: string; color: string; backgroundColor?: string }

const KEYWORDS = new Set(
  (
    'abstract and as assert async await break case catch class const continue def default defer del delete do done ' +
    'elif else end enum esac except export extends extern fi final finally for from func function global go if impl ' +
    'implements import in instanceof interface is lambda let local loop match mod module move mut namespace new nonlocal ' +
    'not or package pass private protected pub public raise readonly ref require rescue return select self static struct ' +
    'super switch then this throw trait try type typeof union unless unsafe until use using var void when where while with yield'
  ).split(' '),
)
const SQL = new Set(
  (
    'select from where and or not in is join left right inner outer full on group by order having limit offset insert into ' +
    'values update set delete create table alter drop index view primary key foreign references distinct as case when then ' +
    'else end union all exists between like asc desc with returning'
  ).split(' '),
)
// Words that are everyday names elsewhere.
const FN = new Set(['rust', 'rs', 'zig', 'elixir', 'ex', 'exs', 'php', 'gleam'])
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'nil', 'None', 'True', 'False', 'NaN'])

const HASH = new Set(
  'py python sh bash zsh shell console fish rb ruby yaml yml toml ini conf r perl pl make makefile dockerfile docker elixir ex exs nix tf hcl graphql'.split(' '),
)
const DASH = new Set(['sql', 'postgres', 'postgresql', 'mysql', 'sqlite', 'lua', 'haskell', 'hs'])
const MARKUP = new Set(['html', 'xml', 'svg', 'vue', 'svelte'])
const PLAIN = new Set(['', 'text', 'txt', 'plain', 'plaintext', 'output', 'log', 'md', 'markdown'])
const KEYED = new Set(['json', 'jsonc', 'json5', 'yaml', 'yml', 'toml', 'ini'])

const STRING = /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/.source
const REST = `(${STRING})|(\\b(?:0x[\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?)\\b)|([A-Za-z_][\\w]*)|([-+*/%=<>!&|^~?]+)`

const COMMENTS = {
  slash: '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/',
  hash: '(?<![^\\s])#[^\\n]*',
  dash: '--[^\\n]*',
  markup: '<!--[\\s\\S]*?-->',
}

export function highlight(source: string, info: string): Token[] {
  // A fence may carry attributes: `rust,no_run`, `ts{1,3}`.
  const language = info.toLowerCase().split(/[,{\s]/)[0] ?? ''
  const code = source.replace(/\t/g, '    ')
  if (language === 'diff' || language === 'patch') return diff(code)
  if (PLAIN.has(language) || code.length > 20000) return [{ text: code, color: C.text }]

  const comment = HASH.has(language)
    ? COMMENTS.hash
    : DASH.has(language)
      ? COMMENTS.dash
      : MARKUP.has(language)
        ? COMMENTS.markup
        : COMMENTS.slash
  const isSql = DASH.has(language) && language !== 'lua' && !language.startsWith('h')
  const isKeyed = KEYED.has(language)
  const out: Token[] = []
  const push = (text: string, color: string) => {
    if (text === '') return
    const last = out[out.length - 1]
    if (last !== undefined && last.color === color) last.text += text
    else out.push({ text, color })
  }

  let at = 0
  for (const m of code.matchAll(new RegExp(`(${comment})|${REST}`, 'g'))) {
    push(code.slice(at, m.index), C.text)
    at = m.index + m[0].length
    const isKey = isKeyed && /^\s*[:=]/.test(code.slice(at, at + 8))
    const word = m[4]
    if (m[1] !== undefined) push(m[0], C.comment)
    else if (isKey && (m[2] !== undefined || word !== undefined)) push(m[0], C.variable)
    else if (m[2] !== undefined) push(m[0], C.string)
    else if (m[3] !== undefined) push(m[0], C.number)
    else if (word === 'fn' && FN.has(language)) push(word, C.keyword)
    else if (word !== undefined) push(word, wordColor(word, code, m.index, at, isSql, isKeyed))
    else push(m[0], C.operator)
  }
  push(code.slice(at), C.text)
  return out
}

function wordColor(word: string, code: string, start: number, end: number, isSql: boolean, isKeyed: boolean): string {
  if (LITERALS.has(word)) return C.number
  if (isKeyed) return C.text
  if (isSql ? SQL.has(word.toLowerCase()) : KEYWORDS.has(word) && code[start - 1] !== '.') return C.keyword
  if (code[end] === '(') return C.func
  if (/^[A-Z]/.test(word)) return C.type
  return C.text
}

function diff(code: string): Token[] {
  const lines = code.split('\n')
  return lines.map((line, i) => {
    const text = i < lines.length - 1 ? `${line}\n` : line
    if (/^(@@|diff |index |---|\+\+\+)/.test(line)) return { text, color: C.hunk }
    if (line.startsWith('+')) return { text, color: C.added, backgroundColor: C.addedBg }
    if (line.startsWith('-')) return { text, color: C.removed, backgroundColor: C.removedBg }
    return { text, color: C.text }
  })
}
