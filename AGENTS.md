## Shared project memory

Start in the project root. Read [PROGRESS.md](PROGRESS.md) for the current handoff, [DECISIONS.md](DECISIONS.md) for owner choices and [GAME_DESIGN.md](GAME_DESIGN.md) for gameplay, story continuity and clearly marked drafts. [README.md](README.md) covers setup and controls. These local files are shared across tools using this workspace. Chat history and CLI session state are separate.

Before work, reconcile this memory with the latest owner request and the relevant source files. Owner instructions govern direction. Running code and tests establish what ships. Keep ideas separate from approved decisions. If a worker cannot read the project, pass the relevant excerpts in its brief.

At handoff, the coordinating agent refreshes PROGRESS.md with the date, completed work, checks actually run, open issues and next actionable step. Update DECISIONS.md only for owner decisions or changes of direction. Update GAME_DESIGN.md when mechanics, story or proposals change. Keep one current summary and replace stale claims. Never paste private chats, secrets, CLI session IDs or player saves here.

## Headless Kiro CLI

When invoking Kiro headlessly, use Claude Sonnet 5.5 with high effort unless the user specifies otherwise. Keep one session per independent task. Run all calls for that task from the same project directory. Add `--trust-all-tools` when the task must edit files or run commands.

1. Start a new task once with `kiro-cli chat --no-interactive --trust-all-tools --model claude-sonnet-5.5 --effort high "<initial prompt>"`.
2. Run `kiro-cli chat --list-sessions --format json` and record the matching local `sessionId` for the task. Check the working directory, title, and timestamp to avoid mixing up concurrent sessions.
3. For every follow-up on that task, run `kiro-cli chat --no-interactive --trust-all-tools --resume-id "<sessionId>" --model claude-sonnet-5.5 --effort high "<follow-up prompt>"`. Send only the new instructions and relevant changes.

Avoid bare `--resume` because it selects the most recent session in the directory. If the ID is lost, check the session list again before starting over. Keep runtime session IDs out of tracked files.

## Headless Agy CLI

When invoking Agy headlessly, use Gemini Helium with high effort (`gemini-helium-high`) unless the user specifies otherwise. Keep one conversation per independent task and run it from the project directory.

1. Start a task with `agy -p "<initial prompt>" --model gemini-helium-high --dangerously-skip-permissions --output-format json` and record `conversation_id` from the JSON result.
2. For every follow-up, run `agy -p "<follow-up prompt>" --conversation "<conversation_id>" --model gemini-helium-high --dangerously-skip-permissions --output-format json`.

Avoid `--continue` because it selects the most recent conversation. Keep conversation IDs out of tracked files.

## Development roles

Owner direction from 19 December 2026 replaces the earlier split:

- **Kiro CLI with Claude Sonnet 5.5 high** handles assets and work that needs judgment: pixel art and its generator scripts, visual fixes checked on screen, boss and encounter design details, tricky systems, and reviews.
- **Agy CLI with Gemini Helium high** is the workhorse: implementing specified systems from the docs, wiring data, tests, repetitive edits, and builds.
- The coordinating agent writes the briefs, keeps workers on separate files when they run at the same time, verifies results with tests and screenshots, and updates the shared memory. Avoid ChatGPT subagents including Astra unless the owner asks again.
- Workers do not edit `DECISIONS.md`, `docs/WEST_GATE_NIGHT.md` or the dialogue in `docs/CHAPTER_3.md`. Story and wording changes go through the owner.

## Creative work across agents

Every creative brief to Kiro, Agy, Claude Code, OpenCode or another agent must explicitly require the antialgorithm skill. Read and apply `~/.gemini/config/skills/antialgorithm/SKILL.md` before choosing story beats, dialogue, names, mechanics, visual design or assets. For visual work also read its sibling `visuals.md` and the owner's full `~/.taste/TASTE.md`. When a headless worker cannot read those files, supply the contents in its prompt. Respect the owner's approved choices, English game copy and existing pixel art. Apply the skill to open creative decisions only.
