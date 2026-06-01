import {Base, isGroup, Surface, VanillaInspector} from "@visuallyjs/browser-ui";

const templates = {
    node:`<strong>Label</strong>
            <input vjs-att="name" type="text"/>
            <strong>Description</strong>
            <textarea vjs-att="description" rows="10"/>`,
    group:`<strong>Title</strong>
            <input vjs-att="title" type="text"/>
            <strong>Description</strong>
            <textarea vjs-att="description" rows="10"/>
            <strong>Color</strong>
            <input type="color" vjs-att="color"/>`
}

export class KanbanInspector extends VanillaInspector {

    constructor(surface:Surface, container:HTMLElement) {
        super({
            ui:surface,
            container,
            templateResolver:(obj:Base) => {
                if (isGroup(obj)) {
                    return templates.group
                } else {
                    return templates.node
                }
            },
            cacheTemplates:false
        })
    }
}
