/*
 * A tiny browser re-implementation of the React Native APIs used in the seminar.
 * It lets real React Native snippets (View, Text, Pressable, StyleSheet, hooks,
 * React Navigation stack, axios, zustand, Animated, PanResponder ...) run inside
 * the phone preview without a device. It is a teaching aid, not a full RN port.
 */
(function (global) {
  const createRNShim = (React, logger, screenSize) => {
    const h = React.createElement;
    const { useState, useEffect, useRef, useMemo, useContext, createContext, useReducer, useCallback } = React;
    const log = logger || { log() {}, warn() {}, error() {}, info() {}, net() {} };
    const SCREEN = screenSize || { width: 360, height: 720 };

    /* ---------------- styles ---------------- */
    const UNITLESS = new Set(['flex', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'fontWeight', 'aspectRatio']);

    const flattenStyle = (style) => {
      if (!style) return {};
      if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
      return style;
    };

    const toPx = (value) => (typeof value === 'number' ? `${value}px` : value);

    const toCss = (style) => {
      const source = resolveAnimated(flattenStyle(style));
      const css = {};
      const shadow = {};
      Object.entries(source).forEach(([key, value]) => {
        if (value === null || value === undefined || value === false) return;
        switch (key) {
          case 'marginHorizontal': css.marginLeft = css.marginRight = toPx(value); break;
          case 'marginVertical': css.marginTop = css.marginBottom = toPx(value); break;
          case 'paddingHorizontal': css.paddingLeft = css.paddingRight = toPx(value); break;
          case 'paddingVertical': css.paddingTop = css.paddingBottom = toPx(value); break;
          case 'shadowColor': case 'shadowOffset': case 'shadowOpacity': case 'shadowRadius': shadow[key] = value; break;
          case 'elevation': css.boxShadow = `0 ${value}px ${value * 2}px rgba(0,0,0,0.22)`; break;
          case 'resizeMode': case 'tintColor': case 'textAlignVertical': case 'includeFontPadding': break;
          case 'flex':
            css.flex = value > 0 ? `${value} 1 0%` : value === 0 ? '0 0 auto' : '0 1 auto';
            break;
          case 'transform':
            css.transform = value
              .map((entry) => {
                const [name, raw] = Object.entries(entry)[0];
                const needsPx = /^translate/.test(name) && typeof raw === 'number';
                return `${name}(${needsPx ? `${raw}px` : raw})`;
              })
              .join(' ');
            break;
          default:
            css[key] = typeof value === 'number' && !UNITLESS.has(key) ? `${value}px` : value;
        }
      });
      if (Object.keys(shadow).length && !css.boxShadow) {
        const { width = 0, height = 0 } = shadow.shadowOffset || {};
        css.boxShadow = `${width}px ${height}px ${shadow.shadowRadius || 0}px rgba(0,0,0,${shadow.shadowOpacity ?? 0.3})`;
      }
      return css;
    };

    const StyleSheet = {
      create: (styles) => styles,
      flatten: flattenStyle,
      compose: (a, b) => [a, b],
      hairlineWidth: 1,
      absoluteFillObject: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    };
    StyleSheet.absoluteFill = StyleSheet.absoluteFillObject;

    const VIEW_BASE = {
      display: 'flex', flexDirection: 'column', position: 'relative', boxSizing: 'border-box',
      flexShrink: 0, alignItems: 'stretch', minWidth: 0, minHeight: 0,
      borderStyle: 'solid', borderWidth: 0, borderColor: '#000',
    };
    const TEXT_BASE = {
      display: 'block', color: '#000', fontSize: '14px', whiteSpace: 'pre-wrap', margin: 0,
      borderStyle: 'solid', borderWidth: 0, boxSizing: 'border-box', overflowWrap: 'anywhere',
    };

    /* ---------------- platform ---------------- */
    const Platform = {
      OS: 'android',
      get Version() { return this.OS === 'android' ? 34 : this.OS === 'ios' ? '17.4' : undefined; },
      select(spec) {
        if (spec[this.OS] !== undefined) return spec[this.OS];
        if (this.OS !== 'web' && spec.native !== undefined) return spec.native;
        return spec.default;
      },
      isPad: false,
      isTV: false,
    };

    const Dimensions = {
      get: () => ({ width: SCREEN.width, height: SCREEN.height, scale: 2, fontScale: 1 }),
      addEventListener: () => ({ remove() {} }),
    };
    const useWindowDimensions = () => Dimensions.get();

    /* ---------------- core components ---------------- */
    const View = ({ style, children, testID, accessibilityLabel, pointerEvents, onPointerDown, onPointerMove, onPointerUp, onPointerCancel }) =>
      h('div', {
        'data-testid': testID,
        'aria-label': accessibilityLabel,
        onPointerDown, onPointerMove, onPointerUp, onPointerCancel,
        style: {
          ...VIEW_BASE,
          ...(onPointerDown ? { touchAction: 'none', cursor: 'grab' } : {}),
          ...(pointerEvents === 'none' ? { pointerEvents: 'none' } : {}),
          ...toCss(style),
        },
      }, children);

    const SafeAreaView = View;
    const KeyboardAvoidingView = View;

    const TextNestingContext = createContext(false);

    const Text = ({ style, children, numberOfLines, onPress, testID, accessibilityLabel }) => {
      const isNested = useContext(TextNestingContext);
      const clamp = numberOfLines
        ? { display: '-webkit-box', WebkitLineClamp: numberOfLines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
        : {};
      const css = isNested ? toCss(style) : { ...TEXT_BASE, ...toCss(style), ...clamp };
      return h(TextNestingContext.Provider, { value: true },
        h(isNested ? 'span' : 'div', {
          'data-testid': testID,
          'aria-label': accessibilityLabel,
          onClick: onPress,
          style: onPress ? { ...css, cursor: 'pointer' } : css,
        }, children));
    };

    const RESIZE = { cover: 'cover', contain: 'contain', stretch: 'fill', center: 'none' };
    const Image = ({ source, style, resizeMode = 'cover', accessibilityLabel }) => {
      const uri = typeof source === 'string' ? source : source && source.uri;
      return h('img', {
        src: uri,
        alt: accessibilityLabel || '',
        style: { display: 'block', flexShrink: 0, boxSizing: 'border-box', background: '#e2e8f0', objectFit: RESIZE[resizeMode] || 'cover', ...toCss(style) },
      });
    };

    const pressEvent = (e) => ({
      nativeEvent: {
        locationX: e && e.nativeEvent ? e.nativeEvent.offsetX : 0,
        locationY: e && e.nativeEvent ? e.nativeEvent.offsetY : 0,
        pageX: e ? e.pageX : 0,
        pageY: e ? e.pageY : 0,
        timestamp: Date.now(),
      },
    });

    const Pressable = ({ onPress, onPressIn, onPressOut, onLongPress, delayLongPress = 500, disabled, style, children, testID, accessibilityLabel, pressedOpacity }) => {
      const [pressed, setPressed] = useState(false);
      const pressedRef = useRef(false);
      const longPressTimer = useRef(null);
      const longPressFired = useRef(false);

      const handlePointerDown = (e) => {
        if (disabled) return;
        pressedRef.current = true;
        longPressFired.current = false;
        setPressed(true);
        if (onPressIn) onPressIn(pressEvent(e));
        if (onLongPress) {
          longPressTimer.current = setTimeout(() => {
            longPressFired.current = true;
            onLongPress(pressEvent(e));
          }, delayLongPress);
        }
      };
      const finishPress = (e, shouldFirePress) => {
        if (!pressedRef.current) return;
        pressedRef.current = false;
        clearTimeout(longPressTimer.current);
        setPressed(false);
        if (onPressOut) onPressOut(pressEvent(e));
        if (shouldFirePress && !longPressFired.current && onPress) onPress(pressEvent(e));
      };
      const handleKeyDown = (e) => {
        if (disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        if (onPress) onPress(pressEvent());
      };

      const resolvedStyle = typeof style === 'function' ? style({ pressed }) : style;
      const resolvedChildren = typeof children === 'function' ? children({ pressed }) : children;
      return h('div', {
        role: 'button',
        tabIndex: disabled ? -1 : 0,
        'aria-label': accessibilityLabel,
        'aria-disabled': disabled || undefined,
        'data-testid': testID,
        onPointerDown: handlePointerDown,
        onPointerUp: (e) => finishPress(e, true),
        onPointerLeave: (e) => finishPress(e, false),
        onPointerCancel: (e) => finishPress(e, false),
        onKeyDown: handleKeyDown,
        style: {
          ...VIEW_BASE,
          cursor: disabled ? 'not-allowed' : 'pointer',
          userSelect: 'none',
          outlineOffset: 2,
          ...toCss(resolvedStyle),
          ...(pressed && pressedOpacity !== undefined ? { opacity: pressedOpacity } : {}),
        },
      }, resolvedChildren);
    };

    const TouchableOpacity = ({ activeOpacity = 0.2, ...props }) => h(Pressable, { ...props, pressedOpacity: activeOpacity });
    const TouchableHighlight = TouchableOpacity;

    const Button = ({ title, onPress, color, disabled, testID }) => {
      const isAndroid = Platform.OS !== 'ios';
      return h(Pressable, {
        onPress, disabled, testID, accessibilityLabel: title, pressedOpacity: 0.6,
        style: isAndroid
          ? { backgroundColor: disabled ? '#dfdfdf' : color || '#2196F3', borderRadius: 2, paddingVertical: 9, paddingHorizontal: 12, alignItems: 'center', elevation: 3 }
          : { paddingVertical: 8, alignItems: 'center' },
      }, h(Text, {
        style: isAndroid
          ? { color: disabled ? '#a1a1a1' : '#fff', fontWeight: '500', textTransform: 'uppercase', letterSpacing: 0.5 }
          : { color: disabled ? '#cdcdcd' : color || '#007AFF', fontSize: 17 },
      }, title));
    };

    const TextInput = ({ value, defaultValue, onChangeText, onChange, placeholder, secureTextEntry, multiline, keyboardType, style, editable = true, onSubmitEditing, maxLength, numberOfLines, testID, accessibilityLabel, onFocus, onBlur, autoCapitalize }) => {
      const isNumeric = keyboardType === 'numeric' || keyboardType === 'number-pad' || keyboardType === 'phone-pad';
      return h(multiline ? 'textarea' : 'input', {
        value, defaultValue, placeholder, maxLength, onFocus, onBlur,
        type: multiline ? undefined : secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'email' : 'text',
        inputMode: isNumeric ? 'numeric' : undefined,
        readOnly: !editable,
        rows: numberOfLines,
        autoCapitalize: autoCapitalize === 'none' ? 'off' : autoCapitalize,
        'data-testid': testID,
        'aria-label': accessibilityLabel || placeholder,
        onChange: (e) => {
          if (onChange) onChange(e);
          if (onChangeText) onChangeText(e.target.value);
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter' && !multiline && onSubmitEditing) onSubmitEditing({ nativeEvent: { text: e.target.value } });
        },
        style: {
          font: 'inherit', fontSize: '14px', padding: '6px 4px', borderStyle: 'solid', borderWidth: 0, borderColor: '#000',
          outline: 'none', background: 'transparent', color: '#000', boxSizing: 'border-box', resize: 'none', minWidth: 0,
          ...toCss(style),
        },
      });
    };

    const ScrollView = ({ horizontal, style, contentContainerStyle, children, refreshControl }) =>
      h('div', {
        className: 'rn-scroll',
        style: {
          ...VIEW_BASE, flexGrow: 1, flexShrink: 1,
          overflowX: horizontal ? 'auto' : 'hidden', overflowY: horizontal ? 'hidden' : 'auto',
          ...toCss(style),
        },
      }, refreshControl || null, h('div', {
        style: { ...VIEW_BASE, flexDirection: horizontal ? 'row' : 'column', ...toCss(contentContainerStyle) },
      }, children));

    const renderSlot = (slot) => {
      if (!slot) return null;
      return React.isValidElement(slot) ? slot : h(slot);
    };

    const FlatList = ({ data = [], renderItem, keyExtractor, ItemSeparatorComponent, ListHeaderComponent, ListFooterComponent, ListEmptyComponent, horizontal, numColumns = 1, style, contentContainerStyle, refreshing, onRefresh }) => {
      const items = data.map((item, index) => {
        const key = keyExtractor ? keyExtractor(item, index) : item.key ?? item.id ?? index;
        const element = renderItem({ item, index, separators: {} });
        const wrapped = numColumns > 1
          ? h('div', { key, style: { ...VIEW_BASE, width: `${100 / numColumns}%` } }, element)
          : h(React.Fragment, { key }, element);
        const showSeparator = ItemSeparatorComponent && index < data.length - 1 && numColumns === 1;
        return showSeparator ? [wrapped, h(React.Fragment, { key: `${key}-sep` }, renderSlot(ItemSeparatorComponent))] : wrapped;
      });
      const refreshBar = onRefresh
        ? h(Pressable, { onPress: onRefresh, style: { padding: 6, alignItems: 'center', backgroundColor: '#f1f5f9' } },
          h(Text, { style: { fontSize: 11, color: '#64748b' } }, refreshing ? 'Refreshing…' : '↓ Tap to refresh (pull-to-refresh on device)'))
        : null;
      return h(ScrollView, {
        horizontal, style,
        contentContainerStyle: [numColumns > 1 ? { flexDirection: 'row', flexWrap: 'wrap' } : null, contentContainerStyle],
      }, refreshBar, renderSlot(ListHeaderComponent), data.length ? items : renderSlot(ListEmptyComponent), renderSlot(ListFooterComponent));
    };

    const Switch = ({ value, onValueChange, disabled, trackColor = {}, thumbColor }) =>
      h('div', {
        role: 'switch', tabIndex: 0, 'aria-checked': !!value,
        onClick: () => !disabled && onValueChange && onValueChange(!value),
        onKeyDown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !disabled && onValueChange) { e.preventDefault(); onValueChange(!value); } },
        style: {
          width: 44, height: 24, borderRadius: 12, position: 'relative', cursor: 'pointer', flexShrink: 0,
          background: value ? trackColor.true || '#81b0ff' : trackColor.false || '#cbd5e1', transition: 'background .2s', opacity: disabled ? 0.5 : 1,
        },
      }, h('div', {
        style: {
          position: 'absolute', top: 2, left: value ? 22 : 2, width: 20, height: 20, borderRadius: 10,
          background: thumbColor || '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.3)', transition: 'left .2s',
        },
      }));

    const ActivityIndicator = ({ size = 'small', color = '#64748b', style }) => {
      const dimension = size === 'large' ? 36 : typeof size === 'number' ? size : 20;
      return h('div', { style: { ...VIEW_BASE, alignItems: 'center', justifyContent: 'center', ...toCss(style) } },
        h('div', {
          className: 'rn-spinner',
          style: { width: dimension, height: dimension, borderRadius: '50%', border: `3px solid ${color}`, borderTopColor: 'transparent' },
        }));
    };

    const Modal = ({ visible, transparent, children }) =>
      visible ? h('div', { style: { ...VIEW_BASE, position: 'absolute', inset: 0, zIndex: 50, background: transparent ? 'transparent' : '#fff' } }, children) : null;

    const StatusBar = () => null;

    const Alert = {
      alert(title, message, buttons) {
        const text = title + (message ? `\n\n${message}` : '');
        log.info(`Alert: ${title}${message ? ` — ${message}` : ''}`);
        setTimeout(() => {
          if (!buttons || buttons.length <= 1) {
            global.alert(text);
            if (buttons && buttons[0] && buttons[0].onPress) buttons[0].onPress();
            return;
          }
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          const isConfirmed = global.confirm(`${text}\n\n[OK] = ${last.text}    [Cancel] = ${first.text}`);
          const chosen = isConfirmed ? last : first;
          if (chosen.onPress) chosen.onPress();
        }, 30);
      },
    };

    const Keyboard = { dismiss: () => document.activeElement && document.activeElement.blur(), addListener: () => ({ remove() {} }) };
    const Vibration = { vibrate: () => navigator.vibrate && navigator.vibrate(150) };
    const Linking = { openURL: (url) => { global.open(url, '_blank'); return Promise.resolve(); } };

    /* ---------------- Animated ---------------- */
    class AnimatedNode {
      interpolate(config) { return new AnimatedInterpolation(this, config); }
    }

    class AnimatedValue extends AnimatedNode {
      constructor(initial = 0) {
        super();
        this.value = initial;
        this.offset = 0;
        this.listeners = new Map();
        this.nextId = 0;
      }
      roots() { return [this]; }
      getValue() { return this.value + this.offset; }
      update(next) { this.value = next; this.listeners.forEach((fn) => fn({ value: this.getValue() })); }
      setValue(next) { this.update(next); }
      setOffset(offset) { this.offset = offset; this.update(this.value); }
      flattenOffset() { this.value += this.offset; this.offset = 0; }
      extractOffset() { this.offset += this.value; this.value = 0; }
      addListener(fn) { const id = String(this.nextId++); this.listeners.set(id, fn); return id; }
      removeListener(id) { this.listeners.delete(id); }
      removeAllListeners() { this.listeners.clear(); }
      stopAnimation(cb) { if (cb) cb(this.getValue()); }
    }

    class AnimatedInterpolation extends AnimatedNode {
      constructor(parent, config) { super(); this.parent = parent; this.config = config; }
      roots() { return this.parent.roots(); }
      getValue() {
        const input = this.parent.getValue();
        const { inputRange, outputRange, extrapolate } = this.config;
        let segment = 1;
        while (segment < inputRange.length - 1 && input > inputRange[segment]) segment += 1;
        const start = inputRange[segment - 1];
        const end = inputRange[segment];
        let progress = (input - start) / (end - start || 1);
        if (extrapolate === 'clamp') progress = Math.max(0, Math.min(1, progress));
        const from = outputRange[segment - 1];
        const to = outputRange[segment];
        if (typeof from === 'number') return from + (to - from) * progress;
        const unit = String(from).replace(/^-?[\d.]+/, '');
        return `${parseFloat(from) + (parseFloat(to) - parseFloat(from)) * progress}${unit}`;
      }
    }

    class AnimatedValueXY {
      constructor(initial = { x: 0, y: 0 }) {
        this.x = new AnimatedValue(initial.x);
        this.y = new AnimatedValue(initial.y);
      }
      setValue({ x, y }) { this.x.setValue(x); this.y.setValue(y); }
      setOffset({ x, y }) { this.x.setOffset(x); this.y.setOffset(y); }
      flattenOffset() { this.x.flattenOffset(); this.y.flattenOffset(); }
      extractOffset() { this.x.extractOffset(); this.y.extractOffset(); }
      getLayout() { return { left: this.x, top: this.y }; }
      getTranslateTransform() { return [{ translateX: this.x }, { translateY: this.y }]; }
      stopAnimation() {}
    }

    const collectNodes = (style, found = []) => {
      if (!style) return found;
      if (style instanceof AnimatedNode) { found.push(style); return found; }
      if (Array.isArray(style)) { style.forEach((s) => collectNodes(s, found)); return found; }
      if (typeof style === 'object') Object.values(style).forEach((v) => collectNodes(v, found));
      return found;
    };

    function resolveAnimated(style) {
      if (style instanceof AnimatedNode) return style.getValue();
      if (Array.isArray(style)) return style.map(resolveAnimated);
      if (style && typeof style === 'object') {
        const out = {};
        Object.keys(style).forEach((key) => { out[key] = resolveAnimated(style[key]); });
        return out;
      }
      return style;
    }

    const createAnimatedComponent = (Component) => (props) => {
      const [, forceRender] = useReducer((n) => n + 1, 0);
      useEffect(() => {
        const roots = [...new Set(collectNodes(props.style).flatMap((node) => node.roots()))];
        const ids = roots.map((root) => root.addListener(forceRender));
        return () => roots.forEach((root, i) => root.removeListener(ids[i]));
      });
      return h(Component, { ...props, style: resolveAnimated(props.style) });
    };

    const Easing = {
      linear: (t) => t,
      quad: (t) => t * t,
      cubic: (t) => t * t * t,
      ease: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
      bounce: (t) => {
        const n = 7.5625; const d = 2.75;
        if (t < 1 / d) return n * t * t;
        if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
        if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
        return n * (t -= 2.625 / d) * t + 0.984375;
      },
      back: (s = 1.70158) => (t) => t * t * ((s + 1) * t - s),
      in: (fn) => fn,
      out: (fn) => (t) => 1 - fn(1 - t),
      inOut: (fn) => (t) => (t < 0.5 ? fn(t * 2) / 2 : 1 - fn((1 - t) * 2) / 2),
    };
    const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);

    const timing = (value, { toValue, duration = 500, easing = Easing.inOut(Easing.quad), delay = 0 }) => {
      if (value instanceof AnimatedValueXY) {
        return parallel([
          timing(value.x, { toValue: toValue.x, duration, easing, delay }),
          timing(value.y, { toValue: toValue.y, duration, easing, delay }),
        ]);
      }
      let frame = null;
      let delayTimer = null;
      let startValue;
      return {
        start(done) {
          const run = () => {
            startValue = value.value;
            const startedAt = performance.now();
            const step = (now) => {
              const progress = duration <= 0 ? 1 : Math.min(1, (now - startedAt) / duration);
              value.update(startValue + (toValue - startValue) * easing(progress));
              if (progress < 1) frame = requestAnimationFrame(step);
              else if (done) done({ finished: true });
            };
            frame = requestAnimationFrame(step);
          };
          if (delay) delayTimer = setTimeout(run, delay); else run();
        },
        stop() { cancelAnimationFrame(frame); clearTimeout(delayTimer); },
        reset() { if (startValue !== undefined) value.setValue(startValue); },
      };
    };

    const spring = (value, config) => timing(value, { toValue: config.toValue, duration: 650, easing: easeOutBack, delay: config.delay });

    const sequence = (animations) => ({
      start(done) {
        let index = 0;
        const next = () => {
          if (index >= animations.length) { if (done) done({ finished: true }); return; }
          animations[index++].start(next);
        };
        next();
      },
      stop() { animations.forEach((a) => a.stop()); },
      reset() { animations.slice().reverse().forEach((a) => a.reset && a.reset()); },
    });

    function parallel(animations) {
      return {
        start(done) {
          if (!animations.length) { if (done) done({ finished: true }); return; }
          let finished = 0;
          animations.forEach((a) => a.start(() => { finished += 1; if (finished === animations.length && done) done({ finished: true }); }));
        },
        stop() { animations.forEach((a) => a.stop()); },
        reset() { animations.forEach((a) => a.reset && a.reset()); },
      };
    }

    const stagger = (gap, animations) => parallel(animations.map((a, i) => sequence([animDelay(gap * i), a])));

    function animDelay(ms) {
      let timer = null;
      return { start(done) { timer = setTimeout(() => done && done({ finished: true }), ms); }, stop() { clearTimeout(timer); }, reset() {} };
    }

    const loop = (animation, { iterations = -1 } = {}) => {
      let isStopped = false;
      return {
        start(done) {
          let count = 0;
          isStopped = false;
          const run = () => {
            if (animation.reset) animation.reset();
            animation.start(() => {
              count += 1;
              if (isStopped) return;
              if (iterations < 0 || count < iterations) run();
              else if (done) done({ finished: true });
            });
          };
          run();
        },
        stop() { isStopped = true; animation.stop(); },
        reset() {},
      };
    };

    const animatedEvent = (mapping) => (...args) => {
      const walk = (map, source) => {
        if (!map || !source) return;
        Object.keys(map).forEach((key) => {
          if (map[key] instanceof AnimatedValue) map[key].setValue(source[key]);
          else walk(map[key], source[key]);
        });
      };
      mapping.forEach((map, i) => walk(map, args[i]));
    };

    const Animated = {
      Value: AnimatedValue,
      ValueXY: AnimatedValueXY,
      View: createAnimatedComponent(View),
      Text: createAnimatedComponent(Text),
      Image: createAnimatedComponent(Image),
      createAnimatedComponent,
      timing, spring, sequence, parallel, stagger, loop,
      delay: animDelay,
      event: animatedEvent,
    };

    /* ---------------- PanResponder (gesture responder system) ---------------- */
    const PanResponder = {
      create(config) {
        let gesture = null;
        let state = 'idle';
        const toEvent = (e) => ({ nativeEvent: { pageX: e.pageX, pageY: e.pageY, locationX: e.nativeEvent.offsetX, locationY: e.nativeEvent.offsetY, timestamp: e.timeStamp } });
        const grant = (e) => { state = 'active'; if (config.onPanResponderGrant) config.onPanResponderGrant(toEvent(e), gesture); };
        return {
          panHandlers: {
            onPointerDown: (e) => {
              gesture = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, moveX: e.clientX, moveY: e.clientY, vx: 0, vy: 0, numberActiveTouches: 1, lastTime: e.timeStamp };
              const wantsStart = config.onStartShouldSetPanResponder ? config.onStartShouldSetPanResponder(toEvent(e), gesture) : false;
              if (wantsStart || config.onMoveShouldSetPanResponder) e.currentTarget.setPointerCapture(e.pointerId);
              if (wantsStart) grant(e);
              else if (config.onMoveShouldSetPanResponder) state = 'pending';
              e.stopPropagation();
            },
            onPointerMove: (e) => {
              if (!gesture || state === 'idle') return;
              const elapsed = Math.max(1, e.timeStamp - gesture.lastTime);
              const dx = e.clientX - gesture.x0;
              const dy = e.clientY - gesture.y0;
              gesture = { ...gesture, vx: (dx - gesture.dx) / elapsed, vy: (dy - gesture.dy) / elapsed, dx, dy, moveX: e.clientX, moveY: e.clientY, lastTime: e.timeStamp };
              if (state === 'pending') {
                if (!config.onMoveShouldSetPanResponder(toEvent(e), gesture)) return;
                grant(e);
              }
              if (config.onPanResponderMove) config.onPanResponderMove(toEvent(e), gesture);
            },
            onPointerUp: (e) => {
              if (state === 'active' && config.onPanResponderRelease) config.onPanResponderRelease(toEvent(e), gesture);
              state = 'idle'; gesture = null;
            },
            onPointerCancel: (e) => {
              const handler = config.onPanResponderTerminate || config.onPanResponderRelease;
              if (state === 'active' && handler) handler(toEvent(e), gesture);
              state = 'idle'; gesture = null;
            },
          },
        };
      },
    };

    /* ---------------- React Navigation (stack) ---------------- */
    const NavigationContext = createContext(null);

    const NavigationContainer = ({ children }) => h(View, { style: { flex: 1 } }, children);

    const flattenScreens = (children, out = []) => {
      React.Children.forEach(children, (child) => {
        if (!child) return;
        if (child.type === React.Fragment) flattenScreens(child.props.children, out);
        else if (child.props && child.props.name) out.push(child);
        else if (child.props && child.props.children) flattenScreens(child.props.children, out);
      });
      return out;
    };

    const createStackNavigator = () => {
      const Screen = () => null;
      const Group = ({ children }) => children;
      const Navigator = ({ children, initialRouteName, screenOptions = {} }) => {
        const screens = flattenScreens(children);
        const screenNames = screens.map((s) => s.props.name).join('|');
        const firstName = initialRouteName && screens.some((s) => s.props.name === initialRouteName) ? initialRouteName : screens[0] && screens[0].props.name;
        const [stack, setStack] = useState([{ name: firstName, key: `${firstName}-0`, params: undefined }]);
        const [optionOverrides, setOptionOverrides] = useState({});
        const stackRef = useRef(stack);
        stackRef.current = stack;

        useEffect(() => {
          const available = screens.map((s) => s.props.name);
          if (!available.includes(stackRef.current[stackRef.current.length - 1].name)) {
            setStack([{ name: available[0], key: `reset-${available[0]}`, params: undefined }]);
          }
        }, [screenNames]);

        const makeRoute = (name, params) => ({ name, params, key: `${name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` });
        const navigation = useMemo(() => ({
          navigate: (name, params) => {
            log.info(`navigation.navigate('${name}')`);
            setStack((current) => {
              const index = current.findIndex((r) => r.name === name);
              if (index === -1) return [...current, makeRoute(name, params)];
              const trimmed = current.slice(0, index + 1);
              trimmed[index] = { ...trimmed[index], params: params ?? trimmed[index].params };
              return trimmed;
            });
          },
          push: (name, params) => { log.info(`navigation.push('${name}')`); setStack((c) => [...c, makeRoute(name, params)]); },
          goBack: () => { log.info('navigation.goBack()'); setStack((c) => (c.length > 1 ? c.slice(0, -1) : c)); },
          pop: () => setStack((c) => (c.length > 1 ? c.slice(0, -1) : c)),
          popToTop: () => setStack((c) => c.slice(0, 1)),
          replace: (name, params) => { log.info(`navigation.replace('${name}')`); setStack((c) => [...c.slice(0, -1), makeRoute(name, params)]); },
          reset: ({ routes, index }) => setStack(routes.slice(0, (index ?? routes.length - 1) + 1).map((r) => makeRoute(r.name, r.params))),
          canGoBack: () => stackRef.current.length > 1,
          setOptions: (options) => {
            const key = stackRef.current[stackRef.current.length - 1].key;
            setOptionOverrides((m) => ({ ...m, [key]: { ...m[key], ...options } }));
          },
          setParams: (params) => setStack((c) => [...c.slice(0, -1), { ...c[c.length - 1], params: { ...c[c.length - 1].params, ...params } }]),
          addListener: () => () => {},
          isFocused: () => true,
        }), []);

        const isTopAvailable = screens.some((s) => s.props.name === stack[stack.length - 1].name);
        const visibleStack = isTopAvailable || !screens.length ? stack : [{ name: screens[0].props.name, key: `reset-${screens[0].props.name}` }];
        const route = visibleStack[visibleStack.length - 1];
        const screen = screens.find((s) => s.props.name === route.name);
        if (!screen) return h(Text, { style: { color: 'red', padding: 16 } }, `No screen named "${route.name}"`);
        const ownOptions = typeof screen.props.options === 'function' ? screen.props.options({ route, navigation }) : screen.props.options || {};
        const baseOptions = typeof screenOptions === 'function' ? screenOptions({ route, navigation }) : screenOptions;
        const options = { ...baseOptions, ...ownOptions, ...optionOverrides[route.key] };
        const ScreenComponent = screen.props.component;
        const content = ScreenComponent ? h(ScreenComponent, { navigation, route }) : screen.props.children({ navigation, route });
        const tint = options.headerTintColor || '#111';
        const header = options.headerShown === false ? null : h('div', {
          style: {
            ...VIEW_BASE, flexDirection: 'row', alignItems: 'center', height: 52, paddingLeft: 8, paddingRight: 12,
            background: (options.headerStyle && options.headerStyle.backgroundColor) || '#fff',
            borderBottom: '1px solid rgba(0,0,0,.12)', gap: 6,
          },
        },
        visibleStack.length > 1 && options.headerLeft !== null
          ? h(Pressable, { onPress: navigation.goBack, accessibilityLabel: 'Go back', style: { padding: 6 } }, h(Text, { style: { color: tint, fontSize: 20 } }, Platform.OS === 'ios' ? '‹' : '←'))
          : h('div', { style: { width: 6 } }),
        h(Text, { style: { color: tint, fontSize: 18, fontWeight: '600', flex: 1, textAlign: Platform.OS === 'ios' ? 'center' : 'left' } }, options.title ?? route.name),
        options.headerRight ? options.headerRight({ tintColor: tint }) : null);

        return h(NavigationContext.Provider, { value: { navigation, route } },
          h(View, { style: { flex: 1 } }, header, h(View, { key: route.key, style: { flex: 1, backgroundColor: (options.contentStyle && options.contentStyle.backgroundColor) || '#fff' } }, content)));
      };
      return { Navigator, Screen, Group };
    };

    const useNavigation = () => (useContext(NavigationContext) || {}).navigation;
    const useRoute = () => (useContext(NavigationContext) || {}).route;
    const useFocusEffect = (effect) => useEffect(effect, []);

    /* ---------------- axios + mock json-server ---------------- */
    const database = {
      users: [{ id: 1, name: 'Asha', email: 'asha@college.edu', password: '1234' }],
      metrics: { orders: 128, revenue: 184500, customers: 86, returns: 3 },
      products: [
        { id: 1, title: 'Wireless Earbuds', price: 1499, rating: 4.3, stock: 24, category: 'Audio' },
        { id: 2, title: 'Smart Watch', price: 2999, rating: 4.1, stock: 12, category: 'Wearables' },
        { id: 3, title: 'Power Bank 20000mAh', price: 1299, rating: 4.5, stock: 40, category: 'Accessories' },
        { id: 4, title: 'Bluetooth Speaker', price: 1899, rating: 4.2, stock: 8, category: 'Audio' },
      ],
    };

    const httpError = (status, data, config) => {
      const error = new Error(`Request failed with status code ${status}`);
      error.response = { status, data, headers: {}, config };
      error.config = config;
      error.isAxiosError = true;
      return error;
    };

    const mockServer = (config) => new Promise((resolve, reject) => {
      const fullUrl = /^https?:/.test(config.url) ? config.url : `${config.baseURL || ''}${config.url}`;
      const [rawPath, rawQuery = ''] = fullUrl.replace(/^https?:\/\/[^/]+/, '').split('?');
      const query = Object.fromEntries(new URLSearchParams(rawQuery));
      Object.entries(config.params || {}).forEach(([k, v]) => { query[k] = String(v); });
      const method = (config.method || 'get').toLowerCase();
      const parts = rawPath.split('/').filter(Boolean);
      const respond = (status, data) => {
        log.net(`[json-server] ${method.toUpperCase()} /${parts.join('/')} ${status}`);
        if (status >= 400) reject(httpError(status, data, config));
        else resolve({ status, statusText: 'OK', data: JSON.parse(JSON.stringify(data)), headers: {}, config });
      };

      setTimeout(() => {
        if (fullUrl.includes('offline')) {
          const error = new Error('Network Error');
          error.isAxiosError = true; error.config = config;
          log.net(`[network] ${method.toUpperCase()} ${fullUrl} — no response`);
          reject(error); return;
        }
        if (parts[0] === 'secure') {
          if (!config.headers.Authorization) { respond(401, { message: 'Missing token' }); return; }
          respond(200, { secret: 'You are authorised ✅', user: database.users[0].name }); return;
        }
        if (parts[0] === 'login' && method === 'post') {
          const user = database.users.find((u) => u.email === config.data.email && u.password === config.data.password);
          if (!user) { respond(401, { message: 'Invalid email or password' }); return; }
          respond(200, { accessToken: `mock-jwt-${user.id}`, user: { id: user.id, name: user.name, email: user.email } }); return;
        }
        const [resource, id] = parts;
        const collection = database[resource];
        if (collection === undefined) { respond(404, {}); return; }
        if (!Array.isArray(collection)) {
          if (method === 'get') respond(200, collection);
          else { database[resource] = { ...collection, ...config.data }; respond(200, database[resource]); }
          return;
        }
        const index = id ? collection.findIndex((item) => String(item.id) === id) : -1;
        if (id && index === -1) { respond(404, {}); return; }
        if (method === 'get') {
          if (id) { respond(200, collection[index]); return; }
          const filtered = collection.filter((item) => Object.entries(query).every(([k, v]) => String(item[k]) === v));
          respond(200, filtered); return;
        }
        if (method === 'post') {
          const created = { id: Math.max(0, ...collection.map((i) => i.id)) + 1, ...config.data };
          collection.push(created); respond(201, created); return;
        }
        if (method === 'put') { collection[index] = { ...config.data, id: collection[index].id }; respond(200, collection[index]); return; }
        if (method === 'patch') { collection[index] = { ...collection[index], ...config.data }; respond(200, collection[index]); return; }
        if (method === 'delete') { collection.splice(index, 1); respond(200, {}); return; }
        respond(405, {});
      }, 450);
    });

    const createInterceptorChain = () => {
      const handlers = [];
      return {
        handlers,
        use(onFulfilled, onRejected) { handlers.push({ onFulfilled, onRejected }); return handlers.length - 1; },
        eject(id) { handlers[id] = null; },
      };
    };

    const createAxios = (defaults = {}) => {
      const instance = {
        defaults: { baseURL: '', timeout: 0, ...defaults, headers: { 'Content-Type': 'application/json', ...(defaults.headers || {}) } },
        interceptors: { request: createInterceptorChain(), response: createInterceptorChain() },
      };
      const request = async (config) => {
        let finalConfig = { ...instance.defaults, ...config, headers: { ...instance.defaults.headers, ...(config.headers || {}) } };
        for (const handler of instance.interceptors.request.handlers) {
          if (handler && handler.onFulfilled) finalConfig = await handler.onFulfilled(finalConfig);
        }
        try {
          let response = await mockServer(finalConfig);
          for (const handler of instance.interceptors.response.handlers) {
            if (handler && handler.onFulfilled) response = await handler.onFulfilled(response);
          }
          return response;
        } catch (error) {
          let currentError = error;
          for (const handler of instance.interceptors.response.handlers) {
            if (!handler || !handler.onRejected) continue;
            try { return await handler.onRejected(currentError); } catch (next) { currentError = next; }
          }
          throw currentError;
        }
      };
      instance.request = request;
      ['get', 'delete', 'head'].forEach((method) => { instance[method] = (url, config = {}) => request({ ...config, url, method }); });
      ['post', 'put', 'patch'].forEach((method) => { instance[method] = (url, data, config = {}) => request({ ...config, url, data, method }); });
      instance.create = (cfg) => createAxios(cfg);
      instance.isAxiosError = (e) => !!(e && e.isAxiosError);
      return instance;
    };
    const axios = createAxios();

    /* ---------------- zustand ---------------- */
    const create = (initializer) => {
      let state;
      const listeners = new Set();
      const setState = (partial, replace) => {
        const next = typeof partial === 'function' ? partial(state) : partial;
        state = replace ? next : { ...state, ...next };
        listeners.forEach((l) => l());
      };
      const getState = () => state;
      const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
      state = initializer(setState, getState);
      const useStore = (selector = (s) => s) => React.useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
      Object.assign(useStore, { getState, setState, subscribe });
      return useStore;
    };

    /* ---------------- rxjs (Subject / BehaviorSubject) ---------------- */
    class Subject {
      constructor() { this.observers = new Set(); this.isStopped = false; }
      next(value) { if (!this.isStopped) this.observers.forEach((o) => o.next && o.next(value)); }
      error(err) { this.observers.forEach((o) => o.error && o.error(err)); this.isStopped = true; }
      complete() { this.observers.forEach((o) => o.complete && o.complete()); this.isStopped = true; }
      subscribe(observerOrNext) {
        const observer = typeof observerOrNext === 'function' ? { next: observerOrNext } : observerOrNext;
        this.observers.add(observer);
        this.onSubscribe(observer);
        return { unsubscribe: () => this.observers.delete(observer) };
      }
      onSubscribe() {}
      asObservable() { return { subscribe: (o) => this.subscribe(o) }; }
    }
    class BehaviorSubject extends Subject {
      constructor(initial) { super(); this.current = initial; }
      getValue() { return this.current; }
      get value() { return this.current; }
      next(value) { this.current = value; super.next(value); }
      onSubscribe(observer) { if (observer.next) observer.next(this.current); }
    }

    /* ---------------- device storage + biometrics (simulated) ---------------- */
    const storage = (() => { try { return global.localStorage; } catch (e) { return null; } })();
    const memory = {};
    const store = {
      get: (k) => (storage ? storage.getItem(k) : memory[k] ?? null),
      set: (k, v) => { if (storage) storage.setItem(k, v); else memory[k] = v; },
      remove: (k) => { if (storage) storage.removeItem(k); else delete memory[k]; },
    };
    const AsyncStorage = {
      getItem: async (key) => store.get(`pg:${key}`),
      setItem: async (key, value) => store.set(`pg:${key}`, value),
      removeItem: async (key) => store.remove(`pg:${key}`),
      clear: async () => storage && Object.keys(storage).filter((k) => k.startsWith('pg:')).forEach((k) => storage.removeItem(k)),
    };
    const SecureStore = {
      getItemAsync: async (key) => store.get(`pgsecure:${key}`),
      setItemAsync: async (key, value) => store.set(`pgsecure:${key}`, value),
      deleteItemAsync: async (key) => store.remove(`pgsecure:${key}`),
    };
    const LocalAuthentication = {
      AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
      hasHardwareAsync: async () => true,
      isEnrolledAsync: async () => true,
      supportedAuthenticationTypesAsync: async () => [1, 2],
      authenticateAsync: ({ promptMessage = 'Authenticate' } = {}) => new Promise((resolve) => {
        setTimeout(() => {
          const isApproved = global.confirm(`🔐 ${promptMessage}\n\nSimulated Face ID / fingerprint.\nOK = recognised, Cancel = failed`);
          log.info(`LocalAuthentication → ${isApproved ? 'success' : 'failed'}`);
          resolve(isApproved ? { success: true } : { success: false, error: 'user_cancel' });
        }, 50);
      }),
    };

    return {
      React,
      useState, useEffect, useRef, useMemo, useContext, createContext, useReducer, useCallback,
      useLayoutEffect: React.useLayoutEffect, Fragment: React.Fragment, memo: React.memo, forwardRef: React.forwardRef,
      View, Text, Image, Pressable, TouchableOpacity, TouchableHighlight, Button, TextInput, ScrollView, FlatList,
      Switch, ActivityIndicator, SafeAreaView, KeyboardAvoidingView, Modal, StatusBar,
      StyleSheet, Alert, Platform, Dimensions, useWindowDimensions, Keyboard, Vibration, Linking,
      Animated, Easing, PanResponder,
      NavigationContainer, createStackNavigator, createNativeStackNavigator: createStackNavigator, useNavigation, useRoute, useFocusEffect,
      axios, create, AsyncStorage, SecureStore, LocalAuthentication, Subject, BehaviorSubject,
    };
  };

  global.createRNShim = createRNShim;
  if (typeof module !== 'undefined') module.exports = { createRNShim };
})(typeof window !== 'undefined' ? window : globalThis);
