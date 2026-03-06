import { Command } from 'commander';
import * as path from 'path';
import * as fs from 'fs/promises';
import { logger } from '../utils/logger.js';
import { parsePlatformFlags } from '../utils/platformParser.js';
import { ConfigManager } from '../../config/ConfigManager.js';
import { PublisherFactory } from '../../core/publisher/PublisherFactory.js';
import { BatchPublisher, BatchPublishOptions } from '../../core/publisher/BatchPublisher.js';
import { MultiPlatformPublisher } from '../../core/publisher/MultiPlatformPublisher.js';

interface PublishCommandOptions {
  platform: string[];
  dryRun?: boolean;
  force?: boolean;
  verbose?: boolean;
  config?: string;
  includeUnpublished?: boolean;
  dangerouslySkipValidation?: boolean;
}

/**
 * Publish command
 *
 * Publishes MDX files to specified platforms
 */
export const publishCommand = new Command('publish')
  .description('Publish MDX files to one or more platforms')
  .argument('<files...>', 'MDX files or directories to publish')
  .requiredOption(
    '-p, --platform <platforms...>',
    'Target platform(s): github-pages, dev.to, hashnode, or "all"'
  )
  .option('--dry-run', 'Preview without actually publishing')
  .option('--force', 'Skip confirmation prompts for updates')
  .option('-v, --verbose', 'Show detailed logging')
  .option('-c, --config <path>', 'Path to config file')
  .option('--include-unpublished', 'Include posts with published: false')
  .option('--dangerously-skip-validation', 'Skip frontmatter validation (use with caution)')
  .action(async (files: string[], options: PublishCommandOptions) => {
    try {
      await handlePublish(files, options);
    } catch (error: any) {
      logger.error(`Publishing failed: ${error.message}`);
      if (options.verbose && error.stack) {
        logger.debug(error.stack, true);
      }
      process.exit(1);
    }
  });

/**
 * Handle publish command
 */
async function handlePublish(filePaths: string[], options: PublishCommandOptions): Promise<void> {
  logger.header('MDX Publisher');

  // Load configuration
  logger.startSpinner('Loading configuration...');
  const configPath = options.config || '.mdx-publisher.config.json';
  const configManager = new ConfigManager();
  const config = await configManager.loadFromFile(configPath);
  logger.succeedSpinner('Configuration loaded');

  // Parse platform flags
  const availablePlatforms = PublisherFactory.getAvailablePlatforms();
  const platforms = parsePlatformFlags(options.platform, availablePlatforms);

  logger.info(`Publishing to: ${platforms.join(', ')}`);
  if (options.dryRun) {
    logger.warn('DRY RUN MODE - No actual publishing will occur');
  }
  logger.newLine();

  // Resolve and collect all MDX files
  logger.startSpinner('Scanning for MDX files...');
  const mdxFiles = await collectMDXFiles(filePaths);
  logger.succeedSpinner(`Found ${mdxFiles.length} MDX file(s)`);

  if (mdxFiles.length === 0) {
    logger.warn('No MDX files found');
    return;
  }

  // Parse MDX files
  logger.startSpinner(`Parsing ${mdxFiles.length} MDX file(s)...`);
  const batchPublisher = new BatchPublisher();
  const parseOptions: BatchPublishOptions = {
    includeUnpublished: options.includeUnpublished,
    dangerouslySkipValidation: options.dangerouslySkipValidation,
  };

  const parsedFiles = await batchPublisher.parseFiles(mdxFiles, parseOptions);
  const validPosts = parsedFiles.filter((f) => !f.error && f.parsed);
  const errors = parsedFiles.filter((f) => f.error);

  logger.succeedSpinner(`Parsed ${validPosts.length} post(s) successfully`);

  if (errors.length > 0) {
    logger.warn(`${errors.length} file(s) failed to parse:`);
    errors.forEach((err) => {
      logger.listItem(`${path.basename(err.file)}: ${err.error}`, 1);
    });
    logger.newLine();
  }

  if (validPosts.length === 0) {
    logger.error('No valid posts to publish');
    return;
  }

  // Create publisher factory (handles image storage initialization)
  logger.startSpinner('Initializing platforms...');
  const factory = new PublisherFactory(config);
  const platformInstances = [];

  // Map CLI platform names to config keys
  const platformConfigKeyMap: Record<string, string> = {
    'dev.to': 'devto',
    'github-pages': 'github-pages',
    hashnode: 'hashnode',
  };

  for (const platformName of platforms) {
    try {
      // Get the config key (handle dev.to -> devto mapping)
      const configKey = platformConfigKeyMap[platformName] || platformName;
      const platformConfig = config.platforms?.[configKey as keyof typeof config.platforms];
      if (!platformConfig) {
        logger.warn(`No configuration found for platform: ${platformName}`);
        continue;
      }

      const platform = factory.createPublisher(platformName, platformConfig);
      await platform.validateConfig();
      platformInstances.push(platform);
    } catch (error: any) {
      logger.warn(`Failed to initialize ${platformName}: ${error.message}`);
    }
  }
  logger.succeedSpinner(`Initialized ${platformInstances.length} platform(s)`);

  if (platformInstances.length === 0) {
    logger.error('No platforms available for publishing');
    return;
  }

  logger.newLine();

  // Publish to platforms
  const posts = validPosts.map((p) => p.parsed);
  const publishOptions: BatchPublishOptions = {
    dryRun: options.dryRun,
    force: options.force,
  };

  logger.startSpinner('Publishing posts...');
  const multiPublisher = new MultiPlatformPublisher();
  const results = await multiPublisher.publishToMultiplePlatforms(
    posts,
    platformInstances,
    publishOptions
  );
  logger.succeedSpinner('Publishing complete');

  logger.newLine();

  // Display summary
  const summary = multiPublisher.generateConsolidatedSummary(results);
  console.log(summary);

  // Exit with error code if any posts failed
  const totalFailed = results.reduce((sum, r) => sum + r.failedPosts, 0);
  if (totalFailed > 0) {
    process.exit(1);
  }
}

/**
 * Collect all MDX files from given paths (files or directories)
 */
async function collectMDXFiles(paths: string[]): Promise<string[]> {
  const mdxFiles: string[] = [];
  const batchPublisher = new BatchPublisher();

  for (const inputPath of paths) {
    const resolvedPath = path.resolve(inputPath);

    try {
      const stats = await fs.stat(resolvedPath);

      if (stats.isDirectory()) {
        // Scan directory for MDX files
        const files = await batchPublisher.scanDirectory(resolvedPath);
        mdxFiles.push(...files);
      } else if (stats.isFile() && resolvedPath.endsWith('.mdx')) {
        // Single MDX file
        mdxFiles.push(resolvedPath);
      }
    } catch (error: any) {
      logger.warn(`Could not access path: ${inputPath}`);
    }
  }

  // Remove duplicates
  return Array.from(new Set(mdxFiles));
}
