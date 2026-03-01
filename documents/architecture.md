# MDX Blog Publisher - Architecture Decisions

## Overview

This document records the key architectural decisions made during the design of the MDX Blog Publisher. Each decision follows the Architecture Decision Record (ADR) format.

---

## ADR-001: Use TypeScript/Node.js as Primary Runtime

### Status
**Accepted**

### Context
We need to choose a programming language and runtime for the MDX publisher. Options considered:
- TypeScript/Node.js
- Python
- Go
- Rust

### Decision
Use **TypeScript/Node.js** as the primary runtime.

### Rationale

**Pros**:
- **Ecosystem**: Excellent MDX/Markdown libraries (@mdx-js/mdx, gray-matter, unified)
- **Developer Experience**: Strong type safety with TypeScript
- **Async I/O**: Node.js excels at I/O-heavy operations (file reading, API calls)
- **CLI Tools**: Mature CLI libraries (Commander.js, Inquirer, Ora)
- **Community**: Large ecosystem, easy to find contributors

**Cons**:
- **Performance**: Slower than Go/Rust for CPU-bound tasks (Mermaid rendering)
- **Binary Size**: Cannot compile to single binary easily

**Alternatives Considered**:
- **Python**: Good for APIs, but weaker MDX ecosystem
- **Go**: Fast and single binary, but immature MDX tooling
- **Rust**: Best performance, but steep learning curve and small MDX ecosystem

### Consequences
- Fast development velocity due to rich ecosystem
- Need to handle Mermaid rendering performance (use caching strategy)
- Easier onboarding for contributors familiar with JS/TS

---

## ADR-002: Use Factory Pattern for Platform Adapters

### Status
**Accepted**

### Context
We need to support multiple publishing platforms (GitHub Pages, dev.to, Hashnode) with potential for more in the future. How should we structure the platform-specific code?

### Decision
Implement a **Factory Pattern** with a common `IPlatform` interface.

### Rationale

**Design**:
```typescript
interface IPlatform {
  name: string;
  validate(config: PlatformConfig): Promise<ValidationResult>;
  checkExists(slug: string, config: PlatformConfig): Promise<boolean>;
  publish(content: ProcessedContent, config: PlatformConfig): Promise<PublishResult>;
  update(id: string, content: ProcessedContent, config: PlatformConfig): Promise<PublishResult>;
}

class PublisherFactory {
  private platforms: Map<string, IPlatform>;

  register(name: string, platform: IPlatform): void;
  get(name: string): IPlatform;
  listAvailable(): string[];
}
```

**Benefits**:
- **Open/Closed Principle**: Easy to add new platforms without modifying core code
- **Testability**: Each platform can be tested in isolation
- **Separation of Concerns**: Platform-specific logic is encapsulated
- **Plugin Support (Future)**: Can load external platform plugins dynamically

**Alternatives Considered**:
- **If/Else Chains**: Simple but doesn't scale, violates Open/Closed
- **Strategy Pattern**: Similar to Factory, but Factory better suits registration model

### Consequences
- Clear contract for platform implementations
- Easy to add new platforms (LinkedIn, Substack, etc.)
- Consistent error handling across platforms

---

## ADR-003: Use Mermaid CLI for Diagram Rendering

### Status
**Accepted**

### Context
Need to convert Mermaid diagrams to images (PNG/SVG) for platforms that don't support interactive Mermaid. Options:
- @mermaid-js/mermaid-cli (official CLI)
- mermaid2img (community package)
- mermaid.js directly in Node.js
- External service (e.g., Mermaid Live Editor API)

### Decision
Use **@mermaid-js/mermaid-cli** for diagram rendering.

### Rationale

**Pros**:
- **Official Package**: Maintained by Mermaid team
- **High Quality**: Uses Puppeteer (headless Chrome) for accurate rendering
- **Format Support**: SVG, PNG, PDF output
- **Styling**: Preserves custom styling and themes

**Cons**:
- **Puppeteer Dependency**: Large dependency (~300MB)
- **Performance**: Slow for large batches (mitigated by caching)

**Alternatives Considered**:
- **mermaid2img**: Less maintained, fewer features
- **Direct mermaid.js**: Requires complex DOM simulation
- **External API**: Network dependency, rate limits, latency

**Mitigation Strategies**:
- **Caching**: MD5 hash-based cache for rendered diagrams
- **Lazy Install**: Make Puppeteer optional if not using Mermaid

### Consequences
- Reliable, high-quality diagram rendering
- Large dependency size (~300MB for Puppeteer)
- Need caching strategy to avoid re-rendering

---

## ADR-004: Use MD5 Hash-Based Caching for Mermaid Diagrams

