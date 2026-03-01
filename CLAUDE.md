# Claude Code Development Guide

> Specific guidelines for Claude Code / Claude Engineer working on this project

## Quick Start for Claude

**First Time Context Load**:
1. Read [AGENTS.md](AGENTS.md) - General AI agent guidelines
2. Read [System Design](documents/design.md) - Architecture overview
3. Check current phase in [Implementation Plan](/Users/tackle/.claude/plans/jazzy-exploring-zebra.md)
4. Review active todos (if any)

**Current Project State**:
- ✅ Phase 0: Documentation & Setup (COMPLETED)
- 🔄 Phase 1: Foundation (IN PROGRESS)
- Location: `/Users/tackle/Projects/thousand-miles/mdx-publisher`

## Claude-Specific Workflow

### When Starting a New Session

```typescript
// 1. Check project status
Read: README.md (current phase section)
Read: /Users/tackle/.claude/plans/jazzy-exploring-zebra.md (implementation plan)

// 2. Understand context
Grep: "Phase 1" in README.md to see current phase
Read: AGENTS.md to understand principles

// 3. Check todos
// Look for existing TodoWrite entries

// 4. Begin work
// Follow phase tasks from implementation plan
```

### Task Execution Pattern

When the user asks you to implement a feature:

```
1. ✅ Create TodoWrite with subtasks
2. ✅ Read relevant documentation (design.md, architecture.md)
3. ✅ Write tests FIRST (test-driven development)
4. ✅ Implement feature
5. ✅ Run tests to verify
6. ✅ Update documentation if needed
7. ✅ Mark todos as completed
```

**Example**:
```
User: "Implement the MDX parser"

You should:
1. TodoWrite: Create todos for parser implementation
2. Read: documents/design.md (Parser Layer section)
3. Read: documents/architecture.md (ADR-006 Zod validation)
4. Write: tests/unit/parser/MDXParser.test.ts (FIRST!)
5. Write: src/core/parser/MDXParser.ts
6. Bash: npm test
7. TodoWrite: Mark parser todo as completed
```

### File Reading Strategy

**Always read before editing**:
```typescript
// CORRECT workflow
Read: src/core/parser/MDXParser.ts
// (Review existing code, understand structure)
Edit: src/core/parser/MDXParser.ts
// (Make changes based on context)

// WRONG workflow
Edit: src/core/parser/MDXParser.ts
// ❌ Editing without reading can cause conflicts
```

**Read documentation before implementing**:
```typescript
// Before implementing new platform
Read: documents/design.md      // (Platform Layer section)
Read: documents/architecture.md // (ADR-002 Factory Pattern)
Read: documents/api.md         // (Platform API details)

// Then implement
Write: src/platforms/newplatform/NewPlatformPublisher.ts
```

### Testing Workflow

**ALWAYS write tests before implementation**:

```typescript
// Step 1: Write test file
Write: tests/unit/parser/MDXParser.test.ts

// Step 2: Run tests (should fail)
Bash: npm run test:watch

// Step 3: Implement feature
Write: src/core/parser/MDXParser.ts

// Step 4: Verify tests pass
Bash: npm test

// Step 5: Check coverage
Bash: npm run test:coverage
```

**Test template**:
```typescript
import { describe, it, expect, beforeEach } from 'vitest';

describe('ModuleName', () => {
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
      expect(() => method(invalidInput)).toThrow('Expected error');
    });
  });
});
```

### TodoWrite Best Practices

**Create todos at phase start**:
```typescript
// When starting Phase 1
TodoWrite: [
  { content: "Create Zod frontmatter schema", status: "pending", activeForm: "Creating frontmatter schema" },
  { content: "Implement MDX parser with gray-matter", status: "pending", activeForm: "Implementing MDX parser" },
  { content: "Write parser unit tests", status: "pending", activeForm: "Writing parser tests" },
  { content: "Create config manager", status: "pending", activeForm: "Creating config manager" },
  { content: "Write config unit tests", status: "pending", activeForm: "Writing config tests" }
]
```

**Update todos immediately**:
```typescript
// When starting a task
TodoWrite: [
  { content: "Create Zod frontmatter schema", status: "in_progress", activeForm: "Creating frontmatter schema" },
  { content: "Implement MDX parser with gray-matter", status: "pending", activeForm: "Implementing MDX parser" },
  ...
]

// When completing a task
TodoWrite: [
  { content: "Create Zod frontmatter schema", status: "completed", activeForm: "Creating frontmatter schema" },
  { content: "Implement MDX parser with gray-matter", status: "in_progress", activeForm: "Implementing MDX parser" },
  ...
]
```

