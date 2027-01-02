# The Golden Path: a 3D Dune timeline

An interactive 3D timeline of **Frank Herbert's six Dune novels**, from the Zensunni schism (1381 BG) to the
no-ship's escape at the end of *Chapterhouse: Dune*. Every date says where it comes from and how far it can be
trusted.

Built with Three.js, TypeScript and Vite. No framework.

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # data integrity + time-scale tests
npm run build     # static site in dist/, served from any path (see Cloud Run below)
npm run e2e       # browser tests against the build (see Tests below)
```

## What you're looking at

- **The way in.** After the title, a short primer for newcomers: the spice, the balance of power and the
  Great Convention, the Atreides–Harkonnen feud, and the desert (it is also at the top of the ⓘ dialog).
  Then a choice: the guided tour, or exploring on your own. Both start at the birth of Paul Atreides; the tour
  walks on through the great moments to *Chapterhouse*, and the ten thousand years before are there to explore
  (a tour started from any chosen moment goes on from there). A link to an event (`#jamis-duel`) skips all of
  it and goes straight there. While touring, a ring round the Tour button fills as each stop's time runs out,
  and where a scene holds the tour (a landing, the battle) a line says what it is waiting for. A stop lasts
  as long as its card takes to read (about four words a second after a first look, between 6.5 and 30
  seconds), or as long as its scene takes to play out if that is longer: some twenty minutes for the whole
  tour. `→` moves on to the next stop sooner. Turning or zooming the camera does not end it: the ride and the
  stay go on, though it waits until you let go. Choosing an event yourself (a light, the card's Earlier and
  Later, search, `←`) does, and after its last stop it says that it has ended.
- **The path.** One glowing curve over a desert at dusk, with nine eras marked by gates. Each light is a
  dated event, coloured and tagged by the novel it comes from.
  - **Solid orbs** happen on the page.
  - **Wire cages** are *recalled history*: things reported by the glossary, Irulan's epigraphs, Leto II's
    journals and so on. Herbert's narrators have agendas, and the cage is there so you don't forget it.
- **Under the path.** Coloured strips show where each novel's narrative sits.
- **Lifespans** (optional). A staff of threads hangs under the path, one per person. Duncan Idaho's thread
  breaks and resumes across all six books.
- **Red arcs** join statements of Herbert's that cannot both be true.
- **Scrubber.** A flat minimap of the whole timeline. Drag it to walk the path.
- **What it is about.** Herbert wrote these books as a warning, and the timeline says so in three places.
  - *At the door of each novel* the tour stops for one question the book asks, what to watch for in it, and one
    line that is Herbert's or the novel's own, with its source. The novel's mark on any card leads back there.
  - *About a third of the cards* end in **a reading**: what the moment means, as against what happens in it. Each
    belongs to one of six threads (the hero, faith, blood, the tribe, foresight, consequences) and leads on to
    the next card of its thread. The readings are this project's interpretation, not Herbert's text, and they are
    kept in a file of their own, `src/data/ideas.ts`, apart from the sourced events.
  - *The Jihad* is staged as what it cost, not as a departure (see The world, below).
- **Words from the books.** A few events carry one short line from the novel on their card, with the name of
  whoever says it.
- **On a phone** an event's card is a short sheet along the bottom, no more than about 30% of the screen, with
  the story first. Tap its handle or swipe it down to collapse it to a slim bar (title and year, ‹ › to step),
  so the scene above shows whole; tap the title or swipe up to open it again. It stays as you left it from one
  event to the next. The picture slides sideways, as far as the event's light can go and still be in it, so that a
  scene standing to one side of the light is not cut off by the edge.
