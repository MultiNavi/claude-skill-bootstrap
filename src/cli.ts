#!/usr/bin/env node
/**
 * claude-skill — scaffold a new Claude Code skill.
 *
 * Usage:
 *   claude-skill new <slug> [--scope user|project] [--no-script]
 *   claude-skill --help
 */

import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { homedir } from "node:os";

const HELP = `claude-skill — scaffold a new Claude Code skill in 30 seconds.

USAGE
  claude-skill new <slug> [--scope user|project] [--no-script]
  claude-skill --help | -h
  claude-skill --version | -v

OPTIONS
  --scope       user     → ~/.claude/skills/<slug>/   (default)
                project  → ./.claude/skills/<slug>/
  --no-script   Skip generating the helper.sh stub.

EXAMPLES
  claude-skill new my-skill
  claude-skill new lint-prd --scope project --no-script

DOCS  https://github.com/MultiNavi/claude-skill-bootstrap
`;

function parseArgs(argv: string[]): {
  cmd: string | null;
  positional: string[];
  flags: Record<string, string | boolean>;
} {
  const flags: Record<string, string | boolean> = {};
  const positional: string[] = [];
  let cmd: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else if (a.startsWith("-")) {
      flags[a.slice(1)] = true;
    } else if (!cmd) {
      cmd = a;
    } else {
      positional.push(a);
    }
  }
  return { cmd, positional, flags };
}

function scaffold({
  slug,
  scope,
  withScript,
}: {
  slug: string;
  scope: "user" | "project";
  withScript: boolean;
}): number {
  const cleanSlug = slug.trim().replace(/[^a-zA-Z0-9_-]/g, "-");
  const base =
    scope === "user"
      ? join(homedir(), ".claude", "skills", cleanSlug)
      : join(process.cwd(), ".claude", "skills", cleanSlug);

  if (existsSync(base)) {
    console.error(`error: skill directory already exists: ${base}`);
    return 1;
  }

  mkdirSync(base, { recursive: true });

  const skillMd = `---
name: ${cleanSlug}
description: One-sentence description of what this skill does and when to use it.
trigger_keywords:
  - ${cleanSlug}
allowed_tools:
  - Read
  - Write
  - Bash
---

# ${cleanSlug}

## Purpose

Describe in 1-3 sentences what this skill is for, and when Claude should invoke
it. The "description" frontmatter field is what Claude reads for routing — keep
it sharp.

## When to use

- Trigger condition 1
- Trigger condition 2

## When NOT to use

- Anti-pattern 1 — defer to <other-skill>
- Anti-pattern 2 — out of scope

## Workflow

1. Step one
2. Step two
3. Step three

## Outputs

What does success look like? What artifact is produced?
`;

  writeFileSync(join(base, "SKILL.md"), skillMd, "utf-8");

  if (withScript) {
    const sh = `#!/usr/bin/env bash
# ${cleanSlug} — helper script invoked by SKILL.md
# Replace with real logic. The skill workflow can call this via:
#   bash ~/.claude/skills/${cleanSlug}/helper.sh "$@"

set -euo pipefail

echo "[${cleanSlug}] invoked with args: $@"
`;
    writeFileSync(join(base, "helper.sh"), sh, { mode: 0o755 });
  }

  console.log(`✓ skill scaffolded at ${base}`);
  console.log(`  files:`);
  console.log(`    - SKILL.md`);
  if (withScript) console.log(`    - helper.sh (executable)`);
  console.log(``);
  console.log(`  next steps:`);
  console.log(`    1. Edit SKILL.md → set the description and workflow`);
  console.log(`    2. Restart Claude Code (or /reload) to register the skill`);
  console.log(`    3. Invoke from Claude with /${cleanSlug} or trigger keywords`);
  return 0;
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const { cmd, positional, flags } = parseArgs(argv);

  if (flags.help || flags.h || cmd === "help" || (!cmd && argv.length === 0)) {
    console.log(HELP);
    return 0;
  }
  if (flags.version || flags.v) {
    console.log("0.1.0");
    return 0;
  }

  if (cmd === "new") {
    const slug = positional[0];
    if (!slug) {
      console.error("error: `claude-skill new` requires a <slug> argument.");
      return 2;
    }
    const scope = (flags.scope as string) === "project" ? "project" : "user";
    const withScript = !flags["no-script"];
    return scaffold({ slug, scope, withScript });
  }

  console.error(`error: unknown command "${cmd}"`);
  console.error(HELP);
  return 2;
}

main().then((code) => process.exit(code));
