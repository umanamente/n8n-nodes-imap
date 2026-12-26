/*
Converts the HTML body of an email to the text a person would see in a mail client.

Why the node has its own converter: the text goes to AI agents, and the HTML comes from whoever
sent the email. A sender can put instructions for the agent into parts of the HTML that mail
clients do not show. The converter leaves those parts out:

- comments, scripts, style sheets, templates and other elements that clients do not render
- elements hidden with the `hidden` attribute or with an inline style of zero visibility
  (`display:none`, `visibility:hidden`, `opacity:0`, `font-size:0` and similar)
- attributes, such as image descriptions and tooltips

It is a filter for the common tricks, not a guarantee. It does not apply style sheets, so text
hidden with a CSS class, with colours, with tiny fonts or by moving it off the screen still
comes through. `EmailUidSelection.ts` and the limits of the node do not rely on it.

Two rules shaped the code:

- When HTML is ambiguous or broken, hide more rather than less. Text that a person sees and the
  agent does not cannot carry hidden instructions. The opposite can.
- One pass over the input and no recursion. The time grows with the size of the email, also for
  HTML that was built to keep a parser busy, such as 100,000 nested elements.
*/

import { decode } from 'he';

/** HTML longer than this is cut before it is converted. */
const MAX_HTML_LENGTH = 2_000_000;
/** Link targets are often long tracking addresses. */
const MAX_LINK_LENGTH = 200;
/** See `closeElement()`. */
const MAX_CARRIED_FORMATTING = 32;

const VOID_ELEMENTS = new Set([
  'area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img', 'input', 'keygen', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

/** The content of these elements is not markup. It ends at the end tag of the element. */
const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'title', 'iframe', 'noembed', 'noframes', 'xmp']);

/**
 * Elements that mail clients do not render, or whose content is shown only as a fallback.
 * Their whole content is left out.
 */
const UNSEEN_ELEMENTS = new Set([
  ...RAW_TEXT_ELEMENTS,
  'applet', 'audio', 'canvas', 'datalist', 'dialog', 'math', 'noscript', 'object', 'svg', 'template', 'video',
]);

/** Elements that start on a new line. */
const LINE_ELEMENTS = new Set([
  'address', 'article', 'aside', 'caption', 'center', 'dd', 'details', 'div', 'dt', 'fieldset', 'figcaption',
  'figure', 'footer', 'form', 'header', 'legend', 'li', 'main', 'nav', 'section', 'summary', 'td', 'th', 'tr',
]);

/** Elements that are set apart by an empty line. */
const PARAGRAPH_ELEMENTS = new Set([
  'blockquote', 'dl', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'ol', 'p', 'pre', 'table', 'ul',
]);

/**
 * Browsers re-open these elements after a parent element was closed, so their effect, including
 * a style that hides text, lasts until their own end tag. See `closeElement()`.
 */
const FORMATTING_ELEMENTS = new Set([
  'a', 'b', 'big', 'code', 'em', 'font', 'i', 'nobr', 's', 'small', 'strike', 'strong', 'tt', 'u',
]);

/** Closing one of these elements ends the effect of formatting elements that were opened in it. */
const FORMATTING_SCOPE_ELEMENTS = new Set(['caption', 'marquee', 'td', 'th']);

/**
 * Start tags that close an element which is still open, for the element on the left when the
 * innermost open element is one of those on the right. HTML allows leaving out these end tags.
 */
const IMPLIED_END_TAGS: Record<string, string[]> = {
  dd: ['dd', 'dt'],
  dt: ['dd', 'dt'],
  li: ['li'],
  option: ['option'],
  tbody: ['tbody', 'thead', 'tfoot'],
  td: ['td', 'th'],
  tfoot: ['tbody', 'thead', 'tfoot'],
  th: ['td', 'th'],
  thead: ['tbody', 'thead', 'tfoot'],
  tr: ['td', 'th', 'tr'],
};
for (const name of [...LINE_ELEMENTS, ...PARAGRAPH_ELEMENTS]) {
  // a block element ends an open paragraph
  IMPLIED_END_TAGS[name] = [...(IMPLIED_END_TAGS[name] ?? []), 'p'];
}

const HTML_WHITESPACE = /[ \t\n\r\f\u00A0]+/g;
/** A CSS number that is zero, with or without a unit. */
const ZERO_LENGTH = /^[+-]?(?:0+(?:\.0*)?|\.0+)(?:[a-z]+|%)?$/;

interface OpenElement {
  name: string;
  /** The element itself hides its content, by what it is or by its attributes. */
  hidesContent: boolean;
  /** Link target of an `a` element that is shown. */
  href?: string;
  /** Number of output parts when the element was opened. */
  outputStart: number;
}

