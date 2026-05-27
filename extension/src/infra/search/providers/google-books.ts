import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * Google Books API search. Free, no key required (~1000 req/day per IP).
 *
 * Returns book volumes that mention the query in title/description. Great for
 * historical / academic topics where Wikipedia covers the basics and we want
 * to point at full-length sources. Each result links to the public preview page.
 */
export async function searchGoogleBooks(
  query: string,
  limit = 4,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  try {
    const url =
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}` +
      `&maxResults=${limit}&printType=books&projection=lite`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        volumeInfo?: {
          title?: string;
          authors?: string[];
          publishedDate?: string;
          description?: string;
          infoLink?: string;
          previewLink?: string;
          canonicalVolumeLink?: string;
        };
      }>;
    };
    return (data.items ?? [])
      .filter((it) => it.volumeInfo?.title && (it.volumeInfo.previewLink || it.volumeInfo.infoLink))
      .slice(0, limit)
      .map((it) => {
        const v = it.volumeInfo!;
        const authors = v.authors?.join(', ');
        const year = v.publishedDate?.slice(0, 4);
        const titleSuffix = authors ? ` — ${authors}${year ? `, ${year}` : ''}` : '';
        return {
          title: `${v.title}${titleSuffix}`,
          url: v.previewLink || v.canonicalVolumeLink || v.infoLink!,
          domain: 'books.google.com',
          snippet: v.description?.slice(0, 320),
          content: v.description?.slice(0, 900),
          source: 'web' as const,
          publishedAt: year,
        };
      });
  } catch {
    return [];
  }
}

/** `SearchProvider` adapter wrapping `searchGoogleBooks`. */
export const googleBooksProvider: SearchProvider = {
  id: 'google-books',
  enabled: () => true,
  search: (query, _opts, _settings, signal) => searchGoogleBooks(query, 4, signal),
};
