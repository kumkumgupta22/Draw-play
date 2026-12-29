import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import type { Item } from './level';
import type { Mode } from './modes';

type Direction = 'up' | 'down' | 'left' | 'right';
export function TopDown({ items, mode }: { items: Item[]; mode: Exclude<Mode, 'platformer'> }) {
  const host = useRef<HTMLDivElement>(null);
  const input = useRef<Record<Direction, boolean>>({ up: false, down: false, left: false, right: false });
  const [run, setRun] = useState(0);
  const [won, setWon] = useState(false);
  const [lost, setLost] = useState(false);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!host.current) return;
    setWon(false); setLost(false); setScore(0); setSeconds(0);
    const start = items.find(i => i.kind === 'player');
    const goal = items.find(i => i.kind === 'goal') ?? { x: 740, y: 365, w: 30, h: 30 };
    let ended = false, speed = 0, heading = -Math.PI / 2, collected = 0;
    class Scene extends Phaser.Scene {
      player!: Phaser.GameObjects.Arc;
      body!: Phaser.Physics.Arcade.Body;
      keys!: Record<string, Phaser.Input.Keyboard.Key>;
      cursor!: Phaser.Types.Input.Keyboard.CursorKeys;
      nose!: Phaser.GameObjects.Triangle;
      create() {
        const bg = this.add.graphics();
        bg.fillStyle(mode === 'maze' ? 0xe8f4ed : 0xe5e1f7).fillRect(0, 0, 800, 440);
        bg.lineStyle(1, mode === 'maze' ? 0xd1e5d9 : 0xd0c9eb, .9);
        for (let x = 0; x < 800; x += 20) bg.lineBetween(x, 0, x, 440);
        for (let y = 0; y < 440; y += 20) bg.lineBetween(0, y, 800, y);
        const walls = this.physics.add.staticGroup();
        for (const w of items.filter(i => i.kind === 'platform')) {
          walls.add(this.add.rectangle(w.x+w.w/2, w.y+w.h/2, w.w, w.h, 0x40395c).setStrokeStyle(1, 0x27233d));
        }
        const pickups = this.physics.add.staticGroup();
        for (const c of items.filter(i => i.kind === 'coin')) {
          pickups.add(this.add.circle(c.x+c.w/2, c.y+c.h/2, Math.max(5, Math.min(c.w,c.h)/2), 0xf5c848).setStrokeStyle(2, 0xb78320));
        }
        const hazards = this.physics.add.staticGroup();
        for (const h of items.filter(i => i.kind === 'hazard')) {
          hazards.add(this.add.rectangle(h.x+h.w/2, h.y+h.h/2, h.w, h.h, 0xef6257).setStrokeStyle(2, 0xa83e38));
        }
        const gx = goal.x+goal.w/2, gy = goal.y+goal.h/2;
        const finish = this.physics.add.staticGroup();
        finish.add(this.add.rectangle(gx, gy, Math.max(18,goal.w), Math.max(18,goal.h), 0x61b77b).setStrokeStyle(3, 0x347a60));
        const x = start ? start.x+start.w/2 : 55, y = start ? start.y+start.h/2 : 220;
        this.player = this.add.circle(x, y, 10, 0x5b8ff2).setStrokeStyle(2, 0x2f4d9a);
        this.physics.add.existing(this.player);
        this.body = this.player.body as Phaser.Physics.Arcade.Body;
        this.body.setCircle(10).setCollideWorldBounds(true);
        this.nose = this.add.triangle(x, y, 0, 0, 9, 4, 0, 8, 0xffffff);
        this.physics.add.collider(this.player, walls);
        this.physics.add.overlap(this.player, pickups, (_p, c) => {
          (c as Phaser.GameObjects.GameObject).destroy(); setScore(++collected);
        });
        const end = (success: boolean) => {
          if (ended) return;
          ended = true; this.physics.pause();
          if (success) setWon(true); else setLost(true);
        };
        this.physics.add.overlap(this.player, hazards, () => end(false));
        this.physics.add.overlap(this.player, finish, () => end(true));
        this.cursor = this.input.keyboard!.createCursorKeys();
        this.keys = this.input.keyboard!.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
        const began = this.time.now;
        this.time.addEvent({ delay: 100, loop: true, callback: () => {
          if (!ended) setSeconds((this.time.now-began)/1000);
        }});
      }
      update(_time: number, delta: number) {
        if (ended) return;
        const c = input.current, dt = Math.min(delta, 50)/1000;
        const up = this.cursor.up.isDown || this.keys.W.isDown || c.up;
        const down = this.cursor.down.isDown || this.keys.S.isDown || c.down;
        const left = this.cursor.left.isDown || this.keys.A.isDown || c.left;
        const right = this.cursor.right.isDown || this.keys.D.isDown || c.right;
        if (mode === 'maze') {
          const v = new Phaser.Math.Vector2(Number(right)-Number(left), Number(down)-Number(up)).normalize().scale(145);
          this.body.setVelocity(v.x, v.y);
          if (v.lengthSq()) heading = v.angle();
        } else {
          speed = Phaser.Math.Clamp(speed + (Number(up)-Number(down))*340*dt, -90, 220);
          if (!up && !down) speed *= Math.pow(.94, dt*60);
          heading += (Number(right)-Number(left))*3.2*dt*(speed < 0 ? -1 : 1)*Math.min(1,Math.abs(speed)/65);
          this.body.setVelocity(Math.cos(heading)*speed, Math.sin(heading)*speed);
          if (this.body.blocked.none === false || this.body.touching.none === false) speed *= .85;
        }
        this.nose.setPosition(this.player.x+Math.cos(heading)*5, this.player.y+Math.sin(heading)*5).setRotation(heading);
      }
    }
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent: host.current, width: 800, height: 440,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
      scene: Scene, audio: { noAudio: true }
    });
    return () => { game.destroy(true); input.current = { up: false, down: false, left: false, right: false }; };
  }, [items, mode, run]);
  return <div className="game-wrap">
    <div className="game-hud"><span>● {mode === 'maze' ? 'MAZE' : 'RACE'}</span><span>Coins {score} · {seconds.toFixed(1)}s</span></div>
    <div className="game-stage"><div className="game-canvas" ref={host}/>
      {(won || lost) && <div className="game-overlay"><strong>{won ? 'Level complete!' : 'Try again!'}</strong>
        <span>{won ? `Finished in ${seconds.toFixed(1)}s` : 'Avoid the red hazards.'}</span>
        <button className="primary" onClick={() => setRun(r => r+1)}>Play again</button></div>}
    </div>
    <div className="game-controls"><span>{mode === 'maze' ? 'Move with arrow keys or WASD' : 'Up to accelerate · Down to brake · Left / right to steer'}</span>
      <div className="touch-buttons">{([['left','←'],['up','↑'],['down','↓'],['right','→']] as const).map(([key,label]) =>
        <button key={key} aria-label={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); input.current[key] = true; }}
          onPointerUp={() => { input.current[key] = false; }} onPointerCancel={() => { input.current[key] = false; }}>{label}</button>)}</div>
      <button className="text-button" onClick={() => setRun(r => r+1)}>↻ Restart</button>
    </div>
  </div>;
}
