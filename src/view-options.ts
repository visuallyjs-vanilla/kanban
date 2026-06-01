import {
    type BrowserElement, EmptyLayout,
    EVENT_TAP, type GroupEventCallbackPayload,
    type NodeEventCallbackPayload
} from "@visuallyjs/browser-ui";

const viewOptions = {
    nodes: {
        default: {
            template:`<div class="vjs-kanban-item" draggable="true">
    <div class="vjs-kanban-item-delete"></div>
    {{ name }}
</div>
            `,
            events: {
                [EVENT_TAP]: (p: NodeEventCallbackPayload<BrowserElement>) => {
                    p.model.setSelection(p.obj)
                }
            }
        }
    },
    groups: {
        default: {
            template:`<div class="vjs-kanban-lane" data-vjs-draggable="false">
    <div class="vjs-kanban-lane-header">
        <div class="vjs-kanban-lane-titlebar">
            <div class="vjs-kanban-lane-color" style="background-color: {{color}}"></div>
            <div class="vjs-kanban-lane-title">{{ title }}</div>
            <div class="vjs-kanban-lane-edit" aria-label="Edit column name and description" title="Edit column name and description"></div>
        </div>
        <div class="vjs-kanban-lane-description">{{ description}}</div>
    </div>

    <!-- the items go into this element -->
    <div data-vjs-group-content="true"></div>

<!-- (keypress)="addItem($event)" -->
    <div class="vjs-kanban-lane-footer">
        <input class="vjs-kanban-add-item" type="text" placeholder="Add item..."  />
    </div>
</div>`,
            layout: {
                type: EmptyLayout.type
            },
            events: {
                [EVENT_TAP]: (p: GroupEventCallbackPayload<BrowserElement>) => {
                    p.model.clearSelection()
                }
            }
        }
    }
}

export default viewOptions
