# AirReel Motion

Use the existing Animation panel. The Kazakh [tool guide](../public/studio-guide.html) explains desktop dependencies and file exchange. Browser bundles are committed so Firebase Hosting can deploy without a build step.

- Install with Node 22+ and `npm ci`. Rebuild with `npm run build:studio`.
- Run `npm test`, `npm run check`, and `npm run test:rooms`. The room test uses loopback port 2567.
- Run `npm run studio -- doctor` with Python 3.10+ for native tool availability.
- For agent guidance install [Remotion best practices](https://github.com/remotion-dev/skills/tree/main/skills/remotion-best-practices) locally with `npx skills add remotion-dev/skills --skill remotion-best-practices -a codex`. The local copy is ignored by git.
- TweenJS, Anime.js, Motion Canvas and Shifty supply the layer easing choices in the browser. Orbit uses a Theatre.js sequence and the Remotion spring/interpolate APIs. Motion Canvas and Theatre.js standalone editors are not embedded.
- The included LYGIA shader and Remotion dependency have their own licenses in public/assets/motion. Review them before commercial use.
