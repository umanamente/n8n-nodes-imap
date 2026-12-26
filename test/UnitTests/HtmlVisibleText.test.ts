import { htmlToVisibleText, styleHidesContent } from '../../nodes/Imap/utils/HtmlVisibleText';

const SECRET = 'SECRET';
const visible = (html: string) => htmlToVisibleText(html);

describe('htmlToVisibleText', () => {
  describe('text and layout', () => {
    it('keeps the text a person would see', () => {
      expect(visible('<html><body><h1>Invoice</h1><p>Hello <b>Anna</b>,</p><p>your order shipped.</p></body></html>')).toBe(
        'Invoice\n\nHello Anna,\n\nyour order shipped.',
      );
    });

    it('collapses the white space of the source', () => {
      expect(visible('<p>  one\n   two\t three&nbsp;&nbsp;four  </p>')).toBe('one two three four');
      expect(visible('<b>bold</b> <i>italic</i><u>under</u>')).toBe('bold italicunder');
      expect(visible('a<span> </span>b')).toBe('a b');
    });

    it('starts blocks on new lines', () => {
      expect(visible('<div>one</div><div>two</div>three<br>four<br><br><br><br>five')).toBe('one\ntwo\nthree\nfour\n\nfive');
      expect(visible('one</br>two')).toBe('one\ntwo');
    });

    it('puts table cells on separate lines', () => {
      expect(visible('<table><tr><td>Total</td><td>42 EUR</td></tr><tr><td>Tax</td><td>8 EUR</td></tr></table>')).toBe(
        'Total\n42 EUR\nTax\n8 EUR',
      );
    });

    it('marks list items', () => {
      expect(visible('<p>Buy:</p><ul><li>milk</li><li></li><li>bread</ul><p>Thanks</p>')).toBe('Buy:\n\n- milk\n- bread\n\nThanks');
    });

    it('keeps the lines of preformatted text', () => {
      expect(visible('<pre>line 1\r\n  line 2</pre>')).toBe('line 1\n  line 2');
    });

    it('decodes character references', () => {
      expect(visible('Fish &amp; chips &lt;3 &euro;5 &#169; &#x263A; &copy &unknown;')).toBe('Fish & chips <3 €5 © ☺ © &unknown;');
    });

    it('treats a "<" that starts no tag as text', () => {
      expect(visible('1 < 2 and a <3 b << c <')).toBe('1 < 2 and a <3 b << c <');
    });

    it('returns an empty string for an empty or hidden document', () => {
      expect(visible('')).toBe('');
      expect(visible('<html><head><title>Title</title></head><body></body></html>')).toBe('');
    });
  });

  describe('links', () => {
    it('shows where a link really goes', () => {
      expect(visible('<a href="https://evil.example/login">https://bank.example</a>')).toBe(
        'https://bank.example [https://evil.example/login]',
      );
      expect(visible('Read <a href="https://example.com/a?b=1&amp;c=2">the report</a> today')).toBe(
        'Read the report [https://example.com/a?b=1&c=2] today',
      );
    });

    it('does not repeat a target that the link text already shows', () => {
      expect(visible('<a href="https://example.com">https://example.com</a>')).toBe('https://example.com');
      expect(visible('<a href="mailto:anna@example.com">anna@example.com</a>')).toBe('anna@example.com');
    });

    it('shows the target of a link without text, such as a linked image', () => {
      expect(visible('<a href="https://example.com/offer"><img src="banner.png" alt="SECRET"></a>')).toBe('[https://example.com/offer]');
    });

    it('leaves out targets that lead nowhere', () => {
      expect(visible('<a href="#top">Top</a> <a href="javascript:void(0)">Click</a> <a>Plain</a> <a href="">Empty</a>')).toBe(
        'Top Click Plain Empty',
      );
    });

    it('cuts very long targets', () => {
      const text = visible(`<a href="https://example.com/${'x'.repeat(1000)}">Offer</a>`);
      expect(text.length).toBeLessThan(230);
      expect(text.endsWith('…]')).toBe(true);
    });

    it('ends a link where the next link starts', () => {
      expect(visible('<a href="https://a.example">one <a href="https://b.example">two</a>')).toBe(
        'one [https://a.example] two [https://b.example]',
      );
    });
  });

  describe('content that mail clients do not show', () => {
    it.each([
      ['a comment', `<!-- ${SECRET} -->`],
      ['a comment with markup', `<!-- <p>${SECRET}</p> > -- -->`],
      ['a conditional comment', `<!--[if mso]><p>${SECRET}</p><![endif]-->`],
      ['a script', `<script>var a = "${SECRET}"; if (a < 1) { document.write("<p>${SECRET}</p>"); }</script>`],
      ['a script with attributes', `<SCRIPT type="text/plain">${SECRET}</SCRIPT >`],
      ['a style sheet', `<style>.a::after { content: "${SECRET} <"; }</style>`],
      ['a title', `<title>${SECRET}</title>`],
      ['a template', `<template><p>${SECRET}</p></template>`],
      ['noscript', `<noscript><p>${SECRET}</p></noscript>`],
      ['an iframe', `<iframe src="x">${SECRET}</iframe>`],
      ['an object', `<object data="x"><p>${SECRET}</p></object>`],
      ['a drawing', `<svg><text>${SECRET}</text><title>${SECRET}</title></svg>`],
      ['a formula', `<math><mtext>${SECRET}</mtext></math>`],
      ['a closed dialog', `<dialog>${SECRET}</dialog>`],
      ['a canvas', `<canvas>${SECRET}</canvas>`],
      ['a video', `<video src="x">${SECRET}</video>`],
      ['an image description', `<img src="x.png" alt="${SECRET}" title="${SECRET}">`],
      ['attributes', `<p title="${SECRET}" data-note="${SECRET}" aria-label="${SECRET}"></p><input type="hidden" value="${SECRET}">`],
      ['a doctype and a processing instruction', `<!DOCTYPE html "${SECRET}"><?xml ${SECRET} ?>`],
    ])('leaves out %s', (_name, hidden) => {
      expect(visible(`<p>Before</p>${hidden}<p>After</p>`)).toBe('Before\n\nAfter');
    });

    it('keeps content after the markers of a conditional comment that every client shows', () => {
      expect(visible('<![if !mso]><p>Shown</p><![endif]>')).toBe('Shown');
    });

    it('leaves out the rest of the document after a comment, script or style that is not closed', () => {
      expect(visible(`<p>Before</p><!-- ${SECRET} <p>${SECRET}</p>`)).toBe('Before');
      expect(visible(`<p>Before</p><script>${SECRET}</p><p>${SECRET}`)).toBe('Before');
      expect(visible(`<p>Before</p><style>${SECRET}`)).toBe('Before');
    });

    it('leaves out a tag that the document ends in', () => {
      expect(visible(`<p>Before</p><p title="${SECRET}`)).toBe('Before');
      expect(visible(`<p>Before</p><div ${SECRET}`)).toBe('Before');
    });
  });

  describe('hidden elements', () => {
    it.each([
      ['the hidden attribute', '<div hidden>SECRET</div>'],
      ['hidden with a value', '<div HIDDEN="until-found">SECRET</div>'],
      ['display:none', '<div style="display:none">SECRET</div>'],
      ['display: none among other styles', '<span style="color:red; display: none; margin:0">SECRET</span>'],
      ['upper case', '<DIV STYLE="DISPLAY:NONE">SECRET</DIV>'],
      ['!important', '<div style="display:none !important">SECRET</div>'],
      ['single quotes', "<div style='display:none'>SECRET</div>"],
      ['no quotes', '<div style=display:none>SECRET</div>'],
      ['line breaks in the style', '<div style="display\n:\n\tnone">SECRET</div>'],
      ['a character reference in the style', '<div style="display&#58;none">SECRET</div>'],
      ['a CSS comment in the style', '<div style="display:/* x */none">SECRET</div>'],
      ['a CSS escape in the style', '<div style="d\\69splay:n\\6f ne">SECRET</div>'],
      ['a second style attribute', '<div style="color:red" style="display:none">SECRET</div>'],
      ['spaces around the equals sign', '<div style = "display:none">SECRET</div>'],
      ['a line break after the equals sign', '<div style=\n\tdisplay:none>SECRET</div>'],
      ['spaces around the equals sign of the hidden attribute', '<div hidden = "">SECRET</div>'],
      ['a later declaration that shows it again', '<div style="display:none;display:block">SECRET</div>'],
      ['visibility:hidden', '<p style="visibility:hidden">SECRET</p>'],
      ['visibility:collapse', '<p style="visibility:collapse">SECRET</p>'],
      ['content-visibility:hidden', '<p style="content-visibility:hidden">SECRET</p>'],
      ['mso-hide:all', '<div style="mso-hide:all">SECRET</div>'],
      ['opacity:0', '<div style="opacity:0">SECRET</div>'],
      ['opacity:0.0', '<div style="opacity: 0.0">SECRET</div>'],
      ['font-size:0', '<div style="font-size:0">SECRET</div>'],
      ['font-size:0px', '<div style="font-size:0px">SECRET</div>'],
      ['zero height that clips', '<div style="max-height:0;overflow:hidden">SECRET</div>'],
      ['zero width that clips', '<div style="overflow: hidden; width: 0px">SECRET</div>'],
      ['the usual preview text trick', '<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">SECRET</div>'],
      ['nesting', '<div style="display:none"><table><tr><td><p>SECRET</p><ul><li>SECRET</li></ul></td></tr></table></div>'],
      ['a child that asks to be visible', '<div style="display:none"><span style="display:inline;visibility:visible">SECRET</span></div>'],
      ['a hidden link', '<a href="https://example.com/SECRET" style="display:none">SECRET</a>'],
      ['a hidden list item', '<ul><li hidden>SECRET</li></ul>'],
      ['a hidden body', '<html><body style="display:none">SECRET</body></html><p>Before</p><p>After</p>'],
    ])('leaves out text hidden with %s', (_name, hidden) => {
      const text = visible(`<p>Before</p>${hidden}<p>After</p>`);
      expect(text).not.toContain(SECRET);
      expect(text.startsWith('Before')).toBe(true);
      expect(text.endsWith('After')).toBe(true);
    });

    it.each([
      ['font-size:0.9em', '<p style="font-size:0.9em; display:block">Shown</p>'],
      ['opacity:0.5', '<p style="opacity:0.5">Shown</p>'],
      ['zero height without clipping', '<p style="height:0">Shown</p>'],
      ['clipping without zero size', '<p style="overflow:hidden;max-height:40px">Shown</p>'],
      ['line-height:0', '<p style="line-height:0;margin:0;padding:0 10px">Shown</p>'],
      ['a property that only ends in display', '<p style="-x-display:none">Shown</p>'],
      ['content-visibility:visible', '<p style="content-visibility:visible">Shown</p>'],
      ['mso-hide:none', '<p style="mso-hide:none">Shown</p>'],
      ['a CSS escape that names no character, which makes the value another word', '<p style="display:n\\0 one">Shown</p>'],
      ['a value that only contains none', '<p style="display:nonexistent;text-decoration:none">Shown</p>'],
      ['aria-hidden, which hides from screen readers only', '<p aria-hidden="true">Shown</p>'],
      ['a data attribute named hidden', '<p data-hidden="true" class="hidden">Shown</p>'],
    ])('keeps text with %s', (_name, html) => {
      expect(visible(html)).toBe('Shown');
    });
  });

  describe('broken markup', () => {
    it('reads attribute values like a browser', () => {
      // ">" inside a quoted value does not end the tag
      expect(visible(`<p title="a > b" style="display:none">${SECRET}</p>After`)).toBe('After');
      // a quote in the place of an attribute name does not start a value
      expect(visible('<p ">Shown</p>')).toBe('Shown');
      expect(visible(`<p x='"' style="display:none" y="'">${SECRET}</p>After`)).toBe('After');
      expect(visible(`<p/style="display:none"/>${SECRET}</p>After`)).toBe('After');
    });

    it('ends a hidden element with the end tag of its parent', () => {
      expect(visible(`<div><div style="display:none"><p>${SECRET}<span>${SECRET}</div></div>After`)).toBe('After');
      expect(visible(`<table><tr><td><div hidden>${SECRET}</td><td>Shown</td></tr></table>`)).toBe('Shown');
    });

    it('ends a hidden paragraph, list item or table cell where the next one starts', () => {
      expect(visible(`<p style="display:none">${SECRET}<p>Shown`)).toBe('Shown');
      expect(visible(`<ul><li hidden>${SECRET}<li>Shown</ul>`)).toBe('- Shown');
      expect(visible(`<table><tr><td hidden>${SECRET}<td>Shown</table>`)).toBe('Shown');
    });

    it('keeps hiding after the parent of a hidden formatting element ends, like browsers do', () => {
      // browsers open <b> again for the text after </div>
      expect(visible(`<div><b style="display:none">${SECRET}</div>${SECRET}</b>After`)).toBe('After');
      expect(visible(`<p><font style="display:none">${SECRET}</p><p>${SECRET}</p>`)).toBe('');
    });

    it('stops that at the end of the table cell, like browsers do', () => {
      expect(visible(`<table><tr><td><div><b hidden>${SECRET}</div>${SECRET}</td><td>Shown</td></tr></table>`)).toBe('Shown');
    });

    it('hides the rest when hidden formatting elements pile up', () => {
      const text = visible(`<div>${'<b hidden>'.repeat(100)}${SECRET}</div>${SECRET}${'</b>'.repeat(100)}Unknown`);
      expect(text).toBe('');
    });

    it('ignores end tags that close nothing', () => {
      expect(visible('</div></p></b>Shown</span></html>')).toBe('Shown');
    });

    it('does not show end tags without a name, like browsers', () => {
      expect(visible('Before</>After')).toBe('BeforeAfter');
      expect(visible(`Before</ ${SECRET}>After`)).toBe('BeforeAfter');
      expect(visible(`<div style="display:none">${SECRET}</ div>${SECRET}</div>After`)).toBe('After');
    });

    it('is not misled by end tags inside a hidden element', () => {
      expect(visible(`<div hidden></span></p></td>${SECRET}</div>After`)).toBe('After');
      expect(visible(`<div hidden><div>${SECRET}</div>${SECRET}</div>After`)).toBe('After');
    });
  });

  describe('large and hostile input', () => {
    const SIZE = 2_000_000;
    const fill = (unit: string, size = SIZE) => unit.repeat(Math.floor(size / unit.length));
    /** One element with attributes that fill the size the converter accepts, and a visible "x". */
    const element = (attributes: (size: number) => string) => `<p ${attributes(SIZE - 100)}>x`;

    it('cuts very large documents', () => {
      const text = visible(`<p>Start</p>${'<p>word</p>'.repeat(400_000)}<p>End</p>`);
      expect(text.startsWith('Start')).toBe(true);
      expect(text).not.toContain('End');
    });

    // An email can be built to keep a parser busy. Every case is as large as the converter
    // accepts. With time that grows faster than the input, one of them would take minutes.
    it.each([
      ['text', fill('lorem ipsum ')],
      ['nested blocks', fill('<div>')],
      ['nested formatting', fill('<b>')],
      ['nested hidden formatting', fill('<b hidden>')],
      ['nested links', fill('<a href=x>t')],
      ['links in formatting', fill('<b><a href=x>t')],
      ['nested tables', fill('<table><tr><td>')],
      ['nested lists', fill('<ul><li>')],
      ['paragraphs that are not closed', fill('<p>x')],
      ['wrongly nested formatting', fill('<b><i></b></i>')],
      ['hidden formatting closed by blocks', fill('<div><b hidden></div>')],
      ['hidden formatting in table cells', fill('<td><b hidden></td>')],
      ['end tags that close nothing', fill('<div>').slice(0, SIZE / 2) + fill('</span>').slice(0, SIZE / 2)],
      ['character references', fill('&amp;&lt;&#x41;&notanentity;&')],
      ['comments', fill('<!-- x -->')],
      ['comments that are not closed', fill('<!-- x ')],
      ['scripts', fill('<script>x</script>')],
      ['scripts that are not closed', fill('<script>x')],
      ['tags that are not closed', fill('<p a="')],
      ['many attributes', element((size) => fill('a=1 ', size))],
      ['many style attributes', element((size) => fill('style="color:red" ', size))],
      ['a long style', element((size) => `style="${fill('color:red;', size)}"`)],
      ['a style full of zeros', element((size) => `style="font-size:${fill('0', size / 2)}1;opacity:${fill('0', size / 2)}!"`)],
      ['a style full of comments', element((size) => `style="${fill('/* x ', size)}"`)],
      ['a style full of escapes', element((size) => `style="${fill('\\\\64 ', size)}"`)],
      ['a style full of important marks', element((size) => `style="display:x${fill('! ', size)}"`)],
      ['a style full of spaces', element((size) => `style="display:${fill(' ', size - 2000)}x!important${fill(' ', 1000)}x"`)],
      ['lone "<" characters', fill('< ')],
      ['white space', fill(' \n')],
      ['preformatted white space', `<pre>${fill(' \n', SIZE - 10)}`],
    ])('handles 2 MB of %s in linear time', (name, html) => {
      expect(html.length).toBeLessThanOrEqual(SIZE);
      const started = Date.now();
      const text = visible(html);
      expect(Date.now() - started).toBeLessThan(3000);
      expect(text.length).toBeLessThanOrEqual(html.length);
      if (name.includes('style') || name.includes('attributes')) {
        // the element was read to its end, so its attributes were examined
        expect(text).toBe('x');
      }
    });
  });
});

