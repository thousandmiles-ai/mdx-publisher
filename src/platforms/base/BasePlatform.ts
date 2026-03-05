import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PlatformConfig,
  PublishOptions,
} from '../../types/platform.js';

/**
 * Abstract base class for all publishing platforms
 */
export abstract class BasePlatform {
  protected config: PlatformConfig;
  protected platformName: string;

  constructor(platformName: string, config: PlatformConfig) {
    this.platformName = platformName;
    this.config = config;
  }

  /**
   * Get the platform name
   */
  getPlatformName(): string {
    return this.platformName;
  }

  /**
   * Validate the platform configuration
   * @throws Error if configuration is invalid
   */
  abstract validateConfig(): Promise<void>;

  /**
   * Check if a post already exists on the platform
   */
  abstract checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult>;

  /**
   * Publish a new post
   */
  abstract publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult>;

  /**
   * Update an existing post
   */
  abstract updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult>;

  /**
   * Publish a post (handles both new and update)
   */
  async publish(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    // Validate configuration
    await this.validateConfig();

    // Check if post exists
    const existsResult = await this.checkExists({
      title: post.frontmatter.title,
      slug: this.generateSlug(post.frontmatter.title),
    });

    // Dry run mode
    if (options?.dryRun) {
      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: existsResult.exists,
        url: existsResult.url || '[DRY RUN]',
      };
    }

    // Publish or update
    if (existsResult.exists && existsResult.postId) {
      return await this.updateExisting(post, existsResult.postId, options);
    } else {
      return await this.publishNew(post, options);
    }
  }

  /**
   * Generate a URL-safe slug from a title
   */
  protected generateSlug(title: string): string {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Upload an image to the platform
   * Returns the uploaded image URL
   */
  protected abstract uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string>;
}
