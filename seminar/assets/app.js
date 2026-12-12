(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const store = {
    get: (key, fallback) => { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set: (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage disabled */ } },
  };

  /* ---------------- theme + font size ---------------- */
  const applyTheme = (theme) => { document.body.classList.toggle('light', theme === 'light'); store.set('rn-theme', theme); };
  applyTheme(store.get('rn-theme', 'dark'));
  $('#btn-theme').addEventListener('click', () => applyTheme(document.body.classList.contains('light') ? 'dark' : 'light'));
  let fontScale = store.get('rn-font', 1);
  const applyFont = () => { document.documentElement.style.setProperty('--font-scale', fontScale); store.set('rn-font', fontScale); };
  applyFont();
  $('#btn-font-up').addEventListener('click', () => { fontScale = Math.min(1.5, +(fontScale + 0.1).toFixed(2)); applyFont(); });
  $('#btn-font-down').addEventListener('click', () => { fontScale = Math.max(0.8, +(fontScale - 0.1).toFixed(2)); applyFont(); });

  /* ---------------- tabs ---------------- */
  const showTab = (id) => {
    $$('.tab-btn').forEach((b) => { const isActive = b.dataset.tab === id; b.classList.toggle('active', isActive); b.setAttribute('aria-selected', isActive); });
    $$('.panel').forEach((p) => p.classList.toggle('active', p.id === id));
    store.set('rn-tab', id);
  };
  $$('.tab-btn').forEach((b) => b.addEventListener('click', () => { showTab(b.dataset.tab); window.scrollTo(0, 0); }));
  const hashPanel = location.hash && document.querySelector(location.hash) && document.querySelector(location.hash).closest('.panel');
  showTab(hashPanel ? hashPanel.id : store.get('rn-tab', 'unit4'));

  /* ---------------- sidebar + progress ---------------- */
  const done = new Set(store.get('rn-done', []));
  const refreshProgress = (panel) => {
    const sections = $$('section.topic', panel);
    const count = sections.filter((s) => done.has(s.id)).length;
    $('.progress-text', panel).textContent = `${count} / ${sections.length} topics studied`;
    $('.progress .bar span', panel).style.width = `${(count / sections.length) * 100}%`;
    sections.forEach((s) => { const link = $(`.side a[href="#${s.id}"]`, panel); if (link) link.classList.toggle('done', done.has(s.id)); });
  };
  $$('.panel').forEach((panel) => {
    const list = $('.side ol', panel);
    $$('section.topic', panel).forEach((section, index) => {
      const title = section.dataset.title || $('h2', section).textContent;
      const h2 = $('h2', section);
      h2.insertAdjacentHTML('afterbegin', `<span class="num">${String(index + 1).padStart(2, '0')}</span>`);
      list.insertAdjacentHTML('beforeend', `<li><a href="#${section.id}">${escapeHtml(title)}</a></li>`);
      const label = document.createElement('label');
      label.className = 'mark-done';
      label.innerHTML = `<input type="checkbox" ${done.has(section.id) ? 'checked' : ''} aria-label="Mark ${escapeHtml(title)} as studied"> Mark this topic as studied`;
      $('input', label).addEventListener('change', (e) => {
        if (e.target.checked) done.add(section.id); else done.delete(section.id);
        store.set('rn-done', [...done]);
        refreshProgress(panel);
      });
      section.appendChild(label);
    });
    refreshProgress(panel);
  });
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const panel = entry.target.closest('.panel');
      $$('.side a', panel).forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-30% 0px -60% 0px' });
  $$('section.topic').forEach((s) => spy.observe(s));

  /* ---------------- code highlighting ---------------- */
  const dedent = (text) => {
    const lines = text.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
    const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
    const min = indents.length ? Math.min(...indents) : 0;
    return lines.map((l) => l.slice(min)).join('\n');
  };

  const JS_TOKENS = /(\/\/.*$|\/\*[\s\S]*?\*\/)|(`(?:\\[\s\S]|[^`])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\b(import|from|export|default|const|let|var|function|return|if|else|async|await|try|catch|finally|new|class|extends|true|false|null|undefined|for|of|in|throw|typeof|while|switch|case|break|this|static|super|override|fun|val|interface|type)\b|(<\/?[A-Za-z][\w.]*|\/?>)|\b(\d+(?:\.\d+)?)\b/gm;
  const BASH_TOKENS = /(#.*$)|("[^"]*"|'[^']*')|(^|\s)(npx|npm|node|eas|cd|git|adb|winget|nvm|set|setx|ipconfig|echo|mkdir|code|jest|gradlew|\.\/gradlew)(?=\s|$)|(\s--?[\w-]+)/gm;

  const highlight = (code, lang) => {
    const pattern = lang === 'bash' ? BASH_TOKENS : lang === 'text' ? null : JS_TOKENS;
    if (!pattern) return escapeHtml(code);
    let html = '';
    let last = 0;
    code.replace(pattern, (match, ...groups) => {
      const offset = groups[groups.length - 2];
      html += escapeHtml(code.slice(last, offset));
      if (lang === 'bash') {
        const [comment, str, lead, cmd, flag] = groups;
        if (comment) html += `<span class="tok-c">${escapeHtml(match)}</span>`;
        else if (str) html += `<span class="tok-s">${escapeHtml(match)}</span>`;
        else if (cmd) html += `${escapeHtml(lead)}<span class="tok-t">${escapeHtml(cmd)}</span>`;
        else if (flag) html += `<span class="tok-p">${escapeHtml(flag)}</span>`;
        else html += escapeHtml(match);
      } else {
        const [comment, str, keyword, tag, num] = groups;
        const cls = comment ? 'tok-c' : str ? 'tok-s' : keyword ? 'tok-k' : tag ? 'tok-t' : num ? 'tok-n' : '';
        html += cls ? `<span class="${cls}">${escapeHtml(match)}</span>` : escapeHtml(match);
      }
      last = offset + match.length;
      return match;
    });
    return html + escapeHtml(code.slice(last));
  };

  const copyText = async (text, button) => {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const area = document.createElement('textarea'); area.value = text; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
    }
    const original = button.textContent; button.textContent = 'Copied ✓'; setTimeout(() => { button.textContent = original; }, 1200);
  };

  $$('script[type="text/x-snippet"]').forEach((script) => {
    const code = dedent(script.textContent);
    const lang = script.dataset.lang || 'jsx';
    const title = script.dataset.title || lang;
    const card = document.createElement('div');
    card.className = 'code-card';
    card.innerHTML = `<div class="code-head"><span class="file">📄 ${escapeHtml(title)}</span><span class="actions"></span></div><pre><code>${highlight(code, lang)}</code></pre>`;
    const actions = $('.actions', card);
    if (script.hasAttribute('data-live')) {
      const live = document.createElement('button');
      live.className = 'live'; live.textContent = '▶ Run & edit live';
      live.setAttribute('aria-label', `Open ${title} in the live playground`);
      live.addEventListener('click', () => openPlayground(code, title));
      actions.appendChild(live);
    }
    const copy = document.createElement('button');
    copy.textContent = 'Copy'; copy.setAttribute('aria-label', `Copy ${title}`);
    copy.addEventListener('click', () => copyText(code, copy));
    actions.appendChild(copy);
    script.replaceWith(card);
  });

  /* ---------------- terminals ---------------- */
  const QR_ART = [
    '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄',
    '█ ▄▄▄▄▄ █   █▄ ▀▄▀█ ▄▄▄▄▄ █',
    '█ █   █ █ ▀▄ █▀▄ ▄█ █   █ █',
    '█ █▄▄▄█ █▀██▀▀█▀▄██ █▄▄▄█ █',
    '█▄▄▄▄▄▄▄█▄▀▄█ █▄█▄█▄▄▄▄▄▄▄█',
    '█ ▄▀█ ▄▄▀█▀▀▄▀█▄ ███ ▀▄▄ ▄█',
    '█▀▀█▀  ▄█▄█▀ ▄██ ▀▀ █▄  ▀██',
    '███▄█ ▀▄ █  █▀██▄▄▄█▄▀ ▀███',
    '█ ▄▄▄▄▄ █▀▄▄ ▄██▀ █▄█ ▀▀█▀█',
    '█ █   █ █▄█▀█▄▀▄█▄▄ ▄▄▀   █',
    '█ █▄▄▄█ █▀█▄█▀▄█▄██▄▀█▀▀ ██',
    '█▄▄▄▄▄▄▄█▄█▄▄▄▄▄████▄▄▄▄▄▄█',
  ].join('\n');

  const classifyOutput = (line) => {
    if (/^#/.test(line)) return 'dim';
    if (/✔|✓|PASS|success|Success|ready|Logs for your project|Tests:.*passed/.test(line)) return 'ok';
    if (/✖|FAIL|Error|error|ERR!/.test(line)) return 'err';
    if (/warn|WARN|⚠/.test(line)) return 'wrn';
    if (/^›|^\s*›|^→|^Metro|^Starting/.test(line)) return 'info';
    return 'out';
  };

  const parseTerminal = (text) => {
    const steps = [];
    dedent(text).split('\n').forEach((line) => {
      if (line.startsWith('$ ')) steps.push({ cmd: line.slice(2), out: [] });
      else if (steps.length) steps[steps.length - 1].out.push(line);
      else steps.push({ cmd: null, out: [line] });
    });
    return steps;
  };

  $$('script[type="text/x-terminal"]').forEach((script) => {
    const steps = parseTerminal(script.textContent);
    const term = document.createElement('div');
    term.className = 'term';
    term.innerHTML = `<div class="term-head"><span class="dots"><i></i><i></i><i></i></span><span class="title">${escapeHtml(script.dataset.title || 'PowerShell')}</span><span class="actions"><button class="run" aria-label="Run terminal demo">▶ Run</button><button class="copy" aria-label="Copy commands">Copy</button></span></div><div class="term-body" role="log" aria-live="polite"></div>`;
    const body = $('.term-body', term);
    const showIdle = () => {
      body.innerHTML = steps.filter((s) => s.cmd).map((s) => `<div class="cmd idle">${escapeHtml(s.cmd)}</div>`).join('') + '<div class="dim">↑ press ▶ Run to simulate the output</div>';
    };
    showIdle();
    let isRunning = false;
    $('.run', term).addEventListener('click', async () => {
      if (isRunning) return;
      isRunning = true;
      body.innerHTML = '';
      for (const step of steps) {
        if (step.cmd) {
          const line = document.createElement('div'); line.className = 'cmd'; body.appendChild(line);
          const cursor = document.createElement('span'); cursor.className = 'cursor';
          for (const char of step.cmd) { line.textContent += char; line.appendChild(cursor); await sleep(14); }
          cursor.remove();
          await sleep(250);
        }
        for (const out of step.out) {
          const line = document.createElement('div');
          if (out.trim() === '[QR]') { line.className = 'qr'; line.textContent = QR_ART; } else { line.className = classifyOutput(out); line.textContent = out || ' '; }
          body.appendChild(line);
          body.scrollTop = body.scrollHeight;
          await sleep(out.trim() ? 70 : 20);
        }
      }
      isRunning = false;
    });
    $('.copy', term).addEventListener('click', (e) => copyText(steps.filter((s) => s.cmd).map((s) => s.cmd).join('\n'), e.target));
    script.replaceWith(term);
  });

  /* ---------------- live playground ---------------- */
  const playground = $('#pg');
  const editor = $('#pg-code');
  const screen = $('#pg-screen');
  const logBox = $('#pg-log');
  const phone = $('.phone');
  let reactRoot = null;
  let originalCode = '';
  let autoRunTimer = null;

  const formatArg = (arg) => {
    if (typeof arg === 'string') return arg;
    if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
    try { return JSON.stringify(arg); } catch (e) { return String(arg); }
  };
  const addLog = (level, args) => {
    const line = document.createElement('div');
    line.className = `l-${level}`;
    const time = new Date().toLocaleTimeString([], { hour12: false });
    line.textContent = `${time}  ${args.map(formatArg).join(' ')}`;
    logBox.appendChild(line);
    logBox.scrollTop = logBox.scrollHeight;
  };
  const logger = {
    log: (...a) => addLog('log', a), info: (...a) => addLog('info', a), warn: (...a) => addLog('warn', a),
    error: (...a) => addLog('error', a), net: (...a) => addLog('net', a), debug: (...a) => addLog('log', a),
  };

  const RN = window.createRNShim(window.React, logger, { width: 316, height: 560 });
  const scope = { ...RN, console: logger };

  class ErrorBoundary extends React.Component {
    constructor(props) { super(props); this.state = { error: null }; }
    static getDerivedStateFromError(error) { return { error }; }
    componentDidCatch(error) { addLog('error', [error]); }
    render() {
      if (!this.state.error) return this.props.children;
      return React.createElement('div', { className: 'redbox' }, React.createElement('b', null, `Render Error`), String(this.state.error && this.state.error.message), '\n\nFix the code and it will reload (like Fast Refresh).');
    }
  }

  const prepareSource = (source) => {
    let componentName = 'App';
    let code = source
      .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '')
      .replace(/^\s*import[\s\S]*?from\s*['"][^'"]+['"];?/gm, '');
    code = code.replace(/export\s+default\s+function\s+(\w+)/, (m, name) => { componentName = name; return `function ${name}`; });
    code = code.replace(/^\s*export\s+default\s+(\w+)\s*;?\s*$/m, (m, name) => { componentName = name; return ''; });
    code = code.replace(/^\s*export\s+(?=const|function|let|class)/gm, '');
    return { code, componentName };
  };

  const compile = (source) => {
    const { code, componentName } = prepareSource(source);
    const output = Babel.transform(code, { presets: ['react'], filename: 'App.js' }).code;
    const names = Object.keys(scope);
    const factory = new Function(...names, `return (function () {\n${output}\n;return typeof ${componentName} !== 'undefined' ? ${componentName} : null;\n})();`);
    return factory(...names.map((n) => scope[n]));
  };

  const renderRedbox = (error) => {
    reactRoot.render(React.createElement('div', { className: 'redbox' }, React.createElement('b', null, 'SyntaxError / Runtime Error'), String(error.message || error)));
    addLog('error', [error]);
  };

  const runPlayground = () => {
    if (!reactRoot) reactRoot = ReactDOM.createRoot(screen);
    logBox.innerHTML = '';
    try {
      const Component = compile(editor.value);
      if (!Component) throw new Error('No component found. Export one with "export default function App() {...}".');
      reactRoot.render(React.createElement(ErrorBoundary, { key: Date.now() }, React.createElement(Component)));
      addLog('info', [`Bundled App.js for ${RN.Platform.OS} ✔`]);
    } catch (error) {
      renderRedbox(error);
    }
  };

  const setPlatform = (os) => {
    RN.Platform.OS = os;
    phone.classList.toggle('ios', os === 'ios');
    phone.classList.toggle('android', os !== 'ios');
    $('#pg-os-label').textContent = os === 'ios' ? 'iOS 17' : os === 'web' ? 'Web' : 'Android 14';
  };

  function openPlayground(code, title) {
    originalCode = code;
    editor.value = code;
    $('#pg-file').textContent = title || 'App.js';
    playground.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    editor.focus();
    runPlayground();
  }
  const closePlayground = () => {
    playground.classList.add('hidden');
    document.body.style.overflow = '';
    if (reactRoot) { reactRoot.unmount(); reactRoot = null; }
  };

  $('#pg-run').addEventListener('click', runPlayground);
  $('#pg-reset').addEventListener('click', () => { editor.value = originalCode; runPlayground(); });
  $('#pg-close').addEventListener('click', closePlayground);
  $('#pg-clear').addEventListener('click', () => { logBox.innerHTML = ''; });
  $('#pg-os').addEventListener('change', (e) => { setPlatform(e.target.value); runPlayground(); });
  $('#btn-playground').addEventListener('click', () => openPlayground($('#starter-code').textContent.replace(/^\n/, ''), 'App.js'));
  setPlatform('android');

  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: start, selectionEnd: end } = editor;
      editor.setRangeText('  ', start, end, 'end');
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runPlayground(); }
    if (e.key === 'Escape') closePlayground();
  });
  editor.addEventListener('input', () => {
    if (!$('#pg-auto').checked) return;
    clearTimeout(autoRunTimer);
    autoRunTimer = setTimeout(runPlayground, 900);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !playground.classList.contains('hidden')) closePlayground(); });

  /* ---------------- widget: flexbox lab ---------------- */
  const initFlexLab = (root) => {
    const stage = $('.flex-stage', root);
    const output = $('.flex-code', root);
    const controls = $$('select', root);
    const update = () => {
      const values = Object.fromEntries(controls.map((c) => [c.name, c.value]));
      stage.style.flexDirection = values.flexDirection;
      stage.style.justifyContent = values.justifyContent;
      stage.style.alignItems = values.alignItems;
      stage.style.flexWrap = values.flexWrap;
      $$('.flex-item', stage).forEach((item, i) => {
        item.style.flexGrow = i === 0 ? values.firstFlex : '0';
        item.style.alignSelf = i === 2 ? values.alignSelf : 'auto';
      });
      output.textContent = `const styles = StyleSheet.create({\n  container: {\n    flex: 1,\n    flexDirection: '${values.flexDirection}',\n    justifyContent: '${values.justifyContent}',\n    alignItems: '${values.alignItems}',\n    flexWrap: '${values.flexWrap}',\n  },\n  box1: { flex: ${values.firstFlex} },\n  box3: { alignSelf: '${values.alignSelf}' },\n});`;
      $('.axis-main', root).textContent = values.flexDirection.startsWith('row') ? 'Main axis → horizontal (justifyContent)' : 'Main axis ↓ vertical (justifyContent)';
      $('.axis-cross', root).textContent = values.flexDirection.startsWith('row') ? 'Cross axis ↓ vertical (alignItems)' : 'Cross axis → horizontal (alignItems)';
    };
    controls.forEach((c) => c.addEventListener('change', update));
    update();
  };
  $$('.flexlab').forEach(initFlexLab);

  /* ---------------- widget: Pressable lifecycle ---------------- */
  const initPressLab = (root) => {
    const target = $('.press-target', root);
    const log = $('.logbox', root);
    let longTimer = null;
    let longFired = false;
    let downAt = 0;
    const write = (text, color) => {
      const line = document.createElement('div');
      line.style.color = color || '';
      line.textContent = `+${String(Date.now() - downAt).padStart(4, ' ')}ms  ${text}`;
      log.appendChild(line); log.scrollTop = log.scrollHeight;
    };
    target.addEventListener('pointerdown', () => {
      downAt = Date.now(); longFired = false; target.classList.add('down');
      log.innerHTML = '';
      write('onPressIn       (finger touches)', '#61dafb');
      longTimer = setTimeout(() => { longFired = true; write('onLongPress     (held ≥ 500ms)', '#fbbf24'); }, 500);
    });
    const release = (fires) => {
      if (!target.classList.contains('down')) return;
      target.classList.remove('down'); clearTimeout(longTimer);
      write('onPressOut      (finger lifts)', '#a78bfa');
      if (fires && !longFired) write('onPress         (tap completed)', '#34d399');
      if (!fires) write('— pointer left the button: press cancelled, no onPress', '#f87171');
    };
    target.addEventListener('pointerup', () => release(true));
    target.addEventListener('pointerleave', () => release(false));
  };
  $$('.presslab').forEach(initPressLab);

  /* ---------------- widget: gesture responder ---------------- */
  const initResponderLab = (root) => {
    const area = $('.resp-area', root);
    const ball = $('.resp-ball', root);
    const log = $('.logbox', root);
    let start = null;
    let offset = { x: 0, y: 0 };
    let moves = 0;
    const write = (text, color) => {
      const line = document.createElement('div'); line.style.color = color || ''; line.textContent = text;
      log.appendChild(line); log.scrollTop = log.scrollHeight;
    };
    ball.addEventListener('pointerdown', (e) => {
      ball.setPointerCapture(e.pointerId);
      start = { x: e.clientX, y: e.clientY }; moves = 0;
      log.innerHTML = '';
      write('onStartShouldSetResponder → true  (I want this touch)', '#9aa6cf');
      write('onResponderGrant                  (I am now the responder)', '#61dafb');
      ball.style.cursor = 'grabbing';
    });
    ball.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x; const dy = e.clientY - start.y;
      const rect = area.getBoundingClientRect();
      const maxX = rect.width / 2 - 32; const maxY = rect.height / 2 - 32;
      const x = Math.max(-maxX, Math.min(maxX, offset.x + dx));
      const y = Math.max(-maxY, Math.min(maxY, offset.y + dy));
      ball.style.transform = `translate(${x}px, ${y}px)`;
      ball.dataset.x = x; ball.dataset.y = y;
      moves += 1;
      if (moves % 6 === 1) write(`onResponderMove   gestureState.dx=${dx.toFixed(0)} dy=${dy.toFixed(0)}`, '#d7def7');
    });
    const end = (e, terminated) => {
      if (!start) return;
      offset = { x: +ball.dataset.x || 0, y: +ball.dataset.y || 0 };
      write(terminated ? 'onResponderTerminate  (system took the touch)' : 'onResponderRelease               (finger lifted)', terminated ? '#f87171' : '#34d399');
      start = null; ball.style.cursor = 'grab';
    };
    ball.addEventListener('pointerup', (e) => end(e, false));
    ball.addEventListener('pointercancel', (e) => end(e, true));
    $('.resp-reset', root).addEventListener('click', () => { offset = { x: 0, y: 0 }; ball.style.transform = ''; log.innerHTML = ''; });
  };
  $$('.resplab').forEach(initResponderLab);

  /* ---------------- widget: Subject vs BehaviorSubject ---------------- */
  const initSubjectLab = (root) => {
    let counter = 0;
    let behaviorCurrent = 0;
    const columns = { subject: $('.subj-col[data-kind="subject"] .subs', root), behavior: $('.subj-col[data-kind="behavior"] .subs', root) };
    const subscribers = { subject: [], behavior: [] };
    const addMarble = (row, value, isReplay) => {
      const marble = document.createElement('span');
      marble.className = `marble${isReplay ? ' replay' : ''}`;
      marble.title = isReplay ? 'Replayed current value on subscribe' : 'Live emission';
      marble.textContent = value;
      row.appendChild(marble);
    };
    const addSubscriber = () => {
      ['subject', 'behavior'].forEach((kind) => {
        const row = document.createElement('div');
        row.className = 'subj-sub';
        row.innerHTML = `<b>Sub ${subscribers[kind].length + 1}:</b>`;
        columns[kind].appendChild(row);
        subscribers[kind].push(row);
        if (kind === 'behavior') addMarble(row, behaviorCurrent, true);
        if (kind === 'subject' && counter > 0) {
          const note = document.createElement('small'); note.style.color = 'var(--muted)'; note.textContent = '(missed earlier values)'; row.appendChild(note);
        }
      });
    };
    $('.subj-next', root).addEventListener('click', () => {
      counter += 1; behaviorCurrent = counter;
      ['subject', 'behavior'].forEach((kind) => subscribers[kind].forEach((row) => addMarble(row, counter, false)));
      $('.subj-current', root).textContent = behaviorCurrent;
    });
    $('.subj-add', root).addEventListener('click', addSubscriber);
    $('.subj-reset', root).addEventListener('click', () => {
      counter = 0; behaviorCurrent = 0; subscribers.subject = []; subscribers.behavior = [];
      columns.subject.innerHTML = ''; columns.behavior.innerHTML = ''; $('.subj-current', root).textContent = '0';
    });
  };
  $$('.subjlab').forEach(initSubjectLab);

  /* ---------------- widget: axios interceptor pipeline ---------------- */
  const initInterceptorLab = (root) => {
    const stages = $$('.pipe .node', root);
    const log = $('.logbox', root);
    const write = (text, color) => { const line = document.createElement('div'); line.style.color = color || ''; line.textContent = text; log.appendChild(line); log.scrollTop = log.scrollHeight; };
    const light = async (index, isFail) => {
      stages.forEach((s) => s.classList.remove('hot', 'fail'));
      stages[index].classList.add(isFail ? 'fail' : 'hot');
      await sleep(650);
    };
    let isRunning = false;
    $('.inter-send', root).addEventListener('click', async () => {
      if (isRunning) return;
      isRunning = true;
      const attachToken = $('.inter-token', root).checked;
      const expired = $('.inter-expired', root).checked;
      log.innerHTML = '';
      await light(0); write("1. Component: api.get('/orders')");
      await light(1); write(attachToken ? "2. Request interceptor: config.headers.Authorization = 'Bearer eyJ…'" : '2. Request interceptor: no token attached', attachToken ? '#61dafb' : '#fbbf24');
      const unauthorized = !attachToken || expired;
      await light(2, unauthorized); write(unauthorized ? '3. Server (json-server / API): 401 Unauthorized' : '3. Server: 200 OK  [ {id:1,…}, {id:2,…} ]', unauthorized ? '#f87171' : '#34d399');
      if (unauthorized) {
        await light(3, true); write('4. Response interceptor (error): status 401 → refresh token or signOut()', '#fbbf24');
        await light(4, true); write("5. Component catch(): show 'Session expired, please log in again'", '#f87171');
      } else {
        await light(3); write('4. Response interceptor (success): return response.data / log timing', '#61dafb');
        await light(4); write('5. Component: setOrders(data) → re-render ✔', '#34d399');
      }
      isRunning = false;
    });
  };
  $$('.interlab').forEach(initInterceptorLab);

  /* ---------------- widget: FlatList virtualization ---------------- */
  const initVirtLab = (root) => {
    const box = $('.virt-box', root);
    const total = 1000;
    const rowHeight = 44;
    const spacer = document.createElement('div');
    spacer.style.height = `${total * rowHeight}px`;
    box.appendChild(spacer);
    const pool = new Map();
    const render = () => {
      const windowSize = +$('.virt-window', root).value;
      const first = Math.max(0, Math.floor(box.scrollTop / rowHeight) - windowSize);
      const last = Math.min(total - 1, Math.ceil((box.scrollTop + box.clientHeight) / rowHeight) + windowSize);
      pool.forEach((row, index) => { if (index < first || index > last) { row.remove(); pool.delete(index); } });
      for (let i = first; i <= last; i += 1) {
        if (pool.has(i)) continue;
        const row = document.createElement('div');
        row.className = 'virt-row'; row.style.top = `${i * rowHeight}px`;
        row.textContent = `🛒 Product #${i + 1}`;
        box.appendChild(row); pool.set(i, row);
      }
      $('.virt-count', root).textContent = pool.size;
      $('.virt-range', root).textContent = `${first + 1}–${last + 1}`;
    };
    box.addEventListener('scroll', render);
    $('.virt-window', root).addEventListener('change', render);
    render();
  };
  $$('.virtlab').forEach(initVirtLab);

  /* ---------------- quiz ---------------- */
  $$('.quiz').forEach((quiz) => {
    const questions = window.QUIZ[quiz.dataset.quiz] || [];
    let answered = 0;
    let correct = 0;
    const score = document.createElement('div');
    score.className = 'quiz-score';
    questions.forEach((item, qIndex) => {
      const block = document.createElement('div');
      block.className = 'quiz-q';
      const name = `${quiz.dataset.quiz}-q${qIndex}`;
      block.innerHTML = `<p>${qIndex + 1}. ${item.q}</p>${item.options.map((opt, i) => `<label><input type="radio" name="${name}" value="${i}"> <span>${opt}</span></label>`).join('')}<div class="why">💡 ${item.why}</div>`;
      $$('input', block).forEach((input) => input.addEventListener('change', () => {
        if (block.classList.contains('answered')) return;
        block.classList.add('answered');
        answered += 1;
        const choice = +input.value;
        if (choice === item.answer) correct += 1;
        $$('label', block).forEach((label, i) => {
          if (i === item.answer) label.classList.add('right');
          else if (i === choice) label.classList.add('wrong');
          $('input', label).disabled = true;
        });
        score.textContent = `Score: ${correct} / ${answered} answered (of ${questions.length})`;
      }));
      quiz.appendChild(block);
    });
    quiz.appendChild(score);
  });
})();
