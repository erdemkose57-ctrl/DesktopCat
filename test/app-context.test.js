import assert from 'node:assert/strict';
import test from 'node:test';
import { getAppInfo, getAppReaction } from '../src/app-context.js';

test('groups common browsers without retaining executable paths', () => {
  const chrome = getAppInfo({
    name: 'Google Chrome',
    path: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });

  assert.deepEqual(chrome, { id: 'browser:chrome', group: 'browser', label: 'Chrome' });
});

test('counts browser time across browsers and nudges at the selected limit', () => {
  const chrome = getAppInfo({ name: 'Google Chrome' });
  const firefox = getAppInfo({ name: 'Firefox' });
  const reaction = getAppReaction(chrome, {
    [chrome.id]: 45 * 60,
    [firefox.id]: 15 * 60
  }, { browser: 60 * 60, code: 45 * 60 });

  assert.equal(reaction.message, 'You surf the web too much. Even the internet needs a little break.');
  assert.equal(reaction.usageLabel, '1h in browsers today');
});

test('gives VS Code a sleepy message at its configured limit', () => {
  const code = getAppInfo({ name: 'Code', path: '/usr/share/code/code' });
  const reaction = getAppReaction(code, { [code.id]: 45 * 60 }, {
    browser: 60 * 60,
    code: 45 * 60
  });

  assert.equal(code.label, 'VS Code');
  assert.equal(reaction.message, 'Lines and lines and lines of code… even my eight eyes need a rest.');
});

test('keeps app reactions gentle before a time limit is reached', () => {
  const chrome = getAppInfo({ name: 'Google Chrome' });
  const reaction = getAppReaction(chrome, { [chrome.id]: 59 * 60 }, {
    browser: 60 * 60,
    code: 45 * 60
  });

  assert.equal(reaction.message, 'Ooh, shiny tabs! I’ll keep count while you explore.');
});
