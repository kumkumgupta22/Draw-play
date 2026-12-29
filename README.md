# Draw & Play

Draw & Play turns paper drawings and on-screen sketches into playable 2D games. The app runs in a mobile or desktop browser using React, TypeScript, Vite and Phaser.

## Run locally

Install a current Node.js LTS release, then run the following from this folder.

```sh
npm install
npm run dev
```

Open the local address printed in the terminal. To try a phone on the same Wi-Fi, use the Network address printed by Vite. The hosted version is at [draw-and-play.vercel.app](https://draw-and-play.vercel.app).

## Create a level

1. Choose Platformer, Maze or Racer. Each mode has an example layout.
2. Upload a photo, use the camera, or select **Draw here** to sketch on the canvas.
3. Choose Color coded or AI pencil shapes and rescan if needed.
4. Review the detected objects. Select a region to move it, change its type, resize it or delete it. Add missing objects from the object list.
5. Select **Generate level** to play.

For color-coded drawings, use blue for the player, black horizontal rectangles for platforms or walls, yellow for coins, red for hazards and green for the finish. AI pencil mode uses a small trained neural network to classify simple circles, rectangles, triangles and flags. The first circle becomes the player and later circles become coins. Check its results and correct labels as needed.

Platformer uses arrow keys or A/D to move and Space, Up or W to jump. Maze uses arrow keys or WASD to move. Racer uses Up/W to accelerate, Down/S to brake and Left/A or Right/D to steer. Touch controls are shown beneath each game.

## Projects and sharing

**Save project** stores the level and drawing in the current browser. Open saved work from **Library**. **Share level** creates a link containing the game layout and name, excluding the original photo. Level files can also be downloaded from the share dialog and imported through the library.

Projects are stored on the device. Clearing browser data removes local projects. Use **Library → Export library** and import the file on another device to transfer saved projects and drawings. There are no cloud accounts or automatic cross-device sync.

**Library → Cloud templates** loads starter levels from the Draw & Play Supabase project. Templates can be opened and saved locally.

## Verification

```sh
npm run build
npx playwright install chromium
npm run test:smoke
npm run train:shapes
```

The smoke test starts a local server and checks scanning, drawing, all three game modes, project saving, sharing and a mobile-sized layout. Set `CHROME_PATH` to use an existing Chrome executable.

## Recognition limits

Recognition runs on the device. Color mode uses segmentation. Pencil mode uses a neural network trained on procedurally generated shapes, with a geometric fallback for low-confidence predictions. The training script is reproducible and the trained weights are included. Synthetic test accuracy does not measure accuracy on real photos. Complex illustrations, shadows and overlapping shapes may need manual correction.
