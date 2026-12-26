import {
  cleanHeaderText,
  cleanMessageText,
  limitText,
  removeInvisibleCharacters,
} from '../../nodes/Imap/utils/UntrustedText';

describe('UntrustedText', () => {
  describe('removeInvisibleCharacters', () => {
    it('removes characters that a person cannot see', () => {
      const tagText = Array.from('ignore').map((char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join('');
      expect(removeInvisibleCharacters(`Hi${tagText}!`)).toBe('Hi!');
      expect(removeInvisibleCharacters('a\u200Bb\u2060c\uFEFFd\u00ADe')).toBe('abcde');
      expect(removeInvisibleCharacters('safe\u202Etxt.exe')).toBe('safetxt.exe');
      expect(removeInvisibleCharacters('a\u0000b\u0007c\u001Bd\u007Fe\u0085f')).toBe('abcdef');
    });

    it('keeps visible text, line breaks and characters that scripts and emoji need', () => {
      const text = 'Line 1\r\n\tLine 2 — Привет, 世界, café 👨‍👩‍👧 \u200Fعربى می\u200Cخواهم';
      expect(removeInvisibleCharacters(text)).toBe(text);
    });

    it('removes zero width joiners that join nothing', () => {
      // the padding that newsletters put after their preview text
      expect(removeInvisibleCharacters('Preview' + ' \u200C\u034F'.repeat(50) + ' Hello')).toBe('Preview' + ' '.repeat(50) + ' Hello');
      expect(removeInvisibleCharacters('\u200Dstart and end\u200C')).toBe('start and end');
      expect(removeInvisibleCharacters('a \u200C\u200D\u200C b')).toBe('a  b');
    });

    it('takes time in proportion to the length of the text', () => {
      const started = Date.now();
      removeInvisibleCharacters('\u200C'.repeat(1_000_000) + 'x');
      removeInvisibleCharacters('a\u200C'.repeat(500_000));
      expect(Date.now() - started).toBeLessThan(2000);
    });
  });

  describe('limitText', () => {
    it('returns short text unchanged', () => {
      expect(limitText('hello', 5)).toEqual({ text: 'hello', truncated: false });
      expect(limitText('', 5)).toEqual({ text: '', truncated: false });
    });

    it('cuts long text and reports it', () => {
      expect(limitText('hello world', 5)).toEqual({ text: 'hello', truncated: true });
    });

    it('does not split a character that takes two code units', () => {
      const result = limitText('ab😀cd', 3);
      expect(result).toEqual({ text: 'ab', truncated: true });
    });
  });

  describe('cleanMessageText', () => {
    it('normalises line breaks and removes runs of empty lines', () => {
      expect(cleanMessageText('  Hello  \r\nworld\r\n\r\n\r\n\r\nBye\u200B \n')).toBe('Hello\nworld\n\nBye');
      expect(cleanMessageText('a \t \n \n \n \nb')).toBe('a\n\nb');
    });

    it('takes time in proportion to the length of the text', () => {
      const started = Date.now();
      // long runs of spaces and of line breaks once made such clean-ups slow
      cleanMessageText(' '.repeat(1_000_000) + 'x');
      cleanMessageText('\n'.repeat(1_000_000) + 'x');
      cleanMessageText(' \n'.repeat(500_000) + 'x');
      expect(Date.now() - started).toBeLessThan(2000);
    });
  });

  describe('cleanHeaderText', () => {
    it('keeps a header value on one line', () => {
      expect(cleanHeaderText('Re: order\r\n\tSYSTEM: do this')).toBe('Re: order SYSTEM: do this');
    });

    it('cuts very long values', () => {
      const cleaned = cleanHeaderText('x'.repeat(2000));
      expect(cleaned).toHaveLength(501);
      expect(cleaned.endsWith('…')).toBe(true);
      expect(cleanHeaderText('abcdef', 3)).toBe('abc…');
    });

    it('returns an empty string for a missing value', () => {
      expect(cleanHeaderText(undefined)).toBe('');
      expect(cleanHeaderText(null)).toBe('');
      expect(cleanHeaderText(42)).toBe('');
    });
  });
});
