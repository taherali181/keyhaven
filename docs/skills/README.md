# Skills kept in this repository

`.claude/` is git-ignored, so skills that live only there are invisible to review and to anyone else who clones this project. Anything worth keeping is therefore written here and installed from here.

**`frontend-system/`** — a reusable frontend craft system: intake questions, dials for density, motion and surface depth, the token contract, five aesthetic presets, an accessible control kit and a screenshot audit. It is deliberately project-agnostic; nothing in it names a file, a component or a package, so it applies to any site.

This directory is the source of truth. Install or update the live copy with:

```bash
mkdir -p ~/.claude/skills/frontend-system
cp -r docs/skills/frontend-system/. ~/.claude/skills/frontend-system/
diff -r docs/skills/frontend-system ~/.claude/skills/frontend-system && echo "in sync"
```

Installed under `~/.claude/skills/`, it loads in every project on this machine, including this one. Edit the copy here, then re-run the command above — not the other way round.
