# ASCII — Living Typography

An interactive creative-coding experiment that turns typography, particles, and procedural noise into animated ASCII-inspired visuals. Explore four visual modes, interact with the canvas, and optionally use generated audio or microphone input to influence the experience.

## Features

- **Terrain** — a layered ASCII landscape with animated water, distant light, and subtle environmental details.
- **Flow** — an abstract, continuously moving field of procedural patterns.
- **Signal** — a reactive audio-inspired visualizer with animated waves and particles.
- **Type** — transform a custom word into a particle formation.
- **Interactive canvas** — move the pointer to distort the visuals and click to create ripples.
- **Optional audio** — enable synthesized sound or microphone input.
- **Responsive rendering** — adapts to different screen sizes and device pixel ratios.
- **Terminal edition** — a separate Python implementation for command-line environments.

## Project Structure

```text
.
├── index.html          # Browser version entry point
├── style.css           # Browser version styles
├── script.js           # Browser version interaction and rendering
├── ascii_terminal.py   # Terminal edition (Python)
└── README.md
```

Make sure the browser files are named exactly `index.html`, `style.css`, and `script.js`, and are located in the same directory.

## Run in a Browser

### Option 1: Open directly

Open `index.html` in a modern browser.

The main visual experience runs locally and does not require a build step or external JavaScript libraries.

### Option 2: Run a local server

For microphone access and a more reliable development environment, run a local server from the project directory:

```bash
python3 -m http.server 8000
```

Then visit:

```text
http://localhost:8000
```

To stop the server, press `Ctrl + C` in the terminal.

## Controls — Browser Version

| Input | Action |
|---|---|
| Mouse movement / touch pointer | Distort and interact with the visual field |
| Click / tap | Create a ripple and push nearby particles |
| `1` | Switch to Terrain mode |
| `2` | Switch to Flow mode |
| `3` | Switch to Signal mode |
| `4` | Switch to Type mode |
| `Arrow Left` / `Arrow Right` | Move between visual modes |
| `S` | Toggle synthesized sound |
| `M` | Toggle microphone input |
| Type in the text field | Change the word formed in Type mode |

The sound and microphone controls can also be activated using the on-screen buttons. Microphone input requires browser permission and a secure context, such as `localhost` or HTTPS.

## Run the Python Terminal Edition

The terminal edition is a separate implementation and does not depend on the browser version.

Run it with Python 3:

```bash
python3 ascii_terminal.py
```

### Controls — Terminal Version

| Input | Action |
|---|---|
| `1` | Terrain mode |
| `2` | Flow mode |
| `3` | Signal mode |
| `4` | Type mode |
| `W` / `A` / `S` / `D` | Move the interaction point |
| Arrow keys | Move the interaction point |
| `Space` | Create a ripple |
| `Enter` in Type mode | Enter or finish a custom word |
| `Backspace` | Delete a character while editing a word |
| `Q` | Quit |

The terminal version uses Python's standard library only; no third-party packages are required. A terminal with ANSI color support is recommended.

## Technology

**Browser edition**
- HTML5
- CSS3
- Vanilla JavaScript
- Canvas 2D API
- Web Audio API
- Web Microphone API (`getUserMedia`)

**Terminal edition**
- Python 3
- Standard library only
- ANSI terminal colors

## Notes

- The browser and terminal editions are independent implementations. Changes to one do not automatically update the other.
- The browser version expects `style.css` and `script.js` to be beside `index.html`.
- Microphone access is optional. If permission is denied or unavailable, the other visual modes remain usable.
- Performance depends on the browser, terminal, screen resolution, and device hardware.

## License

No license has been specified for this project. Add a `LICENSE` file if you want to define permissions for reuse, modification, and distribution.
