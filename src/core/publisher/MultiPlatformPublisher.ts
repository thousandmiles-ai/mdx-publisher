import {
  BatchPublisher,
  BatchPublishResult,
  BatchPublishOptions,
} from './BatchPublisher.js';
import { BasePlatform } from '../../platforms/base/BasePlatform.js';
import { PublishablePost } from '../../types/platform.js';

/**
 * Multi-platform publisher
 *
 * Orchestrates publishing to multiple platforms sequentially
 */
export class MultiPlatformPublisher {
  private batchPublisher: BatchPublisher;

  constructor() {
    this.batchPublisher = new BatchPublisher();
  }

  /**
   * Publish posts to multiple platforms
   *
   * Posts are parsed once and reused across all platforms.
   * Publishing happens sequentially (one platform at a time) to avoid rate limiting.
   *
   * @param posts - Parsed MDX posts to publish
   * @param platforms - Array of platform instances to publish to
   * @param options - Batch publish options
   * @returns Array of batch results, one per platform
   */
  async publishToMultiplePlatforms(
    posts: PublishablePost[],
    platforms: BasePlatform[],
    options?: BatchPublishOptions
  ): Promise<BatchPublishResult[]> {
    const results: BatchPublishResult[] = [];

    // Publish to each platform sequentially
    for (const platform of platforms) {
      try {
        const result = await this.batchPublisher.publishBatch(
          posts,
          platform,
          options
        );
        results.push(result);
      } catch (error: any) {
        // If batch publish throws, create an error result
        results.push({
          platform: platform.getPlatformName(),
          newPosts: 0,
          updatedPosts: 0,
          skippedPosts: 0,
          failedPosts: 1,
          results: [],
          errors: [
            {
              file: 'batch',
              error: error.message || 'Unknown error during batch publish',
            },
          ],
        });
      }
    }

    return results;
  }

  /**
   * Generate consolidated summary for multiple platforms
   *
   * @param results - Array of batch results from all platforms
   * @returns Formatted summary string
   */
  generateConsolidatedSummary(results: BatchPublishResult[]): string {
    // Use BatchPublisher's generateSummary method which already handles
    // multiple platforms and consolidated totals
    return this.batchPublisher.generateSummary(results);
  }
}
