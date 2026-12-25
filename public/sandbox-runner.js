(function () {
  if (window.self === window.top) return;

  var executed = false;

  function formatArg(val) {
    if (typeof val === 'string') return val;
    try {
      return JSON.stringify(val);
    } catch (e) {
      return String(val);
    }
  }

  function formatError(err) {
    var msg =
      err instanceof Error
        ? err.name + ': ' + err.message
        : err && typeof err === 'object' && 'message' in err
          ? (err.name ? err.name + ': ' : '') + String(err.message)
          : String(err);
    var stack = err instanceof Error && err.stack ? String(err.stack) : undefined;
    return { msg: msg, stack: stack };
  }

  function postToParent(runId, payload) {
    var message = { source: 'bugsight-sandbox' };
    if (typeof runId === 'string' && runId) {
      message.runId = runId;
    }
    var keys = Object.keys(payload);
    for (var i = 0; i < keys.length; i++) {
      message[keys[i]] = payload[keys[i]];
    }
    window.parent.postMessage(message, '*');
  }

  function compileUserFunction(code) {
    // First validate original syntax unmodified so real syntax errors always report accurately
    var baseFn = new Function(code);
    var lines = code.split(/\r?\n/);
    while (lines.length > 0 && /^\s*(?:\/\/.*)?$/.test(lines[lines.length - 1])) {
      lines.pop();
    }
    var trimmed = lines.join('\n').trimEnd().replace(/;+$/, '').trimEnd();
    if (!trimmed || /[{}]$/.test(trimmed)) {
      return baseFn;
    }

    var lastBreak = Math.max(
      trimmed.lastIndexOf('\n'),
      trimmed.lastIndexOf(';'),
    );
    var tailStart = lastBreak >= 0 ? lastBreak + 1 : 0;
    var prefix = trimmed.slice(0, tailStart);
    var cleanTail = trimmed.slice(tailStart).trim();

    if (
      !cleanTail ||
      /^(?:return|throw|const|let|var|function|async\s+function|class|if|else|for|while|do|switch|try|catch|finally|break|continue|debugger|import|export)\b/.test(
        cleanTail,
      )
    ) {
      return baseFn;
    }

    try {
      return new Function(prefix + '\nreturn (' + cleanTail + ');');
    } catch (e) {
      return baseFn;
    }
  }

  function executeUserCode(runId, code) {
    var sawError = false;
    var reportedErrors = Object.create(null);

    function emitError(msg, stack) {
      sawError = true;
      postToParent(runId, {
        kind: 'runtime-error',
        message: msg,
        stack: stack,
      });
    }

    function emitErrorOnce(err) {
      var info = formatError(err);
      if (reportedErrors[info.msg]) return;
      reportedErrors[info.msg] = true;
      emitError(info.msg, info.stack);
    }

    ['log', 'warn', 'error'].forEach(function (level) {
      var orig = console[level];
      console[level] = function () {
        var args = Array.prototype.slice.call(arguments);
        var msg = args.map(formatArg).join(' ');
        postToParent(runId, { kind: 'console', level: level, message: msg });
        if (level === 'error') {
          emitError(msg);
        }
        if (orig) orig.apply(console, arguments);
      };
    });

    // Guard timers so thrown errors inside setTimeout/setInterval aren't swallowed/muted
    var origSetTimeout = window.setTimeout;
    window.setTimeout = function (callback, delay) {
      var args = Array.prototype.slice.call(arguments, 2);
      if (typeof callback === 'function') {
        var wrapped = function () {
          try {
            return callback.apply(this, args);
          } catch (err) {
            emitErrorOnce(err);
            throw err;
          }
        };
        return origSetTimeout.call(window, wrapped, delay);
      }
      return origSetTimeout.apply(window, arguments);
    };

    // Track explicit Promise rejections even if Blink mutes opaque-origin unhandledrejection events
    var NativePromise = window.Promise;
    if (typeof NativePromise === 'function') {
      var origThen = NativePromise.prototype.then;
      var trackedPromises =
        typeof WeakMap === 'function' ? new WeakMap() : null;

      if (trackedPromises) {
        NativePromise.prototype.then = function (onFulfilled, onRejected) {
          if (typeof onRejected === 'function') {
            var entry = trackedPromises.get(this);
            if (entry) entry.handled = true;
          }
          return origThen.apply(this, arguments);
        };

        var origReject = NativePromise.reject;
        NativePromise.reject = function (reason) {
          var p = origReject.apply(NativePromise, arguments);
          var state = { handled: false };
          trackedPromises.set(p, state);
          origSetTimeout.call(
            window,
            function () {
              if (!state.handled) {
                emitErrorOnce(reason);
              }
            },
            0,
          );
          return p;
        };
      }
    }

    window.addEventListener('error', function (event) {
      var msg =
        (event.error && event.error.name + ': ' + event.error.message) ||
        event.message ||
        'Runtime error';
      var stack =
        event.error && event.error.stack
          ? String(event.error.stack)
          : 'line ' + event.lineno + ':' + event.colno;
      if (!reportedErrors[msg]) {
        reportedErrors[msg] = true;
        emitError(msg, stack);
      }
    });

    window.addEventListener('unhandledrejection', function (event) {
      emitErrorOnce(event.reason);
    });

    try {
      var fn = compileUserFunction(code);
      var result = fn();
      Promise.resolve(result).then(
        function () {
          origSetTimeout.call(
            window,
            function () {
              postToParent(runId, { kind: 'run-settled', hasError: sawError });
            },
            160,
          );
        },
        function (err) {
          emitErrorOnce(err);
          origSetTimeout.call(
            window,
            function () {
              postToParent(runId, { kind: 'run-settled', hasError: true });
            },
            160,
          );
        },
      );
    } catch (err) {
      emitErrorOnce(err);
      origSetTimeout.call(
        window,
        function () {
          postToParent(runId, { kind: 'run-settled', hasError: true });
        },
        160,
      );
    }
  }

  function handleHostMessage(event) {
    if (executed) return;
    if (event.source !== window.parent) return;

    var data = event.data;
    if (
      !data ||
      typeof data !== 'object' ||
      data.source !== 'bugsight-host' ||
      typeof data.runId !== 'string' ||
      !data.runId ||
      typeof data.code !== 'string'
    ) {
      return;
    }

    executed = true;
    window.removeEventListener('message', handleHostMessage);
    executeUserCode(data.runId, data.code);
  }

  window.addEventListener('message', handleHostMessage);
  postToParent(null, { kind: 'ready' });
})();
