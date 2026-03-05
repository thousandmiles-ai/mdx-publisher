import axios, { AxiosInstance } from 'axios';
import FormData from 'form-data';
import { BasePlatform } from '../base/BasePlatform.js';
import {
  PublishablePost,
  PublishResult,
  CheckExistsOptions,
  ExistsCheckResult,
  PublishOptions,
} from '../../types/platform.js';

/**
 * Dev.to configuration
 */
export interface DevToConfig {
  /** Dev.to API key */
  apiKey: string;
}

/**
 * Dev.to article response
 */
interface DevToArticle {
  id: number;
  title: string;
  url: string;
  body_markdown?: string;
  published?: boolean;
  tags?: string[];
}

/**
 * Publisher for Dev.to
 */
export class DevToPublisher extends BasePlatform {
  private apiKey: string;
  private axios: AxiosInstance;
  private readonly BASE_URL = 'https://dev.to/api';
  private readonly MAX_TAGS = 4; // Dev.to allows max 4 tags

  constructor(config: DevToConfig) {
    super('dev.to', config);
    this.apiKey = config.apiKey;

    // Create axios instance with default headers
    this.axios = axios.create({
      baseURL: this.BASE_URL,
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
    });
  }

  async validateConfig(): Promise<void> {
    if (!this.apiKey || this.apiKey.trim() === '') {
      throw new Error('Dev.to API key is required');
    }
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    try {
      // Fetch all user's articles
      const response = await this.axios.get<DevToArticle[]>('/articles/me');
      const articles = response.data;

      // Find article by title (case-insensitive)
      const normalizedTitle = options.title.toLowerCase().trim();
      const existingArticle = articles.find(
        (article) => article.title.toLowerCase().trim() === normalizedTitle
      );

      if (existingArticle) {
        return {
          exists: true,
          postId: existingArticle.id.toString(),
          url: existingArticle.url,
          metadata: {
            id: existingArticle.id,
          },
        };
      }

      return { exists: false };
    } catch (error: any) {
      throw new Error(
        `Failed to check if article exists: ${error.message}`
      );
    }
  }

  async publishNew(
    post: PublishablePost,
    options?: PublishOptions
  ): Promise<PublishResult> {
    try {
      // Format article body
      const bodyMarkdown = this.formatArticleBody(post);

      // Prepare article data
      const articleData = {
        article: {
          title: post.frontmatter.title,
          body_markdown: bodyMarkdown,
          published: post.frontmatter.published !== false,
          tags: post.frontmatter.tags.slice(0, this.MAX_TAGS),
          description: post.frontmatter.description,
        },
      };

      // Create article
      const response = await this.axios.post<DevToArticle>(
        '/articles',
        articleData
      );

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        url: response.data.url,
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        error: error.message || 'Failed to publish to dev.to',
      };
    }
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    try {
      // Format article body
      const bodyMarkdown = this.formatArticleBody(post);

      // Prepare article data
      const articleData = {
        article: {
          title: post.frontmatter.title,
          body_markdown: bodyMarkdown,
          published: post.frontmatter.published !== false,
          tags: post.frontmatter.tags.slice(0, this.MAX_TAGS),
          description: post.frontmatter.description,
        },
      };

      // Update article
      const response = await this.axios.put<DevToArticle>(
        `/articles/${postId}`,
        articleData
      );

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        url: response.data.url,
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        error: error.message || 'Failed to update article on dev.to',
      };
    }
  }

  /**
   * Upload an image to dev.to
   */
  protected async uploadImage(
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    try {
      const formData = new FormData();
      formData.append('image', buffer, {
        filename,
        contentType: this.getContentType(filename),
      });

      const response = await axios.post<{ url: string }>(
        `${this.BASE_URL}/images`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            'api-key': this.apiKey,
          },
        }
      );

      return response.data.url;
    } catch (error: any) {
      throw new Error(`Failed to upload image to dev.to: ${error.message}`);
    }
  }

  /**
   * Format the article body with frontmatter metadata
   */
  private formatArticleBody(post: PublishablePost): string {
    const { frontmatter, content } = post;

    // Start with description if available
    let body = '';

    if (frontmatter.description) {
      body += `${frontmatter.description}\n\n---\n\n`;
    }

    // Add main content
    body += content;

    // Add author info if available
    if (frontmatter.author && frontmatter.author !== 'Unknown') {
      body += `\n\n---\n\nAuthor: ${frontmatter.author}`;
    }

    return body;
  }

  /**
   * Get content type from filename
   */
  private getContentType(filename: string): string {
    const ext = filename.toLowerCase().split('.').pop();
    const types: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      webp: 'image/webp',
    };
    return types[ext || 'png'] || 'application/octet-stream';
  }
}
