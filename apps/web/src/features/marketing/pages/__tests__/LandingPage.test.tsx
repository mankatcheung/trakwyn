import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CLIPPER_WEB_STORE_URL } from '#/constants';
import type { Testimonial } from '#/features/marketing/lib/testimonials';

const { mockHasSessionCookie, mockNavigate } = vi.hoisted(() => ({
  mockHasSessionCookie: vi.fn(),
  mockNavigate: vi.fn(),
}));

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => options,
  useNavigate: () => mockNavigate,
  Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick?: () => void }) => (
    <a href={to} onClick={onClick}>
      {children}
    </a>
  ),
}));

const { mockCapture } = vi.hoisted(() => ({ mockCapture: vi.fn() }));
vi.mock('#/lib/analytics/analytics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#/lib/analytics/analytics')>()),
  captureEvent: mockCapture,
}));

vi.mock('#/graphql/client', () => ({
  hasSessionCookie: mockHasSessionCookie,
}));

// Empty unless a test adds an entry, so the page's tests do not depend on who is quoted.
const { testimonials } = vi.hoisted(() => ({ testimonials: [] as Testimonial[] }));
vi.mock('#/features/marketing/lib/testimonials', () => ({ TESTIMONIALS: testimonials }));

vi.mock('#/lib/theme', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));

vi.mock('#/lib/i18n', () => ({
  LOCALE_OPTIONS: [{ value: 'en', label: 'English' }],
  useLocale: () => ({
    locale: 'en',
    setLocale: vi.fn(),
    t: (key: string) =>
      ({
        'landing.signIn': 'Sign in',
        'landing.goDashboard': 'Go to dashboard',
        'landing.startFree': 'Start for free',
        'landing.passesNote':
          "Need Pro only for your search? A 3- or 6-month pass ends on its own, so there is nothing to cancel once you're hired.",
        'landing.heroTitleLine1': 'Track every application.',
        'landing.heroTitleLine2': 'Tailor every resume.',
        'landing.heroDescription':
          'Save jobs from any posting with one click, keep every application on one board, and get a resume tailored to each role from your own experience, plus a cover letter when they ask for one. Free to start.',
        'landing.heroTrustLine': 'Free plan · No credit card',
        'landing.features': 'Features',
        'landing.tracking': 'Application tracking',
        'landing.assistant': 'AI assistant',
        'landing.resumeCoverLetters': 'Resume & cover letters',
        'landing.analytics': 'Analytics & insights',
      })[key] ?? key,
  }),
}));

import { LandingPage } from '../LandingPage';
import userEvent from '@testing-library/user-event';

