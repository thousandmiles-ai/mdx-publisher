import { Octokit } from 'octokit';
import * as path from 'path';
import { IImageStorage, ImageUploadOptions } from './IImageStorage.js';
import { ImageStorageConfig } from '../../types/config.js';

/**
 * GitHub-based image storage implementation
 * Uploads images to a GitHub repository and serves via GitHub Pages or custom CDN
 */
export class GitHubImageStorage implements IImageStorage {
  private octokit: Octokit;
  private owner: string;
  private repo: string;
  private branch: string;
  private basePath: string;
  private baseUrl?: string;

  constructor(config: ImageStorageConfig) {
    const repoParts = config.repo.split('/');
    if (repoParts.length !== 2) {
      throw new Error(`Invalid repo format. Expected "owner/repo", got: ${config.repo}`);
    }

    this.owner = repoParts[0];
    this.repo = repoParts[1];
    this.branch = config.branch || 'main';
    this.basePath = config.basePath || 'images';
    this.baseUrl = config.baseUrl;
    this.octokit = new Octokit({ auth: config.token });
  }

  async uploadImage(
    buffer: Buffer,
    filename: string,
    options?: ImageUploadOptions
  ): Promise<string> {
    const fullPath = this.getFullPath(filename);

    try {
      // Check if file exists to get SHA for updates
      let sha: string | undefined;
      try {
        const { data } = await this.octokit.rest.repos.getContent({
          owner: this.owner,
          repo: this.repo,
          path: fullPath,
          ref: this.branch,
        });
        sha = (data as any).sha;
      } catch (error: any) {
        // 404 means file doesn't exist, which is fine for new uploads
        if (error.status !== 404) throw error;
      }

      // Upload file (create or update)
      await this.octokit.rest.repos.createOrUpdateFileContents({
        owner: this.owner,
        repo: this.repo,
        path: fullPath,
        message: `Upload image: ${filename}`,
        content: buffer.toString('base64'),
        branch: this.branch,
        ...(sha && { sha }), // Include SHA for updates
      });

      return this.getImageUrl(filename);
    } catch (error: any) {
      // Provide actionable error messages
      if (error.status === 401) {
        throw new Error(
          'GitHub authentication failed. Check token permissions: ' +
            'https://github.com/settings/tokens'
        );
      }
      if (error.status === 403) {
        throw new Error('GitHub API rate limit exceeded or insufficient permissions');
      }
      if (error.status === 422) {
        throw new Error(
          `GitHub rejected the upload. File may be too large (max 1MB for base64 content): ${filename}`
        );
      }
      throw new Error(`GitHub upload failed: ${error.message}`);
    }
  }

  async imageExists(filename: string): Promise<boolean> {
    const fullPath = this.getFullPath(filename);
    try {
      await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: fullPath,
        ref: this.branch,
      });
      return true;
    } catch (error: any) {
      if (error.status === 404) return false;
      throw new Error(`GitHub check failed: ${error.message}`);
    }
  }

  async deleteImage(filename: string): Promise<void> {
    const fullPath = this.getFullPath(filename);
    try {
      // Get current file SHA
      const { data } = await this.octokit.rest.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: fullPath,
        ref: this.branch,
      });
      const sha = (data as any).sha;

      // Delete file
      await this.octokit.rest.repos.deleteFile({
        owner: this.owner,
        repo: this.repo,
        path: fullPath,
        message: `Delete image: ${filename}`,
        sha,
        branch: this.branch,
      });
    } catch (error: any) {
      if (error.status === 404) {
        // Already deleted or never existed
        return;
      }
      throw new Error(`GitHub delete failed: ${error.message}`);
    }
  }

  getImageUrl(filename: string): string {
    // Use custom CDN URL if configured
    if (this.baseUrl) {
      return `${this.baseUrl}/${this.basePath}/${filename}`;
    }

    // Use raw.githubusercontent.com for direct file access
    // This works immediately without requiring GitHub Pages to be enabled
    return `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${this.basePath}/${filename}`;
  }

  getType(): string {
    return 'github';
  }

  /**
   * Get full path in repository (basePath + filename)
   */
  private getFullPath(filename: string): string {
    return path.posix.join(this.basePath, filename);
  }
}
