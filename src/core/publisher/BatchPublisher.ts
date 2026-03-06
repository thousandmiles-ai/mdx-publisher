import { globby } from 'globby';
import * as path from 'path';
import { MDXParser } from '../parser/MDXParser.js';
import { BasePlatform } from '../../platforms/base/BasePlatform.js';
import { PublishablePost, PublishResult } from '../../types/platform.js';

/**
 * Options for batch publishing
 */
export interface BatchPublishOptions {
  /** Whether to include unpublished posts */
  includeUnpublished?: boolean;
  /** Whether to skip validation */
  dangerouslySkipValidation?: boolean;
  /** Whether to force updates without confirmation */
  force?: boolean;
  /** Whether to perform a dry run */
  dryRun?: boolean;
  /** Delay between requests in milliseconds (default: 3000ms for dev.to rate limit) */
  delayBetweenRequests?: number;
  /** Maximum retry attempts for rate limit errors (default: 3) */
  maxRetries?: number;
}

/**
 * Batch publish result
 */
export interface BatchPublishResult {
  /** Platform name */
  platform: string;
  /** Number of new posts published */
  newPosts: number;
  /** Number of posts updated */
  updatedPosts: number;
  /** Number of posts skipped */
  skippedPosts: number;
  /** Number of posts failed */
  failedPosts: number;
  /** Detailed results for each post */
  results: PublishResult[];
  /** Errors encountered */
  errors: Array<{ file: string; error: string }>;
}

/**
 * Handles batch publishing of multiple MDX files
 */
export class BatchPublisher {
  private parser: MDXParser;

  constructor() {
    this.parser = new MDXParser();
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Scan directory for MDX files
   */
  async scanDirectory(directory: string, options?: BatchPublishOptions): Promise<string[]> {
    // Scan for all .mdx files
    const mdxFiles = await globby('**/*.mdx', {
      cwd: directory,
      absolute: true,
      ignore: ['node_modules/**', '.git/**', 'dist/**', 'build/**'],
    });

    return mdxFiles;
  }

  /**
   * Parse MDX files and filter based on options
   */
  async parseFiles(
    filePaths: string[],
    options?: BatchPublishOptions
  ): Promise<Array<{ file: string; parsed: any; error?: string }>> {
    const results: Array<{ file: string; parsed: any; error?: string }> = [];

    for (const filePath of filePaths) {
      try {
        const parsed = await this.parser.parseFile(filePath);

        // Skip validation if requested
        if (options?.dangerouslySkipValidation) {
          results.push({ file: filePath, parsed });
          continue;
        }

        // Filter by published status
        if (!options?.includeUnpublished && !parsed.frontmatter.published) {
          continue; // Skip unpublished posts
        }

        results.push({ file: filePath, parsed });
      } catch (error: any) {
        results.push({
          file: filePath,
          parsed: null,
          error: error.message,
        });
      }
    }

    return results;
  }

  /**
   * Check which posts need updates
   */
  async detectUpdates(
    posts: Array<{ file: string; parsed: any }>,
    platform: BasePlatform
  ): Promise<
    Array<{
      file: string;
      parsed: any;
      exists: boolean;
      postId?: string;
      url?: string;
    }>
  > {
    const results = [];

    for (const post of posts) {
      try {
        const existsResult = await platform.checkExists({
          title: post.parsed.frontmatter.title,
        });

        results.push({
          file: post.file,
          parsed: post.parsed,
          exists: existsResult.exists,
          postId: existsResult.postId,
          url: existsResult.url,
        });
      } catch (error) {
        // If check fails, assume it doesn't exist
        results.push({
          file: post.file,
          parsed: post.parsed,
          exists: false,
        });
      }
    }

    return results;
  }

  /**
   * Publish a single post with retry logic
   */
  private async publishWithRetry(
    post: PublishablePost,
    platform: BasePlatform,
    options?: BatchPublishOptions
  ): Promise<PublishResult> {
    const maxRetries = options?.maxRetries ?? 3;
    let lastError: any;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await platform.publish(post, {
          dryRun: options?.dryRun,
          force: options?.force,
        });

        // Check if result contains rate limit error
        if (!result.success && result.error) {
          const errorStr =
            typeof result.error === 'string' ? result.error : JSON.stringify(result.error);

          if (errorStr.includes('429') || errorStr.includes('Rate limit')) {
            // Rate limit hit, retry with exponential backoff
            if (attempt < maxRetries) {
              const backoffDelay = Math.pow(2, attempt) * 30000; // 30s, 60s, 120s
              console.log(
                `⚠️  Rate limit hit for "${post.frontmatter.title}". ` +
                  `Retrying in ${backoffDelay / 1000}s (attempt ${attempt + 1}/${maxRetries})...`
              );
              await this.sleep(backoffDelay);
              continue;
            }
          }
        }

        return result;
      } catch (error: any) {
        lastError = error;

        // Check if it's a rate limit error
        const errorStr = error.message || String(error);
        if (errorStr.includes('429') || errorStr.includes('Rate limit')) {
          if (attempt < maxRetries) {
            const backoffDelay = Math.pow(2, attempt) * 30000; // 30s, 60s, 120s
            console.log(
              `⚠️  Rate limit error for "${post.frontmatter.title}". ` +
                `Retrying in ${backoffDelay / 1000}s (attempt ${attempt + 1}/${maxRetries})...`
            );
            await this.sleep(backoffDelay);
            continue;
          }
        }

        throw error;
      }
    }

