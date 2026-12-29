# Draw & Play

A browser prototype that turns a photographed, color-coded drawing into a playable 2D platform level. Built with React, TypeScript, Vite and Phaser.

## Run locally

Install Node.js 20.19+ or 22.12+ (a current LTS release is recommended), then open a terminal in this folder.

```sh
npm install
npm run dev
```

Open the local address printed in the terminal. The studio starts with an example drawing. Select **Generate level** to play it.

## Try your drawing

Draw on white paper using solid colors.

| Color | Object |
| --- | --- |
| Blue | Player |
| Black horizontal rectangle | Platform |
| Yellow circle | Coin |
| Red triangle | Hazard |
| Green flag | Finish |

Upload a photo or use the camera button. On supported phones, the camera button opens the device camera. Desktop browsers may open a file picker instead.

The scanner finds connected regions of colored pixels in the browser. Select an object in the list or show regions and select a box on the drawing. Drag the box to reposition it, change its type, delete it, or add a missing object. Select **Generate level** when ready.

Use the arrow keys or A/D to move, and Space, Up or W to jump. Touch buttons are available below the game. Reach the green flag to finish.

## Verification

```sh
npm run build
npx playwright install chromium
npm run test:smoke
```

The smoke test starts its own local server and checks the example, object editing, game startup and image scanning. To use an existing Chrome installation, set the `CHROME_PATH` environment variable to its executable path.

## Prototype limits

Recognition uses color and connected regions, so shadows, overlapping shapes and faint ink can affect results. Use the editor to correct detections. The level uses a single screen and a fixed platformer mechanic. Projects are held in the current browser session and are not saved after a refresh. Images are processed locally.
