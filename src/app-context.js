export function getAppInfo(owner) {
  const name = owner?.name?.trim();
  if (!name) return null;

  const key = `${name} ${owner.bundleId ?? ''} ${owner.path ?? ''}`.toLowerCase();
  let group = 'other';
  let label = name;

  if (/chrome|chromium|firefox|msedge|edge|brave|opera|vivaldi|safari/.test(key)) {
    group = 'browser';
    label = /chrome|chromium/.test(key) ? 'Chrome' :
      /firefox/.test(key) ? 'Firefox' :
      /msedge|edge/.test(key) ? 'Edge' :
      /brave/.test(key) ? 'Brave' :
      /opera/.test(key) ? 'Opera' :
      /vivaldi/.test(key) ? 'Vivaldi' :
      /safari/.test(key) ? 'Safari' : name;
  } else if (/visual studio code|vscode|(^|[/ ])code([/. ]|$)/.test(key)) {
    group = 'code';
    label = 'VS Code';
  } else if (/slack|discord|zoom|teams/.test(key)) {
    group = 'chat';
  } else if (/spotify|music/.test(key)) {
    group = 'music';
  }

  return { id: `${group}:${label.toLowerCase()}`, group, label };
}

function appSeconds(group, secondsByApp) {
  return Object.entries(secondsByApp)
    .filter(([id]) => id.startsWith(`${group}:`))
    .reduce((total, [, seconds]) => total + seconds, 0);
}

function formattedTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'under a minute';
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}m`;
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

export function getAppReaction(activeApp, secondsByApp, limits) {
  if (!activeApp) return null;

  const usage = secondsByApp[activeApp.id] ?? 0;
  if (activeApp.group === 'browser') {
    const browserUsage = appSeconds('browser', secondsByApp);
    const overLimit = browserUsage >= limits.browser;
    return {
      appLabel: overLimit ? 'YOUR BROWSER KNOWS YOU WELL' : `HANGING OUT IN ${activeApp.label.toUpperCase()}`,
      message: overLimit
        ? 'You surf the web too much. Even the internet needs a little break.'
        : 'Ooh, shiny tabs! I’ll keep count while you explore.',
      usageLabel: `${formattedTime(browserUsage)} in browsers today`
    };
  }

  if (activeApp.group === 'code') {
    const codeUsage = appSeconds('code', secondsByApp);
    const overLimit = codeUsage >= limits.code;
    return {
      appLabel: overLimit ? 'SLEEPY SPIDER HOURS' : 'KEEPING YOU COMPANY',
      message: overLimit
        ? 'Lines and lines and lines of code… even my eight eyes need a rest.'
        : 'I like watching your code take shape. What are we building?',
      usageLabel: `${formattedTime(codeUsage)} in VS Code today`
    };
  }

  return {
    appLabel: `HANGING OUT IN ${activeApp.label.toUpperCase()}`,
    message: activeApp.group === 'chat'
      ? 'You do the talking. I’ll do the hanging out.'
      : activeApp.group === 'music'
        ? 'Is this a spider playlist? I love the beat.'
        : 'I’ll be right here if you need a tiny break.',
    usageLabel: `${formattedTime(usage)} in ${activeApp.label} today`
  };
}
