import { describe, it, expect, beforeEach } from 'vitest';
import { MarkdownRenderer } from '@/core/renderer/MarkdownRenderer';

describe('MarkdownRenderer', () => {
  let renderer: MarkdownRenderer;

  beforeEach(() => {
    renderer = new MarkdownRenderer();
  });

  describe('convertToMarkdown', () => {
    it('should convert simple MDX to Markdown', () => {
      const mdx = `# Hello World

This is a simple test.`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('# Hello World');
      expect(result).toContain('This is a simple test');
    });

    it('should strip JSX components', () => {
      const mdx = `# Title

<Mermaid chart={\`graph TD\nA --> B\`} />

Some content after.`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).not.toContain('<Mermaid');
      expect(result).not.toContain('chart={');
      expect(result).toContain('# Title');
      expect(result).toContain('Some content after');
    });

    it('should preserve code blocks with syntax highlighting', () => {
      const mdx = `\`\`\`typescript
const hello = 'world';
console.log(hello);
\`\`\``;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('```typescript');
      expect(result).toContain("const hello = 'world'");
      expect(result).toContain('console.log(hello)');
      expect(result).toContain('```');
    });

    it('should preserve inline code', () => {
      const mdx = 'Use the `npm install` command to install dependencies.';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('`npm install`');
    });

    it('should preserve unordered lists', () => {
      const mdx = `- Item 1
- Item 2
- Item 3`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('- Item 1');
      expect(result).toContain('- Item 2');
      expect(result).toContain('- Item 3');
    });

    it('should preserve ordered lists', () => {
      const mdx = `1. First
2. Second
3. Third`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('1. First');
      expect(result).toContain('2. Second');
      expect(result).toContain('3. Third');
    });

    it('should preserve headings', () => {
      const mdx = `# H1
## H2
### H3
#### H4
##### H5
###### H6`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('# H1');
      expect(result).toContain('## H2');
      expect(result).toContain('### H3');
      expect(result).toContain('#### H4');
      expect(result).toContain('##### H5');
      expect(result).toContain('###### H6');
    });

    it('should preserve links', () => {
      const mdx = 'Check out [this link](https://example.com) for more info.';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('[this link](https://example.com)');
    });

    it('should preserve images', () => {
      const mdx = '![Alt text](image.png)';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('![Alt text](image.png)');
    });

    it('should preserve blockquotes', () => {
      const mdx = `> This is a quote
> On multiple lines`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('> This is a quote');
      expect(result).toContain('> On multiple lines');
    });

    it('should handle nested structures', () => {
      const mdx = `## Section

- Item with **bold** text
- Item with *italic* text
- Item with \`code\`

\`\`\`javascript
// Code block
function test() {
  return true;
}
\`\`\``;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('## Section');
      expect(result).toContain('**bold**');
      expect(result).toContain('*italic*');
      expect(result).toContain('`code`');
      expect(result).toContain('```javascript');
      expect(result).toContain('function test()');
    });

    it('should strip custom JSX components', () => {
      const mdx = `# Title

<CustomComponent prop="value">
  Content inside component
</CustomComponent>

Regular content.`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).not.toContain('<CustomComponent');
      expect(result).not.toContain('</CustomComponent>');
      expect(result).toContain('# Title');
      expect(result).toContain('Regular content');
    });

    it('should preserve bold and italic text', () => {
      const mdx = 'This is **bold** and this is *italic* text.';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('**bold**');
      expect(result).toContain('*italic*');
    });

    it('should handle complex real-world MDX', () => {
      const mdx = `# Build Your First MCP Server in Python

Model Context Protocol (MCP) is a new standard for integrating AI assistants with external tools.

## Prerequisites

- Python 3.10+
- Basic understanding of async/await

## Installation

\`\`\`bash
pip install mcp
\`\`\`

<Mermaid chart={\`
sequenceDiagram
    Assistant->>MCP Server: Call tool
    MCP Server->>External API: Fetch data
    External API-->>MCP Server: Return data
    MCP Server-->>Assistant: Return result
\`} />

## Implementation

Here's a simple example:

\`\`\`python
from mcp import Server

server = Server("my-server")

@server.tool()
async def get_weather(city: str) -> str:
    return f"Weather in {city}"
\`\`\`

For more details, check out the [official docs](https://modelcontextprotocol.io).`;

      const result = renderer.convertToMarkdown(mdx);

      // Should contain markdown elements
      expect(result).toContain('# Build Your First MCP Server in Python');
      expect(result).toContain('## Prerequisites');
      expect(result).toContain('- Python 3.10+');
      expect(result).toContain('```bash');
      expect(result).toContain('```python');
      expect(result).toContain('[official docs](https://modelcontextprotocol.io)');

      // Should not contain JSX
      expect(result).not.toContain('<Mermaid');
      expect(result).not.toContain('chart={');
    });

    it('should handle MDX with multiple JSX components', () => {
      const mdx = `# Title

<Component1 />

Some text.

<Component2>
  <NestedComponent />
</Component2>

More text.`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('# Title');
      expect(result).toContain('Some text');
      expect(result).toContain('More text');
      expect(result).not.toContain('<Component');
      expect(result).not.toContain('</Component');
      expect(result).not.toContain('<Nested');
    });

    it('should preserve tables', () => {
      const mdx = `| Column 1 | Column 2 |
|----------|----------|
| Value 1  | Value 2  |`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('| Column 1 | Column 2 |');
      expect(result).toContain('|----------|----------|');
      expect(result).toContain('| Value 1  | Value 2  |');
    });

    it('should handle empty content', () => {
      const result = renderer.convertToMarkdown('');

      expect(result).toBe('');
    });

    it('should handle content with only JSX', () => {
      const mdx = '<Component prop="value" />';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).not.toContain('<Component');
      expect(result.trim()).toBe('');
    });

    it('should preserve horizontal rules', () => {
      const mdx = `Content above

---

Content below`;

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('---');
    });

    it('should handle strikethrough text', () => {
      const mdx = 'This is ~~strikethrough~~ text.';

      const result = renderer.convertToMarkdown(mdx);

      expect(result).toContain('~~strikethrough~~');
    });
  });
});
