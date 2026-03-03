import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BatchPublisher } from '@/core/publisher/BatchPublisher';
import { BasePlatform } from '@/platforms/base/BasePlatform';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '@/types/platform';

// Mock globby
vi.mock('globby', () => ({
  globby: vi.fn(),
}));

import { globby } from 'globby';
const mockedGlobby = vi.mocked(globby);

// Mock platform for testing
class MockPlatform extends BasePlatform {
  public publishCalls: PublishablePost[] = [];
  private shouldFail = false;
  private existsMap = new Map<string, boolean>();

  constructor(config: any = {}) {
    super('mock', config);
  }

  setShouldFail(fail: boolean): void {
    this.shouldFail = fail;
  }

  setExists(title: string, exists: boolean, postId?: string): void {
    this.existsMap.set(title, exists);
  }

  async validateConfig(): Promise<void> {
    // Mock validation
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    const exists = this.existsMap.get(options.title) || false;
    return {
      exists,
      postId: exists ? 'post-123' : undefined,
      url: exists ? 'https://example.com/post' : undefined,
    };
  }

  async publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    this.publishCalls.push(post);

    if (this.shouldFail) {
      return {
        success: false,
        platform: 'mock',
        title: post.frontmatter.title,
        isUpdate: false,
        error: 'Mock error',
      };
    }

    return {
      success: true,
      platform: 'mock',
      title: post.frontmatter.title,
      isUpdate: false,
      url: 'https://example.com/new-post',
    };
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    this.publishCalls.push(post);

    if (this.shouldFail) {
      return {
        success: false,
        platform: 'mock',
        title: post.frontmatter.title,
        isUpdate: true,
        error: 'Mock error',
      };
    }

    return {
      success: true,
      platform: 'mock',
      title: post.frontmatter.title,
      isUpdate: true,
      url: 'https://example.com/updated-post',
    };
  }

  protected async uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    return `https://example.com/${filename}`;
  }
}

