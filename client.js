window.__ModuleLoader__.load({
  id: '@local/dsh-thinking-language',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'thinkingLanguage'
    const MODES = ['free', 'zh', 'en']
    const ROUTE = '/api/thinking-language/mode'
    const MODE_KEYS = { free: 'modeFree', zh: 'modeZh', en: 'modeEn' }
    const MODE_HINTS = { free: 'hintFree', zh: 'hintZh', en: 'hintEn' }

    const zh = {
      controlLabel: '思考语言',
      triggerPrefix: '思考',
      modeFree: '自由',
      modeZh: '中文',
      modeEn: 'English',
      hintFree: '模型自行选择内部思考语言（默认）',
      hintZh: '要求内部思考使用简体中文',
      hintEn: '要求内部思考使用英文',
      menuHint: '只影响内部思考，不改变回答语言',
      triggerTitle: '思考语言：{mode} — {hint}',
      triggerAria: '思考语言：{mode}。{hint}',
      loading: '加载中…',
      loadingShort: '…',
      unknownLabel: '未知',
      readErrorShort: '读取设置失败，点击查看',
      pending: '正在保存…',
      saveFailed: '切换失败：{error}',
      readFailed: '无法读取当前设置：{error}',
      readOnly: '当前组合不支持写入设置，只能查看。',
      retry: '重试',
      check: '已选中',
    }

    const en = {
      controlLabel: 'Thinking language',
      triggerPrefix: 'Thinking',
      modeFree: 'Auto',
      modeZh: '中文',
      modeEn: 'English',
      hintFree: 'The model chooses its own reasoning language (default)',
      hintZh: 'Require internal reasoning in Simplified Chinese',
      hintEn: 'Require internal reasoning in English',
      menuHint: 'Changes internal reasoning only, not the answer language',
      triggerTitle: 'Thinking language: {mode} — {hint}',
      triggerAria: 'Thinking language: {mode}. {hint}',
      loading: 'Loading…',
      loadingShort: '…',
      unknownLabel: 'Unknown',
      readErrorShort: 'Could not read the setting; open for details',
      pending: 'Saving…',
      saveFailed: 'Could not switch: {error}',
      readFailed: 'Could not read the current setting: {error}',
      readOnly: 'This composition cannot save the setting; it is read-only here.',
      retry: 'Retry',
      check: 'Selected',
    }

    const CSS = [
      '.dshlang-root{position:relative;display:inline-flex;align-items:center;min-width:0;flex:none}',
      '.dshlang-trigger{display:inline-flex;align-items:center;gap:5px;height:28px;min-width:0;padding:0 4px 0 8px;border:none;border-radius:var(--dsw-radius-sm);outline:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;font-weight:500;white-space:nowrap;cursor:pointer}',
      '.dshlang-trigger[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover)}',
      '@media (hover:hover){.dshlang-trigger:hover:not([aria-disabled="true"]){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}',
      '.dshlang-trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}',
      '.dshlang-trigger[aria-disabled="true"]{color:var(--dsw-alias-label-dimmed);cursor:default}',
      '.dshlang-globe,.dshlang-chevron{flex:none}',
      '.dshlang-globe{color:var(--dsw-alias-label-tertiary)}',
      '.dshlang-chevron{color:var(--dsw-alias-label-caption);transition:transform 120ms ease}',
      '.dshlang-chevron[data-open="true"]{transform:rotate(180deg)}',
      '.dshlang-prefix,.dshlang-dot{color:var(--dsw-alias-label-tertiary)}',
      '.dshlang-value{color:inherit}',
      '@container (max-width:620px){.dshlang-prefix,.dshlang-dot{display:none}}',
      '.dshlang-menu{box-sizing:border-box;position:fixed;position-anchor:var(--dshlang-anchor);top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:max(12px,anchor(left));right:12px;align-self:end;justify-self:start;position-try-fallbacks:--dshlang-wide;width:fit-content;min-width:min(240px,calc(100vw - 24px));max-width:min(280px,calc(100vw - 24px));height:fit-content;max-height:calc(100dvh - 24px);margin:0;padding:4px;overflow-x:hidden;overflow-y:auto;z-index:1100;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);font-size:13px;line-height:20px;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2)}',
      '.dshlang-head{padding:6px 8px 7px;border-bottom:0.5px solid var(--dsw-alias-border-l2);margin-bottom:3px}',
      '.dshlang-head-title{font-size:12px;line-height:16px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dshlang-head-hint{margin-top:2px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-tertiary)}',
      '.dshlang-item{box-sizing:border-box;display:flex;align-items:flex-start;gap:8px;width:100%;min-height:44px;padding:7px 8px;border:none;border-radius:var(--dsw-radius-md);outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}',
      '@media (hover:hover){.dshlang-item:hover:not([aria-disabled="true"]){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshlang-item:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}',
      '.dshlang-item[aria-disabled="true"]{opacity:.5;cursor:default}',
      '.dshlang-item-copy{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}',
      '.dshlang-item-name{font-size:13px;line-height:18px;font-weight:400;color:var(--dsw-alias-label-primary)}',
      '.dshlang-item-desc{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.dshlang-check{display:grid;place-items:center;flex:0 0 14px;height:18px;color:var(--dsw-alias-label-primary)}',
      '.dshlang-check svg{width:14px;height:14px}',
      '.dshlang-status{margin:4px 8px 2px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}',
      '.dshlang-error{margin:4px 2px;padding:6px 8px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover-danger);color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px;overflow-wrap:anywhere}',
      '.dshlang-retry{box-sizing:border-box;display:block;width:100%;min-height:32px;padding:5px 8px;border:none;border-radius:var(--dsw-radius-md);outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}',
      '@media (hover:hover){.dshlang-retry:hover{background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dshlang-retry:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}',
      '@position-try --dshlang-wide{top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;width:auto;max-width:calc(100vw - 24px);align-self:end;justify-self:start;margin:0}',
    ].join('')

    function isText(value) {
      return typeof value === 'string' && value.length > 0
    }

    function messageOf(error) {
      if (error && typeof error.message === 'string' && error.message.length > 0) return error.message
      return String(error || 'Unknown error')
    }

    function ThinkingLanguageControl(props) {
      const t = props.t
      const Portal = props.useDocumentPortal()
      const reactId = String(React.useId()).replace(/[^a-zA-Z0-9_-]/g, '') || 'composer'
      const anchorName = '--dshlang-' + reactId
      const menuId = 'dshlang-menu-' + reactId
      const menuTitleId = 'dshlang-title-' + reactId
      const menuHintId = 'dshlang-hint-' + reactId
      const rootRef = React.useRef(null)
      const triggerRef = React.useRef(null)
      const menuRef = React.useRef(null)
      const pendingRef = React.useRef(false)
      const aliveRef = React.useRef(true)
      const sequenceRef = React.useRef(0)
      const autoFocusOnLoadRef = React.useRef(false)
      const [loaded, setLoaded] = React.useState(false)
      const [mode, setMode] = React.useState('free')
      const [writable, setWritable] = React.useState(true)
      const [open, setOpen] = React.useState(false)
      const [pending, setPending] = React.useState(null)
      const [readError, setReadError] = React.useState(null)
      const [saveError, setSaveError] = React.useState(null)

      React.useEffect(function () {
        aliveRef.current = true
        return function () {
          aliveRef.current = false
        }
      }, [])

      const readMode = React.useCallback(function () {
        if (pendingRef.current) return Promise.resolve()
        const token = ++sequenceRef.current
        return fetch(ROUTE, { cache: 'no-store', credentials: 'same-origin' })
          .then(function (response) {
            return response.json().catch(function () { return null }).then(function (data) {
              return { response: response, data: data }
            })
          })
          .then(function (result) {
            const data = result.data
            if (!result.response.ok || data === null || typeof data !== 'object') {
              throw new Error(data && typeof data.error === 'string' ? data.error : 'HTTP ' + result.response.status)
            }
            if (!isText(data.mode) || MODES.indexOf(data.mode) < 0) {
              throw new Error('The Host returned an unknown thinking-language mode.')
            }
            if (!aliveRef.current || token !== sequenceRef.current) return
            setMode(data.mode)
            setWritable(data.writable !== false)
            setLoaded(true)
            setReadError(null)
          })
          .catch(function (error) {
            if (!aliveRef.current || token !== sequenceRef.current) return
            setReadError(t('readFailed', { error: messageOf(error) }))
          })
      }, [t])

      React.useEffect(function () {
        readMode()
        const timer = setInterval(function () {
          if (!pendingRef.current) readMode()
        }, 8000)
        const onFocus = function () {
          if (!pendingRef.current) readMode()
        }
        const onVisibility = function () {
          if (document.visibilityState === 'visible' && !pendingRef.current) readMode()
        }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return function () {
          clearInterval(timer)
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [readMode])

      const closeAndFocus = React.useCallback(function () {
        if (pendingRef.current) return
        setOpen(false)
        if (triggerRef.current) triggerRef.current.focus()
      }, [])

      const menuItems = React.useCallback(function () {
        const menu = menuRef.current
        if (menu === null) return []
        const all = Array.prototype.slice.call(menu.querySelectorAll('[role="menuitemradio"], [role="menuitem"]'))
        const enabled = all.filter(function (item) { return item.getAttribute('aria-disabled') !== 'true' })
        return enabled.length > 0 ? enabled : all
      }, [])

      const onPortalKeyDown = React.useCallback(function (event) {
        if (pendingRef.current) {
          if (event.key === 'Escape' || event.key === 'Tab') {
            event.preventDefault()
            event.stopPropagation()
          }
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          closeAndFocus()
          return
        }
        if (event.key === 'Tab') {
          event.preventDefault()
          closeAndFocus()
          return
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
        const menu = menuRef.current
        if (menu === null || !menu.contains(document.activeElement)) return
        const items = menuItems()
        if (items.length === 0) return
        event.preventDefault()
        autoFocusOnLoadRef.current = false
        const current = items.indexOf(document.activeElement)
        let next = 0
        if (event.key === 'End') next = items.length - 1
        else if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % items.length
        else if (event.key === 'ArrowUp') next = current <= 0 ? items.length - 1 : current - 1
        items[next].focus()
      }, [closeAndFocus, menuItems])

      React.useEffect(function () {
        if (!open) return undefined
        autoFocusOnLoadRef.current = !loaded
        const menu = menuRef.current
        if (menu !== null) {
          const retry = menu.querySelector('.dshlang-retry')
          const selected = menu.querySelector('[role="menuitemradio"][aria-checked="true"]')
          const first = menu.querySelector('[role="menuitemradio"]')
          const target = (!loaded && readError !== null && retry !== null)
            ? retry
            : (selected || first || retry)
          if (target !== null) target.focus()
        }
        return undefined
      }, [open])

      React.useEffect(function () {
        if (open && !loaded) readMode()
      }, [open, loaded, readMode])

      React.useEffect(function () {
        if (!open || !loaded || readError !== null) return
        const menu = menuRef.current
        if (menu === null) return
        const active = document.activeElement
        const shouldFocus = autoFocusOnLoadRef.current
          || active === document.body
          || active === triggerRef.current
          || !menu.contains(active)
        if (!shouldFocus) return
        autoFocusOnLoadRef.current = false
        const selected = menu.querySelector('[role="menuitemradio"][aria-checked="true"]')
        if (selected !== null) selected.focus()
      }, [open, loaded, readError])

      React.useEffect(function () {
        if (!open || loaded || readError === null || !autoFocusOnLoadRef.current) return
        const menu = menuRef.current
        if (menu === null) return
        autoFocusOnLoadRef.current = false
        const retry = menu.querySelector('.dshlang-retry')
        if (retry !== null) retry.focus()
      }, [open, loaded, readError])

      React.useEffect(function () {
        if (!open) return undefined
        const onOutside = function (event) {
          if (pendingRef.current) return
          if (rootRef.current !== null && rootRef.current.contains(event.target)) return
          if (menuRef.current !== null && menuRef.current.contains(event.target)) return
          setOpen(false)
        }
        document.addEventListener('pointerdown', onOutside, true)
        document.addEventListener('mousedown', onOutside, true)
        return function () {
          document.removeEventListener('pointerdown', onOutside, true)
          document.removeEventListener('mousedown', onOutside, true)
        }
      }, [open])

      const choose = React.useCallback(function (nextMode) {
        if (pendingRef.current || !loaded || !writable || MODES.indexOf(nextMode) < 0) return
        if (nextMode === mode) {
          setSaveError(null)
          closeAndFocus()
          return
        }
        pendingRef.current = true
        sequenceRef.current += 1
        setPending(nextMode)
        setSaveError(null)
        setReadError(null)
        fetch(ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ mode: nextMode }),
        })
          .then(function (response) {
            return response.json().catch(function () { return null }).then(function (data) {
              return { response: response, data: data }
            })
          })
          .then(function (result) {
            const data = result.data
            if (!result.response.ok || data === null || typeof data !== 'object' || data.ok !== true) {
              throw new Error(data && typeof data.error === 'string' ? data.error : 'HTTP ' + result.response.status)
            }
            if (!aliveRef.current) return
            setMode(isText(data.mode) && MODES.indexOf(data.mode) >= 0 ? data.mode : nextMode)
            setLoaded(true)
            setSaveError(null)
            setReadError(null)
            setPending(null)
            pendingRef.current = false
            setOpen(false)
            if (triggerRef.current) triggerRef.current.focus()
          })
          .catch(function (error) {
            if (!aliveRef.current) return
            pendingRef.current = false
            setPending(null)
            setSaveError(t('saveFailed', { error: messageOf(error) }))
          })
      }, [closeAndFocus, loaded, mode, t, writable])

      const readFailed = readError !== null && !loaded
      const modeLabel = loaded ? t(MODE_KEYS[mode]) : (readFailed ? t('unknownLabel') : t('loadingShort'))
      const modeHint = loaded ? t(MODE_HINTS[mode]) : (readFailed ? t('readErrorShort') : t('loading'))
      const triggerAria = t('triggerAria', { mode: modeLabel, hint: modeHint })
      const triggerTitle = t('triggerTitle', { mode: modeLabel, hint: modeHint })
      const busy = pending !== null
      const blocked = busy || !loaded || !writable

      const triggerChildren = [
        h('svg', {
          key: 'globe', className: 'dshlang-globe', viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round',
        },
          h('circle', { cx: 8, cy: 8, r: 5.4 }),
          h('ellipse', { cx: 8, cy: 8, rx: 2.4, ry: 5.4 }),
          h('path', { d: 'M2.8 8h10.4' }),
        ),
        h('span', { key: 'prefix', className: 'dshlang-prefix' }, t('triggerPrefix')),
        h('span', { key: 'dot', className: 'dshlang-dot', 'aria-hidden': true }, '·'),
        h('span', { key: 'value', className: 'dshlang-value' }, modeLabel),
        h('svg', {
          key: 'chevron', className: 'dshlang-chevron', viewBox: '0 0 12 12', width: 12, height: 12,
          'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round',
          'data-open': open ? 'true' : 'false',
        }, h('path', { d: 'M3 4.5 6 7.5 9 4.5' })),
      ]

      const items = MODES.map(function (id) {
        const selected = loaded && mode === id
        return h('button', {
          key: id,
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': selected,
          'aria-disabled': blocked ? 'true' : undefined,
          tabIndex: selected ? 0 : -1,
          className: 'dshlang-item',
          onClick: function () { choose(id) },
        },
          h('span', { className: 'dshlang-item-copy' },
            h('span', { className: 'dshlang-item-name' }, t(MODE_KEYS[id])),
            h('span', { className: 'dshlang-item-desc' }, t(MODE_HINTS[id])),
          ),
          h('span', { className: 'dshlang-check', 'aria-hidden': true },
            selected
              ? h('svg', { viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M2.8 7.2 5.7 10l5.5-6' }))
              : null,
          ),
        )
      })

      const menuError = saveError !== null ? saveError : readError
      const menu = open ? h(Portal, { onKeyDownCapture: onPortalKeyDown },
        h('div', {
          ref: menuRef,
          id: menuId,
          className: 'dshlang-menu',
          style: { positionAnchor: anchorName },
          role: 'menu',
          'aria-labelledby': menuTitleId,
          'aria-describedby': menuHintId,
          'aria-busy': busy ? 'true' : undefined,
          'data-dshlang-mode': mode,
        },
          h('div', { className: 'dshlang-head' },
            h('div', { id: menuTitleId, className: 'dshlang-head-title' }, t('controlLabel')),
            h('div', { id: menuHintId, className: 'dshlang-head-hint' }, t('menuHint')),
          ),
          menuError !== null ? h('div', { className: 'dshlang-error', role: 'alert' }, menuError) : null,
          readError !== null ? h('button', {
            type: 'button', role: 'menuitem', className: 'dshlang-retry', tabIndex: -1,
            onClick: function () { readMode() },
          }, t('retry')) : null,
          items,
          !loaded && readError === null ? h('div', { className: 'dshlang-status', role: 'status' }, t('loading')) : null,
          busy ? h('div', { className: 'dshlang-status', role: 'status' }, t('pending')) : null,
          !writable ? h('div', { className: 'dshlang-status', role: 'status' }, t('readOnly')) : null,
        ),
      ) : null

      return h('span', { ref: rootRef, className: 'dshlang-root', 'data-dshlang-mode': mode },
        h('style', null, CSS),
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'dshlang-trigger',
          style: { anchorName: anchorName },
          'aria-label': triggerAria,
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': menuId,
          'aria-busy': busy ? 'true' : undefined,
          'aria-disabled': busy ? 'true' : undefined,
          title: triggerTitle,
          onClick: function () {
            if (pendingRef.current) return
            if (open) {
              setOpen(false)
            } else {
              setSaveError(null)
              setOpen(true)
            }
          },
          onKeyDown: function (event) {
            if (pendingRef.current) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              if (!open) {
                setSaveError(null)
                setOpen(true)
              }
            } else if (event.key === 'Escape' && open) {
              event.preventDefault()
              closeAndFocus()
            }
          },
        }, triggerChildren),
        menu,
      )
    }

    return {
      name: 'thinking-language-ui',
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en })
        }, 'thinking-language: dictionaries')
        ctx.slots.inject('conversation.input.left', function () {
          return ctx.slots.register({
            name: 'conversation.input.left',
            id: 'thinking-language',
            // After the shipped prompt/permission controls and the memory toggle (45).
            order: 46,
            label: function () { return t('controlLabel') },
            locale: NS,
          }, ThinkingLanguageControl)
        })
      },
    }
  },
})
