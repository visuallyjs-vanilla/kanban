---
documentationVersion: 1
visuallyjsVersion: 2
ready: true
---

# Kanban in vanilla TypeScript

Build an interactive Kanban board with drag-and-drop task cards, configurable columns and swimlanes, work-in-progress limits, task priorities and assignments, search and filtering, undo/redo and Mermaid import/export.

> **For coding agents.** This guide explains how the starter works and where to make changes. If you already have it running, jump to [Architecture](#architecture).

## Architecture

The standard board and [SwimlaneBoard](src/SwimlaneBoard.ts) read the same tasks and column groups. `swimlaneId` changes the presentation. A move edits the model, while search and priority are local display filters.

The board owns `query`, `priority` and `swimlaneId`. Its draw function updates [FilterContext](src/FilterContext.ts) so [ItemComponent](src/ItemComponent.ts) and the swimlane view can use the same criteria. `whenReady` installs the drag manager on the diagram.

## Project structure

- [main.ts](src/main.ts) starts the app in the page root.
- [App.ts](src/App.ts) composes the controls and views.
- [diagram.ts](src/diagram.ts) creates the surface in `canvas` and queues dependent tools with `whenReady`.
- [dom.ts](src/dom.ts) builds elements with `domElement` and attaches native event handlers.
- [SwimlaneBoard.ts](src/SwimlaneBoard.ts) — `SwimlaneBoard` uses the surface model and refreshes after `modelUpdates` reports changes.

## Initialisation

[Vite](vite.config.ts) loads [main.ts](src/main.ts) through [index.html](index.html). The entry point imports the styles and uses `append` from [dom.ts](src/dom.ts) to mount `App` on the `root` element. The `canvas` helper queues a microtask and checks that its host is connected before mounting the surface. `createSurface` binds the model and rendering options to that element. The [sample data](public/dataset.json) is served at `/dataset.json`.

## Data model

The [sample dataset](public/dataset.json) includes these fields on its first node.

```json
{
  "id": "item4",
  "name": "User authentication",
  "group": "todo",
  "order": 0,
  "priority": "high"
}
```

Each card has a stable id, a `group` identifying its column and an `order` within that column. A swimlane uses the configured task field for its row. Changing the assignee can move a card vertically without changing its column.

## Rendering

`SwimlaneBoard` identifies its panel by the grouping field and current filters. `modelUpdates` refreshes it when cards change. For an existing card panel, `vertexTemplate` in [diagram.ts](src/diagram.ts) dispatches `modelchange` to its mounted element instead of replacing the entire card.

## User interactions

Choose Assignee and move a card to a different row and column. The board compares the destination group and row with the existing values. If both match, it returns early. Otherwise a model transaction changes group membership, updates the lane field and assigns the destination order when the column changes. Undo should restore both coordinates together.

## Custom functionality

The board filters tasks by priority and searches names, descriptions, tags and assignees. Mermaid transfer omits descriptions, work limits and column colours. Check filters against the original data when comparing the two views.

## Extending the application

Add a searchable field to [ItemComponent](src/ItemComponent.ts) and [SwimlaneBoard](src/SwimlaneBoard.ts). Give one sample task a distinct value and search for it in both views. Repeat with the priority filter active.

## Related documentation

See [Building a rich content app](https://visuallyjs.com/docs/apps/building-an-app?lib=vanilla) for component setup and [Adding interactivity](https://visuallyjs.com/docs/apps/adding-interactivity?lib=vanilla) for event handling.
