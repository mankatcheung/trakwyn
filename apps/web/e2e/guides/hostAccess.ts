export interface ExtensionManifest {
  host_permissions?: string[];
  [key: string]: unknown;
}

/** A copy of the manifest that may also reach `pattern`. */
export function withHostAccess(manifest: ExtensionManifest, pattern: string): ExtensionManifest {
  return { ...manifest, host_permissions: [...(manifest.host_permissions ?? []), pattern] };
}
