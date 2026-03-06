# MDX Blog Publisher

> CLI tool to publish MDX blogs to multiple platforms (GitHub Pages, dev.to, Hashnode)

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org/)

## Features

- 📝 **Multi-Platform Publishing**: Publish to GitHub Pages, dev.to, and Hashnode from a single MDX source
- 📊 **Mermaid Diagrams**: Automatically converts Mermaid diagrams to high-quality PNG images with professional styling
- 🖼️ **Centralized Image Storage**: Store all images in a single GitHub repository with automatic uploads
- 🎨 **Image Management**: Handles cover images, inline assets, and static images with intelligent fallback
- 🔄 **Update Detection**: Detects existing posts and prompts for updates
- 📦 **Batch Operations**: Publish entire directories of blog posts
- ⚡ **Performance**: MD5-based caching for Mermaid diagrams, concurrent API requests
- 🔒 **Secure**: Environment variable-based secret management
- 🧪 **Well-Tested**: 80%+ test coverage

## Project Status

✅ **v1.0 Ready for Use**

- 315 tests passing (95%+ coverage)
- All three platforms implemented (GitHub Pages, dev.to, Hashnode)
- Centralized GitHub image storage with automatic uploads
- High-quality Mermaid diagram rendering (4x scale, professional styling)
- Full CLI with colored output, spinners, and batch operations
- Update detection with interactive prompts
- TypeScript build compiles successfully

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/mdx-publisher.git
cd mdx-publisher

# Install dependencies
npm install

# Build the project
npm run build
```

### Configuration

1. Create `.env` file:
```bash
GITHUB_TOKEN=ghp_your_github_token
GITHUB_STORAGE_TOKEN=ghp_your_storage_token
DEV_TO_API_KEY=your_devto_api_key
HASHNODE_API_KEY=your_hashnode_api_key
```

2. Create `.mdx-publisher.config.json`:
```json
{
  "imageStorage": {
    "repo": "username/cdn-repo",
    "branch": "main",
    "token": "${GITHUB_STORAGE_TOKEN}",
    "basePath": "blog-images",
    "baseUrl": "https://cdn.example.com"
  },
  "platforms": {
    "github-pages": {
      "repo": "username/blog",
      "branch": "gh-pages",
      "token": "${GITHUB_TOKEN}"
    },
    "devto": {
      "apiKey": "${DEV_TO_API_KEY}"
    },
    "hashnode": {
      "apiKey": "${HASHNODE_API_KEY}",
      "publicationId": "your-publication-id"
    }
  },
  "defaults": {
    "imageFormat": "svg",
    "cacheDir": "./.mdx-publisher-cache"
  }
}
```

**Note**: For detailed GitHub Pages setup instructions (repository creation, enabling Pages, token permissions), see the [GitHub Pages Setup](#github-pages-setup) section below.

### Usage

```bash
# Publish single file
mdx-publisher publish ./blog/my-post.mdx --platform github-pages

# Publish directory to multiple platforms
mdx-publisher publish ./blog --platform github-pages,dev.to,hashnode

# Publish to all configured platforms
mdx-publisher publish ./blog --platform all

# Publish with flags
mdx-publisher publish ./blog --platform dev.to --force --dry-run

# Include unpublished posts
mdx-publisher publish ./blog --platform hashnode --include-unpublished

# Verbose mode
mdx-publisher publish ./blog --platform github-pages --verbose
```

For more usage examples, see the [Usage](#usage) section below.

## GitHub Pages Setup

GitHub Pages is a free static site hosting service that turns your GitHub repository into a live website at `https://username.github.io/repository-name`.

### Step 1: Create a GitHub Repository

You have two options:

#### Option A: User/Organization Site (Recommended)
- **Repository name**: `username.github.io` (e.g., `johndoe.github.io`)
- **URL**: `https://username.github.io/`
- **Best for**: Personal blogs, portfolio sites

```bash
# Create repository at github.com
# Name it: username.github.io
```

#### Option B: Project Site
- **Repository name**: Any name (e.g., `my-blog`)
- **URL**: `https://username.github.io/my-blog/`
- **Best for**: Project documentation, secondary blogs

```bash
# Create repository at github.com
# Name it: my-blog (or any name)
```

### Step 2: Enable GitHub Pages

1. Go to your repository on GitHub
2. Click **Settings** → **Pages** (in sidebar)
3. Under **Source**, select:
   - **Branch**: `gh-pages` (or `main`)
   - **Folder**: `/ (root)`
4. Click **Save**
5. GitHub will show your site URL (e.g., `https://username.github.io/`)

### Step 3: Generate GitHub Personal Access Token

1. Go to https://github.com/settings/tokens
2. Click **"Generate new token"** → **"Fine-grained tokens"** (or use classic token)
3. Configure the token:
   - **Repository access**: Select your blog repository
   - **Permissions**:
     - **Contents**: Read and write
     - **Metadata**: Read-only
     - **Pages**: Read and write (optional, for deployment status)
