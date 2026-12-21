import { domElement } from './dom'
import { getSurface, inspector } from './diagram'
import { Node, Group } from '@visuallyjs/browser-ui'
import { ASSIGNEES, PRIORITIES } from './constants'
export default function KanbanInspectorComponent() {
  function deleteTask(node) {
    getSurface()?.model?.removeNode(node)
  }
  function deleteColumn(group) {
    if (!getSurface()?.model) return
    getSurface()?.model.transaction(() => {
      group
        .getMembers()
        .slice()
        .forEach((m) => getSurface()?.model.removeNode(m))
      getSurface()?.model.removeGroup(group)
    })
  }
  return inspector(
    {
      className: 'vjs-kanban-inspector-wrap',
      renderEmptyContent: () =>
        domElement(
          'div',
          {
            className: 'vjs-kanban-inspector-empty',
          },
          'Select a task or click ',
          domElement('strong', {}, '\u270E'),
          ' on a column to edit its properties.',
        ),
    },
    (current) => [
      current.objectType === Node.objectType &&
        domElement(
          'div',
          {
            className: 'vjs-kanban-inspector',
          },
          domElement(
            'div',
            {
              className: 'vjs-kanban-inspector-heading',
            },
            'Task',
          ),
          domElement('label', {}, 'Title'),
          domElement('input', {
            'vjs-att': 'name',
            type: 'text',
            'vjs-focus': 'true',
          }),
          domElement('label', {}, 'Description'),
          domElement('textarea', {
            'vjs-att': 'description',
            rows: 4,
          }),
          domElement(
            'div',
            {
              className: 'vjs-kanban-inspector-row',
            },
            domElement(
              'div',
              {},
              domElement('label', {}, 'Priority'),
              domElement(
                'select',
                {
                  'vjs-att': 'priority',
                },
                PRIORITIES.map((p) =>
                  domElement(
                    'option',
                    {
                      key: p.id,
                      value: p.id,
                    },
                    p.label,
                  ),
                ),
              ),
            ),
            domElement(
              'div',
              {},
              domElement('label', {}, 'Tag'),
              domElement('input', {
                'vjs-att': 'tag',
                type: 'text',
                placeholder: 'e.g. API',
              }),
            ),
          ),
          domElement('label', {}, 'Assignee'),
          domElement(
            'select',
            {
              'vjs-att': 'assignee',
            },
            domElement(
              'option',
              {
                value: '',
              },
              'Unassigned',
            ),
            ASSIGNEES.map((a) =>
              domElement(
                'option',
                {
                  key: a.name,
                  value: a.name,
                },
                a.name,
              ),
            ),
          ),
          domElement(
            'button',
            {
              type: 'button',
              className: 'vjs-kanban-delete-btn',
              onClick: () => deleteTask(current),
            },
            'Delete Task',
          ),
        ),
      current.objectType === Group.objectType &&
        domElement(
          'div',
          {
            className: 'vjs-kanban-inspector',
          },
          domElement(
            'div',
            {
              className: 'vjs-kanban-inspector-heading',
            },
            'Column',
          ),
          domElement('label', {}, 'Title'),
          domElement('input', {
            'vjs-att': 'title',
            type: 'text',
            'vjs-focus': 'true',
          }),
          domElement('label', {}, 'Description'),
          domElement('textarea', {
            'vjs-att': 'description',
            rows: 3,
          }),
          domElement(
            'div',
            {
              className: 'vjs-kanban-inspector-row',
            },
            domElement(
              'div',
              {},
              domElement('label', {}, 'WIP Limit'),
              domElement('input', {
                type: 'number',
                min: 0,
                step: 1,
                'vjs-att': 'wipLimit',
                'vjs-datatype': 'integer',
                placeholder: '0 = none',
              }),
            ),
            domElement(
              'div',
              {},
              domElement('label', {}, 'Color'),
              domElement('input', {
                type: 'color',
                'vjs-att': 'color',
              }),
            ),
          ),
          domElement(
            'button',
            {
              type: 'button',
              className: 'vjs-kanban-delete-btn',
              onClick: () => deleteColumn(current),
            },
            'Delete Column',
          ),
        ),
    ],
  )
}
