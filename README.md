# lanterndeep-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/RulzNBT/lanterndeep-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/RulzNBT/lanterndeep-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lanterndeep is a maze game about carrying a lantern through dark stone
labyrinths to a glowing teal exit gate before the oil runs out. Six levels
grow larger and darker; locked doors and keys reroute you, patrolling wisps
steal your time and oil, chalk marks your dead ends, and a parchment map
fills in as you explore. From the second descent, paired magenta rune
portals fold the dark between distant corridors, and three gold sunken
relics hide in each level's dead ends — bonus oil and a better run rank
for the player who explores. After every gate but the last, the bearer
chooses one of three permanent lantern upgrades — Bright Lens (wider
light), Deep Reservoir (slower oil burn), or Swift Compass (faster feet,
extra compass pulses) — and choices stack, so each run builds its own
lantern for the descents below. Pure canvas and WebAudio, no libraries, no network.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome. Move with WASD or the
arrow keys (or hold the mouse toward where you want to walk), drop chalk
with Space, pulse the compass with C, mute with M. Between levels,
choose a lantern upgrade with 1/2/3, the arrow keys plus Enter, or a click.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zsnzpr8m&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
