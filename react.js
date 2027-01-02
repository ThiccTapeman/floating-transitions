"use client";

import { Children, Component, cloneElement, createContext, createElement, forwardRef, isValidElement, useContext, useRef } from "react";
import Transition from "./transition.js";

const Settings = createContext({});
const Group = createContext({});
const Controls = createContext(null);

const presets = {
  default: {},
  gentle: { strength: .55, duration: 1.9 },
  snappy: { strength: .65, duration: .65, stagger: .035 },
  playful: { strength: 1.6, duration: 1.6 },
  minimal: { strength: 0, duration: .35, stagger: 0 },
};

export function TransitionProvider({ children, ...options }) {
  const value = { ...useContext(Settings), ...options };
  return createElement(Settings.Provider, { value }, children);
}

export function TransitionGroup({ children, ...options }) {
  const value = { ...useContext(Group), ...options };
  return createElement(Group.Provider, { value }, children);
}

/** Pass the result to a boundary's controls prop, or read it inside that boundary. */
export function useTransitionControls(independent = false) {
  const parent = useContext(Controls);
  const local = useRef(null);
  if (!local.current) {
    const controls = {
      owner: null,
      get state() {
        const run = controls.owner?.run;
        if (!run || run.stopped) return "idle";
        return run.paused ? "paused" : "running";
      },
      trigger() { controls.owner?.replay(); },
      pause() { controls.owner?.run?.pause(); },
      resume() { controls.owner?.run?.resume(); },
      skip() { controls.owner?.run?.finish(); },
      cancel() { controls.owner?.run?.cancel(); },
    };
    local.current = controls;
  }
  return independent ? local.current : parent || local.current;
}

// Nested effects on one element share a single measured box.
function marker(name) {
  function Marker({ children, as, effects = {}, ...options }) {
    const group = useContext(Group);
    const settings = { ...group, ...options };
    if (typeof settings.id === "bigint") settings.id = String(settings.id);
    const combined = { ...effects, [name]: settings };
    if (!as && isValidElement(children) && children.type?.transitionMarker) {
      return cloneElement(children, { effects: combined });
    }

    const props = { "data-ft": JSON.stringify(combined) };
    if (!as && isValidElement(children) && typeof children.type === "string") {
      return cloneElement(children, props);
    }
    const tag = name === "item" || typeof children === "object" ? "div" : "span";
    return createElement(as || tag, props, children);
  }
  Marker.transitionMarker = true;
  return Marker;
}

export const Item = marker("item");
export const TransitionType = marker("type");
export const TransitionFade = marker("fade");
export const TransitionSlide = marker("slide");
export const TransitionScale = marker("scale");
export const TransitionBlur = marker("blur");
export const TransitionFloat = marker("float");
export const TransitionImage = marker("image");
export const TransitionIgnore = marker("ignore");

function settings(props) {
  const { defaults, options, mode } = props;
  const preset = options.preset ?? defaults.preset ?? "default";
  const values = { ...presets[preset], ...defaults, ...options };
  if (mode === "list") values.background ??= "transparent";
  if (values.duration > 0) {
    const ratio = values.duration / 2.684;
    values.liftTime ??= .744 * ratio;
    values.swapTime ??= 1.35 * ratio;
    values.returnTime ??= .59 * ratio;
    values.enterTime ??= values.duration;
    values.exitTime ??= values.duration;
  }
  return values;
}

// A parent can render the same list again when opening a menu.
function sameChildren(before, after) {
  if (before === after) return true;
  const oldItems = Children.toArray(before);
  const newItems = Children.toArray(after);
  if (oldItems.length !== newItems.length) return false;
  return oldItems.every((item, index) => {
    const next = newItems[index];
    if (item === next) return true;
    if (!isValidElement(item) || !isValidElement(next)) return false;
    if (item.type !== next.type || item.key !== next.key) return false;
    const keys = new Set([...Object.keys(item.props), ...Object.keys(next.props)]);
    for (const key of keys) {
      if (key === "children" || key.startsWith("on")) continue;
      if (item.props[key] !== next.props[key]) return false;
    }
    return sameChildren(item.props.children, next.props.children);
  });
}

// React calls getSnapshotBeforeUpdate after rendering, before changing the DOM.
// This lets us measure the old layout even when a render was interrupted.
class Boundary extends Component {
  attach = node => {
    this.node = node;
    const ref = this.props.forwarded;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  componentDidMount() {
    this.props.controls.owner = this;
    if (this.props.mode === "menu") this.node.hidden = !this.props.open;
  }

  componentWillUnmount() {
    this.props.controls.owner = null;
    this.run?.cancel();
  }

  capture() {
    const previous = this.run?.positions();
    this.run?.cancel();
    const { mode } = this.props;
    this.run = new Transition(this.node, mode, settings(this.props));
    this.run.start();
    this.run.redirect(previous);
    return this.run;
  }

  getSnapshotBeforeUpdate(previous) {
    const { mode, pageKey, children } = this.props;
    if (mode === "menu") return null;
    if (mode === "page" && pageKey === previous.pageKey) return null;
    if (mode === "list" && sameChildren(previous.children, children)) return null;
    return this.capture();
  }

  componentDidUpdate(previous, state, snapshot) {
    const { controls, mode, open } = this.props;
    if (controls !== previous.controls) {
      previous.controls.owner = null;
      controls.owner = this;
    }
    if (mode === "menu" && open !== previous.open) this.toggle(open);
    if (mode === "menu" && !this.run) this.node.hidden = !open;
    snapshot?.commit();
  }

  toggle(open) {
    this.node.hidden = false;
    if (!this.run || this.run.stopped) {
      this.run = new Transition(this.node, "menu", settings(this.props));
    }
    this.run.toggle(open);
  }

  replay() {
    if (this.props.mode === "menu") return this.toggle(this.props.open);
    this.capture().commit();
  }

  render() {
    const { as, rootProps, children, mode, open } = this.props;
    const props = { ...rootProps, ref: this.attach, "data-ft-root": mode };
    if (mode === "menu") {
      props["aria-hidden"] = !open;
      props.hidden = !open && !this.node;
    }
    return createElement(as, props, children);
  }
}

function boundary(mode) {
  return forwardRef(function Floating({ children, as = "div", rootProps, controls, open, pageKey, ...options }, forwarded) {
    const defaults = useContext(Settings);
    const local = useTransitionControls(true);
    const props = { mode, as, rootProps, forwarded, open, pageKey, options, defaults, controls: controls || local };
    return createElement(Controls.Provider, { value: props.controls }, createElement(Boundary, props, children));
  });
}

export const FloatingList = boundary("list");
export const FloatingPage = boundary("page");
export const FloatingMenu = boundary("menu");
