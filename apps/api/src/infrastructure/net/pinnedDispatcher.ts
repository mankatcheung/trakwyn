import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from 'node:dns';
import type { LookupFunction } from 'node:net';
import { Agent, type Dispatcher } from 'undici';
import { classifyAddress } from '#src/infrastructure/net/addressClassification.js';
import { strictFromEnv } from '#src/infrastructure/net/OutboundUrlPolicy.js';

/** What `dns.lookup` is called with; injectable so a test can rebind a name. */
export type DnsResolve = (
  hostname: string,
  options: LookupOptions,
  callback: (error: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void,
) => void;

/** Raised from the connect-time lookup when a name resolves to a non-public address. */
export class PrivateAddressError extends Error {
  readonly code = 'EOUTBOUND_PRIVATE_ADDRESS';
  constructor() {
    super('URL host is not allowed');
    this.name = 'PrivateAddressError';
  }
}

/**
 * A `lookup` for `net.connect` that refuses to hand out a private address
 * (JEF-748). `OutboundUrlPolicy.assertAllowed` resolves the name to decide;
 * `fetch` then resolves it again to connect, and a record with a short TTL can
 * change in between (DNS rebinding). Checking inside the lookup the socket
 * actually uses means the address that is checked is the address that is
 * connected to. A name with any private answer is refused whole, the same
 * rule `assertAllowed` applies.
 */
export function createPinnedLookup(resolve: DnsResolve = dnsLookup as DnsResolve): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, '', 0);
      const blocked =
        addresses.length === 0 || addresses.some((a) => classifyAddress(a.address) !== 'public');
      if (blocked) return callback(new PrivateAddressError(), '', 0);
      if (options.all) {
        // `net` accepts the array form when it asked for every address.
        return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
      }
      const [first] = addresses as [LookupAddress];
      return callback(null, first.address, first.family);
    });
  };
}

let shared: Dispatcher | null | undefined;

/**
 * The agent the outbound fetches share, or `undefined` when the policy is not
 * strict: in dev and CI the custom provider points at a local fake, and a
 * pinned lookup would refuse it. Built on first use so `NODE_ENV` and
 * `OUTBOUND_URL_POLICY` are read once, like `OutboundUrlPolicy` does.
 */
export function outboundDispatcher(): Dispatcher | undefined {
  if (shared === undefined) {
    shared = strictFromEnv() ? new Agent({ connect: { lookup: createPinnedLookup() } }) : null;
  }
  return shared ?? undefined;
}

/** Spread into a `fetch` init: `{ ...pinnedFetchInit() }`. Empty when not strict. */
export function pinnedFetchInit(): { dispatcher?: Dispatcher } {
  const dispatcher = outboundDispatcher();
  return dispatcher ? { dispatcher } : {};
}
