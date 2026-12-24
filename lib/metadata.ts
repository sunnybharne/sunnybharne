import type { Metadata } from 'next';

type Page = { title: string; description: string; path: string };

const NAME = 'Sunny Bharne';

export function pageMetadata({ title, description, path }: Page): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: title.includes(NAME) ? title : `${title} | ${NAME}`,
      description,
      url: path,
      siteName: NAME,
      type: 'website',
      images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Hi, I’m Sunny. Beside it, Sunny at a desk, filming with a phone.' }],
    },
  };
}
