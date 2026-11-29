const cityFetch = (() => {
  const pending = new Map();
  const logger = {warn: console.warn, error: console.warn};
  async function read(url, json = false) {
    const response = await fetch(url, {cache: 'no-store', signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw Error('HTTP ' + response.status);
    return json ? response.json() : response.text();
  }
  async function collect(feed) {
    const clean = feed.kind === 'mtr' ? train : ['air','forecast','parking'].includes(feed.kind) ? environment : transport;
    const message = {topic: feed.key, kind: feed.kind, url: feed.url, statusCode: 200};
    try {
      if (['air','traffic'].includes(feed.kind)) {
        try { message.payload = await read('./data/' + feed.key + '.xml'); }
        catch { message.payload = await read(feed.url); }
      } else {
        message.payload = await read(feed.url);
      }
      const update = clean(message, logger)[0].payload[1].$set;
      return {_id: feed.key, kind: feed.kind, records: [], ...update};
    } catch (error) {
      return {_id: feed.key, kind: feed.kind, records: [], error: error.message};
    }
  }
  async function refresh(route) {
    if (route === 'api') {
      const url = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en';
      const doc = weather({statusCode:200,payload:await read(url,true)},logger)?.payload[1].$set;
      if (!doc) throw Error('Weather unavailable');
      let stored = [];
      try {stored = JSON.parse(localStorage.getItem('hk-moves-weather') || '[]')} catch {}
      const cutoff = Date.now()-86400000;
      const rows = stored.filter(x => Date.parse(x.observedAt)>cutoff && x.observedAt!==doc.observedAt);
      rows.push(doc);
      try {localStorage.setItem('hk-moves-weather',JSON.stringify(rows))} catch {}
      return weatherResponse({payload:rows},logger).payload;
    }
    const isTransport = route === 'mobility';
    const feeds = isTransport ? [...transportFeeds({}).payload,...trainFeeds({}).payload] : environmentFeeds({}).payload;
    const docs = await Promise.all(feeds.map(collect));
    return (isTransport ? mobilityResponse : environmentResponse)({payload:docs},logger).payload;
  }
  return async url => {
    const route = url.split('/').pop();
    if (!pending.has(route)) pending.set(route,refresh(route).finally(()=>pending.delete(route)));
    return Response.json(await pending.get(route));
  };
})();