4. Click **"Generate token"** and copy it

### Step 4: Configure MDX Publisher

Add to your `.env` file:
```bash
GITHUB_TOKEN=github_pat_xxxxxxxxxxxxx
```

Add to your `.mdx-publisher.config.json`:
```json
{
  "platforms": {
    "github-pages": {
      "repo": "username/blog-repo",
      "branch": "gh-pages",
      "token": "${GITHUB_TOKEN}"
    }
  }
}
```

### Configuration Options

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `repo` | string | ✅ | GitHub repository (format: `owner/repo`) |
| `branch` | string | ❌ | Target branch (default: `gh-pages`) |
| `token` | string | ✅ | GitHub personal access token |

### Step 5: Publish Your Blog

```bash
# Publish single post
npx mdx-publisher publish ./blog/my-post.mdx --platform github-pages

# Publish entire directory
npx mdx-publisher publish ./blog --platform github-pages

# Publish with verbose output
npx mdx-publisher publish ./blog --platform github-pages --verbose
```

### How It Works

1. **MDX Publisher** reads your MDX files with frontmatter
2. Converts **Mermaid diagrams** to images (PNG or SVG)
3. Processes **static images** (uploads to storage or commits to repo)
4. Generates **HTML files** with proper styling
5. **Commits and pushes** to your `gh-pages` branch (or configured branch)
6. **GitHub Pages** automatically deploys the changes

### Repository Structure After Publishing

```
your-repo/
├── gh-pages branch/
│   ├── index.html
│   ├── posts/
│   │   ├── my-first-post.html
│   │   └── another-post.html
│   ├── images/
│   │   └── mermaid-diagrams/
│   └── assets/
│       └── styles.css
```

### Custom Domain Setup (Optional)

1. **Buy a domain** (e.g., from Namecheap, Google Domains)
2. **Add DNS records** in your domain registrar:
   - Type: `A`
   - Host: `@`
   - Value:
     - `185.199.108.153`
     - `185.199.109.153`
     - `185.199.110.153`
     - `185.199.111.153`
3. **Add CNAME record**:
   - Type: `CNAME`
   - Host: `www`
   - Value: `username.github.io`
4. **Configure in GitHub**:
   - Go to **Settings** → **Pages**
   - Under **Custom domain**, enter your domain (e.g., `myblog.com`)
   - Check **"Enforce HTTPS"**

### Troubleshooting

#### Site not updating after publish
- Check the **Actions** tab in your GitHub repository for build errors
- Ensure GitHub Pages is enabled in repository settings
- Hard refresh your browser (`Ctrl+Shift+R` or `Cmd+Shift+R`)
- GitHub Pages cache can take 5-10 minutes to update

#### 404 errors on page navigation
- For project sites (`username.github.io/repo-name/`), ensure all links include the base path
- Check that files were committed to the correct branch (`gh-pages` or `main`)

#### Permission denied errors
- Verify your GitHub token has `Contents: Read and write` permission
- Check that the token has access to the target repository
- Token may have expired - generate a new one

#### Images not loading
- If using image storage, verify the storage repository is public
- Check that image URLs are accessible: `https://raw.githubusercontent.com/...`
- Clear browser cache and hard refresh

### Best Practices

- ✅ Use `gh-pages` branch for deployment (keeps source code separate from published site)
- ✅ Enable HTTPS in GitHub Pages settings (security and SEO)
- ✅ Use custom domain for professional appearance
- ✅ Add a `CNAME` file in repository root for custom domain persistence
- ✅ Use image storage for consistent image URLs across platforms
- ✅ Test locally before publishing (preview with `--dry-run` flag)

### Example Workflow

```bash
# 1. Create repository: username.github.io
# 2. Enable GitHub Pages (Settings → Pages → Branch: gh-pages)
# 3. Generate token with Contents permission
# 4. Add token to .env file

# 5. Publish blog
npx mdx-publisher publish ./content/blog --platform github-pages

# 6. Visit your site
# https://username.github.io
```

### Resources

