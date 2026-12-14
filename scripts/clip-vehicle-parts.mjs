/** Clip a triangle to one or more convex regions, keeping both sides with intact UVs/normals. */
export function clipVehiclePart(primitive, worldPositions) {
  const attributes = primitive.listSemantics().map((semantic) => ({
    semantic,
    accessor: primitive.getAttribute(semantic),
    added: [],
  }))
  const vertexCount = attributes[0].accessor.getCount()
  const generated = []
  const point = (index) => index < vertexCount
    ? worldPositions.subarray(index * 3, index * 3 + 3)
    : generated[index - vertexCount]

  const intersections = new Map()
  const cutEdge = (a, b, da, db) => {
    if (da === 0) return a
    if (db === 0) return b
    const t = da / (da - db)
    const key = a < b ? `${a}:${b}:${t}` : `${b}:${a}:${1 - t}`
    const existing = intersections.get(key)
    if (existing !== undefined) return existing
    const index = vertexCount + generated.length
    generated.push(Array.from(point(a), (v, axis) => v + (point(b)[axis] - v) * t))
    for (const { semantic, accessor, added } of attributes) {
      const size = accessor.getElementSize()
      const read = (i) => i < vertexCount
        ? accessor.getElement(i, [])
        : added.slice((i - vertexCount) * size, (i - vertexCount + 1) * size)
      const left = read(a)
      const right = read(b)
      const value = left.map((v, i) => v + (right[i] - v) * t)
      if (semantic === "NORMAL") {
        const length = Math.hypot(...value)
        if (length > 0) value.forEach((v, i) => { value[i] = v / length })
      }
      added.push(...value)
    }
    intersections.set(key, index)
    return index
  }

  function divide(polygon, plane) {
    const distances = polygon.map((index) => {
      const p = point(index)
      const d = plane.length === 3
        ? (p[plane[0]] - plane[2]) * plane[1]
        : p[0] * plane[0] + p[1] * plane[1] + p[2] * plane[2] - plane[3]
      return Math.abs(d) < 1e-7 ? 0 : d
    })
    if (distances.every((d) => d >= 0)) return [polygon, []]
    if (distances.every((d) => d <= 0)) return [[], polygon]
    const inside = []
    const outside = []
    const append = (list, index) => {
      if (list.at(-1) !== index) list.push(index)
    }
    for (let i = 0; i < polygon.length; i++) {
      const j = (i + 1) % polygon.length
      const [a, b] = [polygon[i], polygon[j]]
      const [da, db] = [distances[i], distances[j]]
      if (da >= 0) append(inside, a)
      if (da <= 0) append(outside, a)
      if (da * db < 0) {
        const index = cutEdge(a, b, da, db)
        append(inside, index)
        append(outside, index)
      }
    }
    return [inside, outside]
  }

  return {
    partition(triangle, regions) {
      let rest = [triangle]
      const inside = []
      for (const planes of regions) {
        const outside = []
        for (let polygon of rest) {
          for (const plane of planes) {
            const [part, rejected] = divide(polygon, plane)
            if (rejected.length >= 3) outside.push(rejected)
            polygon = part
            if (polygon.length < 3) break
          }
          if (polygon.length >= 3) inside.push(polygon)
        }
        rest = outside
      }
      return [inside, rest]
    },
    attributes() {
      if (!generated.length) return []
      return attributes.map(({ semantic, accessor, added }) => {
        const original = accessor.getArray()
        const expanded = new original.constructor(original.length + added.length)
        expanded.set(original)
        expanded.set(added, original.length)
        return [semantic, accessor.clone().setArray(expanded)]
      })
    },
  }
}
