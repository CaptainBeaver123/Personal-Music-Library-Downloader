/**
 * Cover Art Archive helper.
 * Builds official front cover thumbnail URLs for MusicBrainz release IDs.
 * Docs: https://musicbrainz.org/doc/Cover_Art_Archive/API
 */
export function getCoverArtUrl(releaseId?: string, size: 250 | 500 = 250): string | undefined {
  if (!releaseId) return undefined;
  return `https://coverartarchive.org/release/${encodeURIComponent(releaseId)}/front-${size}`;
}
