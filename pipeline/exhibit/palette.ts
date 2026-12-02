function compareColours(colours: Float64Array, left: number, right: number): number {
  const a = left * 3
  const b = right * 3
  return colours[a] - colours[b] || colours[a + 1] - colours[b + 1] || colours[a + 2] - colours[b + 2]
}

function distanceSquared(points: Float64Array, point: number, centres: Float64Array, centre: number): number {
  const p = point * 3
  const c = centre * 3
  const dL = points[p] - centres[c]
  const da = points[p + 1] - centres[c + 1]
  const db = points[p + 2] - centres[c + 2]
  return dL * dL + da * da + db * db
}

export function kmeansPalette(
  points: Float64Array,
  k: number,
  { weights, maxRounds = 50 }: { weights?: Float64Array; maxRounds?: number } = {},
): { centres: Float64Array; assignment: Uint8Array } {
  const count = points.length / 3
  if (!Number.isInteger(count) || !points.every(Number.isFinite)) throw new Error('Expected finite OKLab triples')
  if (!Number.isInteger(k) || k < 1 || k > 256) throw new Error('Expected 1 to 256 requested centres')
  if (!Number.isInteger(maxRounds) || maxRounds < 1) throw new Error('Expected a positive round limit')
  if (weights && (weights.length !== count || !weights.every((w) => Number.isFinite(w) && w > 0))) {
    throw new Error('Expected one positive finite weight per point')
  }
  if (count === 0) return { centres: new Float64Array(0), assignment: new Uint8Array(0) }

  const order = Array.from({ length: count }, (_, index) => index)
  order.sort((a, b) => compareColours(points, a, b) || a - b)
  let distinct = 1
  for (let i = 1; i < count && distinct < k; i++) {
    if (compareColours(points, order[i - 1], order[i]) !== 0) distinct++
  }
  const centres = new Float64Array(distinct * 3)
  const assignment = new Uint8Array(count)
  const previous = new Uint8Array(count)
  const distances = new Float64Array(count)
  const members = new Uint32Array(distinct)
  const mass = new Float64Array(distinct)

  function updateCentres(): void {
    centres.fill(0)
    mass.fill(0)
    // Summing in colour order keeps the arithmetic stable across input permutations.
    for (const point of order) {
      const centre = assignment[point]
      const weight = weights?.[point] ?? 1
      mass[centre] += weight
      for (let channel = 0; channel < 3; channel++) {
        centres[centre * 3 + channel] += weight * points[point * 3 + channel]
      }
    }
    for (let centre = 0; centre < distinct; centre++) {
      for (let channel = 0; channel < 3; channel++) centres[centre * 3 + channel] /= mass[centre]
    }
  }

  for (let centre = 0; centre < distinct; centre++) {
    const start = Math.floor(centre * count / distinct)
    const end = Math.floor((centre + 1) * count / distinct)
    for (let i = start; i < end; i++) assignment[order[i]] = centre
  }
  updateCentres()

  for (let round = 0; round < Math.min(maxRounds, 50); round++) {
    previous.set(assignment)
    members.fill(0)
    for (let point = 0; point < count; point++) {
      let nearest = 0
      let distance = distanceSquared(points, point, centres, nearest)
      for (let centre = 1; centre < distinct; centre++) {
        const candidate = distanceSquared(points, point, centres, centre)
        if (candidate < distance) {
          nearest = centre
          distance = candidate
        }
      }
      assignment[point] = nearest
      distances[point] = distance
      members[nearest]++
    }

    // Move a face into each empty cluster without emptying its donor cluster.
    for (let centre = 0; centre < distinct; centre++) {
      if (members[centre] > 0) continue
      let farthest = -1
      for (let point = 0; point < count; point++) {
        if (members[assignment[point]] < 2) continue
        if (farthest === -1 || distances[point] > distances[farthest]) farthest = point
      }
      members[assignment[farthest]]--
      assignment[farthest] = centre
      members[centre] = 1
    }

    if (assignment.every((centre, point) => centre === previous[point])) break
    updateCentres()
  }

  const paletteOrder = Array.from({ length: distinct }, (_, index) => index)
  paletteOrder.sort((a, b) => compareColours(centres, a, b) || a - b)
  const sorted = new Float64Array(centres.length)
  const remap = new Uint8Array(distinct)
  paletteOrder.forEach((centre, index) => {
    sorted.set(centres.subarray(centre * 3, centre * 3 + 3), index * 3)
    remap[centre] = index
  })
  for (let point = 0; point < count; point++) assignment[point] = remap[assignment[point]]
  return { centres: sorted, assignment }
}