- [GitHub Pages Documentation](https://docs.github.com/en/pages)
- [Custom Domain Setup Guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site)
- [Troubleshooting GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/troubleshooting-404-errors-for-github-pages-sites)

## Image Storage Setup

MDX Publisher supports centralized image storage via GitHub for all your Mermaid diagrams and static images. This ensures consistent URLs across all publishing platforms.

### Why Use Image Storage?

- **Single source of truth**: All images stored in one GitHub repository
- **Consistent URLs**: Same image URLs across all platforms (dev.to, GitHub Pages, Hashnode)
- **CDN support**: Use custom CDN URLs for faster image delivery
- **Automatic uploads**: Mermaid diagrams and static images uploaded automatically
- **Better readability**: High-quality PNG generation with professional styling

### Setup Instructions

#### 1. Create a GitHub Repository for Images

```bash
# Create a new public repository (e.g., "username/cdn-repo")
# This will store all your blog images
```

#### 2. Generate GitHub Personal Access Token

1. Go to https://github.com/settings/tokens
2. Click **"Generate new token"** → **"Fine-grained tokens"**
3. Configure the token:
   - **Repository access**: Select your image storage repository
   - **Permissions**: Contents → **Read and write**
4. Click **"Generate token"** and copy it

#### 3. Configure Image Storage

Add to your `.env` file:
```bash
GITHUB_STORAGE_TOKEN=github_pat_xxxxxxxxxxxxx
```

Add to your `.mdx-publisher.config.json`:
```json
{
  "imageStorage": {
    "repo": "username/cdn-repo",
    "branch": "main",
    "token": "${GITHUB_STORAGE_TOKEN}",
    "basePath": "blog-images",
    "baseUrl": "https://cdn.example.com"
  }
}
```

### Configuration Options

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `repo` | string | ✅ | GitHub repository (format: `owner/repo`) |
| `branch` | string | ❌ | Branch name (default: `main`) |
| `token` | string | ✅ | GitHub personal access token |
| `basePath` | string | ❌ | Directory path in repo (default: `images`) |
| `baseUrl` | string | ❌ | Custom CDN URL (optional) |

### How It Works

1. **Mermaid diagrams** are automatically converted to high-quality PNG images (4x scale, 18px fonts, professional styling)
2. **Static images** in your MDX (e.g., `![alt](./image.png)`) are uploaded to GitHub storage
3. All image references are replaced with GitHub URLs (or custom CDN if configured)
4. Images are cached locally (`.mdx-publisher-cache/`) to avoid re-uploading

### Image URL Format

**Without custom CDN:**
```
https://raw.githubusercontent.com/username/cdn-repo/main/blog-images/filename.png
```

**With custom CDN:**
```
https://cdn.example.com/blog-images/filename.png
```

### Fallback Behavior

If `imageStorage` is **not configured**, the tool automatically falls back to each platform's native image upload API:
- **dev.to**: Uses Dev.to's `/images` endpoint
- **GitHub Pages**: Commits images directly to the repository
- **Hashnode**: Uses Hashnode's image upload API

### Mermaid Quality Settings

The tool generates high-quality Mermaid diagrams with:
- **4x scale factor** for crisp text and sharp edges
- **18px font size** (50% larger than default)
- **Professional color theme** (blue/purple/cyan palette)
- **80px node spacing** for better readability
- **2000px max width** for detailed diagrams
- **White text on dark backgrounds** for proper contrast

To customize Mermaid styling, edit `mermaid-config.json` in your project root.

## MDX Format

MDX files should have YAML frontmatter:

```markdown
---
title: "My Blog Post"
description: "A great post about programming"
date: "2026-02-27"
author: "John Doe"
tags: ["AI", "Programming"]
coverImage: "cover.svg"
published: true
---

# My Blog Post

Content here...

<Mermaid chart={`
graph TD
    A[Start] --> B[Process]
    B --> C[End]
`} />
```

### Frontmatter Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `title` | string | ✅ | Post title |
| `description` | string | ✅ | Short description (2-3 sentences) |
| `date` | string | ✅ | Publication date (YYYY-MM-DD) |
| `author` | string | ❌ | Author name |
| `tags` | string[] | ❌ | Topic tags |
| `coverImage` | string | ❌ | Cover image filename |
| `published` | boolean | ❌ | Publication status (default: false) |
| `relatedPosts` | string[] | ❌ | Related post slugs |

## Documentation

### For Users
- [System Design](documents/design.md) - Comprehensive system architecture and data flow
- [Architecture Decisions](documents/architecture.md) - ADRs for key technical decisions
- [API Documentation](documents/api.md) - Platform API reference and examples

### For AI Agents & Developers
- **[AGENTS.md](AGENTS.md)** - Development guidelines for AI agents working on this codebase
- **[CLAUDE.md](CLAUDE.md)** - Claude Code-specific workflow and patterns
- Read these first before contributing or making changes!

## Development

### Project Structure

```
mdx-publisher/
├── documents/           # Design documentation
├── src/
│   ├── cli/            # CLI commands
│   ├── core/           # Core logic (parser, renderer, publisher)
│   ├── platforms/      # Platform adapters
│   ├── config/         # Configuration management
│   └── types/          # TypeScript types
├── tests/
│   ├── unit/           # Unit tests
│   ├── integration/    # Integration tests
│   └── fixtures/       # Test fixtures
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

### Scripts

```bash
# Development
npm run dev              # Run in development mode
npm run build            # Build TypeScript to JavaScript

# Testing
npm test                 # Run all tests
npm run test:unit        # Run unit tests only
npm run test:integration # Run integration tests only
npm run test:watch       # Run tests in watch mode
npm run test:coverage    # Generate coverage report
npm run test:ui          # Open Vitest UI

# Linting & Formatting
npm run lint             # Lint code
npm run lint:fix         # Fix linting issues
npm run format           # Format code with Prettier
npm run format:check     # Check formatting
```

### Running Tests

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run specific test file
npx vitest tests/unit/parser/MDXParser.test.ts

# Run tests in watch mode
npm run test:watch
```

### Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests (`npm test`)
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

## Architecture Highlights

### Publishing Pipeline
```
MDX File → Parser → Renderer → Platform Adapter → Published
```

### Key Design Decisions
- **Factory Pattern**: Easy to add new platforms
- **MD5 Hash Caching**: 10x faster batch publishing
- **Layered Architecture**: Clear separation of concerns
- **Environment Variables**: Secure secret management
- **Zod Validation**: Type-safe frontmatter validation

See [Architecture Decisions](documents/architecture.md) for detailed ADRs.

## API Tokens

Generate API tokens from:
- **GitHub** (for publishing): https://github.com/settings/tokens (scope: `repo`)
- **GitHub** (for image storage): https://github.com/settings/tokens (fine-grained token with `Contents: Read and write` permission)
- **Dev.to**: https://dev.to/settings/extensions
- **Hashnode**: https://hashnode.com/settings/developer

⚠️ **Security**: Never commit API tokens to git. Use `.env` file (git-ignored).

**Note**: You can use the same GitHub token for both publishing and image storage, or create separate tokens for better security isolation.

## Troubleshooting

### Puppeteer Installation Issues

If Mermaid rendering fails with Puppeteer errors:

```bash
# Reinstall Puppeteer with Chrome
npm install @mermaid-js/mermaid-cli --force

# Or use system Chrome
export PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
export PUPPETEER_EXECUTABLE_PATH=/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome
```

### Rate Limiting

Platform API rate limits:
- **GitHub**: Max 5,000 requests/hour (authenticated)
- **Dev.to**: Max ~10 requests/second
- **Hashnode**: Max ~100 requests/minute

#### Automatic Rate Limit Handling

The tool automatically handles rate limits when publishing multiple posts:

**Default Behavior (Batch Publishing):**
- **3-second delay** between each post
- **Automatic retry** with exponential backoff when rate limit is hit
- **Max 3 retry attempts** per post with delays: 30s → 60s → 120s

**What You'll See:**
```bash
✔ Published: "My First Post"
⏱️  Waiting 3s before next request...
⚠️  Rate limit hit for "My Second Post". Retrying in 30s (attempt 1/3)...
✔ Published: "My Second Post"
```

**Batch Publishing Example:**
```bash
# Publishes 14 posts with automatic rate limiting
npx mdx-publisher publish ./blog --platform dev.to

# Expected time: ~14 posts × 3s = ~42 seconds (plus processing time)
```

**Why 3 Seconds?**
- Balances speed with reliability
- If rate limit is hit, automatic retry kicks in with longer delays (30s, 60s, 120s)
- Most batches complete quickly without hitting limits

**Handling Rate Limit Errors:**
If you still hit rate limits despite delays:
1. Tool automatically retries with increasing delays (30s, 60s, 120s)
2. Failed posts are reported in the error summary
3. You can retry failed posts after waiting: `npx mdx-publisher publish ./blog/failed-post.mdx --platform dev.to`

## License

This project is licensed under the GNU General Public License v3.0 - see the [LICENSE](LICENSE) file for details.

## Roadmap

### v1.0 (Current)
- ✅ Multi-platform publishing (GitHub Pages, dev.to, Hashnode)
- ✅ High-quality Mermaid diagram rendering with professional styling
- ✅ Centralized GitHub image storage with automatic uploads
- ✅ Batch operations with concurrent publishing
- ✅ Update detection with interactive prompts

### v2.0 (Future)
- Plugin system for custom platforms
- Content transformers (pre/post-processing hooks)
- CI/CD integration (GitHub Actions templates)
- Analytics integration
- SEO optimization

## Acknowledgments

- [MDX](https://mdxjs.com/) - Markdown with JSX
- [Mermaid](https://mermaid.js.org/) - Diagram and flowchart library
- [Commander.js](https://github.com/tj/commander.js/) - CLI framework
- [Zod](https://zod.dev/) - TypeScript-first validation

## Support

- 📖 [Documentation](documents/)
- 🐛 [Issue Tracker](https://github.com/yourusername/mdx-publisher/issues)
- 💬 [Discussions](https://github.com/yourusername/mdx-publisher/discussions)

---

**Built with ❤️ using TypeScript and Node.js**
