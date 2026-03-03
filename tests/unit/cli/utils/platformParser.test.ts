import { describe, it, expect } from 'vitest';
import { parsePlatformFlags } from '@/cli/utils/platformParser';

describe('platformParser', () => {
  describe('parsePlatformFlags', () => {
    it('should parse single platform', () => {
      const result = parsePlatformFlags(['github-pages']);
      expect(result).toEqual(['github-pages']);
    });

    it('should parse multiple platforms', () => {
      const result = parsePlatformFlags(['github-pages', 'dev.to']);
      expect(result).toEqual(['github-pages', 'dev.to']);
    });

    it('should parse comma-separated platforms', () => {
      const result = parsePlatformFlags(['github-pages,dev.to,hashnode']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should parse mixed comma-separated and repeated flags', () => {
      const result = parsePlatformFlags(['github-pages,dev.to', 'hashnode']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should handle "all" keyword', () => {
      const result = parsePlatformFlags(['all'], ['github-pages', 'dev.to', 'hashnode']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should handle "all" mixed with other platforms (all takes precedence)', () => {
      const result = parsePlatformFlags(['github-pages', 'all'], ['github-pages', 'dev.to', 'hashnode']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should trim whitespace from platforms', () => {
      const result = parsePlatformFlags(['  github-pages  ', 'dev.to  ']);
      expect(result).toEqual(['github-pages', 'dev.to']);
    });

    it('should trim whitespace from comma-separated platforms', () => {
      const result = parsePlatformFlags(['github-pages , dev.to , hashnode']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should remove duplicates', () => {
      const result = parsePlatformFlags(['github-pages', 'dev.to', 'github-pages']);
      expect(result).toEqual(['github-pages', 'dev.to']);
    });

    it('should remove duplicates from comma-separated', () => {
      const result = parsePlatformFlags(['github-pages,dev.to,github-pages']);
      expect(result).toEqual(['github-pages', 'dev.to']);
    });

    it('should handle empty array', () => {
      const result = parsePlatformFlags([]);
      expect(result).toEqual([]);
    });

    it('should handle empty strings', () => {
      const result = parsePlatformFlags(['', '  ', 'github-pages']);
      expect(result).toEqual(['github-pages']);
    });

    it('should preserve case', () => {
      const result = parsePlatformFlags(['GitHub-Pages', 'Dev.to']);
      expect(result).toEqual(['GitHub-Pages', 'Dev.to']);
    });

    it('should handle complex comma-separated with duplicates', () => {
      const result = parsePlatformFlags(['github-pages,dev.to', 'dev.to,hashnode', 'github-pages']);
      expect(result).toEqual(['github-pages', 'dev.to', 'hashnode']);
    });

    it('should return available platforms when "all" is used without available list', () => {
      const result = parsePlatformFlags(['all']);
      expect(result).toEqual(['all']);
    });
  });
});
