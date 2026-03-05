import { BasePlatform } from '../../platforms/base/BasePlatform.js';
import { GitHubPagesPublisher } from '../../platforms/github-pages/GitHubPagesPublisher.js';
import { DevToPublisher } from '../../platforms/devto/DevToPublisher.js';
import { HashnodePublisher } from '../../platforms/hashnode/HashnodePublisher.js';
import { PlatformConfig } from '../../types/platform.js';

/**
 * Platform constructor type
 */
type PlatformConstructor = new (config: any) => BasePlatform;

/**
 * Factory for creating platform publishers
 */
export class PublisherFactory {
  private static platforms: Map<string, PlatformConstructor> = new Map();

  /**
   * Register a platform
   */
  static registerPlatform(
    name: string,
    platformClass: PlatformConstructor
  ): void {
    this.platforms.set(name.toLowerCase(), platformClass);
  }

  /**
   * Create a publisher instance for the specified platform
   */
  static createPublisher(
    platformName: string,
    config: PlatformConfig
  ): BasePlatform {
    const normalizedName = platformName.toLowerCase();
    const PlatformClass = this.platforms.get(normalizedName);

    if (!PlatformClass) {
      throw new Error(
        `Unknown platform: ${platformName}. Available platforms: ${Array.from(
          this.platforms.keys()
        ).join(', ')}`
      );
    }

    return new PlatformClass(config);
  }

  /**
   * Get list of available platforms
   */
  static getAvailablePlatforms(): string[] {
    return Array.from(this.platforms.keys());
  }

  /**
   * Check if a platform is registered
   */
  static hasPlatform(platformName: string): boolean {
    return this.platforms.has(platformName.toLowerCase());
  }

  /**
   * Unregister a platform (useful for testing)
   */
  static unregisterPlatform(platformName: string): boolean {
    return this.platforms.delete(platformName.toLowerCase());
  }

  /**
   * Clear all registered platforms (useful for testing)
   */
  static clearPlatforms(): void {
    this.platforms.clear();
  }
}

// Register built-in platforms
PublisherFactory.registerPlatform('github-pages', GitHubPagesPublisher);
PublisherFactory.registerPlatform('dev.to', DevToPublisher);
PublisherFactory.registerPlatform('hashnode', HashnodePublisher);
