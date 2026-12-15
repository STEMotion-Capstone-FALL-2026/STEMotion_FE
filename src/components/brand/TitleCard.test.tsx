import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TITLE_CARD_FIELDS, TitleCard, pickField } from './TitleCard';

afterEach(cleanup);

const [dark, light] = TITLE_CARD_FIELDS.Physics;

describe('title card field', () => {
  it('takes the dark field when the caller asks for it, whatever the title', () => {
    expect(pickField('Physics', 'Mạch đèn bảo vệ', 'dark')).toBe(dark);
    expect(pickField('Physics', 'Mạch Đèn Bảo Vệ', 'dark')).toBe(dark);
  });

  it('takes the light field when the caller asks for it, whatever the title', () => {
    expect(pickField('Physics', 'Mạch đèn bảo vệ', 'light')).toBe(light);
    expect(pickField('Physics', 'Mạch Đèn Bảo Vệ', 'light')).toBe(light);
  });

  it('still alternates by title when no tone is given', () => {
    const titles = ['Định luật Ôm cho đoạn mạch', 'Tốc độ chuyển động', 'Mạch đèn bảo vệ', 'Mạch Đèn Bảo Vệ'];
    const picked = new Set(titles.map((t) => pickField('Physics', t)));
    expect(picked.size).toBe(2);
  });

  it('paints the requested field for the same title', () => {
    const paint = (tone: 'dark' | 'light') => {
      const { container } = render(<TitleCard subject="Physics" subjectLabel="Vật lí 9" title="Mạch Đèn Bảo Vệ" tone={tone} />);
      const bg = (container.firstChild as HTMLElement).style.background;
      cleanup();
      return bg;
    };
    expect(paint('dark')).toBe('rgb(15, 42, 51)');
    expect(paint('light')).toBe('rgb(227, 243, 246)');
  });
});
