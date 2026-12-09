import { isIP } from 'node:net';

/**
 * Which reserved range an address falls in. Reported alongside a refusal so
 * a probe at cloud metadata (`link_local`) is distinguishable from someone
 * pointing at their own laptop (`loopback`) — the two mean very different
 * things when they show up in production.
 */
export type AddressClass =
  | 'loopback'
  | 'rfc1918'
  | 'link_local'
  | 'cgnat'
  | 'ula'
  | 'multicast'
  | 'unspecified'
  | 'reserved'
  | 'public'
  | 'not_an_ip';

const V6_BYTES = 16;
const V6_GROUPS = 8;

function classifyV4Octets(a: number, b: number, c: number): AddressClass {
  if (a === 0) return 'unspecified';
  if (a === 127) return 'loopback';
  if (a === 169 && b === 254) return 'link_local';
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'rfc1918';
  if (a === 100 && b >= 64 && b <= 127) return 'cgnat';
  // 192.0.0.0/24 (IETF protocol assignments), 198.18.0.0/15 (benchmarking).
  if (a === 192 && b === 0 && c === 0) return 'reserved';
  if (a === 198 && (b === 18 || b === 19)) return 'reserved';
  // TEST-NET-1/2/3 documentation ranges: never a real destination.
  if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100)) return 'reserved';
  if (a === 203 && b === 0 && c === 113) return 'reserved';
  if (a >= 224) return 'multicast';
  return 'public';
}

function classifyV4(ip: string): AddressClass {
  const [a, b, c] = ip.split('.').map(Number);
  return classifyV4Octets(a as number, b as number, c as number);
}

/** The 16 bytes of an IPv6 address, or null when it does not parse. */
export function parseV6Bytes(ip: string): number[] | null {
  // A zone id (`fe80::1%eth0`) names an interface, not part of the address.
  let rest = ip.split('%')[0] as string;
  let tail: number[] = [];
  // An embedded dotted IPv4 (`::ffff:1.2.3.4`) is the last 32 bits.
  const dotted = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(rest);
  if (dotted) {
    tail = dotted.slice(1).map(Number);
    if (tail.some((octet) => octet > 255)) return null;
    rest = `${rest.slice(0, dotted.index)}0:0`;
  }
  const halves = rest.split('::');
  if (halves.length > 2) return null;
  const toGroups = (part: string): string[] => (part === '' ? [] : part.split(':'));
  const head = toGroups(halves[0] as string);
  const back = halves.length === 2 ? toGroups(halves[1] as string) : [];
  const missing = V6_GROUPS - head.length - back.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill('0'), ...back];
  const bytes: number[] = [];
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
    const value = parseInt(group, 16);
    bytes.push(value >> 8, value & 0xff);
  }
  if (bytes.length !== V6_BYTES) return null;
  if (dotted) bytes.splice(12, 4, ...tail);
  return bytes;
}

const allZero = (bytes: number[], from: number, to: number): boolean =>
  bytes.slice(from, to).every((byte) => byte === 0);

/**
 * Classifies by numeric value, never by how the text is spelled. Node's `URL`
 * rewrites `[::ffff:127.0.0.1]` to `::ffff:7f00:1`, so any rule that reads the
 * text only sees the dotted form it was written for (JEF-748).
 */
function classifyV6(ip: string): AddressClass {
  const bytes = parseV6Bytes(ip);
  if (!bytes) return 'not_an_ip';
  const [b0, b1] = bytes as [number, number];
  const embeddedV4 = (offset: number): AddressClass =>
    classifyV4Octets(
      bytes[offset] as number,
      bytes[offset + 1] as number,
      bytes[offset + 2] as number,
    );

  if (allZero(bytes, 0, 16)) return 'unspecified';
  if (allZero(bytes, 0, 15) && bytes[15] === 1) return 'loopback';
  // ::ffff:0:0/96 (IPv4-mapped) and ::/96 (IPv4-compatible): the IPv4 inside.
  if (allZero(bytes, 0, 10) && bytes[10] === 0xff && bytes[11] === 0xff) return embeddedV4(12);
  if (allZero(bytes, 0, 12)) return embeddedV4(12);
  // ::ffff:0:0:0/96 (IPv4-translated, SIIT): the IPv4 inside.
  if (allZero(bytes, 0, 8) && bytes[8] === 0xff && bytes[9] === 0xff && allZero(bytes, 10, 12)) {
    return embeddedV4(12);
  }
  // 64:ff9b::/96 (NAT64): a gateway connects to the IPv4 inside.
  if (
    b0 === 0x00 &&
    b1 === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    allZero(bytes, 4, 12)
  ) {
    return embeddedV4(12);
  }
  // 64:ff9b:1::/48 (local-use NAT64, RFC 8215): the embedded IPv4's position
  // depends on the operator's prefix length, so the whole range is refused.
  if (b0 === 0x00 && b1 === 0x64 && bytes[2] === 0xff && bytes[3] === 0x9b) {
    if (bytes[4] === 0x00 && bytes[5] === 0x01) return 'reserved';
  }
  // 2001::/32 (Teredo): tunnels to an IPv4 server and an obfuscated IPv4
  // client, so it is refused rather than decoded.
  if (b0 === 0x20 && b1 === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00) return 'reserved';
  // 2002::/16 (6to4): the IPv4 is bytes 2 to 5.
  if (b0 === 0x20 && b1 === 0x02) return embeddedV4(2);
  // fe80::/10 link-local, and fec0::/10 site-local (deprecated, still routed
  // on some private networks).
  if (b0 === 0xfe && ((b1 & 0xc0) === 0x80 || (b1 & 0xc0) === 0xc0)) return 'link_local';
  // fc00::/7 unique local.
  if ((b0 & 0xfe) === 0xfc) return 'ula';
  if (b0 === 0xff) return 'multicast';
  return 'public';
}

/**
 * The single source of truth for both the allow/deny decision and the class
 * reported with a refusal — so the two can never disagree about what an
 * address is. Anything unparseable is `not_an_ip`, which fails closed.
 */
export function classifyAddress(ip: string): AddressClass {
  const version = isIP(ip);
  if (version === 4) return classifyV4(ip);
  if (version === 6) return classifyV6(ip);
  return 'not_an_ip';
}

export function isPrivateAddress(ip: string): boolean {
  return classifyAddress(ip) !== 'public';
}