/**
 * Tells whether an inline style gives an element zero visibility.
 *
 * CSS comments and escapes are resolved first, so that `display:/**\/none` and `display:n\6fne`
 * are read like a browser reads them. A later declaration that makes the element visible again
 * is not taken into account: when in doubt, the content is hidden.
 */
export function styleHidesContent(style: string): boolean {
  const normalized = style
    .replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '')
    .replace(/\\([0-9a-f]{1,6})[ \t\n\r\f]?/gi, (_match, hex: string) => {
      const codePoint = parseInt(hex, 16);
      // CSS reads an escape that names no character as U+FFFD
      return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '\uFFFD';
    })
    .replace(/\\([^\n\r\f])/g, '$1')
    .toLowerCase();

  let zeroSize = false;
  let clipsOverflow = false;
  for (const declaration of normalized.split(';')) {
    const separator = declaration.indexOf(':');
    if (separator < 0) {
      continue;
    }
    const property = declaration.slice(0, separator).trim();
    const value = declaration
      .slice(separator + 1)
      .replace(/!\s*important\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim();

    switch (property) {
      case 'display':
        if (value === 'none') return true;
        break;
      case 'visibility':
        if (value === 'hidden' || value === 'collapse') return true;
        break;
      case 'content-visibility':
        if (value === 'hidden') return true;
        break;
      case 'mso-hide':
        if (value === 'all') return true;
        break;
      case 'opacity':
      case 'font-size':
        if (ZERO_LENGTH.test(value)) return true;
        break;
      case 'height':
      case 'max-height':
      case 'width':
      case 'max-width':
        zeroSize = zeroSize || ZERO_LENGTH.test(value);
        break;
      case 'overflow':
      case 'overflow-x':
      case 'overflow-y':
        clipsOverflow = clipsOverflow || /\b(?:hidden|clip)\b/.test(value);
        break;
    }
  }
  return zeroSize && clipsOverflow;
}

/** Converts an HTML email body to the text a person would see in a mail client. */
export function htmlToVisibleText(html: string): string {
  return new VisibleTextReader(html.length > MAX_HTML_LENGTH ? html.slice(0, MAX_HTML_LENGTH) : html).read();
}

class VisibleTextReader {
  private position = 0;

  private readonly openElements: OpenElement[] = [];
  /** How many open elements there are of each name, to answer end tags without a search. */
  private readonly openCounts = new Map<string, number>();
  /** Number of open elements that hide their content. */
  private hidingElements = 0;
  /**
   * Hidden formatting elements that were closed by the end tag of a parent element.
   * `depth` is the number of elements that were open around them.
   */
  private carriedFormatting: Array<{ name: string; depth: number }> = [];
  /** Set when the HTML is too tangled to follow. The rest of the text is left out. */
  private hideRest = false;
  private preformattedElements = 0;

  private readonly output: string[] = [];
  /** Line breaks to write before the next text. */
  private pendingBreaks = 0;
  private pendingSpace = false;
  private pendingPrefix = '';

  constructor(private readonly html: string) {}

  read(): string {
    const html = this.html;
    while (this.position < html.length) {
      const tagStart = html.indexOf('<', this.position);
      if (tagStart < 0) {
        this.addText(html.slice(this.position));
        break;
      }
      if (tagStart > this.position) {
        this.addText(html.slice(this.position, tagStart));
      }
      this.position = tagStart;
      this.readMarkup();
    }
    // elements that were never closed end here
    while (this.openElements.length > 0) {
      this.popElement();
    }
    return this.output.join('');
  }

  private get hidden(): boolean {
    return this.hideRest || this.hidingElements > 0 || this.carriedFormatting.length > 0;
  }

  /** Reads what starts with `<` at the current position. */
  private readMarkup(): void {
    const html = this.html;
    const next = html.charCodeAt(this.position + 1);

    if (isAsciiLetter(next)) {
      this.readStartTag();
    } else if (next === 0x2f /* / */) {
      if (isAsciiLetter(html.charCodeAt(this.position + 2))) {
        this.readEndTag();
      } else {
        // "</>" and "</ ...>" are not shown
        this.skipPast('>', this.position + 2);
      }
    } else if (html.startsWith('<!--', this.position)) {
      // a comment that is not closed takes the rest of the document with it
      this.skipPast('-->', this.position + 4);
    } else if (next === 0x21 /* ! */ || next === 0x3f /* ? */) {
      // doctype, conditional comment markers, processing instructions
      this.skipPast('>', this.position + 2);
    } else {
      // a "<" that does not start a tag is text
      this.addText('<');
      this.position += 1;
    }
  }

  private skipPast(terminator: string, from: number): void {
    const end = this.html.indexOf(terminator, from);
    this.position = end < 0 ? this.html.length : end + terminator.length;
  }

