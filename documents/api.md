# MDX Blog Publisher - Platform API Documentation

## Overview

This document provides detailed information about the APIs used by each publishing platform, including endpoints, authentication, request/response formats, rate limits, and error handling.

---

## GitHub Pages

### Overview
GitHub Pages publishing works by committing HTML files and images to a specific branch (typically `gh-pages`) in a GitHub repository.

### API
**GitHub REST API v3**
- Base URL: `https://api.github.com`
- Documentation: https://docs.github.com/en/rest

### Authentication

**Personal Access Token** (Classic)
```bash
# Generate token at: https://github.com/settings/tokens
# Required scopes: repo (full control of private repositories)

export GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

```typescript
import { Octokit } from '@octokit/rest';

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN
});
```

### Key Endpoints

#### 1. Get Repository Content
**Check if file exists** in branch

```http
GET /repos/{owner}/{repo}/contents/{path}?ref={branch}
```

**Request**:
```typescript
const response = await octokit.repos.getContent({
  owner: 'username',
  repo: 'blog',
  path: 'posts/my-post.html',
  ref: 'gh-pages'
});
```

**Response** (file exists):
```json
{
  "name": "my-post.html",
  "path": "posts/my-post.html",
  "sha": "3d21ec53a331a6f037a91c368710b99387d012c1",
  "size": 5362,
  "url": "https://api.github.com/repos/username/blog/contents/posts/my-post.html",
  "html_url": "https://github.com/username/blog/blob/gh-pages/posts/my-post.html",
  "git_url": "https://api.github.com/repos/username/blog/git/blobs/3d21ec53a331a6f037a91c368710b99387d012c1",
  "download_url": "https://raw.githubusercontent.com/username/blog/gh-pages/posts/my-post.html",
  "type": "file",
  "content": "PGh0bWw+Li4uPC9odG1sPg==",  // Base64 encoded
  "encoding": "base64",
  "_links": { ... }
}
```

**Response** (file not found):
```json
{
  "message": "Not Found",
  "documentation_url": "https://docs.github.com/rest/reference/repos#get-repository-content"
}
```

#### 2. Create or Update File
**Commit file to branch**

```http
PUT /repos/{owner}/{repo}/contents/{path}
```

**Request**:
```typescript
await octokit.repos.createOrUpdateFileContents({
  owner: 'username',
  repo: 'blog',
  path: 'posts/my-post.html',
  message: 'Publish: My Blog Post',
  content: Buffer.from(htmlContent).toString('base64'),
  branch: 'gh-pages',
  sha: existingSha  // Required for updates, omit for creates
});
```

**Response**:
```json
{
  "content": {
    "name": "my-post.html",
    "path": "posts/my-post.html",
    "sha": "7638417db6d59f3c431d3e1f261cc637155684cd",
    "size": 5362,
    ...
  },
  "commit": {
    "sha": "7638417db6d59f3c431d3e1f261cc637155684cd",
    "node_id": "MDY6Q29tbWl0...",
    "url": "https://api.github.com/repos/username/blog/git/commits/7638417db6d59f3c431d3e1f261cc637155684cd",
    "html_url": "https://github.com/username/blog/commit/7638417db6d59f3c431d3e1f261cc637155684cd",
    "author": {
      "name": "Your Name",
      "email": "you@example.com",
      "date": "2026-02-27T12:34:56Z"
    },
    "committer": { ... },
    "message": "Publish: My Blog Post"
  }
}
```

### Rate Limits
- **Authenticated**: 5,000 requests/hour
- **Unauthenticated**: 60 requests/hour

**Check Rate Limit**:
```typescript
const { data } = await octokit.rateLimit.get();
console.log(`Remaining: ${data.rate.remaining}/${data.rate.limit}`);
console.log(`Resets at: ${new Date(data.rate.reset * 1000)}`);
```

### Error Handling

```typescript
try {
  await octokit.repos.getContent({ ... });
} catch (error) {
  if (error.status === 404) {
    // File not found (new post)
  } else if (error.status === 401) {
    // Invalid or expired token
    console.error('GitHub authentication failed. Check GITHUB_TOKEN.');
  } else if (error.status === 403) {
    // Rate limit exceeded or insufficient permissions
    console.error('Rate limit exceeded or insufficient permissions.');
  } else if (error.status === 409) {
    // Conflict (file was modified, SHA mismatch)
    console.error('File was modified. Fetch latest SHA and retry.');
  } else {
    // Other errors
    console.error(`GitHub API error: ${error.message}`);
  }
}
```

### Implementation Notes

1. **Binary Content**: Always Base64 encode file content
2. **SHA Required for Updates**: Must provide current `sha` when updating existing files
3. **Commit Messages**: Use descriptive messages ("Publish: Post Title", "Update: Post Title")
4. **Images**: Commit images to `images/` or `assets/` directory, reference in HTML

---

## Dev.to (Forem API)

### Overview
Dev.to uses the Forem API for publishing articles programmatically.

### API
**Forem REST API v1**
- Base URL: `https://dev.to/api`
- Documentation: https://developers.forem.com/api/v1

