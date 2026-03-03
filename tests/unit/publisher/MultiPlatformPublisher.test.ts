import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MultiPlatformPublisher } from '@/core/publisher/MultiPlatformPublisher';
import { BatchPublisher } from '@/core/publisher/BatchPublisher';
import { BasePlatform } from '@/platforms/base/BasePlatform';
import {
  PublishablePost,
  PublishResult,
  BatchPublishOptions,
} from '@/types/platform';

// Mock BatchPublisher
vi.mock('@/core/publisher/BatchPublisher');

describe('MultiPlatformPublisher', () => {
  let multiPublisher: MultiPlatformPublisher;
  let mockBatchPublisher: any;
  let mockPlatform1: any;
  let mockPlatform2: any;

  beforeEach(() => {
    vi.clearAllMocks();

    // Create mock batch publisher
    mockBatchPublisher = {
      publishBatch: vi.fn(),
      generateSummary: vi.fn(),
    };

    vi.mocked(BatchPublisher).mockImplementation(() => mockBatchPublisher);

    // Create mock platforms
    mockPlatform1 = {
      getPlatformName: () => 'platform1',
      publish: vi.fn(),
    };

    mockPlatform2 = {
      getPlatformName: () => 'platform2',
      publish: vi.fn(),
    };

    multiPublisher = new MultiPlatformPublisher();
  });

  describe('publishToMultiplePlatforms', () => {
    it('should publish to single platform', async () => {
      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'Test Post',
            description: 'Test',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content',
          filePath: '/test.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      mockBatchPublisher.publishBatch.mockResolvedValue({
        platform: 'platform1',
        newPosts: 1,
        updatedPosts: 0,
        skippedPosts: 0,
        failedPosts: 0,
        results: [],
        errors: [],
      });

      const results = await multiPublisher.publishToMultiplePlatforms(
        posts,
        [mockPlatform1]
      );

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe('platform1');
      expect(mockBatchPublisher.publishBatch).toHaveBeenCalledWith(
        posts,
        mockPlatform1,
        undefined
      );
    });

    it('should publish to multiple platforms', async () => {
      const posts: PublishablePost[] = [
        {
          frontmatter: {
            title: 'Test Post',
            description: 'Test',
            date: '2024-01-01',
            author: 'Author',
            tags: [],
            published: true,
            relatedPosts: [],
          },
          content: 'Content',
          filePath: '/test.mdx',
          images: [],
          mermaidImages: [],
        },
      ];

      mockBatchPublisher.publishBatch
        .mockResolvedValueOnce({
          platform: 'platform1',
          newPosts: 1,
          updatedPosts: 0,
          skippedPosts: 0,
          failedPosts: 0,
          results: [],
          errors: [],
        })
        .mockResolvedValueOnce({
          platform: 'platform2',
          newPosts: 1,
          updatedPosts: 0,
          skippedPosts: 0,
          failedPosts: 0,
          results: [],
          errors: [],
        });

      const results = await multiPublisher.publishToMultiplePlatforms(posts, [
        mockPlatform1,
        mockPlatform2,
      ]);

      expect(results).toHaveLength(2);
      expect(results[0].platform).toBe('platform1');
      expect(results[1].platform).toBe('platform2');
      expect(mockBatchPublisher.publishBatch).toHaveBeenCalledTimes(2);
    });

    it('should pass options to batch publisher', async () => {
      const posts: PublishablePost[] = [];
      const options: BatchPublishOptions = {
        dryRun: true,
        force: true,
      };

      mockBatchPublisher.publishBatch.mockResolvedValue({
        platform: 'platform1',
        newPosts: 0,
        updatedPosts: 0,
        skippedPosts: 0,
        failedPosts: 0,
        results: [],
        errors: [],
      });

      await multiPublisher.publishToMultiplePlatforms(
        posts,
        [mockPlatform1],
        options
      );

      expect(mockBatchPublisher.publishBatch).toHaveBeenCalledWith(
        posts,
        mockPlatform1,
        options
      );
    });

    it('should handle empty platforms array', async () => {
      const posts: PublishablePost[] = [];

      const results = await multiPublisher.publishToMultiplePlatforms(
        posts,
        []
      );

      expect(results).toHaveLength(0);
      expect(mockBatchPublisher.publishBatch).not.toHaveBeenCalled();
    });

    it('should handle empty posts array', async () => {
      mockBatchPublisher.publishBatch.mockResolvedValue({
        platform: 'platform1',
        newPosts: 0,
        updatedPosts: 0,
        skippedPosts: 0,
        failedPosts: 0,
        results: [],
        errors: [],
      });

      const results = await multiPublisher.publishToMultiplePlatforms([], [
        mockPlatform1,
      ]);

      expect(results).toHaveLength(1);
      expect(mockBatchPublisher.publishBatch).toHaveBeenCalledWith(
        [],
        mockPlatform1,
        undefined
      );
    });

    it('should continue on platform failure', async () => {
      const posts: PublishablePost[] = [];

      mockBatchPublisher.publishBatch
        .mockRejectedValueOnce(new Error('Platform 1 failed'))
        .mockResolvedValueOnce({
          platform: 'platform2',
          newPosts: 1,
          updatedPosts: 0,
          skippedPosts: 0,
          failedPosts: 0,
          results: [],
          errors: [],
        });

      const results = await multiPublisher.publishToMultiplePlatforms(posts, [
        mockPlatform1,
        mockPlatform2,
      ]);

      expect(results).toHaveLength(2);
      expect(results[0].platform).toBe('platform1');
      expect(results[0].failedPosts).toBe(1);
      expect(results[0].errors[0].error).toContain('Platform 1 failed');
      expect(results[1].platform).toBe('platform2');
    });
  });

  describe('generateConsolidatedSummary', () => {
    it('should generate summary for single platform', () => {
      const results = [
        {
          platform: 'platform1',
          newPosts: 3,
          updatedPosts: 2,
          skippedPosts: 1,
          failedPosts: 0,
          results: [],
          errors: [],
        },
      ];

      mockBatchPublisher.generateSummary.mockReturnValue(
        'platform1:\n  ✓ 3 new posts published\n  ✓ 2 posts updated'
      );

      const summary =
        multiPublisher.generateConsolidatedSummary(results);

      expect(summary).toContain('platform1:');
      expect(summary).toContain('3 new posts published');
      expect(mockBatchPublisher.generateSummary).toHaveBeenCalledWith(results);
    });

    it('should generate summary for multiple platforms', () => {
      const results = [
        {
          platform: 'platform1',
          newPosts: 3,
          updatedPosts: 2,
          skippedPosts: 0,
          failedPosts: 0,
          results: [],
          errors: [],
        },
        {
          platform: 'platform2',
          newPosts: 1,
          updatedPosts: 1,
          skippedPosts: 1,
          failedPosts: 0,
          results: [],
          errors: [],
        },
      ];

      mockBatchPublisher.generateSummary.mockReturnValue(
        'platform1:\n  ✓ 3 new posts published\nplatform2:\n  ✓ 1 new post published'
      );

      const summary =
        multiPublisher.generateConsolidatedSummary(results);

      expect(summary).toContain('platform1:');
      expect(summary).toContain('platform2:');
      expect(mockBatchPublisher.generateSummary).toHaveBeenCalledWith(results);
    });

    it('should handle empty results', () => {
      mockBatchPublisher.generateSummary.mockReturnValue('');

      const summary = multiPublisher.generateConsolidatedSummary([]);

      expect(summary).toBe('');
    });
  });

  describe('publishSequentially', () => {
    it('should publish to platforms one at a time', async () => {
      const posts: PublishablePost[] = [];
      let callCount = 0;

      mockBatchPublisher.publishBatch.mockImplementation(
        async (p: any, platform: any) => {
          callCount++;
          // Ensure previous call finished (sequential execution)
          expect(callCount).toBe(
            platform.getPlatformName() === 'platform1' ? 1 : 2
          );

          return {
            platform: platform.getPlatformName(),
            newPosts: 0,
            updatedPosts: 0,
            skippedPosts: 0,
            failedPosts: 0,
            results: [],
            errors: [],
          };
        }
      );

      await multiPublisher.publishToMultiplePlatforms(posts, [
        mockPlatform1,
        mockPlatform2,
      ]);

      expect(callCount).toBe(2);
    });
  });
});
