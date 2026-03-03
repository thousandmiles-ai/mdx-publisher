/**
 * Parse platform flags from CLI arguments
 *
 * Supports multiple formats:
 * - Single: ['github-pages']
 * - Multiple: ['github-pages', 'dev.to']
 * - Comma-separated: ['github-pages,dev.to,hashnode']
 * - Mixed: ['github-pages,dev.to', 'hashnode']
 * - All: ['all'] - expands to all available platforms
 *
 * @param platformFlags - Array of platform flag strings
 * @param availablePlatforms - Optional list of all available platforms (for 'all' expansion)
 * @returns Array of unique platform names
 */
export function parsePlatformFlags(
  platformFlags: string[],
  availablePlatforms?: string[]
): string[] {
  // Check if 'all' is specified
  const hasAll = platformFlags.some(
    (flag) => flag.trim().toLowerCase() === 'all'
  );

  if (hasAll) {
    if (availablePlatforms && availablePlatforms.length > 0) {
      return availablePlatforms;
    }
    // If no available platforms provided, return ['all'] as-is
    return ['all'];
  }

  // Split comma-separated platforms and flatten
  const platforms = platformFlags
    .flatMap((flag) => flag.split(','))
    .map((platform) => platform.trim())
    .filter((platform) => platform.length > 0);

  // Remove duplicates while preserving order
  const uniquePlatforms = Array.from(new Set(platforms));

  return uniquePlatforms;
}
