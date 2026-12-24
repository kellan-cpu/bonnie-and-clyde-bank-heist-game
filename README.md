# Bonnie and Clyde 1934

A 3D browser game set in Stuart, Iowa, in 1934.

- **The Stuart job** has three parts. Ride into town as Clyde, hold up the First National Bank, then outrun the posse as Bonnie. It ends with a newspaper front page and a page on what really happened.
- **Free drive** opens the whole county in the morning, evening or night. There are twelve pictures to take, each with a true fact, three jumps, and a marshal to lose.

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

## What is true

**The real story**, on the title screen, says what happened in Stuart, what the game made up, and where the facts come from. Each picture in the free drive links to its source.

## What is where

| | |
| --- | --- |
| `index.html`, `css/`, `js/` | The game. There is no build step. |
| `tools/one-file.py` | Packs the game into one HTML file that plays with no internet: `python3 tools/one-file.py` writes `dist/Bonnie-and-Clyde-1934.html`. |
| `tests/` | Plays the game in a real browser and checks it: `npm install`, `npx playwright install chromium`, then `npm test`. |
| `licenses/` | Licence texts for the parts made by others. |

A few things to know before changing the code:

- `js/start.js` lists the scripts in the order they load. They share one set of top-level names, so a new name has to be unique.
- Distances are in metres: x runs east, z runs south, y is up. A car with yaw 0 faces south.
- `World.rnd()` lays out the town from a fixed seed. Adding or removing a call moves everything placed after it.
- The tests take over the game's loop by looking for `this.frame(` in it.

## Made with

[three.js](https://threejs.org) r149 (MIT License), and the fonts Jost, League Gothic, Limelight and Old Standard TT (SIL Open Font License 1.1). The people, cars, town and sounds are all drawn and played by the game's own code.
