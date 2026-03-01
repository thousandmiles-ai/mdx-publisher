# MDX Blog Publisher - System Design

## Executive Summary

MDX Publisher is a CLI tool that enables developers to publish MDX-formatted blog posts to multiple platforms (GitHub Pages, dev.to, Hashnode) with a single command. The tool handles complex transformations including Mermaid diagram rendering, image asset management, and platform-specific formatting.

## Goals

### Primary Goals
1. **Multi-Platform Publishing**: Publish to GitHub Pages, dev.to, and Hashnode from a single MDX source
2. **Mermaid Support**: Automatically convert Mermaid diagrams to images for platforms that don't support them natively
3. **Batch Operations**: Publish entire directories of blog posts efficiently
4. **Update Detection**: Detect existing posts and prompt for updates vs. new publishes
5. **Developer Experience**: Simple CLI with sensible defaults and helpful error messages

### Non-Goals
- Real-time synchronization or webhooks
- Content editing or WYSIWYG interface
- Analytics or engagement tracking
- SEO optimization beyond basic frontmatter

## System Architecture

### High-Level Flow

```
┌─────────────────┐
│  User Input     │
│  (CLI Command)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  CLI Parser     │ ◄─── Configuration
│  (Commander.js) │      (.env, config.json)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  File Scanner   │
│  (globby)       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  MDX Parser     │
│  (gray-matter)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Renderer       │
│  Pipeline       │
├─────────────────┤
│ - Mermaid →IMG │
│ - MDX → MD     │
│ - Assets       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Platform       │
│  Adapter        │
└────────┬────────┘
         │
    ┌────┴────┬─────────┐
    │         │         │
    ▼         ▼         ▼
┌────────┐ ┌────────┐ ┌────────┐
│GitHub  │ │Dev.to  │ │Hashnode│
│Pages   │ │API     │ │GraphQL │
└────────┘ └────────┘ └────────┘
```

## Core Components

### 1. CLI Layer (`src/cli/`)

**Responsibility**: Parse user commands, validate inputs, orchestrate execution

**Key Files**:
- `index.ts` - Entry point, command registration
- `commands/publish.ts` - Main publish command
- `commands/config.ts` - Configuration management
- `commands/validate.ts` - MDX file validation
- `utils/logger.ts` - Colored console output
- `utils/prompt.ts` - Interactive prompts

**Example Usage**:
```bash
mdx-publisher publish ./blog --platform github-pages,dev.to --force
```

### 2. Parser Layer (`src/core/parser/`)

**Responsibility**: Parse MDX files, validate frontmatter, resolve assets

**Key Files**:
- `MDXParser.ts` - Main parser using gray-matter
- `FrontmatterSchema.ts` - Zod validation schemas
- `AssetResolver.ts` - Resolve image paths

**Input**: MDX file path
**Output**: Parsed content object

```typescript
interface ParsedContent {
  frontmatter: Frontmatter;
  content: string;
  assets: Asset[];
}
```

### 3. Renderer Layer (`src/core/renderer/`)

**Responsibility**: Transform MDX content for target platforms

**Key Files**:
- `MarkdownRenderer.ts` - Strip JSX, preserve markdown
- `MermaidRenderer.ts` - Convert Mermaid diagrams to images
- `ImageProcessor.ts` - Optimize and prepare images

**Mermaid Rendering Flow**:
```
<Mermaid chart={`graph TD...`} />
    │
    ▼
Extract Mermaid code
    │
    ▼
Generate hash (for caching)
    │
    ▼
Check cache (.mdx-publisher-cache/)
    │
    ├─── Cache hit: Return cached image
    │
    └─── Cache miss:
         │
         ▼
    Write .mmd file
         │
         ▼
    Run @mermaid-js/mermaid-cli
         │
         ▼
    Generate SVG/PNG
         │
         ▼
    Cache result
         │
         ▼
    Return image buffer
```

