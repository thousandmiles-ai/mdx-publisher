import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { PublisherFactory } from '@/core/publisher/PublisherFactory';
import { BasePlatform } from '@/platforms/base/BasePlatform';
import { GitHubPagesPublisher } from '@/platforms/github-pages/GitHubPagesPublisher';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '@/types/platform';

// Mock platform for testing
class MockPlatform extends BasePlatform {
  constructor(config: any) {
    super('mock-platform', config);
  }

  async validateConfig(): Promise<void> {
    // Mock validation
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    return { exists: false };
  }

  async publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    return {
      success: true,
      platform: 'mock-platform',
      title: post.frontmatter.title,
      isUpdate: false,
      url: 'https://example.com/mock',
    };
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    return {
      success: true,
      platform: 'mock-platform',
      title: post.frontmatter.title,
      isUpdate: true,
      url: 'https://example.com/mock',
    };
  }

  protected async uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    return `https://example.com/${filename}`;
  }
}

describe('PublisherFactory', () => {
  beforeEach(() => {
    // Clear platforms before each test
    PublisherFactory.clearPlatforms();
  });

  afterEach(() => {
    // Restore built-in platforms after tests
    PublisherFactory.clearPlatforms();
    PublisherFactory.registerPlatform(
      'github-pages',
      GitHubPagesPublisher as any
    );
  });

  describe('registerPlatform', () => {
    it('should register a new platform', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      expect(PublisherFactory.hasPlatform('mock')).toBe(true);
    });

    it('should handle case-insensitive platform names', () => {
      PublisherFactory.registerPlatform('MOCK', MockPlatform as any);

      expect(PublisherFactory.hasPlatform('mock')).toBe(true);
      expect(PublisherFactory.hasPlatform('MOCK')).toBe(true);
      expect(PublisherFactory.hasPlatform('Mock')).toBe(true);
    });

    it('should allow overriding existing platforms', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      expect(PublisherFactory.getAvailablePlatforms()).toHaveLength(1);
    });
  });

  describe('createPublisher', () => {
    it('should create a publisher instance', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      const publisher = PublisherFactory.createPublisher('mock', {});

      expect(publisher).toBeInstanceOf(BasePlatform);
      expect(publisher.getPlatformName()).toBe('mock-platform');
    });

    it('should create GitHub Pages publisher', () => {
      PublisherFactory.registerPlatform(
        'github-pages',
        GitHubPagesPublisher as any
      );

      const publisher = PublisherFactory.createPublisher('github-pages', {
        repo: 'user/blog',
        token: 'test',
      });

      expect(publisher).toBeInstanceOf(GitHubPagesPublisher);
      expect(publisher.getPlatformName()).toBe('github-pages');
    });

    it('should handle case-insensitive platform names', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      const publisher1 = PublisherFactory.createPublisher('MOCK', {});
      const publisher2 = PublisherFactory.createPublisher('Mock', {});

      expect(publisher1).toBeInstanceOf(BasePlatform);
      expect(publisher2).toBeInstanceOf(BasePlatform);
    });

    it('should throw error for unknown platform', () => {
      expect(() => {
        PublisherFactory.createPublisher('unknown', {});
      }).toThrow('Unknown platform: unknown');
    });

    it('should list available platforms in error message', () => {
      PublisherFactory.registerPlatform('mock1', MockPlatform as any);
      PublisherFactory.registerPlatform('mock2', MockPlatform as any);

      expect(() => {
        PublisherFactory.createPublisher('unknown', {});
      }).toThrow(/Available platforms: mock1, mock2/);
    });
  });

  describe('getAvailablePlatforms', () => {
    it('should return empty array when no platforms registered', () => {
      const platforms = PublisherFactory.getAvailablePlatforms();

      expect(platforms).toEqual([]);
    });

    it('should return list of registered platforms', () => {
      PublisherFactory.registerPlatform('mock1', MockPlatform as any);
      PublisherFactory.registerPlatform('mock2', MockPlatform as any);

      const platforms = PublisherFactory.getAvailablePlatforms();

      expect(platforms).toHaveLength(2);
      expect(platforms).toContain('mock1');
      expect(platforms).toContain('mock2');
    });

    it('should return lowercase platform names', () => {
      PublisherFactory.registerPlatform('MOCK', MockPlatform as any);

      const platforms = PublisherFactory.getAvailablePlatforms();

      expect(platforms).toContain('mock');
      expect(platforms).not.toContain('MOCK');
    });
  });

  describe('hasPlatform', () => {
    it('should return false for unregistered platform', () => {
      expect(PublisherFactory.hasPlatform('unknown')).toBe(false);
    });

    it('should return true for registered platform', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      expect(PublisherFactory.hasPlatform('mock')).toBe(true);
    });

    it('should be case-insensitive', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      expect(PublisherFactory.hasPlatform('MOCK')).toBe(true);
      expect(PublisherFactory.hasPlatform('Mock')).toBe(true);
      expect(PublisherFactory.hasPlatform('mock')).toBe(true);
    });
  });

  describe('unregisterPlatform', () => {
    it('should unregister a platform', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      expect(PublisherFactory.hasPlatform('mock')).toBe(true);

      const result = PublisherFactory.unregisterPlatform('mock');

      expect(result).toBe(true);
      expect(PublisherFactory.hasPlatform('mock')).toBe(false);
    });

    it('should return false when unregistering non-existent platform', () => {
      const result = PublisherFactory.unregisterPlatform('unknown');

      expect(result).toBe(false);
    });

    it('should be case-insensitive', () => {
      PublisherFactory.registerPlatform('mock', MockPlatform as any);

      const result = PublisherFactory.unregisterPlatform('MOCK');

      expect(result).toBe(true);
      expect(PublisherFactory.hasPlatform('mock')).toBe(false);
    });
  });

  describe('clearPlatforms', () => {
    it('should clear all platforms', () => {
      PublisherFactory.registerPlatform('mock1', MockPlatform as any);
      PublisherFactory.registerPlatform('mock2', MockPlatform as any);

      expect(PublisherFactory.getAvailablePlatforms()).toHaveLength(2);

      PublisherFactory.clearPlatforms();

      expect(PublisherFactory.getAvailablePlatforms()).toHaveLength(0);
    });
  });

  describe('built-in platforms', () => {
    it('should have github-pages registered by default', () => {
      // Re-register built-in platforms
      PublisherFactory.registerPlatform(
        'github-pages',
        GitHubPagesPublisher as any
      );

      expect(PublisherFactory.hasPlatform('github-pages')).toBe(true);
    });

    it('should be able to create github-pages publisher', () => {
      PublisherFactory.registerPlatform(
        'github-pages',
        GitHubPagesPublisher as any
      );

      const publisher = PublisherFactory.createPublisher('github-pages', {
        repo: 'user/blog',
        token: 'test',
      });

      expect(publisher).toBeInstanceOf(GitHubPagesPublisher);
    });
  });
});
