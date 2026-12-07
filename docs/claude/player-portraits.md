## Player portraits (alan, 2026-10-12)

- Professional players show a photograph in Pinned Players (rail, list, profile header), Pro Builds (player filter
  options and trigger, game strip, game header, the chosen player's chip in every mode) and the Gen.G roster list,
  through one component, `components/PlayerAvatar.tsx` (`xs` 20 / `sm` 24 / `md` 36 / `lg` 48 / `xl` 104 px, the
  `--avatar-*` tokens; width and height fixed in markup, so nothing shifts while it loads). Without a checked photo it
  shows the player's initials: never a champion icon, never a generated image, never another player's photo.
- `data/player-portraits.json` (`PlayerPortraits` in `lib/schema.ts`) is the one library, keyed by Gol.gg player id:
  `provider`, name, team, `file` (`assets/players/<id>.webp`), the page it came from (`source`), `original` URL and
  width, the crop in original pixels and `checkedOn`. Two providers: `commons` (Wikimedia Commons files under a free
  license, CC BY / CC BY-SA / CC0 / public domain, with license, author and photo context; credit "Photo: author,
  license, via Wikimedia Commons") and `dpm.lol` (alan's decision, 2026-10-12: dpm.lol's pro profile photos,
  `https://dpm.lol/esport/players/<handle>.webp`, fetched on his Mac because dpm.lol challenges Claude's environments;
  dpm.lol states no reuse license, so the credit says "Photo via dpm.lol" and the Disclosure says none is claimed).
  dpm.lol's generic `nopicture.webp` is not a photo; a dpm.lol page for the handle on another team is not the player.
  Credits are in the library and the Pinned Players "Photo credits" Disclosure; the avatar has no tooltip (alan, 2026-10-13). No team logos here (the Finals hub is the one exception, below).
- A portrait is added by hand and only when the photo is the same person: `scripts/find-player-portraits.mjs`
  (separate from the match refresh, never run by it; a missing photo never fails an import) matches each recorded
  player to a Wikidata League of Legends player item by exact handle, reads the Commons license metadata and writes
  candidates to `reports/` (ignored by git) for review; a handle two players share (Effort) is left out.
  `scripts/build-player-portraits.mjs [--from dir]` crops and resizes each listed file to a 208px webp and regenerates
  `lib/player-portrait-images.ts` (static imports, so the files are hashed under the base path). Never commit an
  unlisted file. Runs on a GitHub runner or alan's Mac (Commons is unreachable from Claude's cloud environments).
- `tests/player-portraits.test.ts`: every entry names a recorded player id, license and source checks, files and image
  map agree and stay small, the fallback has no image, the rendered avatar has fixed size and a credit.
