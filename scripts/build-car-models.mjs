#!/usr/bin/env node
/**
 * Builds the 3D vehicles used by the home screen from the Sketchfab glTF sources.
 *
 *   pnpm models:build            build every model
 *   pnpm models:build yamaha_r1  build one model
 *   pnpm models:build --inspect  also print the final node tree (names, bounds, materials)
 *
 * Sources live in assets-src/<src>/scene.gltf (gitignored, downloaded by hand from
 * Sketchfab as "glTF"): assets-src/cars/… and assets-src/motos/…. Output goes to
 * public/models/<file>.glb. A model whose source is missing is skipped.
 *
 * Per model the script: removes unused nodes (logos, plates…), splits meshes that hold both
 * sides of the vehicle (Audi doors) into _L/_R nodes, renames the materials the app relies on
 * (paint_body, caliper, brake_rotor, glass), normalises size/position to the app's frame
 * (cars 4.65 m long, motorcycles 3.4 units so they fill the stage like a car; wheels on y=0,
 * centred, front towards +Z, left side towards +X) and compresses everything (meshopt
 * geometry + webp textures). Pivots/hinges are built at runtime (components/car3d/rig-*.ts).
 */
import { existsSync } from "node:fs"
import { mkdir, stat } from "node:fs/promises"
import path from "node:path"
import { NodeIO, getBounds } from "@gltf-transform/core"
import { ALL_EXTENSIONS } from "@gltf-transform/extensions"
import {
  dedup,
  meshopt,
  prune,
  simplify,
  textureCompress,
  weld,
} from "@gltf-transform/functions"
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer"
import sharp from "sharp"

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")
const CAR_LENGTH = 4.65
const MOTORCYCLE_LENGTH = 3.4

/** @typedef {{ name: string, color?: [number, number, number], metalness?: number, roughness?: number, keepTextures?: boolean }} MaterialSpec */

