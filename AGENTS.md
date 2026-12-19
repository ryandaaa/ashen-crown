## Shared project memory

Start in the project root. Read [PROGRESS.md](PROGRESS.md) for the current handoff, [DECISIONS.md](DECISIONS.md) for owner choices and [GAME_DESIGN.md](GAME_DESIGN.md) for gameplay, story continuity and clearly marked drafts. [README.md](README.md) covers setup and controls. These local files are shared across tools using this workspace. Chat history and CLI session state are separate.

Before work, reconcile this memory with the latest owner request and the relevant source files. Owner instructions govern direction. Running code and tests establish what ships. Keep ideas separate from approved decisions. If a worker cannot read the project, pass the relevant excerpts in its brief.

At handoff, the coordinating agent refreshes PROGRESS.md with the date, completed work, checks actually run, open issues and next actionable step. Update DECISIONS.md only for owner decisions or changes of direction. Update GAME_DESIGN.md when mechanics, story or proposals change. Keep one current summary and replace stale claims. Never paste private chats, secrets, CLI session IDs or player saves here.

## Headless Kiro CLI

When invoking Kiro headlessly, use Claude Haiku 5.5 with high effort unless the user specifies otherwise. Keep one session per independent task. Run all calls for that task from the same project directory.

1. Start a new task once with `kiro-cli chat --no-interactive --model claude-haiku-5.5 --effort high "<initial prompt>"`.
2. Run `kiro-cli chat --list-sessions --format json` and record the matching local `sessionId` for the task. Check the working directory, title, and timestamp to avoid mixing up concurrent sessions.
3. For every follow-up on that task, run `kiro-cli chat --no-interactive --resume-id "<sessionId>" --model claude-haiku-5.5 --effort high "<follow-up prompt>"`. Send only the new instructions and relevant changes.

Avoid bare `--resume` because it selects the most recent session in the directory. If the ID is lost, check the session list again before starting over. Keep runtime session IDs out of tracked files.

## Development roles

- Prioritize headless CLIs for implementation, testing, and review to conserve the owner's ChatGPT usage. Keep Codex focused on direction, integration, and short verification. Avoid ChatGPT subagents including Astra unless explicitly requested again.
- Use Kiro CLI as the main programmer with the session rules above. For additional headless capacity, prefer Agy with Gemini 4 Neon when available, or OpenCode.
- Delegate assets and visual art to Claude Code headless using `claude -p --model sonnet --effort high`. Provide the full owner taste rules before visual work. Keep follow-ups in the same task session.

## Creative work across agents

Every creative brief to Kiro, Claude Code, Agy, OpenCode or another agent must explicitly require the antialgorithm skill. Read and apply `~/.gemini/config/skills/antialgorithm/SKILL.md` before choosing story beats, dialogue, names, mechanics, visual design or assets. For visual work also read its sibling `visuals.md` and the owner's full `~/.taste/TASTE.md`. When a headless worker cannot read those files, supply the contents in its prompt. Respect the owner's approved choices, English game copy and existing pixel art. Apply the skill to open creative decisions only.
