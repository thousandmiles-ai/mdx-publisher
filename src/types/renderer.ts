import { Frontmatter } from './frontmatter.js';

/**
 * Mermaid diagram block extracted from MDX
 */
export interface MermaidBlock {
  /** Unique identifier for this diagram */
  id: string;
  /** Mermaid diagram code */
  code: string;
  /** MD5 hash of code (for caching) */
  hash: string;
  /** Original position in content */
  index: number;
}

/**
 * Rendered image data
 */
export interface RenderedImage {
  /** Image identifier (mermaid hash or filename) */
  id: string;
  /** Image data as buffer */
  buffer: Buffer;
  /** Image format */
  format: 'svg' | 'png';
  /** File size in bytes */
  size: number;
}

/**
 * Asset reference (cover image, inline images)
 */
export interface Asset {
  /** Asset type */
  type: 'image' | 'mermaid';
  /** Original path/reference in MDX */
  originalPath: string;
  /** Resolved absolute path (if local file) */
  resolvedPath?: string;
  /** Whether asset exists */
  exists: boolean;
}

/**
 * Processed content ready for publishing
 */
export interface ProcessedContent {
  /** Validated frontmatter */
  frontmatter: Frontmatter;
  /** Markdown content (JSX stripped, Mermaid replaced with image refs) */
  markdown: string;
  /** Rendered images (Mermaid diagrams, cover image, etc.) */
  images: RenderedImage[];
  /** Asset references */
  assets: Asset[];
  /** Original file path */
  filePath?: string;
}

/**
 * Rendering options
 */
export interface RenderOptions {
  /** Image format for Mermaid diagrams */
  imageFormat?: 'svg' | 'png';
  /** Cache directory for rendered diagrams */
  cacheDir?: string;
  /** Base path for resolving relative image paths */
  basePath?: string;
  /** Whether to skip Mermaid rendering */
  skipMermaid?: boolean;
}

/**
 * Rendering error
 */
export class RenderError extends Error {
  constructor(
    message: string,
    public filePath?: string,
    public cause?: Error
  ) {
    super(message);
    this.name = 'RenderError';
  }
}
