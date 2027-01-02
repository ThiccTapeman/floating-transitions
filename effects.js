import { getLetters } from "./loaderItems.js";

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : null;

export function progress(value) {
  return Math.max(0, Math.min(1, value));
}

export function offset(direction, distance) {
  switch (direction) {
    case "left": return [-distance, 0];
    case "right": return [distance, 0];
    case "bottom": return [0, distance];
    default: return [0, -distance];
  }
}

function amount(options, time, duration) {
  const elapsed = time - (options.delay ?? 0);
  return progress(elapsed / Math.max(.001, options.duration ?? duration));
}

function interpolate(options, value, start, end) {
  const from = options.from ?? start;
  const to = options.to ?? end;
  return from + (to - from) * value;
}

function letters(element, options) {
  const write = getLetters(element, segmenter);
  if (!write) return;
  const text = element.textContent;
  const count = segmenter ? Array.from(segmenter.segment(text)).length : Array.from(text).length;
  return (time, duration, leaving) => {
    if (leaving && options.eraseOnExit === false) return;
    const speed = leaving ? options.eraseSpeed : options.speed;
    const length = speed ? count * speed / 1000 : duration;
    const value = amount(options, time, length);
    write(leaving ? 1 - value : value);
  };
}

// Only touch the inert copies. The original text stays available to screen readers.
export function effectsFor(element, settings, group) {
  const { type, fade, scale, slide, blur, float } = settings;
  const write = type && letters(element, type);
  const style = element.style;
  const { transform, filter, opacity } = style;
  if (scale?.origin) style.transformOrigin = scale.origin;

  return (time, duration, leaving, root) => {
    const base = root ? style.transform : transform;
    const alpha = root ? Number(style.opacity) : Number(opacity || 1);
    let movement = base;
    const value = options => {
      const delay = group * (options.stagger ?? 0);
      const t = amount(options, time - delay, duration);
      return leaving ? 1 - t : t;
    };

    if (write) write(time - group * (type.stagger ?? 0), duration, leaving);
    if (fade) style.opacity = alpha * interpolate(fade, value(fade), 0, 1);
    if (slide) {
      const distance = (slide.distance ?? 48) * (1 - value(slide));
      const [x, y] = offset(slide.from, distance);
      movement += ' translate(' + x + 'px,' + y + 'px)';
    }
    if (float) {
      const t = value(float);
      const lift = Math.sin(t * Math.PI) * (float.strength ?? 1);
      const fall = (float.gravity ?? 1) * t * (1 - t);
      const [x, y] = offset(float.direction, lift * 24);
      movement += ' translate(' + x + 'px,' + (y + fall * 16) + 'px)';
    }
    if (scale) movement += ' scale(' + interpolate(scale, value(scale), .8, 1) + ')';
    if (blur) {
      const pixels = interpolate(blur, value(blur), 8, 0);
      style.filter = filter + ' blur(' + pixels + 'px)';
    }
    if (movement !== base) style.transform = movement;
  };
}

export function prepare(item) {
  const root = item.element;
  item.baseTransform = item.source.style.transform;
  item.alpha = Number((item.opacity ?? item.source.style.opacity) || 1);
  const elements = [root, ...root.querySelectorAll("[data-ft]")];
  item.effects = [];
  const card = item.source.parentElement?.closest("[data-ft]");
  if (card && !card.closest(".pageLoader")) {
    item.settings = JSON.parse(card.dataset.ft).item;
  }
  for (const element of elements) {
    if (!element.dataset.ft) continue;
    const settings = JSON.parse(element.dataset.ft);
    if (settings.ignore) continue;
    if (element === root) item.settings = settings.item ?? item.settings;
    const update = effectsFor(element, settings, item.group);
    item.effects.push({ update, root: element === root });
  }
}
