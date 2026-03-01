import { describe, it, expect } from 'vitest';
import { MDXParser } from '@/core/parser/MDXParser';
import { MDXParseError } from '@/types/parser';
import * as path from 'path';
import * as fs from 'fs/promises';

const FIXTURES_DIR = path.join(__dirname, '../../fixtures');

describe('MDXParser', () => {
  let parser: MDXParser;

  beforeEach(() => {
    parser = new MDXParser();
  });

  describe('parseFile', () => {
    it('should parse valid MDX file with minimal frontmatter', async () => {
      const filePath = path.join(FIXTURES_DIR, 'valid/simple.mdx');
      const result = await parser.parseFile(filePath);

      expect(result.frontmatter.title).toBe('Simple Blog Post');
      expect(result.frontmatter.description).toBe('A simple blog post for testing');
      expect(result.frontmatter.date).toBe('2026-02-27');
      expect(result.content).toContain('# Simple Blog Post');
      expect(result.content).toContain('This is a simple blog post');
      expect(result.filePath).toBe(filePath);
    });

    it('should parse MDX file with all frontmatter fields', async () => {
      const filePath = path.join(FIXTURES_DIR, 'valid/complete.mdx');
      const result = await parser.parseFile(filePath);

      expect(result.frontmatter.title).toBe('Complete Blog Post');
      expect(result.frontmatter.author).toBe('John Doe');
      expect(result.frontmatter.tags).toEqual(['AI', 'Programming', 'Tutorial']);
      expect(result.frontmatter.coverImage).toBe('cover.svg');
      expect(result.frontmatter.published).toBe(true);
      expect(result.frontmatter.relatedPosts).toEqual(['post-1', 'post-2']);
      expect(result.content).toContain('# Complete Blog Post');
      expect(result.content).toContain('```typescript');
    });

    it('should parse MDX file with Mermaid diagrams', async () => {
      const filePath = path.join(FIXTURES_DIR, 'valid/with-mermaid.mdx');
      const result = await parser.parseFile(filePath);

      expect(result.frontmatter.title).toBe('Blog Post with Mermaid Diagram');
      expect(result.content).toContain('<Mermaid chart={`');
      expect(result.content).toContain('graph TD');
      expect(result.content).toContain('sequenceDiagram');
    });

    it('should throw error for non-existent file', async () => {
      const filePath = path.join(FIXTURES_DIR, 'non-existent.mdx');

      await expect(parser.parseFile(filePath)).rejects.toThrow(MDXParseError);
      await expect(parser.parseFile(filePath)).rejects.toThrow('Failed to read file');
    });

    it('should throw error for file without frontmatter', async () => {
      const filePath = path.join(FIXTURES_DIR, 'invalid/missing-frontmatter.mdx');

      await expect(parser.parseFile(filePath)).rejects.toThrow(MDXParseError);
      await expect(parser.parseFile(filePath)).rejects.toThrow('No frontmatter found');
    });

    it('should throw error for invalid YAML in frontmatter', async () => {
      const filePath = path.join(FIXTURES_DIR, 'invalid/invalid-yaml.mdx');

      await expect(parser.parseFile(filePath)).rejects.toThrow(MDXParseError);
    });

    it('should throw error for missing required frontmatter fields', async () => {
      const filePath = path.join(FIXTURES_DIR, 'invalid/missing-title.mdx');

      await expect(parser.parseFile(filePath)).rejects.toThrow(MDXParseError);
      await expect(parser.parseFile(filePath)).rejects.toThrow('validation failed');
    });

    it('should throw error for invalid date format', async () => {
      const filePath = path.join(FIXTURES_DIR, 'invalid/invalid-date.mdx');

      await expect(parser.parseFile(filePath)).rejects.toThrow(MDXParseError);
      await expect(parser.parseFile(filePath)).rejects.toThrow('Date must be in YYYY-MM-DD format');
    });
  });

  describe('parse', () => {
    it('should parse MDX string with frontmatter', async () => {
      const mdx = `---
title: "Test Post"
description: "Testing string parsing"
date: "2026-02-27"
---

# Test Post

Content here.`;

      const result = await parser.parse(mdx);

      expect(result.frontmatter.title).toBe('Test Post');
      expect(result.frontmatter.description).toBe('Testing string parsing');
      expect(result.content).toContain('# Test Post');
      expect(result.content).toContain('Content here.');
      expect(result.filePath).toBeUndefined();
    });

    it('should parse MDX string with optional filePath parameter', async () => {
      const mdx = `---
title: "Test"
description: "Test"
date: "2026-02-27"
---
Content`;

      const result = await parser.parse(mdx, '/path/to/file.mdx');

      expect(result.filePath).toBe('/path/to/file.mdx');
    });

    it('should throw error for MDX without frontmatter', async () => {
      const mdx = '# Just Content\n\nNo frontmatter here.';

      await expect(parser.parse(mdx)).rejects.toThrow(MDXParseError);
      await expect(parser.parse(mdx)).rejects.toThrow('No frontmatter found');
    });

    it('should throw error for invalid frontmatter', async () => {
      const mdx = `---
title: "Missing Description"
date: "2026-02-27"
---
Content`;

      await expect(parser.parse(mdx)).rejects.toThrow(MDXParseError);
      await expect(parser.parse(mdx)).rejects.toThrow('validation failed');
    });

    it('should throw error for malformed YAML', async () => {
      const mdx = `---
title: "Test
description: Missing quote
date: "2026-02-27"
---
Content`;

      await expect(parser.parse(mdx)).rejects.toThrow(MDXParseError);
    });

    it('should handle empty content after frontmatter', async () => {
      const mdx = `---
title: "Empty Content"
description: "Post with no content"
date: "2026-02-27"
---`;

      const result = await parser.parse(mdx);

      expect(result.frontmatter.title).toBe('Empty Content');
      expect(result.content).toBe('');
    });

    it('should preserve markdown formatting in content', async () => {
      const mdx = `---
title: "Formatted Content"
description: "Testing markdown preservation"
date: "2026-02-27"
---

# Heading 1
## Heading 2

- List item 1
- List item 2

**Bold text** and *italic text*

\`\`\`typescript
const code = 'block';
\`\`\``;

      const result = await parser.parse(mdx);

      expect(result.content).toContain('# Heading 1');
      expect(result.content).toContain('## Heading 2');
      expect(result.content).toContain('- List item 1');
      expect(result.content).toContain('**Bold text**');
      expect(result.content).toContain('```typescript');
    });
  });

  describe('error handling', () => {
    it('should include file path in error messages', async () => {
      const filePath = path.join(FIXTURES_DIR, 'invalid/missing-title.mdx');

      try {
        await parser.parseFile(filePath);
        expect.fail('Should have thrown error');
      } catch (error) {
        expect(error).toBeInstanceOf(MDXParseError);
        expect((error as MDXParseError).filePath).toBe(filePath);
      }
    });

    it('should provide clear error messages for validation failures', async () => {
      const mdx = `---
title: ""
description: "Valid description"
date: "invalid-date"
---
Content`;

      try {
        await parser.parse(mdx);
        expect.fail('Should have thrown error');
      } catch (error) {
        expect(error).toBeInstanceOf(MDXParseError);
        expect(error.message).toContain('validation failed');
        // Should mention both issues
        expect(error.message).toContain('title');
        expect(error.message).toContain('date');
      }
    });
  });
});
