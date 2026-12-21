# AirReel Motion

Use the existing Animation panel. The Kazakh [tool guide](../public/studio-guide.html) explains desktop dependencies and file exchange. Browser bundles are committed so Firebase Hosting can deploy without a build step.

- Install with Node 22+ and `npm ci`. Rebuild with `npm run build:studio`.
- Run `npm test`, `npm run check`, and `npm run test:rooms`. The room test uses loopback port 2567.
- Run `npm run studio -- doctor` with Python 3.10+ for native tool availability.
- For agent guidance install [Remotion best practices](https://github.com/remotion-dev/skills/tree/main/skills/remotion-best-practices) locally with `npx skills add remotion-dev/skills --skill remotion-best-practices -a codex`. The local copy is ignored by git.
- TweenJS, Anime.js, Motion Canvas and Shifty supply the layer easing choices in the browser. Orbit uses a Theatre.js sequence and the Remotion spring/interpolate APIs. Motion Canvas and Theatre.js standalone editors are not embedded.
- The included LYGIA shader and Remotion dependency have their own licenses in public/assets/motion. Review them before commercial use.

## Windows desktop tools

The CLI looks under `%LOCALAPPDATA%\AirReelTools` for a portable COLMAP distribution and isolated `comfy`, `audio` and `nerf` Python environments. It also checks the system PATH. These local installations and model weights are not included in the web deployment.

- `npm run studio -- start-comfy` starts the local CPU server on 127.0.0.1:8188. `npm run studio -- comfy studio/backdrop.json` writes a solid-color PNG for testing without a checkpoint.
- `npm run studio -- music --prompt "soft piano"` uses MusicGen Small. The first run downloads model weights from Hugging Face. AudioCraft weights have separate license terms.
- `npm run studio -- colmap photos` expects overlapping photographs of one scene. The CPU path uses exhaustive matching, suitable for small sets. Nerfstudio 1.1.5 originally passes the old SiftExtraction.use_gpu and SiftMatching.use_gpu options. For COLMAP 4.2 use FeatureExtraction.use_gpu and FeatureMatching.use_gpu in the local colmap_utils.py.
- `npm run studio -- nerf-cpu airreel-output/poses` selects Nerfacto with the PyTorch CPU backend. This produces a NeRF, not a Gaussian splat. The splatfacto command requires compatible GPU support.
- Blender MCP and Unreal MCP require running editors with matching plug-ins. Keep the control sockets on loopback. Blender CLI exports GLB without a running MCP server.