describe('LandingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    testimonials.length = 0;
  });

  it('shows dashboard links when rendered while a session exists', () => {
    mockHasSessionCookie.mockReturnValue(true);

    render(<LandingPage />);

    expect(screen.getAllByRole('link', { name: 'Go to dashboard' })).toHaveLength(3);
    expect(screen.queryAllByRole('link', { name: 'Sign in' })).toHaveLength(0);
    screen
      .getAllByRole('link', { name: 'Go to dashboard' })
      .forEach((link) => expect(link).toHaveAttribute('href', '/dashboard'));
  });

  it('reports which register CTA was clicked and where it sits', async () => {
    mockHasSessionCookie.mockReturnValue(false);
    const user = userEvent.setup();
    render(<LandingPage />);

    // One label everywhere (JEF-518), so the CTAs are told apart by position:
    // desktop header, mobile header, hero, AI demo, closing band.
    const ctas = screen.getAllByRole('link', { name: 'Start for free' });
    expect(ctas).toHaveLength(5);
    for (const cta of ctas) await user.click(cta);

    expect(mockCapture.mock.calls).toEqual([
      ['marketing_cta_clicked', { cta: 'get_started', location: 'header' }],
      ['marketing_cta_clicked', { cta: 'get_started', location: 'header_mobile' }],
      ['marketing_cta_clicked', { cta: 'start_free', location: 'hero' }],
      ['marketing_cta_clicked', { cta: 'start_free', location: 'ai_demo' }],
      ['marketing_cta_clicked', { cta: 'get_started_free', location: 'closing' }],
    ]);
  });

  it('puts what users say between the board and the resume sample (JEF-516)', () => {
    mockHasSessionCookie.mockReturnValue(false);
    testimonials.push({
      id: 'one',
      name: 'Test entry',
      writtenIn: 'en',
      source: 'message',
      agreedOn: '2026-12-01',
    });

    render(<LandingPage />);

    const board = screen.getAllByAltText('screenshots.board.alt')[0].closest('section')!;
    const proof = screen.getByRole('region', { name: 'landing.proof.title' });
    const demo = screen.getByRole('region', { name: 'landing.aiDemo.title' });
    expect(within(proof).getByText('Test entry')).toBeVisible();
    expect(board.nextElementSibling).toBe(proof);
    expect(proof.nextElementSibling).toBe(demo);
  });

  it('goes straight from the board to the resume sample without a quote (JEF-516)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const board = screen.getAllByAltText('screenshots.board.alt')[0].closest('section')!;
    expect(screen.queryByRole('region', { name: 'landing.proof.title' })).not.toBeInTheDocument();
    expect(board.nextElementSibling).toBe(
      screen.getByRole('region', { name: 'landing.aiDemo.title' }),
    );
  });

  it('shows the posting → resume sample after the board and before the feature cards (JEF-517)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const demo = screen.getByRole('region', { name: 'landing.aiDemo.title' });
    // The hero board screenshot comes first; the feature rows repeat it later.
    const board = screen.getAllByAltText('screenshots.board.alt')[0];
    const features = screen.getAllByTestId('feature-row')[3];
    expect(board.compareDocumentPosition(demo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(demo.compareDocumentPosition(features)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('puts How it works directly after the AI demo, before the feature cards (JEF-677)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const demo = screen.getByRole('region', { name: 'landing.aiDemo.title' });
    const heading = screen.getByRole('heading', { name: 'landing.getStartedMinutes' });
    const stepsSection = heading.closest('section')!;
    const features = screen.getAllByTestId('feature-row')[0];
    expect(demo.nextElementSibling).toBe(stepsSection);
    expect(heading.compareDocumentPosition(features)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(stepsSection).getAllByRole('listitem')).toHaveLength(4);
  });

  it('ends the page on the one closing sign-up call to action (JEF-677)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const faq = screen.getByRole('region', { name: 'faq.title' });
    const closing = screen.getAllByRole('link', { name: 'Start for free' }).at(-1)!;
    const pricing = screen.getByRole('link', { name: 'landing.seePricing' });
    expect(faq.compareDocumentPosition(pricing)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(faq.compareDocumentPosition(closing)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(closing.closest('main')?.lastElementChild).toContainElement(closing);
  });

  it('marks the hero board screenshot high priority, lazy (the head preloads it), with its size set (JEF-530, JEF-682)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const [light, dark] = screen.getAllByAltText('screenshots.board.alt');
    // Neither is eager: a hidden eager image is still fetched.
    expect(light).toHaveAttribute('loading', 'lazy');
    expect(dark).toHaveAttribute('loading', 'lazy');
    for (const img of [light, dark]) {
      expect(img).toHaveAttribute('fetchpriority', 'high');
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
    }
  });

  it('shows the hero board wide on a desktop and as a framed phone below sm', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const [light] = screen.getAllByAltText('screenshots.board.alt');
    expect(light.closest('.max-w-6xl')).not.toBeNull();
    expect(light).toHaveClass('w-72', 'border-8', 'sm:w-full');
  });

  it('mentions the self-ending passes once, by the closing CTA', () => {
    mockHasSessionCookie.mockReturnValue(false);
    render(<LandingPage />);
    expect(screen.getAllByText(/ends on its own/)).toHaveLength(1);
  });

  it('leads with the track-and-tailor headline and a no-card trust line', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Track every application.');
    expect(heading).toHaveTextContent('Tailor every resume.');
    expect(screen.getByText(/Save jobs from any posting with one click/)).toBeInTheDocument();
    expect(screen.getByText('Free plan · No credit card')).toBeInTheDocument();
  });

  it('keeps sign-in links for logged-out users', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    expect(screen.getAllByRole('link', { name: 'Sign in' })).toHaveLength(3);
    expect(screen.queryAllByRole('link', { name: 'Go to dashboard' })).toHaveLength(0);
    screen
      .getAllByRole('link', { name: 'Sign in' })
      .forEach((link) => expect(link).toHaveAttribute('href', '/login'));
  });

  it('links to the Privacy Policy and Terms of Service in the footer', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    expect(screen.getByRole('link', { name: 'auth.privacyPolicy' })).toHaveAttribute(
      'href',
      '/privacy',
    );
    expect(screen.getByRole('link', { name: 'auth.termsOfService' })).toHaveAttribute(
      'href',
      '/terms',
    );
  });

  it('links Features in the header to /features (JEF-228)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    expect(screen.getByRole('link', { name: 'Features' })).toHaveAttribute('href', '/features');
  });

  it('shows the four features as rows in the footer order, each with a screenshot and a /features/* link (JEF-529)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const rows = screen.getAllByTestId('feature-row');
    expect(rows).toHaveLength(4);
    const expected = [
      [
        'Application tracking',
        '/features/tracking',
        'screenshots.cropBoardColumns.alt',
        'tracking',
      ],
      [
        'AI assistant',
        '/features/ai-assistant',
        'screenshots.cropAssistantReply.alt',
        'aiAssistant',
      ],
      [
        'Resume & cover letters',
        '/features/resume-cover-letter',
        'screenshots.cropResumeEditor.alt',
        'resumeCoverLetter',
      ],
      [
        'Analytics & insights',
        '/features/analytics',
        'screenshots.cropStageFunnel.alt',
        'analytics',
      ],
    ] as const;
    expected.forEach(([title, href, alt, linkKey], i) => {
      const row = within(rows[i]);
      expect(row.getByRole('heading', { name: new RegExp(title) })).toBeInTheDocument();
      expect(
        row.getByRole('link', { name: new RegExp(`features\\.index\\.${linkKey}\\.linkLabel`) }),
      ).toHaveAttribute('href', href);
      expect(row.getAllByAltText(alt)).toHaveLength(2);
    });
  });

  it('shows the full app once, in the hero, and crops in the feature rows (JEF-684)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    // The hero's board is the only full-app screenshot: light and dark variants of one image.
    expect(screen.getAllByAltText('screenshots.board.alt')).toHaveLength(2);
    for (const full of ['assistant', 'resume', 'analytics', 'applicationDetail']) {
      expect(screen.queryAllByAltText(`screenshots.${full}.alt`)).toHaveLength(0);
    }
  });

  it('never gives two links the same text when they go to different places (JEF-680)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const hrefsByName = new Map<string, Set<string | null>>();
    screen.getAllByRole('link').forEach((link) => {
      const name = (link.textContent ?? '').trim();
      hrefsByName.set(name, (hrefsByName.get(name) ?? new Set()).add(link.getAttribute('href')));
    });
    const clashes = [...hrefsByName].filter(([, hrefs]) => hrefs.size > 1).map(([name]) => name);
    expect(clashes).toEqual([]);
    expect(screen.queryByRole('link', { name: 'landing.learnMore' })).toBeNull();
  });

  it('alternates the side of the screenshot and tags only analytics as Pro (JEF-529)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const rows = screen.getAllByTestId('feature-row');
    expect(rows[0].querySelector('.lg\\:order-1')).toBeNull();
    expect(rows[1].querySelector('.lg\\:order-1')).not.toBeNull();
    expect(rows[2].querySelector('.lg\\:order-1')).toBeNull();
    expect(rows[3].querySelector('.lg\\:order-1')).not.toBeNull();
    expect(within(rows[3]).getByText('plan.badgePro')).toBeInTheDocument();
    expect(within(rows[0]).queryByText('plan.badgePro')).toBeNull();
  });

  it('offers the Clipper after the feature cards (JEF-424)', () => {
    mockHasSessionCookie.mockReturnValue(false);

    render(<LandingPage />);

    const clipper = screen.getByRole('region', { name: 'landing.clipper.title' });
    expect(within(clipper).getByRole('link', { name: 'landing.clipper.cta' })).toHaveAttribute(
      'href',
      CLIPPER_WEB_STORE_URL,
    );
    const features = screen.getAllByTestId('feature-row')[3];
    expect(features.compareDocumentPosition(clipper)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('answers four questions before the closing call to action, with FAQPage JSON-LD (JEF-519)', () => {
    mockHasSessionCookie.mockReturnValue(false);
    const { container } = render(<LandingPage />);

    const ids = ['free', 'privacy', 'clipper', 'mobile'];
    for (const id of ids) expect(screen.getByTestId(`faq-${id}`)).not.toHaveAttribute('open');
    const faq = screen.getByRole('region', { name: 'faq.title' });
    const closing = screen.getAllByRole('link', { name: 'Start for free' }).at(-1)!;
    expect(faq.compareDocumentPosition(closing) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const faqScript = [...container.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => JSON.parse(s.textContent ?? '{}') as { '@type': string; mainEntity?: unknown[] })
      .find((d) => d['@type'] === 'FAQPage');
    expect(faqScript?.mainEntity).toHaveLength(ids.length);
  });

  it('describes the app and its organization in JSON-LD (JEF-718)', () => {
    mockHasSessionCookie.mockReturnValue(false);
    const { container } = render(<LandingPage />);

    const graph = [...container.querySelectorAll('script[type="application/ld+json"]')]
      .map((s) => JSON.parse(s.textContent ?? '{}') as { '@graph'?: Record<string, unknown>[] })
      .find((d) => d['@graph'])?.['@graph'];
    const app = graph?.find((n) => n['@type'] === 'SoftwareApplication');
    const org = graph?.find((n) => n['@type'] === 'Organization');

    expect(app).toMatchObject({
      operatingSystem: 'Web, iOS, Android, Chrome',
      offers: { '@type': 'AggregateOffer', lowPrice: '0', highPrice: '49', priceCurrency: 'USD' },
    });
    expect(app?.featureList).toHaveLength(4);
    expect(app?.screenshot).toMatch(/\.webp$/);
    expect(app).not.toHaveProperty('aggregateRating');
    expect(org).toMatchObject({
      name: 'Trakwyn',
      url: 'https://www.trakwyn.com',
      logo: 'https://www.trakwyn.com/logo512.png',
      sameAs: [],
    });
  });

  describe('logged-in landing behaviour (JEF-236)', () => {
    it('never navigates away on mount, even when a session already exists', () => {
      // JEF-213 forced logged-in visitors from `/` over to /dashboard;
      // JEF-236 removed that. The landing page is content, not a gate — a
      // signed-in visitor reads it like anyone else and leaves via the
      // ordinary "Go to dashboard" link.
      mockHasSessionCookie.mockReturnValue(true);

      render(<LandingPage />);

      expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('leaves logged-out visitors alone as well', () => {
      mockHasSessionCookie.mockReturnValue(false);

      render(<LandingPage />);

      expect(mockNavigate).not.toHaveBeenCalled();
    });
  });
});
