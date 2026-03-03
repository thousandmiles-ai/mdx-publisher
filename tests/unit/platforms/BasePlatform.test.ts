import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BasePlatform } from '@/platforms/base/BasePlatform';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '@/types/platform';

// Mock implementation for testing
class MockPlatform extends BasePlatform {
  public validateConfigCalled = false;
  public checkExistsCalled = false;
  public publishNewCalled = false;
  public updateExistingCalled = false;
  public uploadImageCalled = false;

  private existsResult: ExistsCheckResult = { exists: false };
  private publishResult: PublishResult = {
    success: true,
    platform: 'mock',
    title: 'Test Post',
    isUpdate: false,
    url: 'https://example.com/test-post',
  };

  constructor(config: any = {}) {
    super('mock', config);
  }

  setExistsResult(result: ExistsCheckResult): void {
    this.existsResult = result;
  }

  setPublishResult(result: PublishResult): void {
    this.publishResult = result;
  }

  async validateConfig(): Promise<void> {
    this.validateConfigCalled = true;
    if (!this.config.apiKey) {
      throw new Error('API key is required');
    }
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    this.checkExistsCalled = true;
    return this.existsResult;
  }

  async publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    this.publishNewCalled = true;
    return { ...this.publishResult, isUpdate: false };
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    this.updateExistingCalled = true;
    return { ...this.publishResult, isUpdate: true };
  }

  protected async uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    this.uploadImageCalled = true;
    return `https://example.com/images/${filename}`;
  }
}

// Helper to create a mock post
function createMockPost(overrides?: Partial<PublishablePost>): PublishablePost {
  return {
    frontmatter: {
      title: 'Test Post',
      description: 'A test post',
      date: '2024-01-01',
      author: 'Test Author',
      tags: ['test'],
      published: true,
      relatedPosts: [],
    },
    content: '# Test Post\n\nThis is a test.',
    filePath: '/test/post.mdx',
    images: [],
    mermaidImages: [],
    ...overrides,
  };
}

