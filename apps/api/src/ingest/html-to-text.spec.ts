import { htmlToText } from './html-to-text.js';

describe('htmlToText', () => {
  it('keeps the text and drops inline tags', () => {
    expect(
      htmlToText('<p>Build <strong>APIs</strong> with <em>Node</em>.</p>'),
    ).toBe('Build APIs with Node.');
  });

  it('puts each paragraph, div and heading on its own line', () => {
    expect(
      htmlToText('<h3>About us</h3><p>We ship.</p><div>Remote team.</div>'),
    ).toBe('About us\nWe ship.\nRemote team.');
  });

  it('turns list items into "- " lines', () => {
    expect(
      htmlToText(
        '<p>You will:</p><ul><li>Write code</li><li>Review code</li></ul>',
      ),
    ).toBe('You will:\n- Write code\n- Review code');
  });

  it('breaks the line at <br>, with or without a slash', () => {
    expect(htmlToText('<div>One<br>Two<br />Three</div>')).toBe(
      'One\nTwo\nThree',
    );
  });

  it('keeps table cells apart', () => {
    expect(
      htmlToText(
        '<table><tr><td>Level</td><td>Mid</td></tr><tr><td>Stack</td><td>Node</td></tr></table>',
      ),
    ).toBe('Level Mid\nStack Node');
  });

  it('decodes the common entities', () => {
    expect(
      htmlToText(
        '<p>R&amp;D &lt;3 &quot;quality&quot; it&#39;s&nbsp;fine &#233; &#xE9;</p>',
      ),
    ).toBe('R&D <3 "quality" it\'s fine é é');
  });

  // "&amp;lt;" is the text "&lt;", not a "<". Decoding twice would get it wrong.
  it('decodes each entity once', () => {
    expect(htmlToText('<p>&amp;lt;b&amp;gt;</p>')).toBe('&lt;b&gt;');
  });

  it("leaves entities it doesn't know as they are", () => {
    expect(htmlToText('<p>caf&eacute;</p>')).toBe('caf&eacute;');
  });

  it('drops tags with attributes, and keeps the link text', () => {
    expect(
      htmlToText('<a href="https://example.com" target="_blank">our site</a>'),
    ).toBe('our site');
  });

  it('drops script and style blocks with their content', () => {
    expect(
      htmlToText(
        '<p>Hi</p><script>alert(1)</script><style>p{color:red}</style>',
      ),
    ).toBe('Hi');
  });

  it('leaves a "<" that is not a tag alone', () => {
    expect(htmlToText('<p>latency < 100 ms and uptime > 99%</p>')).toBe(
      'latency < 100 ms and uptime > 99%',
    );
  });

  it('trims lines, collapses spaces and drops empty lines', () => {
    expect(
      htmlToText(
        '<p>  Lots   of\n space </p><p> </p><div><br></div><p>End</p>',
      ),
    ).toBe('Lots of space\nEnd');
  });

  it('returns an empty string when there is no text', () => {
    expect(htmlToText('<div><br></div>')).toBe('');
    expect(htmlToText('')).toBe('');
  });
});
