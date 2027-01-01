"""Render matching clay and painted face studies with Blender. Run on a fresh background session."""
import importlib
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

ART = Path(__file__).resolve().parents[4] / 'art'
sys.path.insert(0, str(ART))
from hero import build, finish


def studio(scene):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 6
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = 1770, 592
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes['Background']
    background.inputs[0].default_value = (0.80, 0.84, 0.96, 1)
    background.inputs[1].default_value = 0.40

    def area(at, name, power, color):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, 'AREA'))
        light.data.energy, light.data.size, light.data.color = power, 4, color
        light.location = at
        light.rotation_euler = (Vector((0, 0.24, 2.65)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(light)

    area((-3.5, -5, 7), 'Key', 450, (1, 0.90, 0.82))
    area((4, -4, 3.6), 'Fill', 160, (0.95, 0.96, 1))
    area((1, 3, 6), 'Rim', 190, (1, 0.87, 0.74))
    area((0, -4, 0), 'Bounce', 85, (1, 0.85, 0.79))
    camera = bpy.data.objects.new('Study', bpy.data.cameras.new('Study'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 4.47
    camera.location = (0, -8, 2.34)
    camera.rotation_euler = (math.pi / 2, 0, 0)

    mat = bpy.data.materials.new('Warm grey')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    emit = nodes.new('ShaderNodeEmission')
    emit.inputs[0].default_value = (0.56, 0.50, 0.48, 1)
    mat.node_tree.links.new(emit.outputs[0], nodes['Material Output'].inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 3, 2.65), rotation=(math.pi / 2, 0, 0))
    backdrop = bpy.context.object
    backdrop.data.materials.append(mat)
    backdrop.visible_shadow = backdrop.visible_diffuse = backdrop.visible_glossy = False


def study(module, output, extras):
    if not module.isidentifier() or not (ART / (module + '.py')).is_file():
        raise ValueError('Use a hero script name from art/ without the .py extension.')
    hero = importlib.import_module(module)
    # Build once. Both renders use the same face, lighting and camera.
    build(hero.materials, [(hero.head, 'face')] + [(getattr(hero, part), 'extra') for part in extras])
    scene = bpy.context.scene
    studio(scene)
    parts = [o for o in bpy.data.objects if o.type == 'MESH' and o.get('part') in ('face', 'extra')]
    views = []
    angles = [(-1.50, 0), (0.10, -1.06), (1.60, -math.pi / 2)]
    if module == 'chester':
        # Leave room for the mohawk and keep the glasses visible in the middle view.
        scene.render.resolution_x, scene.render.resolution_y = 1560, 648
        scene.camera.location.z = 2.715
        scene.camera.data.ortho_scale = 5.06
        angles = [(-1.61, 0), (0.05, -0.76), (1.605, -math.pi / 2)]
    for dx, angle in angles:
        turn = Matrix.Translation((dx, 0, 0)) @ Matrix.Rotation(angle, 4, 'Z') @ Matrix.Translation((0, -0.30, 0))
        for part in parts:
            view = part.copy()
            scene.collection.objects.link(view)
            view.parent = None
            view.matrix_world = turn @ part.matrix_world
            views.append(view)
    for part in parts:
        part.hide_render = True
    output.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(output / f'{module}-painted.png')
    bpy.ops.render.render(write_still=True)
    clay = finish('Study clay', 0xCBC1B8, 0.71)
    for view in views:
        if view['part'] == 'extra':
            view.hide_render = True
    for part in parts:
        part.data.materials.clear()
        part.data.materials.append(clay)
    scene.render.filepath = str(output / f'{module}-clay.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    name, folder, *extra = sys.argv[sys.argv.index('--') + 1:]
    study(name, Path(folder).resolve(), extra)
