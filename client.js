// 随手问 — browser half.
//
// Adds one deliberately small, discoverable entry beside the main conversation
// composer. It reuses DSH's native side-conversation engine and the official
// right-sidebar Side conversation component; this module owns only the button,
// its in-flight state, and failure feedback. The main Session is never written:
// sidechat.fork creates a child with origin "side" and parentSession recording
// the source. The source receives no new conversation messages or model
// context. (After the side chat is first used, the official sidechat plugin
// adds an invisible forked-index metadata record to the source for its panel.)

window.__ModuleLoader__.load({
  id: 'dsh-quick-side-ask',
  factory(require) {
    const React = require('react');
    const { useState, useSyncExternalStore } = React;
    const h = React.createElement;

    const NS = 'quickSideAsk';
    const SIDE_TAB_KIND = 'sidechat';
    const SIDE_ADDRESS_PREFIX = 'dsh-resource://sidechat/session/';
    const OPEN_WAIT_MS = 15000;

    // ── localized UI copy (zh + en are the two required locale dictionaries) ──
    const zh = {
      'action': '随手问',
      'action.busy': '正在开启…',
      'tooltip': '开一条独立的侧聊，不写入主对话（也可用 /side）',
      'title': '随手问',
      'errors.noTurn': '主对话还没有开始的轮次。先聊一句，再随手问。',
      'errors.failed': '没能打开侧聊。主对话未受影响，请稍后再试。',
      'errors.subagent': '子智能体的对话里不能再开侧聊。',
      'errors.side': '侧聊里不能再开侧聊。',
      'dismiss': '关闭提示',
    };

    const en = {
      'action': 'Quick ask',
      'action.busy': 'Opening…',
      'tooltip': 'Open an independent side chat without adding to the main conversation (or use /side)',
      'title': 'Quick ask',
      'errors.noTurn': 'The main conversation has no started turn yet. Send one message first, then ask here.',
      'errors.failed': 'Could not open the side chat. The main conversation is unaffected; try again.',
      'errors.subagent': 'A subagent conversation cannot start a side chat.',
      'errors.side': 'A side chat cannot start another side chat.',
      'dismiss': 'Dismiss notice',
    };

    // ── component-local styles; colors come only from the host theme tokens ──
    const styles = `
      .qsa-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        height: 28px;
        padding: 0 10px;
        margin-inline-start: 2px;
        box-sizing: border-box;
        border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 999px;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        font: inherit;
        font-size: 12px;
        font-weight: 500;
        line-height: 18px;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color .15s ease, border-color .15s ease, color .15s ease;
      }
      .qsa-button:hover:not(:disabled),
      .qsa-button:focus-visible {
        color: var(--dsw-alias-label-primary);
        border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 50%, var(--dsw-alias-border-l1));
        background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
        outline: none;
      }
      .qsa-button:focus-visible {
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, transparent);
      }
      .qsa-button:disabled {
        cursor: progress;
        opacity: .72;
      }
      .qsa-icon {
        display: block;
        flex: none;
        width: 16px;
        height: 16px;
        color: var(--dsw-alias-brand-primary);
      }
      .qsa-sr {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      .qsa-spinner {
        display: block;
        flex: none;
        width: 13px;
        height: 13px;
        box-sizing: border-box;
        border: 1.7px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, transparent);
        border-top-color: var(--dsw-alias-brand-primary);
        border-radius: 50%;
        animation: qsa-spin .75s linear infinite;
      }
      @keyframes qsa-spin { to { transform: rotate(360deg); } }
      .qsa-toast {
        position: fixed;
        left: 50%;
        bottom: 104px;
        z-index: 2147482000;
        display: flex;
        align-items: flex-start;
        gap: 9px;
        width: max-content;
        max-width: min(460px, calc(100vw - 32px));
        padding: 10px 10px 10px 12px;
        box-sizing: border-box;
        transform: translateX(-50%);
        border: 1px solid var(--dsw-alias-border-l2);
        border-radius: 12px;
        background: var(--dsw-alias-bg-overlay);
        color: var(--dsw-alias-label-primary);
        font: inherit;
        font-size: 13px;
        line-height: 20px;
        animation: qsa-toast-in .16s ease-out;
      }
      @keyframes qsa-toast-in {
        from { opacity: 0; transform: translate(-50%, 6px); }
        to { opacity: 1; transform: translate(-50%, 0); }
      }
      .qsa-toast-mark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 18px;
        height: 18px;
        margin-top: 1px;
        box-sizing: border-box;
        border-radius: 50%;
        color: var(--dsw-alias-state-error-primary);
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 16%, transparent);
        font-size: 12px;
        font-weight: 700;
        line-height: 18px;
      }
      .qsa-toast-text { flex: 1; min-width: 0; }
      .qsa-toast-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--dsw-alias-label-secondary);
        font: inherit;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .qsa-toast-close:hover,
      .qsa-toast-close:focus-visible {
        color: var(--dsw-alias-label-primary);
        background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent);
        outline: none;
      }
      @media (max-width: 560px) {
        .qsa-button { padding: 0 8px; }
        .qsa-button-label { display: none; }
      }
      @media (prefers-reduced-motion: reduce) {
        .qsa-button { transition: none; }
        .qsa-spinner { animation-duration: 1.8s; }
        .qsa-toast { animation: none; }
      }
    `;

    function QuickAskIcon() {
      return h(
        'svg',
        {
          className: 'qsa-icon',
          viewBox: '0 0 20 20',
          fill: 'none',
          'aria-hidden': 'true',
          focusable: 'false',
        },
        h('path', {
          d: 'M5.25 3.5h9.5A3.25 3.25 0 0 1 18 6.75v4.5a3.25 3.25 0 0 1-3.25 3.25H9.85L6 17.55c-.66.53-1.5.07-1.5-.78v-2.15A3.25 3.25 0 0 1 2 11.25v-4.5A3.25 3.25 0 0 1 5.25 3.5Z',
          stroke: 'currentColor',
          strokeWidth: 1.55,
          strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M8 7.35a2.05 2.05 0 1 1 3.1 1.72c-.68.42-1 .85-1 1.55',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
        }),
        h('circle', { cx: 10.1, cy: 12.42, r: 0.86, fill: 'currentColor' }),
      );
    }

    function registerUi(ctx) {
      let alive = true;
      let notice = null;
      let serial = 0;
      let noticeTimer;
      const noticeListeners = new Set();
      const inFlight = new Set();

      const noticeStore = {
        subscribe(listener) {
          noticeListeners.add(listener);
          return () => { noticeListeners.delete(listener); };
        },
        getSnapshot() { return notice; },
      };

      function publish(key) {
        if (!alive) return;
        notice = { serial: ++serial, key };
        for (const listener of noticeListeners) listener();
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => {
          if (!alive) return;
          notice = null;
          for (const listener of noticeListeners) listener();
        }, 6500);
      }

      function dismissNotice() {
        if (!alive) return;
        clearTimeout(noticeTimer);
        notice = null;
        for (const listener of noticeListeners) listener();
      }

      function waitUntilListed(childId) {
        const { list } = ctx.sessions;
        if (list.getSnapshot().byId[childId] !== undefined) return Promise.resolve(true);
        return new Promise((resolve) => {
          let settled = false;
          let waitTimer;
          let unsubscribe = () => {};
          const finish = (listed) => {
            if (settled) return;
            settled = true;
            clearTimeout(waitTimer);
            unsubscribe();
            resolve(listed);
          };
          unsubscribe = list.subscribe(() => {
            if (!alive) finish(false);
            else if (list.getSnapshot().byId[childId] !== undefined) finish(true);
          });
          waitTimer = setTimeout(() => finish(false), OPEN_WAIT_MS);
        });
      }

      async function archiveUnused(childId) {
        try {
          await ctx.remote.sidechat.archiveUnused({ sessionId: childId });
        } catch (error) {
          console.warn('[quick-side-ask] could not archive the unused side session', childId, error);
        }
      }

      async function launch(sessionId, t) {
        if (!alive || inFlight.has(sessionId)) return false;

        const row = ctx.sessions.list.getSnapshot().byId[sessionId];
        const origin = row === undefined ? undefined : row.origin;
        if (origin === 'subagent' || origin === 'side') {
          publish(origin === 'subagent' ? 'errors.subagent' : 'errors.side');
          return false;
        }

        // A brand-new, still-blank Session may not yet be mounted in the main
        // area. Keep going so the Host can answer with its precise "no started
        // turn" refusal; fall back to the composer's Session for it.
        const main = ctx.sidebarRight.mounted.getSnapshot() ?? sessionId;

        inFlight.add(sessionId);
        let childId;
        try {
          const result = await ctx.remote.sidechat.fork({
            sessionId,
            titlePrefix: t('title'),
          });
          if (!alive) return false;

          if (!result.ok) {
            const error = result.error;
            if (error && error.code === 'session/fork-unavailable') {
              publish('errors.noTurn');
              return false;
            }
            if (
              error
              && error.code === 'session/workspace-attach-failed'
              && error.details
              && error.details.sessionId
            ) {
              // The Host published the child before workspace attachment failed.
              // Like the official component, still open that existing side chat.
              childId = error.details.sessionId;
              console.error('[quick-side-ask] workspace attachment failed; opening the created side session', error);
            } else {
              console.error('[quick-side-ask] sidechat.fork failed', result.error);
              publish('errors.failed');
              return false;
            }
          } else {
            childId = result.value.sessionId;
          }

          const listed = await waitUntilListed(childId);
          if (!alive) return false;
          if (!listed) {
            console.warn('[quick-side-ask] side session was not listed in time', childId);
            await archiveUnused(childId);
            if (alive) publish('errors.failed');
            return false;
          }

          try {
            ctx.sidebarRight.openResourceIn(
              main,
              SIDE_ADDRESS_PREFIX + encodeURIComponent(childId),
              { kind: SIDE_TAB_KIND },
            );
            return true;
          } catch (openError) {
            console.error('[quick-side-ask] failed to open the side conversation tab', openError);
            await archiveUnused(childId);
            if (alive) publish('errors.failed');
            return false;
          }
        } catch (error) {
          console.error('[quick-side-ask] failed to open a side conversation', error);
          if (childId !== undefined) await archiveUnused(childId);
          if (alive) publish('errors.failed');
          return false;
        } finally {
          inFlight.delete(sessionId);
        }
      }

      function QuickAskButton(props) {
        const { sessionId, t, useSessions } = props;
        const [busy, setBusy] = useState(false);
        const hintId = 'quick-side-ask-hint-' + sessionId;
        const origin = useSessions((list) => {
          const row = list.byId[sessionId];
          return row === undefined ? undefined : row.origin;
        });

        // Native side conversations cannot be nested. Subagent conversations
        // also cannot be a source, so keep the entry out of those composers.
        if (origin === 'side' || origin === 'subagent') return null;

        return h(
          React.Fragment,
          null,
          h(
            'button',
            {
              type: 'button',
              className: 'qsa-button',
              title: t('tooltip'),
              'aria-label': busy ? t('action.busy') : t('action'),
              'aria-describedby': hintId,
              'aria-busy': busy ? 'true' : undefined,
              disabled: busy,
              onClick: () => {
                if (busy) return;
                setBusy(true);
                Promise.resolve(launch(sessionId, t)).finally(() => {
                  if (alive) setBusy(false);
                });
              },
            },
            busy ? h('span', { className: 'qsa-spinner', 'aria-hidden': 'true' }) : h(QuickAskIcon),
            h('span', { className: 'qsa-button-label', 'aria-live': 'polite' }, busy ? t('action.busy') : t('action')),
          ),
          h('span', { id: hintId, className: 'qsa-sr' }, t('tooltip')),
        );
      }

      function NoticeOverlay(props) {
        const { t } = props;
        const current = useSyncExternalStore(
          noticeStore.subscribe,
          noticeStore.getSnapshot,
          noticeStore.getSnapshot,
        );
        return h(
          React.Fragment,
          null,
          h('style', { 'data-plugin-css': 'dsh-quick-side-ask' }, styles),
          current === null
            ? null
            : h(
                'div',
                { className: 'qsa-toast', role: 'alert', 'data-plugin': 'dsh-quick-side-ask' },
                h('span', { className: 'qsa-toast-mark', 'aria-hidden': 'true' }, '!'),
                h('span', { className: 'qsa-toast-text' }, t(current.key)),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'qsa-toast-close',
                    'aria-label': t('dismiss'),
                    title: t('dismiss'),
                    onClick: dismissNotice,
                  },
                  '×',
                ),
              ),
        );
      }

      ctx.effect(
        () => () => {
          alive = false;
          clearTimeout(noticeTimer);
          notice = null;
          inFlight.clear();
          for (const listener of [...noticeListeners]) listener();
        },
        'quick-side-ask: pending state',
      );

      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'quick-side-ask: dictionaries');

      ctx.effect(
        () => ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'quick-side-ask',
          order: 40,
          locale: NS,
        }, QuickAskButton)),
        'quick-side-ask: composer entry',
      );

      ctx.effect(
        () => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'quick-side-ask.toast',
          order: 1100,
          locale: NS,
        }, NoticeOverlay)),
        'quick-side-ask: notice overlay',
      );
    }

    return {
      inject: ['locale', 'slots'],
      apply(ctx) {
        // Wait for the official sidechat Remote before offering the button.
        // Without that plugin this entry stays dormant instead of failing hard.
        ctx.inject(
          ['remote', 'remote.sidechat', 'sessions', 'sidebarRight', 'locale', 'slots'],
          registerUi,
        );
      },
    };
  },
});
