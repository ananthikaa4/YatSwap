/**
 * Unit tests for the trust score formula.
 */
'use strict';

const { computeTrustScore, badgeFor } = require('../src/services/trust');

describe('computeTrustScore', () => {
  test('new user starts at 50', () => {
    expect(computeTrustScore()).toBe(50);
  });

  test('+5 per completed swap, capped at +30', () => {
    expect(computeTrustScore({ completedSwaps: 2 })).toBe(60);
    expect(computeTrustScore({ completedSwaps: 10 })).toBe(80);
  });

  test('ratings only count once the user has been rated', () => {
    expect(computeTrustScore({ avgRating: 0, ratingCount: 0 })).toBe(50);
    expect(computeTrustScore({ avgRating: 5, ratingCount: 3 })).toBe(60);
    expect(computeTrustScore({ avgRating: 1, ratingCount: 1 })).toBe(40);
  });

  test('no-show tags and upheld reports reduce the score', () => {
    expect(computeTrustScore({ completedSwaps: 4, noShowTags: 1 })).toBe(60);
    expect(computeTrustScore({ upheldReports: 2 })).toBe(20);
  });

  test('result is clamped to 0..100', () => {
    expect(computeTrustScore({ upheldReports: 10 })).toBe(0);
    expect(computeTrustScore({ completedSwaps: 99, avgRating: 5, ratingCount: 99 })).toBe(90);
  });
});

describe('badgeFor', () => {
  test.each([
    [0, 'new'],
    [59, 'new'],
    [60, 'trusted'],
    [84, 'trusted'],
    [85, 'super'],
    [100, 'super'],
  ])('score %i -> %s', (score, badge) => {
    expect(badgeFor(score)).toBe(badge);
  });
});
