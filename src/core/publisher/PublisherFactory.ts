import { BasePlatform } from '../../platforms/base/BasePlatform.js';
import { GitHubPagesPublisher } from '../../platforms/github-pages/GitHubPagesPublisher.js';
import { DevToPublisher } from '../../platforms/devto/DevToPublisher.js';
import { HashnodePublisher } from '../../platforms/hashnode/HashnodePublisher.js';
import { PlatformConfig } from '../../types/platform.js';
import { AppConfig } from '../../types/config.js';
import { IImageStorage } from '../storage/IImageStorage.js';
import { GitHubImageStorage } from '../storage/GitHubImageStorage.js';

/**
 * Factory for creating platform publishers
 * Handles image storage initialization and injection
 */
export class PublisherFactory {
  private imageStorage?: IImageStorage;
  private static availablePlatforms = ['github-pages', 'dev.to', 'hashnode'];

  constructor(config: AppConfig) {
    // Create global image storage if configured
    if (config.imageStorage) {
      try {
        this.imageStorage = new GitHubImageStorage(config.imageStorage);
      } catch (error) {
        throw new Error(
          `Failed to initialize image storage: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`
        );
      }
    }
  }

  /**
   * Create a publisher instance for the specified platform
   * Injects image storage into the platform
   */
  createPublisher(platformName: string, config: PlatformConfig): BasePlatform {
    const normalizedName = platformName.toLowerCase();

    switch (normalizedName) {
      case 'github-pages':
        return new GitHubPagesPublisher(config as any, this.imageStorage);

      case 'dev.to':
        return new DevToPublisher(config as any, this.imageStorage);

      case 'hashnode':
        return new HashnodePublisher(config as any, this.imageStorage);

      default:
        throw new Error(
          `Unknown platform: ${platformName}. Available platforms: ${PublisherFactory.availablePlatforms.join(', ')}`
        );
    }
  }

  /**
   * Get list of available platforms
   */
  static getAvailablePlatforms(): string[] {
    return PublisherFactory.availablePlatforms;
  }

  /**
   * Get the image storage instance (if configured)
   */
  getImageStorage(): IImageStorage | undefined {
    return this.imageStorage;
  }
}
