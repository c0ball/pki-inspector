// SPDX-License-Identifier: Apache-2.0

interface SecureContextProbe {
  readonly isSecureContext: boolean;
  readonly crypto?: { readonly subtle?: unknown } | undefined;
}

/**
 * WebCrypto exists only in secure contexts (HTTPS or localhost). Without it
 * neither signatures nor fingerprints work, so the app does not start (S-01-13).
 */
export function canStart(probe: SecureContextProbe): boolean {
  return probe.isSecureContext && probe.crypto?.subtle !== undefined;
}

interface FrameProbe {
  readonly self: unknown;
  readonly top: unknown;
}

/**
 * True when the page runs inside a frame. Comparing the window proxies is
 * allowed across origins. Static hosts cannot send frame-ancestors, so the
 * app does not start in a frame (S-08-4).
 */
export function isFramed(probe: FrameProbe): boolean {
  return probe.top !== probe.self;
}
