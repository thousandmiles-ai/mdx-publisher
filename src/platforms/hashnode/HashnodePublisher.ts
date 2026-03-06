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
import { IImageStorage } from '../../core/storage/IImageStorage.js';
import * as path from 'path';

/**
 * Hashnode configuration
 */
export interface HashnodeConfig {
  /** Hashnode API key */
  apiKey: string;
  /** Publication ID */
  publicationId: string;
}

/**
 * Hashnode tag format
 */
interface HashnodeTag {
  name: string;
  slug: string;
}

/**
 * Publisher for Hashnode
 */
export class HashnodePublisher extends BasePlatform {
  private apiKey: string;
  private publicationId: string;
  private axios: AxiosInstance;
  private readonly GRAPHQL_ENDPOINT = 'https://gql.hashnode.com';

  constructor(config: HashnodeConfig, imageStorage?: IImageStorage) {
    super('hashnode', config, imageStorage);
    this.apiKey = config.apiKey;
    this.publicationId = config.publicationId;

    // Create axios instance with default headers
    this.axios = axios.create({
      baseURL: this.GRAPHQL_ENDPOINT,
      headers: {
        'Content-Type': 'application/json',
        Authorization: this.apiKey,
      },
    });
  }

  async validateConfig(): Promise<void> {
    if (!this.apiKey || this.apiKey.trim() === '') {
      throw new Error('Hashnode API key is required');
    }

    if (!this.publicationId || this.publicationId.trim() === '') {
      throw new Error('Hashnode publication ID is required');
    }
  }

  async checkExists(options: CheckExistsOptions): Promise<ExistsCheckResult> {
    try {
      const slug = this.generateSlugFromTitle(options.title);

      // GraphQL query to fetch posts
      const query = `
        query GetPosts($publicationId: ObjectId!, $first: Int!) {
          publication(id: $publicationId) {
            posts(first: $first) {
              edges {
                node {
                  id
                  slug
                  url
                }
              }
            }
          }
        }
      `;

      const response = await this.axios.post('', {
        query,
        variables: {
          publicationId: this.publicationId,
          first: 50, // Fetch first 50 posts
        },
      });

      const posts = response.data.data?.publication?.posts?.edges || [];

      // Find post by slug
      const existingPost = posts.find((edge: any) => edge.node.slug === slug);

      if (existingPost) {
        return {
          exists: true,
          postId: existingPost.node.id,
          url: existingPost.node.url,
        };
      }

      return { exists: false };
    } catch (error: any) {
      throw new Error(`Failed to check if post exists on Hashnode: ${error.message}`);
    }
  }

  async publishNew(post: PublishablePost, options?: PublishOptions): Promise<PublishResult> {
    try {
      const slug = this.generateSlugFromTitle(post.frontmatter.title);
      const tags = this.formatTagsForHashnode(post.frontmatter.tags);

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

      // GraphQL mutation to publish post
      const mutation = `
        mutation PublishPost($input: PublishPostInput!) {
          publishPost(input: $input) {
            post {
              id
              url
            }
          }
        }
      `;

      const response = await this.axios.post('', {
        query: mutation,
        variables: {
          input: {
            title: post.frontmatter.title,
            subtitle: post.frontmatter.description,
            publicationId: this.publicationId,
            contentMarkdown: processedContent,
            tags,
            slug,
          },
        },
      });

      // Check for GraphQL errors
      if (response.data.errors) {
        throw new Error(
          `GraphQL errors: ${response.data.errors.map((e: any) => e.message).join(', ')}`
        );
      }

      const publishedPost = response.data.data?.publishPost?.post;

      if (!publishedPost) {
        throw new Error('Failed to get published post data from response');
      }

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        url: publishedPost.url,
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: false,
        error: error.message || 'Failed to publish to Hashnode',
      };
    }
  }

  async updateExisting(
    post: PublishablePost,
    postId: string,
    options?: PublishOptions
  ): Promise<PublishResult> {
    try {
      const slug = this.generateSlugFromTitle(post.frontmatter.title);
      const tags = this.formatTagsForHashnode(post.frontmatter.tags);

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

      // GraphQL mutation to update post
      const mutation = `
        mutation UpdatePost($input: UpdatePostInput!) {
          updatePost(input: $input) {
            post {
              id
              url
            }
          }
        }
      `;

      const response = await this.axios.post('', {
        query: mutation,
        variables: {
          input: {
            id: postId,
            title: post.frontmatter.title,
            subtitle: post.frontmatter.description,
            contentMarkdown: processedContent,
            tags,
            slug,
          },
        },
      });

      // Check for GraphQL errors
      if (response.data.errors) {
        throw new Error(
          `GraphQL errors: ${response.data.errors.map((e: any) => e.message).join(', ')}`
        );
      }

      const updatedPost = response.data.data?.updatePost?.post;

      if (!updatedPost) {
        throw new Error('Failed to get updated post data from response');
      }

      return {
        success: true,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        url: updatedPost.url,
      };
    } catch (error: any) {
      return {
        success: false,
        platform: this.platformName,
        title: post.frontmatter.title,
        isUpdate: true,
        error: error.message || 'Failed to update post on Hashnode',
      };
    }
  }

  /**
   * Upload an image to Hashnode
   */
  protected async uploadImage(buffer: Buffer, filename: string): Promise<string> {
    try {
      const formData = new FormData();
      formData.append('image', buffer, { filename });

      // GraphQL mutation for image upload
      const mutation = `
        mutation UploadImage($image: Upload!) {
          uploadImage(image: $image) {
            url
          }
        }
      `;

      const response = await this.axios.post('', formData, {
        headers: {
          ...formData.getHeaders(),
          Authorization: this.apiKey,
        },
      });

      if (response.data.errors) {
        throw new Error(
          `GraphQL errors: ${response.data.errors.map((e: any) => e.message).join(', ')}`
        );
      }

      const imageUrl = response.data.data?.uploadImage?.url;

      if (!imageUrl) {
        throw new Error('Failed to get image URL from response');
      }

      return imageUrl;
    } catch (error: any) {
      throw new Error(`Failed to upload image to Hashnode: ${error.message}`);
    }
  }

  /**
   * Generate slug from title
   */
  private generateSlugFromTitle(title: string): string {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
      .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
  }

  /**
   * Format tags for Hashnode (array of {name, slug} objects)
   */
  private formatTagsForHashnode(tags: string[]): HashnodeTag[] {
    return tags.map((tag) => ({
      name: tag,
      slug: this.generateSlugFromTitle(tag),
    }));
  }
}
