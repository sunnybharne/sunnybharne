import { getAllLearningLogs } from './learning';
import { getAllPosts } from './posts';
import articleOrder from '../data/article-order.json';

const articleRanks = new Map(articleOrder.map((slug, index) => [slug, index]));

export type ArticleSummary = {
  slug: string;
  href: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  readingTimeMinutes: number;
  kind: 'note' | 'article';
};

export async function getArticles(): Promise<ArticleSummary[]> {
  const [notes, posts] = await Promise.all([
    getAllLearningLogs({ includeDrafts: false }),
    getAllPosts({ includeDrafts: false }),
  ]);
  const noteSlugs = new Set(notes.map((note) => note.slug));
  const duplicateSlug = posts.find((post) => noteSlugs.has(post.slug))?.slug;
  if (duplicateSlug) {
    throw new Error(`Duplicate article slug "${duplicateSlug}" in content/learning/log and content/posts.`);
  }
  return [
    ...notes.map((note): ArticleSummary => ({
      slug: note.slug,
      href: `/articles/${note.slug}/`,
      title: note.title,
      description: note.description,
      date: note.date,
      tags: note.tags,
      readingTimeMinutes: note.readingTimeMinutes,
      kind: 'note',
    })),
    ...posts.map((post): ArticleSummary => ({
      slug: post.slug,
      href: `/articles/${post.slug}/`,
      title: post.title,
      description: post.description,
      date: post.date,
      tags: post.tags,
      readingTimeMinutes: post.readingTimeMinutes,
      kind: 'article',
    })),
  ].sort((a, b) =>
    (articleRanks.get(a.slug) ?? articleOrder.length) -
      (articleRanks.get(b.slug) ?? articleOrder.length) ||
    b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
  );
}

export function shortDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
}
