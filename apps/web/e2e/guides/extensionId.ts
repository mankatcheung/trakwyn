const EXTENSION_PROTOCOL = 'chrome-extension:';

/** The loaded extension's id: the host of any of its URLs, such as its worker's. */
export function extensionIdFrom(url: string): string {
  const { protocol, host } = new URL(url);
  if (protocol !== EXTENSION_PROTOCOL || !host) {
    throw new Error(`Not an extension URL: ${url}`);
  }
  return host;
}
