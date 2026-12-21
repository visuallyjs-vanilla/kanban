import { domElement, panel, connected } from './dom'
import { getSurface, modelUpdates } from './diagram'
import { EVENT_DESELECT, EVENT_SELECT, EVENT_SELECTION_CLEARED, uuid } from '@visuallyjs/browser-ui'
import { getAssigneeInfo, PRIORITIES } from './constants'
import { filters } from './FilterContext'
function getLaneLabel(config, rawValue) {
  if (!rawValue) return config.emptyLabel
  if (config.field === 'priority') {
    const meta = PRIORITIES.find((p) => p.id === rawValue)
    return meta ? `${meta.label} Priority` : rawValue
  }
  return rawValue
}
export default function SwimlaneBoard({ config }) {
  let version = 0
  function setVersion(next) {
    const value = typeof next === 'function' ? next(version) : next
    if (!Object.is(version, value)) {
      version = value
      redraw()
    }
  }
  let selectedId = null
  function setSelectedId(next) {
    const value = typeof next === 'function' ? next(selectedId) : next
    if (!Object.is(selectedId, value)) {
      selectedId = value
      redraw()
    }
  }
  let collapsedLanes = {}
  function setCollapsedLanes(next) {
    const value = typeof next === 'function' ? next(collapsedLanes) : next
    if (!Object.is(collapsedLanes, value)) {
      collapsedLanes = value
      redraw()
    }
  }
  let draggedNodeId = null
  function setDraggedNodeId(next) {
    const value = typeof next === 'function' ? next(draggedNodeId) : next
    if (!Object.is(draggedNodeId, value)) {
      draggedNodeId = value
      redraw()
    }
  }
  let dragOverCell = null
  function setDragOverCell(next) {
    const value = typeof next === 'function' ? next(dragOverCell) : next
    if (!Object.is(dragOverCell, value)) {
      dragOverCell = value
      redraw()
    }
  }
  let started = false
  const {
    host,
    refresh: redraw,
    show,
  } = panel('SwimlaneBoard' + config.field + JSON.stringify(filters()), draw)
  function draw() {
    if (!started)
      connected(host, () =>
        modelUpdates(host, () => {
          setVersion((v) => v + 1)
        }),
      )
    if (!started)
      connected(host, () => {
        if (!getSurface()?.model) return
        const syncSelection = () => {
          const sel = getSurface()?.model.getSelection()
          const nodes = sel.getNodes()
          const groups = sel.getGroups()
          if (nodes.length === 1) {
            setSelectedId(nodes[0].id)
          } else if (groups.length === 1) {
            setSelectedId(groups[0].id)
          } else {
            setSelectedId(null)
          }
        }
        syncSelection()
        const events = [EVENT_SELECT, EVENT_DESELECT, EVENT_SELECTION_CLEARED]
        events.forEach((ev) => getSurface()?.model.bind(ev, syncSelection))
        return () => {
          events.forEach((ev) => getSurface()?.model.unbind(ev, syncSelection))
        }
      })
    started = true
    const { query, priority: filterPriority } = filters()
    if (!getSurface()?.model) return null
    const groups = getSurface()?.model.getGroups()
    const allNodes = getSurface()?.model.getNodes()
    // Filter nodes using the shared search & priority filter
    const normalizedQuery = query.trim().toLowerCase()
    const visibleNodes = allNodes.filter((n) => {
      const name = n.data.name || ''
      const description = n.data.description || ''
      const tag = n.data.tag || ''
      const assignee = n.data.assignee || ''
      const prio = n.data.priority || 'medium'
      const matchesPrio = filterPriority === 'all' || prio === filterPriority
      const matchesQuery =
        !normalizedQuery ||
        name.toLowerCase().includes(normalizedQuery) ||
        description.toLowerCase().includes(normalizedQuery) ||
        tag.toLowerCase().includes(normalizedQuery) ||
        assignee.toLowerCase().includes(normalizedQuery)
      return matchesPrio && matchesQuery
    })
    // Discover ordered swimlane buckets generically from config.field
    const laneValues = []
    const seen = new Set()
    let hasEmpty = false
    if (config.fixedOrder) {
      for (const val of config.fixedOrder) {
        laneValues.push(val)
        seen.add(val)
      }
    }
    const discovered = []
    for (const node of allNodes) {
      const raw = String(node.data[config.field] ?? '').trim()
      if (!raw) {
        hasEmpty = true
      } else if (!seen.has(raw)) {
        seen.add(raw)
        discovered.push(raw)
      }
    }
    discovered.sort((a, b) => a.localeCompare(b))
    laneValues.push(...discovered)
    if (hasEmpty) {
      laneValues.push('')
    }
    const gridStyle = {
      gridTemplateColumns: `repeat(${Math.max(1, groups.length)}, minmax(280px, 1fr))`,
    }
    function toggleLane(laneKey) {
      setCollapsedLanes((prev) => ({
        ...prev,
        [laneKey]: !prev[laneKey],
      }))
    }
    function handleDrop(e, targetGroup, targetLaneValue) {
      e.preventDefault()
      setDragOverCell(null)
      const nodeId = draggedNodeId || e.dataTransfer.getData('text/plain')
      setDraggedNodeId(null)
      if (!nodeId || !getSurface()?.model) return
      const node = getSurface()?.model.getNode(nodeId)
      if (!node) return
      const sourceGroup = node.group
      const sameGroup = sourceGroup?.id === targetGroup.id
      const currentFieldValue = String(node.data[config.field] ?? '').trim()
      if (sameGroup && currentFieldValue === targetLaneValue) return
      const nextOrder = targetGroup.getMembers().length
      getSurface()?.model.transaction(() => {
        if (!sameGroup) {
          getSurface()?.model.addToGroup(node, targetGroup)
        }
        const updates: Record<string, unknown> = {
          [config.field]: targetLaneValue,
        }
        if (!sameGroup) {
          updates.order = nextOrder
        }
        getSurface()?.model.updateNode(node, updates)
      })
    }
    function handleQuickAdd(targetGroup, targetLaneValue, event) {
      if (event.key !== 'Enter' || !getSurface()?.model) return
      const input = event.currentTarget
      const trimmed = input.value.trim()
      if (!trimmed) return
      const node = getSurface()?.model.addNode({
        group: targetGroup.id,
        id: uuid(),
        order: targetGroup.getMembers().length,
        name: trimmed,
        description: '',
        priority: config.field === 'priority' && targetLaneValue ? targetLaneValue : 'medium',
        tag: config.field === 'tag' ? targetLaneValue : '',
        assignee: config.field === 'assignee' ? targetLaneValue : '',
        [config.field]: targetLaneValue,
      })
      input.value = ''
      getSurface()?.model.setSelection(node)
    }
    function renderLaneBadge(rawValue) {
      if (config.field === 'assignee' && rawValue) {
        const info = getAssigneeInfo(rawValue)
        if (info) {
          return domElement(
            'span',
            {
              className: 'vjs-kanban-avatar',
              style: {
                backgroundColor: info.bg,
                color: info.fg,
              },
            },
            info.initials,
          )
        }
      }
      if (config.field === 'priority' && rawValue) {
        return domElement('span', {
          className: `vjs-kanban-lane-prio-dot vjs-kanban-lane-prio-${rawValue}`,
        })
      }
      return null
    }
    return domElement(
      'div',
      {
        className: 'vjs-kanban-swimlane-board',
        onClick: () => getSurface()?.model.clearSelection(),
      },
      domElement(
        'div',
        {
          className: 'vjs-kanban-swimlane-col-headers',
          style: gridStyle,
        },
        groups.map((group) => {
          const count = group.getMembers().length
          const wipLimit = Number(group.data.wipLimit) || 0
          const isOverWip = wipLimit > 0 && count > wipLimit
          const isSelected = selectedId === group.id
          return domElement(
            'div',
            {
              key: group.id,
              className: `vjs-kanban-swimlane-col-header ${isSelected ? 'vjs-kanban-swimlane-col-selected' : ''} ${isOverWip ? 'vjs-kanban-lane-over-wip' : ''}`,
            },
            domElement('div', {
              className: 'vjs-kanban-lane-color',
              style: {
                backgroundColor: group.data.color || '#64748b',
              },
            }),
            domElement(
              'span',
              {
                className: 'vjs-kanban-lane-title',
              },
              group.data.title,
            ),
            domElement(
              'span',
              {
                className: `vjs-kanban-wip-badge ${isOverWip ? 'vjs-kanban-wip-exceeded' : ''}`,
                title: wipLimit > 0 ? `WIP Limit: ${wipLimit}` : `${count} tasks`,
              },
              wipLimit > 0 ? `${count} / ${wipLimit}` : count,
            ),
            domElement(
              'button',
              {
                type: 'button',
                className: 'vjs-kanban-lane-btn vjs-kanban-swimlane-col-edit',
                title: 'Edit column',
                onClick: (e) => {
                  e.stopPropagation()
                  getSurface()?.model.setSelection(group)
                },
              },
              '\u270E',
            ),
          )
        }),
      ),
      domElement(
        'div',
        {
          className: 'vjs-kanban-swimlane-rows',
        },
        laneValues.map((laneValue) => {
          const laneKey = `${config.field}:${laneValue}`
          const isCollapsed = collapsedLanes[laneKey] === true
          const laneNodes = visibleNodes.filter(
            (n) => String(n.data[config.field] ?? '').trim() === laneValue,
          )
          return domElement(
            'div',
            {
              key: laneKey,
              className: 'vjs-kanban-swimlane',
            },
            domElement(
              'div',
              {
                className: 'vjs-kanban-swimlane-header',
                onClick: (e) => {
                  e.stopPropagation()
                  toggleLane(laneKey)
                },
              },
              domElement(
                'span',
                {
                  className: 'vjs-kanban-swimlane-chevron',
                },
                isCollapsed ? '▸' : '▾',
              ),
              renderLaneBadge(laneValue),
              domElement(
                'span',
                {
                  className: 'vjs-kanban-swimlane-title',
                },
                getLaneLabel(config, laneValue),
              ),
              domElement(
                'span',
                {
                  className: 'vjs-kanban-swimlane-count',
                },
                laneNodes.length,
              ),
            ),
            !isCollapsed &&
              domElement(
                'div',
                {
                  className: 'vjs-kanban-swimlane-grid',
                  style: gridStyle,
                },
                groups.map((group) => {
                  const cellKey = `${laneKey}::${group.id}`
                  const cellNodes = laneNodes
                    .filter((n) => n.group?.id === group.id)
                    .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0))
                  const isOver = dragOverCell === cellKey
                  return domElement(
                    'div',
                    {
                      key: cellKey,
                      className: `vjs-kanban-swimlane-cell ${isOver ? 'vjs-kanban-swimlane-cell-over' : ''}`,
                      onDragOver: (e) => {
                        e.preventDefault()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverCell !== cellKey) {
                          setDragOverCell(cellKey)
                        }
                      },
                      onDragLeave: (e) => {
                        const related = e.relatedTarget
                        if (!related || !e.currentTarget.contains(related)) {
                          setDragOverCell((prev) => (prev === cellKey ? null : prev))
                        }
                      },
                      onDrop: (e) => handleDrop(e, group, laneValue),
                    },
                    cellNodes.map((node) => {
                      const prio = node.data.priority || 'medium'
                      const prioMeta = PRIORITIES.find((p) => p.id === prio) || PRIORITIES[1]
                      const assignee = getAssigneeInfo(node.data.assignee)
                      const isSelected = selectedId === node.id
                      const isDragging = draggedNodeId === node.id
                      return domElement(
                        'div',
                        {
                          key: node.id,
                          className: `vjs-kanban-item ${isSelected ? 'vjs-kanban-item-selected' : ''} ${isDragging ? 'vjs-drag-active' : ''}`,
                          draggable: true,
                          onDragStart: (e) => {
                            setDraggedNodeId(node.id)
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', node.id)
                          },
                          onDragEnd: () => {
                            setDraggedNodeId(null)
                            setDragOverCell(null)
                          },
                          onClick: (e) => {
                            e.stopPropagation()
                            getSurface()?.model.setSelection(node)
                          },
                        },
                        domElement(
                          'button',
                          {
                            type: 'button',
                            className: 'vjs-kanban-item-delete',
                            title: 'Delete task',
                            'aria-label': 'Delete task',
                            onClick: (e) => {
                              e.stopPropagation()
                              getSurface()?.model.removeNode(node)
                            },
                          },
                          '\xD7',
                        ),
                        domElement(
                          'div',
                          {
                            className: 'vjs-kanban-item-title',
                          },
                          node.data.name || 'Untitled task',
                        ),
                        node.data.description &&
                          domElement(
                            'div',
                            {
                              className: 'vjs-kanban-item-desc',
                            },
                            node.data.description,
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
                                className: `vjs-kanban-prio vjs-kanban-prio-${prio}`,
                              },
                              domElement('span', {
                                className: 'vjs-kanban-prio-dot',
                              }),
                              prioMeta.shortLabel,
                            ),
                            node.data.tag &&
                              domElement(
                                'span',
                                {
                                  className: 'vjs-kanban-tag',
                                },
                                node.data.tag,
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
                    }),
                    domElement('input', {
                      type: 'text',
                      className: 'vjs-kanban-swimlane-quick-add',
                      placeholder: '+ Add task...',
                      onClick: (e) => e.stopPropagation(),
                      onKeyDown: (e) => handleQuickAdd(group, laneValue, e),
                    }),
                  )
                }),
              ),
          )
        }),
      ),
    )
  }
  return show()
}
