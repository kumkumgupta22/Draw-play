import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import type { Item } from './level';

type Controls = { left: boolean; right: boolean; jump: boolean };
type Status = 'playing' | 'won' | 'fell';

export function Game({ items }: { items: Item[] }) {
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<Controls>({ left: false, right: false, jump: false });
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<Status>('playing');
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!host.current) return;
    setScore(0); setStatus('playing');
    const level = items.map(i => ({ ...i }));
    const platforms = level.filter(i => i.kind === 'platform');
    if (!platforms.length) platforms.push({ id: -1, kind: 'platform', x: 20, y: 375, w: 760, h: 25 });
    const start = level.find(i => i.kind === 'player');
    const goal = level.find(i => i.kind === 'goal') ?? { x: 735, y: 310, w: 35, h: 65 };
    const spawnX = start ? Math.max(15, Math.min(785, start.x + start.w / 2)) : 45;
    const spawnY = start ? Math.max(15, start.y + start.h / 2) : 320;
    let coins = 0, ended = false;
    class LevelScene extends Phaser.Scene {
      player!: Phaser.GameObjects.Arc;
      body!: Phaser.Physics.Arcade.Body;
      cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
      keys!: Record<string, Phaser.Input.Keyboard.Key>;
      create() {
        const bg = this.add.graphics();
        bg.fillStyle(0xe9e5ff).fillRect(0, 0, 800, 440);
        bg.lineStyle(1, 0xdad4f4, .8);
        for (let x = 0; x < 800; x += 24) bg.lineBetween(x, 0, x, 440);
        for (let y = 0; y < 440; y += 24) bg.lineBetween(0, y, 800, y);
        bg.fillStyle(0xd8d0f5).fillEllipse(90, 425, 330, 130).fillEllipse(400, 448, 400, 160).fillEllipse(735, 425, 320, 130);
        bg.fillStyle(0xffffff, .8).fillRoundedRect(75, 58, 78, 15, 8).fillRoundedRect(96, 49, 35, 20, 10);
        bg.fillRoundedRect(535, 76, 94, 16, 8).fillRoundedRect(558, 65, 42, 23, 11);
        const solids = this.physics.add.staticGroup();
        for (const p of platforms) {
          const x = p.x + p.w / 2, y = p.y + p.h / 2;
          const block = this.add.rectangle(x, y, p.w, p.h, 0x38344e).setStrokeStyle(2, 0x252238);
          solids.add(block);
          const trim = this.add.graphics();
          trim.lineStyle(3, 0x8d82c6).lineBetween(p.x + 2, p.y + 3, p.x + p.w - 2, p.y + 3);
        }
        const hazards = this.physics.add.staticGroup();
        for (const h of level.filter(i => i.kind === 'hazard')) {
          this.add.triangle(h.x + h.w / 2, h.y + h.h / 2, 0, h.h, h.w / 2, 0, h.w, h.h, 0xef6257).setStrokeStyle(2, 0x9e373c);
          const hit = this.add.rectangle(h.x + h.w / 2, h.y + h.h * .65, h.w * .7, h.h * .65, 0x000000, 0);
          hazards.add(hit);
        }
        const pickups = this.physics.add.staticGroup();
        for (const c of level.filter(i => i.kind === 'coin')) {
          const coin = this.add.circle(c.x + c.w / 2, c.y + c.h / 2, Math.max(5, Math.min(c.w, c.h) / 2), 0xf5c848).setStrokeStyle(3, 0xb78320);
          pickups.add(coin);
        }
        const gx = goal.x + goal.w / 2, gy = goal.y + goal.h / 2;
        this.add.rectangle(gx - 9, gy, 4, goal.h, 0x34304c);
        this.add.triangle(gx + 4, goal.y + 12, 0, 0, 25, 7, 0, 21, 0x58b978).setStrokeStyle(2, 0x33764b);
        const finish = this.physics.add.staticGroup();
        finish.add(this.add.rectangle(gx, gy, Math.max(20, goal.w), Math.max(25, goal.h), 0, 0));
        this.player = this.add.circle(spawnX, spawnY, 14, 0x5b8ff2).setStrokeStyle(3, 0x2f4d9a);
        this.physics.add.existing(this.player);
        this.body = this.player.body as Phaser.Physics.Arcade.Body;
        this.body.setCircle(14).setBounce(0).setCollideWorldBounds(true);
        this.physics.world.setBounds(0, 0, 800, 440, true, true, true, false);
        this.physics.add.collider(this.player, solids);
        this.physics.add.overlap(this.player, pickups, (_p, coin) => {
          (coin as Phaser.GameObjects.GameObject).destroy(); coins++; setScore(coins);
        });
        const end = (s: Status) => { if (!ended) { ended = true; this.physics.pause(); setStatus(s); } };
        this.physics.add.overlap(this.player, hazards, () => end('fell'));
        this.physics.add.overlap(this.player, finish, () => end('won'));
        this.cursors = this.input.keyboard!.createCursorKeys();
        this.keys = this.input.keyboard!.addKeys('A,D,W') as Record<string, Phaser.Input.Keyboard.Key>;
      }
      update() {
        if (ended) return;
        const c = controls.current;
        const left = this.cursors.left.isDown || this.keys.A.isDown || c.left;
        const right = this.cursors.right.isDown || this.keys.D.isDown || c.right;
        this.body.setVelocityX(left ? -230 : right ? 230 : 0);
        const jump = this.cursors.space.isDown || this.cursors.up.isDown || this.keys.W.isDown || c.jump;
        if (jump && (this.body.blocked.down || this.body.touching.down)) this.body.setVelocityY(-425);
        if (this.player.y > 465) { ended = true; this.physics.pause(); setStatus('fell'); }
      }
    }
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent: host.current, width: 800, height: 440,
      backgroundColor: '#e9e5ff', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 850 }, debug: false } },
      scene: LevelScene, audio: { noAudio: true }
    });
    return () => { game.destroy(true); controls.current = { left: false, right: false, jump: false }; };
  }, [items, run]);

  const touch = (key: keyof Controls, value: boolean) => { controls.current[key] = value; };
  return <div className="game-wrap">
    <div className="game-hud"><span>● LIVE LEVEL</span><span>Coins {score} / {items.filter(i => i.kind === 'coin').length}</span></div>
    <div className="game-stage">
      <div ref={host} className="game-canvas" />
      {status !== 'playing' && <div className="game-overlay">
        <strong>{status === 'won' ? 'Level complete!' : 'Try again!'}</strong>
        <span>{status === 'won' ? `You collected ${score} coins.` : 'Jump over the hazards to reach the flag.'}</span>
        <button className="primary" onClick={() => setRun(r => r + 1)}>Play again</button>
      </div>}
    </div>
    <div className="game-controls">
      <span>Move <kbd>←</kbd> <kbd>→</kbd> or A / D · Jump <kbd>Space</kbd></span>
      <div className="touch-buttons">
        {([['left', '←'], ['right', '→'], ['jump', 'Jump']] as const).map(([key, label]) =>
          <button key={key} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); touch(key, true); }}
            onPointerUp={() => touch(key, false)} onPointerCancel={() => touch(key, false)}>{label}</button>)}
      </div>
      <button className="text-button" onClick={() => setRun(r => r + 1)}>↻ Restart</button>
    </div>
  </div>;
}
