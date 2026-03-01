import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConfigManager } from '@/config/ConfigManager';
import * as path from 'path';

const FIXTURES_DIR = path.join(__dirname, '../../fixtures/config');

describe('ConfigManager', () => {
  let configManager: ConfigManager;
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    configManager = new ConfigManager();
    // Save original environment
    originalEnv = { ...process.env };
  });

  afterEach(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  describe('loadFromFile', () => {
    it('should load valid config file', async () => {
      // Set environment variables
      process.env.GITHUB_TOKEN = 'ghp_test123';
      process.env.DEV_TO_API_KEY = 'devto_test123';
      process.env.HASHNODE_API_KEY = 'hashnode_test123';

      const configPath = path.join(FIXTURES_DIR, 'valid-config.json');
      const config = await configManager.loadFromFile(configPath);

      expect(config.platforms['github-pages']?.repo).toBe('user/blog');
      expect(config.platforms['github-pages']?.token).toBe('ghp_test123');
      expect(config.platforms.devto?.apiKey).toBe('devto_test123');
      expect(config.platforms.hashnode?.apiKey).toBe('hashnode_test123');
      expect(config.platforms.hashnode?.publicationId).toBe('test-pub-id');
      expect(config.defaults.imageFormat).toBe('svg');
    });

    it('should apply default values', async () => {
      // Set all env vars referenced in valid-config.json
      process.env.GITHUB_TOKEN = 'test';
      process.env.DEV_TO_API_KEY = 'test';
      process.env.HASHNODE_API_KEY = 'test';

      const configPath = path.join(FIXTURES_DIR, 'valid-config.json');
      const config = await configManager.loadFromFile(configPath);

      expect(config.defaults.imageFormat).toBe('svg');
      expect(config.defaults.cacheDir).toBe('./.mdx-publisher-cache');
      expect(config.defaults.maxImageSize).toBe(5242880);
      expect(config.defaults.verbose).toBe(false);
    });

    it('should throw error for non-existent file', async () => {
      await expect(
        configManager.loadFromFile('/non/existent/config.json')
      ).rejects.toThrow('Failed to load config');
    });

    it('should throw error for invalid JSON', async () => {
      const configPath = path.join(FIXTURES_DIR, 'invalid-json.json');

      await expect(
        configManager.loadFromFile(configPath)
      ).rejects.toThrow('Failed to parse config');
    });

    it('should throw error for missing environment variable', async () => {
      // Don't set MISSING_TOKEN
      const configPath = path.join(FIXTURES_DIR, 'missing-token.json');

      await expect(
        configManager.loadFromFile(configPath)
      ).rejects.toThrow('Environment variable MISSING_TOKEN is not set');
    });
  });

  describe('resolveEnvVars', () => {
    it('should resolve ${VAR_NAME} syntax', () => {
      process.env.TEST_VAR = 'test_value';

      const input = {
        token: '${TEST_VAR}',
        nested: {
          key: '${TEST_VAR}',
        },
      };

      const resolved = configManager.resolveEnvVars(input);

      expect(resolved.token).toBe('test_value');
      expect(resolved.nested.key).toBe('test_value');
    });

    it('should handle multiple environment variables', () => {
      process.env.VAR1 = 'value1';
      process.env.VAR2 = 'value2';

      const input = {
        field1: '${VAR1}',
        field2: '${VAR2}',
      };

      const resolved = configManager.resolveEnvVars(input);

      expect(resolved.field1).toBe('value1');
      expect(resolved.field2).toBe('value2');
    });

    it('should leave non-env-var strings unchanged', () => {
      const input = {
        normal: 'regular_string',
        withBraces: 'string{with}braces',
        withDollar: 'price is $100',
      };

      const resolved = configManager.resolveEnvVars(input);

      expect(resolved.normal).toBe('regular_string');
      expect(resolved.withBraces).toBe('string{with}braces');
      expect(resolved.withDollar).toBe('price is $100');
    });

    it('should throw error for undefined environment variable', () => {
      const input = {
        token: '${UNDEFINED_VAR}',
      };

      expect(() => configManager.resolveEnvVars(input)).toThrow(
        'Environment variable UNDEFINED_VAR is not set'
      );
    });

    it('should handle nested objects', () => {
      process.env.NESTED_VAR = 'nested_value';

      const input = {
        level1: {
          level2: {
            level3: '${NESTED_VAR}',
          },
        },
      };

      const resolved = configManager.resolveEnvVars(input);

      expect(resolved.level1.level2.level3).toBe('nested_value');
    });

    it('should handle arrays', () => {
      process.env.ARRAY_VAR = 'array_value';

      const input = {
        items: ['${ARRAY_VAR}', 'static_value', '${ARRAY_VAR}'],
      };

      const resolved = configManager.resolveEnvVars(input);

      expect(resolved.items[0]).toBe('array_value');
      expect(resolved.items[1]).toBe('static_value');
      expect(resolved.items[2]).toBe('array_value');
    });
  });

  describe('validate', () => {
    it('should validate correct config structure', () => {
      const validConfig = {
        platforms: {
          'github-pages': {
            repo: 'user/blog',
            branch: 'gh-pages',
            token: 'ghp_test123',
          },
        },
        defaults: {
          imageFormat: 'svg' as const,
          cacheDir: '.cache',
          maxImageSize: 1000000,
          verbose: false,
        },
      };

      const result = configManager.validate(validConfig);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should reject config with missing required fields', () => {
      const invalidConfig = {
        platforms: {
          'github-pages': {
            repo: 'user/blog',
            // Missing token
          },
        },
      };

      const result = configManager.validate(invalidConfig);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject invalid image format', () => {
      const invalidConfig = {
        platforms: {},
        defaults: {
          imageFormat: 'jpg', // Should be 'svg' or 'png'
        },
      };

      const result = configManager.validate(invalidConfig);

      expect(result.success).toBe(false);
    });

    it('should allow empty platforms', () => {
      const minimalConfig = {
        platforms: {},
      };

      const result = configManager.validate(minimalConfig);

      expect(result.success).toBe(true);
    });
  });

  describe('getDefaults', () => {
    it('should return default configuration', () => {
      const defaults = ConfigManager.getDefaults();

      expect(defaults.defaults.imageFormat).toBe('svg');
      expect(defaults.defaults.cacheDir).toBe('./.mdx-publisher-cache');
      expect(defaults.defaults.maxImageSize).toBe(5242880);
      expect(defaults.defaults.verbose).toBe(false);
      expect(defaults.platforms).toEqual({});
    });
  });

  describe('integration', () => {
    it('should load, resolve, and validate config', async () => {
      process.env.GITHUB_TOKEN = 'ghp_integration_test';
      process.env.DEV_TO_API_KEY = 'devto_integration_test';
      process.env.HASHNODE_API_KEY = 'hashnode_integration_test';

      const configPath = path.join(FIXTURES_DIR, 'valid-config.json');
      const config = await configManager.loadFromFile(configPath);

      // Verify resolution
      expect(config.platforms['github-pages']?.token).toBe('ghp_integration_test');

      // Verify defaults
      expect(config.defaults.imageFormat).toBe('svg');

      // Verify structure
      expect(config.platforms['github-pages']?.repo).toBe('user/blog');
    });
  });
});