### Status
**Accepted**

### Context
Rendering Mermaid diagrams via Puppeteer is slow (2-5 seconds per diagram). Need caching strategy to avoid re-rendering unchanged diagrams.

### Decision
Implement **MD5 hash-based caching** with filesystem storage.

### Rationale

**Design**:
```typescript
class MermaidRenderer {
  private cacheDir = './.mdx-publisher-cache/mermaid/';

  async renderToImage(chart: string, format: 'svg' | 'png'): Promise<Buffer> {
    // 1. Generate hash
    const hash = crypto.createHash('md5').update(chart).digest('hex');
    const cacheFile = path.join(this.cacheDir, `${hash}.${format}`);

    // 2. Check cache
    if (await fs.pathExists(cacheFile)) {
      return fs.readFile(cacheFile);
    }

    // 3. Render diagram
    const output = await this.renderWithMermaidCLI(chart, format);

    // 4. Cache result
    await fs.writeFile(cacheFile, output);

    return output;
  }
}
```

**Benefits**:
- **Fast Lookups**: O(1) cache lookup by hash
- **Automatic Invalidation**: Changed diagrams get new hash
- **Persistence**: Cache survives across runs
- **Space Efficient**: Only stores unique diagrams

**Alternatives Considered**:
- **No Caching**: Too slow for batch operations
- **Timestamp-Based**: Doesn't detect identical diagrams in different files
- **LRU Cache (Memory)**: Doesn't persist across runs
- **Database (SQLite)**: Overkill, adds complexity

### Consequences
- Fast batch publishing (10x faster for unchanged diagrams)
- Need manual cache cleanup (no TTL/expiration)
- `.mdx-publisher-cache/` should be git-ignored

---

## ADR-005: Use Commander.js for CLI Framework

### Status
**Accepted**

### Context
Need a CLI framework to parse commands, flags, and arguments. Options:
- Commander.js
- Yargs
- oclif
- Custom argument parsing

### Decision
Use **Commander.js** for CLI framework.

### Rationale

**Pros**:
- **Simplicity**: Clean, declarative API
- **Feature Complete**: Subcommands, flags, help generation
- **TypeScript Support**: Excellent type definitions
- **Lightweight**: ~20KB, no heavy dependencies
- **Industry Standard**: Used by Vue CLI, Create React App

**Cons**:
- **Less Opinionated**: Doesn't enforce structure like oclif

**Example**:
```typescript
import { Command } from 'commander';

const program = new Command();

program
  .name('mdx-publisher')
  .description('Publish MDX blogs to multiple platforms')
  .version('0.1.0');

program
  .command('publish')
  .description('Publish MDX files to platforms')
  .argument('<files...>', 'MDX files or directories to publish')
  .option('-p, --platform <names...>', 'Target platform(s)')
  .option('--force', 'Skip confirmation prompts')
  .option('--dry-run', 'Preview without publishing')
  .action(publishCommand);

program.parse();
```

**Alternatives Considered**:
- **Yargs**: More complex API, heavier
- **oclif**: Over-engineered for our needs, plugin-heavy
- **Custom**: Too much boilerplate, reinventing wheel

### Consequences
- Clean, maintainable CLI code
- Easy to add new commands
- Automatic help generation

---

## ADR-006: Use Zod for Schema Validation

### Status
**Accepted**

### Context
Need to validate MDX frontmatter and configuration files. Options:
- Zod
- Joi
- Yup
- JSON Schema
- Manual validation

### Decision
Use **Zod** for all schema validation.

### Rationale

**Pros**:
- **TypeScript-First**: Infers types from schemas
- **Composable**: Easy to build complex schemas
- **Error Messages**: Clear, user-friendly validation errors
- **Zero Dependencies**: Lightweight (~25KB)
- **Modern**: Active development, growing ecosystem

**Example**:
```typescript
import { z } from 'zod';

const FrontmatterSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)'),
  author: z.string(),
  tags: z.array(z.string()).min(1, 'At least one tag required'),
  coverImage: z.string().optional(),
  published: z.boolean().default(false),
  relatedPosts: z.array(z.string()).default([])
});

type Frontmatter = z.infer<typeof FrontmatterSchema>;

// Validate
const result = FrontmatterSchema.safeParse(data);
if (!result.success) {
  console.error(result.error.format());
}
```

**Benefits**:
- **Type Safety**: Frontmatter type automatically inferred
- **Runtime Validation**: Catches errors at parse time
- **Clear Errors**: User-friendly error messages
- **Extensibility**: Easy to add custom validators

