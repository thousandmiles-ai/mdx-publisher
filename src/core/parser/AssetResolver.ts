import * as path from 'path';
import * as fs from 'fs/promises';

export interface AssetValidationResult {
  path: string;
  exists: boolean;
}

/**
 * Asset Resolver
 *
 * Resolves image paths and other assets referenced in MDX content
 */
export class AssetResolver {
  private basePath: string;

  constructor(options: { basePath?: string } = {}) {
    this.basePath = options.basePath || process.cwd();
  }

  /**
   * Extract image paths from MDX content
   *
   * Extracts markdown image syntax: ![alt](path)
   *
   * @param mdx - MDX content
   * @returns Array of image paths
   */
  extractImagePaths(mdx: string): string[] {
    const paths: string[] = [];

    // Match markdown image syntax: ![alt](path)
    const imagePattern = /!\[([^\]]*)\]\(([^)]+)\)/g;
    let match;

    while ((match = imagePattern.exec(mdx)) !== null) {
      const imagePath = match[2].trim();
      paths.push(imagePath);
    }

    return paths;
  }

  /**
   * Resolve a path to absolute
   *
   * - URLs are left unchanged
   * - Absolute paths are left unchanged
   * - Relative paths are resolved relative to basePath
   *
   * @param assetPath - Path to resolve
   * @returns Resolved path
   */
  resolvePath(assetPath: string): string {
    // Don't resolve URLs
    if (this.isUrl(assetPath)) {
      return assetPath;
    }

    // Don't resolve absolute paths
    if (path.isAbsolute(assetPath)) {
      return assetPath;
    }

    // Resolve relative paths
    return path.resolve(this.basePath, assetPath);
  }

  /**
   * Check if a path is a URL
   *
   * @param assetPath - Path to check
   * @returns True if URL
   */
  isUrl(assetPath: string): boolean {
    return assetPath.startsWith('http://') || assetPath.startsWith('https://');
  }

  /**
   * Resolve all asset paths in MDX content
   *
   * @param mdx - MDX content
   * @returns Array of resolved asset paths
   */
  resolveAllAssets(mdx: string): string[] {
    const paths = this.extractImagePaths(mdx);
    return paths.map((p) => this.resolvePath(p));
  }

  /**
   * Get cover image from frontmatter
   *
   * @param frontmatter - Frontmatter object
   * @returns Cover image path or undefined
   */
  getCoverImage(frontmatter: Record<string, any>): string | undefined {
    return frontmatter.coverImage;
  }

  /**
   * Resolve cover image path from frontmatter
   *
   * @param frontmatter - Frontmatter object
   * @returns Resolved cover image path or undefined
   */
  resolveCoverImage(
    frontmatter: Record<string, any>
  ): string | undefined {
    const coverImage = this.getCoverImage(frontmatter);

    if (!coverImage) {
      return undefined;
    }

    return this.resolvePath(coverImage);
  }

  /**
   * Get all assets from MDX content and frontmatter
   *
   * @param mdx - MDX content
   * @param frontmatter - Frontmatter object
   * @returns Array of resolved asset paths (unique)
   */
  getAllAssets(mdx: string, frontmatter: Record<string, any>): string[] {
    const contentAssets = this.resolveAllAssets(mdx);
    const coverImage = this.resolveCoverImage(frontmatter);

    const allAssets = [...contentAssets];

    if (coverImage) {
      allAssets.push(coverImage);
    }

    // Remove duplicates
    return Array.from(new Set(allAssets));
  }

  /**
   * Validate that an asset exists
   *
   * @param assetPath - Path to asset
   * @returns True if asset exists
   */
  async validateAssetExists(assetPath: string): Promise<boolean> {
    // URLs are assumed to exist (we don't validate external URLs)
    if (this.isUrl(assetPath)) {
      return true;
    }

    try {
      await fs.access(assetPath);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Validate all assets in MDX content and frontmatter
   *
   * @param mdx - MDX content
   * @param frontmatter - Frontmatter object
   * @returns Array of validation results
   */
  async validateAllAssets(
    mdx: string,
    frontmatter: Record<string, any>
  ): Promise<AssetValidationResult[]> {
    const allAssets = this.getAllAssets(mdx, frontmatter);

    const results = await Promise.all(
      allAssets.map(async (assetPath) => ({
        path: assetPath,
        exists: await this.validateAssetExists(assetPath),
      }))
    );

    return results;
  }
}