### Authentication

**API Key** (generated from dev.to settings)
```bash
# Generate at: https://dev.to/settings/extensions
export DEV_TO_API_KEY=xxxxxxxxxxxxxxxxxxxx
```

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: 'https://dev.to/api',
  headers: {
    'api-key': process.env.DEV_TO_API_KEY,
    'Content-Type': 'application/json'
  }
});
```

### Key Endpoints

#### 1. Get User's Articles
**List all articles by authenticated user**

```http
GET /api/articles/me/all
```

**Request**:
```typescript
const response = await api.get('/articles/me/all');
```

**Response**:
```json
[
  {
    "type_of": "article",
    "id": 123456,
    "title": "My Blog Post",
    "description": "A great post about programming",
    "published": true,
    "published_at": "2026-02-20T10:00:00.000Z",
    "slug": "my-blog-post-1a2b",
    "path": "/username/my-blog-post-1a2b",
    "url": "https://dev.to/username/my-blog-post-1a2b",
    "comments_count": 5,
    "public_reactions_count": 42,
    "page_views_count": 1234,
    "published_timestamp": "2026-02-20T10:00:00.000Z",
    "body_markdown": "# My Blog Post\n\nContent here...",
    "positive_reactions_count": 42,
    "cover_image": "https://res.cloudinary.com/practicaldev/image/fetch/...",
    "tag_list": ["programming", "tutorial"],
    "canonical_url": "https://dev.to/username/my-blog-post-1a2b",
    "reading_time_minutes": 5,
    "user": {
      "name": "Your Name",
      "username": "username",
      "twitter_username": "username",
      "github_username": "username",
      "profile_image": "https://res.cloudinary.com/...",
      "profile_image_90": "https://res.cloudinary.com/..."
    },
    "organization": null
  }
]
```

#### 2. Create Article
**Publish new article**

```http
POST /api/articles
```

**Request**:
```typescript
const response = await api.post('/articles', {
  article: {
    title: 'My Blog Post',
    published: true,
    body_markdown: '# My Blog Post\n\nContent here...',
    tags: ['programming', 'tutorial', 'javascript'],
    series: null,
    canonical_url: 'https://yourblog.com/my-post',
    description: 'A great post about programming',
    main_image: 'https://your-cdn.com/cover.png',
    organization_id: null  // Optional: publish to organization
  }
});
```

**Request Body Schema**:
```typescript
interface CreateArticleRequest {
  article: {
    title: string;                    // Required, max 128 chars
    published: boolean;               // Required
    body_markdown: string;            // Required, markdown content
    tags?: string[];                  // Optional, max 4 tags
    series?: string;                  // Optional, series name
    canonical_url?: string;           // Optional, original URL
    description?: string;             // Optional, max 200 chars
    main_image?: string;              // Optional, cover image URL
    organization_id?: number;         // Optional, publish to org
  };
}
```

**Response**:
```json
{
  "type_of": "article",
  "id": 123456,
  "title": "My Blog Post",
  "description": "A great post about programming",
  "published": true,
  "published_at": "2026-02-27T12:34:56.000Z",
  "slug": "my-blog-post-abc123",
  "path": "/username/my-blog-post-abc123",
  "url": "https://dev.to/username/my-blog-post-abc123",
  ...
}
```

#### 3. Update Article
**Update existing article**

```http
PUT /api/articles/{id}
```

**Request**:
```typescript
await api.put(`/articles/${articleId}`, {
  article: {
    title: 'My Updated Blog Post',
    body_markdown: '# My Updated Blog Post\n\nUpdated content...',
    published: true
  }
});
```

**Note**: You can update any field from the create request. Omitted fields remain unchanged.

#### 4. Upload Image
**Upload image to Dev.to CDN**

```http
POST /api/images
```

**Request**:
```typescript
const formData = new FormData();
formData.append('image', fs.createReadStream('cover.png'));

const response = await axios.post('https://dev.to/api/images', formData, {
  headers: {
    'api-key': process.env.DEV_TO_API_KEY,
    ...formData.getHeaders()
  }
});

