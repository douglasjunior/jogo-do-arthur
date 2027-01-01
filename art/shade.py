"""One linear shadow map for the lap. Coordinates here are in pixels, from the bottom left."""
import math
import bpy
import numpy as np
from toolbox import active

PAD = 12
# The shadows of the karts are much darker than the light of the sky would leave them. These follow, down to DEEPEST, or a tunnel would be black.
DEEPEST, CONTRAST = .16, 2.6
OPEN = .95  # From this share of the light on, the ground is clear: what is left is grain, which would double the size of the picture.


class Atlas:
    def __init__(self, lap):
        # Keep the two roads at a crossing on different parts of the strip.
        self.lap = lap
        self.rows = math.ceil(lap.length / 540)
        self.span = math.ceil(lap.n / self.rows)
        self.across = math.ceil(max(lap.width[-1] + lap.width[1]) / .15)
        self.pitch = self.across + 2 * PAD
        self.along = round(self.span * lap.step / .15)
        self.width = self.along + 2 * PAD
        self.height = self.rows * self.pitch

    def strip(self, along, side):
        """Each triangle belongs to one row, including its corners on the cut."""
        lap = self.lap
        row = np.floor(along.mean(1) / self.span)[:, None]
        i = along.astype(int) % lap.n
        across = (side + lap.width[-1][i]) / (lap.width[-1][i] + lap.width[1][i])
        return np.stack([PAD + (along - row * self.span) * self.along / self.span,
                         PAD + row * self.pitch + across * self.across], 2)

    def layout(self, pile):
        # A continuous floor takes one rectangle. Separate islands get their own,
        # so that empty space and the sides of cliffs cost nothing.
        patches = []
        starts = np.cumsum([0] + [len(faces) for faces in pile.faces])
        for index, points, faces in pile.tops:
            xz = points[:, [0, 2]] / .33
            w, h = np.ceil(np.ptp(xz, axis=0)).astype(int) + 2 * PAD
            patches.append((h, w, xz - xz.min(0), points, faces, starts[index]))
            self.width = max(self.width, w)
        x, y = self.width, self.height
        uv = np.concatenate(pile.uvs).reshape(-1, 3, 2)
        for h, w, xz, points, faces, start in sorted(patches, key=lambda p: -p[0]):
            if x + w > self.width:
                x, y = 0, self.height
                self.height += h
            a, b, c = points[faces].transpose(1, 0, 2)
            normal = np.cross(b - a, c - a)
            up = normal[:, 1] > .8 * np.linalg.norm(normal, axis=1)
            uv[start:start + len(faces)][up] = xz[faces[up]] + [x + PAD, y + PAD]
            x += w
        self.width = math.ceil(self.width / 4) * 4
        self.height = math.ceil((self.height + 32) / 4) * 4
        return uv

    def coordinates(self, maps):
        # The unused faces all read white, even after texture compression.
        uv = np.concatenate(maps).reshape(-1, 2)
        uv[uv[:, 0] == 0] = (16, self.height - PAD)
        return uv / [self.width, self.height]

    def bake(self, ground, clay, uv, light, minimum):
        scene = bpy.context.scene
        bake = scene.render.bake
        active(ground)
        mesh = ground.data
        # Keep the faces with full vertex light outside the bake.
        coords = np.where(uv == 0, -1, uv) / [self.width, self.height]
        mesh.uv_layers.active.data.foreach_set('uv', coords.astype('f').ravel())
        image = bpy.data.images.new('shade', self.width, self.height, float_buffer=True, is_data=True)
        tree = clay.node_tree
        target = tree.nodes.new('ShaderNodeTexImage')
        target.image = image
        tree.nodes.active = target
        bake.target, bake.margin_type, bake.margin = 'IMAGE_TEXTURES', 'EXTEND', PAD - 1

        def luminance(kind):
            bpy.ops.object.bake(type=kind)
            pixels = np.empty(self.width * self.height * 4, 'f')
            image.pixels.foreach_get(pixels)
            return pixels.reshape(self.height, self.width, 4) @ np.array([.2126, .7152, .0722, 0], 'f')

        true = luminance('DIFFUSE')
        # Emission interpolates the open light on exactly the same triangles as the game.
        mesh.color_attributes['light'].data.foreach_set('color', np.c_[light, np.ones(len(light))].astype('f').ravel())
        color = tree.nodes.new('ShaderNodeVertexColor')
        color.layer_name = 'light'
        emission = tree.nodes.new('ShaderNodeEmission')
        tree.links.new(color.outputs[0], emission.inputs[0])
        tree.links.new(emission.outputs[0], tree.nodes.get('Material Output').inputs[0])
        samples = scene.cycles.samples
        scene.cycles.samples = 1
        opened = luminance('EMIT')
        scene.cycles.samples = samples
        tree.links.new(tree.nodes['Principled BSDF'].outputs[0], tree.nodes['Material Output'].inputs[0])
        for node in (color, emission, target):
            tree.nodes.remove(node)
        land = true[self.rows*self.pitch:]
        np.maximum(land, minimum, out=land)
        ratio = np.minimum(1, np.divide(true, opened, out=np.ones_like(true), where=opened > .001))
        # Average nearby samples with similar light, keeping the sunlit edges sharp.
        for step in (1, 2):
            total, weight = ratio.copy(), np.ones_like(ratio)
            for axis in (0, 1):
                for shift in (-step, step):
                    near = np.roll(ratio, shift, axis)
                    share = np.maximum(0, 1 - np.abs(near - ratio) * 7)
                    total += near * share
                    weight += share
            ratio = total / weight
        ratio = DEEPEST + (1 - DEEPEST) * np.minimum(1, ratio / OPEN) ** CONTRAST
        # The mipmaps must see the next stretch of road on both sides of each cut.
        rows = ratio[:self.rows*self.pitch].reshape(self.rows, self.pitch, self.width)
        for i, row in enumerate(rows):
            end = PAD + round(min(self.span, self.lap.n - i*self.span) * self.along / self.span)
            following = rows[(i+1) % self.rows]
            following[:, :PAD] = row[:, end-PAD:end]
            row[:, end:end+PAD] = following[:, PAD:2*PAD]
        ratio[-24:] = 1
        pixels = np.ones((self.height, self.width, 4), 'f')
        pixels[:, :, :3] = ratio[:, :, None]
        image.pixels.foreach_set(pixels.ravel())
        scene.render.dither_intensity = 0
        scene.render.image_settings.file_format = 'PNG'
        scene.render.image_settings.color_mode = 'BW'
        scene.view_settings.view_transform = 'Raw'
        image.save_render(f'{self.lap.folder}/{self.lap.name}-shade.png', scene=scene)
