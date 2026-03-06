/**
 * Image storage abstraction interface
 */
export interface IImageStorage {
  /**
   * Upload an image to storage
   * @param buffer - Image data
   * @param filename - Relative filename (e.g., "post-slug/diagram.svg")
   * @param options - Optional metadata
   * @returns Public URL of uploaded image
   */
  uploadImage(buffer: Buffer, filename: string, options?: ImageUploadOptions): Promise<string>;

  /**
   * Check if image exists
   * @param filename - Relative filename
   * @returns true if exists
   */
  imageExists(filename: string): Promise<boolean>;

  /**
   * Delete an image
   * @param filename - Relative filename
   */
  deleteImage(filename: string): Promise<void>;

  /**
   * Get public URL for image
   * @param filename - Relative filename
   * @returns Public URL (may not verify existence)
   */
  getImageUrl(filename: string): string;

  /**
   * Get storage type identifier
   */
  getType(): string;
}

export interface ImageUploadOptions {
  contentType?: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}
