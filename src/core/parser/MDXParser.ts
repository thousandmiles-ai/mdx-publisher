import * as fs from 'fs/promises';
import matter from 'gray-matter';
import { validateFrontmatter, type Frontmatter } from '../../types/frontmatter.js';
import { ParsedMDX, MDXParseError } from '../../types/parser.js';

/**
 * MDX Parser using gray-matter for frontmatter extraction
 *
 * Parses MDX files and validates frontmatter against schema
 */
export class MDXParser {
  /**
   * Parse MDX file from filesystem
   *
   * @param filePath - Absolute path to MDX file
   * @returns Parsed MDX with validated frontmatter and content
   * @throws {MDXParseError} If file cannot be read or parsed
   */
  async parseFile(filePath: string): Promise<ParsedMDX> {
    try {
      const fileContent = await fs.readFile(filePath, 'utf-8');
      return await this.parse(fileContent, filePath);
    } catch (error) {
      if (error instanceof MDXParseError) {
        throw error;
      }

      // File system errors
      throw new MDXParseError(
        `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        filePath,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Parse MDX string content
   *
   * @param mdxContent - Raw MDX content string
   * @param filePath - Optional file path for error context
   * @returns Parsed MDX with validated frontmatter and content
   * @throws {MDXParseError} If parsing or validation fails
   */
  async parse(mdxContent: string, filePath?: string): Promise<ParsedMDX> {
    // Parse frontmatter with gray-matter
    let parsed: matter.GrayMatterFile<string>;

    try {
      parsed = matter(mdxContent);
    } catch (error) {
      throw new MDXParseError(
        `Failed to parse YAML frontmatter: ${error instanceof Error ? error.message : 'Unknown error'}`,
        filePath,
        error instanceof Error ? error : undefined
      );
    }

    // Check if frontmatter exists
    if (!parsed.data || Object.keys(parsed.data).length === 0) {
      throw new MDXParseError(
        'No frontmatter found in MDX file. Frontmatter must be at the top of the file between --- delimiters.',
        filePath
      );
    }

    // Validate frontmatter
    const validationResult = validateFrontmatter(parsed.data);

    if (!validationResult.success) {
      const errorMessages = validationResult.error!.issues
        .map((issue) => `${issue.field}: ${issue.message}`)
        .join(', ');

      throw new MDXParseError(
        `Frontmatter validation failed: ${errorMessages}`,
        filePath
      );
    }

    return {
      frontmatter: validationResult.data!,
      content: parsed.content.trim(),
      filePath,
    };
  }
}
