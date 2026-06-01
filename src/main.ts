import './style.css'

import renderOptions from "./render-options";
import {ControlsComponent, createSurface} from "@visuallyjs/browser-ui"
import {DragManager} from "./drag-manager.ts";
import {KanbanInspector} from "./inspector.ts";

const app = document.querySelector<HTMLDivElement>('.vjs-kanban-main')!
const canvas = app.querySelector<HTMLDivElement>('.vjs-kanban-container')!
const controls = app.querySelector<HTMLDivElement>('.vjs-kanban-controls')!
const inspectorContainer = app.querySelector<HTMLDivElement>('.vjs-kanban-inspector')!

const surface = createSurface(canvas, renderOptions)

new DragManager(surface)

new KanbanInspector(surface, inspectorContainer)

new ControlsComponent(controls, surface, {
    clear:false,
    zoomToExtents:false
})

surface.model.load({
    url:"/dataset.json"
})

