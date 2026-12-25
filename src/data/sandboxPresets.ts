export interface SandboxPreset {
  id: string;
  label: string;
  code: string;
}

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'undefined-property',
    label: 'Undefined Property Crash',
    code: `// Undefined Property Crash
const response = { user: undefined };
console.log('Rendering profile header...');
const upperName = response.user.name.toUpperCase();
console.log('Profile:', upperName);`,
  },
  {
    id: 'off-by-one',
    label: 'Off-by-One Loop Bug',
    code: `// Off-by-One Loop Bug
const tasks = [
  { title: 'Capture frame' },
  { title: 'Diff pixels' },
  { title: 'Send alert' },
];
for (let i = 0; i <= tasks.length; i++) {
  console.log('Task:', tasks[i].title);
}`,
  },
  {
    id: 'async-json-parse',
    label: 'Async JSON Parse Error',
    code: `// Async JSON Parse Error
async function loadConfig() {
  console.log('Fetching workspace config...');
  const rawPayload = '{ "port": 5173, "mode": }';
  const config = JSON.parse(rawPayload);
  console.log('Port:', config.port);
}
loadConfig();`,
  },
];

export function buildSandboxSrcDoc(userCode: string, runId: string): string {
  // Escape '<' so code containing '</script>' cannot terminate the JSON script tag early
  const encodedCode = JSON.stringify(userCode).replace(/</g, '\\u003c');
  const encodedRunId = JSON.stringify(runId);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; connect-src 'none'; img-src 'none'; media-src 'none';" />
  </head>
  <body>
    <script type="application/json" id="bugsight-user-code">${encodedCode}</script>
    <script>
      (function () {
        var RUN_ID = ${encodedRunId};
        var sawError = false;
        function formatArg(val) {
          if (typeof val === 'string') return val;
          try {
            return JSON.stringify(val);
          } catch (e) {
            return String(val);
          }
        }
        function post(payload) {
          window.parent.postMessage(
            Object.assign({ source: 'bugsight-sandbox', runId: RUN_ID }, payload),
            '*'
          );
        }
        function emitError(msg, stack) {
          sawError = true;
          post({ kind: 'runtime-error', message: msg, stack: stack });
        }
        ['log', 'warn', 'error'].forEach(function (level) {
          var orig = console[level];
          console[level] = function () {
            var args = Array.prototype.slice.call(arguments);
            var msg = args.map(formatArg).join(' ');
            post({ kind: 'console', level: level, message: msg });
            if (level === 'error') {
              emitError(msg);
            }
            if (orig) orig.apply(console, arguments);
          };
        });
        window.addEventListener('error', function (event) {
          var msg = (event.error && (event.error.name + ': ' + event.error.message)) || event.message || 'Runtime error';
          var stack = event.error && event.error.stack ? String(event.error.stack) : ('line ' + event.lineno + ':' + event.colno);
          emitError(msg, stack);
        });
        window.addEventListener('unhandledrejection', function (event) {
          var reason = event.reason;
          var msg = reason instanceof Error ? (reason.name + ': ' + reason.message) : String(reason);
          var stack = reason instanceof Error && reason.stack ? String(reason.stack) : undefined;
          emitError(msg, stack);
        });
        try {
          var codeEl = document.getElementById('bugsight-user-code');
          var code = JSON.parse(codeEl ? codeEl.textContent : '""');
          var fn = new Function(code);
          var result = fn();
          Promise.resolve(result).then(
            function () {
              setTimeout(function () {
                post({ kind: 'run-settled', hasError: sawError });
              }, 160);
            },
            function (err) {
              var msg = err instanceof Error ? (err.name + ': ' + err.message) : String(err);
              var stack = err instanceof Error && err.stack ? String(err.stack) : undefined;
              emitError(msg, stack);
              setTimeout(function () {
                post({ kind: 'run-settled', hasError: true });
              }, 160);
            }
          );
        } catch (err) {
          var errMsg = err instanceof Error ? (err.name + ': ' + err.message) : String(err);
          var errStack = err instanceof Error && err.stack ? String(err.stack) : undefined;
          emitError(errMsg, errStack);
          setTimeout(function () {
            post({ kind: 'run-settled', hasError: true });
          }, 160);
        }
      })();
    </script>
  </body>
</html>`;
}
