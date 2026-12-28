import type { ClientModule } from 'claude-code'

// OpenCode's frames and timing: packages/tui/src/component/spinner-frames.ts
const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

const Spinner: ClientModule<{ label: string; color: string }, number> = ({ label, color }, surface) => {
  const { Text } = surface.elements
  if (surface.state === undefined) {
    let frame = 0
    surface.setState(0)
    surface.every(80, () => {
      if (!surface.isMotionReduced) surface.setState(++frame % FRAMES.length)
    })
  }
  const glyph = surface.isMotionReduced ? '⋯' : FRAMES[surface.state ?? 0]
  return <Text color={color} wrap="truncate-end">{`${glyph} ${label}`}</Text>
}

export default Spinner
