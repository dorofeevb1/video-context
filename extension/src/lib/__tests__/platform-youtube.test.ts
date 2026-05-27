import { describe, expect, it } from 'vitest';
import {
  isYouTubeWatchUrl,
  parseYouTubeVideoId,
  pickCaptionTrack,
} from '../platform/youtube';

describe('parseYouTubeVideoId', () => {
  it('parses watch?v=', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=abc123')).toBe('abc123');
  });

  it('parses youtu.be short links', () => {
    expect(parseYouTubeVideoId('https://youtu.be/abc123')).toBe('abc123');
  });

  it('parses /shorts/', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/shorts/abc123')).toBe('abc123');
  });

  it('parses /embed/ and /live/', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/embed/abc123')).toBe('abc123');
    expect(parseYouTubeVideoId('https://www.youtube.com/live/abc123')).toBe('abc123');
  });

  it('returns null for non-youtube hosts', () => {
    expect(parseYouTubeVideoId('https://vimeo.com/123')).toBeNull();
  });

  it('returns null for invalid URLs', () => {
    expect(parseYouTubeVideoId('not a url')).toBeNull();
  });
});

describe('isYouTubeWatchUrl', () => {
  it('true for youtube watch url', () => {
    expect(isYouTubeWatchUrl('https://www.youtube.com/watch?v=abc')).toBe(true);
  });
  it('false for non-youtube', () => {
    expect(isYouTubeWatchUrl('https://example.com/')).toBe(false);
  });
});

describe('pickCaptionTrack', () => {
  it('returns null on empty', () => {
    expect(pickCaptionTrack([], 'auto')).toBeNull();
  });

  it('prefers manual over asr', () => {
    const out = pickCaptionTrack(
      [
        { languageCode: 'ru', kind: 'asr' },
        { languageCode: 'en' },
      ],
      'en',
    );
    expect(out?.languageCode).toBe('en');
  });

  it('prefers ru when requested', () => {
    const out = pickCaptionTrack(
      [
        { languageCode: 'en' },
        { languageCode: 'ru' },
      ],
      'ru',
    );
    expect(out?.languageCode).toBe('ru');
  });

  it('falls back to first when no match', () => {
    const out = pickCaptionTrack([{ languageCode: 'de' }], 'auto');
    expect(out?.languageCode).toBe('de');
  });

  it('matches lang prefix variants', () => {
    const out = pickCaptionTrack([{ languageCode: 'en-US' }], 'en');
    expect(out?.languageCode).toBe('en-US');
  });
});
