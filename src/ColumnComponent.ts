import { domElement, panel, connected } from './dom'
import { modelUpdates } from './diagram'
import { uuid } from '@visuallyjs/browser-ui'
/**
 * Component for a column in the Kanban board.
 */
export default function ColumnComponent(props) {
  let collapsed = false
  function setCollapsed(next) {
    const value = typeof next === 'function' ? next(collapsed) : next
    if (!Object.is(collapsed, value)) {
      collapsed = value
      redraw()
    }
  }
  let memberCount = (() => props.ctx.obj.getMembers().length)()
  function setMemberCount(next) {
    const value = typeof next === 'function' ? next(memberCount) : next
    if (!Object.is(memberCount, value)) {
      memberCount = value
      redraw()
    }
  }
  let started = false
  const { host, refresh: redraw, show } = panel('ColumnComponent', draw)
  function draw() {
    if (!started)
      connected(host, () =>
        modelUpdates(host, () => {
          setMemberCount(obj.getMembers().length)
        }),
      )
    started = true
    const { ui, model, obj } = props.ctx
    const wipLimit = Number(obj.data.wipLimit) || 0
    const isOverWip = wipLimit > 0 && memberCount > wipLimit
    function addItem(event) {
      if (event.key === 'Enter') {
        const input = event.currentTarget
        const trimmed = input.value.trim()
        if (!trimmed) return
        const order = obj.getMembers().length
        const node = model.addNode({
          group: obj.id,
          id: uuid(),
          order,
          name: trimmed,
          description: '',
          priority: 'medium',
          tag: '',
          assignee: '',
        })
        setTimeout(() => {
          const el = ui.getRenderedElement(node)
          el?.scrollIntoView({
            block: 'nearest',
          })
          model.setSelection(node)
        }, 0)
        input.value = ''
      }
    }
    function handleEdit(e) {
      e.stopPropagation()
      model.setSelection(obj)
    }
    function handleToggleCollapse(e) {
      e.stopPropagation()
      setCollapsed((c) => !c)
    }
    return domElement(
      'div',
      {
        className: `vjs-kanban-lane ${collapsed ? 'vjs-kanban-lane-collapsed' : ''} ${isOverWip ? 'vjs-kanban-lane-over-wip' : ''}`,
        'data-vjs-draggable': 'false',
      },
      domElement(
        'div',
        {
          className: 'vjs-kanban-lane-header',
        },
        domElement(
          'div',
          {
            className: 'vjs-kanban-lane-titlebar',
          },
          domElement('div', {
            className: 'vjs-kanban-lane-color',
            style: {
              backgroundColor: obj.data.color || '#64748b',
            },
          }),
          domElement(
            'div',
            {
              className: 'vjs-kanban-lane-title',
            },
            obj.data.title,
          ),
          domElement(
            'span',
            {
              className: `vjs-kanban-wip-badge ${isOverWip ? 'vjs-kanban-wip-exceeded' : ''}`,
              title: wipLimit > 0 ? `WIP Limit: ${wipLimit}` : `${memberCount} tasks`,
            },
            wipLimit > 0 ? `${memberCount} / ${wipLimit}` : memberCount,
          ),
          domElement(
            'div',
            {
              className: 'vjs-kanban-lane-actions',
            },
            domElement(
              'button',
              {
                type: 'button',
                className: 'vjs-kanban-lane-btn',
                title: collapsed ? 'Expand column' : 'Collapse column',
                'aria-label': collapsed ? 'Expand column' : 'Collapse column',
                onClick: handleToggleCollapse,
              },
              collapsed ? '+' : '−',
            ),
            domElement(
              'button',
              {
                type: 'button',
                className: 'vjs-kanban-lane-btn',
                title: 'Edit column',
                'aria-label': 'Edit column',
                onClick: handleEdit,
              },
              '\u270E',
            ),
          ),
        ),
        !collapsed &&
          obj.data.description &&
          domElement(
            'div',
            {
              className: 'vjs-kanban-lane-description',
            },
            obj.data.description,
          ),
      ),
      domElement('div', {
        'data-vjs-group-content': 'true',
        className: collapsed ? 'vjs-kanban-content-hidden' : '',
      }),
      !collapsed &&
        domElement(
          'div',
          {
            className: 'vjs-kanban-lane-footer',
          },
          domElement('input', {
            type: 'text',
            placeholder: '+ Add task...',
            onKeyDown: addItem,
          }),
        ),
    )
  }
  return show()
}
