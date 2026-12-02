// Daily-refreshable Maoyan chart: 电视剧+网络剧, grouped by platform.
// The dashboard route is attempted first; the public rendered chart is a fallback.
const SOURCE_URL = 'https://piaofang.maoyan.com/i/dashboard/web-heat';
const FALLBACK_URL = 'https://piaofang.maoyan.com/web-heat?dt_dapp=1';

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
    .replace(/\s+/g, ' ')).trim();
}
function extractRows(html) {
  const rows = [];
  const trMatches = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)];
  for (const match of trMatches) {
    const rowHtml = match[1];
    const cells = [...rowHtml.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(x => x[1]);
    const links = [...rowHtml.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(x => textOf(x[1])).filter(Boolean);
    const rowText = textOf(rowHtml);
    const title = links[0] || (cells.length ? textOf(cells[0]) : '');
    if (title && rowText) rows.push({ title, rowText });
  }
  // Some Maoyan page variants render rank rows as list items instead of table rows.
  if (!rows.length) {
    const blocks = [...html.matchAll(/<(?:li|article)\b[^>]*>([\s\S]*?)<\/(?:li|article)>/gi)];
    for (const match of blocks) {
      const block = match[1];
      const links = [...block.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(x => textOf(x[1])).filter(Boolean);
      const rowText = textOf(block);
      if (links[0] && rowText) rows.push({ title: links[0], rowText });
    }
  }
  return rows;
}
function cleanTitle(title) {
  // The Maoyan anchor text can contain the rank, title, platform tag and
  // release-age text in one string, e.g. "22 早春晴朗 优酷独播 上线92天".
  // Return only the drama name; never pass chart metadata to site search.
  let value = decodeHtml(String(title || ''))
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u00a0\u3000]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Leading rank: "22 早春晴朗", "第22名 早春晴朗", "22、早春晴朗".
  value = value
    .replace(/^\s*第?\d{1,3}\s*(?:名|位|[.、．:：)）-])\s*/i, '')
    .replace(/^\s*\d{1,3}\s+/, '')
    .replace(/^\s*第\s*\d{1,3}\s*(?:名|位)?\s*/, '');

  // Remove source metadata wherever it was appended to the title.
  value = value
    .replace(/\s*(?:腾讯视频|优酷|爱奇艺|芒果\s*TV)\s*(?:独播|热播|榜单|首播)?\s*/gi, ' ')
    .replace(/\s*(?:上线|已上线)\s*\d+\s*天\s*/gi, ' ')
    .replace(/\s*(?:全网)?(?:热度|播放量|指数)\s*[:：]?\s*[\d.,万亿]+\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return value;
}
function json(statusCode, body) {
  return new Response(JSON.stringify(body), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=900, s-maxage=1800',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
export async function onRequest() {
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128 Safari/537.36',
      'Referer': 'https://piaofang.maoyan.com/',
      'Accept': 'text/html,application/xhtml+xml'
    };
    let rows = [];
    let usedUrl = SOURCE_URL;
    let lastError = '';
    for (const url of [SOURCE_URL, FALLBACK_URL]) {
      try {
        const response = await fetch(`${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}`, { headers, signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error(`Maoyan returned ${response.status}`);
        rows = extractRows(await response.text());
        if (rows.length) { usedUrl = url; break; }
        lastError = 'Unable to parse ranking rows from ' + url;
      } catch (error) { lastError = String(error && error.message || error); }
    }
    if (!rows.length) throw new Error(lastError || 'Unable to parse the current ranking rows');

    const configs = [
      { id: 'tencent', name: '腾讯视频', match: /腾讯视频/ },
      { id: 'iqiyi', name: '爱奇艺', match: /爱奇艺/ },
      { id: 'youku', name: '优酷', match: /优酷/ },
      { id: 'mango', name: '芒果TV', match: /芒果\s*TV/i }
    ];
    const rankings = {};
    for (const config of configs) {
      const seen = new Set();
      rankings[config.id] = rows
        .filter(row => config.match.test(row.rowText))
        .map(row => ({ title: cleanTitle(row.title), detail: row.rowText }))
        .filter(item => item.title && !seen.has(item.title) && seen.add(item.title))
        .slice(0, 20)
        .map((item, index) => ({ rank: index + 1, title: item.title }));
    }
    return json(200, {
      updatedAt: new Date().toISOString(),
      category: '电视剧+网络剧',
      source: '猫眼电视剧+网络剧网播热度榜（按平台标识分组）',
      sourceUrl: usedUrl,
      rankings
    });
  } catch (error) {
    return json(502, { error: '榜单暂时无法更新，请稍后重试。', detail: String(error && error.message || error) });
  }
};
