/*
Text that comes from email senders.

Anyone can send an email, so subjects, names and message text are untrusted input. When an AI
agent reads them, an email can carry instructions for the agent ("prompt injection"). Nothing in
this file can tell a harmless email from a hostile one. It only removes the ways to hide text from
the person who reads the email while a language model still sees it, and keeps text short:

- HTML is converted to the text a person would see (see `HtmlVisibleText.ts`).
- Invisible characters are removed.
- Long text is cut at a limit that the workflow author sets.
*/

/**
 * Characters that a person does not see but that a language model may read:
 * - U+E0000 to U+E007F, "tag" characters that mirror ASCII (a few flag emoji use them and lose
 *   their region)
 * - U+200B zero width space, U+2060 word joiner, U+FEFF byte order mark, U+00AD soft hyphen,
 *   U+034F combining grapheme joiner
 * - U+202D and U+202E, which make a mail client show text in another order than it is stored
 * - control characters other than tab and line breaks
 *
 * Direction marks stay, and so do zero width joiners inside words: several scripts and emoji
 * need them.
 */
const INVISIBLE_CHARACTERS =
  /[\u{E0000}-\u{E007F}\u200B\u2060\uFEFF\u00AD\u034F\u202D\u202E\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/gu;

const ZERO_WIDTH_NON_JOINER = 0x200c;
const ZERO_WIDTH_JOINER = 0x200d;

function isJoiner(code: number): boolean {
  return code === ZERO_WIDTH_NON_JOINER || code === ZERO_WIDTH_JOINER;
}

function isSpaceOrEnd(text: string, index: number): boolean {
  return index < 0 || index >= text.length || /\s/.test(text[index]);
}

/**
 * Removes zero width joiners that do not join anything because they stand next to a space or at
 * an end of the text. Newsletters fill their preview line with hundreds of them.
 */
function removeStrayJoiners(text: string): string {
  if (!text.includes('\u200C') && !text.includes('\u200D')) {
    return text;
  }
  const kept: string[] = [];
  let index = 0;
  while (index < text.length) {
    if (!isJoiner(text.charCodeAt(index))) {
      const start = index;
      while (index < text.length && !isJoiner(text.charCodeAt(index))) index++;
      kept.push(text.slice(start, index));
      continue;
    }
    const start = index;
    while (index < text.length && isJoiner(text.charCodeAt(index))) index++;
    if (!isSpaceOrEnd(text, start - 1) && !isSpaceOrEnd(text, index)) {
      kept.push(text.slice(start, index));
    }
  }
  return kept.join('');
}

export function removeInvisibleCharacters(text: string): string {
  return removeStrayJoiners(text.replace(INVISIBLE_CHARACTERS, ''));
}

export interface LimitedText {
  text: string;
  /** True when the original text was longer than the limit. */
  truncated: boolean;
}

/** Cuts text to `maxLength` characters without splitting a surrogate pair. */
export function limitText(text: string, maxLength: number): LimitedText {
  if (text.length <= maxLength) {
    return { text, truncated: false };
  }
  let end = Math.max(0, Math.floor(maxLength));
  const lastCode = text.charCodeAt(end - 1);
  if (end > 0 && lastCode >= 0xd800 && lastCode <= 0xdbff) {
    end -= 1;
  }
  return { text: text.slice(0, end), truncated: true };
}

/**
 * Normalises message text: no invisible characters, Unix line breaks, no spaces at the end of
 * lines and no runs of empty lines.
 */
export function cleanMessageText(text: string): string {
  return removeInvisibleCharacters(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const MAX_HEADER_TEXT_LENGTH = 500;

/** Cleans a short header value such as a subject, a display name or a file name. */
export function cleanHeaderText(value: unknown, maxLength: number = MAX_HEADER_TEXT_LENGTH): string {
  if (typeof value !== 'string') {
    return '';
  }
  const singleLine = removeInvisibleCharacters(value).replace(/\s+/g, ' ').trim();
  const limited = limitText(singleLine, maxLength);
  return limited.truncated ? `${limited.text}…` : limited.text;
}
