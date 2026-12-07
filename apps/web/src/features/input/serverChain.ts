// SPDX-License-Identifier: Apache-2.0
/**
 * The OpenSSL command that fetches a server's chain (S-06-17). The command
 * ends up in a shell, so only host names, IPv4 and bracketed IPv6 addresses
 * and plain port numbers get into it (S-06-18).
 */

export type Shell = "unix" | "windows";

export const EXAMPLE_HOST = "example.com";
export const DEFAULT_PORT = "443";

const LABEL = "[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?";
const HOST_NAME = new RegExp(
  `^(?=.{1,253}$)${LABEL}(?:\\.${LABEL})*\\.?$`,
  "u",
);
const IPV6 = /^\[[0-9A-Fa-f:.]{2,45}\]$/u;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/u;

export function isValidHost(host: string): boolean {
  return HOST_NAME.test(host) || IPV6.test(host);
}

export function isValidPort(port: string): boolean {
  return /^\d{1,5}$/u.test(port) && Number(port) >= 1 && Number(port) <= 65535;
}

/** SNI carries names only, never addresses. */
const isAddress = (host: string): boolean =>
  IPV4.test(host) || host.startsWith("[");

/** The command for a host and port that passed the checks. */
export function opensslCommand(
  host: string,
  port: string,
  shell: Shell,
): string {
  const name = host.replace(/\.$/u, "");
  const parts = [
    "openssl s_client",
    `-connect ${name}:${port}`,
    ...(isAddress(name) ? [] : [`-servername ${name}`]),
    "-showcerts",
  ].join(" ");
  // stdin must end, or s_client waits for input after the handshake.
  return shell === "unix" ? `${parts} </dev/null` : `echo | ${parts}`;
}