  private readEndTag(): void {
    const html = this.html;
    let index = this.position + 2;
    while (index < html.length && !isTagNameEnd(html.charCodeAt(index))) {
      index++;
    }
    const name = html.slice(this.position + 2, index).toLowerCase();
    this.skipPast('>', index);
    this.closeElement(name);
  }

  private readStartTag(): void {
    const html = this.html;
    let index = this.position + 1;
    while (index < html.length && !isTagNameEnd(html.charCodeAt(index))) {
      index++;
    }
    const name = html.slice(this.position + 1, index).toLowerCase();

    const attributes = new Map<string, string>();
    let closed = false;
    while (index < html.length) {
      const code = html.charCodeAt(index);
      if (code === 0x3e /* > */) {
        closed = true;
        index++;
        break;
      }
      if (isHtmlSpace(code) || code === 0x2f /* / */) {
        index++;
        continue;
      }

      // attribute name
      const nameStart = index;
      index++; // a "=" in first position belongs to the name
      while (index < html.length) {
        const nameCode = html.charCodeAt(index);
        if (isHtmlSpace(nameCode) || nameCode === 0x2f || nameCode === 0x3e || nameCode === 0x3d /* = */) break;
        index++;
      }
      const attributeName = html.slice(nameStart, index).toLowerCase();
      while (index < html.length && isHtmlSpace(html.charCodeAt(index))) {
        index++;
      }

      let value = '';
      if (html.charCodeAt(index) === 0x3d /* = */) {
        index++;
        while (index < html.length && isHtmlSpace(html.charCodeAt(index))) {
          index++;
        }
        const quote = html.charCodeAt(index);
        if (quote === 0x22 /* " */ || quote === 0x27 /* ' */) {
          const valueEnd = html.indexOf(html[index], index + 1);
          if (valueEnd < 0) {
            index = html.length;
            break;
          }
          value = html.slice(index + 1, valueEnd);
          index = valueEnd + 1;
        } else {
          const valueStart = index;
          while (index < html.length && !isHtmlSpace(html.charCodeAt(index)) && html.charCodeAt(index) !== 0x3e) {
            index++;
          }
          value = html.slice(valueStart, index);
        }
      }
      const first = attributes.get(attributeName);
      if (first === undefined) {
        attributes.set(attributeName, value);
      } else if (attributeName === 'style') {
        // HTML uses the first of several attributes with one name. Reading all style
        // attributes means that a hiding style is found wherever it stands.
        attributes.set(attributeName, `${first};${value}`);
      }
    }

    if (!closed) {
      // a tag that the document ends in is not shown
      this.position = html.length;
      return;
    }
    this.position = index;
    this.openElement(name, attributes);
  }

  private openElement(name: string, attributes: Map<string, string>): void {
    const impliedEnd = IMPLIED_END_TAGS[name];
    const innermost = this.openElements[this.openElements.length - 1];
    if (impliedEnd && innermost && impliedEnd.includes(innermost.name)) {
      this.popElement();
    }
    if (name === 'a' && this.openCounts.get('a')) {
      // a link cannot contain a link: browsers end the open one
      this.closeElement('a');
    }

    if (name === 'br') {
      this.pendingBreaks += 1;
      return;
    }
    this.addElementBreaks(name);
    if (VOID_ELEMENTS.has(name)) {
      return;
    }

    const element: OpenElement = {
      name,
      hidesContent: UNSEEN_ELEMENTS.has(name) || hasHidingAttribute(attributes),
      outputStart: this.output.length,
    };
    if (name === 'a' && !this.hidden && !element.hidesContent) {
      element.href = decodeAttribute(attributes.get('href') ?? '').trim();
    }
    if (name === 'li' && !this.hidden && !element.hidesContent) {
      this.pendingPrefix = '- ';
    }
    if (name === 'pre') {
      this.preformattedElements++;
    }
    if (element.hidesContent) {
      this.hidingElements++;
    }
    this.openElements.push(element);
    this.openCounts.set(name, (this.openCounts.get(name) ?? 0) + 1);

    if (RAW_TEXT_ELEMENTS.has(name)) {
      this.skipRawText(name);
    }
  }

  /** Moves to the end tag of a raw text element. Without an end tag the rest is its content. */
  private skipRawText(name: string): void {
    const endTag = new RegExp(`</${name}(?=[\\s/>])`, 'gi');
    endTag.lastIndex = this.position;
    const match = endTag.exec(this.html);
    this.position = match ? match.index : this.html.length;
  }

