import {
  createSurface,
  type Surface,
  type SurfaceOptions,
  type BrowserUIModel,
  type ModelOptions,
  ControlsComponent,
  type ControlsComponentOptions,
  Inspector,
  EVENT_DATA_UPDATED,
  EVENT_GRAPH_CLEARED,
  type Vertex,
  type VanillaSurfaceOptions,
  type Base,
} from '@visuallyjs/browser-ui'
import { domElement, append, paint, type Child } from './dom'
let surface: Surface
export function getSurface() {
  return surface
}
const ready: Array<(ui: Surface) => void> = []
export function whenReady(fn: (ui: Surface) => void) {
  if (surface) fn(surface)
  else ready.push(fn)
}
// Native custom tags delegate rendering and model updates to the same view.
const tags: NonNullable<VanillaSurfaceOptions['tags']> = {}
export type VertexContext = {
  obj: any
  vertex: Vertex
  data: Record<string, any>
  ui: Surface
  model: BrowserUIModel
}
export function vertexTemplate(name: string, draw: (context: VertexContext) => Child) {
  function update(host: Element, data: any, _engine: unknown, ui: Surface, obj: Vertex) {
    if (host.firstElementChild?.hasAttribute('data-island')) {
      host.firstElementChild.dispatchEvent(new Event('modelchange'))
      return
    }
    paint(host, draw({ data: obj.data, obj, vertex: obj, ui, model: ui.model }))
  }
  tags[name] = { template: '<div></div>', rendered: update, updated: update }
  return '<' + name + '></' + name + '>'
}
type Host = { className?: string; style?: Record<string, unknown>; key?: unknown }
type Canvas = Host & {
  model?: BrowserUIModel
  options?: SurfaceOptions | Record<string, unknown>
  modelOptions?: ModelOptions | Record<string, unknown>
  url?: string
  data?: any
  dataType?: string
  ref?: { current: { getSurface: () => Surface } | null }
}
// Attach tools to the connected surface before loading any initial data.
export function canvas(config: Canvas, ...children: Child[]) {
  const host = domElement(
    'div',
    { className: config.className, style: config.style, 'data-island': 'surface' },
    children,
  )
  queueMicrotask(() => {
    if (!host.isConnected) return
    const options: VanillaSurfaceOptions = { ...config.options, tags: { ...tags } }
    const ui = config.model
      ? config.model.render(host, options)
      : createSurface(host, options as SurfaceOptions, config.modelOptions as ModelOptions)
    surface = ui
    if (config.ref) config.ref.current = { getSurface: () => ui }
    for (const fn of ready.splice(0)) fn(ui)
    if (config.data != null) ui.model.load({ data: config.data, type: config.dataType })
    else if (config.url) ui.model.load({ url: config.url, type: config.dataType })
  })
  return host
}
// Ignore detached drafts created while updating other controls.
function tool(
  name: string,
  options: Host,
  setup: (host: HTMLElement, ui: Surface) => void,
  children: Child = [],
) {
  const host = domElement('div', { className: options.className, 'data-island': name }, children)
  queueMicrotask(() => {
    if (host.isConnected) whenReady((ui) => setup(host, ui))
  })
  return host
}
export function controls(options: Host & ControlsComponentOptions = {}) {
  return tool('controls', options, (host, ui) => new ControlsComponent(host, ui, options))
}
// The inspector commits fields marked vjs-att and tracks the selection.
export function inspector(options: any, fields: (obj: any, model: BrowserUIModel) => Child) {
  return tool('inspector', options, (container, ui) => {
    const empty = () => {
      container.replaceChildren()
      if (options.renderEmptyContent) append(container, options.renderEmptyContent())
    }
    const instance = new Inspector({
      ui,
      container,
      ...options,
      renderEmptyContainer: empty,
      refresh(obj: Base, done: () => void) {
        container.replaceChildren()
        append(container, fields(obj, ui.model))
        done()
      },
    })
    instance.reset(false)
  })
}
export function modelUpdates(host: HTMLElement, update: (model: BrowserUIModel) => void) {
  const model = getSurface().model
  const refresh = () => update(model)
  model.bind(EVENT_DATA_UPDATED, refresh)
  model.bind(EVENT_GRAPH_CLEARED, refresh)
  refresh()
  return () => {
    model.unbind(EVENT_DATA_UPDATED, refresh)
    model.unbind(EVENT_GRAPH_CLEARED, refresh)
  }
}