**Alternatives Considered**:
- **Joi**: Requires separate TypeScript types
- **Yup**: Similar to Joi, less TypeScript-focused
- **JSON Schema**: Verbose, requires code generation
- **Manual**: Error-prone, lots of boilerplate

### Consequences
- Strong type safety for frontmatter and config
- Clear validation errors for users
- Schemas serve as documentation

---

## ADR-007: Separate Core Logic from Platform Adapters

### Status
**Accepted**

### Context
How should we organize the codebase to maximize modularity and testability?

### Decision
Implement a **layered architecture** with clear separation of concerns.

### Rationale

**Architecture**:
```
src/
├── cli/              # CLI layer (user interface)
├── core/             # Core logic (platform-agnostic)
│   ├── parser/       # MDX parsing
│   ├── renderer/     # Content transformation
│   └── publisher/    # Publishing orchestration
├── platforms/        # Platform adapters (specific APIs)
│   ├── base/
│   ├── github-pages/
│   ├── devto/
│   └── hashnode/
├── config/           # Configuration management
└── types/            # Shared TypeScript types
```

**Principles**:
1. **CLI Layer**: Only handles user interaction, delegates to core
2. **Core Layer**: Platform-agnostic business logic
3. **Platform Layer**: Platform-specific API integration
4. **Config Layer**: Configuration loading and validation

**Benefits**:
- **Testability**: Each layer can be tested independently
- **Reusability**: Core logic can be used in web UI, API, etc.
- **Maintainability**: Changes to one layer don't affect others
- **Extensibility**: Easy to add new platforms or commands

**Example**:
```typescript
// CLI Layer (src/cli/commands/publish.ts)
async function publishCommand(files: string[], options: PublishOptions) {
  const config = await loadConfig(options.config);
  const platforms = parsePlatforms(options.platform);

  // Delegate to core
  const publisher = new BatchPublisher(platforms, config);
  const results = await publisher.publish(files, options);

  // Display results
  displaySummary(results);
}

// Core Layer (src/core/publisher/BatchPublisher.ts)
class BatchPublisher {
  async publish(files: string[], options: PublishOptions): Promise<PublishResult[]> {
    const contents = await Promise.all(
      files.map(file => this.parser.parse(file))
    );

    const rendered = await Promise.all(
      contents.map(content => this.renderer.render(content))
    );

    const results = await Promise.all(
      rendered.flatMap(content =>
        this.platforms.map(platform => platform.publish(content))
      )
    );

    return results;
  }
}

// Platform Layer (src/platforms/devto/DevToPublisher.ts)
class DevToPublisher implements IPlatform {
  async publish(content: ProcessedContent): Promise<PublishResult> {
    // dev.to-specific logic
    const article = this.formatArticle(content);
    const response = await this.api.post('/articles', article);
    return { success: true, url: response.data.url };
  }
}
```

### Consequences
- Clear module boundaries
- Easy to test each layer in isolation
- Can reuse core logic in different interfaces (CLI, web, API)

---

## ADR-008: Use Inquirer.js for Interactive Prompts

### Status
**Accepted**

### Context
Need interactive prompts for update detection (Update? Skip? Update all?). Options:
- Inquirer.js
- Prompts
- Enquirer
- Custom stdin/stdout handling

### Decision
Use **Inquirer.js** for all interactive prompts.

### Rationale

**Pros**:
- **Feature Rich**: Lists, confirmations, input, checkboxes
- **User-Friendly**: Arrow key navigation, validation
- **TypeScript Support**: Good type definitions
- **Battle-Tested**: Used by Angular CLI, Create React App

**Example**:
```typescript
import inquirer from 'inquirer';

const answer = await inquirer.prompt([
  {
    type: 'list',
    name: 'action',
    message: `Post "${title}" already exists on ${platform}. What to do?`,
    choices: [
      { name: 'Update', value: 'update' },
      { name: 'Skip', value: 'skip' },
      { name: 'Update all remaining', value: 'update_all' },
      { name: 'Quit', value: 'quit' }
    ],
    default: 'update'
  }
]);

switch (answer.action) {
  case 'update': await platform.update(id, content); break;
  case 'skip': continue;
  case 'update_all': updateAll = true; break;
  case 'quit': process.exit(0);
}
```

**Alternatives Considered**:
- **Prompts**: Lighter but fewer features
- **Enquirer**: Similar to Inquirer, less popular
- **Custom**: Too much work for basic prompts

### Consequences
- Rich, user-friendly CLI interactions
- Easy to add complex prompt flows
- Consistent UX across all prompts

---

## ADR-009: Use p-limit for Concurrency Control

### Status
**Accepted**

### Context
Need to limit concurrent API requests to avoid:
- Rate limiting from platforms
- Overwhelming user's network
- High memory usage with large batches