  /**
   * Handles an end tag. Elements that are still open inside the named element end with it.
   *
   * Browsers treat formatting elements such as `b` or `font` differently: when a parent of an
   * open formatting element is closed, they open the formatting element again for what follows,
   * until its own end tag or the end of the table cell it is in. A hidden formatting element
   * therefore keeps hiding text after `</div>`, and so it does here.
   */
  private closeElement(name: string): void {
    if (name === 'br') {
      // browsers read "</br>" as "<br>"
      this.pendingBreaks += 1;
      return;
    }
    if (!this.openCounts.get(name)) {
      // no such element is open: the end tag may belong to a carried formatting element
      const carried = this.carriedFormatting.map((entry) => entry.name).lastIndexOf(name);
      if (carried >= 0) {
        this.carriedFormatting.splice(carried, 1);
      }
      return;
    }

    for (;;) {
      const depth = this.openElements.length - 1;
      const element = this.popElement();
      if (element.name === name) {
        break;
      }
      if (element.hidesContent && FORMATTING_ELEMENTS.has(element.name)) {
        if (this.carriedFormatting.length >= MAX_CARRIED_FORMATTING) {
          this.hideRest = true;
        } else {
          this.carriedFormatting.push({ name: element.name, depth });
        }
      }
    }
    if (FORMATTING_SCOPE_ELEMENTS.has(name)) {
      const depth = this.openElements.length;
      this.carriedFormatting = this.carriedFormatting.filter((entry) => entry.depth <= depth);
    }
  }

  private popElement(): OpenElement {
    const element = this.openElements.pop()!;
    this.openCounts.set(element.name, this.openCounts.get(element.name)! - 1);
    if (element.hidesContent) {
      this.hidingElements--;
    }
    if (element.name === 'pre') {
      this.preformattedElements--;
    }
    if (element.name === 'li') {
      this.pendingPrefix = '';
    }
    if (element.href) {
      this.addLinkTarget(element.href, element.outputStart);
    }
    this.addElementBreaks(element.name);
    return element;
  }

  private addElementBreaks(name: string): void {
    if (PARAGRAPH_ELEMENTS.has(name)) {
      this.pendingBreaks = Math.max(this.pendingBreaks, 2);
    } else if (LINE_ELEMENTS.has(name)) {
      this.pendingBreaks = Math.max(this.pendingBreaks, 1);
    }
  }

  /** Shows where a link goes when its text does not already say so. */
  private addLinkTarget(href: string, outputStart: number): void {
    if (this.hidden || href === '' || href.startsWith('#') || /^javascript:/i.test(href)) {
      return;
    }
    const target = href.replace(/^mailto:/i, '');
    const linkText = this.output.slice(outputStart).join('');
    if (linkText.includes(target)) {
      return;
    }
    const shown = target.length > MAX_LINK_LENGTH ? `${target.slice(0, MAX_LINK_LENGTH)}…` : target;
    const spaceAfterLink = this.pendingSpace;
    this.pendingSpace = linkText.trim() !== '' && this.pendingBreaks === 0;
    this.write(`[${shown}]`);
    this.pendingSpace = spaceAfterLink;
  }

  private addText(raw: string): void {
    if (this.hidden) {
      return;
    }
    const text = raw.includes('&') ? decode(raw) : raw;

    if (this.preformattedElements > 0) {
      this.write(text.replace(/\r\n?/g, '\n'));
      return;
    }

    const collapsed = text.replace(HTML_WHITESPACE, ' ');
    const content = collapsed.trim();
    if (content === '') {
      this.pendingSpace = this.pendingSpace || collapsed !== '';
      return;
    }
    if (collapsed.startsWith(' ')) {
      this.pendingSpace = true;
    }
    this.write(content);
    this.pendingSpace = collapsed.endsWith(' ');
  }

  private write(text: string): void {
    if (this.pendingBreaks > 0) {
      if (this.output.length > 0) {
        this.output.push('\n'.repeat(Math.min(this.pendingBreaks, 2)));
      }
      this.pendingBreaks = 0;
      this.pendingSpace = false;
    }
    if (this.pendingPrefix) {
      this.output.push(this.pendingPrefix);
      this.pendingPrefix = '';
      this.pendingSpace = false;
    }
    if (this.pendingSpace && this.output.length > 0) {
      this.output.push(' ');
    }
    this.pendingSpace = false;
    this.output.push(text);
  }
}

function hasHidingAttribute(attributes: Map<string, string>): boolean {
  if (attributes.has('hidden')) {
    return true;
  }
  const style = attributes.get('style');
  return style !== undefined && style !== '' && styleHidesContent(decodeAttribute(style));
}

function decodeAttribute(value: string): string {
  return value.includes('&') ? decode(value, { isAttributeValue: true }) : value;
}

function isAsciiLetter(code: number): boolean {
  return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function isHtmlSpace(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d;
}

function isTagNameEnd(code: number): boolean {
  return isHtmlSpace(code) || code === 0x2f /* / */ || code === 0x3e /* > */;
}
