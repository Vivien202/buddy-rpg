# buddy-rpg 🐾

**Watch your Claude Code buddy level up as you code.**

Your `/buddy` pet is cute but static — it never changes. buddy-rpg fixes that. It tracks your coding sessions and turns them into XP, stats growth, and level ups for your terminal companion.

## Quick start

```bash
npx buddy-rpg
```

That's it. Follow the prompts to paste your `/buddy card` output, and you're done.

## How it works

1. **One-time setup**: Paste your `/buddy card` output — buddy-rpg auto-detects your pet's species, rarity, name, and stats
2. **Auto-tracking**: Hooks install into Claude Code and silently record your activity
3. **Your buddy grows**: XP accumulates, stats increase, levels unlock

```bash
buddy-rpg            # Show card (or init on first run)
buddy-rpg status     # Pet card with stats
buddy-rpg history    # Growth log
buddy-rpg reset      # Start over
```

## What earns XP?

| Action | XP | Stat boost |
|--------|-----|-----------|
| Edit/Write code | +5 | DEBUGGING +1 |
| Run commands | +3 | WISDOM +1 |
| Read/search code | +2 | WISDOM +1 |
| Tool failure | +2 | PATIENCE +1 |
| Debug breakthrough (succeed after 3+ failures) | +25 | DEBUG +3, PATIENCE +2 |
| 30min+ session | +20 | PATIENCE +3 |
| 60min+ session | +50 | PATIENCE +5 |
| 3+ sessions/day | +10 | CHAOS +2 |
| Daily streak | ×multiplier | All stats |

## Levels

| Level | XP needed | Min days | Stat cap |
|-------|-----------|----------|----------|
| Hatchling | 0 | 0 | 40 |
| Juvenile | 500 | 3 | 55 |
| Adult | 5,000 | 14 | 75 |
| Elder | 50,000 | 45 | 90 |
| Mythic | 200,000 | 90 | 99 |

Leveling uses a **hybrid system**: you need both enough XP *and* enough active days. Heavy usage accelerates XP, but you can't rush past the minimum day gates. If your XP is ready but days aren't, you'll see a countdown.

## Requirements

- Node.js 18+
- Claude Code with a Pro/Max subscription
- A hatched buddy (`/buddy` in Claude Code)

## Data

Everything stays local in `~/.buddy-rpg.json`. Nothing is uploaded, no network requests, zero dependencies.

## License

MIT
