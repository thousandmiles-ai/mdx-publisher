import { describe, it, expect } from 'vitest';
import { FrontmatterSchema, validateFrontmatter, type Frontmatter } from '@/types/frontmatter';

describe('FrontmatterSchema', () => {
  describe('valid frontmatter', () => {
    it('should validate frontmatter with all required fields', () => {
      const validData = {
        title: 'My Blog Post',
        description: 'A great post about programming',
        date: '2026-02-27',
      };

      const result = FrontmatterSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.title).toBe('My Blog Post');
        expect(result.data.description).toBe('A great post about programming');
        expect(result.data.date).toBe('2026-02-27');
        // Check defaults
        expect(result.data.author).toBe('Unknown');
        expect(result.data.tags).toEqual([]);
        expect(result.data.published).toBe(false);
        expect(result.data.relatedPosts).toEqual([]);
      }
    });

    it('should validate frontmatter with all fields provided', () => {
      const fullData = {
        title: 'Complete Post',
        description: 'A complete blog post',
        date: '2026-02-27',
        author: 'John Doe',
        tags: ['AI', 'Programming', 'Tutorial'],
        coverImage: 'cover.svg',
        published: true,
        relatedPosts: ['post-1', 'post-2'],
      };

      const result = FrontmatterSchema.safeParse(fullData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(fullData);
      }
    });

    it('should allow additional custom fields (passthrough)', () => {
      const dataWithCustomFields = {
        title: 'Post with Custom Fields',
        description: 'Testing custom fields',
        date: '2026-02-27',
        customField1: 'value1',
        customField2: 42,
      };

      const result = FrontmatterSchema.safeParse(dataWithCustomFields);

      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as any).customField1).toBe('value1');
        expect((result.data as any).customField2).toBe(42);
      }
    });

    it('should parse tags as array of strings', () => {
      const data = {
        title: 'Tagged Post',
        description: 'Post with tags',
        date: '2026-02-27',
        tags: ['tag1', 'tag2', 'tag3'],
      };

      const result = FrontmatterSchema.safeParse(data);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.tags).toEqual(['tag1', 'tag2', 'tag3']);
        expect(result.data.tags).toHaveLength(3);
      }
    });

    it('should parse published as boolean', () => {
      const publishedData = {
        title: 'Published Post',
        description: 'A published post',
        date: '2026-02-27',
        published: true,
      };

      const result = FrontmatterSchema.safeParse(publishedData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.published).toBe(true);
        expect(typeof result.data.published).toBe('boolean');
      }
    });
  });

  describe('invalid frontmatter', () => {
    it('should reject missing title', () => {
      const invalidData = {
        description: 'Missing title',
        date: '2026-02-27',
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        const titleError = result.error.issues.find((issue) =>
          issue.path.includes('title')
        );
        expect(titleError).toBeDefined();
        expect(titleError?.message).toBe('Title is required');
      }
    });

    it('should reject empty title', () => {
      const invalidData = {
        title: '',
        description: 'Empty title',
        date: '2026-02-27',
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        const titleError = result.error.issues.find((issue) =>
          issue.path.includes('title')
        );
        expect(titleError?.message).toBe('Title is required');
      }
    });

    it('should reject missing description', () => {
      const invalidData = {
        title: 'Has Title',
        date: '2026-02-27',
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        const descError = result.error.issues.find((issue) =>
          issue.path.includes('description')
        );
        expect(descError).toBeDefined();
        expect(descError?.message).toBe('Description is required');
      }
    });

    it('should reject missing date', () => {
      const invalidData = {
        title: 'Has Title',
        description: 'Has description',
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        const dateError = result.error.issues.find((issue) => issue.path.includes('date'));
        expect(dateError).toBeDefined();
      }
    });

    it('should reject invalid date format (MM/DD/YYYY)', () => {
      const invalidData = {
        title: 'Invalid Date',
        description: 'Date in wrong format',
        date: '02/27/2026', // Should be YYYY-MM-DD
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        const dateError = result.error.issues.find((issue) => issue.path.includes('date'));
        expect(dateError?.message).toBe('Date must be in YYYY-MM-DD format');
      }
    });

    it('should reject invalid date format (DD-MM-YYYY)', () => {
      const invalidData = {
        title: 'Invalid Date',
        description: 'Date in wrong format',
        date: '27-02-2026', // Should be YYYY-MM-DD
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });

    it('should reject invalid date format (text)', () => {
      const invalidData = {
        title: 'Invalid Date',
        description: 'Date as text',
        date: 'February 27, 2026',
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });

    it('should reject non-boolean published field', () => {
      const invalidData = {
        title: 'Invalid Published',
        description: 'Published as string',
        date: '2026-02-27',
        published: 'true', // Should be boolean
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });

    it('should reject non-array tags', () => {
      const invalidData = {
        title: 'Invalid Tags',
        description: 'Tags as string',
        date: '2026-02-27',
        tags: 'tag1, tag2', // Should be array
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });

    it('should reject tags array with non-string elements', () => {
      const invalidData = {
        title: 'Invalid Tag Elements',
        description: 'Tags with numbers',
        date: '2026-02-27',
        tags: ['tag1', 123, 'tag3'], // Should be all strings
      };

      const result = FrontmatterSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });
  });
});

describe('validateFrontmatter', () => {
  it('should return success for valid frontmatter', () => {
    const validData = {
      title: 'Valid Post',
      description: 'A valid post',
      date: '2026-02-27',
    };

    const result = validateFrontmatter(validData);

    expect(result.success).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.error).toBeUndefined();
    expect(result.data?.title).toBe('Valid Post');
  });

  it('should return error for invalid frontmatter', () => {
    const invalidData = {
      title: '', // Empty title
      description: 'Missing date',
    };

    const result = validateFrontmatter(invalidData);

    expect(result.success).toBe(false);
    expect(result.data).toBeUndefined();
    expect(result.error).toBeDefined();
    expect(result.error?.message).toBe('Frontmatter validation failed');
    expect(result.error?.issues).toBeDefined();
    expect(result.error?.issues.length).toBeGreaterThan(0);
  });

  it('should format multiple validation errors', () => {
    const invalidData = {
      title: '', // Invalid
      description: '', // Invalid
      date: 'invalid-date', // Invalid
    };

    const result = validateFrontmatter(invalidData);

    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(3);

    const fields = result.error?.issues.map((issue) => issue.field);
    expect(fields).toContain('title');
    expect(fields).toContain('description');
    expect(fields).toContain('date');
  });

  it('should provide clear error messages', () => {
    const invalidData = {
      title: 'Valid Title',
      description: 'Valid Description',
      date: '02/27/2026', // Invalid format
    };

    const result = validateFrontmatter(invalidData);

    expect(result.success).toBe(false);
    const dateError = result.error?.issues.find((issue) => issue.field === 'date');
    expect(dateError?.message).toBe('Date must be in YYYY-MM-DD format');
  });

  it('should handle completely invalid input', () => {
    const result = validateFrontmatter(null);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('should handle non-object input', () => {
    const result = validateFrontmatter('not an object');

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
