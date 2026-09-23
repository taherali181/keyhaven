# Skills kept in this repository

`.claude/` is git-ignored, so skills that live only there are invisible to review and to anyone else who clones this project. Anything worth keeping is therefore written here and installed from here.

**`frontend-system/`** — a reusable frontend craft system: intake questions, dials for density, motion and surface depth, the token contract, five aesthetic presets, an accessible control kit and a screenshot audit. It is deliberately project-agnostic; nothing in it names a file, a component or a package, so it applies to any site.

## Upstream is GitHub

It is published at **https://github.com/taherali181/frontend-system** (MIT), which is now the source of truth. The copy here is a vendored snapshot so the skill travels with this repository and can be reviewed alongside it.

Edit upstream, then pull the change down and reinstall the live copy:

```bash
git -C ~/frontend-system pull                                   # or clone it if this machine hasn't got it
cp ~/frontend-system/SKILL.md docs/skills/frontend-system/
cp ~/frontend-system/references/*.md docs/skills/frontend-system/references/
cp -r docs/skills/frontend-system/. ~/.claude/skills/frontend-system/
diff -r docs/skills/frontend-system ~/.claude/skills/frontend-system && echo "in sync"
```

The published repo also carries a worked example and the audit checks; those stay upstream rather than being vendored here, because they are for people reading the repo, not for this project.

Installed under `~/.claude/skills/`, the skill loads in every project on this machine, including this one.