**Keep only ONE task "in_progress" at a time**.

### Bash Command Best Practices

**Test commands**:
```bash
# Run all tests
npm test

# Run specific test file
npx vitest tests/unit/parser/MDXParser.test.ts

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

**Lint and format**:
```bash
# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Check without fixing
npm run lint
npm run format:check
```

**Build**:
```bash
# Compile TypeScript
npm run build

# Run in dev mode
npm run dev
```

### File Creation Order

When implementing a new module, create files in this order:

```
1. Test file first (TDD!)
   tests/unit/module/ModuleName.test.ts

2. Type definitions
   src/types/modulename.ts

3. Implementation
   src/module/ModuleName.ts

4. Export in index
   src/module/index.ts
```

**Example for MDX Parser**:
```typescript
// Order of file creation:
1. Write: tests/unit/parser/MDXParser.test.ts       // Tests first!
2. Write: src/types/frontmatter.ts                   // Type definitions
3. Write: src/core/parser/FrontmatterSchema.ts      // Zod schema
4. Write: src/core/parser/MDXParser.ts              // Implementation
5. Write: src/core/parser/index.ts                  // Exports
6. Bash: npm test                                   // Verify tests pass
```

## Common Claude Patterns for This Project

### Pattern 1: Implementing a Platform Adapter

```typescript
// 1. Read API documentation
Read: documents/api.md (section for the platform)

// 2. Write tests
Write: tests/unit/platforms/PlatformPublisher.test.ts
`
import { describe, it, expect, vi } from 'vitest';
import axios from 'axios';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('PlatformPublisher', () => {
  it('should publish new post', async () => {
    mockedAxios.post.mockResolvedValue({ data: { id: 123, url: 'https://...' } });
    // ... test implementation
  });
});
`

// 3. Implement platform
Write: src/platforms/platform/PlatformPublisher.ts
`
import { IPlatform } from '@/types';

export class PlatformPublisher implements IPlatform {
  // ... implementation following IPlatform interface
}
`

// 4. Register in factory
Edit: src/core/publisher/PublisherFactory.ts
// Add platform to factory

// 5. Run tests
Bash: npm test
```

### Pattern 2: Adding a CLI Command

```typescript
// 1. Write tests
Write: tests/unit/cli/commands/mycommand.test.ts

// 2. Implement command
Write: src/cli/commands/mycommand.ts
`
import { Command } from 'commander';

export function myCommand(program: Command) {
  program
    .command('mycommand')
    .description('Description')
    .action(async (options) => {
      // Delegate to core logic
    });
}
`

// 3. Register in CLI
Edit: src/cli/index.ts
// Import and register command

// 4. Test manually
Bash: npm run dev mycommand --help
```

### Pattern 3: Adding Validation Schema

```typescript
// 1. Write schema tests
Write: tests/unit/types/MySchema.test.ts
`
import { describe, it, expect } from 'vitest';
import { MySchema } from '@/types/myschema';

describe('MySchema', () => {
  it('should validate valid data', () => {
    const result = MySchema.safeParse(validData);
    expect(result.success).toBe(true);
  });

  it('should reject invalid data', () => {
    const result = MySchema.safeParse(invalidData);
    expect(result.success).toBe(false);
    expect(result.error?.format()).toMatchSnapshot();
  });
});
`

// 2. Implement schema
Write: src/types/myschema.ts
`
import { z } from 'zod';

export const MySchema = z.object({
  field1: z.string().min(1, 'Field1 is required'),
  field2: z.number().positive()
});

export type MyType = z.infer<typeof MySchema>;
`

// 3. Run tests
Bash: npm test
```

## Error Recovery

### If Tests Fail

```typescript
// 1. Read test output
Bash: npm test

// 2. Read the failing test
Read: tests/unit/module/FailingTest.test.ts

// 3. Read implementation
Read: src/module/Implementation.ts

// 4. Fix implementation
Edit: src/module/Implementation.ts

// 5. Verify fix
Bash: npm test
```

### If Build Fails

```bash
# Check TypeScript errors
npm run build

# Read the file with errors
Read: src/path/to/file.ts

# Fix type errors
Edit: src/path/to/file.ts

# Verify
npm run build
```

### If Linting Fails

```bash
# Try auto-fix
npm run lint:fix

# If manual fix needed
npm run lint
# Read errors, fix manually
Edit: src/path/to/file.ts
```

## Documentation Updates

### When to Update Docs

Update documentation when:
1. **Adding new platform**: Update documents/api.md
2. **Changing architecture**: Update documents/architecture.md (add ADR)
3. **Adding CLI command**: Update README.md (usage section)
4. **Completing phase**: Update README.md (project status)

### How to Update Docs

```typescript
// 1. Read existing docs
Read: documents/design.md