const MODELS = {
  audi_a4: {
    src: "cars/audi-a4",
    targetLength: CAR_LENGTH,
    out: "audi-a4.glb",
    remove: [/^audi-logo/],
    // Meshes that hold the left and right part in one (mirror modifier applied).
    splitSides: [
      /^front-door_\d+$/,
      /^rear-door_\d+$/,
      /^door-knob-(front|rear)_\d+$/,
      /^side-glass\.00[12]_\d+$/,
      /^side-glass-trim\.00[12]_\d+$/,
      /^side-trim-doors-(front|rear)_\d+$/,
      /^door-(front|rear)-panel-internal_\d+$/,
      /^side-mirror(-trim)?_\d+$/,
    ],
    materials: [
      { match: /^Car_Paint_-_All_Colors$/, spec: { name: "paint_body" } },
      { match: /Calipers/, spec: { name: "caliper" } },
      { match: /^brake-disc$/, spec: { name: "brake_rotor", keepTextures: true } },
      { match: /^Glass_ext(-tinted)?$/, spec: { name: "glass" } },
    ],
    // Not simplified: it bends the door/body panel edges and opens visible gaps between them.
    simplifyRatio: 1,
    textureSize: 1024,
  },
  porsche_911: {
    src: "cars/porsche-911",
    targetLength: CAR_LENGTH,
    out: "porsche-911.glb",
    remove: [/^Rear_logo$/, /^ikHandle/, /^nurbsCircle/],
    splitSides: [],
    // The paint is baked into texture atlases: give the painted meshes their own plain material.
    assignByNode: [
      {
        match: /Body_Paint_Jet_Black/,
        spec: { name: "paint_body", color: [0.8, 0.8, 0.8], metalness: 0.5, roughness: 0.3 },
      },
      {
        match: /^wheelbrake_Rotor_/,
        spec: { name: "brake_rotor", keepTextures: true },
      },
    ],
    materials: [{ match: /^Dials_Glass_t$/, spec: { name: "glass", keepTextures: true } }],
    // The source clip opens doors + rear spoiler; doors are driven in code.
    dropAnimationTargets: [/^(Left|Right)_door$/, /^nurbsCircle/],
    renameAnimation: "spoiler",
    // Not simplified: it leaves visible waves in the body reflections.
    simplifyRatio: 1,
    textureSize: 1024,
    // Interior textures (seats, steering wheel, belts, gauges, stitching) are barely visible.
    smallTextures: /zuoyi|fangxiangpan|Belt|Stich|yibiao|Interior_Detail/,
  },
  // Motorcycles. Their parts are found by material + position (`parts`, see splitIntoParts):
  // run `node scripts/build-car-models.mjs <id> --inspect` to check what each rule took.
  honda_twister_300: {
    src: "motos/honda-twister-300",
    out: "honda-twister-300.glb",
    targetLength: MOTORCYCLE_LENGTH,
    // Degrees around Y so the front faces +Z and the chain side (left) +X.
    rotateY: -90,
    materials: [{ match: /^cor_moto\.002_Vermelha$/, spec: { name: "paint_body" } }],
    parts: [
      // Discs, their bolts and carriers (right side, -X). The rear sprocket is on the left.
      { part: "brake", node: /^(Cylinder013|cb_modelo_gta454_3_296|cb_modelo_gta542_2_210|cb_modelo_gta542_208|cb_modelo_gta454_293)/, where: { x: [-1, 0.05] }, byAxle: true },
      { part: "brake", material: /^MATERIAL_TANQUE$/, where: { x: [-0.2, -0.05], y: [0.5, 0.75], z: [0.9, 1.08] }, byAxle: true }, // front caliper
      { part: "chain", node: /^(cb_modelo_gta347_292|cb_modelo_gta454_2_295|cb_modelo_gta454_3_296)/ },
      { part: "wheel", node: /^(Dianteira_217|Traseira_299)$/, byAxle: true },
      // Rider seat only (the pillion seat stays).
      { part: "seat", material: /^COURINO$/, where: { z: [-0.75, 1] } },
      { part: "engine", node: /^motor002_223$/ },
      // Swingarm + chain adjusters.
      { part: "rear", material: /^(MATERIAL_TANQUE|Matte__FF6C6C6C__spec_\.003)$/, where: { y: [0.35, 0.8], z: [-1.3, -0.3] } },
      // Fork, front fender, headlight, dash, handlebar, mirrors: everything ahead of the steering axis.
      { part: "steer", where: { y: [0.25, 3], ahead: { wheel: [0.49, 1.21], rake: 25, margin: 0.18 } } },
    ],
    // ~730k triangles in the source, most of them in tiny bolts.
    simplifyRatio: 0.05,
    simplifyError: 0.02,
    // Stronger quantization (octahedral normals…): ~4.8 MB at "medium".
    meshoptLevel: "high",
    textureSize: 1024,
  },
  yamaha_r1: {
    src: "motos/yamaha-r1",
    out: "yamaha-r1.glb",
    targetLength: MOTORCYCLE_LENGTH,
    rotateY: 180,
    materials: [
      // The paint is in the livery texture: its blue is masked and tinted at runtime.
      { match: /^Main_Decals$/, spec: { name: "paint_livery", keepTextures: true } },
      { match: /^Main_Decals_-_Plastics$/, spec: { name: "paint_livery_plastic", keepTextures: true } },
      { match: /^Main_Decals_-_Aluminum$/, spec: { name: "paint_livery_metal", keepTextures: true } },
      { match: /^Windshield$/, spec: { name: "glass" } },
      { match: /^Rims$/, spec: { name: "Rims", color: [0.022, 0.022, 0.022], metalness: 0.45, roughness: 0.36 } },
    ],
    liveryMasks: [{ match: /^paint_livery/, hue: [0.55, 0.86], minSat: 0.3, refValue: 0.5 }],
    parts: [
      // A stray quad with the livery texture lying on the ground.
      { part: "_remove", material: /^paint_livery/, where: { y: [-1, 0.05] } },
      { part: "brake", material: /^Brake_Discs$/, byAxle: true },
      // Front calipers (behind the axle) and the rear caliper (right side).
      { part: "brake", material: /^Mechanicals$/, where: { absX: [0.05, 0.2], y: [0.4, 0.7], z: [0.85, 1.05] }, byAxle: true },
      { part: "brake", material: /^Mechanicals$/, where: { x: [-0.3, -0.1], y: [0.35, 0.7], z: [-1.2, -0.95] }, byAxle: true },
      { part: "chain", material: /^(Chain|Sprocket)$/ },
      { part: "wheel", material: /^(Front_Tire|Rear_Tire|Rims)$/, byAxle: true },
      { part: "seat", material: /^Seats$/, where: { z: [-0.85, 1] } },
      // Fairing sides, pulled out to show the engine.
      { part: "panel", material: /^paint_livery/, where: { absX: [0.15, 1], y: [0.5, 1.2], z: [-0.2, 0.9] }, bySide: true },
      { part: "rear", material: /^Mechanicals/, where: { y: [0.3, 0.95], z: [-1.0, -0.25] } },
      { part: "engine", material: /^Mechanicals/, where: { y: [0.3, 0.9], z: [-0.25, 0.7] } },
      // Handlebar controls, clip-ons, triple clamps, fork, front fender. The fairing, mirrors
      // and radiator are frame-mounted.
      { part: "steer", material: /^(Forks|Front_End|Front_End_-_Aluminum)$/ },
      { part: "steer", material: /^(Mechanicals|Bolts)$/, where: { absX: [0, 0.35], y: [0.25, 3], ahead: { wheel: [0.49, 1.21], rake: 24, margin: 0.2 } } },
      { part: "steer", material: /^paint_livery_metal$/, where: { y: [0.25, 1.05], ahead: { wheel: [0.49, 1.21], rake: 24, margin: 0.2 } } },
    ],
    simplifyRatio: 1,
    textureSize: 1024,
  },
}

