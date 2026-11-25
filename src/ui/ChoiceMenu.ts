import * as Phaser from 'phaser';
import { getLayout, onLayoutChange } from './Layout';
import { uiRoot } from './overlay';

export interface MenuOption {
  label: string;
  /** shown with a tick (e.g. a question already asked) */
  done?: boolean;
}

/**
 * A list of choices in a white box at the right side of the room (the visitor's "question card").
 * Mouse: click. Keyboard: ↑/↓ (or W/S) + Enter/E/Space, 1–9 to pick directly, Esc = close (resolves null).
 */
export class ChoiceMenu {
  private el?: HTMLDivElement;
  private offLayout?: () => void;

  constructor(private readonly scene: Phaser.Scene, private readonly fontSize: number) {
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.close());
  }

  /**
   * `prompt`: what the speaker just said (e.g. "What would you like to know?"). Phones show it at the
   * top of the sheet, because the speech bubble is hidden while the sheet is open (no room for both).
   */
  open(title: string, options: MenuOption[], prompt?: string): Promise<number | null> {
    this.close();
    const el = document.createElement('div');
    el.className = 'choice-menu';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', title);
    const head = document.createElement('div');
    head.className = 'choice-title';
    head.textContent = title;
    el.append(head);
    if (prompt) {
      const p = document.createElement('div');
      p.className = 'choice-prompt';
      p.textContent = prompt;
      el.append(p);
    }

    const buttons = options.map((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-btn' + (o.done ? ' done' : '');
      b.setAttribute('role', 'menuitem');
      b.textContent = o.label;
      el.append(b);
      b.addEventListener('mouseenter', () => select(i));
      return b;
    });
    let active = 0;
    const select = (i: number) => {
      active = (i + buttons.length) % buttons.length;
      buttons.forEach((b, j) => b.classList.toggle('active', j === active));
    };
    select(0);

    this.el = el;
    uiRoot().append(el);
    this.layout();
    this.offLayout = onLayoutChange(this.scene.game, () => this.layout());

    return new Promise((resolve) => {
      const finish = (v: number | null) => {
        window.removeEventListener('keydown', onKey, true);
        this.close();
        resolve(v);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.repeat) return;
        const k = e.key;
        const n = Number(k);
        if (k === 'ArrowUp' || k === 'w' || k === 'W') select(active - 1);
        else if (k === 'ArrowDown' || k === 's' || k === 'S') select(active + 1);
        else if (k === 'Enter' || k === ' ' || k === 'e' || k === 'E') finish(active);
        else if (k === 'Escape') finish(null);
        else if (Number.isInteger(n) && n >= 1 && n <= buttons.length) finish(n - 1);
        else return;
        e.preventDefault(); // tell other listeners (interaction prompt) this key is used
      };
      buttons.forEach((b, i) =>
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          finish(i);
        }),
      );
      window.addEventListener('keydown', onKey, true);
      this.cleanup = () => window.removeEventListener('keydown', onKey, true);
    });
  }

  close(): void {
    this.cleanup?.();
    this.cleanup = undefined;
    this.offLayout?.();
    this.offLayout = undefined;
    document.body.classList.remove('sheet-open');
    this.el?.remove();
    this.el = undefined;
  }

  private cleanup?: () => void;

  /** Right side of the room, vertically around the middle; scales with the canvas. Phones held upright: a bottom sheet. */
  private layout(): void {
    const el = this.el;
    if (!el) return;
    const st = el.style;
    const info = getLayout(this.scene.game);
    const docked = info.mode === 'docked';
    el.classList.toggle('choice-sheet', docked);
    // phones: the docked speech bubble hides while the sheet is open (see body.sheet-open in style.css)
    document.body.classList.toggle('sheet-open', docked);

    if (docked) {
      // fill the panel under the room, from the bottom up (scrolls if the list is long)
      const p = info.panel;
      st.fontSize = '';
      st.padding = '';
      st.maxWidth = '';
      st.top = '';
      st.left = `${p.left}px`;
      st.width = `${p.width}px`;
      st.bottom = `${window.innerHeight - (p.top + p.height)}px`;
      st.maxHeight = `${p.height}px`;
      return;
    }
    const box = info.room;
    const s = box.scale;
    st.width = '';
    st.bottom = '';
    st.maxHeight = '';
    st.fontSize = `${Math.max(14, this.fontSize * s)}px`;
    st.padding = `${Math.max(8, 2.5 * s)}px ${Math.max(10, 3.5 * s)}px`;
    st.maxWidth = `${Math.max(Math.min(box.width * 0.6, 78 * s), Math.min(240, window.innerWidth - 16))}px`;
    st.left = '';
    st.right = `${Math.max(8, window.innerWidth - (box.left + box.width) + 6 * s)}px`;
    st.top = `${box.top + 58 * s}px`;
  }
}
