import { useEffect } from 'react';

function upsertMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => {
      if (k !== 'content') el.setAttribute(k, v);
    });
    document.head.appendChild(el);
  }
  el.setAttribute('content', attrs.content);
}

export default function SeoHead({
  title = 'ApexFrontLabs — Multilingual & RTL React + Tailwind Templates',
  description = 'Production-grade multilingual and Arabic RTL React + Tailwind CSS templates with instant .zip source access, setup documentation, and custom Node.js + PostgreSQL backend services.',
  keywords = 'React templates, Tailwind CSS templates, Arabic RTL, multilingual SaaS starter, ApexFrontLabs',
  ogType = 'website',
  ogImage = '',
  noIndex = false,
}) {
  useEffect(() => {
    const fullTitle = title.includes('ApexFrontLabs')
      ? title
      : `${title} — ApexFrontLabs`;
    document.title = fullTitle;

    upsertMeta('meta[name="description"]', { name: 'description', content: description });
    upsertMeta('meta[name="keywords"]', { name: 'keywords', content: keywords });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: description,
    });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: ogType });
    if (ogImage && /^https?:\/\//i.test(ogImage)) {
      upsertMeta('meta[property="og:image"]', { property: 'og:image', content: ogImage });
    }
    upsertMeta('meta[name="robots"]', {
      name: 'robots',
      content: noIndex ? 'noindex, nofollow' : 'index, follow',
    });
  }, [title, description, keywords, ogType, ogImage, noIndex]);

  return null;
}
