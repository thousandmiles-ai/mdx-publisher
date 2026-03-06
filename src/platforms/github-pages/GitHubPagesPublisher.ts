import { Octokit } from 'octokit';
import { BasePlatform } from '../base/BasePlatform.js';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '../../types/platform.js';
import { IImageStorage } from '../../core/storage/IImageStorage.js';
import * as path from 'path';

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

  constructor(config: GitHubPagesConfig, imageStorage?: IImageStorage) {
    // Parse repo owner and name
    const repoParts = config.repo?.split('/');
    if (!repoParts || repoParts.length !== 2) {
      throw new Error('Invalid repo format. Expected "owner/repo", got: ' + config.repo);
    }

    super('github-pages', config, imageStorage);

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

  async publishNew(post: PublishablePost, options?: PublishOptions): Promise<PublishResult> {
    try {
      const slug = this.generateSlug(post.frontmatter.title);
      const filename = `${slug}.html`;

      // Process content: Mermaid diagrams and static images
      let processedContent = post.content;

      // Process Mermaid diagrams
      processedContent = await this.processMermaidToImages(
        processedContent,
        'svg',
        undefined,
        slug
      );

      // Process static images
      const basePath = path.dirname(post.filePath);
      processedContent = await this.processStaticImages(processedContent, basePath, slug);

      // Generate HTML with processed content
      const html = this.generateHTML({
        ...post,
        content: processedContent,
      });

      // Upload HTML file
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: filename,
        message: `Publish: ${post.frontmatter.title}`,
        content: Buffer.from(html).toString('base64'),
        branch: this.branch,
      });

      // Update index.html with new post
      await this.updateIndex(post, filename);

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

      const slug = this.generateSlug(post.frontmatter.title);

      // Process content: Mermaid diagrams and static images
      let processedContent = post.content;

      // Process Mermaid diagrams
      processedContent = await this.processMermaidToImages(
        processedContent,
        'svg',
        undefined,
        slug
      );

      // Process static images
      const basePath = path.dirname(post.filePath);
      processedContent = await this.processStaticImages(processedContent, basePath, slug);

      // Generate HTML with processed content
      const html = this.generateHTML({
        ...post,
        content: processedContent,
      });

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

      // Update index.html with updated post
      await this.updateIndex(post, postId);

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
  private async uploadPostImages(post: PublishablePost, slug: string): Promise<void> {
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
  protected async uploadImage(buffer: Buffer, filename: string): Promise<string> {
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
   * Update index.html with the post
   */
  private async updateIndex(post: PublishablePost, filename: string): Promise<void> {
    try {
      // Get existing index.html
      let existingPosts: Array<{
        title: string;
        description: string;
        date: string;
        url: string;
        tags: string[];
      }> = [];
      let existingSha: string | undefined;

      try {
        const { data } = await this.octokit.rest.repos.getContent({
          owner: this.owner,
          repo: this.repo,
          path: 'index.html',
          ref: this.branch,
        });

        existingSha = (data as any).sha;
        const content = Buffer.from((data as any).content, 'base64').toString('utf-8');

        // Parse existing posts from HTML
        // Look for data-post-list attribute in base64 format
        const match = content.match(/data-post-list="([^"]+)"/);
        if (match) {
          const decoded = Buffer.from(match[1], 'base64').toString('utf-8');
          existingPosts = JSON.parse(decoded);
        }
      } catch (error: any) {
        // index.html doesn't exist, we'll create it
        if (error.status !== 404) throw error;
      }

      // Add or update current post
      const postData = {
        title: post.frontmatter.title,
        description: post.frontmatter.description,
        date: post.frontmatter.date,
        url: filename,
        tags: post.frontmatter.tags || [],
      };

      const existingIndex = existingPosts.findIndex((p) => p.url === filename);
      if (existingIndex !== -1) {
        existingPosts[existingIndex] = postData;
      } else {
        existingPosts.push(postData);
      }

      // Sort by date (newest first)
      existingPosts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      // Generate index.html
      const indexHtml = this.generateIndexHTML(existingPosts);

      // Upload index.html
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: 'index.html',
        message: existingSha ? 'Update blog index' : 'Create blog index',
        content: Buffer.from(indexHtml).toString('base64'),
        branch: this.branch,
        ...(existingSha && { sha: existingSha }),
      });
    } catch (error: any) {
      console.error(`⚠️  Failed to update index.html: ${error.message}`);
      // Don't fail the whole publish if index update fails
    }
  }

  /**
   * Generate index.html with all posts
   */
  private generateIndexHTML(
    posts: Array<{
      title: string;
      description: string;
      date: string;
      url: string;
      tags: string[];
    }>
  ): string {
    // Encode posts as base64 to avoid issues with special characters
    const postsJson = Buffer.from(JSON.stringify(posts)).toString('base64');

    // Get all unique tags
    const allTags = Array.from(new Set(posts.flatMap((post) => post.tags))).sort();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Blog posts and articles">
  <title>Blog</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-primary: #ffffff;
      --bg-secondary: #f8f9fa;
      --bg-card: #ffffff;
      --bg-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      --text-primary: #1a202c;
      --text-secondary: #4a5568;
      --text-tertiary: #718096;
      --border-color: #e2e8f0;
      --accent-color: #667eea;
      --accent-hover: #5568d3;
      --tag-bg: #e0e7ff;
      --tag-text: #5a67d8;
      --tag-bg-active: #667eea;
      --tag-text-active: #ffffff;
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.1);
      --shadow-md: 0 4px 6px rgba(0, 0, 0, 0.1);
      --shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.1);
      --shadow-xl: 0 20px 25px rgba(0, 0, 0, 0.15);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg-primary: #0f172a;
        --bg-secondary: #1e293b;
        --bg-card: #1e293b;
        --bg-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        --text-primary: #f1f5f9;
        --text-secondary: #cbd5e1;
        --text-tertiary: #94a3b8;
        --border-color: #334155;
        --accent-color: #818cf8;
        --accent-hover: #6366f1;
        --tag-bg: #3730a3;
        --tag-text: #c7d2fe;
        --tag-bg-active: #6366f1;
        --tag-text-active: #ffffff;
      }
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.6;
      color: var(--text-primary);
      background: var(--bg-primary);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1.5rem;
    }

    .hero {
      background: var(--bg-gradient);
      border-radius: 1.5rem;
      padding: 4rem 2rem;
      margin-bottom: 3rem;
      text-align: center;
      color: white;
      position: relative;
      overflow: hidden;
    }

    .hero::before {
      content: '';
      position: absolute;
      top: -50%;
      right: -50%;
      width: 200%;
      height: 200%;
      background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%);
      animation: pulse 15s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% { transform: scale(1) rotate(0deg); }
      50% { transform: scale(1.1) rotate(5deg); }
    }

    .hero-content {
      position: relative;
      z-index: 1;
    }

    .hero h1 {
      font-size: 3.5rem;
      font-weight: 900;
      margin-bottom: 1rem;
      letter-spacing: -0.025em;
      text-shadow: 0 2px 10px rgba(0,0,0,0.2);
    }

    .hero-subtitle {
      font-size: 1.25rem;
      opacity: 0.95;
      font-weight: 400;
      margin-bottom: 2rem;
    }

    @media (max-width: 768px) {
      .hero {
        padding: 3rem 1.5rem;
      }
      .hero h1 {
        font-size: 2.5rem;
      }
      .hero-subtitle {
        font-size: 1rem;
      }
    }

    .stats {
      display: flex;
      justify-content: center;
      gap: 3rem;
      padding: 1rem;
      background: rgba(255,255,255,0.15);
      border-radius: 1rem;
      backdrop-filter: blur(10px);
    }

    .stat {
      text-align: center;
    }

    .stat-value {
      font-size: 2.5rem;
      font-weight: 800;
      color: white;
      text-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }

    .stat-label {
      font-size: 0.875rem;
      color: rgba(255,255,255,0.9);
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-top: 0.25rem;
      font-weight: 600;
    }

    .filter-section {
      margin-bottom: 3rem;
    }

    .filter-title {
      font-size: 0.875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--text-tertiary);
      margin-bottom: 1rem;
    }

    .filter-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .filter-tag {
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      background: var(--tag-bg);
      color: var(--tag-text);
      border: 2px solid transparent;
    }

    .filter-tag:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }

    .filter-tag.active {
      background: var(--tag-bg-active);
      color: var(--tag-text-active);
      border-color: var(--accent-hover);
      box-shadow: var(--shadow-md);
    }

    .filter-tag.all {
      background: var(--bg-card);
      color: var(--text-primary);
      border: 2px solid var(--border-color);
    }

    .filter-tag.all.active {
      background: var(--accent-color);
      color: white;
      border-color: var(--accent-color);
    }

    .post-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
      gap: 2rem;
      list-style: none;
      margin-bottom: 4rem;
    }

    @media (max-width: 768px) {
      .post-grid {
        grid-template-columns: 1fr;
      }
    }

    .post-card {
      background: var(--bg-card);
      border-radius: 1rem;
      padding: 2rem;
      border: 2px solid var(--border-color);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      flex-direction: column;
      height: 100%;
      position: relative;
      overflow: hidden;
    }

    .post-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 4px;
      background: var(--bg-gradient);
      transform: scaleX(0);
      transition: transform 0.3s;
    }

    .post-card:hover {
      transform: translateY(-6px);
      box-shadow: var(--shadow-xl);
      border-color: var(--accent-color);
    }

    .post-card:hover::before {
      transform: scaleX(1);
    }

    .post-card.hidden {
      display: none;
    }

    .post-date {
      font-size: 0.8125rem;
      color: var(--text-tertiary);
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 0.75rem;
    }

    .post-title {
      font-size: 1.5rem;
      font-weight: 700;
      line-height: 1.3;
      margin-bottom: 0.75rem;
    }

    .post-title a {
      color: var(--text-primary);
      text-decoration: none;
      transition: color 0.2s;
    }

    .post-title a:hover {
      color: var(--accent-color);
    }

    .post-description {
      color: var(--text-secondary);
      margin-bottom: 1rem;
      line-height: 1.6;
      flex-grow: 1;
    }

    .post-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: auto;
    }

    .tag {
      display: inline-flex;
      align-items: center;
      background: var(--tag-bg);
      color: var(--tag-text);
      padding: 0.25rem 0.75rem;
      border-radius: 0.375rem;
      font-size: 0.75rem;
      font-weight: 600;
      transition: all 0.2s;
    }

    .tag:hover {
      transform: translateY(-1px);
      box-shadow: var(--shadow-sm);
    }

    .read-more {
      display: inline-flex;
      align-items: center;
      color: var(--accent-color);
      font-weight: 600;
      font-size: 0.875rem;
      margin-top: 1rem;
      text-decoration: none;
      transition: gap 0.2s;
      gap: 0.25rem;
    }

    .read-more:hover {
      gap: 0.5rem;
      color: var(--accent-hover);
    }

    .read-more::after {
      content: "→";
    }

    .footer {
      text-align: center;
      padding: 2rem 0;
      color: var(--text-tertiary);
      font-size: 0.875rem;
      border-top: 1px solid var(--border-color);
      margin-top: 4rem;
    }

    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      color: var(--text-tertiary);
    }

    .empty-state-icon {
      font-size: 4rem;
      margin-bottom: 1rem;
      opacity: 0.5;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="hero">
      <div class="hero-content">
        <h1>Blog</h1>
        <p class="hero-subtitle">Thoughts, stories and ideas</p>
        <div class="stats">
          <div class="stat">
            <div class="stat-value">${posts.length}</div>
            <div class="stat-label">Articles</div>
          </div>
          <div class="stat">
            <div class="stat-value">${allTags.length}</div>
            <div class="stat-label">Topics</div>
          </div>
        </div>
      </div>
    </div>

    ${
      allTags.length > 0
        ? `<div class="filter-section">
      <div class="filter-title">Filter by Topic</div>
      <div class="filter-tags">
        <button class="filter-tag all active" data-tag="all" onclick="filterPosts('all')">
          All Posts
        </button>
        ${allTags
          .map(
            (
              tag
            ) => `<button class="filter-tag" data-tag="${this.escapeHtml(tag)}" onclick="filterPosts('${this.escapeHtml(tag).replace(/'/g, "\\'")}')">
          ${this.escapeHtml(tag)}
        </button>`
          )
          .join('\n        ')}
      </div>
    </div>`
        : ''
    }

    ${
      posts.length > 0
        ? `<ul class="post-grid" data-post-list="${postsJson}">
      ${posts
        .map(
          (post) => `
      <li class="post-card" data-tags="${post.tags.map((t) => this.escapeHtml(t)).join(',')}">
        <time class="post-date" datetime="${post.date}">${new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>
        <h2 class="post-title">
          <a href="${post.url}">${this.escapeHtml(post.title)}</a>
        </h2>
        <p class="post-description">${this.escapeHtml(post.description)}</p>
        ${
          post.tags.length > 0
            ? `<div class="post-tags">
          ${post.tags.map((tag) => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
        </div>`
            : ''
        }
        <a href="${post.url}" class="read-more">Read article</a>
      </li>`
        )
        .join('\n      ')}
    </ul>`
        : `<div class="empty-state">
      <div class="empty-state-icon">📝</div>
      <p>No posts yet. Check back soon!</p>
    </div>`
    }

    <footer class="footer">
      <p>&copy; ${new Date().getFullYear()} All rights reserved.</p>
    </footer>
  </div>

  <script>
    function filterPosts(tag) {
      // Get all post cards
      const posts = document.querySelectorAll('.post-card');
      const filterButtons = document.querySelectorAll('.filter-tag');

      // Update active button
      filterButtons.forEach(btn => {
        if (btn.dataset.tag === tag) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // Filter posts
      posts.forEach(post => {
        const postTags = post.dataset.tags.split(',');

        if (tag === 'all' || postTags.includes(tag)) {
          post.classList.remove('hidden');
          // Add fade-in animation
          post.style.animation = 'fadeIn 0.3s ease-in';
        } else {
          post.classList.add('hidden');
        }
      });

      // Update URL hash for shareable filters
      window.location.hash = tag === 'all' ? '' : tag;
    }

    // Check URL hash on load
    window.addEventListener('DOMContentLoaded', () => {
      const hash = window.location.hash.slice(1);
      if (hash) {
        filterPosts(decodeURIComponent(hash));
      }
    });

    // Add fade-in animation
    const style = document.createElement('style');
    style.textContent = \`
      @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }
    \`;
    document.head.appendChild(style);
  </script>
</body>
</html>`;
  }

  /**
   * Generate static HTML from post
   */
  private generateHTML(post: PublishablePost): string {
    const { frontmatter, content } = post;

    // Better markdown to HTML conversion
    const htmlContent = content
      // Code blocks (must be first to protect code content)
      .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
      // Images (must come BEFORE links since images start with !)
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      // Links
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      // Headers
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^#### (.+)$/gm, '<h4>$1</h4>')
      // Bold and italic
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      // Inline code
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      // Line breaks and paragraphs
      .replace(/\n\n/g, '</p><p>')
      .replace(/^(?!<[hpuol]|<pre|<img)(.+)$/gm, '<p>$1</p>');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${this.escapeHtml(frontmatter.description)}">
  <meta name="author" content="${this.escapeHtml(frontmatter.author)}">
  <meta property="og:title" content="${this.escapeHtml(frontmatter.title)}">
  <meta property="og:description" content="${this.escapeHtml(frontmatter.description)}">
  <meta property="og:type" content="article">
  <title>${this.escapeHtml(frontmatter.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg-primary: #ffffff;
      --bg-secondary: #f8f9fa;
      --bg-code: #f6f8fa;
      --text-primary: #1a202c;
      --text-secondary: #4a5568;
      --text-tertiary: #718096;
      --border-color: #e2e8f0;
      --accent-color: #3b82f6;
      --accent-hover: #2563eb;
      --tag-bg: #e0e7ff;
      --tag-text: #3730a3;
      --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.1);
      --shadow-md: 0 4px 6px rgba(0, 0, 0, 0.1);
    }

    @media (prefers-color-scheme: dark) {
      :root {
        --bg-primary: #1a202c;
        --bg-secondary: #2d3748;
        --bg-code: #2d3748;
        --text-primary: #f7fafc;
        --text-secondary: #e2e8f0;
        --text-tertiary: #a0aec0;
        --border-color: #4a5568;
        --accent-color: #60a5fa;
        --accent-hover: #3b82f6;
        --tag-bg: #3730a3;
        --tag-text: #e0e7ff;
      }
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.7;
      color: var(--text-primary);
      background: var(--bg-primary);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem 1.5rem;
    }

    .header {
      margin-bottom: 3rem;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      color: var(--accent-color);
      text-decoration: none;
      font-size: 0.875rem;
      font-weight: 500;
      margin-bottom: 2rem;
      transition: color 0.2s;
    }

    .back-link:hover {
      color: var(--accent-hover);
    }

    .back-link::before {
      content: "←";
      margin-right: 0.5rem;
    }

    article h1 {
      font-size: 2.5rem;
      font-weight: 700;
      line-height: 1.2;
      color: var(--text-primary);
      margin-bottom: 1rem;
    }

    @media (max-width: 640px) {
      article h1 {
        font-size: 2rem;
      }
    }

    .meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: var(--text-tertiary);
      font-size: 0.875rem;
      margin-bottom: 1.5rem;
    }

    .meta-divider {
      color: var(--border-color);
    }

    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 2rem;
    }

    .tag {
      display: inline-block;
      background: var(--tag-bg);
      color: var(--tag-text);
      padding: 0.375rem 0.875rem;
      border-radius: 0.375rem;
      font-size: 0.8125rem;
      font-weight: 500;
      transition: transform 0.2s;
    }

    .tag:hover {
      transform: translateY(-1px);
    }

    .content {
      font-size: 1.0625rem;
      color: var(--text-secondary);
    }

    .content h2 {
      font-size: 1.875rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 2.5rem 0 1rem;
      padding-bottom: 0.5rem;
      border-bottom: 2px solid var(--border-color);
    }

    .content h3 {
      font-size: 1.5rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 2rem 0 1rem;
    }

    .content h4 {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 1.5rem 0 0.75rem;
    }

    .content p {
      margin: 1rem 0;
      line-height: 1.8;
    }

    .content strong {
      font-weight: 600;
      color: var(--text-primary);
    }

    .content a {
      color: var(--accent-color);
      text-decoration: none;
      border-bottom: 1px solid transparent;
      transition: border-color 0.2s;
    }

    .content a:hover {
      border-bottom-color: var(--accent-color);
    }

    .content code {
      font-family: 'JetBrains Mono', 'Courier New', monospace;
      font-size: 0.875em;
      background: var(--bg-code);
      padding: 0.2em 0.4em;
      border-radius: 0.25rem;
      color: var(--text-primary);
      border: 1px solid var(--border-color);
    }

    .content pre {
      background: var(--bg-code);
      padding: 1.25rem;
      border-radius: 0.5rem;
      overflow-x: auto;
      margin: 1.5rem 0;
      border: 1px solid var(--border-color);
    }

    .content pre code {
      background: none;
      padding: 0;
      border: none;
      font-size: 0.875rem;
      line-height: 1.6;
    }

    .content img {
      max-width: 100%;
      height: auto;
      border-radius: 0.5rem;
      margin: 2rem 0;
      box-shadow: var(--shadow-md);
    }

    .content ul, .content ol {
      margin: 1rem 0 1rem 1.5rem;
    }

    .content li {
      margin: 0.5rem 0;
    }

    .content blockquote {
      border-left: 4px solid var(--accent-color);
      padding-left: 1rem;
      margin: 1.5rem 0;
      color: var(--text-tertiary);
      font-style: italic;
    }

    .footer {
      margin-top: 4rem;
      padding-top: 2rem;
      border-top: 1px solid var(--border-color);
      text-align: center;
      color: var(--text-tertiary);
      font-size: 0.875rem;
    }
  </style>
</head>
<body>
  <div class="container">
    <a href="index.html" class="back-link">All Posts</a>
    <div class="header">
      <article>
        <h1>${this.escapeHtml(frontmatter.title)}</h1>
        <div class="meta">
          <span>${this.escapeHtml(frontmatter.author)}</span>
          <span class="meta-divider">•</span>
          <time datetime="${frontmatter.date}">${new Date(frontmatter.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</time>
        </div>
        ${
          frontmatter.tags && frontmatter.tags.length > 0
            ? `<div class="tags">
          ${frontmatter.tags.map((tag) => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
        </div>`
            : ''
        }
      </article>
    </div>
    <div class="content">
      ${htmlContent}
    </div>
    <footer class="footer">
      <p>&copy; ${new Date().getFullYear()} ${this.escapeHtml(frontmatter.author)}. All rights reserved.</p>
    </footer>
  </div>
</body>
</html>`;
  }

  /**
   * Escape HTML special characters
   */
  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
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
