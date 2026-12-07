// SPDX-License-Identifier: Apache-2.0
/**
 * Container for the visual regression tests (S-01b-9). Baselines are taken
 * in exactly this image, locally and in CI, so fonts and rendering match
 * pixel for pixel. The tag must follow the Playwright version in
 * package.json; visual-image.test.ts checks this and the CI workflow.
 */
export const visualImage =
  "mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5";
