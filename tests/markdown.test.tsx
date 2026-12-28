import { expect, test } from 'claude-code/testing'

import { highlight } from '../hooks/highlight'
import { parseBlocks, parseInline } from '../hooks/markdown'

const SAMPLE = [
  '# Title', '', 'A **bold** and *soft* `code` [docs](https://example.com) and snake_case_name.', '',
  '- one', '  - nested', '- two', '', '1. first', '2. second', '', '> quoted', '', '---', '',
  '| a | b |', '| - | - |', '| 1 | 2 |', '', '```ts', 'const x = "hi" // note', '```',
].join('\n')

const site = (text: string) =>
  ({ plugin: 'opencode-markdown', surface: 'terminal', component: 'AssistantMessage', requestId: 'm', props: { text, isFirstOfReply: true } }) as const

const theme = (value: string) => () => ({ value: [{ key: 'theme', label: 'Theme', kind: 'choice', value, provider: { plugin: 'engine', tier: 'core' }, isLocked: false }] })

test('draws every kind of block in OpenCode colors', async ($, on) => {
  on('config.list', theme('custom:opencode') as never)
  const ui = await $.ui.mount(site(SAMPLE))
  const color = async (text: RegExp) => ((await ui.find({ type: 'Text', text }))?.props as { color?: string } | undefined)?.color
  expect(await color(/^Title$/)).toBe('#9d7cd8')
  expect(await color(/^bold$/)).toBe('#f5a742')
  expect(await color(/^soft$/)).toBe('#e5c07b')
  expect(await color(/^code$/)).toBe('#7fd88f')
  expect(await color(/^docs$/)).toBe('#56b6c2')
  expect(await color(/^quoted$/)).toBe('#e5c07b')
  expect(await color(/^const$/)).toBe('#9d7cd8')
  expect(await color(/^"hi"$/)).toBe('#7fd88f')
  await ui.unmount()
})

test('leaves other themes to the engine', async ($, on) => {
  on('config.list', theme('dark') as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount(site(SAMPLE))
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})

test('parses the awkward cases', () => {
  expect(parseInline('snake_case_name 2 * 3 * 4')).toEqual(['snake_case_name 2 * 3 * 4'])
  expect(parseInline('***x***')).toEqual([{ t: 'strong', c: [{ t: 'em', c: ['x'] }] }])
  expect(parseBlocks('```sh\necho hi').length).toBe(1)
  const list = parseBlocks('1. a\n\n   more\n\n2. b\n\nafter')
  expect(list.map(b => b.t)).toEqual(['list', 'para'])
  const fn = (language: string) => highlight('fn x', language)[0]?.color
  for (const language of ['rust', 'rust,no_run', 'Rust', 'elixir', 'php']) expect(fn(language)).toBe('#9d7cd8')
  expect(fn('ts')).toBe('#eeeeee')
  const src = 'def f(x):\n\treturn "a" # b'
  expect(highlight(src, 'py').map(k => k.text).join('')).toBe(src.replace('\t', '    '))
})

test('draws the spinner through its own module', async ($, on) => {
  on('config.list', theme('custom:opencode') as never)
  const ui = await $.ui.mount({
    plugin: 'opencode-markdown',
    surface: 'terminal',
    component: 'Spinner',
    requestId: 's',
    props: { word: 'Fermenting', message: null, suffix: '…', mode: 'thinking' },
  })
  const client = await ui.find({ type: 'Client' })
  expect((client?.props as { props?: unknown } | undefined)?.props).toEqual({ label: 'Fermenting…', color: '#808080' })
  await ui.unmount()
})

test('draws typed prompts as a panel and leaves other rows alone', async ($, on) => {
  on('config.list', theme('custom:opencode') as never)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const row = (kind: string) =>
    ({
      plugin: 'opencode-markdown',
      surface: 'terminal',
      component: 'UserMessage',
      requestId: kind,
      props: { text: 'which one?', origin: { kind }, isExpanded: false },
    }) as never
  const mine = await $.ui.mount(row('composer'))
  expect(await mine.find({ type: 'Text', text: /^which one\?$/ })).toBeDefined()
  expect(((await mine.find({ type: 'Text', text: /┃/ }))?.props as { color?: string } | undefined)?.color).toBe('#5c9cf5')
  await mine.unmount()
  const other = await $.ui.mount(row('task-notification'))
  expect(await other.find({ type: 'Text', text: /engine/ })).toBeDefined()
  await other.unmount()
})
