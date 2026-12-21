import { domElement, panel, connected } from './dom'
import { whenReady, canvas, controls } from './diagram'
import { uuid } from '@visuallyjs/browser-ui'
import { DragManager } from './drag-manager'
import KanbanInspectorComponent from './InspectorComponent'
import MermaidModal from './MermaidModal'
import SwimlaneBoard from './SwimlaneBoard'
import { FilterContext } from './FilterContext'
import { PRIORITIES, SWIMLANE_OPTIONS } from './constants'
import renderOptions from './render-options'
import viewOptions from './view-options'
export default function App({ url }) {
  const diagramRef = {
    current: null,
  }
  const initializedDiagram = {
    current: null,
  }
  let query = ''
  function setQuery(next) {
    const value = typeof next === 'function' ? next(query) : next
    if (!Object.is(query, value)) {
      query = value
      redraw()
    }
  }
  let priority = 'all'
  function setPriority(next) {
    const value = typeof next === 'function' ? next(priority) : next
    if (!Object.is(priority, value)) {
      priority = value
      redraw()
    }
  }
  let swimlaneId = 'none'
  function setSwimlaneId(next) {
    const value = typeof next === 'function' ? next(swimlaneId) : next
    if (!Object.is(swimlaneId, value)) {
      swimlaneId = value
      redraw()
    }
  }
  let newColumnTitle = ''
  function setNewColumnTitle(next) {
    const value = typeof next === 'function' ? next(newColumnTitle) : next
    if (!Object.is(newColumnTitle, value)) {
      newColumnTitle = value
      redraw()
    }
  }
  const surfaceOptions = (() => ({
    ...renderOptions,
    vertices: {
      ...renderOptions.vertices,
      ...viewOptions,
    },
  }))()
  let started = false
  const { host, refresh: redraw, show } = panel('Board', draw)
  function draw() {
    if (!started)
      whenReady(() =>
        connected(host, () => {
          const diagram = diagramRef.current?.getSurface()
          if (diagram && initializedDiagram.current !== diagram) {
            new DragManager(diagram)
            initializedDiagram.current = diagram
          }
        }),
      )
    started = true
    document
      .querySelectorAll<HTMLElement>('.vjs-kanban-item[data-search]')
      .forEach((card) =>
        card.classList.toggle(
          'vjs-kanban-item-hidden',
          (priority !== 'all' && card.dataset.priority !== priority) ||
            !card.dataset.search.includes(query.trim().toLowerCase()),
        ),
      )
    const filterValue = (() => ({
      query,
      priority,
    }))()
    const activeSwimlane = SWIMLANE_OPTIONS.find((opt) => opt.id === swimlaneId)
    function handleAddColumn() {
      const title = newColumnTitle.trim()
      if (!title) return
      diagramRef.current?.getSurface()?.model.addGroup({
        id: uuid(),
        title,
        description: '',
        color: '#64748b',
        wipLimit: 0,
      })
      setNewColumnTitle('')
    }
    function handleColumnKeyDown(event) {
      if (event.key === 'Enter') {
        handleAddColumn()
      }
    }
    return domElement(
      'div',
      {
        className: 'vjs-kanban-main',
      },
      (Object.assign(FilterContext, filterValue),
      [
        domElement(
          'div',
          {
            className: 'vjs-kanban-topbar',
          },
          domElement(
            'div',
            {
              className: 'vjs-kanban-topbar-left',
            },
            domElement('input', {
              type: 'text',
              className: 'vjs-kanban-search',
              placeholder: 'Filter tasks...',
              value: query,
              onChange: (e) => setQuery(e.target.value),
            }),
            domElement(
              'div',
              {
                className: 'vjs-kanban-prio-filter',
                role: 'group',
                'aria-label': 'Filter by priority',
              },
              domElement(
                'button',
                {
                  type: 'button',
                  className: `vjs-kanban-prio-btn ${priority === 'all' ? 'vjs-kanban-prio-btn-active' : ''}`,
                  onClick: () => setPriority('all'),
                },
                'All',
              ),
              PRIORITIES.map((p) =>
                domElement(
                  'button',
                  {
                    key: p.id,
                    type: 'button',
                    className: `vjs-kanban-prio-btn ${priority === p.id ? 'vjs-kanban-prio-btn-active' : ''}`,
                    onClick: () => setPriority(p.id),
                  },
                  p.shortLabel,
                ),
              ),
            ),
            domElement(
              'div',
              {
                className: 'vjs-kanban-swimlane-switcher',
              },
              domElement(
                'span',
                {
                  className: 'vjs-kanban-swimlane-switcher-label',
                },
                'Swimlanes',
              ),
              domElement(
                'div',
                {
                  className: 'vjs-kanban-prio-filter',
                  role: 'group',
                  'aria-label': 'Group into horizontal swimlanes',
                },
                SWIMLANE_OPTIONS.map((opt) =>
                  domElement(
                    'button',
                    {
                      key: opt.id,
                      type: 'button',
                      className: `vjs-kanban-prio-btn ${swimlaneId === opt.id ? 'vjs-kanban-prio-btn-active' : ''}`,
                      onClick: () => setSwimlaneId(opt.id),
                    },
                    opt.label,
                  ),
                ),
              ),
            ),
          ),
          domElement(
            'div',
            {
              className: 'vjs-kanban-topbar-right',
            },
            MermaidModal(),
            controls({
              zoomToExtents: false,
              clear: false,
            }),
            domElement(
              'div',
              {
                className: 'vjs-kanban-add-col-group',
              },
              domElement('input', {
                type: 'text',
                className: 'vjs-kanban-add-column',
                placeholder: 'New column...',
                value: newColumnTitle,
                onChange: (e) => setNewColumnTitle(e.target.value),
                onKeyDown: handleColumnKeyDown,
              }),
              domElement(
                'button',
                {
                  type: 'button',
                  className: 'vjs-kanban-add-col-btn',
                  onClick: handleAddColumn,
                  disabled: !newColumnTitle.trim(),
                },
                '+ Column',
              ),
            ),
          ),
        ),
        domElement(
          'div',
          {
            className: 'vjs-kanban-body',
          },
          domElement(
            'div',
            {
              className: 'vjs-kanban-container',
            },
            domElement(
              'div',
              {
                className: 'vjs-kanban-surface-host',
                style: {
                  display: activeSwimlane?.config ? 'none' : 'flex',
                },
              },
              canvas({
                options: surfaceOptions,
                ref: diagramRef,
                url,
              }),
            ),
            activeSwimlane?.config &&
              SwimlaneBoard({
                config: activeSwimlane.config,
              }),
          ),
          domElement(
            'div',
            {
              className: 'vjs-kanban-rhs',
            },
            KanbanInspectorComponent(),
          ),
        ),
      ]),
    )
  }
  return show()
}
