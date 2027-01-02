import type { ReactNode, ReactElement, HTMLAttributes, RefAttributes, Key } from "react";
import type { LoaderOptions } from "./index.js";

type Direction = "top" | "bottom" | "left" | "right";
type Children = { children?: ReactNode };
type Timing = { delay?: number; duration?: number; stagger?: number };
type Range = Timing & { from?: number; to?: number };
type Phase = { slide?: Direction; distance?: number; fade?: boolean };
type Marker = Children & { as?: string; id?: Key };
type Component<P> = (props: P) => ReactElement;

export interface TransitionControls {
  readonly state: "idle" | "running" | "paused";
  trigger(): void;
  pause(): void;
  resume(): void;
  skip(): void;
  cancel(): void;
}

export interface TransitionOptions extends Omit<LoaderOptions, "container">, Timing {
  direction?: Direction;
  typing?: boolean;
  splitChildren?: boolean;
  preset?: "default" | "gentle" | "snappy" | "playful" | "minimal";
  onStart?: () => void;
  onSwap?: () => void;
  onComplete?: () => void;
  onCancel?: () => void;
}

type Boundary = Children & TransitionOptions & RefAttributes<HTMLElement> & {
  as?: string;
  rootProps?: HTMLAttributes<HTMLElement>;
  controls?: TransitionControls;
};

export function useTransitionControls(independent?: boolean): TransitionControls;
export const TransitionProvider: Component<Children & TransitionOptions>;
export const FloatingList: Component<Boundary>;
export const FloatingPage: Component<Boundary & { pageKey: Key }>;
export const FloatingMenu: Component<Boundary & { open: boolean }>;
export const TransitionGroup: Component<Children & Timing & { strength?: number }>;
export const Item: Component<Marker & { id: Key; resize?: "auto" | "stretch"; strength?: number; enter?: Phase; exit?: Phase }>;
export const TransitionType: Component<Marker & Timing & { speed?: number; eraseSpeed?: number; eraseOnExit?: boolean }>;
export const TransitionFade: Component<Marker & Range>;
export const TransitionScale: Component<Marker & Range & { origin?: string }>;
export const TransitionSlide: Component<Marker & Timing & { from?: Direction; distance?: number }>;
export const TransitionBlur: Component<Marker & Range>;
export const TransitionFloat: Component<Marker & Timing & { strength?: number; direction?: Direction; gravity?: number }>;
export const TransitionImage: Component<Marker>;
export const TransitionIgnore: Component<Marker>;
