# AI Agent Development Guide

> Guidelines for AI agents (Claude, GPT, etc.) working on this codebase

## Quick Links

- [Claude-Specific Guide](CLAUDE.md) - Instructions specific to Claude Code/Claude Engineer
- [System Design](documents/design.md) - Complete system architecture
- [Architecture Decisions](documents/architecture.md) - ADRs and technical decisions
- [API Documentation](documents/api.md) - Platform API reference
- [Implementation Plan](/Users/tackle/.claude/plans/jazzy-exploring-zebra.md) - Phase-by-phase roadmap

## Project Overview

**MDX Blog Publisher** is a CLI tool for publishing MDX blogs to multiple platforms (GitHub Pages, dev.to, Hashnode).

### Current Status
- ✅ **Phase 0**: Documentation & Setup (COMPLETED)
- 🔄 **Phase 1**: Foundation - Parser, Config, CLI (IN PROGRESS)
- ⏳ **Phase 2**: Rendering Pipeline
- ⏳ **Phase 3**: GitHub Pages Platform
- ⏳ **Phase 4**: dev.to & Hashnode Platforms
- ⏳ **Phase 4.5**: Batch Publishing & Multi-Platform
- ⏳ **Phase 5**: Polish & DX

## Core Principles

When working on this codebase, always follow these principles:

### 1. **Test-Driven Development**
- **ALWAYS write tests first** before implementing features
- Maintain **80%+ test coverage** for all modules
- Use Vitest for all testing
- Mock external dependencies (APIs, filesystem, Puppeteer)

**Example**:
```typescript
// CORRECT: Write test first
describe('MDXParser', () => {
  it('should parse valid MDX with frontmatter', async () => {
    const mdx = `---\ntitle: "Test"\n---\n# Content`;
    const result = await parser.parse(mdx);
    expect(result.frontmatter.title).toBe('Test');
  });
});

// Then implement
class MDXParser {
  async parse(mdx: string): Promise<ParsedContent> {
    // Implementation
  }
}
```

### 2. **Layered Architecture**
Respect the separation of concerns:

```
CLI Layer (src/cli/)
    ↓ delegates to
Core Layer (src/core/)
    ↓ uses
Platform Layer (src/platforms/)
```

- **CLI**: Only handles user interaction (commands, flags, output)
- **Core**: Platform-agnostic business logic
- **Platform**: Platform-specific API integration

**Bad Example**:
```typescript
// DON'T: CLI directly calling platform APIs
async function publishCommand(files: string[]) {
  const octokit = new Octokit(); // ❌ Platform logic in CLI
  await octokit.repos.createOrUpdateFileContents(...);
}
```

**Good Example**:
```typescript
// DO: CLI delegates to core, core uses platform
async function publishCommand(files: string[]) {
  const publisher = new BatchPublisher(platforms, config);
  const results = await publisher.publish(files); // ✅ Proper delegation
  displaySummary(results);
}
```

### 3. **Type Safety with Zod**
- **ALWAYS validate external data** with Zod schemas
- Use Zod's type inference: `type T = z.infer<typeof Schema>`
- Provide clear error messages for validation failures

**Example**:
```typescript
import { z } from 'zod';

// Define schema
const FrontmatterSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  tags: z.array(z.string()).min(1, 'At least one tag required')
});

// Infer type
type Frontmatter = z.infer<typeof FrontmatterSchema>;

// Validate
const result = FrontmatterSchema.safeParse(data);
if (!result.success) {
  throw new Error(result.error.format());
}
```

### 4. **Security First**
- **NEVER hardcode secrets** in code or config files
- Use environment variables: `process.env.GITHUB_TOKEN`
- Validate all file paths to prevent traversal attacks
- Mask secrets in logs and error messages

**Example**:
```typescript
// CORRECT: Mask secrets in logs
function maskSecret(secret: string): string {
  if (!secret || secret.length < 8) return '****';
  return secret.slice(0, 4) + '****' + secret.slice(-4);
}

