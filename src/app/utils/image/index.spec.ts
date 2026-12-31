import { imageSrcset, imageUrl } from '.';

describe('image utils', () => {
  it('builds a srcset and escapes spaces', () => {
    expect(imageSrcset('/api/image/1/a (1).webp', [400, 800])).toBe(
      '/api/image/1/a%20(1).webp?w=400 400w, /api/image/1/a%20(1).webp?w=800 800w'
    );
  });

  it('adds the crop', () => {
    expect(imageUrl('/api/image/slider/1.webp', 800, '3x4')).toBe(
      '/api/image/slider/1.webp?w=800&ar=3x4'
    );
  });

  it('leaves external and missing images alone', () => {
    expect(imageUrl('https://example.com/a.jpg', 400)).toBe(
      'https://example.com/a.jpg'
    );
    expect(imageSrcset('', [400])).toBeNull();
  });
});