- **The world.** Set pieces stand beside the events they belong to:
  - a Guild heighliner at the Guild's founding: a keel and ribs round an open hold with ranks of frigates
    cradled in it, the Navigator's chamber glowing with spice gas at the prow, lighters going to and fro below
  - Arrakeen and the Shield Wall: a walled mud-brick town of domes, windtraps and lit windows round the
    Residency, with ornithopters overhead and a landing field on the city's near edge.
    The night Yueh betrays the Duke, the house shield over the Residency flickers and goes out; at the next
    event fires burn through the city under smoke, and the Harkonnen and Sardaukar frigates come down on its
    field
  - House Atreides arriving: its frigates coming down one after another onto a landing field, and the
    Atreides banners going up the poles once the first is down
  - the Duke's inspection flight: a worm comes for a spice harvester whose carryall never arrives, his
    ornithopters land beside it, the crew run to them, and they lift off before the worm takes the machine
  - the dinner at the Residency: the great hall drawn as a cut-away, roof off, the long table under floating
    glowglobes, the guests down both sides, the Duke at its head and Jessica at its foot
  - Paul and Jessica crossing open sand to the rocks, drum sand booming under them, the thumper from their
    Fremkit drumming behind to draw the worm, which takes it just after they reach the rock; at the next
    event Stilgar's troop waits on and below that rock
  - a Harkonnen spice harvester and its carryall, on a spice field, in the eighty years of their fief

  Scenes that play from the viewer's arrival (both landings, the rescue, the shield, the crossing, the raid,
  the battle, Paul's court, the stone burner, the birth of his children, Hayt's awakening, and all but one of
  those from *Heretics* on) start once the camera
  has come to rest, and the guided tour stays until each has played out, counted in the scene's own time so a
  slow device still sees it through.
  - a Coriolis storm on the horizon when Paul wakes in the stilltent, an ornithopter flying into it
  - a thumper drumming for Paul's first maker, with the worm it called circling, a rider on its back
  - the Battle of Arrakeen, played through once the camera has come to rest on it (until then the wall stands
    whole, even while it is in view from the raid on Sietch Tabr): the family atomics flash against the Shield
    Wall, that stretch of it slumps into rubble and boulders, the storm pours through the gap with lightning in
    it, and Fremen come in behind it, a file of riders on each of five worms and more on foot between them, to
    fall on the Emperor's camp: his metal hutment, his frigates in a ring about it and his Sardaukar in their
    ranks, under lasgun fire. The worms bring down the frigates nearest them, and more fall after: each loses
    its footing, goes over on its side and burns, half buried in the sand. The Sardaukar break ranks and run to
    meet the Fremen on foot, and they fight it out in pairs, sword against crysknife, until the Fremen are at the
    Emperor's door. Then it sinks back into the sand and replays, under a minute from the start
  - sandworms: plated rings that ride up over each other as they turn, a round maw set with crysknife teeth,
    and wormsign, a mound of sand riding over the head while it runs just under the surface
  - a crysknife
  - the spice blow that takes Liet-Kynes
  - thinking-machine wreckage from the Jihad
  - Muad'Dib's Jihad: Atreides ships lift off under the green and black banner, and none comes back. Over the
    empty field hang ninety living worlds, the number Paul gives in *Dune Messiah*; fire takes one, then a few,
    then all the rest, until the sky is full of cinders. (The number is Herbert's; one sky holding them all is not)
  - the Keep, which carries Muad'Dib's name while he reigns and Alia's after him
  - the conspiracy: four plotters under a vault on Wallach IX, with no light but the Navigator's tank. The Face
    Dancer among them wears one face after another, the last of them Irulan's, who is sitting there
  - the court of Muad'Dib: his throne hall drawn as a cut-away, high on the foot of the Keep: bare
    stone, with little colour in it but the green of Paul's throne and the orange of the Guild. His court stands
    before him and Alia behind a grating in the wall, as the Guild's ambassador floats up the hall in a tank of
    gas and the ghola Hayt walks out from behind it and kneels
  - Alia's temple: pilgrims filling the square and bowing in waves to the girl at its lit door, more of them
    still coming in from the desert, and Paul in a gallery over their heads, looking down on his own cult
  - the stone burner: the suburb of Arrakeen where the veterans of the Jihad are quartered, rows of low mud-brick
    houses all to one plan, and Paul coming away from one of them as it bursts white. A pillar of fire stands over
    the roofs, lighting the walls that face it, and burns down into the rock; those left alive in the square feel
    their way about blind, and he walks out through the gate. For whoever has asked their machine for less
    motion, the light comes up slowly and the screen does not flash
  - a room in Sietch Tabr, cut open in the rock: the lamp over Chani goes down, and a light comes up over one
    cradle, as Paul had foreseen, and then over a second, which he had not
  - a ledge of the rock outside, and Hayt behind Paul on it: his knife goes up, stops, and falls out of his hand
    as Duncan Idaho comes back to him
  - blind Paul walking alone into the desert, his footprints filling in behind him
  - the regent's gate: petitioners in a line that folds back on itself before the priests' tables at the Keep, one
    in three of them let in, and Alia over their heads on a balcony with Duncan Idaho beside her
  - the Preacher, blind Paul come back, preaching from the steps of Alia's temple to a throng in the plaza,
    in silhouette against its lit door
  - Alia alone at night in a room cut open: the voices of those before her gather and are driven off, her shadow on
    the wall swells into another's, and the old Baron Harkonnen comes out of it and lifts his arm, and hers goes up
  - the Laza tigers: two of them come for Leto and Ghanima at the rocks outside Sietch Tabr, one low across the sand
    and one along the ledge above. The twins back into a cleft with their knives, and afterwards Leto goes off alone
  - Leto II and the sandtrout: they come to him over the wet sand and up him, each lying down against the next, until
    only his face is bare; and then he runs, faster than any animal, throwing up a long plume
  - the Preacher's death on the same steps: a priest comes up out of the crowd with a knife, and the crowd breaks and
    runs, all but Leto and Ghanima, while Alia looks on from a window
  - Alia's end: her room at the top of the temple, the Baron's shadow on the wall, and the moment when she is her own
    again and goes to the window. The curtain blows across it, and then it is empty. She is not seen to fall
  - Leto II enthroned as a child, in the hall where his father held court: Ghanima beside him, Farad'n writing it down,
    the hall kneeling, and the light from the doors lying along the floor to the throne, a golden path
  - Leto II enthroned, at the event of his long peace: the body of a worm in the making on the Royal Cart, with
    the human face and hands that are all that is left of him, his Fish Speakers drawn up on either side and
    petitioners at his feet
  - Leto II's Citadel inside the walled Sareer, the one desert he kept on a green Arrakis. The terrain is
    masked back to sand inside its wall, and the label notes that his journals are later excavated at
    Dar-es-Balat
  - the Idaho River, winding across a green flood plain (levelled, so no dune hides it from the path), with
    the Royal Road crossing it on a stone bridge. At Hwi Noree's event the wedding procession walks the road,
    his Royal Cart at its head and the Fish Speakers behind, up the ramp and over the bridge. From his death
    the bridge is cut, his body lies in the current below it and the sandtrout spread from it. It is the same
    body in all three, one definition, so he is the same creature enthroned, riding and falling
  - the Famine Times, on the bank of the same river after his death: the Idaho shrunk to pools in a bed of cracked
    clay, a line of people at a storehouse that has nothing left to give out, and each of them turned away in
    turn, small fires, graves, and an Atreides banner nobody has straightened. The books only name the famine, so
    what is seen of it here is our own reading
  - the Scattering: ships coming down on a field in what is sand again, people going aboard, and ships lifting
    off, with more of them climbing all along the horizon. One of those on the ground is a no-ship, which goes
    from sight as it climbs
  - on Rakis in *Heretics*, a girl alone on the sand before what is left of her village: the worm that took it
    rears over her, she dances, it lies down with its mouth at her feet, and the priests who came to watch bow to
    her. Pilgrims are walking to Keen behind them
  - the Keep on Gammu: a white-walled court with grass in it at the foot of a black Harkonnen block, and in the
    court the old Bashar Miles Teg teaching a boy to fence who is Duncan Idaho, with Sisters watching from the
    walls
  - the Honored Matres: a ship like a blade, down among the blocks of a city on Gammu, and a wedge of women in red
    walking out of it. The crowd goes down on its knees as they pass; the one man who does not is struck dead
  - the T-probe: a room with one wall off, the old man under the machine and five people round him, and then a smear
    of light going from one to the next of them, until he is the only one standing
  - Rakis burning: Keen in ruins, the Honored Matres' ships passing over, fire coming down out of the sky and the
    sand crazed and glowing where it struck, and the last worm coming in across it with Odrade and Sheeana on its
    back, up the ramp of a no-ship standing off to the right of the city, which shuts its door, lifts and is not there
  - Chapterhouse: orchards below the Bene Gesserit's house, and a desert let into them. The sand comes on while
    you watch, the trees in its way turn and go bare, and young worms are at play in it
  - Junction: the Honored Matres in red on one side and the Bene Gesserit in black on the other. Logno goes for
    Murbella and is dead before the blow lands, the Honored Matres kneel, and the two orders walk in among each
    other until there is one of them
  - the escape: refugees, a sledge of sand with a small worm in it, and Duncan Idaho and Sheeana last, all going
    aboard the no-ship on its field; and Murbella running, too late, as it goes from sight
  - the last pages: an old man and an old woman in a flower garden, a net like an aurora in the sky over them, and
    a point of light that goes up to it, and through

  The other half of the map, on the camera's side of the path, has its own life, out beyond where the camera
  rides: smugglers working a spice field (under the Harkonnens and in *Dune*), Sietch Tabr in its rock with a
  band of Fremen coming in off the sand in the sandwalk (and, at the Sardaukar raid, smoke pouring from its mouth
  instead, and the raiders running for the Emperor's troop carriers with the people of the sietch after them and
  Alia their prisoner. One is brought down as it climbs, one never leaves the sand, and one gets away, its jets
  turned on whoever is under it. The camera leaves the path and goes out to it, and comes back at the next
  event), a wild
  worm in *Children of Dune*, and the pilgrims.
  Each stands on ground nearest a stretch of path in its own eras, so it shows whenever you look its way.
  Mesas, buttes and spines of rock are scattered over all the empty ground on both sides: rock outlasts every
  era, so it is always there. It keeps to the horizon behind the dioramas, never in front of them.

  The major landmarks carry a name in the scene, culled like every other label so they never pile up.
  Labels also give way to the scene of the chosen event: another event's label that would lie over it is
  hidden for as long as that event is chosen (its light stays, and pointing at it brings the label back).
  The Atreides banner is our own reading of the books, which give only "the green and black Atreides banner"
  and put a hawk on the ducal crest: black over green, with the crest's hawk displayed across the division in
  gold. It is deliberately not the 2021 film's banner, which is that studio's design.

  Herbert describes almost none of the ships, so theirs are drawn from what he says of their owners: hawk-prowed
  for the Atreides, slab-sided for the Harkonnens, ribbed and gilded for the Emperor, whatever would fly for the
  Scattering, narrow blades for the Honored Matres. None is copied from a film or a game.

  The last two novels get the same treatment. That Rakis burns, that a worm is saved and Logno killed is
  Herbert's; the red suits and dark blue capes are from a line readers quote from *Heretics*; the rooms, the
  buildings, the crowds and how each scene is staged are ours.

  Each one only appears in the eras the books put it in. It rises from the sand as you arrive and sinks as you
  leave, so a snaking path never shows one era's props on another's horizon. Scenes (the storm, the thumper,
  the breach, the landings, the dinner, Paul's court, his walk, the Preacher, the famine, everything from *Heretics* on) are tighter
  still: they only show near their own event, which lets the crowded stretches of *Dune* and *Dune Messiah* fit
  them all, and keeps one world of the last novels out of sight of the next. The ground changes with the story:
  - it greens under Leto II, starting at the far end of *Children of Dune*. Seen from inside his reign the
    green runs to the horizon every way, and the Sareer is the last of the sand: woods of pine, broad trees and
    tall slender ones with clearings between, a forest along the river's far bank and round the Sareer, and open
    meadow, scrub, palms and reeds between the path and the water (`src/scene/forest.ts`). It dies back after
    his death: grass to straw and then to cracked earth, leaves brown and then gone, trees bare and some of them
    down, until sand has drifted over all but the dead wood at the Scattering (`droughtAt` in
    `src/scene/ecology.ts`). The books say that the desert came back and not how fast, so the pace is ours
  - it has no worms during his reign, when he is the last of them
  - it is scorched glass after the Honored Matres burn Rakis, still molten in some of its cracks
  - it is not Arrakis's ground at all wherever the last two novels leave Arrakis (`src/scene/worlds.ts`): rough
    grass on Gammu; Chapterhouse, greener at its first event than at its last; and the lawn round the garden.
    There is no spice in the air of any of them

  So does the light, always the same low dusk sun but tinted by what hangs in the air, and turning over a
  couple of seconds as you walk into a new stretch (`src/scene/skies.ts`):
  - dust-orange over Arrakis, violet overhead
  - a damp green haze over Leto II's Arrakis, under a softer, yellower sun
  - a bleached yellow pall over the Famine Times, and dusk again as the ships leave
  - a dull grey-green over Gammu
  - smoke-red, the ground lit by fire, as Rakis burns
  - colder and paler on Chapterhouse, the Bene Gesserit's own world
  - rose and violet over the garden, which is nowhere in particular

  The path winds through more than a hundred degrees, so the sun keeps its place beside the view rather than in
  the world: low, on the left, just behind your shoulder at every event. What faces you is lit and rounded
  instead of standing dark against the glare. Turn left from any event and there it is (`turnSun` in
  `src/scene/air.ts`).

  Everything stands in that one sky (`src/scene/air.ts`): distance fades into its colour in the direction you
  are looking, metal and water reflect it, dust and smoke are lit by it, and the low sun throws long shadows
  over rippled sand. Surfaces (rock, plaster, riveted hull, worm hide) are drawn in the shader
  (`src/scene/props/surface.ts`), so there is no texture to download. On a machine that cannot keep up, the
  scene gives up some sharpness, then the shadows, and takes them back only if that gained nothing
  (`src/scene/pace.ts`).
- **Ready before it is seen.** The scene needs well over a hundred shaders, and a browser stops everything to
  build one it meets unprepared, worst on Windows. So they are built in the background: what the title card
  stands before, then the rest while you read it; a link straight to one event, and the map, wait for theirs
  (`src/scene/warm.ts`).
- **If it is slow on a fast computer.** The help dialog ends with what is drawing the scene and how many
  frames a second it manages. On Windows, Chrome draws with whichever graphics processor the system has given
  it, which on a laptop with two is often the slower, and no page can change that. To choose the faster: Settings,
  System, Display, Graphics, add the browser, High performance, and start the browser again.
- **The map of Arrakis.** The Map button (or `M`) swaps the path for the planet's north polar regions from
  high in the air, after the map Dorothy de Fontaine drew for *Dune* and the book's Cartographic Notes: one
  broad highland, its outer edge the Shield Wall, from Sietch Tabr round to Gara Kulon, Pasty Mesa and False
  Wall-South, with the Hagga and Imperial Basins sunk in it; Arrakeen under the wall and the Old Gap cut
  through it; the Polar Sink and the worm line, the Great Flat and the ergs. It has every place the map
  names and every altitude the book gives (heights exaggerated about twelve times, as relief models are).
  The villages, sietches and testing stations that the map marks without naming are left out. It lies under
  the same dusk sky as the path, whatever the era: rock worn into gullies and ledges, dune trains across the
  wind, long shadows from a low sun, towns with their lamps lit, now and then a worm going by under the
  sand, and at the edge of what the book names only blown dust. Choosing a name shows what the book says of
  it and the events that happen there; an event's card links to its place on the map (`#map/arrakeen` links
  straight to one). The names, where they lie, the edges of the high ground and the basins, and the stated
  heights follow the book; the shape of the land within those edges, and everything about how it looks, is
  ours. Only events whose place the books make plain are linked.
  - The land is worked out once, when the map is first opened (`src/scene/map/relief.ts`), its shadows
    with it, so they cost nothing as you fly over it; what is finer than its triangles is drawn in the
    shader (`src/scene/map/ground.ts`).
- **Camera.** It travels along the golden path itself, riding beside the thread through every bend at the
  angle you've orbited to.
  - A step to a neighbouring event takes about two seconds.
  - A jump across eras takes up to six seconds. Beside the thread at that speed the view would swing
    through every bend, so a long ride lifts off it, cruises high over the straightened line with the
    heading held, and comes back down onto the thread at the far end.
  - The pace follows what you see, not the distance covered: a turn of the view counts as travel, so the
    ride slows through a bend and where the view comes round.
  - One scene stands too far off the path to show from its event's light: Sietch Tabr, at the Sardaukar
    raid. There the camera leaves the thread and goes out to stand before the sietch's mouth, off the wind
    so the smoke leans across the view. The timeline stays on the raid meanwhile (era, scenes in view and
    the bar do not follow the camera off the path), and the labels of the lights behind are hidden.
  - It eases in and out with no jolt at either end, and a ride that takes over from one still in the air
    (stepping on before the camera has arrived) keeps its speed.
  - Switching the scale in mid-ride carries the camera along with the event as it slides.

### Two switches that exist to make a point

**Story scale / true scale.** A linear time axis spends about 60% of its length on the ten nearly-empty
millennia of the Corrino Imperium and squeezes the narratives of all six novels into about 0.1%. Story scale
blends event rank with era so dense periods open up while order is kept and long gaps still look long. The
crowded stretches get more still: each step between events counts three and a half times in *Dune*, which takes
about a third of the path, and in *Dune Messiah* and *Children of Dune*, which each set seven scenes or more in
a single year; and one and a half times in Leto II's reign. For those two novels the path itself is drawn out
(`LET_IN` in `src/scene/path.ts`), so nothing before or after them gives up any ground. Flip to true scale to see
how little of Herbert's history his novels actually show.

**Reign from 10193 / 10196.** On the page, Shaddam IV is deposed at the Battle of Arrakeen (10193).
Appendix IV says his reign ended with a regency in Irulan's name in 10196. Every later date in the novels is
a stated interval counted from that point, so the switch slides Messiah, Children, Leto II's death and
Heretics by three years. Dates the text actually prints, like Shaddam's death in 10202, stay put.

## Dating policy

Scope is deliberately narrow: **the six novels and Dune's own appendices and glossary**. The prequels and
sequels by Brian Herbert and Kevin J. Anderson, and the *Dune Encyclopedia*, are excluded. They contradict
Herbert and each other, and mixing them is how most online Dune timelines go wrong.

Each event carries a certainty:

| Label | Meaning |
| --- | --- |
| **Year stated** | Printed in the text. Only the four B.G. glossary dates and the Appendix IV life dates qualify. |
| **Year derived** | Computed from what the text does print: "twelve years", "nine years", ages, life dates. |
| **Year reckoned** | The text gives only loose relative time ("some 3,500 years", "about 1,500 years"). Good to a few years at best. |

After 10193, every year here is Herbert's own stated intervals added up:

- twelve years to *Messiah*
- nine more to *Children*
- about 3,500 to the God Emperor's death
- about 1,500 to *Heretics*

Fan chronologies print 10219, 13725 or 13728, and 15229 for those points. They reach them by assumptions
Herbert doesn't state, and they don't agree with each other. Herbert also never writes "A.G.", so later
years are left bare, as in Appendix IV.

Two contradictions are drawn on the path:

- **Shaddam IV's birth.** Irulan's "72 in the year Leto died" gives about 10119. The Almanak gives 10134.
  Irulan's figure is the consistent one: her "Paul was born in the 57th year of Shaddam IV" gives 10175,
  which is right for a boy who is fifteen in 10191.
- **The accession.** The battle in 10193 against the regency in 10196.

The About panel lists what the novels mention but never date, such as the discovery of spice, the Great
Convention and Pardot Kynes's arrival. They can't honestly be put on an axis.

## Project layout

```
src/
  data/          events, eras, novels, lifespans, contradictions, places of Arrakis (hand-curated, tested)
  timeline/      reckoning resolution, story/true time scales, placement morphing, formatting
  scene/         Three.js: desert (terrain shader, spice motes), Leto II's forest (what grows where,
                 and the trees), the ecology and the air they share, sky and moons, the path,
                 the ground of the other worlds, markers and labels, camera, frame-rate watch,
                 shaders built ahead
  scene/map/     the map of Arrakis: relief (heights from the book's features), the ground and its shader,
                 the towns and sietches, and the model
  scene/props/   set pieces: catalog (what stands where and when), placement solver, heighliner,
                 Arrakeen, harvester, sandworm, crysknife, wreckage, storm, Shield Wall and the
                 Battle of Arrakeen (collapse, worm charge), thumper, the walk, the Idaho River,
                 fleets (launching and landing), sietch, processions, the Preacher, the no-ship,
                 Leto II, Paul's court, Alia's temple, the conspiracy, the room in Sietch Tabr, ships by
                 house, rock outcrops, particles, the seven scenes of Children of Dune besides the Preacher,
                 the nine scenes of the last two novels; the kit they are built from
                 (`kit.ts`) and what they are made of (`surface.ts`)
  ui/            panel, scrubber, search, about/index dialogs
```

To add a set piece, add an entry to `src/scene/props/catalog.ts` with its event, eras and footprint (and
`moment` for a scene that should only show near its event, `side: 'near'` for one on the camera's side, `raise`
for one that stands on a high foot of its own, and `before` in its label for a second line to go under its name until its own event comes).
Placement slides it along and away from its event until it clears the path and the other pieces it can be on
screen with. Of the clear spots it takes the one with most of the scene in view from its event, as a 1280×760
desktop sees it with the event's card open (beside the card, out from under the event labels), for the least
pushed back. Pieces are placed in catalog order, so put big scenes that need their ground before small,
flexible ones. A frame narrower than that, a phone's, is slid towards the scene as the event opens (`slideAside` in
`src/scene/framing.ts`). `catalog.test.ts` checks that its event and eras exist and that it shows in its own event's
era; `e2e/scenes.spec.ts` checks it is really in view.

