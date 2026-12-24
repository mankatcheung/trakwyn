import { ContentMarkdown } from '#/components/ContentMarkdown';
import { guideImageUrl } from '#/lib/guides';

export {
  CONTENT_IMAGE_HEIGHT as GUIDE_IMAGE_HEIGHT,
  CONTENT_IMAGE_WIDTH as GUIDE_IMAGE_WIDTH,
} from '#/components/ContentMarkdown';

interface GuideMarkdownProps {
  slug: string;
  children: string;
}

/**
 * Renders a guide's Markdown, with its images from the guide's own folder.
 *
 * @category Marketing
 */
export function GuideMarkdown({ slug, children }: GuideMarkdownProps) {
  return <ContentMarkdown imageUrl={(src) => guideImageUrl(slug, src)}>{children}</ContentMarkdown>;
}
