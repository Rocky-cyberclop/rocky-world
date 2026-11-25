import type * as Phaser from 'phaser';
import { canvasBox, isDocked } from './overlay';

/**
 * One place that decides where things go on screen. Every overlay (speech bubble, question menu, ...)
 * reads its space from here instead of guessing, and re-reads it when the layout changes.
 *
 *   phone upright ("docked"):     tablet / desktop / sideways ("floating"):
 *   ┌───────── top bar ─────────┐ ┌──────── top bar ────────┐
 *   │           room            │ │   room, bubbles float   │
 *   ├───────── panel ───────────┤ │   over it               │
 *   │  dialog text / menu       │ │                         │
 *   ├───────── controls ────────┤ │ (controls in corners)   │
 *   └───────────────────────────┘ └─────────────────────────┘
 */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LayoutInfo {
  mode: 'docked' | 'floating';
  /** the game canvas on the page, plus its scale (page px per native px) */
  room: Box & { scale: number };
  /** free area under the room and above the touch controls (used in docked mode) */
  panel: Box;
}

/** Fired when something changes the free space without a window resize (controls hidden, menu opened, ...). */
export const LAYOUT_EVENT = 'layout:change';
export const notifyLayout = (): void => void window.dispatchEvent(new Event(LAYOUT_EVENT));

const GAP = 10;

export function getLayout(game: Phaser.Game): LayoutInfo {
  const room = canvasBox(game);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const safe = safeArea();

  // the panel ends above the touch controls when they are showing, else at the bottom of the screen
  let bottom = vh - safe.bottom - GAP;
  for (const el of document.querySelectorAll<HTMLElement>('.joystick, .touch-a')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) bottom = Math.min(bottom, r.top - GAP); // width 0 = hidden
  }
  const left = 12 + safe.left;
  const top = room.top + room.height + GAP;
  const panel: Box = {
    left,
    top,
    width: Math.max(160, vw - left - 12 - safe.right),
    height: Math.max(96, bottom - top),
  };
  return { mode: isDocked() ? 'docked' : 'floating', room, panel };
}

/** Call `cb` whenever the layout may have changed (resize, rotation, controls shown/hidden, menu opened). */
export function onLayoutChange(game: Phaser.Game, cb: () => void): () => void {
  game.scale.on('resize', cb);
  window.addEventListener(LAYOUT_EVENT, cb);
  return () => {
    game.scale.off('resize', cb);
    window.removeEventListener(LAYOUT_EVENT, cb);
  };
}

/** Notch / home-bar insets in px (from the --safe-* CSS variables in style.css). */
function safeArea(): { top: number; right: number; bottom: number; left: number } {
  const css = getComputedStyle(document.documentElement);
  const read = (side: string) => parseFloat(css.getPropertyValue(`--safe-${side}`)) || 0;
  return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') };
}