The data tests (`src/data/data.test.ts`) check that:

- events are in story order under both reckonings
- stated dates never move
- the stated intervals add up
- every event falls in an era
- every lifespan anchor agrees with its event
- quotations are few, short, and say whose words they are

To add an event, append it to `src/data/events.ts` at its place in the story, then run `npm test`.

## Tests

`npm test` runs the unit tests (Vitest). `npm run e2e` runs the browser tests (Playwright) against the
production build, so run `npm run build` first; it starts `vite preview` itself. They need Chromium once:
`npx playwright install chromium`. WebGL runs on SwiftShader, the software renderer, so no GPU is needed,
and the scene runs on a fake clock, one fixed step per frame, so every run sees the same frames:

- `smoke`: the intro, stepping, the tour, search, the reckoning switch, filters, with no console error
- `phone`: the event card is a short sheet on a phone and folds down to a bar, and scenes to either side of their
  event are in the frame
- `battle`: the raid on Sietch Tabr takes the camera out to the sietch while the timeline stays on the raid,
  and the Battle of Arrakeen waits for the camera to come back from it
- `stories`: the stone burner waits for the camera, bursts and brings its house down, without the flash for
  whoever asks for less motion; the Guild's gift, the birth of the twins and Hayt's awakening each wait for the
  camera and then play out; so do the tigers, the sandtrout, the Preacher's death, Alia's window and Leto's
  accession; the Keep changes hands; and of the raiders' carriers at Sietch Tabr one is brought
  down and one gets away; the river fails after Leto II and the people leave; and in the last novels the ground
  changes with the world, the sand comes on into the orchards and the no-ship goes from sight in the air
