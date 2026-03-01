/**
 * Markdown Renderer
 *
 * Converts MDX to plain Markdown by stripping JSX components
 * while preserving all standard Markdown features
 */
export class MarkdownRenderer {
  /**
   * Convert MDX to plain Markdown
   *
   * Strips JSX components while preserving:
   * - Headings
   * - Code blocks
   * - Inline code
   * - Lists
   * - Links
   * - Images
   * - Blockquotes
   * - Tables
   * - Bold/italic text
   * - Horizontal rules
   * - Strikethrough
   *
   * @param mdx - MDX content
   * @returns Plain Markdown
   */
  convertToMarkdown(mdx: string): string {
    let markdown = mdx;

    // Remove JSX self-closing tags: <Component prop="value" />
    markdown = markdown.replace(/<[A-Z][a-zA-Z0-9]*\s*[^>]*\/>/g, '');

    // Remove JSX opening and closing tags: <Component>...</Component>
    // This needs to handle nested components, so we use a more sophisticated approach
    markdown = this.removeJSXTags(markdown);

    // Clean up excessive newlines (more than 2 consecutive)
    markdown = markdown.replace(/\n{3,}/g, '\n\n');

    // Trim leading/trailing whitespace
    markdown = markdown.trim();

    return markdown;
  }

  /**
   * Remove JSX tags (opening and closing) from content
   *
   * Uses a stack-based approach to handle nested components
   *
   * @param content - Content with JSX tags
   * @returns Content without JSX tags
   */
  private removeJSXTags(content: string): string {
    let result = '';
    let i = 0;

    while (i < content.length) {
      // Check if we're at the start of a potential JSX tag
      if (content[i] === '<') {
        // Check if it's a JSX component (starts with capital letter)
        const tagMatch = content.slice(i).match(/^<([A-Z][a-zA-Z0-9]*)/);

        if (tagMatch) {
          // Find the end of the opening tag
          const openTagEnd = content.indexOf('>', i);
          if (openTagEnd === -1) {
            // Malformed tag, skip the '<'
            result += content[i];
            i++;
            continue;
          }

          // Check if it's a self-closing tag (already handled above, but just in case)
          const openTagContent = content.slice(i, openTagEnd + 1);
          if (openTagContent.endsWith('/>')) {
            // Skip the entire self-closing tag
            i = openTagEnd + 1;
            continue;
          }

          // Find the matching closing tag
          const componentName = tagMatch[1];
          const closingTag = `</${componentName}>`;
          const closingTagStart = this.findMatchingClosingTag(
            content,
            i,
            componentName
          );

          if (closingTagStart === -1) {
            // No matching closing tag found, skip the opening tag
            i = openTagEnd + 1;
            continue;
          }

          // Skip from opening tag to closing tag (inclusive)
          i = closingTagStart + closingTag.length;
          continue;
        }
      }

      // Not a JSX tag, add character to result
      result += content[i];
      i++;
    }

    return result;
  }

  /**
   * Find the matching closing tag for a JSX component
   *
   * Handles nested components of the same type
   *
   * @param content - Content to search
   * @param startIndex - Index of the opening tag
   * @param componentName - Name of the component
   * @returns Index of the matching closing tag, or -1 if not found
   */
  private findMatchingClosingTag(
    content: string,
    startIndex: number,
    componentName: string
  ): number {
    const openTag = new RegExp(`<${componentName}[\\s>]`, 'g');
    const closeTag = `</${componentName}>`;

    let depth = 1;
    let searchIndex = content.indexOf('>', startIndex) + 1;

    while (searchIndex < content.length && depth > 0) {
      // Check for another opening tag
      openTag.lastIndex = searchIndex;
      const nextOpen = openTag.exec(content);
      const nextOpenIndex = nextOpen ? nextOpen.index : -1;

      // Check for closing tag
      const nextCloseIndex = content.indexOf(closeTag, searchIndex);

      if (nextCloseIndex === -1) {
        // No closing tag found
        return -1;
      }

      // Determine which comes first
      if (nextOpenIndex !== -1 && nextOpenIndex < nextCloseIndex) {
        // Another opening tag before the closing tag
        depth++;
        searchIndex = nextOpenIndex + componentName.length + 1;
      } else {
        // Closing tag
        depth--;
        if (depth === 0) {
          return nextCloseIndex;
        }
        searchIndex = nextCloseIndex + closeTag.length;
      }
    }

    return -1;
  }
}