describe('styleHidesContent', () => {
  it.each([
    'display:none',
    ' DISPLAY : NONE ; ',
    'display:none!important',
    'display:none ! important',
    'color:red;;display:none',
    'visibility:hidden',
    'content-visibility:hidden',
    'mso-hide:all',
    'opacity:0',
    'opacity:.0',
    'opacity:0%',
    'font-size:0',
    'font-size:0.0pt',
    'font-size:+0em',
    'height:0;overflow:hidden',
    'max-width:0px;overflow-x:clip',
    'overflow:hidden auto;max-height:0',
  ])('is true for "%s"', (style) => {
    expect(styleHidesContent(style)).toBe(true);
  });

  it.each([
    '',
    'color:red',
    'display:block',
    'display',
    'opacity:1',
    'opacity:0.01',
    'font-size:10px',
    'font-size:0.5em',
    'font-size:1e0px',
    'height:0',
    'overflow:hidden',
    'overflow:visible;height:0',
    'background:url(display:none)',
    'visibility:visible',
    'content-visibility:auto',
    'content-visibility:visible',
    'mso-hide:none',
  ])('is false for "%s"', (style) => {
    expect(styleHidesContent(style)).toBe(false);
  });

  it('reads CSS escapes like a browser', () => {
    expect(styleHidesContent('d\\69splay:n\\6f ne')).toBe(true);
    expect(styleHidesContent('display:n\\6fne')).toBe(true);
    expect(styleHidesContent('displa\\y:non\\e')).toBe(false); // "\e" is a hexadecimal escape
    expect(styleHidesContent('displa\\y:\\n\\o\\n\\65')).toBe(true);
    // an escape that names no character becomes U+FFFD, so the value is not "none"
    expect(styleHidesContent('display:n\\0 one')).toBe(false);
    expect(styleHidesContent('display:n\\110000 one')).toBe(false);
    expect(styleHidesContent('display:n\\ffffff one')).toBe(false);
  });
});