- `tour`: the guided tour stays at the landings until they have played out, and says so; `→` moves it on
  and choosing an event yourself ends it, but looking round does not, on the ride or at a stop; it says
  when it has run out of stops
- `camera`: a jump across the eras lifts off the thread and holds its heading, stepping on in mid-ride
  keeps the camera moving, and labels stay on their lights while it rides
- `map`: the map of Arrakis opens from an event's place, names its places without overlap, and leads back
- `shaders`: a ride through new scenes finds their shaders built already
- `scenes`: every scene stands in clear view where its event opens: at least half of its ground on screen,
  beside the card and out from under the labels' boxes. Dunes in front of a scene are not checked.

The page exposes its scene to the tests only with `?e2e` in the address. Set `E2E_BASE_URL` to run them
against a running copy instead of `vite preview`: the Docker image (whose nginx adds the security headers
`vite preview` does not) or the deployed service. GitHub Actions (`.github/workflows/ci.yml`) runs the type
check and unit tests on every push and builds the Docker image, then runs the browser tests against that image in
four jobs side by side: `scenes`, `tour`, `stories` (with `battle`) and `rest`, which takes every file not named in
the others. If one grows much longer than the rest, move a file, or give it a job of its own.

## Deploy to Google Cloud Run

The app is a static site. The `Dockerfile` runs the tests, builds the site, and serves it from unprivileged
nginx on the port Cloud Run provides (`$PORT`, 8080 by default). The image serves:

