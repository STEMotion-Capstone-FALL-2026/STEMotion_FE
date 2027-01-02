import { describe, expect, it } from 'vitest';
import { readGeneratedScript } from './generatedScript';

describe('readGeneratedScript', () => {
  const opening = (scene: object, grade: string) =>
    readGeneratedScript({ scenes: [{ type: 'TITLE_HERO', title: 'Định luật Ôm', ...scene }] }, 'Định luật Ôm', 'Physics', grade)
      .scenes[0] as { subtitle: string };

  it('names the subject in Vietnamese when the draft has no subtitle', () => {
    expect(opening({}, 'Lớp 11').subtitle).toBe('Chuyên đề Vật lí Lớp 11');
    expect(opening({}, 'Lớp 8').subtitle).toBe('Chuyên đề Khoa học tự nhiên Lớp 8');
  });

  it('keeps the subtitle the draft came with', () => {
    expect(opening({ subtitle: 'Dòng điện và điện trở' }, 'Lớp 11').subtitle).toBe('Dòng điện và điện trở');
  });
});
