import { z } from 'zod';

/**
 * Zod schema for MDX frontmatter validation
 *
 * Based on the blog content structure from /Users/tackle/Projects/forge-lms/content/blog
 * All posts use YAML frontmatter with these fields
 */
export const FrontmatterSchema = z
  .object({
    // Required fields
    title: z.string({ required_error: 'Title is required' }).min(1, 'Title is required'),
    description: z
      .string({ required_error: 'Description is required' })
      .min(1, 'Description is required'),
    date: z
      .string({ required_error: 'Date is required' })
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),

    // Optional fields with defaults
    author: z.string().default('Unknown'),
    tags: z.array(z.string()).default([]),
    coverImage: z.string().optional(),
    published: z.boolean().default(false),
    relatedPosts: z.array(z.string()).default([]),

    // Allow additional custom fields for extensibility
  })
  .passthrough();

/**
 * TypeScript type inferred from Zod schema
 */
export type Frontmatter = z.infer<typeof FrontmatterSchema>;

/**
 * Validation result type
 */
export interface FrontmatterValidationResult {
  success: boolean;
  data?: Frontmatter;
  error?: {
    message: string;
    issues: Array<{
      field: string;
      message: string;
    }>;
  };
}

/**
 * Validate frontmatter data against schema
 *
 * @param data - Raw frontmatter data from YAML
 * @returns Validation result with data or errors
 */
export function validateFrontmatter(data: unknown): FrontmatterValidationResult {
  const result = FrontmatterSchema.safeParse(data);

  if (result.success) {
    return {
      success: true,
      data: result.data,
    };
  }

  // Format Zod errors into user-friendly messages
  const issues = result.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));

  return {
    success: false,
    error: {
      message: 'Frontmatter validation failed',
      issues,
    },
  };
}
