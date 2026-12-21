export type Priority = "high" | "medium" | "low"

export const PRIORITIES: Array<{ id: Priority; label: string; shortLabel: string }> = [
    { id: "high", label: "High", shortLabel: "High" },
    { id: "medium", label: "Medium", shortLabel: "Med" },
    { id: "low", label: "Low", shortLabel: "Low" }
]

export const ASSIGNEES: Array<{ name: string; initials: string; bg: string; fg: string }> = [
    { name: "Alex Chen", initials: "AC", bg: "#e2e8f0", fg: "#334155" },
    { name: "Sam Patel", initials: "SP", bg: "#dbeafe", fg: "#1e40af" },
    { name: "Maya Lin", initials: "ML", bg: "#ccfbf1", fg: "#115e59" },
    { name: "Jordan Lee", initials: "JL", bg: "#fef3c7", fg: "#92400e" }
]

export interface SwimlaneFieldConfig {
    field: string
    label: string
    emptyLabel: string
    fixedOrder?: string[]
}

export const SWIMLANE_OPTIONS: Array<{ id: string; label: string; config?: SwimlaneFieldConfig }> = [
    { id: "none", label: "None" },
    {
        id: "assignee",
        label: "Assignee",
        config: { field: "assignee", label: "Assignee", emptyLabel: "Unassigned" }
    },
    {
        id: "priority",
        label: "Priority",
        config: { field: "priority", label: "Priority", emptyLabel: "No Priority", fixedOrder: ["high", "medium", "low"] }
    },
    {
        id: "tag",
        label: "Tag",
        config: { field: "tag", label: "Tag", emptyLabel: "Untagged" }
    }
]

export function getAssigneeInfo(name?: string) {
    if (!name) return null
    const found = ASSIGNEES.find((a) => a.name === name)
    if (found) return found
    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || "")
        .join("")
    return { name, initials: initials || "?", bg: "#e2e8f0", fg: "#334155" }
}
