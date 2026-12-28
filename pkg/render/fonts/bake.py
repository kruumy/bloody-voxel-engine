"""Writes `../letters.blood`: the outlines of letters and icons, as `Ui.write` and `Ui.icon` draw them. Inter is of version 4.0.

    pip install fonttools brotli shapely
    python bake.py Inter-Regular.otf Inter-SemiBold.otf ../../../site/fonts/openmono-kinky-400.woff2 ../letters.blood

An outline has straight sides only, so short that nobody sees them. An em is 2048. `CORNERS` is the base64 of, for each contour: how many
corners it has (u8), and where they are (u16 each, right and down from the upper left of the line, with 8192 added). `OUTLINES` has the
letters of each face and then the icons, as `Outline` in `../font.blood` says.
"""
import base64, struct, sys
from fontTools.pens.basePen import BasePen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

MORE = "…·×°–—→←↑↓•"
EM, OFFSET = 2048, 8192


class Flat(BasePen):
    """Keeps the corners of all contours, and whether each is closed."""

    def __init__(self, glyphs=None):
        super().__init__(glyphs)
        self.all = []

    def _moveTo(self, p): self.all.append([[p], False])
    def _lineTo(self, p): self.all[-1][0].append(p)
    def _closePath(self): self.all[-1][1] = True
    def _endPath(self): pass

    def _curveToOne(self, b, c, d):
        a, n = self._getCurrentPoint(), 12
        for i in range(1, n + 1):
            t = i / n
            u = 1 - t
            self._lineTo(tuple(u**3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t**3 * d[k] for k in (0, 1)))


def rings(shape):
    """The contours of a shape. What is cut out goes around the other way."""
    for one in getattr(shape, "geoms", [shape]):
        yield one.exterior.normalize().coords[:-1]
        for hole in one.interiors: yield hole.normalize().coords[-1:0:-1]


outlines, corners, sides = [], b"", 0


