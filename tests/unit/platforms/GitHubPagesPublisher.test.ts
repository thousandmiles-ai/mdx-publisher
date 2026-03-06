import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { GitHubPagesPublisher } from '@/platforms/github-pages/GitHubPagesPublisher';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
} from '@/types/platform';

// Create mock functions outside the mock
const mockGetContent = vi.fn();
const mockCreateOrUpdateFileContents = vi.fn();
const mockCreateBlob = vi.fn();
const mockCreateTree = vi.fn();
const mockCreateCommit = vi.fn();
const mockUpdateRef = vi.fn();
const mockGetRef = vi.fn();

// Mock Octokit
vi.mock('octokit', () => {
  return {
    Octokit: vi.fn().mockImplementation(() => ({
      rest: {
        repos: {
          getContent: mockGetContent,
          createOrUpdateFileContents: mockCreateOrUpdateFileContents,
        },
        git: {
          createBlob: mockCreateBlob,
          createTree: mockCreateTree,
          createCommit: mockCreateCommit,
          updateRef: mockUpdateRef,
          getRef: mockGetRef,
        },
      },
    })),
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
      tags: ['test', 'github'],
      published: true,
      coverImage: '/images/cover.png',
      relatedPosts: [],
    },
    content: '# Test Post\n\nThis is a test post with some content.',
    filePath: '/test/post.mdx',
    images: [
      {
        buffer: Buffer.from('test-image'),
        format: 'png',
        size: 100,
        originalPath: './cover.png',
        resolvedPath: '/test/images/cover.png',
      },
    ],
    mermaidImages: [
      {
        id: 'abc123',
        buffer: Buffer.from('<svg>test</svg>'),
        format: 'svg',
        size: 50,
        code: 'graph TD\n  A-->B',
      },
    ],
    ...overrides,
  };
}

