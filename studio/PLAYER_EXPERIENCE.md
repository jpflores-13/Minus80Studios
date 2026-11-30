# Player experience standard

Set after playtesting in November 2026: "there's too much text for a video game."

## Text budget

| Where          | Limit                                                  |
| -------------- | ------------------------------------------------------ |
| Before a level | One line (about 12 words) and the goal                 |
| During play    | One prompt at a time, about 8 words                    |
| After a level  | Score plus one science sentence                        |
| Endings        | One idea and one picture per screen; detail in Learn more |

Shorter must never mean less accurate. Citations, caveats and screen-reader text stay.

## Tutorials

- Playable: see it, do it, get rewarded. A step ends only when the player does the thing.
- No timer and no way to fail while it runs. Only the core verbs.
- Plays by itself the first time, with an obvious SKIP (button, Backspace or Delete).
- Replayable from the menu as How to Play.
- Prompts name the control the player is using: touch, keys or gamepad.

## Phones and computers

- Everything works by touch, keyboard and mouse.
- Touch targets are at least 32 CSS px on a phone. Minimum text is 21 game px on phones.
- Effects scale down on phones and when the frame rate drops, and stop with reduced motion.

## The kit

`studio/kit/` holds the shared tutorial coach, key fix, effects and phone text rules. Each game has its
own copy in `src/ui/` (no imports between games). Edit the kit, then run `sh studio/kit/sync.sh`.
