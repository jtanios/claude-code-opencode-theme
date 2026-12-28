import type { Elements, EngineInterface, Register } from 'claude-code'

import { highlight } from './highlight'
import { parseBlocks } from './markdown'
import type { Block, Inline } from './markdown'
import { C } from './palette'

type Table = Elements['terminal']

async function isActive($: EngineInterface): Promise<boolean> {
  const row = (await $.config.list()).find(r => r.key === 'theme')
  return /opencode/i.test(String(row?.value ?? ''))
}

function drawInline(t: Table, parts: Inline[], color: string) {
  const { Text, Link } = t
  return parts.map(p => {
    if (typeof p === 'string') return <Text color={color}>{p}</Text>
    switch (p.t) {
      case 'code':
        return <Text color={C.code}>{p.s}</Text>
      case 'strong':
        return <Text color={C.strong} weight="bold">{drawInline(t, p.c, C.strong)}</Text>
      case 'em':
        return <Text color={C.emph} italic>{drawInline(t, p.c, C.emph)}</Text>
      case 'del':
        return <Text color={C.muted} strikethrough>{drawInline(t, p.c, C.muted)}</Text>
      case 'link': {
        const label = <Text color={C.linkText} underline>{drawInline(t, p.c, C.linkText)}</Text>
        return /^(https?|file|mailto):/i.test(p.href) ? <Link href={p.href}>{label}</Link> : label
      }
    }
  })
}

function drawCode(t: Table, source: string, language: string) {
  const { Text } = t
  return (
    <Text color={C.text}>
      {highlight(source, language).map(k =>
        k.backgroundColor === undefined ? (
          <Text color={k.color}>{k.text}</Text>
        ) : (
          <Text color={k.color} backgroundColor={k.backgroundColor}>{k.text}</Text>
        ),
      )}
    </Text>
  )
}

// A left edge as tall as its parent: the Box clips the spare rows.
function drawBar(t: Table, glyph: string, color: string, rows: number) {
  const { Box, Text } = t
  return (
    <Box position="absolute" top={0} bottom={0} left={0} width={1} overflow="hidden">
      <Text color={color}>{Array(rows).fill(glyph).join('\n')}</Text>
    </Box>
  )
}

function drawBlock(t: Table, b: Block, color: string, columns: number) {
  const { Box, Text, Markdown } = t
  switch (b.t) {
    case 'para':
      return <Text color={color}>{drawInline(t, b.c, color)}</Text>
    case 'heading':
      return <Text color={C.heading} weight="bold">{drawInline(t, b.c, C.heading)}</Text>
    case 'code':
      return drawCode(t, b.source, b.language)
    case 'hr':
      return <Text color={C.muted}>{'─'.repeat(Math.max(3, columns))}</Text>
    case 'table':
      return <Markdown text={b.source} />
    case 'quote':
      return (
        <Box flexDirection="column" gap={1} paddingLeft={2} position="relative">
          {drawBar(t, '▎', C.muted, 200)}
          {b.blocks.map(x => drawBlock(t, x, C.quote, columns - 2))}
        </Box>
      )
    case 'list':
      return (
        <Box flexDirection="column" gap={b.isLoose ? 1 : 0}>
          {b.items.map(item => (
            <Box flexDirection="row">
              <Box flexShrink={0}>
                <Text color={item.isOrdered ? C.listNumber : C.listItem}>{item.isOrdered ? `${item.marker} ` : '• '}</Text>
              </Box>
              <Box flexDirection="column" flexGrow={1} flexShrink={1}>
                {item.blocks.map(x => drawBlock(t, x, color, columns - 3))}
              </Box>
            </Box>
          ))}
        </Box>
      )
  }
}

export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await isActive($))) return next(e)
    const t = $.ui.resolve(e)
    const { Box, Text } = t
    const columns = Math.max(10, (e.viewport?.columns ?? 80) - 4)
    return (
      <Box flexDirection="row" marginTop={1}>
        <Box width={2} flexShrink={0}>
          <Text color={C.text}>{e.props.isFirstOfReply ? '⏺' : ' '}</Text>
        </Box>
        <Box flexDirection="column" gap={1} flexGrow={1} flexShrink={1}>
          {parseBlocks(e.props.text).map(b => drawBlock(t, b, C.text, columns))}
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.origin.kind !== 'composer' || !(await isActive($))) return next(e)
    const t = $.ui.resolve(e)
    const { Box, Text } = t
    const text = e.props.text.replace(/\t/g, '    ').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '')
    const columns = Math.max(10, (e.viewport?.columns ?? 80) - 6)
    const rows = text.split('\n').reduce((n, line) => n + 1 + Math.ceil((line.length * 2) / columns), 2)
    return (
      <Box position="relative" width="100%" marginTop={1} backgroundColor={C.panel} paddingY={1} paddingLeft={3} paddingRight={2}>
        {drawBar(t, '┃', C.user, Math.min(rows, 5000))}
        <Text color={C.text}>{text}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'CodeBlock' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !e.props.isClosed || !(await isActive($))) return next(e)
    return drawCode($.ui.resolve(e), e.props.source, e.props.language)
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || !(await isActive($))) return next(e)
    const { Box, Client } = $.ui.resolve(e)
    const label = `${e.props.message ?? e.props.word}${e.props.suffix}`
    return (
      <Box marginTop={1}>
        <Client key="spinner" module="./spinner.tsx" props={{ label, color: C.muted }} />
      </Box>
    )
  })

  on('config.set', { key: 'theme' }, async ($, e, next) => {
    const result = await next(e)
    await $.ui.invalidate('ui.render')
    return result
  })
}
