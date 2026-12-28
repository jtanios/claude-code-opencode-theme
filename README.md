# OpenCode theme for Claude Code

![A Claude Code conversation in the OpenCode theme: prompts in dark panels with a blue bar, a reply with colored markdown and code, and the gray spinner](docs/screenshot.png)

Brings the look of [OpenCode](https://github.com/sst/opencode)'s default dark theme to the Claude Code terminal interface. It has two parts:

- **A color theme** (`themes/opencode.json`) for the interface: accents, borders, diffs, and message backgrounds.
- **A mod** (`hooks/`) for what a theme file can't do on its own:
  - markdown and code blocks in Claude's replies, in OpenCode's colors
  - your prompts as a dark panel with a blue bar on the left
  - OpenCode's gray braille spinner

The mod only changes these while the OpenCode theme is active. Other themes are left alone.

## Install

At the prompt of a terminal session:

```
/plugin install opencode-markdown --marketplace jtanios/claude-code-opencode-theme
```

Answer `y` to add the marketplace, then choose a scope. Or, from a shell:

```
claude plugin install opencode-markdown --marketplace jtanios/claude-code-opencode-theme
```

Restart Claude Code, then run `/theme` and pick **OpenCode**.

For the closest match, set your terminal's background to `#0a0a0a`. Claude Code doesn't control the window background.

## Limits

- Dark only, and only in the terminal.
- Tables keep Claude Code's own drawing.
- Code blocks use a small built-in highlighter, so some words may be colored differently than in OpenCode.
- File edits and tool output keep Claude Code's syntax colors.
- The spinner line doesn't show elapsed time or token counts.
- The input box keeps Claude Code's shape, because mods can't redraw it. The theme only colors its lines.
- Clicking a file path in a reply to open it may not work.

## Development

```
claude --plugin-dir .
claude plugin validate .
claude plugin test .
```

## Credits

The palette comes from OpenCode's [`opencode.json`](https://github.com/sst/opencode/blob/HEAD/packages/tui/src/theme/assets/opencode.json) theme, which is MIT licensed. This project isn't affiliated with OpenCode or Anthropic.

## License

[MIT](LICENSE)
