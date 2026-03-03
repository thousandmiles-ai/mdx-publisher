import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HashnodePublisher } from '@/platforms/hashnode/HashnodePublisher';
import {
  PublishablePost,
  CheckExistsOptions,
} from '@/types/platform';

// Create mock axios instance using vi.hoisted
const { mockAxiosInstance } = vi.hoisted(() => {
  const mockAxiosInstance = {
    post: vi.fn(),
  };

  return { mockAxiosInstance };
});

// Mock axios
vi.mock('axios', () => {
  return {
    default: {
      create: vi.fn(() => mockAxiosInstance),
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
      tags: ['test', 'hashnode'],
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

describe('HashnodePublisher', () => {
  let publisher: HashnodePublisher;

  beforeEach(() => {
    vi.clearAllMocks();
    mockAxiosInstance.post.mockReset();

    const config = {
      apiKey: 'test-api-key',
      publicationId: 'test-pub-id',
    };

    publisher = new HashnodePublisher(config);
  });

  describe('constructor', () => {
    it('should initialize with correct platform name', () => {
      expect(publisher.getPlatformName()).toBe('hashnode');
    });
  });

  describe('validateConfig', () => {
    it('should validate correct config', async () => {
      await expect(publisher.validateConfig()).resolves.not.toThrow();
    });

    it('should throw error if API key is missing', async () => {
      const invalidPublisher = new HashnodePublisher({
        apiKey: '',
        publicationId: 'test',
      });

      await expect(invalidPublisher.validateConfig()).rejects.toThrow(
        'Hashnode API key is required'
      );
    });

    it('should throw error if publication ID is missing', async () => {
      const invalidPublisher = new HashnodePublisher({
        apiKey: 'test',
        publicationId: '',
      });

      await expect(invalidPublisher.validateConfig()).rejects.toThrow(
        'Hashnode publication ID is required'
      );
    });
  });

  describe('checkExists', () => {
    it('should return false if post does not exist', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publication: {
              posts: {
                edges: [],
              },
            },
          },
        },
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(false);
      expect(result.postId).toBeUndefined();
    });

    it('should return true if post exists (slug match)', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publication: {
              posts: {
                edges: [
                  {
                    node: {
                      id: 'post-123',
                      slug: 'test-post',
                      url: 'https://example.hashnode.dev/test-post',
                    },
                  },
                ],
              },
            },
          },
        },
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(true);
      expect(result.postId).toBe('post-123');
      expect(result.url).toBe('https://example.hashnode.dev/test-post');
    });

    it('should use GraphQL query to fetch posts', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publication: {
              posts: { edges: [] },
            },
          },
        },
      });

      await publisher.checkExists({ title: 'Test Post' });

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          query: expect.stringContaining('query'),
        })
      );
    });

    it('should handle API errors gracefully', async () => {
      mockAxiosInstance.post.mockRejectedValue(new Error('GraphQL Error'));

      await expect(
        publisher.checkExists({ title: 'Test Post' })
      ).rejects.toThrow();
    });
  });

  describe('publishNew', () => {
    it('should create a new post', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publishPost: {
              post: {
                id: 'new-post-123',
                url: 'https://example.hashnode.dev/test-post',
              },
            },
          },
        },
      });

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(true);
      expect(result.platform).toBe('hashnode');
      expect(result.title).toBe('Test Post');
      expect(result.isUpdate).toBe(false);
      expect(result.url).toBe('https://example.hashnode.dev/test-post');
    });

    it('should use GraphQL mutation for publishing', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publishPost: {
              post: {
                id: '123',
                url: 'https://example.hashnode.dev/test',
              },
            },
          },
        },
      });

      const post = createMockPost();
      await publisher.publishNew(post);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          query: expect.stringContaining('mutation'),
        })
      );
    });

    it('should include post metadata in mutation', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publishPost: {
              post: { id: '123', url: 'https://test.com' },
            },
          },
        },
      });

      const post = createMockPost();
      await publisher.publishNew(post);

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      expect(callArgs[1].variables).toMatchObject({
        input: expect.objectContaining({
          title: 'Test Post',
          publicationId: 'test-pub-id',
        }),
      });
    });

    it('should convert tags to Hashnode format', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            publishPost: {
              post: { id: '123', url: 'https://test.com' },
            },
          },
        },
      });

      const post = createMockPost({
        frontmatter: {
          title: 'Test',
          description: 'Test',
          date: '2024-01-01',
          author: 'Test',
          tags: ['javascript', 'testing'],
          published: true,
          relatedPosts: [],
        },
      });

      await publisher.publishNew(post);

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      expect(callArgs[1].variables.input.tags).toEqual([
        { name: 'javascript', slug: 'javascript' },
        { name: 'testing', slug: 'testing' },
      ]);
    });

    it('should handle publish errors gracefully', async () => {
      mockAxiosInstance.post.mockRejectedValue(
        new Error('Mutation failed')
      );

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle GraphQL errors in response', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          errors: [{ message: 'GraphQL error' }],
        },
      });

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(false);
      expect(result.error).toContain('GraphQL error');
    });
  });

  describe('updateExisting', () => {
    it('should update existing post', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            updatePost: {
              post: {
                id: 'post-123',
                url: 'https://example.hashnode.dev/test-post',
              },
            },
          },
        },
      });

      const post = createMockPost();
      const result = await publisher.updateExisting(post, 'post-123');

      expect(result.success).toBe(true);
      expect(result.isUpdate).toBe(true);
      expect(result.url).toBe('https://example.hashnode.dev/test-post');
    });

    it('should use GraphQL mutation for updating', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            updatePost: {
              post: { id: '123', url: 'https://test.com' },
            },
          },
        },
      });

      const post = createMockPost();
      await publisher.updateExisting(post, 'post-123');

      expect(mockAxiosInstance.post).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          query: expect.stringContaining('mutation'),
        })
      );
    });

    it('should include post ID in update mutation', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            updatePost: {
              post: { id: '123', url: 'https://test.com' },
            },
          },
        },
      });

      const post = createMockPost();
      await publisher.updateExisting(post, 'post-123');

      const callArgs = mockAxiosInstance.post.mock.calls[0];
      expect(callArgs[1].variables.input.id).toBe('post-123');
    });

    it('should handle update errors gracefully', async () => {
      mockAxiosInstance.post.mockRejectedValue(new Error('Update failed'));

      const post = createMockPost();
      const result = await publisher.updateExisting(post, 'post-123');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('uploadImage', () => {
    it('should upload image via GraphQL mutation', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          data: {
            uploadImage: {
              url: 'https://cdn.hashnode.com/image123.png',
            },
          },
        },
      });

      const buffer = Buffer.from('test-image');
      const url = await (publisher as any).uploadImage(buffer, 'test.png');

      expect(url).toBe('https://cdn.hashnode.com/image123.png');
    });

    it('should handle image upload errors', async () => {
      mockAxiosInstance.post.mockRejectedValue(new Error('Upload failed'));

      const buffer = Buffer.from('test-image');

      await expect(
        (publisher as any).uploadImage(buffer, 'test.png')
      ).rejects.toThrow();
    });
  });

  describe('generateSlugFromTitle', () => {
    it('should convert title to slug', () => {
      const slug = (publisher as any).generateSlugFromTitle('Test Post');
      expect(slug).toBe('test-post');
    });

    it('should handle special characters', () => {
      const slug = (publisher as any).generateSlugFromTitle(
        'Test Post! With Special #Chars'
      );
      expect(slug).toBe('test-post-with-special-chars');
    });
  });

  describe('formatTagsForHashnode', () => {
    it('should convert string array to tag objects', () => {
      const tags = (publisher as any).formatTagsForHashnode([
        'javascript',
        'testing',
      ]);

      expect(tags).toEqual([
        { name: 'javascript', slug: 'javascript' },
        { name: 'testing', slug: 'testing' },
      ]);
    });

    it('should handle empty array', () => {
      const tags = (publisher as any).formatTagsForHashnode([]);
      expect(tags).toEqual([]);
    });

    it('should generate slugs from tag names', () => {
      const tags = (publisher as any).formatTagsForHashnode([
        'JavaScript Testing',
      ]);

      expect(tags).toEqual([
        { name: 'JavaScript Testing', slug: 'javascript-testing' },
      ]);
    });
  });
});
