import { z } from 'zod';

/**
 * Platform configuration schemas
 */
export const GitHubPagesConfigSchema = z.object({
  repo: z.string().min(1, 'Repository is required'),
  branch: z.string().default('gh-pages'),
  token: z.string().min(1, 'GitHub token is required'),
});

export const DevToConfigSchema = z.object({
  apiKey: z.string().min(1, 'Dev.to API key is required'),
  organizationId: z.number().optional(),
});

export const HashnodeConfigSchema = z.object({
  apiKey: z.string().min(1, 'Hashnode API key is required'),
  publicationId: z.string().min(1, 'Publication ID is required'),
});

/**
 * Image storage configuration schema (GitHub only for now)
 */
export const ImageStorageConfigSchema = z.object({
  repo: z.string().min(1, 'Repository is required (format: owner/repo)'),
  branch: z.string().default('main'),
  token: z.string().min(1, 'GitHub token is required'),
  basePath: z.string().default('images'),
  baseUrl: z.string().optional(), // Custom CDN URL
});

/**
 * Main configuration schema
 */
export const AppConfigSchema = z.object({
  imageStorage: ImageStorageConfigSchema.optional(),
  platforms: z.object({
    'github-pages': GitHubPagesConfigSchema.optional(),
    devto: DevToConfigSchema.optional(),
    hashnode: HashnodeConfigSchema.optional(),
  }),
  defaults: z
    .object({
      imageFormat: z.enum(['svg', 'png']).default('svg'),
      cacheDir: z.string().default('./.mdx-publisher-cache'),
      maxImageSize: z.number().positive().default(5242880), // 5MB
      verbose: z.boolean().default(false),
    })
    .default({}),
  frontmatter: z
    .object({
      required: z.array(z.string()).default(['title', 'description', 'date']),
      defaults: z.record(z.unknown()).default({}),
    })
    .optional(),
});

/**
 * TypeScript types inferred from schemas
 */
export type GitHubPagesConfig = z.infer<typeof GitHubPagesConfigSchema>;
export type DevToConfig = z.infer<typeof DevToConfigSchema>;
export type HashnodeConfig = z.infer<typeof HashnodeConfigSchema>;
export type ImageStorageConfig = z.infer<typeof ImageStorageConfigSchema>;
export type AppConfig = z.infer<typeof AppConfigSchema>;

/**
 * Configuration with resolved environment variables
 */
export interface ResolvedConfig extends AppConfig {
  _resolved: boolean;
}
