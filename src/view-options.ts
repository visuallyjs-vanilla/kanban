import { vertexTemplate } from './diagram'
import { EmptyLayout, EVENT_TAP } from '@visuallyjs/browser-ui'
import ItemComponent from './ItemComponent.ts'
import ColumnComponent from './ColumnComponent.ts'
/**
 * View options map node/group types to the DOM used to render them and to various aspects of the given vertex type's
 * behaviour. They also allow you to map edge types to edge appearance and behaviour, although for simple config
 * you can use the `edges` render option in place of an edge mapping a view (see code above).
 */
const viewOptions = {
  nodeTypes: {
    default: {
      template: vertexTemplate('app-viewoptions-1', (ctx) =>
        ItemComponent({
          ctx,
        }),
      ),
      events: {
        [EVENT_TAP]: (p) => {
          p.model.setSelection(p.obj)
        },
      },
    },
  },
  groupTypes: {
    default: {
      template: vertexTemplate('app-viewoptions-2', (ctx) =>
        ColumnComponent({
          ctx,
        }),
      ),
      layout: {
        type: EmptyLayout.type,
      },
      events: {
        [EVENT_TAP]: (p) => {
          p.model.clearSelection()
        },
      },
    },
  },
}
export default viewOptions