### 4. Publisher Layer (`src/core/publisher/`)

**Responsibility**: Coordinate publishing workflow

**Key Files**:
- `PublisherFactory.ts` - Platform factory pattern
- `BatchPublisher.ts` - Batch operations
- `MultiPlatformPublisher.ts` - Multi-platform orchestration

**Publishing Workflow**:
```
1. Parse CLI args
2. Load configuration
3. Scan for MDX files
4. For each file:
   a. Parse MDX
   b. Validate frontmatter
   c. Render content
5. For each platform:
   a. Check if post exists (update detection)
   b. Prompt user if exists
   c. Format for platform
   d. Publish
6. Generate summary report
```

### 5. Platform Layer (`src/platforms/`)

**Responsibility**: Platform-specific publishing logic

**Key Files**:
- `base/BasePlatform.ts` - Abstract interface
- `github-pages/GitHubPagesPublisher.ts`
- `devto/DevToPublisher.ts`
- `hashnode/HashnodePublisher.ts`

**Interface**:
```typescript
interface IPlatform {
  name: string;
  validate(config: PlatformConfig): Promise<ValidationResult>;
  checkExists(slug: string, config: PlatformConfig): Promise<boolean>;
  publish(content: ProcessedContent, config: PlatformConfig): Promise<PublishResult>;
  update(id: string, content: ProcessedContent, config: PlatformConfig): Promise<PublishResult>;
}
```

## Data Flow

### Input Data

**MDX File**:
```markdown
---
title: "My Blog Post"
description: "A great post"
date: "2026-02-27"
author: "John Doe"
tags: ["AI", "Programming"]
coverImage: "cover.svg"
published: true
---

# My Blog Post

Content here...

<Mermaid chart={`graph TD
    A --> B
`} />
```

**Configuration** (`.mdx-publisher.config.json`):
```json
{
  "platforms": {
    "github-pages": {
      "repo": "user/blog",
      "branch": "gh-pages",
      "token": "${GITHUB_TOKEN}"
    },
    "devto": {
      "apiKey": "${DEV_TO_API_KEY}"
    }
  }
}
```

### Intermediate Data

**Parsed Content**:
```typescript
{
  frontmatter: {
    title: "My Blog Post",
    description: "A great post",
    date: new Date("2026-02-27"),
    author: "John Doe",
    tags: ["AI", "Programming"],
    coverImage: "cover.svg",
    published: true
  },
  content: "# My Blog Post\n\nContent here...",
  mermaidBlocks: [
    {
      id: "mermaid-1",
      code: "graph TD\n    A --> B",
      hash: "a1b2c3d4"
    }
  ],
  assets: [
    {
      type: "image",
      path: "/public/blog/my-blog-post/cover.svg",
      resolvedPath: "/Users/user/project/public/blog/my-blog-post/cover.svg"
    }
  ]
}
```

**Rendered Content**:
```typescript
{
  frontmatter: { ... },
  markdown: "# My Blog Post\n\nContent here...\n\n![Diagram](mermaid-1.svg)",
  images: [
    {
      id: "mermaid-1",
      buffer: Buffer,
      format: "svg"
    },
    {
      id: "cover",
      buffer: Buffer,
      format: "svg"
    }
  ]
}
```

### Output Data

**GitHub Pages**: HTML file + images committed to gh-pages branch
**Dev.to**: JSON payload posted to REST API
**Hashnode**: GraphQL mutation with markdown content

## Configuration Management

### Configuration Hierarchy

1. **CLI flags** (highest priority)
   ```bash
   --platform github-pages --force
   ```

2. **Environment variables**
   ```bash
   export GITHUB_TOKEN=ghp_xxx
   export DEV_TO_API_KEY=xxx
   ```

3. **Config file** (`.mdx-publisher.config.json`)
   ```json
   {
     "platforms": { ... },
     "defaults": { ... }
   }
   ```

