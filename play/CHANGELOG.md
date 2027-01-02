# Guitarcadia Companion App: Changelog

Companion to "Guitarcadia Companion App - Design Document".

## How this works
- The Design Document is where new ideas and chapters are planned.
- Tweaks made while building and playtesting are recorded here, newest version at the top.
- If this changelog and the Design Document disagree, the newest changelog entry wins, until the Design Document is updated to match.
- Once a change is written into the Design Document, tick it off under "Merged into Design Doc" so old and new info don't get mixed up.
- Each version lists its open items. Carry over any that are still open into the next version.

Live prototype: https://nick-knightshade.github.io/guitarcadia/play/

---

## V1.1 (30 Dec 2026): playable prototype and first tweaks
Based on Design Document V1.0.
Merged into Design Doc: [ ] not yet

### Title Screen
- Added "Continue" for returning players, plus a "Start a new character" option.
- Added a portrait warning: "Turn your device sideways to play Guitarcadia."

### Create a Character
- Added a Handedness choice: Right or Left. Left-handed mirrors the whole character, so the headstock is on the left.
- Added a name field: "Your Guitarcadian's name" (max 16 characters).
- Added a "Surprise me" button that randomises the look and keeps the chosen handedness.
- Hair style picker shows a small preview of the character wearing each style.
- The floor shadow sits under the feet, not under the middle of body plus guitar.
- Palettes avoid pure white and pure black, as specified.

### Avatar Art
- The forearm and hand are drawn over the guitar body, using the PSD layer mask.
- Pupils look in the direction the character faces.

### Cutscene
- Added a Skip button.

### Docks of Beginner's Isle
- The player starts asleep on the docks, with a "Zzz" and the Sailor's boat moored.
- The Sailor NPC has no guitar. His arms still use the guitar-holding pose, so a relaxed arms-down layer is needed.
- After his last line the Sailor walks off, and the boat sails away.
- A hint appears: "Tap anywhere to walk. Tap yourself to rock out! Find the Island Master by the Club House."

### Player Controls
- The character no longer flips left or right when walking.
- Walking now has a bounce on every step, a side-to-side sway, a lean toward the walking direction and a small squash on landing.
- Idle breathing and tap-yourself-to-rock-out (strum sound plus music notes) work as specified.
- Tapping a place walks the character there, then shows a description.

### First Landing Village
- The Island Master NPC stands by the Club House with placeholder welcome dialogue: "Your first training quest is being prepared."
- Placeholder descriptions, with "Coming soon" where relevant:
  - Club House: "Speak to me first!"
  - Island Stage
  - Campfire
  - Training Dummy
  - Village Gate: locked until the Island Master says you're ready
  - Docks: "The Sailor's boat is long gone."

### Menu (new)
- **Character:** portrait, name, home (Beginner's Isle), handedness, total level, what you're wearing, and a "Change my look" button that reopens the creator. It links to the Skill Book and Inventory.
- **Skill Book:** the 10 skills (Chords, Arpeggios, Scales, Lead, Theory, Songs, Singing, Technique, Songwriting, Production).
  - Each skill shows its level, an XP bar and "XP to next level".
  - Everyone starts at level 1.
  - XP needed rises each level: 100, then 150, then 200, and so on, up to a max of level 60.
  - Skills will earn XP from activities, which arrive with the training quests.
- **Inventory:** a 16-slot grid showing owned items.
  - Everyone starts with the Guitarcadia Tee, Jeans, Sneakers and the Scratched Beginner Guitar.
  - Equipped items get a gold highlighted frame with an "E" in the bottom-right corner.
  - Swapping gear comes once new items exist.
- **Sound** on or off, and **Restart the story**, which keeps your character.

### Saving
- Progress saves in the browser: character, name, story progress and position. Accounts and logins will be connected later.

### Open items for the next version
- [ ] Island Master's real dialogue and the first training quest.
- [ ] What each village location does: Club House, Stage, Campfire, Training Dummy, Gate.
- [ ] Which activities award XP, and how much.
- [ ] Relaxed arms-down pose for NPCs without guitars.
- [ ] Body-part rig for animation (future idea from V1.0).
