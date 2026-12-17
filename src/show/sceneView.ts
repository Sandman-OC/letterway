import { appleScene } from './scenes/apple.ts';
import { batScene } from './scenes/bat.ts';
import { cakeScene } from './scenes/cake.ts';
import { drumScene } from './scenes/drum.ts';
import { eggScene } from './scenes/egg.ts';
import { frogScene } from './scenes/frog.ts';
import { goalScene } from './scenes/goal.ts';
import { helicopterScene } from './scenes/helicopter.ts';
import { iglooScene } from './scenes/igloo.ts';
import { jellyScene } from './scenes/jelly.ts';
import { kangarooScene } from './scenes/kangaroo.ts';
import { lionScene } from './scenes/lion.ts';
import { monkeyScene } from './scenes/monkey.ts';
import { nestScene } from './scenes/nest.ts';
import { octopusScene } from './scenes/octopus.ts';
import { penguinScene } from './scenes/penguin.ts';
import { queenScene } from './scenes/queen.ts';
import { rocketScene } from './scenes/rocket.ts';
import type { Scene, SceneFactory } from './scenes/scene.ts';
import { snakeScene } from './scenes/snake.ts';
import { standInScene } from './scenes/standIn.ts';
import { trainScene } from './scenes/train.ts';
import { umbrellaScene } from './scenes/umbrella.ts';
import { volcanoScene } from './scenes/volcano.ts';
import { whaleScene } from './scenes/whale.ts';
import { xrayScene } from './scenes/xray.ts';
import { yoyoScene } from './scenes/yoyo.ts';
import { zebraScene } from './scenes/zebra.ts';
import { playSceneSound } from './sounds.ts';
import type { SceneId } from './words.ts';

const SCENES: Record<SceneId, SceneFactory> = {
  apple: appleScene,
  xray: xrayScene,
  'stand-in': standInScene,
  nest: nestScene,
  octopus: octopusScene,
  penguin: penguinScene,
  queen: queenScene,
  rocket: rocketScene,
  snake: snakeScene,
  train: trainScene,
  umbrella: umbrellaScene,
  volcano: volcanoScene,
  whale: whaleScene,
  yoyo: yoyoScene,
  zebra: zebraScene,
  bat: batScene,
  cake: cakeScene,
  drum: drumScene,
  egg: eggScene,
  frog: frogScene,
  goal: goalScene,
  helicopter: helicopterScene,
  igloo: iglooScene,
  jelly: jellyScene,
  kangaroo: kangarooScene,
  lion: lionScene,
  monkey: monkeyScene,
};

export interface SceneViewOptions {
  scene: SceneId;
  /** The letter, shown by the stand-in. */
  letter: string;
  /** The child's picture for the letter (an object URL), or null for none. */
  picture: string | null;
  /** The child's Sound effects setting, read as each sound plays so a change in the settings sheet takes effect at once. */
  effects: () => boolean;
}

/**
 * Plays one letter's scene in `svg`, driven by its own animation loop outside
 * React. Each started action is counted on the element's data-acted, and the
 * finale marks data-finale, so a round can be followed from outside.
 */
export class SceneView {
  private readonly svg: SVGSVGElement;
  private readonly root: SVGGElement;
  private readonly scene: Scene;
  private frameId = 0;
  private last = performance.now();
  private acted = 0;
  private idleWaiters: (() => void)[] = [];

  constructor(svg: SVGSVGElement, opts: SceneViewOptions) {
    this.svg = svg;
    svg.setAttribute('data-letter', opts.letter);
    this.root = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.appendChild(this.root);
    this.scene = SCENES[opts.scene](this.root, {
      picture: opts.picture,
      sound: (s) => playSceneSound(s, opts.effects()),
      started: (final) => {
        this.acted++;
        svg.dataset.acted = String(this.acted);
        if (final) svg.dataset.finale = 'playing';
      },
    });
    this.mark();
    this.scene.frame(this.last, 0);
    this.frameId = requestAnimationFrame(this.tick);
  }

  /** Queues one action; the round's last tracing plays the finale. */
  act(final: boolean): void {
    this.scene.act(final);
  }

  /** Back to the scene as it began, for a new round. */
  reset(): void {
    this.scene.reset();
    this.acted = 0;
    this.idleWaiters = [];
    this.mark();
  }

  /** Calls `done` once every queued action has played. */
  whenIdle(done: () => void): void {
    this.idleWaiters.push(done);
  }

  destroy(): void {
    cancelAnimationFrame(this.frameId);
    this.scene.reset();
    this.idleWaiters = [];
    this.root.remove();
  }

  private mark(): void {
    this.svg.dataset.acted = '0';
    delete this.svg.dataset.finale;
  }

  private readonly tick = (now: number): void => {
    // A long gap (the tab was hidden) moves particles one short step, not a leap.
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.scene.frame(now, dt);
    if (this.idleWaiters.length > 0 && this.scene.idle(now)) {
      const waiting = this.idleWaiters;
      this.idleWaiters = [];
      if (this.svg.dataset.finale) this.svg.dataset.finale = 'played';
      for (const w of waiting) w();
    }
    this.frameId = requestAnimationFrame(this.tick);
  };
}
