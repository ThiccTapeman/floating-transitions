# floating-transitions

I made this for the page transitions on my portfolio and ended up using it for the project filters and mobile menu as well.

```sh
npm install github:ThiccTapeman/floating-transitions
```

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
