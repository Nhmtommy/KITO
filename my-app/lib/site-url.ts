export const SITE_ORIGIN = "https://kito-lilac.vercel.app";

/** Build an absolute link to the deployed Kito site, including during local development. */
export function siteUrl(path: string): URL {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Kito site paths must be root-relative.");
  }
  return new URL(path, SITE_ORIGIN);
}