- **Caching:** `assets/*` is fingerprinted and cached for a year; the page itself revalidates on every load, so a
  new deploy shows up at once.
- **Security headers:** a strict Content-Security-Policy that allows only same-origin scripts and Google Fonts,
  plus HSTS, `nosniff`, a referrer policy and a permissions policy.
- **Compression and health:** gzip, and a `/healthz` endpoint for uptime checks.
- **Sizing:** the image is about 90 MB, and nginx idles at about 5 MiB of memory, so 256 MiB is ample. It scales
  to zero when idle, so it costs nothing while nobody is visiting.

### Before you deploy

1. **CI is green** on the commit you are shipping. It builds this image, serves it on a non-default `$PORT`,
   and runs the browser tests against it, under its real headers.
2. **Pick the region** nearest your visitors (`us-central1` below is only the default; `europe-west1`,
   `asia-southeast1`, `asia-southeast2` and others work the same). Every command below takes `--region`.
3. **Optionally, check the image yourself**. You need Docker and Chromium (`npx playwright install chromium`):

   ```bash
   docker build -t golden-path . && docker run --rm -d --name golden-path -p 8080:8080 golden-path
   ```

   ```bash
   E2E_BASE_URL=http://localhost:8080 npm run e2e
   ```

### One command

From the repository root, with the [gcloud CLI](https://cloud.google.com/sdk/docs/install) signed in to your project:

```bash
gcloud run deploy golden-path --source . --region us-central1 --allow-unauthenticated
```

Cloud Build builds the `Dockerfile` remotely, so you don't need Docker locally. The first run asks to enable
the needed APIs and to create an Artifact Registry repository. It prints the service URL when done.

### Repeatable pipeline (`cloudbuild.yaml`)

For CI, or to pin region and limits, use the Cloud Build config. Set it up once per project:

```bash
PROJECT_ID=$(gcloud config get-value project)
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com
gcloud artifacts repositories create golden-path --repository-format=docker --location=us-central1
```

Then grant the service account Cloud Build runs as permission to deploy:

```bash
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')-compute@developer.gserviceaccount.com" \
  --role=roles/run.admin
```

```bash
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')-compute@developer.gserviceaccount.com" \
  --role=roles/iam.serviceAccountUser
```

That is the Compute Engine default account, which new projects use for Cloud Build. Older projects may use
`PROJECT_NUMBER@cloudbuild.gserviceaccount.com` instead; the Cloud Build settings page shows which one yours runs as.

Each deploy after that:

```bash
gcloud builds submit --config cloudbuild.yaml
```

Override the defaults with `--substitutions=_REGION=europe-west1,_SERVICE=dune`. The pipeline tags each image
with its build ID and deploys:

| Setting | Value |
| --- | --- |
| CPU | 1 |
| Memory | 256 MiB |
| Instances | 0 to 3 |
| Access | public (`--allow-unauthenticated`) |

To build on every push, connect the GitHub repository as a
[Cloud Build trigger](https://cloud.google.com/build/docs/automating-builds/create-manage-triggers) that uses this
file.

### After you deploy

Check the service with the URL the deploy printed (`gcloud run services describe golden-path --region us-central1
--format='value(status.url)'` shows it again):

```bash
curl -s https://YOUR-SERVICE-URL/healthz
```

```bash
curl -sI https://YOUR-SERVICE-URL/ | grep -i -e content-security-policy -e cache-control
```

The same browser tests run against it, with Chromium installed locally (about six minutes):

```bash
E2E_BASE_URL=https://YOUR-SERVICE-URL npm run e2e
```

### Trying a release before visitors see it

Once the service exists (the first deploy has nothing else to serve, so this is refused for it), deploy a
release as a revision that takes no traffic, with a tag. It gets its own URL
(`https://candidate---golden-path-….run.app`) to check as above:

```bash
gcloud run deploy golden-path --source . --region us-central1 --no-traffic --tag candidate
```

Then send everyone to it:

```bash
gcloud run services update-traffic golden-path --region us-central1 --to-tags candidate=100
```

### Rolling back

Every deploy is a new revision, and the old ones stay. List them, then send all traffic back to the last good one:

```bash
gcloud run revisions list --service golden-path --region us-central1
```

```bash
gcloud run services update-traffic golden-path --region us-central1 --to-revisions REVISION-NAME=100
```

Roll back if the page fails to load, if the console shows errors, or if `/healthz` stops answering. Note that
after a traffic split or a rollback, later deploys keep that split until you send traffic to the latest again
(`--to-latest`).

### Notes

- **Org policies.** If your organisation restricts public services (Domain Restricted Sharing),
  `--allow-unauthenticated` will be refused. Drop it, or put the service behind IAP or a load balancer.
- **Base images.** These come from `mirror.gcr.io`, Google's mirror of Docker Hub, so builds don't hit Docker
  Hub's anonymous pull limits.
- **Local run.** `docker build -t golden-path . && docker run --rm -p 8080:8080 golden-path`, then open
  http://localhost:8080. Set `-e PORT=9090 -p 9090:9090` to check the port handling Cloud Run relies on.
- **Custom domain.** Use Cloud Run domain mappings or a load balancer. The Content-Security-Policy is host-agnostic
  (`'self'`), so it needs no change.

## Controls

| Input | Action |
| --- | --- |
| `←` `→` | Earlier / later event (on the guided tour, `→` moves on to its next stop) |
| `Space` | Start or stop the guided tour |
| `M` | The map of Arrakis, and back to the path |
| `/` | Search |
| `O` | Overview |
| `T` | Story / true scale |
| `R` | Reckoning |
| `Esc` | Close |
| Drag / right-drag / scroll | Orbit / pan / zoom (touch: one finger, two fingers, pinch) |

Deep links work: `/#battle-of-arrakeen`.

---

Unofficial fan project. Not affiliated with or endorsed by the Herbert estate, or by any publisher or studio.
Summaries are paraphrased; quotations are few, and one short line each.
