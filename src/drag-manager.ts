import {
    BrowserUI,
    BrowserElement,
    EVENT_GROUP_MEMBER_ADDED,
    EVENT_GROUP_RENDERED,
    EVENT_NODE_REMOVED,
    EVENT_NODE_RENDERED,
    EVENT_REDO,
    EVENT_UNDO,
    EventManager,
    Group,
    GroupMemberAddedParams,
    GroupRenderedParams,
    Node,
    NodeRemovedParams,
    NodeRenderedParams
} from "@visuallyjs/browser-ui"

const CLASS_DRAG_ACTIVE = "vjs-drag-active"
const CLASS_DROP_TARGET = "vjs-kanban-drop-target"

const EVENT_DRAG_OVER = "dragover"
const EVENT_DRAG_ENTER = "dragenter"
const EVENT_DRAG_LEAVE = "dragleave"
const EVENT_DROP = "drop"
const EVENT_DRAG_START = "dragstart"
const EVENT_DRAG_END = "dragend"

const MOVE = "move"

/**
 * Handles native HTML5 drag/drop of Kanban cards within and across columns,
 * displaying a live drop-insertion indicator and committing all order/group changes
 * inside a VisuallyJS model transaction so Undo/Redo works reliably.
 */
export class DragManager {

    currentNode: Node | null = null
    currentColumn: Group | null = null
    dragElement: HTMLElement | null = null
    dropIndicator: HTMLDivElement
    eventManager: EventManager

    constructor(surface: BrowserUI) {
        this.eventManager = new EventManager()

        // Single reusable drop-insertion line moved to the active drop position
        this.dropIndicator = document.createElement("div")
        this.dropIndicator.className = "vjs-kanban-drop-indicator"

        const clearIndicator = () => {
            if (this.dropIndicator.parentElement) {
                this.dropIndicator.parentElement.removeChild(this.dropIndicator)
            }
        }

        const clearDropHighlights = () => {
            clearIndicator()
            surface.getContainer()
                .querySelectorAll(`.${CLASS_DROP_TARGET}`)
                .forEach((el) => el.classList.remove(CLASS_DROP_TARGET))
        }

        const dragstartHandler = (ev: DragEvent) => {
            const target = ev.currentTarget as HTMLElement
            surface.model.clearSelection()
            this.dragElement = target
            const info = surface.getModelObjectFromElement(target as any, true, false)
            this.currentNode = (info?.obj as Node) || null
            this.currentColumn = this.currentNode?.group || null
            if (ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = MOVE
                ev.dataTransfer.dropEffect = MOVE
                if (this.currentNode) {
                    ev.dataTransfer.setData("text/plain", this.currentNode.id)
                }
            }
            target.classList.add(CLASS_DRAG_ACTIVE)
        }

        const dragendHandler = (ev: DragEvent) => {
            const target = ev.currentTarget as HTMLElement
            target.classList.remove(CLASS_DRAG_ACTIVE)
            clearDropHighlights()
            this.currentNode = null
            this.currentColumn = null
            this.dragElement = null
        }

        surface.bind(EVENT_NODE_RENDERED, (p: NodeRenderedParams<BrowserElement>) => {
            p.el.addEventListener(EVENT_DRAG_START, dragstartHandler as EventListener)
            p.el.addEventListener(EVENT_DRAG_END, dragendHandler as EventListener)
        })

        // Find the card element immediately after the pointer's Y position in a column
        const getDragAfterElement = (group: Group, y: number) => {
            const draggableElements = group
                .getMembers()
                .filter((m) => m !== this.currentNode)
                .map((m) => ({ vertex: m, el: surface.getRenderedElement(m) }))
                .filter((entry) => entry.el != null)

            return draggableElements.reduce(
                (closest: { offset: number; element?: { vertex: Node; el: BrowserElement } }, child) => {
                    const box = child.el.getBoundingClientRect()
                    const offset = y - box.top - box.height / 2
                    if (offset < 0 && offset > closest.offset) {
                        return { offset, element: child }
                    }
                    return closest
                },
                { offset: Number.NEGATIVE_INFINITY }
            ).element
        }

        const reorderGroup = (group: Group) => {
            const el = surface.getRenderedElement(group)
            if (el == null) return

            const contentArea = surface.$getGroupContentAreaElement(el)
            if (!contentArea) return

            const cards = group
                .getMembers()
                .slice()
                .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0))
                .map((m) => surface.getRenderedElement(m))
                .filter((cardEl): cardEl is BrowserElement => cardEl != null)

