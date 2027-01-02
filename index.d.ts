export interface Target {
  source: HTMLElement;
  key?: string | number;
  type?: string;
  group?: number;
  index?: number;
  trim?: boolean;
  light?: boolean;
  include?: boolean;
  typeText?: boolean;
  width?: number;
}

export interface LoaderOptions {
  container?: HTMLElement;
  enabled?: boolean;
  background?: string;
  strength?: number;
  liftTime?: number;
  swapTime?: number;
  returnTime?: number;
  imageDelay?: number;
  stagger?: number;
  enterTime?: number;
  exitTime?: number;
  top?: () => number;
  getTargets?: (container: HTMLElement) => Target[] | null;
  getFollowers?: () => Iterable<HTMLElement>;
  getBackground?: (layer: HTMLElement) => { element: HTMLElement; update(): void } | null;
  onSlide?: (shade: number, lines: number) => void;
  onStop?: (open?: boolean) => void;
}

export default class Loader {
  constructor(options?: LoaderOptions);
  start(): void;
  changePage(): void;
  setOpen(open: boolean): void;
  stop(): void;
  readonly stopped?: boolean;
  readonly layer: HTMLDivElement;
  readonly options: LoaderOptions;
}