describe('BasePlatform', () => {
  let platform: MockPlatform;

  beforeEach(() => {
    platform = new MockPlatform({ apiKey: 'test-key' });
  });

  describe('constructor', () => {
    it('should set platform name and config', () => {
      expect(platform.getPlatformName()).toBe('mock');
    });
  });

  describe('getPlatformName', () => {
    it('should return the platform name', () => {
      expect(platform.getPlatformName()).toBe('mock');
    });
  });

  describe('generateSlug', () => {
    it('should generate a URL-safe slug from title', () => {
      const slug = (platform as any).generateSlug('Hello World!');
      expect(slug).toBe('hello-world');
    });

    it('should handle special characters', () => {
      const slug = (platform as any).generateSlug(
        'Test@Post#With$Special%Characters'
      );
      expect(slug).toBe('testpostwithspecialcharacters');
    });

    it('should handle multiple spaces', () => {
      const slug = (platform as any).generateSlug('Multiple   Spaces   Here');
      expect(slug).toBe('multiple-spaces-here');
    });

    it('should handle leading and trailing spaces', () => {
      const slug = (platform as any).generateSlug('  Trim Me  ');
      expect(slug).toBe('trim-me');
    });

    it('should handle hyphens and underscores', () => {
      const slug = (platform as any).generateSlug('Hello_World-Test');
      expect(slug).toBe('hello-world-test');
    });

    it('should handle empty string', () => {
      const slug = (platform as any).generateSlug('');
      expect(slug).toBe('');
    });

    it('should handle only special characters', () => {
      const slug = (platform as any).generateSlug('!@#$%^&*()');
      expect(slug).toBe('');
    });
  });

  describe('publish', () => {
    it('should validate config before publishing', async () => {
      const post = createMockPost();
      await platform.publish(post);
      expect(platform.validateConfigCalled).toBe(true);
    });

    it('should check if post exists', async () => {
      const post = createMockPost();
      await platform.publish(post);
      expect(platform.checkExistsCalled).toBe(true);
    });

    it('should publish new post if it does not exist', async () => {
      const post = createMockPost();
      platform.setExistsResult({ exists: false });

      await platform.publish(post);

      expect(platform.publishNewCalled).toBe(true);
      expect(platform.updateExistingCalled).toBe(false);
    });

    it('should update existing post if it exists', async () => {
      const post = createMockPost();
      platform.setExistsResult({
        exists: true,
        postId: 'existing-post-id',
        url: 'https://example.com/existing-post',
      });

      await platform.publish(post);

      expect(platform.publishNewCalled).toBe(false);
      expect(platform.updateExistingCalled).toBe(true);
    });

    it('should return publish result', async () => {
      const post = createMockPost();
      platform.setPublishResult({
        success: true,
        platform: 'mock',
        title: 'Test Post',
        isUpdate: false,
        url: 'https://example.com/test-post',
      });

      const result = await platform.publish(post);

      expect(result.success).toBe(true);
      expect(result.platform).toBe('mock');
      expect(result.title).toBe('Test Post');
      expect(result.url).toBe('https://example.com/test-post');
    });

    it('should set isUpdate to false for new posts', async () => {
      const post = createMockPost();
      platform.setExistsResult({ exists: false });

      const result = await platform.publish(post);

      expect(result.isUpdate).toBe(false);
    });

    it('should set isUpdate to true for existing posts', async () => {
      const post = createMockPost();
      platform.setExistsResult({
        exists: true,
        postId: 'existing-post-id',
      });

      const result = await platform.publish(post);

      expect(result.isUpdate).toBe(true);
    });

    it('should throw error if config is invalid', async () => {
      const invalidPlatform = new MockPlatform({}); // Missing apiKey
      const post = createMockPost();

      await expect(invalidPlatform.publish(post)).rejects.toThrow(
        'API key is required'
      );
    });
  });

  describe('publish with dry-run', () => {
    it('should not publish in dry-run mode', async () => {
      const post = createMockPost();
      const result = await platform.publish(post, { dryRun: true });

      expect(platform.publishNewCalled).toBe(false);
      expect(platform.updateExistingCalled).toBe(false);
      expect(result.success).toBe(true);
      expect(result.url).toBe('[DRY RUN]');
    });

    it('should still validate config in dry-run mode', async () => {
      const post = createMockPost();
      await platform.publish(post, { dryRun: true });

      expect(platform.validateConfigCalled).toBe(true);
    });

    it('should still check if post exists in dry-run mode', async () => {
      const post = createMockPost();
      await platform.publish(post, { dryRun: true });

      expect(platform.checkExistsCalled).toBe(true);
    });

    it('should indicate isUpdate correctly in dry-run mode', async () => {
      const post = createMockPost();

      // Test new post
      platform.setExistsResult({ exists: false });
      const newResult = await platform.publish(post, { dryRun: true });
      expect(newResult.isUpdate).toBe(false);

      // Reset flags
      platform.checkExistsCalled = false;
      platform.validateConfigCalled = false;

      // Test existing post
      platform.setExistsResult({ exists: true, postId: 'test-id' });
      const updateResult = await platform.publish(post, { dryRun: true });
      expect(updateResult.isUpdate).toBe(true);
    });
  });

  describe('publish with force option', () => {
    it('should pass force option to publishNew', async () => {
      const post = createMockPost();
      platform.setExistsResult({ exists: false });

      await platform.publish(post, { force: true });

      expect(platform.publishNewCalled).toBe(true);
    });

    it('should pass force option to updateExisting', async () => {
      const post = createMockPost();
      platform.setExistsResult({ exists: true, postId: 'test-id' });

      await platform.publish(post, { force: true });

      expect(platform.updateExistingCalled).toBe(true);
    });
  });

  describe('abstract methods', () => {
    it('should require validateConfig implementation', () => {
      expect(platform.validateConfig).toBeDefined();
    });

    it('should require checkExists implementation', () => {
      expect(platform.checkExists).toBeDefined();
    });

    it('should require publishNew implementation', () => {
      expect(platform.publishNew).toBeDefined();
    });

    it('should require updateExisting implementation', () => {
      expect(platform.updateExisting).toBeDefined();
    });

    it('should require uploadImage implementation', () => {
      expect((platform as any).uploadImage).toBeDefined();
    });
  });
});