const args = process.argv.slice(2)
const inspect = args.includes("--inspect")
const only = args.filter((a) => !a.startsWith("--"))

await MeshoptDecoder.ready
await MeshoptEncoder.ready
await MeshoptSimplifier.ready

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  })

for (const [id, car] of Object.entries(MODELS)) {
  if (only.length && !only.includes(id)) continue
  await buildModel(id, car)
}

async function buildModel(id, car) {
  const src = path.join(ROOT, "assets-src", car.src, "scene.gltf")
  const out = path.join(ROOT, "public/models", car.out)
  console.log(`\n▶ ${id}  ${path.relative(ROOT, src)}`)
  if (!existsSync(src)) {
    console.log(`  ⚠ source missing: download it from Sketchfab as "glTF" into ${path.relative(ROOT, path.dirname(src))}/`)
    return
  }
  const doc = await io.read(src)
  const root = doc.getRoot()

  // 1. Remove unused nodes (and their children).
  for (const node of root.listNodes()) {
    if ((car.remove ?? []).some((re) => re.test(node.getName()))) disposeTree(node)
  }

  // 2. Split two-sided meshes into _L (+X, the car's left) and _R.
  for (const node of [...root.listNodes()]) {
    if ((car.splitSides ?? []).some((re) => re.test(node.getName()))) splitBySide(doc, node)
  }

  // 3. Materials.
  for (const { match, spec } of car.materials ?? []) {
    for (const mat of root.listMaterials()) {
      if (match.test(mat.getName())) applyMaterialSpec(mat, spec)
    }
  }
  for (const { match, spec } of car.assignByNode ?? []) {
    const created = doc.createMaterial(spec.name)
    let template = null
    for (const node of root.listNodes()) {
      if (!hasAncestorMatching(node, match)) continue
      const mesh = node.getMesh()
      if (!mesh) continue
      for (const prim of mesh.listPrimitives()) {
        template ??= prim.getMaterial()
        prim.setMaterial(created)
      }
    }
    if (template) copyMaterial(template, created)
    applyMaterialSpec(created, spec)
  }

  // 4. Animations.
  for (const anim of root.listAnimations()) {
    if (car.dropAnimationTargets) {
      for (const channel of anim.listChannels()) {
        const target = channel.getTargetNode()
        if (!target || car.dropAnimationTargets.some((re) => re.test(target.getName()))) {
          channel.dispose()
        }
      }
    }
    if (car.renameAnimation) anim.setName(car.renameAnimation)
  }

  // 5. Normalise: wrap everything in a root that turns/scales/moves the model to the app's frame.
  const scene = root.getDefaultScene() ?? root.listScenes()[0]
  if (car.rotateY) {
    const turn = doc.createNode("turn")
    const a = (car.rotateY * Math.PI) / 180
    turn.setRotation([0, Math.sin(a / 2), 0, Math.cos(a / 2)])
    for (const child of scene.listChildren()) turn.addChild(child)
    scene.addChild(turn)
  }
  const { min, max } = getBounds(scene)
  const length = max[2] - min[2]
  const s = car.targetLength / length
  const wrapper = doc.createNode("car")
  for (const child of scene.listChildren()) wrapper.addChild(child)
  scene.addChild(wrapper)
  wrapper.setScale([s, s, s])
  wrapper.setTranslation([
    -((min[0] + max[0]) / 2) * s,
    -min[1] * s,
    -((min[2] + max[2]) / 2) * s,
  ])

  // 5b. Split merged meshes into the parts the app animates (`pit_<part>` nodes, motorcycles).
  if (car.parts) splitIntoParts(doc, car.parts)

  // 5c. Livery textures: store a paint mask in the alpha channel (see maskLivery).
  for (const { match, ...mask } of car.liveryMasks ?? []) await maskLivery(doc, match, mask)

  // 6. Optimise. Tangents/extra UVs/colours aren't used by the app's materials (three.js derives
  // tangent frames for normal maps), and they make up a large share of the file.
  for (const prim of root.listMeshes().flatMap((m) => m.listPrimitives())) {
    for (const semantic of ["TANGENT", "TEXCOORD_1", "COLOR_0"]) {
      const attr = prim.getAttribute(semantic)
      if (attr) prim.setAttribute(semantic, null)
    }
    // UVs of untextured materials (most of the Twister's) are dead weight.
    const mat = prim.getMaterial()
    const textured =
      mat &&
      (mat.getBaseColorTexture() ||
        mat.getNormalTexture() ||
        mat.getMetallicRoughnessTexture() ||
        mat.getOcclusionTexture() ||
        mat.getEmissiveTexture())
    if (!textured && prim.getAttribute("TEXCOORD_0")) prim.setAttribute("TEXCOORD_0", null)
  }
  await doc.transform(
    prune({ keepLeaves: false }),
    dedup(),
    weld(),
    ...(car.simplifyRatio >= 1 ? [] : [simplify({ simplifier: MeshoptSimplifier, ratio: car.simplifyRatio, error: car.simplifyError ?? 0.0004, lockBorder: true })]),
    ...(car.smallTextures
      ? [
          textureCompress({
            encoder: sharp,
            targetFormat: "webp",
            resize: [512, 512],
            quality: 80,
            pattern: car.smallTextures,
          }),
        ]
      : []),
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize: [car.textureSize, car.textureSize],
      quality: 82,
      ...(car.smallTextures ? { pattern: new RegExp(`^(?!.*(${car.smallTextures.source}))`) } : {}),
    }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: car.meshoptLevel ?? "medium" }),
  )

  await mkdir(path.dirname(out), { recursive: true })
  await io.write(out, doc)
  const { size } = await stat(out)
  const tris = root
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3, 0)
  const b = getBounds(scene)
  console.log(
    `  ✓ ${path.relative(ROOT, out)}  ${(size / 1024 / 1024).toFixed(2)} MB  ${Math.round(tris / 1000)}k tris  ` +
      `${root.listTextures().length} textures  size ${fmt(b.max[0] - b.min[0])}×${fmt(b.max[1] - b.min[1])}×${fmt(b.max[2] - b.min[2])}`,
  )
  if (inspect) printTree(scene)
}

