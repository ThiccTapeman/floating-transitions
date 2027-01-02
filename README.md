# floating-transitions

I made this for the page transitions on my portfolio and ended up using it for the project filters and mobile menu as well.

```sh
npm install github:ThiccTapeman/floating-transitions
```

## React

Use React 18 or later and a bundler that imports CSS. In Next.js, put the interactive part in a client component. Keep the same FloatingList mounted when filtering.

```jsx
import { FloatingList, Item, TransitionType } from "floating-transitions/react";

export function Projects({ projects }) {
  return (
    <FloatingList preset="snappy">
      {projects.map(project => (
        <Item key={project.id} id={project.id}>
          <article>
            <TransitionType><h3>{project.name}</h3></TransitionType>
            <p>{project.description}</p>
          </article>
        </Item>
      ))}
    </FloatingList>
  );
}
```

React uses the key. The loader uses the id to follow the same project when it moves. Give each item a unique, stable id. Changing the order moves the cards without typing the same titles again.

When a card changes size, its text wraps as it moves and images keep their CSS `object-fit`. I use `object-fit: cover` for thumbnails. If you want to stretch the whole copy instead, use `<Item id={project.id} resize="stretch">`. The default is `resize="auto"`

### Pages and menus

```jsx
import { FloatingPage, FloatingMenu, TransitionImage, TransitionType } from "floating-transitions/react";

export function Layout({ pathname, open, title, cover, children }) {
  return (
    <>
      <FloatingMenu as="nav" open={open} direction="top">
        <TransitionType><a href="/">Home</a></TransitionType>
        <TransitionType><a href="/projects">Projects</a></TransitionType>
      </FloatingMenu>
      <FloatingPage as="main" pageKey={pathname}>
        <TransitionImage id="cover"><img src={cover} alt="" /></TransitionImage>
        <TransitionType><h1>{title}</h1></TransitionType>
        {children}
      </FloatingPage>
    </>
  );
}
```

Keep FloatingPage in a persistent layout. Change pageKey when the next content is ready. Give the same image the same id on both pages to move and resize it. Use different ids for different images. Open and close the menu with a boolean. Reversing it mid animation keeps its current progress.

### Combining effects

```jsx
import {
  Item, TransitionGroup, TransitionSlide, TransitionFade, TransitionType,
  TransitionScale, TransitionBlur, TransitionFloat, TransitionIgnore
} from "floating-transitions/react";

export function Card({ project }) {
  return (
    <Item id={project.id} enter={{ slide: "top" }} exit={{ slide: "bottom", fade: true }}>
      <article>
        <TransitionGroup delay={0.03} stagger={0.02}>
          <TransitionSlide from="left" distance={24}>
            <TransitionFade>
              <TransitionType speed={25} eraseSpeed={15} eraseOnExit>
                <h3>{project.name}</h3>
              </TransitionType>
            </TransitionFade>
          </TransitionSlide>
          <TransitionFloat strength={0.6} gravity={1}>
            <TransitionScale from={0.9} origin="left">
              <TransitionBlur from={4}><p>{project.description}</p></TransitionBlur>
            </TransitionScale>
          </TransitionFloat>
        </TransitionGroup>
      </article>
    </Item>
  );
}
```

Place TransitionIgnore around a direct child that should stay outside the animation. Elements inside a moving card still travel with their parent.

Markers reuse a single HTML child. With plain text you get a span, and with a custom component you get a div by default. Use as to choose the tag. Each list, menu or page has one root. Pass HTML attributes through rootProps, for example rootProps={{ className: "grid" }}.

### Settings and controls

```jsx
import { TransitionProvider, FloatingList, useTransitionControls } from "floating-transitions/react";

export function Preview({ children }) {
  const controls = useTransitionControls();
  return (
    <TransitionProvider strength={0.8} duration={1.2}>
      <button onClick={controls.pause}>Pause</button>
      <button onClick={controls.resume}>Resume</button>
      <button onClick={controls.skip}>Skip</button>
      <FloatingList controls={controls} onComplete={() => console.log("Done")}>
        {children}
      </FloatingList>
    </TransitionProvider>
  );
}
```

Read controls.state for idle, running or paused. trigger() captures the current layout again. skip() finishes immediately and cancel() leaves React's latest content in place. Inside a boundary, useTransitionControls() returns its controls. Pass true for an independent set.

- Presets are default, gentle, snappy, playful and minimal. Explicit settings override presets. Boundary props override provider defaults. TransitionGroup supplies effect defaults and props on an individual effect take priority.
- Times are seconds. duration scales liftTime (0.744), swapTime (1.35) and returnTime (0.59) proportionally. Explicit phase timings override their share. Images can extend the swap. imageDelay defaults to 0.34, stagger to 0.09 and strength to 1.
- Menus use enterTime (0.96) and exitTime (0.435). duration sets both unless overridden. Directions are top, bottom, left and right.
- Effects accept delay, duration and stagger within the parent animation. Type uses milliseconds per character for speed and eraseSpeed. Set eraseOnExit to false to keep the outgoing text. Fade, Scale and Blur accept numeric from and to values. Blur and slide distance use pixels.
- Lists use a transparent background. Set background to a CSS color to cover the content. Use splitChildren to move the parts of each card separately. Set typing to false to disable automatic typing. Explicit TransitionType markers still work.
- onStart, onSwap, onComplete and onCancel report the animation lifecycle. The existing onSlide, onStop, top, getTargets, getBackground and getFollowers options are available too. Custom getTargets replaces automatic target selection.
- With getTargets, an explicit target key takes priority. Otherwise the loader uses the effect id or the nearest Item id. Give parts of the same type their own keys if they can switch places inside a card. Only two unkeyed targets can match by type alone.
- By default the loader respects reduced motion. Leave enabled unset to follow the device, or pass false to turn animations off. Copies are inert and hidden from screen readers.

## Moving from v1

Keep the default import and existing options to continue using the JavaScript API. React is optional. To migrate a list, replace the manual start and changePage calls with FloatingList and use the same ids you used for matching.

## JavaScript

Here's how I'd sort a list and animate the change. Give the list an id of `projects` and the sort button an id of `sort`.

```js
import Loader from "floating-transitions";

const list = document.querySelector("#projects");

document.querySelector("#sort").addEventListener("click", () => {
  const items = Array.from(list.children);
  const loader = new Loader({ container: list, background: "white" });

  loader.start();
  items.sort((a, b) => a.textContent.localeCompare(b.textContent));
  list.replaceChildren(...items);
  loader.changePage();
});
```

Call `start()` before changing the content and `changePage()` once the new content is in the DOM. Each direct child floats separately. Create a new loader for each transition.

The CSS comes with the import, so you'll need a bundler that handles CSS. Reduced motion follows the device setting by default.
