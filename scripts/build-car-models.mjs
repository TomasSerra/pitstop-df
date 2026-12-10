#!/usr/bin/env node
/**
 * Builds the 3D cars used by the home screen from the Sketchfab glTF sources.
 *
 *   pnpm models:build            build every car
 *   pnpm models:build audi_a4    build one car
 *   pnpm models:build --inspect  also print the final node tree
 *
 * Sources live in assets-src/cars/<dir>/scene.gltf (gitignored, downloaded by hand from
 * Sketchfab as "glTF"). Output goes to public/models/<file>.glb.
 *
 * Per car the script: removes unused nodes (logos, plates…), splits meshes that hold both
 * sides of the car (Audi doors) into _L/_R nodes, renames the materials the app relies on
 * (paint_body, caliper, brake_rotor, glass), normalises size/position to the app's car
 * (4.65 m long, wheels on y=0, centred, front towards +Z) and compresses everything
 * (meshopt geometry + webp textures). Pivots/hinges are built at runtime (components/car3d/rig-car.ts).
 */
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
const TARGET_LENGTH = 4.65

/** @typedef {{ name: string, color?: [number, number, number], metalness?: number, roughness?: number, keepTextures?: boolean }} MaterialSpec */

const CARS = {
  audi_a4: {
    dir: "audi-a4",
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
    dir: "porsche-911",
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

for (const [id, car] of Object.entries(CARS)) {
  if (only.length && !only.includes(id)) continue
  await buildCar(id, car)
}

async function buildCar(id, car) {
  const src = path.join(ROOT, "assets-src/cars", car.dir, "scene.gltf")
  const out = path.join(ROOT, "public/models", car.out)
  console.log(`\n▶ ${id}  ${path.relative(ROOT, src)}`)
  const doc = await io.read(src)
  const root = doc.getRoot()

  // 1. Remove unused nodes (and their children).
  for (const node of root.listNodes()) {
    if (car.remove.some((re) => re.test(node.getName()))) disposeTree(node)
  }

  // 2. Split two-sided meshes into _L (+X, the car's left) and _R.
  for (const node of [...root.listNodes()]) {
    if (car.splitSides.some((re) => re.test(node.getName()))) splitBySide(doc, node)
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

  // 5. Normalise: wrap everything in a root that scales/moves the car to the app's frame.
  const scene = root.getDefaultScene() ?? root.listScenes()[0]
  const { min, max } = getBounds(scene)
  const length = max[2] - min[2]
  const s = TARGET_LENGTH / length
  const wrapper = doc.createNode("car")
  for (const child of scene.listChildren()) wrapper.addChild(child)
  scene.addChild(wrapper)
  wrapper.setScale([s, s, s])
  wrapper.setTranslation([
    -((min[0] + max[0]) / 2) * s,
    -min[1] * s,
    -((min[2] + max[2]) / 2) * s,
  ])

  // 6. Optimise. Tangents/extra UVs/colours aren't used by the app's materials (three.js derives
  // tangent frames for normal maps), and they make up a large share of the file.
  for (const prim of root.listMeshes().flatMap((m) => m.listPrimitives())) {
    for (const semantic of ["TANGENT", "TEXCOORD_1", "COLOR_0"]) {
      const attr = prim.getAttribute(semantic)
      if (attr) prim.setAttribute(semantic, null)
    }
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
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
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
