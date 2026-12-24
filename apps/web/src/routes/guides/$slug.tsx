import { createFileRoute, notFound } from '@tanstack/react-router';
import { guidePath } from '#/lib/guideFeeds';
import { getGuide } from '#/lib/guides';
import { marketingHead } from '#/lib/seo';
import { GuidePage } from '../../features/guides/pages/GuidePage';

export const Route = createFileRoute('/guides/$slug')({
  beforeLoad: ({ params }) => {
    if (!getGuide(params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const guide = getGuide(params.slug);
    if (!guide) return {};
    const { title, description } = guide.frontmatter;
    return marketingHead({
      path: guidePath(guide.slug),
      type: 'article',
      title: `${title} — Trakwyn`,
      description,
    });
  },
  component: GuideRoute,
});

function GuideRoute() {
  const { slug } = Route.useParams();
  const guide = getGuide(slug);
  if (!guide) throw notFound();
  return <GuidePage guide={guide} />;
}