    // If we exhausted retries, throw the last error
    throw lastError;
  }

  /**
   * Publish multiple posts to a platform
   */
  async publishBatch(
    posts: PublishablePost[],
    platform: BasePlatform,
    options?: BatchPublishOptions
  ): Promise<BatchPublishResult> {
    const results: PublishResult[] = [];
    const errors: Array<{ file: string; error: string }> = [];
    let newPosts = 0;
    let updatedPosts = 0;
    const skippedPosts = 0;
    let failedPosts = 0;

    // Default delay: 3 seconds to avoid rate limiting
    const delay = options?.delayBetweenRequests ?? 3000;

    for (let i = 0; i < posts.length; i++) {
      const post = posts[i];

      try {
        const result = await this.publishWithRetry(post, platform, options);

        results.push(result);

        if (result.success) {
          if (result.isUpdate) {
            updatedPosts++;
          } else {
            newPosts++;
          }
        } else {
          failedPosts++;
          errors.push({
            file: post.filePath,
            error: result.error || 'Unknown error',
          });
        }
      } catch (error: any) {
        failedPosts++;
        errors.push({
          file: post.filePath,
          error: error.message,
        });
      }

      // Add delay between requests (except after the last one)
      if (i < posts.length - 1 && delay > 0) {
        console.log(`⏱️  Waiting ${delay / 1000}s before next request...`);
        await this.sleep(delay);
      }
    }

    return {
      platform: platform.getPlatformName(),
      newPosts,
      updatedPosts,
      skippedPosts,
      failedPosts,
      results,
      errors,
    };
  }

  /**
   * Generate summary report
   */
  generateSummary(results: BatchPublishResult[]): string {
    const lines: string[] = [];

    lines.push('Publishing Results:');
    lines.push('─'.repeat(50));

    for (const result of results) {
      lines.push('');
      lines.push(`${result.platform}:`);
      if (result.newPosts > 0) {
        lines.push(`  ✓ ${result.newPosts} new post${result.newPosts > 1 ? 's' : ''} published`);
      }
      if (result.updatedPosts > 0) {
        lines.push(`  ✓ ${result.updatedPosts} post${result.updatedPosts > 1 ? 's' : ''} updated`);
      }
      if (result.skippedPosts > 0) {
        lines.push(`  ⊘ ${result.skippedPosts} post${result.skippedPosts > 1 ? 's' : ''} skipped`);
      }
      if (result.failedPosts > 0) {
        lines.push(`  ✗ ${result.failedPosts} post${result.failedPosts > 1 ? 's' : ''} failed`);
      }

      // Show errors
      if (result.errors.length > 0) {
        lines.push('');
        lines.push('  Errors:');
        for (const error of result.errors) {
          const filename = path.basename(error.file);
          lines.push(`    • ${filename}: ${error.error}`);
        }
      }
    }

    // Consolidated summary
    lines.push('');
    lines.push('─'.repeat(50));
    const totalNew = results.reduce((sum, r) => sum + r.newPosts, 0);
    const totalUpdated = results.reduce((sum, r) => sum + r.updatedPosts, 0);
    const totalSkipped = results.reduce((sum, r) => sum + r.skippedPosts, 0);
    const totalFailed = results.reduce((sum, r) => sum + r.failedPosts, 0);

    lines.push(
      `Total: ${totalNew} new, ${totalUpdated} updated, ${totalSkipped} skipped, ${totalFailed} failed`
    );

    return lines.join('\n');
  }
}
