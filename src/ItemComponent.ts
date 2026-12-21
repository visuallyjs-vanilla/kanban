import { domElement } from './dom'
import { getAssigneeInfo, PRIORITIES } from './constants'
import { filters } from './FilterContext'
export default function ItemComponent(props) {
  const { obj, model } = props.ctx
  const { query, priority: filterPriority } = filters()
  const name = obj.data.name || 'Untitled task'
  const description = obj.data.description || ''
  const priority = obj.data.priority || 'medium'
  const tag = obj.data.tag || ''
  const assignee = getAssigneeInfo(obj.data.assignee)
  const prioMeta = PRIORITIES.find((p) => p.id === priority) || PRIORITIES[1]
  const normalizedQuery = query.trim().toLowerCase()
  const matchesPriority = filterPriority === 'all' || priority === filterPriority
  const matchesQuery =
    !normalizedQuery ||
    name.toLowerCase().includes(normalizedQuery) ||
    description.toLowerCase().includes(normalizedQuery) ||
    tag.toLowerCase().includes(normalizedQuery) ||
    (obj.data.assignee || '').toLowerCase().includes(normalizedQuery)
  const isHidden = !(matchesPriority && matchesQuery)
  function handleDelete(e) {
    e.stopPropagation()
    model.removeNode(obj)
  }
  return domElement(
    'div',
    {
      className: `vjs-kanban-item ${isHidden ? 'vjs-kanban-item-hidden' : ''}`,
      'data-search': [name, description, tag, obj.data.assignee].join(' ').toLowerCase(),
      'data-priority': priority,
      draggable: true,
    },
    domElement(
      'button',
      {
        type: 'button',
        className: 'vjs-kanban-item-delete',
        title: 'Delete task',
        'aria-label': 'Delete task',
        onClick: handleDelete,
      },
      '\xD7',
    ),
    domElement(
      'div',
      {
        className: 'vjs-kanban-item-title',
      },
      name,
    ),
    description &&
      domElement(
        'div',
        {
          className: 'vjs-kanban-item-desc',
        },
        description,
      ),
    domElement(
      'div',
      {
        className: 'vjs-kanban-item-footer',
      },
      domElement(
        'div',
        {
          className: 'vjs-kanban-item-badges',
        },
        domElement(
          'span',
          {
            className: `vjs-kanban-prio vjs-kanban-prio-${priority}`,
          },
          domElement('span', {
            className: 'vjs-kanban-prio-dot',
          }),
          prioMeta.shortLabel,
        ),
        tag &&
          domElement(
            'span',
            {
              className: 'vjs-kanban-tag',
            },
            tag,
          ),
      ),
      assignee &&
        domElement(
          'span',
          {
            className: 'vjs-kanban-avatar',
            style: {
              backgroundColor: assignee.bg,
              color: assignee.fg,
            },
            title: assignee.name,
          },
          assignee.initials,
        ),
    ),
  )
}
