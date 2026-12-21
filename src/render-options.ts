import {
    Surface,
    SurfaceOptions,
    EVENT_CANVAS_CLICK,
    RowLayout
} from "@visuallyjs/browser-ui";

/**
 * Render options control the basic behaviour and appearance of the UI. There are a lot of render options available,
 * and we'd encourage you to read the docs for a full overview, but we've included a few here to give you some
 * food for thought.
 */
const renderOptions:SurfaceOptions = {
    layout:{
        type:RowLayout.type,
        options:{
            padding:{x:10, y:0}
        }
    },

    zoom:{
        wheel:false
    },
    events:{
        [EVENT_CANVAS_CLICK]:(surface: Surface) => surface.model.clearSelection()
    },

    consumeRightClick:false
, vertices: { dragOptions: {
        cssFilter:"*"
    }, draggable: false }}

export default renderOptions