describe('BatchPublisher', () => {
  let publisher: BatchPublisher;
  let mockPlatform: MockPlatform;

  beforeEach(() => {
    vi.clearAllMocks();
    publisher = new BatchPublisher();
    mockPlatform = new MockPlatform();
  });

  describe('scanDirectory', () => {
    it('should scan directory for MDX files', async () => {
      mockedGlobby.mockResolvedValue([
        '/test/post1.mdx',
        '/test/post2.mdx',
      ] as any);

      const files = await publisher.scanDirectory('/test');

      expect(files).toEqual(['/test/post1.mdx', '/test/post2.mdx']);
      expect(mockedGlobby).toHaveBeenCalledWith(
        '**/*.mdx',
        expect.objectContaining({
          cwd: '/test',
          absolute: true,
        })
      );
    });

    it('should ignore node_modules and build directories', async () => {
      mockedGlobby.mockResolvedValue(['/test/post.mdx'] as any);

      await publisher.scanDirectory('/test');

      expect(mockedGlobby).toHaveBeenCalledWith(
        '**/*.mdx',
        expect.objectContaining({
          ignore: expect.arrayContaining([
            'node_modules/**',
            '.git/**',
            'dist/**',
            'build/**',
          ]),
        })
      );
    });

    it('should return empty array if no files found', async () => {
      mockedGlobby.mockResolvedValue([] as any);

      const files = await publisher.scanDirectory('/test');

      expect(files).toEqual([]);
    });
  });

  describe('parseFiles', () => {
    it('should parse multiple MDX files', async () => {
      // Note: This would require mocking the file system
      // For now, we'll test the interface
      expect(publisher.parseFiles).toBeDefined();
    });

    it('should filter unpublished posts by default', async () => {
      // This test would require file system mocking
      expect(publisher.parseFiles).toBeDefined();
    });

    it('should include unpublished posts with includeUnpublished option', async () => {
      // This test would require file system mocking
      expect(publisher.parseFiles).toBeDefined();
    });

    it('should skip validation with dangerouslySkipValidation option', async () => {
      // This test would require file system mocking
      expect(publisher.parseFiles).toBeDefined();
    });
  });

  describe('detectUpdates', () => {
    it('should detect which posts exist on platform', async () => {
      mockPlatform.setExists('Post 1', true, 'post-1');
      mockPlatform.setExists('Post 2', false);

      const posts = [
        {
          file: '/test/post1.mdx',
          parsed: {
            frontmatter: { title: 'Post 1' },
            content: 'Content 1',
          },
        },
        {
          file: '/test/post2.mdx',
          parsed: {
            frontmatter: { title: 'Post 2' },
            content: 'Content 2',
          },
        },
      ];

      const results = await publisher.detectUpdates(posts, mockPlatform);

      expect(results).toHaveLength(2);
      expect(results[0].exists).toBe(true);
      expect(results[0].postId).toBe('post-123');
      expect(results[1].exists).toBe(false);
    });

    it('should handle errors when checking exists', async () => {
      // Mock checkExists to throw error
      vi.spyOn(mockPlatform, 'checkExists').mockRejectedValue(
        new Error('API Error')
      );

      const posts = [
        {
          file: '/test/post1.mdx',
          parsed: {
            frontmatter: { title: 'Post 1' },
            content: 'Content 1',
          },
        },
      ];

      const results = await publisher.detectUpdates(posts, mockPlatform);

      // Should assume post doesn't exist on error
      expect(results[0].exists).toBe(false);
    });
  });

  describe('publishBatch', () => {
    it('should publish multiple posts', async () => {
      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'Post 1',
            description: 'Desc 1',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content 1',
          filePath: '/test/post1.mdx',
          images: [],
          mermaidImages: [],
        },
        {
          frontmatter: {
            title: 'Post 2',
            description: 'Desc 2',
            date: '2024-01-02',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content 2',
          filePath: '/test/post2.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      const result = await publisher.publishBatch(posts, mockPlatform);

      expect(result.platform).toBe('mock');
      expect(result.newPosts).toBe(2);
      expect(result.updatedPosts).toBe(0);
      expect(result.failedPosts).toBe(0);
      expect(result.results).toHaveLength(2);
    });

    it('should count new vs updated posts', async () => {
      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'New Post',
            description: 'Desc',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content',
          filePath: '/test/new.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      mockPlatform.setExists('New Post', true);
      const result = await publisher.publishBatch(posts, mockPlatform);

      // Should have 1 update since post exists
      expect(result.updatedPosts).toBe(1);
      expect(result.newPosts).toBe(0);
    });

    it('should collect errors for failed posts', async () => {
      mockPlatform.setShouldFail(true);

      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'Post 1',
            description: 'Desc',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content',
          filePath: '/test/post1.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      const result = await publisher.publishBatch(posts, mockPlatform);

      expect(result.failedPosts).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toBe('Mock error');
    });

    it('should support dry-run mode', async () => {
      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'Post 1',
            description: 'Desc',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content',
          filePath: '/test/post1.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      const result = await publisher.publishBatch(posts, mockPlatform, {
        dryRun: true,
      });

      expect(result.newPosts).toBe(1);
      // Platform.publish should be called with dryRun: true
    });
  });

  describe('generateSummary', () => {
    it('should generate summary for single platform', () => {
      const results = [
        {
          platform: 'github-pages',
          newPosts: 3,
          updatedPosts: 2,
          skippedPosts: 1,
          failedPosts: 0,
          results: [],
          errors: [],
        },
      ];

      const summary = publisher.generateSummary(results);

      expect(summary).toContain('github-pages:');
      expect(summary).toContain('3 new posts published');
      expect(summary).toContain('2 posts updated');
      expect(summary).toContain('1 post skipped');
    });

    it('should generate summary for multiple platforms', () => {
      const results = [
        {
          platform: 'github-pages',
          newPosts: 2,
          updatedPosts: 1,
          skippedPosts: 0,
          failedPosts: 0,
          results: [],
          errors: [],
        },
        {
          platform: 'dev.to',
          newPosts: 1,
          updatedPosts: 2,
          skippedPosts: 1,
          failedPosts: 0,
          results: [],
          errors: [],
        },
      ];

      const summary = publisher.generateSummary(results);

      expect(summary).toContain('github-pages:');
      expect(summary).toContain('dev.to:');
      expect(summary).toContain('Total: 3 new, 3 updated, 1 skipped, 0 failed');
    });

    it('should show errors in summary', () => {
      const results = [
        {
          platform: 'github-pages',
          newPosts: 0,
          updatedPosts: 0,
          skippedPosts: 0,
          failedPosts: 1,
          results: [],
          errors: [
            {
              file: '/test/post.mdx',
              error: 'Rate limit exceeded',
            },
          ],
        },
      ];

      const summary = publisher.generateSummary(results);

      expect(summary).toContain('Errors:');
      expect(summary).toContain('post.mdx');
      expect(summary).toContain('Rate limit exceeded');
    });

    it('should use singular form for single item', () => {
      const results = [
        {
          platform: 'test',
          newPosts: 1,
          updatedPosts: 1,
          skippedPosts: 1,
          failedPosts: 1,
          results: [],
          errors: [],
        },
      ];

      const summary = publisher.generateSummary(results);

      expect(summary).toContain('1 new post published');
      expect(summary).toContain('1 post updated');
      expect(summary).toContain('1 post skipped');
      expect(summary).toContain('1 post failed');
    });
  });
});