// ---------------------------------------------------------------------------

function disposeTree(node) {
  for (const child of node.listChildren()) disposeTree(child)
  node.dispose()
}

function hasAncestorMatching(node, re) {
  for (let n = node; n; n = n.getParentNode()) if (re.test(n.getName())) return true
  return false
}

/** Replaces `node` with `<base>_L` / `<base>_R` siblings, splitting each triangle by its world X. */
function splitBySide(doc, node) {
  const parent = node.getParentNode()
  const base = node.getName().replace(/_\d+$/, "")
  const buffer = doc.getRoot().listBuffers()[0]
  const sides = {
    L: doc.createNode(`${base}_L`),
    R: doc.createNode(`${base}_R`),
  }
  for (const side of Object.values(sides)) {
    side.setTranslation(node.getTranslation()).setRotation(node.getRotation()).setScale(node.getScale())
    if (parent) parent.addChild(side)
    else doc.getRoot().getDefaultScene().addChild(side)
  }

  const meshNodes = node.getMesh() ? [node] : []
  for (const c of node.listChildren()) if (c.getMesh()) meshNodes.push(c)

  for (const meshNode of meshNodes) {
    const world = meshNode.getWorldMatrix()
    const mesh = meshNode.getMesh()
    const out = { L: doc.createMesh(`${mesh.getName()}_L`), R: doc.createMesh(`${mesh.getName()}_R`) }
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION")
      const idx = prim.getIndices()
      const count = idx ? idx.getCount() : pos.getCount()
      const buckets = { L: [], R: [] }
      const v = [0, 0, 0]
      for (let t = 0; t < count; t += 3) {
        let cx = 0
        const tri = []
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx.getScalar(t + k) : t + k
          pos.getElement(vi, v)
          cx += world[0] * v[0] + world[4] * v[1] + world[8] * v[2] + world[12]
          tri.push(vi)
        }
        buckets[cx > 0 ? "L" : "R"].push(...tri)
      }
      for (const side of ["L", "R"]) {
        if (!buckets[side].length) continue
        const p = prim.clone()
        p.setIndices(
          doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(buckets[side])).setBuffer(buffer),
        )
        out[side].addPrimitive(p)
      }
    }
    for (const side of ["L", "R"]) {
      if (!out[side].listPrimitives().length) continue
      const child =
        meshNode === node
          ? sides[side].setMesh(out[side])
          : doc
              .createNode(`${meshNode.getName()}_${side}`)
              .setTranslation(meshNode.getTranslation())
              .setRotation(meshNode.getRotation())
              .setScale(meshNode.getScale())
              .setMesh(out[side])
      if (child !== sides[side]) sides[side].addChild(child)
    }
  }
  disposeTree(node)
}

