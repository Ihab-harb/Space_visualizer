import unittest

import numpy as np

from eros_albedo import WIDTH, ambiguous_cells, downsample, map_cells, placement


class ErosProjection(unittest.TestCase):
    def test_east_longitude_and_north_first(self):
        xyz = np.array([[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 1], [1, 0, -1]])
        y, x = map_cells(xyz, 360)
        np.testing.assert_array_equal(x, [0, 90, 180, 270, 0, 0])
        np.testing.assert_array_equal(y, [90, 90, 90, 90, 45, 135])

    def test_psyche_control_rejects_mirrors_and_half_turn(self):
        grid = np.zeros((WIDTH // 2, WIDTH))
        grid[148:185, 250:288] = 1
        placement(grid)
        for changed in (grid[:, ::-1], grid[::-1], np.roll(grid, WIDTH // 2, axis=1)):
            with self.assertRaisesRegex(ValueError, 'Psyche'):
                placement(changed)

    def test_ambiguous_cap_crosses_seam(self):
        tri = np.array([[1, -.01, 0], [1, 0, .01], [1, .01, 0]])
        mask = ambiguous_cells(tri, np.array([[0, 1, 2]]), 360)
        self.assertTrue(mask[90, 0] and mask[90, -1])
        self.assertFalse(mask[90, 180])
        self.assertFalse(ambiguous_cells(tri, np.array([[0, 2, 1]]), 360).any())

    def test_cap_touching_pole_covers_all_longitudes(self):
        tri = np.array([[-.01, 0, 1], [0, .01, 1], [.01, 0, 1]])
        mask = ambiguous_cells(tri, np.array([[0, 1, 2]]), 360)
        self.assertTrue(mask[0].all())
        self.assertFalse(mask[-1].any())

    def test_a_single_unknown_sample_masks_its_entire_cell(self):
        data = np.ones((4, 8))
        data[1, 1] = np.nan
        data[3, 7] = -1
        out = downsample(data, np.arange(8) // 2, np.arange(4) // 2, 4)
        np.testing.assert_array_equal(out, [[np.nan, 1, 1, 1], [1, 1, 1, np.nan]])


if __name__ == "__main__":
    unittest.main()
