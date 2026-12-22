export const CREDITS_TEXT = `ASHEN CROWN

Created and directed by
  ryandaaa

Made with AI
  Story planning, design docs, coordination and review
    Claude Opus 5.5 in Claude Code (Anthropic)
  Pixel art generators, art wiring and visual fixes
    Claude Sonnet 5.5 in Kiro CLI
  Gameplay systems, tests and level building
    Gemini Helium in Agy CLI
  First prototype, chapters 1 and 2
    GPT-6.3 Astra and GPT-6 Luna in Codex (OpenAI)
  Campaign continuation and verification
    ChatGPT Dot (OpenAI)

Audio in this build
  Synthesized soundtrack and sound effects

Optional recordings (not included in release packages)
  Music made with Suno (suno.com)
  Sound effects made with ElevenLabs (elevenlabs.io)

Fonts
  Onest and Pixelify Sans, SIL Open Font License

Built with Vite and the HTML canvas`

export function parseCredits(text = CREDITS_TEXT) {
  const blocks = text.trim().split(/\n\s*\n/)
  return blocks.map((block, index) => {
    const lines = block.split('\n').map((raw) => {
      const indent = raw.match(/^ */)[0].length
      return {
        text: raw.trim(),
        level: indent >= 4 ? 'detail' : indent >= 2 ? 'item' : 'heading',
      }
    })
    return {
      isTitle: index === 0 && lines.length === 1,
      lines,
    }
  })
}