/**
 * @typedef {{
 *   x?: [number, number], y?: [number, number], z?: [number, number], absX?: [number, number],
 *   ahead?: { wheel: [number, number], rake: number, margin?: number },
 * }} Where  Conditions on an island's centre, in the app's frame (metres after normalising).
 *   `ahead`: in front of the steering axis (through the front wheel's [y, z] centre, raked
 *   `rake` degrees back), minus `margin`.
 * @typedef {{ part: string, material?: RegExp, node?: RegExp, where?: Where, byAxle?: boolean, bySide?: boolean }} PartRule
 *   `byAxle` / `bySide` suffix the part with _F/_R (island ahead of/behind z=0) or _L/_R (+X/-X), so
 *   front/rear wheels or left/right panels merged in one source mesh become separate nodes.
 *   Part `_remove` drops the island.
 */

/**
 * Moves every connected piece ("island") of geometry that matches a rule into a sibling node
 * named `pit_<part>`; the first matching rule wins and unmatched geometry stays where it was.
 * Motorcycle exports merge many parts per material (both rims in one mesh, the fork with the
 * frame…), so the rig can't pick them by node name.
 * @param {PartRule[]} rules
 */
function splitIntoParts(doc, rules) {
  const root = doc.getRoot()
  const buffer = root.listBuffers()[0]
  const stats = {}
  for (const node of [...root.listNodes()]) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const world = node.getWorldMatrix()
    const rest = doc.createMesh(mesh.getName())
    /** @type {Map<string, import("@gltf-transform/core").Mesh>} */
    const parts = new Map()
    let changed = false

    for (const prim of mesh.listPrimitives()) {
      const material = prim.getMaterial()?.getName() ?? ""
      const candidates =
        prim.getMode() === 4
          ? rules.filter((r) => (!r.material || r.material.test(material)) && (!r.node || hasAncestorMatching(node, r.node)))
          : []
      if (!candidates.length) {
        rest.addPrimitive(prim)
        continue
      }
      const { triIsland, centers } = islandsOf(prim, world)
      const islandPart = centers.map((c) => {
        const rule = candidates.find((r) => matchesWhere(c, r.where))
        if (!rule) return null
        if (rule.byAxle) return `${rule.part}_${c[2] > 0 ? "F" : "R"}`
        if (rule.bySide) return `${rule.part}_${c[0] > 0 ? "L" : "R"}`
        return rule.part
      })
      const idx = prim.getIndices()
      const buckets = new Map()
      triIsland.forEach((island, t) => {
        const part = islandPart[island] ?? ""
        let list = buckets.get(part)
        if (!list) buckets.set(part, (list = []))
        for (let k = 0; k < 3; k++) list.push(idx ? idx.getScalar(t * 3 + k) : t * 3 + k)
      })
      if (buckets.size === 1 && buckets.has("")) {
        rest.addPrimitive(prim)
        continue
      }
      changed = true
      for (const [part, list] of buckets) {
        const p = prim.clone()
        p.setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(list)).setBuffer(buffer))
        if (!part) {
          rest.addPrimitive(p)
          continue
        }
        if (part === "_remove") {
          stats[part] = (stats[part] ?? 0) + list.length / 3
          p.dispose()
          continue
        }
        if (!parts.has(part)) parts.set(part, doc.createMesh(`pit_${part}`))
        parts.get(part).addPrimitive(p)
        stats[part] = (stats[part] ?? 0) + list.length / 3
      }
    }

    if (!changed) {
      rest.dispose()
      continue
    }
    const parent = node.getParentNode()
    for (const [part, partMesh] of parts) {
      const child = doc
        .createNode(`pit_${part}`)
        .setTranslation(node.getTranslation())
        .setRotation(node.getRotation())
        .setScale(node.getScale())
        .setMesh(partMesh)
      parent.addChild(child)
    }
    node.setMesh(rest.listPrimitives().length ? rest : null)
  }
  console.log(
    "  parts: " +
      Object.entries(stats)
        .map(([part, tris]) => `${part} ${Math.round(tris / 1000)}k`)
        .join(", "),
  )
}

