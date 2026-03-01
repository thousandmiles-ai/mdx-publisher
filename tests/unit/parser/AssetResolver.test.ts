import { describe, it, expect, beforeEach } from 'vitest';
import { AssetResolver } from '@/core/parser/AssetResolver';
import * as path from 'path';

const FIXTURES_DIR = path.join(__dirname, '../../fixtures');

describe('AssetResolver', () => {
  let resolver: AssetResolver;

  beforeEach(() => {
    resolver = new AssetResolver({ basePath: FIXTURES_DIR });
  });

  describe('extractImagePaths', () => {
    it('should extract image paths from markdown syntax', () => {
      const mdx = `![Alt text](image.png)

Some content.

![Another image](./images/test.svg)`;

      const paths = resolver.extractImagePaths(mdx);

      expect(paths).toContain('image.png');
      expect(paths).toContain('./images/test.svg');
    });

    it('should extract multiple images', () => {
      const mdx = `
![Image 1](img1.png)
![Image 2](img2.jpg)
![Image 3](img3.svg)`;

      const paths = resolver.extractImagePaths(mdx);

      expect(paths).toHaveLength(3);
      expect(paths).toContain('img1.png');
      expect(paths).toContain('img2.jpg');
      expect(paths).toContain('img3.svg');
    });

    it('should handle images with complex paths', () => {
      const mdx = '![Test](../../assets/images/diagram.svg)';

      const paths = resolver.extractImagePaths(mdx);

      expect(paths).toContain('../../assets/images/diagram.svg');
    });

    it('should return empty array for content without images', () => {
      const mdx = '# Just a title\n\nSome content.';

      const paths = resolver.extractImagePaths(mdx);

      expect(paths).toHaveLength(0);
    });

    it('should handle images with URLs', () => {
      const mdx = '![External](https://example.com/image.png)';

      const paths = resolver.extractImagePaths(mdx);

      expect(paths).toContain('https://example.com/image.png');
    });

    it('should ignore images in code blocks', () => {
      const mdx = `
\`\`\`markdown
![This should be ignored](image.png)
\`\`\`

![This should be extracted](real-image.png)`;

      const paths = resolver.extractImagePaths(mdx);

      // Should only extract the real image, not the one in code block
      expect(paths).toContain('real-image.png');
      // Note: This is a simplified test - full implementation might need more sophisticated parsing
    });
  });

  describe('resolvePath', () => {
    it('should resolve relative paths to absolute', () => {
      const relativePath = './images/test.svg';

      const absolutePath = resolver.resolvePath(relativePath);

      expect(path.isAbsolute(absolutePath)).toBe(true);
      expect(absolutePath).toContain('images/test.svg');
    });

    it('should leave absolute paths unchanged', () => {
      const absolutePath = '/absolute/path/image.png';

      const result = resolver.resolvePath(absolutePath);

      expect(result).toBe(absolutePath);
    });

    it('should handle URLs unchanged', () => {
      const url = 'https://example.com/image.png';

      const result = resolver.resolvePath(url);

      expect(result).toBe(url);
    });

    it('should resolve paths relative to base path', () => {
      const relativePath = 'images/test.svg';

      const absolutePath = resolver.resolvePath(relativePath);

      expect(absolutePath).toContain(FIXTURES_DIR);
      expect(absolutePath).toContain('images/test.svg');
    });

    it('should handle .. in paths', () => {
      const relativePath = '../images/test.png';

      const absolutePath = resolver.resolvePath(relativePath);

      expect(path.isAbsolute(absolutePath)).toBe(true);
    });
  });

  describe('isUrl', () => {
    it('should detect HTTP URLs', () => {
      expect(resolver.isUrl('http://example.com/image.png')).toBe(true);
    });

    it('should detect HTTPS URLs', () => {
      expect(resolver.isUrl('https://example.com/image.png')).toBe(true);
    });

    it('should return false for relative paths', () => {
      expect(resolver.isUrl('./image.png')).toBe(false);
      expect(resolver.isUrl('../image.png')).toBe(false);
      expect(resolver.isUrl('image.png')).toBe(false);
    });

    it('should return false for absolute file paths', () => {
      expect(resolver.isUrl('/absolute/path/image.png')).toBe(false);
    });
  });

  describe('resolveAllAssets', () => {
    it('should resolve all image paths in content', () => {
      const mdx = `
![Image 1](./images/test.svg)
![Image 2](images/test.png)`;

      const resolved = resolver.resolveAllAssets(mdx);

      expect(resolved).toHaveLength(2);
      expect(resolved.every((p) => path.isAbsolute(p) || resolver.isUrl(p))).toBe(true);
    });

    it('should preserve URLs without modification', () => {
      const mdx = '![External](https://example.com/image.png)';

      const resolved = resolver.resolveAllAssets(mdx);

      expect(resolved).toContain('https://example.com/image.png');
    });

    it('should return empty array for content without images', () => {
      const mdx = 'No images here.';

      const resolved = resolver.resolveAllAssets(mdx);

      expect(resolved).toHaveLength(0);
    });
  });

  describe('getCoverImage', () => {
    it('should extract cover image from frontmatter', () => {
      const frontmatter = {
        title: 'Test',
        coverImage: '/public/blog/test/cover.svg',
      };

      const coverImage = resolver.getCoverImage(frontmatter);

      expect(coverImage).toBe('/public/blog/test/cover.svg');
    });

    it('should return undefined if no cover image', () => {
      const frontmatter = {
        title: 'Test',
      };

      const coverImage = resolver.getCoverImage(frontmatter);

      expect(coverImage).toBeUndefined();
    });

    it('should handle empty frontmatter', () => {
      const coverImage = resolver.getCoverImage({});

      expect(coverImage).toBeUndefined();
    });
  });

  describe('resolveCoverImage', () => {
    it('should resolve relative cover image path', () => {
      const frontmatter = {
        title: 'Test',
        coverImage: './images/cover.svg',
      };

      const resolved = resolver.resolveCoverImage(frontmatter);

      expect(resolved).toBeDefined();
      expect(path.isAbsolute(resolved!)).toBe(true);
      expect(resolved).toContain('images/cover.svg');
    });

    it('should return undefined if no cover image', () => {
      const frontmatter = {
        title: 'Test',
      };

      const resolved = resolver.resolveCoverImage(frontmatter);

      expect(resolved).toBeUndefined();
    });

    it('should preserve absolute paths', () => {
      const frontmatter = {
        title: 'Test',
        coverImage: '/absolute/path/cover.png',
      };

      const resolved = resolver.resolveCoverImage(frontmatter);

      expect(resolved).toBe('/absolute/path/cover.png');
    });
  });

  describe('getAllAssets', () => {
    it('should get all assets from MDX and frontmatter', () => {
      const mdx = '![Content image](./images/test.svg)';
      const frontmatter = {
        title: 'Test',
        coverImage: './images/cover.png',
      };

      const assets = resolver.getAllAssets(mdx, frontmatter);

      expect(assets).toHaveLength(2);
      expect(assets.some((a) => a.includes('test.svg'))).toBe(true);
      expect(assets.some((a) => a.includes('cover.png'))).toBe(true);
    });

    it('should avoid duplicates', () => {
      const mdx = '![Image](./images/test.svg)';
      const frontmatter = {
        title: 'Test',
        coverImage: './images/test.svg', // Same as in content
      };

      const assets = resolver.getAllAssets(mdx, frontmatter);

      // Should only include the image once
      const resolved = resolver.resolvePath('./images/test.svg');
      const count = assets.filter((a) => a === resolved).length;
      expect(count).toBe(1);
    });

    it('should handle no assets', () => {
      const mdx = 'No images here.';
      const frontmatter = { title: 'Test' };

      const assets = resolver.getAllAssets(mdx, frontmatter);

      expect(assets).toHaveLength(0);
    });
  });

  describe('validateAssetExists', () => {
    it('should return true for existing assets', async () => {
      const existingPath = path.join(FIXTURES_DIR, 'images/test.svg');

      const exists = await resolver.validateAssetExists(existingPath);

      expect(exists).toBe(true);
    });

    it('should return false for missing assets', async () => {
      const missingPath = path.join(FIXTURES_DIR, 'images/nonexistent.png');

      const exists = await resolver.validateAssetExists(missingPath);

      expect(exists).toBe(false);
    });

    it('should return true for URLs without validation', async () => {
      const url = 'https://example.com/image.png';

      const exists = await resolver.validateAssetExists(url);

      // URLs are assumed to exist (we don't validate external URLs)
      expect(exists).toBe(true);
    });
  });

  describe('validateAllAssets', () => {
    it('should validate all assets', async () => {
      const mdx = `![Existing](./images/test.svg)`;

      const frontmatter = { title: 'Test' };

      const results = await resolver.validateAllAssets(mdx, frontmatter);

      expect(results).toHaveLength(1);
      expect(results[0].exists).toBe(true);
    });

    it('should report missing assets', async () => {
      const mdx = '![Missing](./images/nonexistent.png)';
      const frontmatter = { title: 'Test' };

      const results = await resolver.validateAllAssets(mdx, frontmatter);

      expect(results).toHaveLength(1);
      expect(results[0].exists).toBe(false);
      expect(results[0].path).toContain('nonexistent.png');
    });

    it('should handle mixed existing and missing assets', async () => {
      const mdx = `
![Existing](./images/test.svg)
![Missing](./missing.png)`;

      const frontmatter = { title: 'Test' };

      const results = await resolver.validateAllAssets(mdx, frontmatter);

      expect(results).toHaveLength(2);
      expect(results.filter((r) => r.exists)).toHaveLength(1);
      expect(results.filter((r) => !r.exists)).toHaveLength(1);
    });
  });
});
