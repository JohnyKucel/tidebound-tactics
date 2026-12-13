# Tidebound Tactics

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/JohnyKucel/tidebound-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/JohnyKucel/tidebound-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Hold the lantern causeway. The stone road across the night sea is lit by
lantern shrines, and the tide keeps sending things up it: drowned husks,
brine spitters, reef skitters, a ballast brute, fog wraiths — and at the
far end, the Bellkeeper, ringing a bell that should stay drowned.

You command five keepers over three missions. **Bram** the Warden holds
the road and guards his neighbours, **Sella** the Archer shoots at range
2–3 and pins what she hits, **Ivo** the Tidecaller splashes clustered
foes, **Maren** the Lantern Keeper mends the wounded, and **Pip** the
Scout runs six tiles and strikes twice. Every keeper has an ability on a
cooldown; every strike shows its forecast — damage, hit %, crit % and
the counterattack — before you commit.

Terrain is the plan: reedbeds give cover, high ground adds damage,
water and reef rock block the road, and lantern shrines heal whoever
stands in their light. Flanking, guarding, splash and pinning combine;
the enemy AI hunts your healer, prefers cover and high ground, and the
Bellkeeper rings splash damage into anyone standing together.

Everything is drawn and sounded in code: a moonlit causeway, bobbing
keepers with class silhouettes, damage numbers, projectiles, and
synthesized WebAudio sea-wind, splashes, heal chimes and the drowned
bell. No external assets, no network, no build step.

## Controls

- **Click a keeper** — select; **blue tiles** move, **red tiles** are attack range
- **Click a framed enemy** — attack (hover first to read the forecast)
- **Click a hurt ally** as Maren — heal instead of attacking
- **Q** — ability (Shield Slam, Pinning Shot, Tide Surge, Radiance, Twin Knives)
- **Space** — wait · **E** — end turn · **Tab** — next keeper
- **Arrows / WASD + Enter** — keyboard cursor and confirm
- **Esc / right-click** — undo move · **H** — help · **P** — pause · **M** — mute · **R** — restart

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open
`game/index.html` in a desktop browser. Screenshot scenes are staged
deterministically with `?shot=cover|splash|boss|victory&seed=1`.

Entered in the make.fun bounty
[best-turn-based-tactics-game-20261213-1600](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