// 2. Edit with context
Edit: documents/design.md
// Add new section or update existing

// 3. Update README if needed
Edit: README.md
// Update project status, usage examples, etc.
```

## Phase-Specific Guidelines

### Phase 1: Foundation (Current)

**Focus**: Parser, Config, CLI skeleton

**Key files to create**:
```
src/types/frontmatter.ts
src/types/config.ts
src/core/parser/FrontmatterSchema.ts
src/core/parser/MDXParser.ts
src/core/parser/AssetResolver.ts
src/config/ConfigManager.ts
src/cli/index.ts
src/cli/commands/publish.ts

tests/unit/parser/FrontmatterSchema.test.ts
tests/unit/parser/MDXParser.test.ts
tests/unit/config/ConfigManager.test.ts

tests/fixtures/valid/simple.mdx
tests/fixtures/invalid/missing-title.mdx
```

**Test coverage target**: 80%+

**Deliverable**: Can parse and validate MDX files with frontmatter

### Phase 2: Rendering Pipeline

**Focus**: Mermaid rendering, Markdown conversion, Image processing

**Key files to create**:
```
src/core/renderer/MermaidRenderer.ts
src/core/renderer/MarkdownRenderer.ts
src/core/renderer/ImageProcessor.ts

tests/unit/renderer/*.test.ts
tests/fixtures/mermaid/*.mmd
```

### Phase 3+: Platforms

**Focus**: Platform adapters

**Key files per platform**:
```
src/platforms/{platform}/{Platform}Publisher.ts
src/platforms/{platform}/{Platform}API.ts
tests/unit/platforms/{Platform}Publisher.test.ts
```

## Debugging with Claude

### Use Grep for Code Search

```bash
# Find all uses of a function
Grep: "parseFrontmatter" in src/

# Find all implementations of interface
Grep: "implements IPlatform" in src/platforms/

# Find all test files for a module
Glob: tests/unit/parser/**/*.test.ts
```

### Read Related Files

```typescript
// Before editing a module, read related files
Read: src/core/parser/MDXParser.ts
Read: src/types/frontmatter.ts
Read: tests/unit/parser/MDXParser.test.ts

// Now edit with full context
Edit: src/core/parser/MDXParser.ts
```

### Check Test Coverage

```bash
# Generate coverage report
Bash: npm run test:coverage

# Read coverage summary
# Coverage report shows which lines are not covered
```

## Best Practices Summary

1. ✅ **Always read docs before implementing** (design.md, architecture.md, api.md)
2. ✅ **Write tests FIRST** (TDD approach)
3. ✅ **Update todos** as you work
4. ✅ **One task in_progress** at a time
5. ✅ **Read before edit** to avoid conflicts
6. ✅ **Run tests after changes** (npm test)
7. ✅ **Check coverage** (npm run test:coverage)
8. ✅ **Lint and format** (npm run lint:fix && npm run format)
9. ✅ **Update docs** when behavior changes
10. ✅ **Follow layered architecture** (CLI → Core → Platform)

## Quick Reference

### Important Files
- `AGENTS.md` - General AI agent guidelines
- `documents/design.md` - System architecture
- `documents/architecture.md` - ADRs
- `documents/api.md` - Platform APIs
- `README.md` - Project overview
- `/Users/tackle/.claude/plans/jazzy-exploring-zebra.md` - Implementation plan

### Key Commands
```bash
npm test                # Run all tests
npm run test:watch      # Watch mode
npm run test:coverage   # Coverage report
npm run lint:fix        # Fix linting
npm run format          # Format code
npm run build           # Compile TypeScript
```

### File Patterns
- Tests: `tests/unit/{module}/{Name}.test.ts`
- Source: `src/{layer}/{module}/{Name}.ts`
- Types: `src/types/{name}.ts`
- Fixtures: `tests/fixtures/{category}/{name}.mdx`

### Test Template Location
See AGENTS.md "Testing Guidelines" section for test templates.

## Ready to Code!

You're now ready to work on this project. Remember:
1. Read documentation first
2. Write tests first
3. Follow the architecture
4. Update todos
5. Keep coverage above 80%

**Current Phase**: Phase 1 - Foundation
**Next Steps**: See [Implementation Plan](/Users/tackle/.claude/plans/jazzy-exploring-zebra.md) Phase 1 section

Happy coding! 🚀
