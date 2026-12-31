# Bonnie and Clyde 1934

A 3D browser game set in Stuart, Iowa, in 1934.

- **The Stuart job** has three parts. Ride into town as Clyde, hold up the First National Bank, then outrun the posse as Bonnie. It ends with a newspaper front page and a page on what really happened.
- **Free drive** opens the whole county in the morning, evening or night. There are twelve pictures to take, each with a true fact, three jumps, and a marshal to lose. The road north crosses a lake on a long bridge, and on the other side is a city to drive around in.

## Play

Choose **Code**, then **Download ZIP**, unzip it, and open `index.html` in a browser. There is nothing to install.

| In the car | |
| --- | --- |
| Drive | Arrows or W A S D |
| Hurry in town, slide anywhere else | Space |
| Take a picture (free drive) | E |
| Drop nails | Q |
| Horn | H |
| Look back | C |
| Put the car back on the road | R |

| In the bank | |
| --- | --- |
| Walk | Arrows or W A S D |
| Watch people | Mouse, or automatic |
| Do things | Hold E or the mouse button |
| Warning shot, ceiling only | Space |

P or Esc pauses and M mutes. Touch screens and game controllers work too.

## The picture

Everything is drawn by the game's own code while it runs. There are no picture files.

| | Where to see it | File |
| --- | --- | --- |
| PBR materials | Every surface has its own roughness, metal and shine. Lacquer and chrome on the cars, brick, wet paving. | `js/paint.js` |
| Ridged fractal terrain | The mountains all around the horizon. | `js/ridge.js` |
| Procedural foliage | Trees grown twig by twig, and grass that bends in the wind and flattens under the wheels. | `js/plants.js` |
| Particle simulation | Leaves, gravel, sparks, splashes, cinders from the engine, fireflies in the evening and at night. | `js/motes.js` |
| Procedural city | Over the bridge at the end of the north road. | `js/city.js`, `js/streets.js` |
| Screen-space reflections | Puddles in town, streets in the city, the lake. | `js/film.js` |
| Ocean wave spectrum | The lake: 4,096 waves from the JONSWAP spectrum, added up with a Fourier transform. | `js/lake.js` |
| Ray-marched vapor | Dust behind the cars, smoke from the engine, steam from the gratings in the city. | `js/util.js` |
| Volumetric clouds | The sky, at every hour. | `js/sky.js` |
| God rays | Look toward the sun, through trees or between buildings. | `js/film.js` |
| Anamorphic lens | Long flat streaks from the sun, headlights and street lamps. The story scenes add wide bars, a slight bend and darker edges. | `js/film.js` |

There are four picture levels. The game measures how fast the computer is, picks one, and changes it while you play if it has to. The lowest leaves out screen-space reflections, god rays, the lens and all sun shadows except those of the nearest cars. **Picture** in the pause menu switches between automatic, best and fastest. It needs a browser with WebGL 2.

## What is true

**The real story**, on the title screen, says what happened in Stuart, what the game made up, and where the facts come from. Each picture in the free drive links to its source.

## What is where

| | |
| --- | --- |
| `index.html`, `css/`, `js/` | The game. There is no build step. |
| `tools/one-file.py` | Packs the game into one HTML file that plays with no internet: `python3 tools/one-file.py` writes `dist/Bonnie-and-Clyde-1934.html`. With `--timed` it writes `dist/Time-the-game.html`: open that in Chrome and the game plays by itself for two or three minutes, then shows how fast it runs on your own graphics card. |
| `tests/` | Plays the game in a real browser and checks it: `npm install`, `npx playwright install chromium`, then `npm test`. |
| `licenses/` | Licence texts for the parts made by others. |

A few things to know before changing the code:

- `js/start.js` lists the scripts in the order they load. They share one set of top-level names, so a new name has to be unique.
- The materials, the light and the haze are one shader, `pbr()` in `js/paint.js`. Cars, people, furniture and most of the town share it as it is and differ only in the numbers they hand it. Land, roads, the city, leaves and grass add a little code of their own. A cloned material loses it, so make a new one instead.
- Distances are in metres: x runs east, z runs south, y is up. A car with yaw 0 faces south.
- `World.rnd()` lays out the town from a fixed seed. Adding or removing a call moves everything placed after it.
- The tests take over the game's loop by looking for `this.frame(` in it.
- All shaders are built while the game opens, the large ones first, at the same time as the world is put together (`Shaders` in `js/main.js`). On Windows a large one can take a second, so one that is only built when it is first drawn stops the game for that long. Changing the picture level must not need a new one either: what differs between levels is a number, not a shader.
- Grass takes its height from a small map of the ground in view, which is kept up a few blocks at a time (`Meadow` in `js/plants.js`). The car's mirror and the shadows use a coarser set of the same trees (`Plants.small`).
- `node tests/pictures.js 3` draws sixteen places at the best level and reports any shader that fails or comes late.

## Made with

[three.js](https://threejs.org) r149 (MIT License), and the fonts Jost, League Gothic, Limelight and Old Standard TT (SIL Open Font License 1.1). The people, cars, town and sounds are all drawn and played by the game's own code.
