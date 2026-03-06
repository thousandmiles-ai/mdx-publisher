import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PlatformConfig,
  PublishOptions,
} from '../../types/platform.js';
import { MermaidRenderer } from '../../core/renderer/MermaidRenderer.js';
import { ImageProcessor } from '../../core/renderer/ImageProcessor.js';
import { IImageStorage } from '../../core/storage/IImageStorage.js';
import * as path from 'path';

/**
 * Abstract base class for all publishing platforms
 */
export abstract class BasePlatform {
  protected config: PlatformConfig;
  protected platformName: string;
  protected imageStorage?: IImageStorage;

  constructor(platformName: string, config: PlatformConfig, imageStorage?: IImageStorage) {
    this.platformName = platformName;
    this.config = config;
    this.imageStorage = imageStorage;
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
  abstract publishNew(post: PublishablePost, options?: PublishOptions): Promise<PublishResult>;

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
  async publish(post: PublishablePost, options?: PublishOptions): Promise<PublishResult> {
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
  protected abstract uploadImage(buffer: Buffer, filename: string): Promise<string>;

  /**
   * Upload image with fallback strategy
   * Priority 1: Use global image storage if configured
   * Priority 2: Fall back to platform's native upload API
   */
  protected async uploadImageWithFallback(buffer: Buffer, filename: string): Promise<string> {
    if (this.imageStorage) {
      return await this.imageStorage.uploadImage(buffer, filename);
    }
    return await this.uploadImage(buffer, filename);
  }

  /**
   * Process Mermaid diagrams in content:
   * 1. Extract Mermaid blocks
   * 2. Render them to images
   * 3. Upload images to storage (or platform)
   * 4. Replace Mermaid blocks with uploaded image URLs
   *
   * This is a reusable helper method for all platforms.
   *
   * @param content - MDX content with Mermaid diagrams
   * @param format - Image format (svg or png)
   * @param cacheDir - Optional cache directory for rendered images
   * @param slug - Optional slug for organizing images
   * @returns Content with Mermaid replaced by image URLs
   */
  protected async processMermaidToImages(
    content: string,
    format: 'svg' | 'png' = 'svg',
    cacheDir?: string,
    slug?: string
  ): Promise<string> {
    const mermaidRenderer = new MermaidRenderer({ cacheDir });

    // Extract Mermaid blocks
    const blocks = mermaidRenderer.extractMermaidBlocks(content);

    if (blocks.length === 0) {
      // No Mermaid diagrams found, return content as-is
      return content;
    }

    // Render each block to an image
    const renderedImages = await Promise.all(
      blocks.map((block) => mermaidRenderer.renderToImage(block.code, format))
    );

    // Upload images and get URLs
    const uploadedUrls = await Promise.all(
      renderedImages.map((image) => {
        const filename = slug
          ? `${slug}/mermaid-${image.id}.${image.format}`
          : `mermaid-${image.id}.${image.format}`;
        return this.uploadImageWithFallback(image.buffer, filename);
      })
    );

    // Replace Mermaid blocks with image markdown
    let processedContent = content;

    // Replace JSX components: <Mermaid chart={`...`} />
    blocks.forEach((block, index) => {
      const url = uploadedUrls[index];

      // Match the exact Mermaid component
      const jsxPattern = /<Mermaid\s+chart=\{`([^`]*)`\}\s*\/>/gs;
      let match;
      let replaceCount = 0;

      processedContent = processedContent.replace(jsxPattern, (fullMatch, chartContent) => {
        if (chartContent.trim() === block.code && replaceCount === 0) {
          replaceCount++;
          return `![Mermaid Diagram](${url})`;
        }
        return fullMatch;
      });
    });

    // Replace code fence syntax: ```mermaid ... ```
    blocks.forEach((block, index) => {
      const url = uploadedUrls[index];
      const codeFencePattern = new RegExp(
        `\`\`\`mermaid\\s*\\n${this.escapeRegex(block.code)}\\s*\\n\`\`\``,
        'g'
      );
      processedContent = processedContent.replace(codeFencePattern, `![Mermaid Diagram](${url})`);
    });

    return processedContent;
  }

  /**
   * Process static images from markdown:
   * 1. Extract markdown images: ![alt](path)
   * 2. Skip external URLs
   * 3. Load and upload local images
   * 4. Replace with uploaded URLs
   *
   * @param content - Markdown content with images
   * @param basePath - Base directory for resolving relative paths
   * @param slug - Slug for organizing images
   * @param cacheDir - Optional cache directory
   * @returns Content with images replaced by uploaded URLs
   */
  protected async processStaticImages(
    content: string,
    basePath: string,
    slug: string,
    cacheDir?: string
  ): Promise<string> {
    const imageProcessor = new ImageProcessor({ cacheDir });

    // Extract markdown images: ![alt](path)
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    const images: Array<{ match: string; alt: string; path: string }> = [];
    let match;

    while ((match = imageRegex.exec(content)) !== null) {
      const [fullMatch, alt, imagePath] = match;

      // Skip external URLs
      if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
        continue;
      }

      images.push({ match: fullMatch, alt, path: imagePath });
    }

    if (images.length === 0) return content;

    let processedContent = content;

    // Process each image
    for (const image of images) {
      try {
        const resolvedPath = path.resolve(basePath, image.path);
        const processed = await imageProcessor.processImage(resolvedPath);

        const originalFilename = path.basename(resolvedPath);
        const filename = `${slug}/${originalFilename}`;

        const uploadedUrl = await this.uploadImageWithFallback(processed.buffer, filename);

        processedContent = processedContent.replace(image.match, `![${image.alt}](${uploadedUrl})`);
      } catch (error) {
        console.error(`⚠️  Failed to process image ${image.path}:`, error);
        // Leave original reference in place on error
      }
    }

    return processedContent;
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
