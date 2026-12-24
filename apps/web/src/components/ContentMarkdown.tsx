import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** Every image in `content/` is exported at this size (16:10); tests enforce it. */
export const CONTENT_IMAGE_WIDTH = 1600;
export const CONTENT_IMAGE_HEIGHT = 1000;

interface ContentMarkdownProps {
  /** The URL of a relative image such as `./x.webp`, or undefined when there is no such file. */
  imageUrl: (src: string) => string | undefined;
  children: string;
}

function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}

/**
 * Renders the Markdown of a guide or an article with the typography styles.
 *
 * The `img` override below is the only place a relative `./x.webp` becomes a
 * URL. Moving the screenshots to an image host later changes this function
 * and nothing else.
 *
 * @category Marketing
 */
export function ContentMarkdown({ imageUrl, children }: ContentMarkdownProps) {
  const components: Components = {
    img: ({ src, alt }) => {
      const resolved = typeof src === 'string' ? imageUrl(src) : undefined;
      if (!resolved) return null;
      return (
        <img
          src={resolved}
          alt={alt ?? ''}
          width={CONTENT_IMAGE_WIDTH}
          height={CONTENT_IMAGE_HEIGHT}
          loading="lazy"
          decoding="async"
          className="h-auto w-full rounded-xl border border-stone-200 shadow-sm dark:border-stone-800"
        />
      );
    },
    a: ({ href, children: label }) =>
      href && isExternal(href) ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      ) : (
        <a href={href}>{label}</a>
      ),
  };

  return (
    <div className="prose max-w-none prose-stone prose-headings:font-medium prose-strong:font-medium prose-code:font-medium dark:prose-invert">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
