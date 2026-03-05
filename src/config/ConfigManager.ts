import * as fs from 'fs/promises';
import { AppConfig, AppConfigSchema, ResolvedConfig } from '../types/config.js';

/**
 * Configuration Manager
 *
 * Handles loading, validation, and environment variable resolution for config files
 */
export class ConfigManager {
  /**
   * Load configuration from file
   *
   * @param configPath - Path to config file (.json)
   * @returns Resolved and validated configuration
   * @throws Error if file cannot be read, parsed, or validated
   */
  async loadFromFile(configPath: string): Promise<ResolvedConfig> {
    // Read config file
    let fileContent: string;
    try {
      fileContent = await fs.readFile(configPath, 'utf-8');
    } catch (error) {
      throw new Error(
        `Failed to load config from ${configPath}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    // Parse JSON
    let rawConfig: unknown;
    try {
      rawConfig = JSON.parse(fileContent);
    } catch (error) {
      throw new Error(
        `Failed to parse config file as JSON: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    // Resolve environment variables
    const resolvedConfig = this.resolveEnvVars(rawConfig);

    // Validate
    const validationResult = this.validate(resolvedConfig);
    if (!validationResult.success) {
      throw new Error(
        `Config validation failed: ${JSON.stringify(validationResult.error?.format())}`
      );
    }

    return {
      ...validationResult.data!,
      _resolved: true,
    };
  }

  /**
   * Resolve environment variables in config
   *
   * Replaces ${VAR_NAME} with process.env.VAR_NAME
   *
   * @param config - Raw configuration object
   * @returns Configuration with resolved environment variables
   * @throws Error if environment variable is not set
   */
  resolveEnvVars(config: any): any {
    if (typeof config === 'string') {
      // Check for ${VAR_NAME} pattern
      const envVarPattern = /\$\{(\w+)\}/g;
      return config.replace(envVarPattern, (match: string, varName: string) => {
        const value = process.env[varName];
        if (value === undefined) {
          throw new Error(`Environment variable ${varName} is not set`);
        }
        return value;
      });
    }

    if (Array.isArray(config)) {
      return config.map((item) => this.resolveEnvVars(item));
    }

    if (config !== null && typeof config === 'object') {
      const resolved: any = {};
      for (const [key, value] of Object.entries(config)) {
        resolved[key] = this.resolveEnvVars(value);
      }
      return resolved;
    }

    return config;
  }

  /**
   * Validate configuration against schema
   *
   * @param config - Configuration to validate
   * @returns Validation result
   */
  validate(config: unknown): {
    success: boolean;
    data?: AppConfig;
    error?: { format: () => any };
  } {
    const result = AppConfigSchema.safeParse(config);

    if (result.success) {
      return {
        success: true,
        data: result.data,
      };
    }

    return {
      success: false,
      error: result.error,
    };
  }

  /**
   * Get default configuration
   *
   * @returns Default configuration
   */
  static getDefaults(): AppConfig {
    return {
      platforms: {},
      defaults: {
        imageFormat: 'svg',
        cacheDir: './.mdx-publisher-cache',
        maxImageSize: 5242880, // 5MB
        verbose: false,
      },
    };
  }
}
