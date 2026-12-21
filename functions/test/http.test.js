'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const handlers = require('../index.js');

// Probe the real HTTP wrappers without contacting paid providers or using credentials.
for (const [name,method] of [['apiAi','GET'],['apiMedia','POST'],['apiAnalyzeChannel','GET']]) {
  test(name + ' handles preflight and rejects the wrong HTTP method', async t => {
    const express = require('express');
    const app = express();
    app.all('/', handlers[name]);
    const server = createServer(app);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    t.after(()=>server.close());
    const url = 'http://127.0.0.1:' + server.address().port;
    assert.equal((await fetch(url,{method:'OPTIONS'})).status,204);
    const res = await fetch(url,{method});
    assert.equal(res.status,405);
    assert.equal((await res.json()).error,'method_not_allowed');
  });
}
