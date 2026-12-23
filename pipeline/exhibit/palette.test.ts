import { describe, expect, it } from 'vitest'
import { kmeansPalette } from './palette'

const colours = [[0.2, 0.1, -0.1], [0.5, -0.1, 0.1], [0.8, 0.05, 0.1]]
const points = Float64Array.from(colours.flatMap((colour) =>
  Array.from({ length: 50 }, (_, point) => colour.map((channel) => channel + (point - 25) * 1e-4)).flat(),
))

function neutral(lightness: number[]): Float64Array {
  return Float64Array.from(lightness.flatMap((value) => [value, 0, 0]))
}

describe('kmeansPalette', () => {
  it('recovers three tight clusters in lightness order', () => {
    const { centres, assignment } = kmeansPalette(points, 3)
    expect(centres).toHaveLength(9)
    colours.flat().forEach((value, index) => expect(centres[index]).toBeCloseTo(value, 2))
    expect(assignment).toEqual(Uint8Array.from({ length: 150 }, (_, i) => Math.floor(i / 50)))
  })

  it('repeats byte for byte and gives the same result after reversing and restoring the order', () => {
    const original = kmeansPalette(points, 3)
    expect(kmeansPalette(points, 3)).toEqual(original)
    const reversed = Float64Array.from(Array.from({ length: 150 }, (_, i) =>
      [...points.subarray((149 - i) * 3, (150 - i) * 3)],
    ).flat())
    const shuffled = kmeansPalette(reversed, 3)
    expect(shuffled.centres).toEqual(original.centres)
    expect(shuffled.assignment.reverse()).toEqual(original.assignment)
  })

  it('limits the number of centres to the number of distinct colours', () => {
    const { centres, assignment } = kmeansPalette(neutral([0.5, 0.25, 0.75, 0.5, 1, 0, 0.25]), 8)
    expect(centres).toEqual(neutral([0, 0.25, 0.5, 0.75, 1]))
    expect(assignment).toEqual(Uint8Array.of(2, 1, 3, 2, 4, 0, 1))
  })

  it('gives the farthest point its own centre if the first round leaves one empty', () => {
    // The first two equal-count groups have identical means, so one loses every tie.
    const { centres, assignment } = kmeansPalette(neutral([0, 0, 0, 0, 0, 0, 0, 0, 0.25, 0.25, 0.25, 1]), 3)
    expect(centres).toEqual(neutral([0, 0.25, 1]))
    expect(assignment).toEqual(Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2))
  })

  it('assigns equal distances to the lower centre', () => {
    const points = neutral([0, 0.5, 0.5, 1])
    const { assignment } = kmeansPalette(points, 2, { maxRounds: 1 })
    expect(assignment).toEqual(Uint8Array.of(0, 0, 0, 1))
  })

  it('uses the weighted mean for a single centre', () => {
    const { centres } = kmeansPalette(neutral([0, 0.1, 0.9, 1]), 1, { weights: Float64Array.of(1, 1, 10, 10) })
    expect(centres[0]).toBeCloseTo(19.1 / 22, 12)
  })
})