console.log(`Using token: ${maskSecret(process.env.GITHUB_TOKEN)}`);
// Output: Using token: ghp_****c3d4
```

### 5. **Error Handling**
- Use specific error types (ValidationError, APIError, etc.)
- Collect errors in batch operations (don't fail fast)
- Implement retry with exponential backoff for network errors
- Provide clear, actionable error messages

**Example**:
```typescript
// Define custom errors
class ValidationError extends Error {
  constructor(message: string, public field: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Batch error collection
const errors: PublishError[] = [];

for (const file of files) {
  try {
    await publish(file);
  } catch (error) {
    errors.push({ file, error });
    // Continue with next file
  }
}

// Report all errors at the end
if (errors.length > 0) {
  console.error('\nPublishing errors:');
  errors.forEach(e => console.error(`  ${e.file}: ${e.error.message}`));
}
```

## Development Workflow

### Step 1: Read the Documentation
Before implementing any feature:
1. Read [System Design](documents/design.md) for architecture
2. Check [Architecture Decisions](documents/architecture.md) for ADRs
3. Review [API Documentation](documents/api.md) for platform details
4. Check [Implementation Plan](/Users/tackle/.claude/plans/jazzy-exploring-zebra.md) for phase context

### Step 2: Write Tests First
```bash
# Create test file
touch tests/unit/parser/MDXParser.test.ts

# Write tests
describe('MDXParser', () => {
  it('should handle edge case X', () => { ... });
});

# Run tests (should fail)
npm run test:watch
```

### Step 3: Implement Feature
```typescript
// Implement in src/
export class MDXParser {
  // Implementation
}
```

### Step 4: Verify Tests Pass
```bash
npm test                  # All tests
npm run test:coverage     # Check coverage
```

### Step 5: Lint & Format
```bash
npm run lint:fix          # Fix linting
npm run format            # Format code
```

### Step 6: Update Documentation
If the feature changes behavior:
- Update README.md
- Update relevant docs in documents/
- Add JSDoc comments to public APIs

## File Organization

### Where to Put New Code

| Type | Location | Example |
|------|----------|---------|
| CLI commands | `src/cli/commands/` | `publish.ts`, `config.ts` |
| CLI utilities | `src/cli/utils/` | `logger.ts`, `prompt.ts` |
| Parsers | `src/core/parser/` | `MDXParser.ts` |
| Renderers | `src/core/renderer/` | `MermaidRenderer.ts` |
| Publishers | `src/core/publisher/` | `BatchPublisher.ts` |
| Platform adapters | `src/platforms/{name}/` | `devto/DevToPublisher.ts` |
| Config | `src/config/` | `ConfigManager.ts` |
| Types | `src/types/` | `frontmatter.ts` |
| Unit tests | `tests/unit/{module}/` | `tests/unit/parser/` |
| Integration tests | `tests/integration/` | `github-pages-publish.test.ts` |
| Test fixtures | `tests/fixtures/` | `valid/simple.mdx` |

### Naming Conventions

- **Classes**: PascalCase (`MDXParser`, `DevToPublisher`)
- **Functions**: camelCase (`parseFile`, `validateConfig`)
- **Constants**: UPPER_SNAKE_CASE (`MAX_RETRIES`, `DEFAULT_CACHE_DIR`)
- **Types/Interfaces**: PascalCase with `I` prefix for interfaces (`IPlatform`, `ParsedContent`)
- **Files**: Match main export (`MDXParser.ts` exports `MDXParser`)

## Testing Guidelines

### Unit Test Structure
```typescript
import { describe, it, expect, vi } from 'vitest';

describe('ModuleName', () => {
  // Group related tests
  describe('methodName', () => {
    it('should handle valid input', () => {
      // Arrange
      const input = createValidInput();

      // Act
      const result = method(input);

      // Assert
      expect(result).toBe(expected);
    });

    it('should reject invalid input', () => {
      const input = createInvalidInput();
      expect(() => method(input)).toThrow('Expected error message');
    });
  });
});
```

### Mock External Dependencies
```typescript
// Mock filesystem
vi.mock('fs-extra', () => ({
  readFile: vi.fn().mockResolvedValue('mock content'),
  writeFile: vi.fn().mockResolvedValue(undefined)
}));

// Mock API calls
vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;
mockedAxios.post.mockResolvedValue({ data: { id: 123 } });
```

### Test Coverage Requirements
- **Lines**: 80%+
- **Functions**: 80%+
- **Branches**: 75%+
- **Statements**: 80%+

Check coverage:
```bash
npm run test:coverage
```

## Common Patterns

### 1. Platform Adapter Implementation
```typescript
// src/platforms/newplatform/NewPlatformPublisher.ts
import { IPlatform, PlatformConfig, ProcessedContent } from '@/types';

export class NewPlatformPublisher implements IPlatform {
  name = 'newplatform';

  async validate(config: PlatformConfig): Promise<ValidationResult> {
    // Validate config (API key exists, etc.)
  }

  async checkExists(slug: string, config: PlatformConfig): Promise<boolean> {
    // Check if post already exists
  }

  async publish(content: ProcessedContent, config: PlatformConfig): Promise<PublishResult> {
    // Publish new post
  }

  async update(id: string, content: ProcessedContent, config: PlatformConfig): Promise<PublishResult> {
    // Update existing post
  }
}
```

### 2. CLI Command Pattern
```typescript
// src/cli/commands/mycommand.ts
import { Command } from 'commander';

export function myCommand(program: Command) {
  program
    .command('mycommand')
    .description('Description of command')
    .argument('<arg>', 'Argument description')
    .option('-f, --flag', 'Flag description')
    .action(async (arg, options) => {
      try {
        // Delegate to core logic
        const result = await coreFunction(arg, options);

        // Display results
        console.log(result);
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
      }
    });
}
```

### 3. Zod Validation Pattern
```typescript
// src/types/myschema.ts
import { z } from 'zod';

export const MySchema = z.object({
  field1: z.string().min(1, 'Field1 is required'),
  field2: z.number().positive('Field2 must be positive'),
  field3: z.enum(['option1', 'option2']).optional()
});

export type MyType = z.infer<typeof MySchema>;

// Usage
export function validateMyData(data: unknown): MyType {
  const result = MySchema.safeParse(data);

  if (!result.success) {
    const errors = result.error.format();
    throw new ValidationError('Validation failed', errors);
  }

  return result.data;
}
```

## Anti-Patterns to Avoid

### ❌ DON'T: Mix concerns
```typescript
// BAD: CLI command directly calling platform API
async function publishCommand() {
  const octokit = new Octokit();
  await octokit.repos.createOrUpdateFileContents(...);
}
```

### ❌ DON'T: Hardcode secrets
```typescript
// BAD: Hardcoded API key
const API_KEY = 'ghp_abc123'; // ❌ NEVER DO THIS
```

### ❌ DON'T: Skip validation
```typescript
// BAD: Assuming data is valid
function processData(data: any) {
  return data.field.toLowerCase(); // ❌ What if field is undefined?
}
```

### ❌ DON'T: Fail fast in batch operations
```typescript
// BAD: Stop on first error
for (const file of files) {
  await publish(file); // ❌ Throws on error, stops batch
}
```

### ❌ DON'T: Ignore test coverage
```typescript
// BAD: No tests for critical path
export async function publishPost(data: unknown) {
  // Complex logic, no tests ❌
}
```

## Debugging Tips

### Enable Verbose Logging
```bash
# Run with verbose flag (when implemented)
mdx-publisher publish ./blog --verbose

# Run tests with debug output
DEBUG=* npm test
```

### Check Test Coverage
```bash
# Generate coverage report
npm run test:coverage

# Open HTML report
open coverage/index.html
```

### Inspect Network Requests
```typescript
// Add axios interceptor for debugging
axios.interceptors.request.use(request => {
  console.log('Request:', request.method, request.url);
  return request;
});
```

### Test Mermaid Rendering Locally
```bash
# Install mermaid-cli globally
npm install -g @mermaid-js/mermaid-cli

# Test rendering
echo "graph TD; A-->B" > test.mmd
mmdc -i test.mmd -o test.svg
```

## Performance Guidelines

### Use Caching
- **Mermaid diagrams**: Cache by MD5 hash
- **API responses**: Cache user articles for batch operations
- **Parsed MDX**: Reuse across platforms

### Limit Concurrency
```typescript
import pLimit from 'p-limit';

const limit = pLimit(3); // Max 3 concurrent requests

const results = await Promise.all(
  files.map(file => limit(() => process(file)))
);
```

### Profile Performance
```typescript
// Add timing logs
const start = Date.now();
const result = await expensiveOperation();
console.log(`Operation took ${Date.now() - start}ms`);
```

## Git Commit Guidelines

### Commit Message Format
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `test`: Adding or updating tests
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `chore`: Maintenance tasks

**Examples**:
```
feat(parser): add support for custom frontmatter fields

Implement extensible frontmatter parsing that allows users to define
custom fields beyond the required ones.

Closes #123
```

```
fix(devto): handle rate limiting with exponential backoff

Add retry logic with exponential backoff when dev.to API returns 429.
Prevents batch publishing failures due to rate limits.
```

## Resources

### Documentation
- [System Design](documents/design.md) - Complete architecture
- [ADRs](documents/architecture.md) - Technical decisions
- [API Docs](documents/api.md) - Platform APIs
- [Implementation Plan](/Users/tackle/.claude/plans/jazzy-exploring-zebra.md) - Roadmap

### External References
- [MDX Documentation](https://mdxjs.com/)
- [Mermaid Syntax](https://mermaid.js.org/intro/)
- [GitHub REST API](https://docs.github.com/en/rest)
- [Dev.to API](https://developers.forem.com/api/v1)
- [Hashnode API](https://apidocs.hashnode.com/)
- [Zod Documentation](https://zod.dev/)
- [Commander.js](https://github.com/tj/commander.js/)
- [Vitest](https://vitest.dev/)

### Tools
- `npm test` - Run tests
- `npm run test:watch` - Watch mode
- `npm run test:coverage` - Coverage report
- `npm run lint` - Lint code
- `npm run format` - Format code
- `npm run build` - Build TypeScript

## Questions?

If you're an AI agent working on this codebase and something is unclear:
1. Check the documentation first (documents/)
2. Look for similar patterns in existing code
3. Follow the principles in this guide
4. When in doubt, prefer:
   - **Type safety** over flexibility
   - **Tests** over speed
   - **Clear errors** over silent failures
   - **Separation of concerns** over convenience

## Last Updated
2026-02-27 - Phase 0 completed, starting Phase 1
