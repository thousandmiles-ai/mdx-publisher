import { Frontmatter } from './frontmatter.js';

/**
 * Represents a post to be published
 */
export interface PublishablePost {
  /** Frontmatter metadata */
  frontmatter: Frontmatter;
  /** Markdown content (MDX converted to plain markdown) */
  content: string;
  /** Original file path */
  filePath: string;
  /** Processed images */
  images: ProcessedImageWithPath[];
  /** Rendered Mermaid diagrams */
  mermaidImages: RenderedMermaidImage[];
}

/**
 * Processed image with path information
 */
export interface ProcessedImageWithPath {
  /** Image buffer */
  buffer: Buffer;
  /** Image format */
  format: string;
  /** File size in bytes */
  size: number;
  /** Original path in the markdown */
  originalPath: string;
  /** Resolved absolute path */
  resolvedPath: string;
}

/**
 * Rendered Mermaid diagram image
 */
export interface RenderedMermaidImage {
  /** Unique ID (MD5 hash) */
  id: string;
  /** Image buffer */
  buffer: Buffer;
  /** Image format (svg or png) */
  format: 'svg' | 'png';
  /** File size in bytes */
  size: number;
  /** Original Mermaid code */
  code: string;
}

/**
 * Result of a publish operation
 */
export interface PublishResult {
  /** Whether the operation was successful */
  success: boolean;
  /** URL of the published post (if successful) */
  url?: string;
  /** Error message (if failed) */
  error?: string;
  /** Whether this was a new post or an update */
  isUpdate: boolean;
  /** Platform name */
  platform: string;
  /** Post title */
  title: string;
}

/**
 * Options for checking if a post exists
 */
export interface CheckExistsOptions {
  /** Post title */
  title: string;
  /** Post slug (optional) */
  slug?: string;
  /** Canonical URL (optional) */
  canonicalUrl?: string;
}

/**
 * Result of checking if a post exists
 */
export interface ExistsCheckResult {
  /** Whether the post exists */
  exists: boolean;
  /** Post ID if it exists */
  postId?: string;
  /** Post URL if it exists */
  url?: string;
  /** Additional metadata */
  metadata?: Record<string, any>;
}

/**
 * Platform configuration
 */
export interface PlatformConfig {
  /** Platform-specific configuration */
  [key: string]: any;
}

/**
 * Options for publishing
 */
export interface PublishOptions {
  /** Whether to perform a dry run (no actual publishing) */
  dryRun?: boolean;
  /** Whether to force update without confirmation */
  force?: boolean;
  /** Whether to skip validation */
  dangerouslySkipValidation?: boolean;
}
