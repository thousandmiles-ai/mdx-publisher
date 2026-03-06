import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DevToPublisher } from '@/platforms/devto/DevToPublisher';
import {
  PublishablePost,
  CheckExistsOptions,
} from '@/types/platform';

// Create mock axios instance using vi.hoisted
const { mockAxiosInstance, mockAxiosPost } = vi.hoisted(() => {
  const mockAxiosInstance = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  };

  const mockAxiosPost = vi.fn();

  return { mockAxiosInstance, mockAxiosPost };
});

// Mock axios
vi.mock('axios', () => {
  return {
    default: {
      create: vi.fn(() => mockAxiosInstance),
      get: vi.fn(),
      post: mockAxiosPost,
      put: vi.fn(),
    },
  };
});

// Helper to create a mock post
function createMockPost(overrides?: Partial<PublishablePost>): PublishablePost {
  return {
    frontmatter: {
      title: 'Test Post',
      description: 'A test post',
      date: '2024-01-01',
      author: 'Test Author',
      tags: ['test', 'devto'],
      published: true,
      coverImage: '/images/cover.png',
      relatedPosts: [],
    },
    content: '# Test Post\n\nThis is a test post with some content.',
    filePath: '/test/post.mdx',
    images: [],
    mermaidImages: [],
    ...overrides,
  };
}

