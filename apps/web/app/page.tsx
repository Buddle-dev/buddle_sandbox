import type { Metadata } from 'next';

import { Landing } from '@/landing/landing';

import { graph, personLd, websiteLd } from '../src/seo/json-ld';
import { JsonLd } from '../src/seo/json-ld-script';
import { pageMetadata } from '../src/seo/metadata';
import { SITE } from '../src/seo/site';

export const metadata: Metadata = pageMetadata({ title: SITE.title, description: SITE.description, path: '/', absoluteTitle: true });

export default function HomePage() {
  return (
    <>
      <JsonLd data={graph(personLd(), websiteLd())} />
      <Landing />
    </>
  );
}