4. **Defaults** (lowest priority)
   ```typescript
   {
     imageFormat: 'svg',
     cacheDir: './.mdx-publisher-cache',
     maxImageSize: 5242880
   }
   ```

### Environment Variable Resolution

Config file supports `${VAR_NAME}` syntax:
```json
{
  "token": "${GITHUB_TOKEN}"
}
```

Resolves to:
```json
{
  "token": "ghp_actual_token_value"
}
```

## Update Detection

### Strategy by Platform

**GitHub Pages**:
```typescript
async checkExists(slug: string, config: GHPagesConfig): Promise<boolean> {
  // Check if file exists in gh-pages branch
  const octokit = new Octokit({ auth: config.token });
  try {
    await octokit.repos.getContent({
      owner: config.repo.split('/')[0],
      repo: config.repo.split('/')[1],
      path: `${slug}.html`,
      ref: config.branch
    });
    return true;
  } catch (error) {
    if (error.status === 404) return false;
    throw error;
  }
}
```

**Dev.to**:
```typescript
async checkExists(slug: string, config: DevToConfig): Promise<string | null> {
  // Fetch all user articles, match by title
  const response = await axios.get('https://dev.to/api/articles/me', {
    headers: { 'api-key': config.apiKey }
  });

  const article = response.data.find(a =>
    a.slug === slug || a.title.toLowerCase() === slug.replace(/-/g, ' ')
  );

  return article ? article.id : null;
}
```

**Hashnode**:
```typescript
async checkExists(slug: string, config: HashnodeConfig): Promise<string | null> {
  // Query posts by slug via GraphQL
  const query = `
    query GetPost($slug: String!) {
      post(slug: $slug, hostname: "${config.hostname}") {
        id
        title
      }
    }
  `;

  const response = await graphql(config.apiKey, query, { slug });
  return response.data.post ? response.data.post.id : null;
}
```

## Batch Publishing

### Workflow

1. **Scan Directory**:
   ```typescript
   const files = await globby('content/blog/**/*.mdx');
   ```

2. **Filter by Status**:
   ```typescript
   const toPublish = files.filter(file => {
     const frontmatter = parseFrontmatter(file);
     return frontmatter.published || flags.includeUnpublished;
   });
   ```

3. **Check Updates**:
   ```typescript
   for (const file of toPublish) {
     for (const platform of platforms) {
       const exists = await platform.checkExists(slug, config);
       if (exists) {
         updates.push({ file, platform });
       } else {
         newPosts.push({ file, platform });
       }
     }
   }
   ```

4. **Prompt User**:
   ```typescript
   if (updates.length > 0 && !flags.force) {
     for (const update of updates) {
       const answer = await inquirer.prompt([{
         type: 'list',
         message: `Post "${update.title}" exists on ${update.platform}. What to do?`,
         choices: ['Update', 'Skip', 'Update all', 'Quit']
       }]);
       // Handle response
     }
   }
   ```

5. **Publish**:
   ```typescript
   const limit = pLimit(3); // Max 3 concurrent requests

   const results = await Promise.all(
     toPub lish.map(item =>
       limit(() => publishOne(item.file, item.platform, config))
     )
   );
   ```

6. **Generate Report**:
   ```
   Publishing Results:
   ──────────────────────────────────────────
   GitHub Pages:
     ✓ 5 new posts published
     ✓ 2 posts updated

   Dev.to:
     ✓ 3 new posts published
     ✗ 1 post failed (rate limit)

   Total: 8 new, 2 updated, 0 skipped, 1 failed
   ```

## Error Handling

### Error Categories

1. **Validation Errors**: Invalid frontmatter, missing required fields
2. **Parsing Errors**: Malformed MDX, invalid YAML
3. **Rendering Errors**: Mermaid syntax errors, missing Puppeteer
4. **Publishing Errors**: API failures, authentication errors, rate limits
5. **File System Errors**: Missing files, permission denied

