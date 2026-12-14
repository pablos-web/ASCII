#!/usr/bin/env python3
"""ASCII - Living Typography (versi terminal). Hanya pustaka bawaan Python."""
import math, os, random, shutil, sys, time

WINDOWS = os.name == "nt"
if WINDOWS:
    import msvcrt
else:
    import select, termios, tty

COLORS = ["\x1b[38;5;238m", "\x1b[38;5;245m", "\x1b[38;5;255m", "\x1b[38;5;84m"]
RAMP = " ..`:-~=+*ox#%@"
NAMES = ["terrain", "flow", "signal", "type"]
FONT = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", """
25755 65656 34443 65556 74647 74644 34553 55755 72227 11152 55655 44447 57755
65555 25552 65644 25563 65655 34216 72222 55557 55552 55775 55255 55222 71247
75557 26227 61247 61216 55711 74616 34757 71222 75757 75716""".split()))
sin, exp, hypot = math.sin, math.exp, math.hypot


def rnd(n):
    s = sin(n * 127.1) * 43758.5453
    return s - math.floor(s)


def noise(x, y=0.0):
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    n = ix + iy * 57
    a, b, c, d = rnd(n), rnd(n + 1), rnd(n + 57), rnd(n + 58)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy


def ramp(v):
    return RAMP[int(max(0, min(1, v)) * (len(RAMP) - 1))]


# ---------- input ----------
def read_keys():
    keys = []
    if WINDOWS:
        arrows = {"H": "UP", "P": "DOWN", "K": "LEFT", "M": "RIGHT"}
        while msvcrt.kbhit():
            k = msvcrt.getwch()
            if k in ("\x00", "\xe0"):
                k = arrows.get(msvcrt.getwch(), "")
            keys.append(k)
        return keys
    fd = sys.stdin.fileno()
    data = ""
    while select.select([fd], [], [], 0)[0]:
        data += os.read(fd, 64).decode(errors="ignore")
    for code, name in zip("ABCD", ("UP", "DOWN", "RIGHT", "LEFT")):
        data = data.replace("\x1b[" + code, "\n" + name + "\n")
    for i, part in enumerate(data.split("\n")):
        if part in ("UP", "DOWN", "LEFT", "RIGHT"):
            keys.append(part)
        else:
            keys.extend(part)
    if data and set(data) == {"\n"}:
        keys = ["\r"]
    return keys


# ---------- scenes: return (char, color) ----------
def land(x, y, w, h, t):
    u, v = x / w, y / h
    for i, base, amp, freq, speed in ((2, .84, .22, 6.3, .10), (1, .76, .32, 4.7, .05), (0, .68, .45, 3.1, .02)):
        ridge = base - amp * (.8 * noise(u * freq + t * speed + i * 17) + .2 * noise(u * freq * 4 + i))
        if v > ridge:
            if v - ridge < 1.0 / h:
                return "^" if i == 2 else "/\\_"[int(x) % 3], 3 if i == 2 else 1 + (i == 1)
            return ramp(.15 + i * .08 + noise(x * .15 + i * 9, y * .3) * .3 - (v - ridge)), min(i, 1)
    d = hypot((x - w * .76) / 2, y - h * .22)
    if d < h * .11:
        return ramp(.95 - noise(x * .3, y * .5) * .5), 2
    band = exp(-((v - .14 - noise(u * 3 + t * .15) * .25) ** 2) * 300) * noise(u * 25 - t * .4, v * 4)
    if band > .18:
        return ":" if band < .4 else "|", 3
    s = rnd(int(x) * 13.7 + int(y) * 91.3)
    if s < .012:
        return ("*", 2) if sin(t * 2 + s * 900) > .6 else (".", 1)
    return " ", 0


def scene(mode, x, y, w, h, t, px, py):
    if mode == 0:
        water = int(h * .77)
        if y < water:
            return land(x, y, w, h, t)
        ch, col = land(x + sin(y * 1.3 - t * 3) * 2, water - (y - water) * 1.7, w, h, t)
        if sin(y * 2 - t * 4 + noise(x * .1, y - t) * 7) > .5:
            return "~", 3 if col == 3 else 1
        return ch, 0
    if mode == 1:
        q = noise(x * .03 + t * .2, y * .07)
        f = noise(x * .04 + q * 3, y * .09 - t * .15 + q * 2)
        v = abs(sin(f * 18 + t)) ** 4
        return ramp(v), 3 if f > .66 else 2 if v > .7 else 1 if v > .25 else 0
    if mode == 2:
        u = abs(x / w - .5) * 2
        level = noise(u * 9 - t * 2, t) ** 2 * (1 - u * .6) * 1.3
        level += exp(-((x - px) / 8.0) ** 2) * (1 - py / h) * .8
        level = min(1, level)
        mid = h / 2
        if int(y) == int(mid + sin(x * .2 + t * 6) * sin(x * .06 - t * 2) * h * (.04 + level * .1)):
            return "=", 3
        d, top = abs(y - mid), level * h * .42
        if d < top and int(x) % 3 != 2:
            return ramp(.3 + d / top * .65), 3 if d > top - 1.5 else 2 if d > top / 2 else 1
        return " ", 0
    return ("." if noise(x * .08, y * .16 + t * .2) > .72 else " "), 0


def word_points(word, w, h):
    width = max(1, len(word) * 4 - 1)
    sx = max(1, min(6, (w - 4) // width))
    sy = max(1, min((h - 4) // 5, (sx + 1) // 2))
    left, top = (w - width * sx) // 2, (h - 5 * sy) // 2
    points = []
    for n, letter in enumerate(word):
        for row, bits in enumerate(FONT.get(letter, "00000")):
            for col in range(3):
                if int(bits) & (4 >> col):
                    points += [(left + (n * 4 + col) * sx + i, top + row * sy + j)
                               for i in range(sx) for j in range(sy)]
    return points


def main():
    mode, word, editing = 0, "ASCII", False
    size, parts, targets = None, [], []
    px, py, ripples = 0.0, 0.0, []
    start = time.time()

    while True:
        frame_start = time.time()
        t = frame_start - start
        term = shutil.get_terminal_size()
        w, h = max(20, term.columns - 1), max(10, term.lines - 1)
        if (w, h) != size:
            size, px, py = (w, h), w / 2, h / 2
            parts = [[random.random() * w, random.random() * h, 0.0, 0.0] for _ in range(min(600, w * h // 8))]
            targets = word_points(word, w, h)
            sys.stdout.write("\x1b[2J")

        for k in read_keys():
            if editing:
                if k in ("\r", "\n", "\x1b"):
                    editing = False
                elif k in ("\b", "\x7f"):
                    word = word[:-1]
                elif len(k) == 1 and k.upper() in FONT or k == " ":
                    word = (word + k.upper())[:12]
                targets = word_points(word, w, h)
                continue
            key = k.lower()
            if key == "q":
                return
            if key in ("1", "2", "3", "4"):
                mode = int(key) - 1
            elif key in ("\r", "\n") and mode == 3:
                editing, word, targets = True, "", []
            elif key in ("a", "left"):
                px -= 4
            elif key in ("d", "right"):
                px += 4
            elif key in ("w", "up"):
                py -= 2
            elif key in ("s", "down"):
                py += 2
            elif key == " ":
                ripples.append((px, py, t))
                for p in parts:
                    dx, dy = p[0] - px, p[1] - py
                    d = hypot(dx / 2, dy) or 1
                    if d < 14:
                        p[2] += dx / d * 1.5
                        p[3] += dy / d
        px, py = max(0, min(w - 1, px)), max(0, min(h - 1, py))
        ripples = [r for r in ripples if t - r[2] < 2]

        grid = []
        for y in range(h):
            line = []
            for x in range(w):
                sx, sy = x, y
                dx, dy = (x - px) / 2, y - py
                d = hypot(dx, dy)
                if d < 9:  # lensa pusaran di sekitar kursor
                    k = (1 - d / 9) ** 2
                    sx -= (dx - dy) * k * 2
                    sy -= (dy + dx) * k
                for rx, ry, born in ripples:
                    ex, ey = (x - rx) / 2, y - ry
                    dist = hypot(ex, ey) or 1
                    if abs(dist - (t - born) * 22) < 2.5:
                        sx -= ex / dist * 4
                        sy -= ey / dist * 2
                line.append(scene(mode, sx, sy, w, h, t, px, py))
            grid.append(line)

        count = len(parts) if mode == 3 else len(parts) // 4
        if mode == 3:
            count = max(count, len(targets))
            while len(parts) < count:
                parts.append([random.random() * w, random.random() * h, 0.0, 0.0])
        for i in range(count):
            p = parts[i]
            home = targets[i] if mode == 3 and i < len(targets) else None
            if home:
                p[2] = (p[2] + (home[0] - p[0]) * .08) * .7
                p[3] = (p[3] + (home[1] - p[1]) * .08) * .7
                color = 3 if abs(home[0] - p[0]) + abs(home[1] - p[1]) > 2 else 2
            else:
                a = noise(p[0] * .03, p[1] * .06 + t * .2) * 12.6
                p[2] = (p[2] + math.cos(a) * .08) * .92
                p[3] = (p[3] + sin(a) * .04) * .92
                color = 3 if i % 6 == 0 else 0
            dx, dy = p[0] - px, p[1] - py
            d = hypot(dx / 2, dy) or 1
            if d < 6:
                p[2] += dx / d * .4
                p[3] += dy / d * .25
            p[0] += p[2]
            p[1] += p[3]
            if not home:
                p[0] %= w
                p[1] %= h
            x, y = int(round(p[0])), int(round(p[1]))
            if 0 <= x < w and 0 <= y < h:
                grid[y][x] = ("#" if home else "*+."[i % 3], color)
        grid[int(py)][int(px)] = ("+", 3)

        out = ["\x1b[H"]
        for line in grid:
            last = None
            for ch, color in line:
                if color != last and ch != " ":
                    out.append(COLORS[color])
                    last = color
                out.append(ch)
            out.append("\n")
        hud = ("ketik kata, Enter untuk selesai: " + word) if editing else \
            "[%s] 1-4 mode  WASD/panah gerak  spasi riak  Enter ganti kata (mode 4)  q keluar" % NAMES[mode]
        out.append(COLORS[1] + hud[:w].ljust(w))
        sys.stdout.write("".join(out))
        sys.stdout.flush()
        time.sleep(max(0, .05 - (time.time() - frame_start)))


if __name__ == "__main__":
    old = None
    if WINDOWS:
        os.system("")  # aktifkan kode warna ANSI
    else:
        old = termios.tcgetattr(sys.stdin)
        tty.setcbreak(sys.stdin.fileno())
    sys.stdout.write("\x1b[?1049h\x1b[?25l\x1b[48;5;232m\x1b[2J")
    try:
        main()
    except KeyboardInterrupt:
        pass
    finally:
        sys.stdout.write("\x1b[0m\x1b[?25h\x1b[?1049l")
        if old:
            termios.tcsetattr(sys.stdin, termios.TCSADRAIN, old)