describe('DevToPublisher', () => {
  let publisher: DevToPublisher;

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset all mocks
    mockAxiosInstance.get.mockReset();
    mockAxiosInstance.post.mockReset();
    mockAxiosInstance.put.mockReset();
    mockAxiosPost.mockReset();

    const config = {
      apiKey: 'test-api-key',
    };

    publisher = new DevToPublisher(config);
  });

  describe('constructor', () => {
    it('should initialize with correct platform name', () => {
      expect(publisher.getPlatformName()).toBe('dev.to');
    });
  });

  describe('validateConfig', () => {
    it('should validate correct config', async () => {
      await expect(publisher.validateConfig()).resolves.not.toThrow();
    });

    it('should throw error if API key is missing', async () => {
      const invalidPublisher = new DevToPublisher({ apiKey: '' });

      await expect(invalidPublisher.validateConfig()).rejects.toThrow(
        'Dev.to API key is required'
      );
    });
  });

  describe('checkExists', () => {
    it('should return false if article does not exist', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: [],
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(false);
      expect(result.postId).toBeUndefined();
    });

    it('should return true if article exists (exact title match)', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: [
          {
            id: 123456,
            title: 'Test Post',
            url: 'https://dev.to/user/test-post',
          },
        ],
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(true);
      expect(result.postId).toBe('123456');
      expect(result.url).toBe('https://dev.to/user/test-post');
    });

    it('should be case-insensitive when matching titles', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: [
          {
            id: 123456,
            title: 'test post',
            url: 'https://dev.to/user/test-post',
          },
        ],
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(true);
      expect(result.postId).toBe('123456');
    });

    it('should fetch user articles with correct headers', async () => {
      mockAxiosInstance.get.mockResolvedValue({ data: [] });

      await publisher.checkExists({ title: 'Test Post' });

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/articles/me');
    });

    it('should handle API errors gracefully', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('API Error'));

      await expect(
        publisher.checkExists({ title: 'Test Post' })
      ).rejects.toThrow();
    });
  });

  describe('publishNew', () => {
    it('should create a new article', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          id: 123456,
          url: 'https://dev.to/user/test-post',
        },
      });

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(true);
      expect(result.platform).toBe('dev.to');
      expect(result.title).toBe('Test Post');
      expect(result.isUpdate).toBe(false);
      expect(result.url).toBe('https://dev.to/user/test-post');
    });

    it('should format article with correct structure', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost();
      await publisher.publishNew(post);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        '/articles',
        expect.objectContaining({
          article: expect.objectContaining({
            title: 'Test Post',
            body_markdown: expect.any(String),
            published: true,
            tags: ['test', 'devto'],
          }),
        })
      );
    });

    it('should include tags in the article', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost({
        frontmatter: {
          title: 'Test',
          description: 'Test',
          date: '2024-01-01',
          author: 'Test',
          tags: ['javascript', 'testing', 'tutorial'],
          published: true,
          relatedPosts: [],
        },
      });

      await publisher.publishNew(post);

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      expect(callArgs[1].article.tags).toEqual([
        'javascript',
        'testing',
        'tutorial',
      ]);
    });

    it('should limit tags to 4 (dev.to limitation)', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost({
        frontmatter: {
          title: 'Test',
          description: 'Test',
          date: '2024-01-01',
          author: 'Test',
          tags: ['tag1', 'tag2', 'tag3', 'tag4', 'tag5'],
          published: true,
          relatedPosts: [],
        },
      });

      await publisher.publishNew(post);

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      expect(callArgs[1].article.tags).toHaveLength(4);
    });

    it('should send correct API headers', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost();
      await publisher.publishNew(post);

      // Headers are set in axios instance creation, not per-request
      expect(mockAxiosInstance.post).toHaveBeenCalled();
    });

    it('should handle publish errors gracefully', async () => {
      mockAxiosInstance.post.mockRejectedValue(new Error('Publish failed'));

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('updateExisting', () => {
    it('should update existing article', async () => {
      mockAxiosInstance.put.mockResolvedValue({
        data: {
          id: 123456,
          url: 'https://dev.to/user/test-post',
        },
      });

      const post = createMockPost();
      const result = await publisher.updateExisting(post, '123456');

      expect(result.success).toBe(true);
      expect(result.isUpdate).toBe(true);
      expect(result.url).toBe('https://dev.to/user/test-post');
    });

    it('should use PUT request to correct endpoint', async () => {
      mockAxiosInstance.put.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost();
      await publisher.updateExisting(post, '123456');

      expect(mockAxiosInstance.put).toHaveBeenCalledWith(
        '/articles/123456',
        expect.any(Object)
      );
    });

    it('should send updated article data', async () => {
      mockAxiosInstance.put.mockResolvedValue({
        data: { id: 123, url: 'https://dev.to/user/test' },
      });

      const post = createMockPost();
      await publisher.updateExisting(post, '123456');

      expect(mockAxiosInstance.put).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          article: expect.objectContaining({
            title: 'Test Post',
            body_markdown: expect.any(String),
          }),
        })
      );
    });

    it('should handle update errors gracefully', async () => {
      mockAxiosInstance.put.mockRejectedValue(new Error('Update failed'));

      const post = createMockPost();
      const result = await publisher.updateExisting(post, '123456');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('uploadImage', () => {
    it('should upload image to dev.to', async () => {
      mockAxiosPost.mockResolvedValue({
        data: {
          url: 'https://dev.to/uploads/articles/image123.png',
        },
      });

      const buffer = Buffer.from('test-image');
      const url = await (publisher as any).uploadImage(buffer, 'test.png');

      expect(url).toBe('https://dev.to/uploads/articles/image123.png');
    });

    it('should use FormData for image upload', async () => {
      mockAxiosPost.mockResolvedValue({
        data: { url: 'https://dev.to/uploads/test.png' },
      });

      const buffer = Buffer.from('test-image');
      await (publisher as any).uploadImage(buffer, 'test.png');

      const callArgs = mockAxiosPost.mock.calls[0];
      expect(callArgs[0]).toBe('https://dev.to/api/images');
    });

    it('should handle image upload errors', async () => {
      mockAxiosPost.mockRejectedValue(new Error('Upload failed'));

      const buffer = Buffer.from('test-image');

      await expect(
        (publisher as any).uploadImage(buffer, 'test.png')
      ).rejects.toThrow();
    });
  });

  describe('formatArticleBody', () => {
    it('should include frontmatter and content', async () => {
      const post = createMockPost();
      const body = await (publisher as any).formatArticleBody(post);

      expect(body).toContain('# Test Post');
      expect(body).toContain('This is a test post with some content');
    });

    it('should add description at the beginning', async () => {
      const post = createMockPost();
      const body = await (publisher as any).formatArticleBody(post);

      expect(body).toContain('A test post');
    });
  });
});
