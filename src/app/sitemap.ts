import type { MetadataRoute } from 'next';

const origin = 'https://tulongph.vercel.app';

const publicRoutes = ['/', '/edukasyon', '/manggagawa', '/privacy', '/install'] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map(route => ({
    url: route === '/' ? origin : origin + route,
    changeFrequency: 'monthly',
    priority: route === '/' ? 1 : 0.8,
  }));
}
