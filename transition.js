import Loader from "./index.js";
import { itemSettings, offset, prepare, progress } from "./effects.js";

function targets(root, mode, options) {
  const items = [];
  const children = Array.from(root.children);
  for (const [group, child] of children.entries()) {
    if (child.matches(".pageLoader")) continue;
    const settings = JSON.parse(child.dataset.ft || "{}");
    if (settings.ignore) continue;
    const split = options.splitChildren || (mode === "page" && !child.dataset.ft && child.querySelector("[data-ft]"));
    const parts = split ? Array.from(child.children) : [child];
    for (const [index, source] of parts.entries()) {
      const effects = JSON.parse(source.dataset.ft || "{}");
      if (effects.ignore) continue;
      const image = effects.image || source.matches("img");
      const type = image ? "image" : source.localName;
      const explicit = Object.values(effects).find(effect => effect.id != null);
      const id = explicit?.id ?? settings.item?.id ?? source.dataset.key ?? source.id;
      const key = id === "" ? undefined : JSON.stringify([id, explicit ? 0 : index]);
      const typeText = !source.querySelector("[data-ft]") && !source.dataset.ft && options.typing !== false;
      items.push({ source, type, key, group, index, typeText, include: mode !== "page" });
    }
  }
  return items;
}

// A custom target can sit several levels below its Item. Count parts of
// the same type within that item, independently of the order of the cards.
function customTargets(targets) {
  if (!targets) return null;

  const counts = new Map();
  return Array.from(targets, target => {
    if (target.key != null) return target;

    const { source } = target;
    const marker = JSON.parse(source.dataset.ft || "{}");
    const explicit = Object.values(marker).find(effect => effect.id != null);
    const id = explicit?.id ?? itemSettings(source)?.id;
    if (id == null) return target;

    const type = target.type ?? (source.matches("img") ? "image" : "text");
    const group = JSON.stringify([id, type]);
    const index = counts.get(group) ?? 0;
    counts.set(group, index + 1);

    return { ...target, key: JSON.stringify([id, type, index]) };
  });
}

export default class Transition extends Loader {
  constructor(root, mode, options) {
    const getTargets = options.getTargets
      ? element => customTargets(options.getTargets(element))
      : () => targets(root, mode, options);
    const container = mode === "page" ? undefined : root;
    super({ ...options, container, getTargets });
    this.root = root;
    this.mode = mode;
    this.hiddenItems = new Map();
    this.layer.inert = true;

    if (mode === "list") this.layer.style.overflow = "visible";
  }

