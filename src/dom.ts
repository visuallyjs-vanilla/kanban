export type Child = Node | string | number | boolean | null | undefined | Child[]
type Attributes = Record<string, any>
const events = new WeakMap<Element, Record<string, EventListener>>()
const refs = new WeakMap<Element, any>()
export function append(parent: Node, children: Child) {
  if (Array.isArray(children)) children.forEach((child) => append(parent, child))
  else if (children != null && typeof children !== 'boolean') {
    parent.appendChild(children instanceof Node ? children : document.createTextNode(String(children)))
  }
}
export function domElement(tag: string, attrs: Attributes = {}, ...children: Child[]): HTMLElement {
  const svg =
    /^(svg|g|path|rect|polyline|polygon|circle|ellipse|line|text|tspan|defs|linearGradient|stop|clipPath|pattern|marker|use)$/.test(
      tag,
    )
  const node = (
    svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag)
  ) as HTMLElement
  const handlers: Record<string, EventListener> = {}
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || key === 'key' || (key === 'value' && !svg)) continue
    if (key === 'ref') {
      refs.set(node, value)
      value.current = node
    } else if (key.startsWith('on') && typeof value === 'function') {
      const type = key.slice(2).toLowerCase()
      const name =
        type === 'change' &&
        (tag === 'textarea' ||
          (tag === 'input' && !['file', 'radio', 'checkbox', 'color'].includes(attrs.type)))
          ? 'input'
          : type
      handlers[name] = value
      node.addEventListener(name, value)
    } else if (key === 'style') {
      for (const [k, v] of Object.entries(value)) {
        if (v == null) continue
        const css = k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
        node.style.setProperty(
          css,
          typeof v === 'number' &&
            v !== 0 &&
            !/^(opacity|zIndex|fontWeight|flex|flexGrow|lineHeight|order|flexShrink)$/.test(k)
            ? v + 'px'
            : String(v),
        )
      }
    } else if (
      ['disabled', 'checked', 'readOnly', 'multiple', 'selected', 'hidden', 'autoFocus', 'required'].includes(
        key,
      )
    ) {
      if (value) node.setAttribute(key, '')
    } else {
      const name =
        key === 'className'
          ? 'class'
          : key === 'htmlFor'
            ? 'for'
            : svg && /^(stroke|fill|font|text|clip|stop|dominant)[A-Z]/.test(key)
              ? key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
              : key
      node.setAttribute(name, String(value))
    }
  }
  if (Object.keys(handlers).length) events.set(node, handlers)
  append(node, children)
  if (attrs.value != null && !svg) (node as HTMLInputElement).value = String(attrs.value)
  return node
}
// Patch DOM in place to preserve focus and keep VisuallyJS-managed children mounted.
export function paint(parent: Element, content: Child) {
  const next = document.createDocumentFragment()
  append(next, content)
  syncChildren(parent, next)
}
function syncChildren(parent: Element, next: ParentNode) {
  const incoming = Array.from(next.childNodes)
  for (const [i, fresh] of incoming.entries()) {
    const old = parent.childNodes[i]
    if (!old) {
      parent.appendChild(fresh)
      continue
    }
    if (old.nodeName !== fresh.nodeName) {
      old.replaceWith(fresh)
      continue
    }
    if (old instanceof Element && fresh instanceof Element) syncElement(old, fresh)
    else if (old.nodeValue !== fresh.nodeValue) old.nodeValue = fresh.nodeValue
  }
  while (parent.childNodes.length > incoming.length) parent.lastChild!.remove()
}
export function syncElement(old: Element, fresh: Element) {
  if (old.hasAttribute('data-vjs-group-content')) return
  if (old.hasAttribute('data-island') || fresh.hasAttribute('data-island')) {
    if (old.getAttribute('data-island') !== fresh.getAttribute('data-island')) old.replaceWith(fresh)
    return
  }
  for (const key of old.getAttributeNames())
    if (!fresh.hasAttribute(key) && !key.startsWith('data-vjs-')) old.removeAttribute(key)
  for (const key of fresh.getAttributeNames())
    if (old.getAttribute(key) !== fresh.getAttribute(key)) old.setAttribute(key, fresh.getAttribute(key)!)
  for (const [name, fn] of Object.entries(events.get(old) || {})) old.removeEventListener(name, fn)
  const handlers = events.get(fresh) || {}
  for (const [name, fn] of Object.entries(handlers)) old.addEventListener(name, fn)
  events.set(old, handlers)
  const ref = refs.get(fresh)
  if (ref) ref.current = old
  syncChildren(old, fresh)
  if (
    old instanceof HTMLInputElement ||
    old instanceof HTMLSelectElement ||
    old instanceof HTMLTextAreaElement
  ) {
    const field = fresh as HTMLInputElement
    if (!old.hasAttribute('vjs-att') && old.value !== field.value && old.type !== 'file')
      old.value = field.value
    if (old instanceof HTMLInputElement && old.type === 'checkbox') old.checked = field.checked
  }
}
// Coalesce local state changes and render only while this panel is mounted.
export function panel(name: string, draw: () => Child) {
  const host = domElement('div', { 'data-island': name, style: { display: 'contents' } })
  host.addEventListener('modelchange', refresh)
  let pending = false
  function refresh() {
    if (pending) return
    pending = true
    queueMicrotask(() => {
      pending = false
      if (host.isConnected) paint(host, draw())
    })
  }
  return {
    host,
    refresh,
    show() {
      append(host, draw())
      return host
    },
  }
}
// Initialise after insertion and release subscriptions when the host leaves the document.
export function connected(node: HTMLElement, setup: () => unknown) {
  queueMicrotask(() => {
    if (!node.isConnected) return
    const dispose = setup()
    if (typeof dispose === 'function') {
      const observer = new MutationObserver(() => {
        if (!node.isConnected) {
          observer.disconnect()
          dispose()
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
    }
  })
  return node
}
