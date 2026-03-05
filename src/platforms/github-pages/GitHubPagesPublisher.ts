import { Octokit } from 'octokit';
import { BasePlatform } from '../base/BasePlatform.js';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '../../types/platform.js';

/**
 * GitHub Pages configuration
 */
export interface GitHubPagesConfig {
  /** Repository in format "owner/repo" */
  repo: string;
  /** Branch to publish to (default: gh-pages) */
  branch?: string;
  /** GitHub personal access token */
  token: string;
}

/**
 * Publisher for GitHub Pages
 */
export class GitHubPagesPublisher extends BasePlatform {
  private octokit: Octokit;
  private owner: string;
  private repo: string;
  private branch: string;

  constructor(config: GitHubPagesConfig) {
    // Parse repo owner and name
    const repoParts = config.repo?.split('/');
    if (!repoParts || repoParts.length !== 2) {
      throw new Error(
        'Invalid repo format. Expected "owner/repo", got: ' + config.repo
      );
    }

    super('github-pages', config);

    this.owner = repoParts[0];
    this.repo = repoParts[1];
    this.branch = config.branch || 'gh-pages';
    this.octokit = new Octokit({ auth: config.token });
  }

  async validateConfig(): Promise<void> {
    const config = this.config as GitHubPagesConfig;

    if (!config.repo || config.repo.trim() === '') {
      throw new Error('Repository is required');
    }

    if (!config.token || config.token.trim() === '') {
      throw new Error('GitHub token is required');
    }

    if (!this.branch || this.branch.trim() === '') {
      throw new Error('Branch is required');
    }
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    const slug = this.generateSlug(options.title);
    const filename = `${slug}.html`;

    try {
      const { data } = await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: filename,
        ref: this.branch,
      });

      // File exists
      return {
        exists: true,
        postId: filename,
        url: this.generateGitHubPagesURL(filename),
        metadata: {
          sha: (data as any).sha,
        },
      };
    } catch (error: any) {
      // File does not exist (404)
      if (error.status === 404) {
        return { exists: false };
      }

      // Other errors
      throw error;
    }
  }

  async publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    try {
      // Generate HTML
      const html = this.generateHTML(post);
      const slug = this.generateSlug(post.frontmatter.title);
      const filename = `${slug}.html`;

      // Upload images
      await this.uploadPostImages(post, slug);

      // Upload HTML file
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: filename,
        message: `Publish: ${post.frontmatter.title}`,
        content: Buffer.from(html).toString('base64'),
        branch: this.branch,
      });

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        url: this.generateGitHubPagesURL(filename),
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        error: error.message || 'Failed to publish',
      };
    }
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    try {
      // Get existing file SHA
      const { data } = await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: postId,
        ref: this.branch,
      });

      const existingSha = (data as any).sha;

      // Generate HTML
      const html = this.generateHTML(post);
      const slug = this.generateSlug(post.frontmatter.title);

      // Upload images
      await this.uploadPostImages(post, slug);

      // Update HTML file
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: postId,
        message: `Update: ${post.frontmatter.title}`,
        content: Buffer.from(html).toString('base64'),
        branch: this.branch,
        sha: existingSha,
      });

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        url: this.generateGitHubPagesURL(postId),
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        error: error.message || 'Failed to update',
      };
    }
  }

  /**
   * Upload all images for a post
   */
  private async uploadPostImages(
    post: PublishablePost,
    slug: string
  ): Promise<void> {
    const uploadPromises: Promise<string>[] = [];

    // Upload regular images
    for (const image of post.images) {
      const ext = image.format || 'png';
      const filename = `images/${slug}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
      uploadPromises.push(this.uploadImage(image.buffer, filename));
    }

    // Upload Mermaid images
    for (const mermaid of post.mermaidImages) {
      const filename = `images/${slug}/${mermaid.id}.${mermaid.format}`;
      uploadPromises.push(this.uploadImage(mermaid.buffer, filename));
    }

    // Wait for all uploads
    await Promise.all(uploadPromises);
  }

  /**
   * Upload an image to the repository
   */
  protected async uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    try {
      // Check if file exists
      let sha: string | undefined;
      try {
        const { data } = await this.octokit.rest.repos.getContent({
          owner: this.owner,
          repo: this.repo,
          path: filename,
          ref: this.branch,
        });
        sha = (data as any).sha;
      } catch (error: any) {
        // File doesn't exist, that's fine
        if (error.status !== 404) {
          throw error;
        }
      }

      // Upload file
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: filename,
        message: `Upload image: ${filename}`,
        content: buffer.toString('base64'),
        branch: this.branch,
        ...(sha && { sha }),
      });

      return this.generateGitHubPagesURL(filename);
    } catch (error: any) {
      throw new Error(`Failed to upload image: ${error.message}`);
    }
  }

  /**
   * Generate static HTML from post
   */
  private generateHTML(post: PublishablePost): string {
    const { frontmatter, content } = post;

    // Convert markdown to simple HTML (basic conversion)
    let htmlContent = content
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/^(.+)$/gm, '<p>$1</p>');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${frontmatter.description}">
  <meta name="author" content="${frontmatter.author}">
  <title>${frontmatter.title}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
      color: #333;
    }
    h1 { color: #2c3e50; margin-bottom: 10px; }
    .meta { color: #7f8c8d; margin-bottom: 20px; font-size: 14px; }
    .tags { margin: 20px 0; }
    .tag {
      display: inline-block;
      background: #ecf0f1;
      padding: 5px 10px;
      margin-right: 5px;
      border-radius: 3px;
      font-size: 12px;
    }
    img { max-width: 100%; height: auto; }
    code {
      background: #f4f4f4;
      padding: 2px 6px;
      border-radius: 3px;
      font-family: 'Courier New', monospace;
    }
  </style>
</head>
<body>
  <article>
    <h1>${frontmatter.title}</h1>
    <div class="meta">
      <span>By ${frontmatter.author}</span> •
      <span>${frontmatter.date}</span>
    </div>
    ${
      frontmatter.tags && frontmatter.tags.length > 0
        ? `<div class="tags">
        ${frontmatter.tags.map((tag) => `<span class="tag">${tag}</span>`).join('')}
      </div>`
        : ''
    }
    <div class="content">
      ${htmlContent}
    </div>
  </article>
</body>
</html>`;
  }

  /**
   * Generate GitHub Pages URL for a file
   */
  private generateGitHubPagesURL(filename: string): string {
    // Special case: user.github.io repo
    if (this.repo === `${this.owner}.github.io`) {
      return `https://${this.owner}.github.io/${filename}`;
    }

    // Standard project pages
    return `https://${this.owner}.github.io/${this.repo}/${filename}`;
  }
}