  start() {
    super.start();
    if (this.stopped) return;
    for (const item of this.current.items) prepare(item);
    clearTimeout(this.timeout);
    this.timeout = setTimeout(this.stop, this.timeoutLength());

    this.options.onStart?.();
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(this.onScroll);
      this.observer.observe(this.root);
    }
  }

  hide(page) {
    for (const item of page.items) {
      const { source } = item;
      item.opacity = source.style.opacity;
      this.hiddenItems.set(source, source.style.opacity);
      source.style.opacity = 0;
    }
  }

  commit() {
    if (this.stopped) return;
    this.changePage();
    if (this.stopped) return;
    if (this.container && this.options.background !== "transparent") this.hide(this.next);
    for (const item of this.next.items) {
      prepare(item);
      this.observer?.observe(item.source);
    }
    for (const item of this.items) {
      const { from, to } = item;
      if (item.retained) {
        item.shared = item.type === "image" || item.sameText;
        from.shared = to.shared = item.shared;
        item.resuming = from.redirected;
        item.retained = item.shared;
        if (item.type === "image") item.swap = this.swap;
      }
      if (from) {
        from.leaving = !item.shared;
        from.paired = !!to;
      }
      if (to) to.paired = !!from;
    }
    this.updateSwap();
  }

  toggle(open) {
    if (this.current) {
      this.options.onCancel?.();
      this.swapped = false;
      this.options.onStart?.();
    }
    this.root.inert = !open;
    this.setOpen(open);
    if (!this.stopped && !this.hiddenItems.size) {
      this.hide(this.current);
      this.updateSlide(0);
    }
  }

  positions() {
    if (this.stopped) return;
    const positions = new Map();
    const area = this.layer.getBoundingClientRect();
    for (const item of this.items) {
      const visible = !item.from || item.to?.frame.opacity > .5 ? item.to : item.from;
      if (!visible || visible.key === undefined) continue;
      const bounds = visible.element.getBoundingClientRect();
      const x = bounds.left - area.left + bounds.width / 2;
      const y = bounds.top - area.top + bounds.height / 2;
      const position = { x, y };
      if (item.shared) {
        // Resume at the size on screen, including the lift, without counting rotation.
        const scale = item.from.frame.scale;
        position.startWidth = parseFloat(visible.element.style.width) * scale;
        position.startHeight = parseFloat(visible.element.style.height) * scale;
        position.fontSize = parseFloat(getComputedStyle(visible.element).fontSize) * scale;
      }
      positions.set(visible.key, position);
    }
    return positions;
  }

  redirect(positions) {
    if (!positions || this.stopped) return;
    for (const item of this.current.items) {
      const position = positions.get(item.key);
      if (position) {
        Object.assign(item, position);
        item.redirected = true;
      }
    }
  }

  notifySwap() {
    if (this.swapped) return;
    this.swapped = true;
    this.options.onSwap?.();
  }

  updateSwap() {
    super.updateSwap();
    if (!this.stopped && this.time >= this.swap) this.notifySwap();
  }

  updateSlide(elapsed) {
    super.updateSlide(elapsed);
    if (this.stopped) return;
    const direction = this.options.direction ?? "top";
    if (direction !== "top") {
      const hidden = 100 * Math.pow(1 - progress(this.slide / .4), 2.2);
      const [x, y] = offset(direction, hidden);
      this.root.style.transform = 'translate(' + x + '%,' + y + '%)';
      this.root.style.clipPath = "none";
    }
    if (this.transform) this.root.style.transform += " " + this.transform;
    if (this.open ? this.slide >= .5 : this.slide <= .5) this.notifySwap();
  }

  updateItem(item, index, fade, reveal) {
    const { from, to } = item;
    const strength = this.strength;
    this.strength = (from || to).settings?.strength ?? strength;
    if (item.shared && (this.mode === "page" || item.resuming)) {
      const duration = this.release + this.returnTime;
      const t = progress(this.time / duration);
      const travel = t * t * (3 - 2 * t);
      const frame = from.frame;
      this.float(from, index, t, Math.sin(t * Math.PI));
      frame.x = from.x + (to.x - from.x) * travel + frame.driftX;
      frame.y = from.y + (to.y - from.y) * travel + frame.driftY;
      frame.opacity = 1;
      this.moveShared(item, frame, travel);
    } else {
      super.updateItem(item, index, fade, reveal);
    }
    this.strength = strength;
  }

  // Resize the box itself so the browser can wrap text and apply object-fit.
  // Switch to the destination styles during travel, before the real DOM takes over.
  moveShared({ from, to }, frame, travel) {
    const startWidth = from.startWidth ?? from.width / from.scale;
    const startHeight = from.startHeight ?? from.height / from.scale;
    const endWidth = to.width / to.scale;
    const endHeight = to.height / to.scale;

    const width = startWidth + (endWidth - startWidth) * travel;
    const height = startHeight + (endHeight - startHeight) * travel;

    if (from.settings?.resize === "stretch") {
      this.move(from, frame);
      const scaleX = width * from.scale / from.width;
      const scaleY = height * from.scale / from.height;
      from.element.style.transform += ' scale(' + scaleX + ',' + scaleY + ')';
      return;
    }

    const arriving = travel >= .5;
    const visible = arriving ? to : from;
    const hidden = arriving ? from : to;
    hidden.element.style.opacity = 0;
    to.frame.opacity = arriving ? 1 : 0;

    const style = visible.element.style;
    style.boxSizing = "border-box";
    style.width = width + "px";
    style.height = height + "px";

    if (from.fontSize !== to.fontSize) {
      const size = from.fontSize + (to.fontSize - from.fontSize) * travel;
      style.fontSize = size + "px";
    }

    // Changing the dimensions moves the center of the copy.
    frame.x -= (width - visible.width / visible.scale) / 2;
    frame.y -= (height - visible.height / visible.scale) / 2;
    this.move(visible, frame);
  }

  move(item, frame) {
    super.move(item, frame);
    if (item.baseTransform) item.element.style.transform += " " + item.baseTransform;
    if (item.alpha !== undefined) item.element.style.opacity = frame.opacity * item.alpha;
    if (!item.effects || item.shared) return;
    const style = item.element.style;

    const menu = this.mode === "menu";
    const leaving = menu ? !this.open : item.leaving;
    let duration = this.release + this.returnTime;
    let time = this.time;
    if (menu) {
      duration = this.open ? this.options.enterTime ?? .96 : this.options.exitTime ?? .435;
      time = (this.open ? this.slide : 1 - this.slide) * duration;
    }
    if (!menu && this.next) {
      // Finish erasing while the outgoing copy is still visible.
      if (leaving) duration *= item.paired ? .43 : .5;
      else {
        const start = duration * (item.paired ? .43 : .28);
        time -= start;
        duration -= start;
      }
    }
    const phase = leaving ? item.settings?.exit : item.settings?.enter;
    if (phase) {
      const t = progress(time / duration);
      const visible = leaving ? 1 - t : t;
      if (phase.fade) style.opacity = Number(style.opacity) * visible;
      if (phase.slide) {
        const [x, y] = offset(phase.slide, (phase.distance ?? 60) * (1 - visible));
        style.transform += ' translate(' + x + 'px,' + y + 'px)';
      }
    }
    for (const effect of item.effects) effect.update(time, duration, leaving, effect.root);
  }

  timeoutLength() {
    const duration = this.liftTime + this.swapTime + this.returnTime;
    const longest = Math.max(duration, this.options.enterTime ?? 0, this.options.exitTime ?? 0);
    return Math.max(8000, longest * 1000 + 2000);
  }

  pause() {
    if (this.stopped || this.paused) return;
    this.paused = performance.now();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timeout);
  }

  resume() {
    if (!this.paused || this.stopped) return;
    this.started += performance.now() - this.paused;
    this.paused = null;
    this.timeout = setTimeout(this.stop, this.timeoutLength());
    this.frame = requestAnimationFrame(this.update);
  }

  finish() {
    if (!this.stopped) this.notifySwap();
    this.stop();
  }

  cancel() {
    this.cancelled = true;
    this.stop();
  }

  stop() {
    if (this.stopped) return;
    if (!this.cancelled) this.notifySwap();
    this.observer?.disconnect();
    for (const [source, opacity] of this.hiddenItems) source.style.opacity = opacity;
    if (this.mode === "menu") {
      this.root.hidden = !this.open;
      this.root.inert = !this.open;
    }
    super.stop();
    if (this.cancelled) this.options.onCancel?.();
    else this.options.onComplete?.();
  }
}