/** Connected pieces of a triangle primitive (vertices at the same position count as connected). */
function islandsOf(prim, world) {
  const pos = prim.getAttribute("POSITION")
  const idx = prim.getIndices()
  const n = pos.getCount()
  const parent = new Int32Array(n).map((_, i) => i)
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const union = (a, b) => {
    a = find(a)
    b = find(b)
    if (a !== b) parent[a] = b
  }
  const v = [0, 0, 0]
  const worldPos = new Float32Array(n * 3)
  const seen = new Map()
  for (let i = 0; i < n; i++) {
    pos.getElement(i, v)
    const key = `${v[0]},${v[1]},${v[2]}`
    const same = seen.get(key)
    if (same === undefined) seen.set(key, i)
    else union(i, same)
    for (let r = 0; r < 3; r++) {
      worldPos[i * 3 + r] = world[r] * v[0] + world[4 + r] * v[1] + world[8 + r] * v[2] + world[12 + r]
    }
  }
  const triCount = (idx ? idx.getCount() : n) / 3
  const vertex = (t, k) => (idx ? idx.getScalar(t * 3 + k) : t * 3 + k)
  for (let t = 0; t < triCount; t++) {
    union(vertex(t, 0), vertex(t, 1))
    union(vertex(t, 0), vertex(t, 2))
  }
  const ids = new Map()
  const boxes = []
  const triIsland = new Int32Array(triCount)
  for (let t = 0; t < triCount; t++) {
    const r = find(vertex(t, 0))
    let id = ids.get(r)
    if (id === undefined) {
      ids.set(r, (id = boxes.length))
      boxes.push([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity])
    }
    triIsland[t] = id
    const box = boxes[id]
    for (let k = 0; k < 3; k++) {
      const i = vertex(t, k) * 3
      for (let d = 0; d < 3; d++) {
        box[d] = Math.min(box[d], worldPos[i + d])
        box[d + 3] = Math.max(box[d + 3], worldPos[i + d])
      }
    }
  }
  return { triIsland, centers: boxes.map((b) => [0, 1, 2].map((d) => (b[d] + b[d + 3]) / 2)) }
}