console.log(response.data.url);  // https://res.cloudinary.com/...
```

**Response**:
```json
{
  "url": "https://res.cloudinary.com/practicaldev/image/fetch/s--abc123--/c_imagga_scale,f_auto,fl_progressive,h_420,q_auto,w_1000/https://dev-to-uploads.s3.amazonaws.com/uploads/articles/abc123.png"
}
```

### Rate Limits
- **Anonymous**: Not allowed
- **Authenticated**: No explicit rate limit documented, but recommended:
  - Max 10 requests/second
  - Use exponential backoff on 429 responses

### Error Handling

```typescript
try {
  await api.post('/articles', { article });
} catch (error) {
  if (error.response) {
    const { status, data } = error.response;

    if (status === 401) {
      // Invalid API key
      console.error('Dev.to authentication failed. Check DEV_TO_API_KEY.');
    } else if (status === 422) {
      // Validation error
      console.error(`Validation error: ${JSON.stringify(data.error)}`);
      // Example: { "error": "Title can't be blank" }
    } else if (status === 429) {
      // Rate limit exceeded
      console.error('Rate limit exceeded. Retry after delay.');
    } else {
      console.error(`Dev.to API error: ${data.error || error.message}`);
    }
  }
}
```

### Implementation Notes

1. **Slug Generation**: Dev.to auto-generates slugs from titles
2. **Tags**: Max 4 tags, lowercase, alphanumeric + hyphens only
3. **Cover Image**: Upload image first, then use returned URL in article
4. **Canonical URL**: Use if the post was originally published elsewhere
5. **Series**: Group related articles under a series name

---

## Hashnode

### Overview
Hashnode uses a GraphQL API for all operations.

### API
**Hashnode GraphQL API**
- Endpoint: `https://gql.hashnode.com`
- Documentation: https://apidocs.hashnode.com/

### Authentication

**Personal Access Token**
```bash
# Generate at: https://hashnode.com/settings/developer
export HASHNODE_API_KEY=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

```typescript
import axios from 'axios';

