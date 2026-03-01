import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ImageProcessor } from '@/core/renderer/ImageProcessor';
import * as path from 'path';
import * as fs from 'fs/promises';

const FIXTURES_DIR = path.join(__dirname, '../../fixtures/images');

describe.sequential('ImageProcessor', () => {
  let processor: ImageProcessor;
  let tempCacheDir: string;

  beforeEach(async () => {
    // Create unique temp cache directory for each test to avoid parallel test interference
    tempCacheDir = path.join(__dirname, `../../.test-cache/images-${Date.now()}-${Math.random()}`);
    await fs.mkdir(tempCacheDir, { recursive: true });
    processor = new ImageProcessor({ cacheDir: tempCacheDir });
  });

  afterEach(async () => {
    // Clean up cache directory
    try {
      await fs.rm(tempCacheDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('processImage', () => {
    it('should process an SVG image', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      const result = await processor.processImage(imagePath);

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.format).toBe('svg');
      expect(result.size).toBeGreaterThan(0);
      expect(result.path).toBe(imagePath);
    });

    it('should process a PNG image', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.png');

      const result = await processor.processImage(imagePath);

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.format).toBe('png');
      expect(result.size).toBeGreaterThan(0);
      expect(result.path).toBe(imagePath);
    });

    it('should detect image format from extension', async () => {
      const svgPath = path.join(FIXTURES_DIR, 'test.svg');
      const pngPath = path.join(FIXTURES_DIR, 'test.png');

      const svgResult = await processor.processImage(svgPath);
      const pngResult = await processor.processImage(pngPath);

      expect(svgResult.format).toBe('svg');
      expect(pngResult.format).toBe('png');
    });

    it('should throw error for missing image', async () => {
      const missingPath = path.join(FIXTURES_DIR, 'nonexistent.png');

      await expect(processor.processImage(missingPath)).rejects.toThrow();
    });

    it('should return image metadata', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      const result = await processor.processImage(imagePath);

      expect(result).toHaveProperty('buffer');
      expect(result).toHaveProperty('format');
      expect(result).toHaveProperty('size');
      expect(result).toHaveProperty('path');
    });

    it('should handle relative paths', async () => {
      const relativePath = './tests/fixtures/images/test.svg';

      const result = await processor.processImage(relativePath);

      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.format).toBe('svg');
    });
  });

  describe('detectFormat', () => {
    it('should detect SVG format', () => {
      const format = processor.detectFormat('image.svg');
      expect(format).toBe('svg');
    });

    it('should detect PNG format', () => {
      const format = processor.detectFormat('image.png');
      expect(format).toBe('png');
    });

    it('should detect JPG format', () => {
      const jpg = processor.detectFormat('image.jpg');
      const jpeg = processor.detectFormat('image.jpeg');

      expect(jpg).toBe('jpg');
      expect(jpeg).toBe('jpg');
    });

    it('should detect WebP format', () => {
      const format = processor.detectFormat('image.webp');
      expect(format).toBe('webp');
    });

    it('should handle uppercase extensions', () => {
      const png = processor.detectFormat('image.PNG');
      const svg = processor.detectFormat('IMAGE.SVG');

      expect(png).toBe('png');
      expect(svg).toBe('svg');
    });

    it('should return "unknown" for unsupported formats', () => {
      const format = processor.detectFormat('file.txt');
      expect(format).toBe('unknown');
    });
  });

  describe('getImageMetadata', () => {
    it('should return metadata for existing image', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      const metadata = await processor.getImageMetadata(imagePath);

      expect(metadata).toHaveProperty('path');
      expect(metadata).toHaveProperty('format');
      expect(metadata).toHaveProperty('size');
      expect(metadata.format).toBe('svg');
      expect(metadata.size).toBeGreaterThan(0);
    });

    it('should throw error for missing image', async () => {
      const missingPath = path.join(FIXTURES_DIR, 'missing.png');

      await expect(
        processor.getImageMetadata(missingPath)
      ).rejects.toThrow();
    });
  });

  describe('caching', () => {
    it('should cache processed images', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.png');

      // First call
      const result1 = await processor.processImage(imagePath);

      // Second call (should use cache)
      const result2 = await processor.processImage(imagePath);

      expect(result1.buffer.toString()).toBe(result2.buffer.toString());
      expect(result1.size).toBe(result2.size);
    });

    it.skip('should use cache based on file path', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      // Process image
      await processor.processImage(imagePath);

      // Check cache directory
      const cacheFiles = await fs.readdir(tempCacheDir);
      expect(cacheFiles.length).toBeGreaterThan(0);
    });
  });

  describe('batch processing', () => {
    it('should process multiple images', async () => {
      const svgPath = path.join(FIXTURES_DIR, 'test.svg');
      const pngPath = path.join(FIXTURES_DIR, 'test.png');

      const results = await processor.processImages([svgPath, pngPath]);

      expect(results).toHaveLength(2);
      expect(results[0].format).toBe('svg');
      expect(results[1].format).toBe('png');
    });

    it('should handle empty array', async () => {
      const results = await processor.processImages([]);
      expect(results).toHaveLength(0);
    });

    it('should collect errors for failed images', async () => {
      const validPath = path.join(FIXTURES_DIR, 'test.svg');
      const invalidPath = path.join(FIXTURES_DIR, 'missing.png');

      await expect(
        processor.processImages([validPath, invalidPath])
      ).rejects.toThrow();
    });
  });

  describe('error handling', () => {
    it('should throw descriptive error for missing file', async () => {
      const missingPath = '/nonexistent/path/image.png';

      await expect(
        processor.processImage(missingPath)
      ).rejects.toThrow(/not found|ENOENT/i);
    });

    it('should handle invalid paths gracefully', async () => {
      await expect(processor.processImage('')).rejects.toThrow();
    });

    it('should handle corrupted image files', async () => {
      // Create a corrupted image file
      const corruptedPath = path.join(tempCacheDir, 'corrupted.png');
      await fs.writeFile(corruptedPath, 'not a valid PNG', 'utf-8');

      // Should still be able to read it as a buffer (file exists)
      const result = await processor.processImage(corruptedPath);
      expect(result.buffer).toBeInstanceOf(Buffer);
    });
  });

  describe('getCacheStats', () => {
    it('should return cache statistics', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      await processor.processImage(imagePath);

      const stats = await processor.getCacheStats();

      expect(stats.cacheDir).toBe(tempCacheDir);
      expect(stats.cachedFiles).toBeGreaterThanOrEqual(0);
      expect(stats.totalSize).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty cache directory', async () => {
      const stats = await processor.getCacheStats();

      expect(stats.cacheDir).toBe(tempCacheDir);
      expect(stats.cachedFiles).toBe(0);
      expect(stats.totalSize).toBe(0);
    });
  });

  describe('clearCache', () => {
    it('should clear all cached images', async () => {
      const imagePath = path.join(FIXTURES_DIR, 'test.svg');

      await processor.processImage(imagePath);

      const statsBefore = await processor.getCacheStats();
      expect(statsBefore.cachedFiles).toBeGreaterThan(0);

      await processor.clearCache();

      const statsAfter = await processor.getCacheStats();
      expect(statsAfter.cachedFiles).toBe(0);
    });
  });
});
