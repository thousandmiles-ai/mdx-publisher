import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

export interface ProcessedImage {
  buffer: Buffer;
  format: string;
  size: number;
  path: string;
}

export interface ImageMetadata {
  path: string;
  format: string;
  size: number;
}

/**
 * Image Processor
 *
 * Processes and caches images from the file system
 */
export class ImageProcessor {
  private cacheDir: string;

  constructor(options: { cacheDir?: string } = {}) {
    this.cacheDir = options.cacheDir || './.mdx-publisher-cache/images';
  }

  /**
   * Process an image from a file path
   *
   * @param imagePath - Path to the image file
   * @returns Processed image with buffer and metadata
   * @throws Error if image cannot be read
   */
  async processImage(imagePath: string): Promise<ProcessedImage> {
    if (!imagePath || imagePath.trim() === '') {
      throw new Error('Image path cannot be empty');
    }

    // Generate cache key from file path
    const cacheKey = this.generateCacheKey(imagePath);
    const format = this.detectFormat(imagePath);
    const cacheFile = path.join(this.cacheDir, `${cacheKey}.${format}`);

    // Check cache
    try {
      const cached = await fs.readFile(cacheFile);
      return {
        buffer: cached,
        format,
        size: cached.length,
        path: imagePath,
      };
    } catch (error) {
      // Cache miss, continue to read from disk
    }

    try {
      // Read image from file system
      const buffer = await fs.readFile(imagePath);

      // Ensure cache directory exists right before writing (in case it was deleted)
      await fs.mkdir(this.cacheDir, { recursive: true });

      // Cache the image
      try {
        await fs.writeFile(cacheFile, buffer);
      } catch (writeError) {
        // If cache write fails, continue anyway (cache is optional)
        // This prevents race conditions in tests where cache dir might be deleted
      }

      return {
        buffer,
        format,
        size: buffer.length,
        path: imagePath,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(
          `Failed to process image at ${imagePath}: ${error.message}`
        );
      }
      throw error;
    }
  }

  /**
   * Process multiple images in batch
   *
   * @param imagePaths - Array of image paths
   * @returns Array of processed images
   * @throws Error if any image fails to process
   */
  async processImages(imagePaths: string[]): Promise<ProcessedImage[]> {
    const results: ProcessedImage[] = [];

    for (const imagePath of imagePaths) {
      const result = await this.processImage(imagePath);
      results.push(result);
    }

    return results;
  }

  /**
   * Detect image format from file extension
   *
   * @param filePath - Path to the image file
   * @returns Image format (svg, png, jpg, webp, unknown)
   */
  detectFormat(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase().replace('.', '');

    const formatMap: Record<string, string> = {
      svg: 'svg',
      png: 'png',
      jpg: 'jpg',
      jpeg: 'jpg',
      webp: 'webp',
      gif: 'gif',
    };

    return formatMap[ext] || 'unknown';
  }

  /**
   * Get image metadata without processing
   *
   * @param imagePath - Path to the image file
   * @returns Image metadata
   * @throws Error if image cannot be read
   */
  async getImageMetadata(imagePath: string): Promise<ImageMetadata> {
    try {
      const stats = await fs.stat(imagePath);
      const format = this.detectFormat(imagePath);

      return {
        path: imagePath,
        format,
        size: stats.size,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(
          `Failed to get metadata for image at ${imagePath}: ${error.message}`
        );
      }
      throw error;
    }
  }

  /**
   * Get cache statistics
   *
   * @returns Cache statistics
   */
  async getCacheStats(): Promise<{
    cacheDir: string;
    cachedFiles: number;
    totalSize: number;
  }> {
    try {
      const files = await fs.readdir(this.cacheDir);
      const stats = await Promise.all(
        files.map(async (file) => {
          const filePath = path.join(this.cacheDir, file);
          const stat = await fs.stat(filePath);
          return stat.size;
        })
      );

      return {
        cacheDir: this.cacheDir,
        cachedFiles: files.length,
        totalSize: stats.reduce((sum, size) => sum + size, 0),
      };
    } catch (error) {
      return {
        cacheDir: this.cacheDir,
        cachedFiles: 0,
        totalSize: 0,
      };
    }
  }

  /**
   * Clear cache directory
   */
  async clearCache(): Promise<void> {
    try {
      await fs.rm(this.cacheDir, { recursive: true, force: true });
      await fs.mkdir(this.cacheDir, { recursive: true });
    } catch (error) {
      // Ignore errors
    }
  }

  /**
   * Generate cache key from file path
   *
   * @param filePath - Path to the file
   * @returns MD5 hash of the file path
   */
  private generateCacheKey(filePath: string): string {
    return crypto.createHash('md5').update(filePath).digest('hex');
  }
}
