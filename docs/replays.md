# A borrowed second

![An echo, its path and the four selectable parts of the last room](viewer.webp)

The last room is a good test of the idea. Open **08**, start **Demo** and choose the **Gate** chapter. Drag the playhead slowly to the right. Each coloured echo steps on its switch at a different time. A platform that looks safe in the last frame may still be missing when the character jumps.

## Play your own version

- In the first room, walk to the diamond. When it lights up, press **E**. Walk a little beyond the switch on the next run and jump toward the new platform. Make a second jump from its far edge to the door.
- A recording on a switch stays there. The other echoes start over with you each time. **Z** removes the most recent echo. **R** retries just the current run. To clear a room and its echoes, pause and use the restart button.
- You can let previous echoes reach their switches before moving. The wait button advances the same simulation with no movement and counts those ticks toward your time. For a faster solution, move while they are still on the way.
- The timer waits for the first input. A fall or a timeout sends you back to the start of the current run.

## Controls on a phone

<img src="phone.webp" alt="The player has stopped on switch one and the Echo control is lit" width="300">

Keep one thumb on a direction and tap Jump with the other. On small screens the camera follows the character. Markers at the sides point to offscreen goals. Use the frame icon to see the whole room.

**Stop on a free switch** takes effect near its centre. Release the direction and press it again, or jump, to keep moving. Its initial value depends on the viewport and pointer type. You can change it under **How to play**, alongside the background motion setting. The assist only changes input before it gets recorded. It never relocates the character in a replay.

![The compact controls in landscape orientation](side.webp)

## Inspect a run

**Demo** works in every room. Select an echo to see just that part of the solution, or drag the timeline to a specific point. **P** switches between play and pause. **Escape** exits the viewer. An unfinished active run stays paused on return.

A win enables a JSON download. Opening a file under **How to play** validates it in the browser. The file stays local. Neither a demo nor an imported recording sets a best time or unlocks progress. The most recent personal best for each room can be reviewed if browser storage is available and the run was saved by this version.

## Reproducible checks

The replay format has three fields.

| Field | Meaning |
| --- | --- |
| `version` | Numeric version 1 |
| `stage` | Zero-based room number, 0 to 7 |
| `tapes` | One string per echo, followed by the successful run. Each character holds one tick of input, with left 1, right 2 and jump 4. |

The file picker limits input to 16,000 bytes. `film()` invokes the same verifier used by the server before building its seek table. Each recorded leg starts at the same spawn. Its paths are then cached for random access. The reference solutions in [film.js](../src/film.js) are movement cues, not privileged animation frames.

Run `npm test` to check the simulation, guide solutions and timeline boundaries. For the browser tests, install Chromium with `npx playwright install chromium` or set `CHANNEL=msedge` when Edge is installed. Then run `npm run test:browser`. One scenario drives the first room with keyboard events and a controlled animation clock, waits for the actual server response, checks the downloaded JSON, reopens it and rejects a damaged copy. The touch test uses two emulated contacts. These checks do not establish device performance on physical phones.
