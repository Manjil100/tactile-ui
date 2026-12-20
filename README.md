# Tactile

**Ten micro-interactions that make an interface feel expensive.** Every one is live in the browser: tap it, hold it, drag it. Then open the code to see the trick.

**Live demo:** [tactile-manjil.vercel.app](https://tactile-manjil.vercel.app)

![Tactile preview](docs/preview.jpg)

## The ten

| # | Interaction | The trick |
|---|---|---|
| 01 | **Toggle squash** | Separate the knob's movement (outer span) from its deformation (inner element), then play a `scale(1.35, .85)` keyframe as it travels |
| 02 | **Hold to confirm** | A `requestAnimationFrame` loop raises progress while the pointer is held and drains it faster on release. Uses pointer capture, so it works with mouse, touch and keyboard |
| 03 | **Magnetic button** | Inside a 140px field, the button moves 35% of the way towards the pointer and the label moves further, for parallax |
| 04 | **Tab pill glide** | A single highlight element measures the active tab's `offsetLeft` and width and glides there on a springy `cubic-bezier` |
| 05 | **Skeleton handoff** | The skeleton and content share one CSS grid cell, so they are always the same size, and the content fades in with a stagger |
| 06 | **Button to progress** | The button keeps its size: a `scaleX` bar fills inside it, then a tick draws itself with `stroke-dashoffset` |
| 07 | **Origin-aware menu** | Position the menu, then set `transform-origin` to the trigger's centre measured in the menu's own box |
| 08 | **Search expand** | The input is always full width and gets revealed with `clip-path: inset(...)`, so nothing around it shifts |
| 09 | **Velocity tilt** | The tilt angle comes from drag velocity, not position, and a damped spring pulls the card home on release |
| 10 | **Liquid heart** | An SVG heart `clipPath` holds two looping wave paths, and the liquid level rises with `translateY` |

![Demos](docs/demos.jpg)

## Principles

1. **Animate only `transform` and `opacity`.** These run on the compositor (the graphics chip). Animating `width`, `top` or `margin` makes the browser recalculate layout every frame.
2. **Ease like the real world.** Springs and overshooting curves instead of `linear`.
3. **Respect Reduce Motion.** The page reads `prefers-reduced-motion` and collapses durations when it's on, with an opt-in to play the effects anyway.

There's also a **slow-motion switch** that multiplies every CSS duration and every JS timestep by 4. This works because all durations are written as `calc(300ms * var(--slow))`, and the JS animation loop divides its frame time by the same factor.

## Structure

```
index.html      markup for all ten demos and their code snippets
css/style.css   styles and every CSS animation
js/main.js      the parts that need live input: hold timing, magnet, drag physics, layout measuring
```

No build step and no dependencies. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

## Author

**Manjil Khatiwada** · [github.com/Manjil100](https://github.com/Manjil100)

## Licence

[MIT](LICENSE)
