import { useEffect, useState } from 'react'
import { LOGO_SRC } from './logo'

/** 會員功能總開關：false＝正式網站先隱藏所有會員相關的東西（加入會員、會員專區、經營手冊、會員教案庫、
 *  登入、留言、會員限定的團隊活動與模板）。要重新開放，改成 true 再部署即可。 */
export const MEMBERS_VISIBLE = false
/** 開關關閉時看不到的頁面：直接打網址會回到首頁 */
export const MEMBER_ROUTES = new Set(['join', 'member', 'handbook', 'lessons', 'notifications', 'logout'])
const hiddenRoute = (id: string) => !MEMBERS_VISIBLE && (MEMBER_ROUTES.has(id) || id.startsWith('lesson-'))

export type RouteId = '' | 'about' | 'join' | 'resources' | 'map' | 'handbook' | 'events' | 'column' | 'match' | 'lessons' | 'member' | 'privacy' | 'logout'

export const NAV: { group: string; items: { id: RouteId; label: string; desc: string }[] }[] = [
  { group: '認識布穀島', items: [
    { id: '', label: '首頁', desc: '我們為什麼串聯' },
    { id: 'about', label: '關於我們', desc: '誰在做這件事' },
    { id: 'column', label: '專欄', desc: '服務故事與經驗' },
    { id: 'events', label: '活動', desc: '報名與活動紀錄' },
  ] },
  { group: '找資源', items: [
    { id: 'resources', label: '公開資料庫', desc: '贊助、教學資源、講師，人人可查' },
    { id: 'map', label: '社團地圖', desc: '全台社團在哪裡、社團介紹' },
    { id: 'match', label: '需求媒合', desc: '提出需求或提供資源' },
  ] },
  { group: '島鏈會員', items: [
    { id: 'join', label: '加入會員', desc: '成為島鏈的一份子' },
    { id: 'member', label: '會員專區', desc: '公告、社團名錄、會員資源' },
    { id: 'handbook', label: '經營手冊', desc: '一屆傳一屆的做法' },
    { id: 'lessons', label: '會員教案庫', desc: '會員社團分享的教案' },
  ] },
]
const SHOWN_NAV = NAV.filter(g => MEMBERS_VISIBLE || g.group !== '島鏈會員')
export const ALL_ROUTES = NAV.flatMap(g => g.items)
/** 已登入的會員不用再看到「加入會員」：選單、頁尾都拿掉這一項 */
export const routesFor = (member: boolean) => SHOWN_NAV.map(g => ({ ...g, items: g.items.filter(it => !(member && it.id === 'join')) }))
// Two URL styles. The real site (Vite build on Vercel) uses normal paths like /join and /column/friends-1,
// so Google can index every page. The single-file claude.ai preview can't serve paths, so it keeps #join.
declare const __PATH_ROUTES__: boolean
export const PATH_ROUTES = typeof __PATH_ROUTES__ !== 'undefined' && __PATH_ROUTES__

const PAGE_IDS = new Set<string>([...ALL_ROUTES.map(r => r.id), 'privacy', 'logout', 'notifications']) // privacy 隱私權政策（頁尾連結）、logout 登出頁（選單與會員專區的「登出」）
const isRoute = (id: string) => PAGE_IDS.has(id) || /^(post|event|lesson)-[a-z0-9-]+$/.test(id)

/** link to a page id ('', 'join', …), an article ('post-friends-1' → /column/friends-1) or an event ('event-…' → /events/…) */
export const to = (id: string) =>
  !PATH_ROUTES ? (id ? '#' + id : '#')
    : id.startsWith('post-') ? '/column/' + id.slice(5)
    : id.startsWith('event-') ? '/events/' + id.slice(6)
    : id.startsWith('lesson-') ? '/lessons/' + id.slice(7)
    : '/' + id

// a route is a page id, an article id like "post-friends-1" or an event id like "event-20260426-1330"
function fromHash(): string | null {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''))
  return isRoute(h) ? h : null
}
function fromPath(path: string): string | null {
  const p = decodeURIComponent(path).replace(/\/+$/, '').replace(/^\//, '')
  const m = p.match(/^(column|events|lessons)\/([a-z0-9-]+)$/)
  if (m) return ({ column: 'post-', events: 'event-', lessons: 'lesson-' } as Record<string, string>)[m[1]] + m[2]
  return PAGE_IDS.has(p) ? p : null
}
function read(): string {
  const id = (!PATH_ROUTES ? fromHash() : fromPath(location.pathname)) ?? ''
  if (!hiddenRoute(id)) return id
  // 會員功能隱藏中：會員相關網址回到首頁
  if (PATH_ROUTES) history.replaceState(null, '', '/'); else history.replaceState(null, '', location.pathname + location.search)
  return ''
}

/** 程式裡換頁（例如存檔後到新教案）：路徑模式不重新載入整個網站 */
export function go(id: string) {
  if (!PATH_ROUTES) { location.hash = id; return }
  history.pushState(null, '', to(id))
  dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
}

export function useRoute(): string {
  const [r, setR] = useState<string>(() => {
    // old links shared as …/#join or …/#post-friends-1 keep working: move them to the path version
    if (PATH_ROUTES) { const h = fromHash(); if (h !== null && h !== '') history.replaceState(null, '', to(h)) }
    return read()
  })
  useEffect(() => {
    const go = () => { setR(read()); window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }
    if (!PATH_ROUTES) {
      addEventListener('hashchange', go)
      return () => removeEventListener('hashchange', go)
    }
    // path mode: handle clicks on our own page links without reloading the whole site
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = e.target instanceof Element ? e.target.closest('a') : null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      const id = url.hash && url.pathname === location.pathname ? null : fromPath(url.pathname)
      if (id === null) return
      e.preventDefault()
      const destination = url.pathname + url.search + url.hash
      if (url.href !== location.href) history.pushState(null, '', destination)
      go()
    }
    const back = () => setR(read())
    addEventListener('click', click)
    addEventListener('popstate', back)
    return () => { removeEventListener('click', click); removeEventListener('popstate', back) }
  }, [])
  return r
}

export function Logo({ className, label }: { className?: string; label?: string }) {
  return <img className={'logo ' + (className || '')} src={LOGO_SRC} alt={label || ''} width={320} height={320} decoding="async" />
}