            cards.forEach((c) => {
                contentArea.appendChild(c)
            })
        }

        const reorderAllGroups = () => {
            surface.model.getGroups().forEach((g) => reorderGroup(g))
        }

        const initGroupDrag = (el: BrowserElement, group: Group) => {
            const onDragOver = (event: DragEvent) => {
                if (!this.currentNode) return
                event.preventDefault()
                if (event.dataTransfer) {
                    event.dataTransfer.dropEffect = MOVE
                }
                el.classList.add(CLASS_DROP_TARGET)

                const contentArea = surface.$getGroupContentAreaElement(el)
                if (!contentArea) return

                const after = getDragAfterElement(group, event.clientY)
                if (after?.el && after.el.parentElement === contentArea) {
                    contentArea.insertBefore(this.dropIndicator, after.el)
                } else {
                    contentArea.appendChild(this.dropIndicator)
                }
            }

            const onDragLeave = (event: DragEvent) => {
                const related = event.relatedTarget as globalThis.Node | null
                if (!related || !el.contains(related)) {
                    el.classList.remove(CLASS_DROP_TARGET)
                    if (this.dropIndicator.parentElement && el.contains(this.dropIndicator)) {
                        clearIndicator()
                    }
                }
            }

            const onDrop = (event: DragEvent) => {
                event.preventDefault()
                event.stopPropagation()
                clearDropHighlights()

                const draggedNode = this.currentNode
                const sourceColumn = this.currentColumn
                if (!draggedNode || !sourceColumn) return

                const after = getDragAfterElement(group, event.clientY)
                const sameColumn = group.id === sourceColumn.id

                // Build clean ordered lists for source and target columns
                const targetMembers = group
                    .getMembers()
                    .filter((m) => m.id !== draggedNode.id)
                    .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0))

                const insertIndex = after
                    ? targetMembers.findIndex((m) => m.id === after.vertex.id)
                    : targetMembers.length

                const clampedIndex = insertIndex < 0 ? targetMembers.length : insertIndex
                targetMembers.splice(clampedIndex, 0, draggedNode)

                const sourceMembers = sameColumn
                    ? []
                    : sourceColumn
                          .getMembers()
                          .filter((m) => m.id !== draggedNode.id)
                          .sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0))

                // Commit all group & order updates inside one Undo/Redo transaction
                surface.model.transaction(() => {
                    if (!sameColumn) {
                        surface.model.addToGroup(draggedNode, group)
                    }
                    targetMembers.forEach((member, idx) => {
                        if (member.data.order !== idx) {
                            surface.model.updateNode(member, { order: idx })
                        }
                    })
                    sourceMembers.forEach((member, idx) => {
                        if (member.data.order !== idx) {
                            surface.model.updateNode(member, { order: idx })
                        }
                    })
                })

                reorderGroup(group)
                if (!sameColumn) {
                    reorderGroup(sourceColumn)
                }
            }

            this.eventManager.on(el, EVENT_DRAG_ENTER, onDragOver as any)
            this.eventManager.on(el, EVENT_DRAG_OVER, onDragOver as any)
            this.eventManager.on(el, EVENT_DRAG_LEAVE, onDragLeave as any)
            this.eventManager.on(el, EVENT_DROP, onDrop as any)
        }

        surface.bind(EVENT_GROUP_RENDERED, (p: GroupRenderedParams<BrowserElement>) => {
            initGroupDrag(p.el, p.vertex)
            reorderGroup(p.vertex)
        })

        surface.bind(EVENT_NODE_RENDERED, (p: NodeRenderedParams<BrowserElement>) => {
            if (p.vertex.group) {
                reorderGroup(p.vertex.group)
            }
        })

        surface.bind(EVENT_NODE_REMOVED, (p: NodeRemovedParams) => {
            if (p.parentGroup) {
                reorderGroup(p.parentGroup)
            }
        })

        surface.model.bind(EVENT_GROUP_MEMBER_ADDED, (p: GroupMemberAddedParams) => {
            reorderGroup(p.group)
        })

        surface.model.bind(EVENT_UNDO, () => {
            requestAnimationFrame(reorderAllGroups)
        })

        surface.model.bind(EVENT_REDO, () => {
            requestAnimationFrame(reorderAllGroups)
        })
    }
}
