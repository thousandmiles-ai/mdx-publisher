import { describe, it, expect, beforeEach } from 'vitest';
import { PublisherFactory } from '@/core/publisher/PublisherFactory';
import { GitHubPagesPublisher } from '@/platforms/github-pages/GitHubPagesPublisher';
import { DevToPublisher } from '@/platforms/devto/DevToPublisher';
import { HashnodePublisher } from '@/platforms/hashnode/HashnodePublisher';
import { AppConfig } from '@/types/config';

describe('PublisherFactory', () => {
  let factory: PublisherFactory;
  let mockConfig: AppConfig;

  beforeEach(() => {
    mockConfig = {
      platforms: {},
      defaults: {},
      frontmatter: {
        required: ['title', 'description', 'date'],
        defaults: {},
      },
    };
    factory = new PublisherFactory(mockConfig);
  });

  describe('constructor', () => {
    it('should create factory instance without image storage', () => {
      const factory = new PublisherFactory(mockConfig);
      expect(factory).toBeInstanceOf(PublisherFactory);
      expect(factory.getImageStorage()).toBeUndefined();
    });

    it('should create factory instance with GitHub image storage', () => {
      const configWithStorage: AppConfig = {
        ...mockConfig,
        imageStorage: {
          repo: 'user/repo',
          branch: 'main',
          token: 'test-token',
          basePath: 'images',
        },
      };

      const factory = new PublisherFactory(configWithStorage);
      expect(factory.getImageStorage()).toBeDefined();
    });

    it('should throw error for invalid image storage config', () => {
      const configWithInvalidStorage: AppConfig = {
        ...mockConfig,
        imageStorage: {
          repo: '', // Invalid: empty repo
          branch: 'main',
          token: 'test-token',
          basePath: 'images',
        },
      };

      expect(() => new PublisherFactory(configWithInvalidStorage)).toThrow();
    });
  });

  describe('createPublisher', () => {
    it('should create GitHub Pages publisher', () => {
      const publisher = factory.createPublisher('github-pages', {
        repo: 'user/blog',
        branch: 'main',
        token: 'test-token',
      });

      expect(publisher).toBeInstanceOf(GitHubPagesPublisher);
      expect(publisher.getPlatformName()).toBe('github-pages');
    });

    it('should create Dev.to publisher', () => {
      const publisher = factory.createPublisher('dev.to', {
        apiKey: 'test-api-key',
      });

      expect(publisher).toBeInstanceOf(DevToPublisher);
      expect(publisher.getPlatformName()).toBe('dev.to');
    });

    it('should create Hashnode publisher', () => {
      const publisher = factory.createPublisher('hashnode', {
        apiKey: 'test-api-key',
        publicationId: 'test-pub-id',
      });

      expect(publisher).toBeInstanceOf(HashnodePublisher);
      expect(publisher.getPlatformName()).toBe('hashnode');
    });

    it('should handle case-insensitive platform names', () => {
      const publisher1 = factory.createPublisher('GITHUB-PAGES', {
        repo: 'user/blog',
        branch: 'main',
        token: 'test-token',
      });
      const publisher2 = factory.createPublisher('Dev.To', {
        apiKey: 'test-api-key',
      });
      const publisher3 = factory.createPublisher('HASHNODE', {
        apiKey: 'test-api-key',
        publicationId: 'test-pub-id',
      });

      expect(publisher1).toBeInstanceOf(GitHubPagesPublisher);
      expect(publisher2).toBeInstanceOf(DevToPublisher);
      expect(publisher3).toBeInstanceOf(HashnodePublisher);
    });

    it('should throw error for unknown platform', () => {
      expect(() => {
        factory.createPublisher('unknown', {});
      }).toThrow('Unknown platform: unknown');
    });

    it('should list available platforms in error message', () => {
      expect(() => {
        factory.createPublisher('unknown', {});
      }).toThrow(/Available platforms: github-pages, dev\.to, hashnode/);
    });

    it('should inject image storage into platforms', () => {
      const configWithStorage: AppConfig = {
        ...mockConfig,
        imageStorage: {
          repo: 'user/cdn-repo',
          branch: 'main',
          token: 'test-token',
          basePath: 'images',
        },
      };

      const factoryWithStorage = new PublisherFactory(configWithStorage);
      const publisher = factoryWithStorage.createPublisher('github-pages', {
        repo: 'user/blog',
        branch: 'main',
        token: 'test-token',
      });

      // Platform should have access to image storage (through constructor injection)
      expect(factoryWithStorage.getImageStorage()).toBeDefined();
      expect(publisher).toBeInstanceOf(GitHubPagesPublisher);
    });
  });

  describe('getAvailablePlatforms', () => {
    it('should return list of built-in platforms', () => {
      const platforms = PublisherFactory.getAvailablePlatforms();

      expect(platforms).toHaveLength(3);
      expect(platforms).toContain('github-pages');
      expect(platforms).toContain('dev.to');
      expect(platforms).toContain('hashnode');
    });

    it('should return lowercase platform names', () => {
      const platforms = PublisherFactory.getAvailablePlatforms();

      platforms.forEach((platform) => {
        expect(platform).toBe(platform.toLowerCase());
      });
    });
  });

  describe('getImageStorage', () => {
    it('should return undefined when no image storage configured', () => {
      const factory = new PublisherFactory(mockConfig);
      expect(factory.getImageStorage()).toBeUndefined();
    });

    it('should return image storage instance when configured', () => {
      const configWithStorage: AppConfig = {
        ...mockConfig,
        imageStorage: {
          repo: 'user/repo',
          branch: 'main',
          token: 'test-token',
          basePath: 'images',
        },
      };

      const factory = new PublisherFactory(configWithStorage);
      const storage = factory.getImageStorage();

      expect(storage).toBeDefined();
      expect(storage?.getType()).toBe('github');
    });
  });
});