### Error Recovery Strategies

**Retry with Exponential Backoff**:
```typescript
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt < maxAttempts) {
        const delay = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s
        await sleep(delay);
      }
    }
  }

  throw lastError;
}
```

**Collect and Continue**:
```typescript
const errors: PublishError[] = [];

for (const file of files) {
  try {
    await publish(file);
  } catch (error) {
    errors.push({ file, error, platform });
    // Continue with next file
  }
}

// Report all errors at the end
if (errors.length > 0) {
  console.error('\nErrors occurred:');
  errors.forEach(e => console.error(`  ${e.file}: ${e.error.message}`));
}
```

## Performance Considerations

### Caching Strategy

**Mermaid Diagram Cache**:
- Location: `.mdx-publisher-cache/mermaid/`
- Key: MD5 hash of Mermaid code
- Format: `{hash}.svg` or `{hash}.png`
- TTL: No expiration (manual cleanup)

**Benefits**:
- Avoid re-rendering unchanged diagrams
- Faster batch publishing
- Reduced CPU usage

### Concurrency Control

**API Rate Limiting**:
```typescript
import pLimit from 'p-limit';

const limit = pLimit(3); // Max 3 concurrent API requests

const results = await Promise.all(
  items.map(item => limit(() => publishItem(item)))
);
```

**Puppeteer Pool** (Future):
- Reuse browser instances for Mermaid rendering
- Reduces startup overhead

## Security Considerations

1. **API Key Storage**:
   - Never commit API keys to git
   - Use environment variables
   - Mask secrets in logs and error messages

2. **Input Validation**:
   - Validate all frontmatter with Zod
   - Sanitize file paths to prevent traversal
   - Validate image file types and sizes

3. **Dependency Security**:
   - Regular `npm audit` checks
   - Pin major versions in package.json
   - Review security advisories

4. **Rate Limiting**:
   - Respect platform rate limits
   - Implement exponential backoff
   - Clear error messages when limits hit

## Testing Strategy

### Unit Tests (80%+ coverage)
- Parser: Valid/invalid MDX, frontmatter edge cases
- Renderer: Mermaid extraction, markdown conversion
- Platforms: API formatting, error handling (with mocks)

### Integration Tests
- End-to-end publish flow
- Batch publishing scenarios
- Update detection logic

### Test Fixtures
- `tests/fixtures/valid/` - Valid MDX files
- `tests/fixtures/invalid/` - Edge cases and errors
- `tests/fixtures/mermaid/` - Mermaid diagrams
- `tests/fixtures/images/` - Test images

## Future Enhancements

### Phase 2 Features
1. **Plugin System**: Support custom platforms via plugins
2. **Content Transformers**: Pre/post-processing hooks
3. **CI/CD Integration**: GitHub Actions workflow templates
4. **Analytics Integration**: Track post performance
5. **SEO Optimization**: Automatic meta tags, sitemaps

### Scalability
1. **Worker Threads**: Parallel Mermaid rendering
2. **Incremental Publishing**: Only publish changed files
3. **CDN Integration**: Upload images to CDN
4. **Webhook Support**: Trigger publishing on git push

## Appendix

### Glossary

- **MDX**: Markdown with JSX - allows React components in markdown
- **Frontmatter**: YAML metadata at the top of MDX files
- **Mermaid**: Declarative diagram syntax (flowcharts, sequences, etc.)
- **Platform Adapter**: Module that handles publishing to a specific platform
- **Update Detection**: Logic to determine if a post already exists on a platform

### References

- [MDX Documentation](https://mdxjs.com/)
- [gray-matter](https://github.com/jonschlinkert/gray-matter)
- [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli)
- [Dev.to API](https://developers.forem.com/api)
- [Hashnode API](https://apidocs.hashnode.com/)
- [GitHub REST API](https://docs.github.com/en/rest)