async function graphql(query: string, variables: any = {}) {
  const response = await axios.post('https://gql.hashnode.com', {
    query,
    variables
  }, {
    headers: {
      'Authorization': process.env.HASHNODE_API_KEY,
      'Content-Type': 'application/json'
    }
  });

  if (response.data.errors) {
    throw new Error(response.data.errors[0].message);
  }

  return response.data;
}
```

### Key Operations

#### 1. Get User Publications
**Fetch publications owned by the user**

```graphql
query GetMyPublications {
  me {
    publications(first: 10) {
      edges {
        node {
          id
          title
          url
          about
        }
      }
    }
  }
}
```

**Request**:
```typescript
const response = await graphql(`
  query GetMyPublications {
    me {
      publications(first: 10) {
        edges {
          node {
            id
            title
            url
          }
        }
      }
    }
  }
`);
```

**Response**:
```json
{
  "data": {
    "me": {
      "publications": {
        "edges": [
          {
            "node": {
              "id": "abc123",
              "title": "My Tech Blog",
              "url": "https://myblog.hashnode.dev"
            }
          }
        ]
      }
    }
  }
}
```

#### 2. Get Post by Slug
**Check if post exists**

```graphql
query GetPost($slug: String!, $host: String!) {
  publication(host: $host) {
    post(slug: $slug) {
      id
      title
      slug
      publishedAt
      url
    }
  }
}
```

**Request**:
```typescript
const response = await graphql(`
  query GetPost($slug: String!, $host: String!) {
    publication(host: $host) {
      post(slug: $slug) {
        id
        title
        slug
      }
    }
  }
`, {
  slug: 'my-blog-post',
  host: 'myblog.hashnode.dev'
});
```

**Response** (post exists):
```json
{
  "data": {
    "publication": {
      "post": {
        "id": "post123",
        "title": "My Blog Post",
        "slug": "my-blog-post"
      }
    }
  }
}
```

**Response** (post not found):
```json
{
  "data": {
    "publication": {
      "post": null
    }
  }
}
```

#### 3. Create Draft
**Create draft post**

```graphql
mutation CreateDraft($input: CreateDraftInput!) {
  createDraft(input: $input) {
    draft {
      id
      title
      slug
    }
  }
}
```

**Request**:
```typescript
const response = await graphql(`
  mutation CreateDraft($input: CreateDraftInput!) {
    createDraft(input: $input) {
      draft {
        id
        title
        slug
      }
    }
  }
`, {
  input: {
    title: 'My Blog Post',
    contentMarkdown: '# My Blog Post\n\nContent here...',
    publicationId: 'pub123',
    tags: [
      { id: 'tag-id-1', name: 'Programming', slug: 'programming' },
      { id: 'tag-id-2', name: 'Tutorial', slug: 'tutorial' }
    ],
    coverImageOptions: {
      coverImageURL: 'https://your-cdn.com/cover.png'
    },
    subtitle: 'A great post about programming',
    slug: 'my-blog-post'  // Optional: custom slug
  }
});
```

**Response**:
```json
{
  "data": {
    "createDraft": {
      "draft": {
        "id": "draft123",
        "title": "My Blog Post",
        "slug": "my-blog-post"
      }
    }
  }
}
```

#### 4. Publish Draft
**Publish draft to make it public**

```graphql
mutation PublishDraft($input: PublishDraftInput!) {
  publishDraft(input: $input) {
    post {
      id
      title
      slug
      url
      publishedAt
    }
  }
}
```

**Request**:
```typescript
const response = await graphql(`
  mutation PublishDraft($input: PublishDraftInput!) {
    publishDraft(input: $input) {
      post {
        id
        title
        url
      }
    }
  }
`, {
  input: {
    draftId: 'draft123'
  }
});
```

**Response**:
```json
{
  "data": {
    "publishDraft": {
      "post": {
        "id": "post123",
        "title": "My Blog Post",
        "url": "https://myblog.hashnode.dev/my-blog-post"
      }
    }
  }
}
```

#### 5. Update Post
**Update existing published post**

```graphql
mutation UpdatePost($input: UpdatePostInput!) {
  updatePost(input: $input) {
    post {
      id
      title
      slug
    }
  }
}
```

**Request**:
```typescript
await graphql(`
  mutation UpdatePost($input: UpdatePostInput!) {
    updatePost(input: $input) {
      post {
        id
        title
      }
    }
  }
`, {
  input: {
    id: 'post123',
    title: 'My Updated Blog Post',
    contentMarkdown: '# My Updated Post\n\nUpdated content...'
  }
});
```

### Rate Limits
- **No explicit rate limit documented**
- Recommended: Max 100 requests/minute
- Use exponential backoff on errors

### Error Handling

```typescript
try {
  const response = await graphql(query, variables);
} catch (error) {
  if (error.response?.data?.errors) {
    const gqlError = error.response.data.errors[0];

    if (gqlError.message.includes('Unauthorized')) {
      console.error('Hashnode authentication failed. Check HASHNODE_API_KEY.');
    } else if (gqlError.message.includes('not found')) {
      console.error(`Resource not found: ${gqlError.message}`);
    } else if (gqlError.message.includes('already exists')) {
      console.error('Post with this slug already exists.');
    } else {
      console.error(`Hashnode API error: ${gqlError.message}`);
    }
  } else if (error.response?.status === 429) {
    console.error('Rate limit exceeded. Retry after delay.');
  } else {
    console.error(`Network error: ${error.message}`);
  }
}
```

### Implementation Notes

1. **Two-Step Publishing**: Must create draft, then publish (cannot publish directly)
2. **Tags**: Must provide both `id` and `slug`. Use tag search to find existing tags:
   ```graphql
   query SearchTags($query: String!) {
     searchTags(query: $query) {
       id
       name
       slug
     }
   }
   ```
3. **Cover Image**: Upload to your own CDN/hosting, provide URL
4. **Slug**: Auto-generated from title if not provided
5. **Publication ID**: Required for all post operations. Fetch from `me.publications` query

---

## Summary Table

| Platform | API Type | Auth Method | Rate Limit | Update Method |
|----------|----------|-------------|------------|---------------|
| **GitHub Pages** | REST | Personal Access Token | 5,000/hour | PUT (with SHA) |
| **Dev.to** | REST | API Key | ~10/second | PUT /articles/:id |
| **Hashnode** | GraphQL | Personal Access Token | ~100/minute | updatePost mutation |

---

## Common Error Codes

| Status | Meaning | Retry? |
|--------|---------|--------|
| 200 | Success | - |
| 201 | Created | - |
| 400 | Bad Request | No (fix request) |
| 401 | Unauthorized | No (fix API key) |
| 403 | Forbidden | No (check permissions) |
| 404 | Not Found | No (resource doesn't exist) |
| 409 | Conflict | Yes (with updated SHA) |
| 422 | Validation Error | No (fix request data) |
| 429 | Rate Limit | Yes (with exponential backoff) |
| 500 | Internal Server Error | Yes (temporary issue) |
| 502/503/504 | Service Unavailable | Yes (temporary issue) |

---

## Testing with Mock APIs

For unit tests, mock the API clients:

```typescript
// tests/unit/platforms/DevToPublisher.test.ts
import { vi } from 'vitest';
import axios from 'axios';

vi.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

mockedAxios.post.mockResolvedValue({
  data: {
    id: 123456,
    url: 'https://dev.to/username/my-post'
  }
});

// Now test DevToPublisher
const publisher = new DevToPublisher();
const result = await publisher.publish(content, config);
expect(result.url).toBe('https://dev.to/username/my-post');
```