/** @param {number[]} c @param {Where} [where] */
function matchesWhere(c, where = {}) {
  const within = (value, range) => !range || (value >= range[0] && value <= range[1])
  if (!within(c[0], where.x) || !within(c[1], where.y) || !within(c[2], where.z)) return false
  if (!within(Math.abs(c[0]), where.absX)) return false
  if (where.ahead) {
    const { wheel, rake, margin = 0 } = where.ahead
    const axisZ = wheel[1] - Math.tan((rake * Math.PI) / 180) * (c[1] - wheel[0])
    if (c[2] < axisZ - margin) return false
  }
  return true
}

/**
 * Paint baked into a livery texture (R1): pixels in the hue window become a grey shade
 * (brightness relative to `refValue`) with alpha = mask. The app multiplies masked pixels by
 * the chassis colour (model-shared.tsx), keeping decals, logos and other colours as they are.
 * Alpha is free to use because these materials are opaque.
 */
async function maskLivery(doc, match, { hue: [h0, h1], minSat, refValue }) {
  const done = new Set()
  for (const mat of doc.getRoot().listMaterials()) {
    const tex = match.test(mat.getName()) ? mat.getBaseColorTexture() : null
    if (!tex || done.has(tex)) continue
    done.add(tex)
    const { data, info } = await sharp(Buffer.from(tex.getImage()))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      const sat = max ? (max - min) / max : 0
      let h = 0
      if (max !== min) {
        if (max === r) h = (g - b) / (max - min)
        else if (max === g) h = (b - r) / (max - min) + 2
        else h = (r - g) / (max - min) + 4
        h = (((h / 6) % 1) + 1) % 1
      }
      const mask = h >= h0 && h <= h1 ? Math.min(1, Math.max(0, (sat - minSat) / 0.15)) : 0
      const shade = Math.min(1, max / refValue) * 255
      for (let k = 0; k < 3; k++) data[i + k] = Math.round(data[i + k] + (shade - data[i + k]) * mask)
      data[i + 3] = Math.round(mask * 255)
    }
    const png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
    tex.setImage(new Uint8Array(png)).setMimeType("image/png")
  }
}

function copyMaterial(from, to) {
  to.setBaseColorFactor(from.getBaseColorFactor())
    .setMetallicFactor(from.getMetallicFactor())
    .setRoughnessFactor(from.getRoughnessFactor())
    .setNormalTexture(from.getNormalTexture())
    .setDoubleSided(from.getDoubleSided())
}

/** @param {import("@gltf-transform/core").Material} mat @param {MaterialSpec} spec */
function applyMaterialSpec(mat, spec) {
  if (spec.name) mat.setName(spec.name)
  if (!spec.keepTextures) {
    mat.setBaseColorTexture(null).setMetallicRoughnessTexture(null)
  }
  if (spec.color) mat.setBaseColorFactor([...spec.color, 1])
  if (spec.metalness !== undefined) mat.setMetallicFactor(spec.metalness)
  if (spec.roughness !== undefined) mat.setRoughnessFactor(spec.roughness)
}

function printTree(scene) {
  const walk = (node, depth) => {
    const b = node.getMesh() ? getBounds(node) : null
    const bb = b ? `  [${b.min.map(fmt)}]..[${b.max.map(fmt)}]` : ""
    const mats = node.getMesh()
      ? `  {${[...new Set(node.getMesh().listPrimitives().map((p) => p.getMaterial()?.getName()))].join(",")}}`
      : ""
    console.log(`${"  ".repeat(depth)}${node.getName()}${bb}${mats}`)
    for (const c of node.listChildren()) walk(c, depth + 1)
  }
  for (const n of scene.listChildren()) walk(n, 1)
}

function fmt(n) {
  return (+n).toFixed(2)
}