Options:
- p-limit
- p-queue
- Custom Promise.all batching
- Async.js

### Decision
Use **p-limit** for concurrency control.

### Rationale

**Pros**:
- **Simple API**: Just wrap promises with `limit()`
- **Lightweight**: ~1KB, no dependencies
- **TypeScript Support**: Excellent type definitions
- **Reliable**: Well-tested, 500M+ downloads/year

**Example**:
```typescript
import pLimit from 'p-limit';

const limit = pLimit(3); // Max 3 concurrent requests

const results = await Promise.all(
  files.map(file =>
    limit(async () => {
      const content = await parseFile(file);
      const rendered = await renderContent(content);
      return await publishToAPI(rendered);
    })
  )
);
```

**Benefits**:
- Prevents rate limiting (respects platform limits)
- Reduces memory usage (only N files in memory at once)
- Simple to understand and maintain

**Alternatives Considered**:
- **p-queue**: More features but heavier, priority queues unnecessary
- **Custom batching**: Error-prone, reinventing wheel
- **Async.js**: Old-school, callback-based

### Consequences
- Safe concurrent publishing without rate limit issues
- Predictable memory usage
- Easy to adjust concurrency limits per platform

---

## ADR-010: Store Secrets in Environment Variables, Not Config Files

### Status
**Accepted**

### Context
Need to store API keys for GitHub, dev.to, Hashnode. Security is critical. Options:
- Hardcode in config file
- Environment variables
- Secret management service (HashiCorp Vault, AWS Secrets Manager)
- OS keychain (macOS Keychain, Windows Credential Manager)

### Decision
Use **environment variables** with `${VAR_NAME}` syntax in config files.

### Rationale

**Design**:
```json
// .mdx-publisher.config.json
{
  "platforms": {
    "github-pages": {
      "token": "${GITHUB_TOKEN}"
    }
  }
}
```

```bash
# .env (git-ignored)
GITHUB_TOKEN=ghp_actual_token
DEV_TO_API_KEY=actual_key
```

```typescript
// Configuration resolution
class ConfigManager {
  resolveEnvVars(config: any): any {
    const json = JSON.stringify(config);
    const resolved = json.replace(/\$\{(\w+)\}/g, (_, key) => {
      const value = process.env[key];
      if (!value) {
        throw new Error(`Environment variable ${key} is not set`);
      }
      return value;
    });
    return JSON.parse(resolved);
  }
}
```

**Benefits**:
- **Security**: Secrets not committed to git
- **12-Factor App**: Follows industry best practices
- **CI/CD Friendly**: Easy to inject secrets in pipelines
- **Cross-Platform**: Works on all operating systems

**Alternatives Considered**:
- **Hardcode in config**: SECURITY RISK, never do this
- **Secret service**: Overkill for CLI tool, adds complexity
- **OS Keychain**: Platform-specific, harder to use in CI/CD

**Additional Security**:
- Mask secrets in logs:
  ```typescript
  function maskSecret(secret: string): string {
    return secret.slice(0, 4) + '****' + secret.slice(-4);
  }
  ```
- Validate secret presence before batch operations:
  ```typescript
  if (!config.platforms.devto.apiKey) {
    throw new Error('DEV_TO_API_KEY environment variable is required');
  }
  ```

### Consequences
- Secure by default
- Works seamlessly in CI/CD
- Users must manage `.env` file (documented in README)

---

## Summary of Key Decisions

| ADR | Decision | Rationale |
|-----|----------|-----------|
| ADR-001 | TypeScript/Node.js | Rich MDX ecosystem, strong type safety |
| ADR-002 | Factory Pattern | Easy to extend with new platforms |
| ADR-003 | Mermaid CLI | Official package, high-quality rendering |
| ADR-004 | MD5 Hash Caching | 10x faster batch publishing |
| ADR-005 | Commander.js | Simple, feature-complete CLI framework |
| ADR-006 | Zod | TypeScript-first validation, infers types |
| ADR-007 | Layered Architecture | Clear separation of concerns, testability |
| ADR-008 | Inquirer.js | Rich interactive prompts |
| ADR-009 | p-limit | Simple concurrency control, prevents rate limiting |
| ADR-010 | Environment Variables | Secure secret management, CI/CD friendly |

---

## Future Decisions to Make

1. **Plugin System**: How to load and validate external platform plugins
2. **Incremental Publishing**: How to detect changed files since last publish
3. **CDN Integration**: Which CDN to use for image uploads (Cloudinary, ImageKit, etc.)
4. **Webhook Support**: How to trigger publishing from git hooks
5. **Analytics Integration**: How to track post performance across platforms
