import { Frontmatter } from './frontmatter.js';

/**
 * Parsed MDX content structure
 */
export interface ParsedMDX {
  /** Validated frontmatter */
  frontmatter: Frontmatter;
  /** MDX content (without frontmatter) */
  content: string;
  /** Original file path (if available) */
  filePath?: string;
}

/**
 * Parser error with context
 */
export class MDXParseError extends Error {
  constructor(
    message: string,
    public filePath?: string,
    public cause?: Error
  ) {
    super(message);
    this.name = 'MDXParseError';
  }
}
