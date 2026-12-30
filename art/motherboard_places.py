"""Where every part of the motherboard stands: x, z, size and turn. The board is laid out in regions, as a real one is, with straight rows
of equal parts and empty room between the regions. Python alone runs this file, so a map of it can be drawn without Blender."""
import math

NORTH, EAST, SOUTH, WEST = math.pi, math.pi / 2, 0, -math.pi / 2  # The way that the front of a part looks. -z is north.
ROOM = {'blueCan': 5.6, 'redCan': 4.5, 'wineCap': 4.8, 'navyCap': 4.1, 'choke': 6.3, 'transistor': 9, 'brain': 13.5, 'blueSink': 11, 'sata': 10.5, 'header': 10, 'ceramics': 9, 'resistor0': 7, 'resistor1': 7, 'greenLamp': 3, 'amberLamp': 3, 'limeJack': 7, 'pinkJack': 7, 'redMemory': 27}  # Radius at size 1.
PLACES, REGIONS = {}, {}


def put(region, name, x, z, size=1, yaw=SOUTH):
    PLACES.setdefault(name, []).append((round(x, 2), round(z, 2), size, round(yaw, 3)))
    REGIONS.setdefault(region, []).append((name, x, z, size))


def row(region, name, count, start, end, size=1, yaw=SOUTH):
    for i in range(count):
        t = i / max(1, count - 1)
        put(region, name, start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t, size, yaw)


# ---------- Around the processor, in the middle of the track ----------
row('processor', 'blueCan', 4, (-126, -51), (-81, -36), 1.2, SOUTH)
row('processor', 'blueCan', 3, (84, 25), (120, 30.5), 1.2, NORTH)
row('processor', 'choke', 2, (1, -84), (19, -84), 1.1, SOUTH)
put('processor', 'wineCap', 18, -116, 1.2, SOUTH)
row('processor', 'wineCap', 2, (-31, 96), (-17, 96), 1.2, SOUTH)
for x, z in ((-175.8, -62.3), (176.1, 37.7), (21.7, -292), (-13.6, 289.3)):
    put('processor', 'greenLamp', x, z, 1.3)

# ---------- Power: the great heat sink, its coils and its capacitors, between the processor and the ports ----------
VRM = (156, -190, WEST)
row('power', 'choke', 6, (127, -240), (127, -140), 1.25, WEST)
row('power', 'blueCan', 6, (108, -240), (108, -140), 1.2, WEST)

# ---------- Ports ----------
row('ports', 'choke', 2, (-132, -392), (-132, -370), 1.4, EAST)
row('ports', 'redCan', 3, (-110, -396), (-110, -364), 1.4, EAST)
put('ports', 'header', 128, -352, 1.3, WEST)

# ---------- Battery, with the chip that it feeds ----------
row('battery', 'navyCap', 4, (-62, -300), (-62, -240), 1.4, EAST)
put('battery', 'brain', -215, -200, 1.2, SOUTH)
put('battery', 'ceramics', -98, -176, 1.2, EAST)

# ---------- Disk plugs at the west end, and the sink of the chipset ----------
row('disks', 'sata', 3, (-284, -138), (-284, -78), 1.35, EAST)
put('disks', 'blueSink', -196, 58, 1.9, EAST)
row('disks', 'wineCap', 3, (-252, 6), (-216, 6), 1.4, EAST)
put('disks', 'transistor', -142, 74, 1.1, EAST)

# ---------- Graphics card: only its own capacitors, so that the three fans show ----------
row('graphics', 'navyCap', 2, (-104, 128), (-104, 146), 1.4, EAST)
row('graphics', 'wineCap', 2, (-122, 292), (-122, 312), 1.5, EAST)

# ---------- Sound, at the south end ----------
for i, name in enumerate(('pinkJack', 'limeJack', 'pinkJack')):
    put('sound', name, -34 + i * 19, 376, 1.2, NORTH)
row('sound', 'redCan', 4, (34, 372), (82, 372), 1.5, NORTH)
put('sound', 'brain', -86, 392, 1.1, NORTH)

# ---------- Memory ----------
row('memory', 'blueCan', 3, (72, 178), (72, 232), 1.3, WEST)
put('memory', 'ceramics', 72, 268, 1.2, WEST)
row('memory', 'transistor', 2, (118, 124), (144, 124), 1.1, NORTH)

# ---------- Fans and front panel, at the east end ----------
row('front', 'wineCap', 4, (264, -26), (264, 50), 1.5, WEST)
row('front', 'header', 2, (206, 128), (238, 128), 1.2, NORTH)
put('front', 'brain', 316, 10, 1.7, WEST)

# ---------- Far away: larger, in a few groups with the haze between them ----------
put('far', 'redMemory', 226, -330, 1.5, WEST)
put('far', 'brain', 300, -196, 2.4, WEST)
row('far', 'redCan', 4, (254, -110), (326, -110), 2.4, SOUTH)
row('far', 'blueCan', 4, (400, -60), (400, 60), 2.6, WEST)
row('far', 'sata', 2, (330, 128), (330, 172), 1.9, WEST)
put('far', 'brain', 262, 260, 2.4, WEST)
row('far', 'navyCap', 4, (170, 330), (250, 330), 2.5, NORTH)
row('far', 'choke', 3, (70, 460), (150, 460), 2.4, NORTH)
row('far', 'blueCan', 4, (-60, 480), (40, 480), 2.6, NORTH)
put('far', 'brain', -240, 380, 2.4, EAST)
row('far', 'wineCap', 4, (-250, 150), (-250, 250), 2.5, EAST)
row('far', 'choke', 3, (-330, 40), (-330, 110), 2.4, EAST)
row('far', 'blueCan', 3, (-390, -160), (-390, -60), 2.6, EAST)
row('far', 'redCan', 4, (-330, -250), (-240, -250), 2.4, SOUTH)
put('far', 'brain', -290, -350, 2.4, SOUTH)
row('far', 'blueCan', 4, (-190, -470), (-90, -470), 2.6, SOUTH)
row('far', 'choke', 3, (60, -480), (140, -480), 2.4, SOUTH)

# The arches of cable: x and z of the road, how far each foot is, and the turn.
ARCHES = [(-82.231, -100.288, -46.173, 53.996, -1.345), (46.428, 101.406, -46.375, 52.113, 2.33)]