def add(advance, contours, tolerance):
    """Appends an outline to all that there are."""
    global corners, sides
    first, places = sides, []
    for points in contours:
        ring = [(round(x), round(y)) for x, y in Polygon(points).exterior.simplify(tolerance).coords[:-1]]
        corners += bytes([len(ring)]) + b"".join(struct.pack("<HH", x + OFFSET, y + OFFSET) for x, y in ring)
        sides += len(ring)
        places += ring
    # In whole parts of an em, of which there are 32.
    ends = [f(p[k] for p in places) * 32 // EM + 32 + more for f, more in ((min, 0), (max, 1)) for k in (0, 1)] if places else [0] * 4
    outlines.append((round(advance) / EM, first | sides - first << 20, int.from_bytes(bytes(ends), "little")))


def face(path):
    """A line is as high as an em, with the baseline at three quarters of it."""
    font = TTFont(path)
    glyphs, names, k = font.getGlyphSet(), font.getBestCmap(), EM / font["head"].unitsPerEm
    for c in [chr(i) for i in range(32, 127)] + list(MORE):
        name = names.get(ord(c), names[ord("?")])
        pen = Flat(glyphs)
        glyphs[name].draw(pen)
        add(glyphs[name].width * k, [[(x * k, EM * 0.75 - y * k) for x, y in points] for points, _ in pen.all if len(points) > 2], 2.5)


# Letters of 5 by 8 dots, from the space to `~`: five columns each, with the top dot in the lowest bit.
DOTS = bytes.fromhex("""
000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C002A1C7F1C2A08083E08080080703000
0808080808000060600020100804023E5149453E00427F400072494949462141494D331814127F1027454545393C4A49493141211109073649494936464949291E
0000140000004034000000081422411414141414004122140802015909063E415D594E7C1211127C7F494949363E414141227F4141413E7F494949417F09090901
3E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F091929462649494932
03017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43007F4141410204081020004141417F040201020440404040400003070800
20545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C04780478
7C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C44
0008364100000077000000413608000201020402
""")


def dots():
    """A line is as high as an em here too, so a dot is an eighth of it. A letter is as wide as six."""
    for c in [chr(i) for i in range(32, 127)] + ["?"] * len(MORE):
        columns, d = DOTS[(ord(c) - 32) * 5:][:5], EM // 8
        add(6 * d, rings(unary_union([box(x * d, y * d, (x + 1) * d, (y + 1) * d) for x in range(5) for y in range(8) if columns[x] >> y & 1])), 0)


# On 24 by 24, with lines 2 wide. What begins with `=` is filled as well.
ICONS = {
    "select": ["=M6 3 L19 11 L13 12.5 L10 19 Z"],
    "brush": ["M20 4 L11 13", "=M9 13 C5 13 6 18 3 19 C6 21.5 11.5 20.5 11 15 Z"],
    "box": ["M12 3 L20 7.5 L20 16.5 L12 21 L4 16.5 L4 7.5 Z", "M4 7.5 L12 12 L20 7.5", "M12 12 L12 21"],
    "ball": ["M21 12 C21 17 17 21 12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 Z", "M3 12 C5 15.5 19 15.5 21 12"],
    "cone": ["M12 3 L20 18", "M12 3 L4 18", "M4 18 C5 21.5 19 21.5 20 18"],
    "line": ["M7 17 L17 7", "=M5 17 L7 17 L7 19 L5 19 Z", "=M17 5 L19 5 L19 7 L17 7 Z"],
    "hill": ["M2.5 19 L9 7 L13 14 L15.5 10 L21.5 19 Z"],
    "water": ["M3 8 C6 5 9 11 12 8 C15 5 18 11 21 8", "M3 15 C6 12 9 18 12 15 C15 12 18 18 21 15"],
    "part": ["M7 7 L17 7 L17 17", "=M4 6 L6 4 L8 6 L6 8 Z", "=M16 6 L18 4 L20 6 L18 8 Z", "=M15 18 L17 16 L19 18 L17 20 Z"],
    "key": ["=M12 5 L19 12 L12 19 L5 12 Z"],
    "mark": ["M12 21 C8 16 6 13 6 9.5 C6 6 8.5 3.5 12 3.5 C15.5 3.5 18 6 18 9.5 C18 13 16 16 12 21 Z", "=M11.5 9 L12.5 9 L12.5 10 L11.5 10 Z"],
    "stamp": ["M4 20 L20 20", "M5 16 L19 16 L19 13 L14 13 L14 9 C16 7 15 3.5 12 3.5 C9 3.5 8 7 10 9 L10 13 L5 13 Z"],
    "color": ["M12 3.5 C15 7.5 18 10.5 18 14.5 C18 18 15.5 20.5 12 20.5 C8.5 20.5 6 18 6 14.5 C6 10.5 9 7.5 12 3.5 Z"],
    "folder": ["M3 19 L3 5 L9 5 L11 8 L21 8 L21 19 Z"],
    "file": ["M6 3 L14 3 L19 8 L19 21 L6 21 Z", "M14 3 L14 8 L19 8"],
    "note": ["M5 7 L19 7", "M5 12 L19 12", "M5 17 L13 17"],
    "mirror": ["M12 3 L12 21", "M8 7 L3 17 L8 17 Z", "M16 7 L21 17 L16 17 Z"],
    "eye": ["M2 12 C6 5 18 5 22 12 C18 19 6 19 2 12 Z", "=M11 11 L13 11 L13 13 L11 13 Z"],
    "hidden": ["M2 12 C6 5 18 5 22 12 C18 19 6 19 2 12 Z", "M4 20 L20 4"],
    "play": ["=M7 4 L19 12 L7 20 Z"],
    "pause": ["M8 5 L8 19", "M16 5 L16 19"],
    "first": ["M6 5 L6 19", "=M18 5 L10 12 L18 19 Z"],
    "last": ["M18 5 L18 19", "=M6 5 L14 12 L6 19 Z"],
    "loop": ["M17 2.5 L20.5 6 L17 9.5", "M20 6 L7 6 C4.5 6 3.5 8 3.5 11", "M7 14.5 L3.5 18 L7 21.5", "M4 18 L17 18 C19.5 18 20.5 16 20.5 13"],
    "undo": ["M8 4 L3.5 8.5 L8 13", "M4 8.5 L14 8.5 C18 8.5 20.5 11 20.5 14 C20.5 17 18 19.5 14 19.5 L9 19.5"],
    "redo": ["M16 4 L20.5 8.5 L16 13", "M20 8.5 L10 8.5 C6 8.5 3.5 11 3.5 14 C3.5 17 6 19.5 10 19.5 L15 19.5"],
    "save": ["M4 4 L16 4 L20 8 L20 20 L4 20 Z", "M8 20 L8 14 L16 14 L16 20", "M8 4 L8 8 L14 8"],
    "reload": ["M20 4 L20 9 L15 9", "M20 9 C18 5.5 15 4 12 4 C7.5 4 4 7.5 4 12 C4 16.5 7.5 20 12 20 C15.5 20 18.5 18 19.5 15"],
    "close": ["M6 6 L18 18", "M18 6 L6 18"],
    "check": ["M4 12.5 L9.5 18 L20 6.5"],
    "warning": ["M12 4 L21.5 20 L2.5 20 Z", "M12 10 L12 14", "M12 16.9 L12 17.1"],
    "search": ["M17 10.5 C17 14 14 17 10.5 17 C7 17 4 14 4 10.5 C4 7 7 4 10.5 4 C14 4 17 7 17 10.5 Z", "M15.5 15.5 L20.5 20.5"],
    "copy": ["M9 9 L20 9 L20 20 L9 20 Z", "M5 15 L4 15 L4 4 L15 4 L15 5"],
    "trash": ["M4 6.5 L20 6.5", "M9 6 L9 3.5 L15 3.5 L15 6", "M6 7 L7 20.5 L17 20.5 L18 7", "M10 11 L10 16.5", "M14 11 L14 16.5"],
    "source": ["M8 6 L2.5 12 L8 18", "M16 6 L21.5 12 L16 18"],
    "plus": ["M12 5 L12 19", "M5 12 L19 12"],
    "minus": ["M5 12 L19 12"],
    "right": ["M9 5.5 L15.5 12 L9 18.5"],
    "down": ["M5.5 9 L12 15.5 L18.5 9"],
    "up": ["M5.5 15 L12 8.5 L18.5 15"],
    "move": ["M12 3 L12 21", "M3 12 L21 12", "M9.5 5.5 L12 3 L14.5 5.5", "M9.5 18.5 L12 21 L14.5 18.5", "M5.5 9.5 L3 12 L5.5 14.5", "M18.5 9.5 L21 12 L18.5 14.5"],
    "pick": ["M4 20 L5 16 L13 8 L16 11 L8 19 Z", "M11.5 6.5 L17.5 12.5", "M14.5 8 L17.5 4.5 C19 3 21.5 5.5 20 7 L16.5 10"],
    "voxels": ["=M4 4 L9 4 L9 9 L4 9 Z", "=M15 4 L20 4 L20 9 L15 9 Z", "=M4 15 L9 15 L9 20 L4 20 Z", "=M15 15 L20 15 L20 20 L15 20 Z"],
    "sun": ["=M9 12 L10 10 L12 9 L14 10 L15 12 L14 14 L12 15 L10 14 Z", "M12 2.5 L12 4", "M12 20 L12 21.5", "M2.5 12 L4 12", "M20 12 L21.5 12", "M5.3 5.3 L6.3 6.3", "M17.7 17.7 L18.7 18.7", "M5.3 18.7 L6.3 17.7", "M17.7 6.3 L18.7 5.3"],
    "frame": ["M4 5 L20 5 L20 19 L4 19 Z", "M9 5 L9 19", "M15 5 L15 19"],
    "world": ["M21 12 C21 17 17 21 12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 Z", "M3 12 L21 12", "M12 3 C7.5 8 7.5 16 12 21 C16.5 16 16.5 8 12 3 Z"],
    "clock": ["M21 12 C21 17 17 21 12 21 C7 21 3 17 3 12 C3 7 7 3 12 3 C17 3 21 7 21 12 Z", "M12 7 L12 12 L15.5 14"],
    "grid": ["M4 4 L20 4 L20 20 L4 20 Z", "M4 12 L20 12", "M12 4 L12 20"],
    "pin": ["=M8 3 L16 3 L15 5 L15 10 L18 14 L6 14 L9 10 L9 5 Z", "M12 14 L12 21"],
}


def icon(paths):
    shapes = []
    for path in paths:
        pen = Flat()
        parse_path(path.lstrip("="), pen)
        for points, is_closed in pen.all:
            shapes.append(LineString(points + points[:1] if is_closed else points).buffer(1, quad_segs=6))
            if path[0] == "=": shapes.append(Polygon(points))
    k = EM / 24
    add(EM, [[(x * k, y * k) for x, y in ring] for ring in rings(unary_union(shapes))], 3)


if __name__ == "__main__":
    *fonts, to = sys.argv[1:]
    for path in fonts: face(path)
    dots()
    first = len(outlines)
    for paths in ICONS.values(): icon(paths)
    out = ["/// The outlines of letters and icons, as `fonts/bake.py` writes them. Inter and openmono are under the OFL, which is there too.", "namespace bve.render", ""]
    out += ["/// What there is besides ASCII, and how many letters a face has with that.", f'const MORE: str = "{MORE}"', f"const LETTERS: u64 = {95 + len(MORE)}"]
    out += [f"const OUTLINES: [Outline; {len(outlines)}] = ["]
    out += [f"    Outline {{ advance: {advance}, sides: 0x{which:08X}, box: 0x{around:08X} }}," for advance, which, around in outlines]
    out += ["]", f'const CORNERS: str = "{base64.b64encode(corners).decode()}"']
    out += ["", "/// A small picture of one color, 24 by 24.", "@derive(Copy, Eq) pub struct Icon { priv i: u32 }"]
    out += [f"pub const Icon.{name.upper()}: Icon = Icon {{ i: {i} }}" for i, name in enumerate(ICONS, first)]
    open(to, "w").write("\n".join(out) + "\n")
