import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';
import { MermaidBlock, RenderedImage, RenderError } from '../../types/renderer.js';

const execAsync = promisify(exec);

/**
 * Mermaid Renderer
 *
 * Extracts Mermaid diagrams from MDX and renders them to images using @mermaid-js/mermaid-cli
 * Implements MD5 hash-based caching for performance
 */
export class MermaidRenderer {
  private cacheDir: string;

  constructor(options: { cacheDir?: string } = {}) {
    this.cacheDir = options.cacheDir || './.mdx-publisher-cache/mermaid';
  }

  /**
   * Extract Mermaid blocks from MDX content
   *
   * Supports both JSX syntax: <Mermaid chart={`...`} />
   * And code fence syntax: ```mermaid ... ```
   *
   * @param mdx - MDX content
   * @returns Array of extracted Mermaid blocks
   */
  extractMermaidBlocks(mdx: string): MermaidBlock[] {
    const blocks: MermaidBlock[] = [];

    // Pattern 1: JSX component syntax <Mermaid chart={`...`} />
    const jsxPattern = /<Mermaid\s+chart=\{`([^`]+)`\}\s*\/>/gs;
    let match;
    let index = 0;

    while ((match = jsxPattern.exec(mdx)) !== null) {
      const code = match[1].trim();
      const hash = this.generateHash(code);

      blocks.push({
        id: `mermaid-${index}`,
        code,
        hash,
        index: match.index,
      });
      index++;
    }

    // Pattern 2: Code fence syntax ```mermaid ... ```
    const codeFencePattern = /```mermaid\n([\s\S]*?)```/g;

    while ((match = codeFencePattern.exec(mdx)) !== null) {
      const code = match[1].trim();
      const hash = this.generateHash(code);

      blocks.push({
        id: `mermaid-${index}`,
        code,
        hash,
        index: match.index,
      });
      index++;
    }

    return blocks;
  }

  /**
   * Render Mermaid diagram to image
   *
   * Uses @mermaid-js/mermaid-cli (mmdc) to render diagrams
   * Implements MD5 hash-based caching
   *
   * @param code - Mermaid diagram code
   * @param format - Output format (svg or png)
   * @returns Rendered image data
   * @throws {RenderError} If rendering fails
   */
  async renderToImage(code: string, format: 'svg' | 'png' = 'svg'): Promise<RenderedImage> {
    const hash = this.generateHash(code);
    const cacheFile = path.join(this.cacheDir, `${hash}.${format}`);

    // Check cache
    try {
      const cached = await fs.readFile(cacheFile);
      return {
        id: hash,
        buffer: cached,
        format,
        size: cached.length,
      };
    } catch (error) {
      // Cache miss, continue to render
    }

    // Ensure cache directory exists
    await fs.mkdir(this.cacheDir, { recursive: true });

    // Write temp .mmd file
    const tempMmdFile = path.join(this.cacheDir, `${hash}.mmd`);
    await fs.writeFile(tempMmdFile, code, 'utf-8');

    try {
      // Render with mermaid-cli (mmdc)
      // Format is inferred from output file extension
      // For PNG: Use high scale factor for better quality/readability
      const configPath = path.resolve(process.cwd(), 'mermaid-config.json');
      let command = `npx -y @mermaid-js/mermaid-cli@latest -i ${tempMmdFile} -o ${cacheFile}`;

      // Add custom configuration for better UX/styling
      command += ` -c ${configPath}`;

      if (format === 'png') {
        // Add PNG-specific quality options
        // -s 4: 4x scale for crisp text and sharp edges (increased from 3x)
        // -b white: White background (better compatibility)
        // -w 2000: Higher max width for better detail (increased from 1200)
        command += ' -s 4 -b white -w 2000';
      }

      await execAsync(command, {
        timeout: 30000, // 30 second timeout
      });

      // Read rendered file
      const rendered = await fs.readFile(cacheFile);

      // Clean up temp file
      await fs.unlink(tempMmdFile).catch(() => {
        /* ignore */
      });

      return {
        id: hash,
        buffer: rendered,
        format,
        size: rendered.length,
      };
    } catch (error) {
      // Clean up temp file on error
      await fs.unlink(tempMmdFile).catch(() => {
        /* ignore */
      });

      throw new RenderError(
        `Failed to render Mermaid diagram: ${error instanceof Error ? error.message : 'Unknown error'}`,
        undefined,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Replace Mermaid blocks in MDX with image markdown
   *
   * @param mdx - Original MDX content
   * @param blocks - Extracted Mermaid blocks
   * @param images - Rendered images
   * @returns MDX with Mermaid replaced by image references
   */
  replaceMermaidWithImages(mdx: string, blocks: MermaidBlock[], images: RenderedImage[]): string {
    let result = mdx;

    // Create image lookup map
    const imageMap = new Map(images.map((img) => [img.id, img]));

    // Replace JSX components
    blocks.forEach((block) => {
      const image = imageMap.get(block.hash);
      if (!image) return;

      // Replace <Mermaid chart={`...`} /> with ![Diagram](hash.format)
      const jsxPattern = new RegExp(
        `<Mermaid\\s+chart=\\{\`${this.escapeRegex(block.code)}\`\\}\\s*\\/>`,
        'g'
      );
      result = result.replace(jsxPattern, `![Diagram](${image.id}.${image.format})`);
    });

    // Replace code fences
    blocks.forEach((block) => {
      const image = imageMap.get(block.hash);
      if (!image) return;

      const codeFencePattern = new RegExp(
        `\`\`\`mermaid\\n${this.escapeRegex(block.code)}\\n\`\`\``,
        'g'
      );
      result = result.replace(codeFencePattern, `![Diagram](${image.id}.${image.format})`);
    });

    return result;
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
   * Generate MD5 hash of Mermaid code (for caching)
   *
   * @param code - Mermaid diagram code
   * @returns MD5 hash
   */
  private generateHash(code: string): string {
    return crypto.createHash('md5').update(code.trim()).digest('hex');
  }

  /**
   * Escape special regex characters
   *
   * @param str - String to escape
   * @returns Escaped string
   */
  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
