// Fetch the public Aikanbot / Douban billboard and expose clean title-only lists.
// The front end uses each title as a search term in the site's existing search flow.
const SOURCE_URL = 'https://wholesale.aikanbot.com/billboard.html';

function decodeHtml(value = '') {
  return String(value)
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function textOf(html = '') {
  return decodeHtml(String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u00a0\u3000]/g, ' ')
    .replace(/\s+/g, ' ')).trim();
}
function extractSections(html) {
  // Each actual chart title is a heading containing 榜. Ignore the smaller
  // headings used for rank numbers and update schedules inside each chart.
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map(match => ({ match, name: textOf(match[2]) }))
    .filter(item => /榜/.test(item.name));
  const sections = [];
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i].match;
    const name = headings[i].name;
    const end = i + 1 < headings.length ? headings[i + 1].match.index : html.length;
    const block = html.slice(heading.index + heading[0].length, end);
    const items = [];
    const seen = new Set();
    const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = linkRe.exec(block)) !== null) {
      const href = (match[1].match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
      if (!/\/play\//i.test(href)) continue;
      const title = textOf(match[2]);
      if (!title || seen.has(title)) continue;
      seen.add(title);
      items.push({ rank: items.length + 1, title });
    }
    if (items.length) sections.push({ name, items });
  }
  return sections;
}
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=900',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
export async function onRequest() {
  try {
    const response = await fetch(SOURCE_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml',
        'Referer': 'https://wholesale.aikanbot.com/'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error('榜单来源返回 HTTP ' + response.status);
    const html = await response.text();
    const sections = extractSections(html);
    if (!sections.length) throw new Error('没有解析到榜单条目');
    return json(200, {
      updatedAt: new Date().toISOString(),
      source: SOURCE_URL,
      sections
    });
  } catch (error) {
    return json(502, {
      error: '爱看机器人榜单暂时无法更新，请稍后重试。',
      detail: String(error && error.message || error)
    });
  }
}