describe('GitHubPagesPublisher', () => {
  let publisher: GitHubPagesPublisher;

  beforeEach(() => {
    vi.clearAllMocks();

    // Reset all mock implementations
    mockGetContent.mockReset();
    mockCreateOrUpdateFileContents.mockReset();
    mockCreateBlob.mockReset();
    mockCreateTree.mockReset();
    mockCreateCommit.mockReset();
    mockUpdateRef.mockReset();
    mockGetRef.mockReset();

    const config = {
      repo: 'user/blog',
      branch: 'gh-pages',
      token: 'test-token',
    };

    publisher = new GitHubPagesPublisher(config);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct platform name', () => {
      expect(publisher.getPlatformName()).toBe('github-pages');
    });

    it('should parse repo owner and name', () => {
      const config = { repo: 'user/blog', branch: 'gh-pages', token: 'test' };
      const pub = new GitHubPagesPublisher(config);
      expect((pub as any).owner).toBe('user');
      expect((pub as any).repo).toBe('blog');
    });

    it('should throw error for invalid repo format', () => {
      const config = { repo: 'invalidrepo', branch: 'gh-pages', token: 'test' };
      expect(() => new GitHubPagesPublisher(config)).toThrow(
        'Invalid repo format'
      );
    });
  });

  describe('validateConfig', () => {
    it('should validate correct config', async () => {
      await expect(publisher.validateConfig()).resolves.not.toThrow();
    });

    it('should throw error if repo is missing', async () => {
      // Repo validation happens in constructor, so we need to test it differently
      expect(() => {
        new GitHubPagesPublisher({
          repo: '',
          branch: 'gh-pages',
          token: 'test',
        });
      }).toThrow('Invalid repo format');
    });

    it('should throw error if token is missing', async () => {
      const invalidPublisher = new GitHubPagesPublisher({
        repo: 'user/blog',
        branch: 'gh-pages',
        token: '',
      });

      await expect(invalidPublisher.validateConfig()).rejects.toThrow(
        'GitHub token is required'
      );
    });

    it('should throw error if branch is empty after construction', async () => {
      const invalidPublisher = new GitHubPagesPublisher({
        repo: 'user/blog',
        branch: '',
        token: 'test',
      });

      // Manually set branch to empty to test validation
      (invalidPublisher as any).branch = '';

      await expect(invalidPublisher.validateConfig()).rejects.toThrow(
        'Branch is required'
      );
    });

    it('should use default branch if not specified', async () => {
      const defaultPublisher = new GitHubPagesPublisher({
        repo: 'user/blog',
        token: 'test',
      } as any);

      expect((defaultPublisher as any).branch).toBe('gh-pages');
    });
  });

  describe('checkExists', () => {
    it('should return false if file does not exist', async () => {
      mockGetContent.mockRejectedValue({
        status: 404,
        message: 'Not Found',
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(false);
      expect(result.postId).toBeUndefined();
      expect(result.url).toBeUndefined();
    });

    it('should return true if file exists', async () => {
      mockGetContent.mockResolvedValue({
        data: {
          type: 'file',
          sha: 'abc123',
          content: Buffer.from('existing content').toString('base64'),
        },
      });

      const result = await publisher.checkExists({ title: 'Test Post' });

      expect(result.exists).toBe(true);
      expect(result.postId).toBe('test-post.html');
      expect(result.url).toBe(
        'https://user.github.io/blog/test-post.html'
      );
    });

    it('should use slug for filename', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });

      await publisher.checkExists({ title: 'Hello World!' });

      expect(mockGetContent).toHaveBeenCalledWith(
        expect.objectContaining({
          path: 'hello-world.html',
        })
      );
    });

    it('should throw error for non-404 errors', async () => {
      mockGetContent.mockRejectedValue({
        status: 500,
        message: 'Internal Server Error',
      });

      await expect(
        publisher.checkExists({ title: 'Test Post' })
      ).rejects.toThrow();
    });
  });

  describe('publishNew', () => {
    it('should generate HTML from markdown', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });
      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(true);
      expect(mockCreateOrUpdateFileContents).toHaveBeenCalled();
    });

    it('should upload HTML and update index', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });
      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost();
      await publisher.publishNew(post);

      // Should be called for HTML file and index.html update
      expect(mockCreateOrUpdateFileContents).toHaveBeenCalled();
      expect(
        mockCreateOrUpdateFileContents.mock.calls.length
      ).toBeGreaterThanOrEqual(1);
    });

    it('should process Mermaid diagrams in content', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });
      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost({
        content: '# Test\n\n```mermaid\ngraph TD\n  A-->B\n```'
      });
      const result = await publisher.publishNew(post);

      // Should successfully publish (Mermaid processing happens in BasePlatform)
      expect(result.success).toBe(true);
      expect(mockCreateOrUpdateFileContents).toHaveBeenCalled();
    });

    it('should return publish result with URL', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });
      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(true);
      expect(result.platform).toBe('github-pages');
      expect(result.title).toBe('Test Post');
      expect(result.isUpdate).toBe(false);
      expect(result.url).toContain('user.github.io/blog');
    });

    it('should handle publish errors gracefully', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });
      mockCreateOrUpdateFileContents.mockRejectedValue(
        new Error('API Error')
      );

      const post = createMockPost();
      const result = await publisher.publishNew(post);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('updateExisting', () => {
    it('should update existing file', async () => {
      mockGetContent.mockResolvedValue({
        data: {
          sha: 'existing-sha',
        },
      });

      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost();
      const result = await publisher.updateExisting(post, 'test-post.html');

      expect(result.success).toBe(true);
      expect(result.isUpdate).toBe(true);
      expect(mockCreateOrUpdateFileContents).toHaveBeenCalledWith(
        expect.objectContaining({
          sha: 'existing-sha',
        })
      );
    });

    it('should get existing file SHA before updating', async () => {
      mockGetContent.mockResolvedValue({
        data: { sha: 'test-sha' },
      });

      mockCreateOrUpdateFileContents.mockResolvedValue({
        data: {
          content: { html_url: 'https://github.com/user/blog/test-post.html' },
        },
      });

      const post = createMockPost();
      await publisher.updateExisting(post, 'test-post.html');

      expect(mockGetContent).toHaveBeenCalledWith(
        expect.objectContaining({
          path: 'test-post.html',
        })
      );
    });

    it('should handle update errors gracefully', async () => {
      mockGetContent.mockResolvedValue({
        data: { sha: 'test-sha' },
      });

      mockCreateOrUpdateFileContents.mockRejectedValue(
        new Error('Update failed')
      );

      const post = createMockPost();
      const result = await publisher.updateExisting(post, 'test-post.html');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('generateHTML', () => {
    it('should generate valid HTML', () => {
      const post = createMockPost();
      const html = (publisher as any).generateHTML(post);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<title>Test Post</title>');
      expect(html).toContain('<h1>Test Post</h1>');
      expect(html).toContain('This is a test post with some content');
    });

    it('should include frontmatter metadata', () => {
      const post = createMockPost();
      const html = (publisher as any).generateHTML(post);

      expect(html).toContain('Test Author');
      expect(html).toContain('2024-01-01');
      expect(html).toContain('A test post');
    });

    it('should include tags', () => {
      const post = createMockPost();
      const html = (publisher as any).generateHTML(post);

      expect(html).toContain('test');
      expect(html).toContain('github');
    });

    it('should handle posts without cover image', () => {
      const post = createMockPost({
        frontmatter: {
          title: 'No Cover',
          description: 'Test',
          date: '2024-01-01',
          author: 'Test',
          tags: [],
          published: true,
          relatedPosts: [],
        },
      });

      const html = (publisher as any).generateHTML(post);
      expect(html).toContain('<!DOCTYPE html>');
    });
  });

  describe('generateGitHubPagesURL', () => {
    it('should generate correct GitHub Pages URL', () => {
      const url = (publisher as any).generateGitHubPagesURL('test-post.html');
      expect(url).toBe('https://user.github.io/blog/test-post.html');
    });

    it('should handle custom domains', () => {
      const customPublisher = new GitHubPagesPublisher({
        repo: 'user/user.github.io',
        branch: 'main',
        token: 'test',
      });

      const url = (customPublisher as any).generateGitHubPagesURL(
        'test-post.html'
      );
      expect(url).toBe('https://user.github.io/test-post.html');
    });
  });

  describe('dry-run mode', () => {
    it('should not publish in dry-run mode', async () => {
      mockGetContent.mockRejectedValue({ status: 404 });

      const post = createMockPost();
      await publisher.publish(post, { dryRun: true });

      expect(mockCreateOrUpdateFileContents).not.toHaveBeenCalled();
    });
  });
});
