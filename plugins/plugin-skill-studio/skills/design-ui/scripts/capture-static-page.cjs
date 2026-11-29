const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const ACTIVE_MARKUP = [
  [/<\s*script(?:\s|>|\/)/i, 'script elements'],
  [/\son[a-z][\w:.-]*\s*=/i, 'inline event handlers'],
  [/\s(?:href|src|action|formaction)\s*=\s*(?:"\s*javascript\s*:|'\s*javascript\s*:|javascript\s*:)/i,
    'javascript URLs'],
  [/<\s*(?:object|embed|applet|iframe|frame)(?:\s|>|\/)/i, 'embedded active content'],
  [/<\s*meta\b[^>]*\shttp-equiv\s*=\s*(?:"\s*refresh\s*"|'\s*refresh\s*'|refresh(?:\s|>))/i,
    'automatic page refreshes']
];

function parseWidths(values) {
  const widths = values.map(value => Number(value));
  if (widths.length === 0 || widths.some(width =>
    !Number.isInteger(width) || width < 240 || width > 3840)) {
    throw new Error('Viewport widths must be integers between 240 and 3840.');
  }
  return widths;
}

function browserCandidates(env = process.env, platform = process.platform) {
  const candidates = [env.CHROME_PATH].filter(Boolean);
  if (platform === 'win32') {
    for (const root of [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]) {
      if (!root) continue;
      candidates.push(
        path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
      );
    }
  } else if (platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    );
  }
  return [...new Set(candidates)];
}

function findBrowser() {
  return browserCandidates().find(candidate => fs.existsSync(candidate));
}

function assertStaticPage(pagePath) {
  const source = fs.readFileSync(pagePath, 'utf8');
  const inspectedSource = source.replace(/<!--[\s\S]*?-->/g, '');
  const match = ACTIVE_MARKUP.find(([pattern]) => pattern.test(inspectedSource));
  if (match) {
    throw new Error(
      `Static capture does not allow ${match[1]}; use an authorized interactive-browser workflow.`
    );
  }
  return source;
}

function hardenedPageHtml(pagePath) {
  const source = assertStaticPage(pagePath);
  const directoryUrl = pathToFileURL(`${path.dirname(pagePath)}${path.sep}`).href
    .replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  const guard = '<meta http-equiv="Content-Security-Policy" content="' +
    "default-src 'none'; script-src 'none'; connect-src 'none'; " +
    "img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; " +
    "media-src 'self' data:; object-src 'none'; frame-src 'none'; worker-src 'none'; " +
    "manifest-src 'none'; form-action 'none'; navigate-to 'none'; base-uri 'self'\">" +
    `<base href="${directoryUrl}">`;
  const prologue = source.match(/^\uFEFF?(?:(?:\s+)|(?:<!--[\s\S]*?-->))*<!doctype[^>]*>/i);
  const insertionPoint = prologue?.[0].length || (source.startsWith('\uFEFF') ? 1 : 0);
  return source.slice(0, insertionPoint) + guard + source.slice(insertionPoint);
}

function createCaptureProfile() {
  const profilePath = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-studio-static-capture-'));
  const defaultPath = path.join(profilePath, 'Default');
  fs.mkdirSync(defaultPath);
  fs.writeFileSync(path.join(defaultPath, 'Preferences'), JSON.stringify({
    profile: { default_content_setting_values: { javascript: 2 } }
  }));
  return profilePath;
}

function captureArguments(pagePath, outputPath, width, profilePath) {
  if (!profilePath) throw new Error('Static capture requires a disposable browser profile.');
  return [
    '--headless=new',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-default-apps',
    '--disable-domain-reliability',
    '--disable-extensions',
    '--disable-gpu',
    '--disable-javascript',
    '--blink-settings=scriptEnabled=false',
    '--disable-plugins',
    '--disable-quic',
    '--disable-sync',
    '--hide-scrollbars',
    '--metrics-recording-only',
    '--no-default-browser-check',
    '--no-first-run',
    '--host-resolver-rules=MAP * ~NOTFOUND',
    '--proxy-server=http://127.0.0.1:9',
    '--proxy-bypass-list=<-loopback>',
    `--user-data-dir=${profilePath}`,
    `--screenshot=${outputPath}`,
    `--window-size=${width},900`,
    pathToFileURL(pagePath).href
  ];
}

