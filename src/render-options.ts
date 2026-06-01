import {
    EVENT_CANVAS_CLICK, EVENT_TAP, Group, type ModelEventCallbackPayload, RowLayout,
    type SurfaceOptions, uuid, Node
} from "@visuallyjs/browser-ui";

import viewOptions from "./view-options.ts"

const renderOptions:SurfaceOptions = {
    layout:{
        type:RowLayout.type,
        options:{
            padding:{x:10, y:0}
        }
    },
    dragOptions:{
        cssFilter:"*"
    },
    zoom:{
        enabled:false
    },
    events:{
        [EVENT_CANVAS_CLICK]:(p: any) => p.model.clearSelection()
    },
    elementsDraggable:false,
    consumeRightClick:false,
    view:viewOptions,
    modelEvents:[
        {
            event:EVENT_TAP,
            selector:".vjs-kanban-lane-edit",
            //@ts-ignore
            callback:(cb:ModelEventCallbackPayload) => {
                cb.model.setSelection(cb.objectInfo.obj)
            }
        },
        {
            event: "keypress",
            selector: ".vjs-kanban-add-item",
            //@ts-ignore
            callback: (cb:ModelEventCallbackPayload<Group, KeyboardEvent>) => {

                if (cb.event.code === "Enter") {

                    const input = (cb.event.target as HTMLInputElement)
                    // On enter keypress, find out how many members there already are in the column
                    const order = cb.objectInfo.obj.getMembers().length
                    // add a new item to the column, specifying an `order` property and the text from
                    // the input field, or default to `Item` if the user didnt type anything.
                    const node = cb.model.addNode({
                        group:cb.objectInfo.obj,
                        id:uuid(),
                        order,
                        name:input.value || "Item"
                    })

                    // show the rendered item in the next tick of the event loop
                    setTimeout(() => {
                        const el = cb.ui.getRenderedElement(node)
                        el.scrollIntoView()
                        cb.model.setSelection(node)
                    }, 0)

                    // clear the input field
                    input.value = ""

                }
            }
        },
        {
            event:EVENT_TAP,
            selector:".vjs-kanban-item-delete",
            // @ts-ignore
            callback:(p:ModelEventCallbackPayload<Node, MouseEvent>) => {
                p.model.removeNode(p.objectInfo.obj)
            }
        }
    ]
}

export default renderOptions