function runCapture(browser, pagePath, outputPath, width, spawnSyncImpl) {
  const profilePath = createCaptureProfile();
  try {
    return spawnSyncImpl(
      browser,
      captureArguments(pagePath, outputPath, width, profilePath),
      { encoding: 'utf8', windowsHide: true }
    );
  } finally {
    fs.rmSync(profilePath, { recursive: true, force: true });
  }
}

function inspectionFrameHtml(capturePath, width) {
  return `<!doctype html><meta name="viewport" content="width=device-width"><style>` +
    `html,body{margin:0;min-height:100%;background:#dce8e0}` +
    `img{display:block;width:${width}px;height:900px;margin:0 auto}` +
    `</style><img src="${pathToFileURL(capturePath).href}" alt="">`;
}

function captureStaticPage(pagePath, outputDirectory, widths, dependencies = {}) {
  const resolvedPage = path.resolve(pagePath);
  if (!fs.existsSync(resolvedPage)) throw new Error(`Page not found: ${resolvedPage}`);
  const hardenedHtml = hardenedPageHtml(resolvedPage);

  const findBrowserImpl = dependencies.findBrowser || findBrowser;
  const spawnSyncImpl = dependencies.spawnSync || spawnSync;
  const browser = findBrowserImpl();
  if (!browser) throw new Error('No installed Chrome, Chromium, or Edge executable was found.');

  const resolvedOutput = path.resolve(outputDirectory);
  fs.mkdirSync(resolvedOutput, { recursive: true });
  const pageName = path.basename(resolvedPage, path.extname(resolvedPage));
  const hardenedDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-studio-static-page-'));
  const hardenedPage = path.join(hardenedDirectory, 'page.html');
  fs.writeFileSync(hardenedPage, hardenedHtml);

  try {
    return widths.map(width => {
      const outputPath = path.join(resolvedOutput, `${pageName}-${width}.png`);
      const result = runCapture(browser, hardenedPage, outputPath, width, spawnSyncImpl);
      if (result.error || result.status !== 0 || !fs.existsSync(outputPath) ||
          fs.statSync(outputPath).size === 0) {
        const detail = result.error?.message || result.stderr?.trim() || `exit ${result.status}`;
        throw new Error(`Capture failed at ${width}px: ${detail}`);
      }

      let inspectionPath = null;
      if (width < 480) {
        inspectionPath = path.join(resolvedOutput, `${pageName}-${width}-inspect.png`);
        const framePath = path.join(resolvedOutput, `.${pageName}-${width}-inspect.html`);
        fs.writeFileSync(framePath, inspectionFrameHtml(outputPath, width));
        try {
          const inspection = runCapture(browser, framePath, inspectionPath, 720, spawnSyncImpl);
          if (inspection.error || inspection.status !== 0 ||
              !fs.existsSync(inspectionPath) || fs.statSync(inspectionPath).size === 0) {
            const detail = inspection.error?.message || inspection.stderr?.trim() ||
              `exit ${inspection.status}`;
            throw new Error(`Inspection frame failed at ${width}px: ${detail}`);
          }
        } finally {
          fs.rmSync(framePath, { force: true });
        }
      }

      return { width, height: 900, outputPath, inspectionPath, browser };
    });
  } finally {
    fs.rmSync(hardenedDirectory, { recursive: true, force: true });
  }
}

if (require.main === module) {
  try {
    const [pagePath, outputDirectory, ...widthValues] = process.argv.slice(2);
    if (!pagePath || !outputDirectory) {
      throw new Error('Usage: capture-static-page.cjs <page.html> <output-dir> <width...>');
    }
    const captures = captureStaticPage(pagePath, outputDirectory, parseWidths(widthValues));
    process.stdout.write(`${JSON.stringify({ captures })}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = {
  browserCandidates,
  captureArguments,
  captureStaticPage,
  findBrowser,
  inspectionFrameHtml,
  parseWidths
};
